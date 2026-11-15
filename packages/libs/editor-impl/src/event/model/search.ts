import {
  EventBlockPath,
  EventSearchAnchorKind,
  IEventBlockSchema,
  IEventFlattenedRow,
  IEventSearchGroup,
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
  return schemas;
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
  return [];
}

/**
 * 把标签按查询切成片段数组，命中段单独标记，绝不返回 HTML
 * @param label 原始标签
 * @param query 搜索查询串
 * @returns 文本片段数组
 */
export function highlightEventSearchLabel(label: string, query: string): readonly IEventSearchLabelFragment[] {
  return [{ text: label, matched: false }];
}

/**
 * 把「选中行之后 / body 末尾 / 值槽」锚点换算成插入路径与下标
 * @param rows 当前树的压平行
 * @param selectedPath 当前选中行路径；无选中时为 null
 * @param kind 锚点类型
 * @param targetPath 锚点关联的行路径
 * @returns 插入位置；无法换算时为 null
 */
export function resolveEventInsertAnchor(
  rows: readonly IEventFlattenedRow[],
  selectedPath: EventBlockPath | null,
  kind: EventSearchAnchorKind,
  targetPath?: EventBlockPath,
): IEventInsertLocation | null {
  return null;
}
