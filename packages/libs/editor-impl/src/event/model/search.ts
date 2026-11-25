import { EVENT_BUILTIN_CATEGORIES } from '../constants';
import {
  EventBlockPath,
  EventSearchAnchorKind,
  IEventBlockNode,
  IEventBlockSchema,
  IEventFlattenedRow,
  IEventSearchGroup,
  IEventSearchItem,
} from '../types';
import { isTextParam } from '../params';

// 积木搜索纯函数：按名称 / 类型 id / 关键字 / 文字参数过滤、按分类分组、切出高亮片段、把插入锚点换算成插入位置。
// 全部无 DOM、无 React、无模块级可变状态；高亮返回片段数组而不是 HTML，渲染端只用 React 文本节点包住命中段。
// 只匹配块名与不变文字参数的文本，不匹配可变参数在事件数据里的当前值（值不在 schema 上）。

/** 高亮片段：一段原文与它是否命中查询 */
interface IEventSearchLabelFragment {
  /** 片段原文 */
  readonly text: string;
  /** 该片段是否命中查询 */
  readonly matched: boolean;
}

/** 插入位置：父行路径、目标子块参数的参数数组下标（字符串）与子块内插入下标 */
interface IEventInsertLocation {
  /** 父行路径；根层为 null */
  readonly parentPath: EventBlockPath | null;
  /** 目标子块参数的参数数组下标（字符串）；根层为 null */
  readonly bodyId: string | null;
  /** 目标子块数组（或根数组）里的插入下标 */
  readonly index: number;
}

/** 缺失分类的兜底分组名 */
const EVENT_SEARCH_OTHER_CATEGORY = '其他';

/**
 * 收集一个块定义的搜索目标：块名 + 类型 id + 关键字 + 定义里的固定文字参数
 *
 * 只看定义，不看事件数据；可变输入类参数的当前值 / 默认值都不参与匹配。
 * @param schema 积木说明书
 * @returns 小写化后用空格拼接的搜索文本
 */
export function collectEventSearchText(schema: IEventBlockSchema): string {
  const parts: string[] = [schema.label, schema.type];

  for (const keyword of schema.keywords ?? []) parts.push(keyword);

  for (const param of schema.params ?? []) {
    if (isTextParam(param)) parts.push(param.text);
  }

  return parts.join(' ').toLowerCase();
}

/**
 * 判断 schema 是否命中查询串：名称 / 类型 id / 关键字 / 文字参数任一包含即可
 * @param schema 积木说明书
 * @param needle 已转小写的查询串
 * @returns 命中时为 true
 */
function matchesQuery(schema: IEventBlockSchema, needle: string): boolean {
  return collectEventSearchText(schema).includes(needle);
}

/**
 * 判断一个值是否是中立节点
 * @param value 待判断的值
 * @returns 含非空 type 与数组 params 时为 true
 */
function isEventBlockNodeLike(value: unknown): value is IEventBlockNode {
  if (typeof value !== 'object' || value === null) return false;

  const record = value as Record<string, unknown>;

  return typeof record.type === 'string' && Array.isArray(record.params);
}

/**
 * 按路径查找压平行
 * @param rows 当前树的压平行
 * @param path 行路径
 * @returns 对应行；不存在时为 undefined
 */
function findRow(rows: readonly IEventFlattenedRow[], path: EventBlockPath): IEventFlattenedRow | undefined {
  return rows.find((row) => row.path === path);
}

/**
 * 找某个子节点所在子块参数的参数数组下标
 * @param parent 父节点
 * @param child 待查找的子节点
 * @returns 参数数组下标；不在任何子块数组里时为 null
 */
function findChildParamIndex(parent: IEventBlockNode, child: IEventBlockNode): number | null {
  for (let paramIndex = 0; paramIndex < parent.params.length; paramIndex++) {
    const value = parent.params[paramIndex];

    if (Array.isArray(value) && value.every((item) => isEventBlockNodeLike(item)) && value.includes(child)) {
      return paramIndex;
    }
  }

  return null;
}

/**
 * 取一个节点的全部子块参数下标（按参数数组顺序）
 * @param node 父节点
 * @returns 子块参数下标数组
 */
function getChildParamIndices(node: IEventBlockNode): number[] {
  const indices: number[] = [];

  for (let paramIndex = 0; paramIndex < node.params.length; paramIndex++) {
    const value = node.params[paramIndex];

    if (Array.isArray(value) && value.every((item) => isEventBlockNodeLike(item))) indices.push(paramIndex);
  }

  return indices;
}

/**
 * 按名称 / 类型 id / 关键字 / 文字参数过滤 schema，大小写不敏感
 * @param schemas 注册表 schema 快照
 * @param query 搜索查询串
 * @returns 命中的 schema；空查询返回全部
 */
export function filterEventBlockSchemas(
  schemas: readonly IEventBlockSchema[],
  query: string,
): readonly IEventBlockSchema[] {
  const needle = query.trim().toLowerCase();

  if (needle === '') return schemas;

  return schemas.filter((schema) => matchesQuery(schema, needle));
}

