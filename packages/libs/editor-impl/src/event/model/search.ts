import { EVENT_BUILTIN_CATEGORIES } from '../constants';
import {
  EventBlockPath,
  EventSearchAnchorKind,
  EventSlotKind,
  IEventBlockNode,
  IEventBlockSchema,
  IEventFlattenedRow,
  IEventSearchGroup,
  IEventSearchItem,
  IEventSlot,
} from '../types';

// 积木搜索纯函数：按名称 / 类型 id / 关键字过滤、按分类分组、切出高亮片段、把插入锚点换算成插入位置。
// 全部无 DOM、无 React、无模块级可变状态；高亮返回片段数组而不是 HTML，渲染端只用 React 文本节点包住命中段。

/** 高亮片段：一段原文与它是否命中查询 */
interface IEventSearchLabelFragment {
  /** 片段原文 */
  readonly text: string;
  /** 该片段是否命中查询 */
  readonly matched: boolean;
}

/** 插入位置：父行路径、目标 body、body 内下标与值槽 id */
interface IEventInsertLocation {
  /** 父行路径；根层为 null */
  readonly parentPath: EventBlockPath | null;
  /** 目标 body id；根层或值槽插入为 null */
  readonly bodyId: string | null;
  /** 目标 body（或根数组）里的插入下标 */
  readonly index: number;
  /** 值槽插入时的槽 id；body 插入为 null */
  readonly slotId: string | null;
}

/** 缺失分类的兜底分组名 */
const EVENT_SEARCH_OTHER_CATEGORY = '其他';

/**
 * 判断 schema 是否命中查询串：名称 / 类型 id / 关键字任一包含即可
 * @param schema 积木说明书
 * @param needle 已转小写的查询串
 * @returns 命中时为 true
 */
function matchesQuery(schema: IEventBlockSchema, needle: string): boolean {
  if (schema.label.toLowerCase().includes(needle)) return true;
  if (schema.type.toLowerCase().includes(needle)) return true;

  return (schema.keywords ?? []).some((keyword) => keyword.toLowerCase().includes(needle));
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
 * 在父节点的 body 表里按对象身份找到子块所在的 body id
 * @param parent 父节点
 * @param child 子节点
 * @returns body id；不在任何 body 里时为 null
 */
function findBodyIdOfChild(parent: IEventBlockNode, child: IEventBlockNode): string | null {
  for (const bodyId of Object.keys(parent.bodies)) {
    if (parent.bodies[bodyId].includes(child)) return bodyId;
  }

  return null;
}

/**
 * 在父节点的结构化值槽里按对象身份找到子块所在的值槽 id
 * @param parent 父节点
 * @param child 子节点
 * @returns 值槽 id；不在任何结构化值槽里时为 null
 */
function findSlotIdOfChild(parent: IEventBlockNode, child: IEventBlockNode): string | null {
  for (const slotId of Object.keys(parent.values)) {
    const slot = parent.values[slotId];

    if (slot.kind !== EventSlotKind.Blocks) continue;
    if (slot.blocks.includes(child)) return slotId;
  }

  return null;
}

/**
 * 判断一个值槽是否已经填了内容
 * @param slot 值槽；未声明时为 undefined
 * @returns 手写 JS 或非空子块数组时为 true
 */
function isSlotFilled(slot: IEventSlot | undefined): boolean {
  if (slot === undefined) return false;
  if (slot.kind === EventSlotKind.Code) return true;

  return slot.blocks.length > 0;
}

/**
 * 按名称 / 类型 id / 关键字过滤 schema，大小写不敏感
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
 * 把「选中行之后 / body 末尾 / 值槽」锚点换算成插入路径与下标
 * @param rows 当前树的压平行
 * @param selectedPath 当前选中行路径；无选中时为 null
 * @param kind 锚点类型
 * @param targetPath 锚点关联的行路径
 * @param bodyId 锚点指定的 body id；缺省或该 body 不存在时回退到「第一个空 body / 最后一个 body」
 * @param slotId 锚点指定的值槽 id；缺省或该槽不存在时回退到「第一个空槽 / 第一个槽」
 * @returns 插入位置；无法换算时为 null
 */
export function resolveEventInsertAnchor(
  rows: readonly IEventFlattenedRow[],
  selectedPath: EventBlockPath | null,
  kind: EventSearchAnchorKind,
  targetPath?: EventBlockPath,
  bodyId?: string,
  slotId?: string,
): IEventInsertLocation | null {
  if (kind === EventSearchAnchorKind.AfterRow) {
    const row = selectedPath === null ? undefined : findRow(rows, selectedPath);

    if (row === undefined) {
      const rootCount = rows.filter((candidate) => candidate.parentPath === null).length;

      return { parentPath: null, bodyId: null, index: rootCount, slotId: null };
    }

    if (row.parentPath === null) {
      return { parentPath: null, bodyId: null, index: row.indexInParent + 1, slotId: null };
    }

    const parent = findRow(rows, row.parentPath);

    if (parent === undefined) return null;

    const rowBodyId = findBodyIdOfChild(parent.node, row.node);

    if (rowBodyId !== null) {
      return { parentPath: row.parentPath, bodyId: rowBodyId, index: row.indexInParent + 1, slotId: null };
    }

    const rowSlotId = findSlotIdOfChild(parent.node, row.node);

    if (rowSlotId === null) return null;

    const rowSlot = parent.node.values[rowSlotId];
    const slotLength = rowSlot !== undefined && rowSlot.kind === EventSlotKind.Blocks ? rowSlot.blocks.length : 0;

    return { parentPath: row.parentPath, bodyId: null, index: slotLength, slotId: rowSlotId };
  }

  if (targetPath === undefined) return null;

  const target = findRow(rows, targetPath);

  if (target === undefined) return null;

  if (kind === EventSearchAnchorKind.BodyEnd) {
    const bodyIds = Object.keys(target.node.bodies);

    if (bodyIds.length === 0) return null;

    const emptyBodyId = bodyIds.find((candidate) => target.node.bodies[candidate].length === 0);
    const targetBodyId =
      bodyId !== undefined && bodyIds.includes(bodyId) ? bodyId : (emptyBodyId ?? bodyIds[bodyIds.length - 1]);

    return {
      parentPath: target.path,
      bodyId: targetBodyId,
      index: target.node.bodies[targetBodyId].length,
      slotId: null,
    };
  }

  const slotIds = Object.keys(target.node.values);

  if (slotIds.length === 0) return null;

  const emptySlotId = slotIds.find((candidate) => !isSlotFilled(target.node.values[candidate]));
  const targetSlotId = slotId !== undefined && slotIds.includes(slotId) ? slotId : (emptySlotId ?? slotIds[0]);

  return { parentPath: target.path, bodyId: null, index: 0, slotId: targetSlotId };
}