/**
 * 把过滤结果按分类分组，保持「流程 / 数据 / 调用 / 注释」在前，注入分类随后，缺失分类归「其他」
 * @param schemas 注册表 schema 快照
 * @param query 搜索查询串
 * @returns 分组结果
 */
export function groupEventSearchItems(
  schemas: readonly IEventBlockSchema[],
  query: string,
): readonly IEventSearchGroup[] {
  const buckets = new Map<string, IEventSearchItem[]>();
  const seenCategories: string[] = [];

  for (const schema of filterEventBlockSchemas(schemas, query)) {
    const category = schema.category ?? EVENT_SEARCH_OTHER_CATEGORY;
    let items = buckets.get(category);

    if (items === undefined) {
      items = [];
      buckets.set(category, items);
      seenCategories.push(category);
    }

    items.push({ type: schema.type, label: schema.label, category: schema.category ?? null });
  }

  const orderedCategories: string[] = [];

  for (const category of EVENT_BUILTIN_CATEGORIES) {
    if (buckets.has(category)) orderedCategories.push(category);
  }

  for (const category of seenCategories) {
    if (EVENT_BUILTIN_CATEGORIES.includes(category)) continue;
    if (category === EVENT_SEARCH_OTHER_CATEGORY) continue;

    orderedCategories.push(category);
  }

  if (buckets.has(EVENT_SEARCH_OTHER_CATEGORY)) orderedCategories.push(EVENT_SEARCH_OTHER_CATEGORY);

  return orderedCategories.map((key) => ({ key, label: key, items: buckets.get(key)! }));
}

/**
 * 把标签按查询切成片段数组，命中段单独标记，绝不返回 HTML
 * @param label 原始标签
 * @param query 搜索查询串
 * @returns 文本片段数组
 */
export function highlightEventSearchLabel(label: string, query: string): readonly IEventSearchLabelFragment[] {
  const needle = query.trim().toLowerCase();
  const fragments: IEventSearchLabelFragment[] = [];

  if (needle === '') {
    if (label.length > 0) fragments.push({ text: label, matched: false });

    return fragments;
  }

  const haystack = label.toLowerCase();
  let cursor = 0;
  let index = haystack.indexOf(needle);

  while (index >= 0) {
    if (index > cursor) fragments.push({ text: label.slice(cursor, index), matched: false });

    fragments.push({ text: label.slice(index, index + needle.length), matched: true });
    cursor = index + needle.length;
    index = haystack.indexOf(needle, cursor);
  }

  if (cursor < label.length) fragments.push({ text: label.slice(cursor), matched: false });

  return fragments;
}

/**
 * 把「选中行之后 / 子块末尾」锚点换算成插入路径与下标
 * @param rows 当前树的压平行
 * @param selectedPath 当前选中行路径；无选中时为 null
 * @param kind 锚点类型
 * @param targetPath 锚点关联的行路径
 * @param bodyId 锚点指定的子块参数下标（字符串）；缺省或不存在时回退到「第一个空子块 / 最后一个子块」
 * @returns 插入位置；无法换算时为 null
 */
export function resolveEventInsertAnchor(
  rows: readonly IEventFlattenedRow[],
  selectedPath: EventBlockPath | null,
  kind: EventSearchAnchorKind,
  targetPath?: EventBlockPath,
  bodyId?: string,
): IEventInsertLocation | null {
  if (kind === EventSearchAnchorKind.AfterRow) {
    const row = selectedPath === null ? undefined : findRow(rows, selectedPath);

    if (row === undefined) {
      const rootCount = rows.filter((candidate) => candidate.parentPath === null).length;

      return { parentPath: null, bodyId: null, index: rootCount };
    }

    if (row.parentPath === null) return { parentPath: null, bodyId: null, index: row.indexInParent + 1 };

    const parent = findRow(rows, row.parentPath);

    if (parent === undefined) return null;

    const paramIndex = findChildParamIndex(parent.node, row.node);

    if (paramIndex === null) return null;

    return { parentPath: row.parentPath, bodyId: `${paramIndex}`, index: row.indexInParent + 1 };
  }

  if (targetPath === undefined) return null;

  const target = findRow(rows, targetPath);

  if (target === undefined) return null;

  if (kind === EventSearchAnchorKind.BodyEnd) {
    const indices = getChildParamIndices(target.node);

    if (indices.length === 0) return null;

    const requested = bodyId === undefined ? Number.NaN : Number(bodyId);
    const emptyIndex = indices.find(
      (candidate) => (target.node.params[candidate] as readonly IEventBlockNode[]).length === 0,
    );
    const targetParamIndex = indices.includes(requested) ? requested : (emptyIndex ?? indices[indices.length - 1]);

    return {
      parentPath: target.path,
      bodyId: `${targetParamIndex}`,
      index: (target.node.params[targetParamIndex] as readonly IEventBlockNode[]).length,
    };
  }

  return null;
}
