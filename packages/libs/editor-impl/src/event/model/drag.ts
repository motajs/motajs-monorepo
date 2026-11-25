import {
  EVENT_AUTO_SCROLL_EDGE,
  EVENT_AUTO_SCROLL_STEP,
  EVENT_INDENT_STEP,
  EVENT_ROW_MIN_HEIGHT,
  EVENT_TREE_CONTENT_INSET,
} from '../constants';
import { canDropEventBlock } from './tree';
import { EventBlockPath, IEventBlockNode, IEventFlattenedRow, IEventSlotRect, IEventSlotTarget } from '../types';

// 拖拽几何纯函数：把指针坐标与每行实测高度换算成插入下标、目标深度、插入线位置与落点合法性。
// 无 DOM、无 React、无模块级可变状态；合法性复用 tree.ts 的 canDropEventBlock，组件只负责把坐标交进来。

export const enum EventPointerGesture {
  /** 没有活跃手势 */
  None,
  /** 树内块拖动 */
  Block,
  /** 整组拖动：同父级多选时拖动任一已选中块的拖柄 */
  GroupBlock,
  /** 调色板拖入 */
  Palette,
  /** Ctrl+拖动刷选 */
  Brush,
  /** 行号拖动范围选择 */
  Gutter,
}

/**
 * 由按下时的目标与修饰键决定手势模式：同一时刻只允许一个活跃手势
 * @param source 调用点候选手势
 * @param additive 是否按住了 Ctrl / Meta
 * @returns 最终手势；不满足修饰条件时为 None
 */
export function resolveEventPointerGesture(source: EventPointerGesture, additive: boolean): EventPointerGesture {
  switch (source) {
    case EventPointerGesture.Gutter:
    case EventPointerGesture.Block:
    case EventPointerGesture.GroupBlock:
    case EventPointerGesture.Palette:
      return source;
    case EventPointerGesture.Brush:
      return additive ? EventPointerGesture.Brush : EventPointerGesture.None;
    default:
      return EventPointerGesture.None;
  }
}

/**
 * 判断多选是否全部在同一父级：整组拖动只在同父级时可用
 * @param rows 当前压平行
 * @param selectedPaths 选择根集合
 * @returns 至少两个选中、且全部同父级同深度时为 true
 */
export function hasSameParentSelection(
  rows: readonly IEventFlattenedRow[],
  selectedPaths: ReadonlySet<EventBlockPath>,
): boolean {
  if (selectedPaths.size < 2) return false;

  let firstParent: EventBlockPath | null | undefined = undefined;
  let firstDepth = -1;
  let seen = 0;

  for (const row of rows) {
    if (!selectedPaths.has(row.path)) continue;

    if (seen === 0) {
      firstParent = row.parentPath;
      firstDepth = row.depth;
    } else if (row.parentPath !== firstParent || row.depth !== firstDepth) {
      return false;
    }

    seen += 1;
  }

  return seen === selectedPaths.size;
}

export interface IEventDropTarget {
  /** 插入位置在压平行里的下标（0..行数） */
  readonly index: number;
  /** 目标深度（0 为根层） */
  readonly depth: number;
  /** 插入线相对第一行顶部的累计像素位置 */
  readonly top: number;
  /** 落点是否合法 */
  readonly valid: boolean;
}

/**
 * 把指针横坐标按 16px 吸附换算成目标深度
 * @param pointerX 指针横坐标（与 treeLeft 同一坐标系）
 * @param treeLeft 树滚动容器左边界横坐标
 * @returns 0 或更大的目标深度；非有限输入按 0 处理
 */
export function resolveEventDropDepth(pointerX: number, treeLeft: number): number {
  if (!Number.isFinite(pointerX) || !Number.isFinite(treeLeft)) return 0;

  const offset = pointerX - treeLeft - EVENT_TREE_CONTENT_INSET;

  return Math.max(0, Math.round(offset / EVENT_INDENT_STEP));
}

/**
 * 取一行高度；缺测或非有限时回退到最小行高
 * @param rowHeights 每行实测高度
 * @param index 行下标
 * @returns 可用的行高像素值
 */
function resolveRowHeight(rowHeights: readonly number[], index: number): number {
  const height = rowHeights[index];

  if (height === undefined || !Number.isFinite(height) || height <= 0) return EVENT_ROW_MIN_HEIGHT;

  return height;
}

/**
 * 按指针纵向位置与各行中点算出插入下标
 * @param rowCount 压平行数量
 * @param rowHeights 每行实测高度
 * @param pointerY 指针相对第一行顶部的纵向位置
 * @returns 插入下标（0..rowCount）
 */
function resolveDropIndex(rowCount: number, rowHeights: readonly number[], pointerY: number): number {
  if (!Number.isFinite(pointerY)) return 0;

  let accumulated = 0;

  for (let index = 0; index < rowCount; index++) {
    const height = resolveRowHeight(rowHeights, index);
    const middle = accumulated + height / 2;

    if (pointerY < middle) return index;

    accumulated += height;
  }

  return rowCount;
}

/**
 * 按每行实测高度累加出插入线下标处的垂直位置
 * @param rowHeights 每行实测高度
 * @param index 插入下标
 * @returns 插入线相对第一行顶部的像素位置
 */
function resolveDropTop(rowHeights: readonly number[], index: number): number {
  let accumulated = 0;

  for (let cursor = 0; cursor < index; cursor++) accumulated += resolveRowHeight(rowHeights, cursor);

  return accumulated;
}

/**
 * 从压平行里还原根块数组：根行节点本身仍持有完整子树，因此只需按深度 0 的顺序取节点
 * @param rows 压平行
 * @returns 根块数组
 */
function resolveRootBlocks(rows: readonly IEventFlattenedRow[]): readonly IEventBlockNode[] {
  return rows.filter((row) => row.depth === 0).map((row) => row.node);
}

/**
 * 根据指针坐标与每行实测高度算出插入下标、目标深度、插入线位置与是否合法
 * @param rows 压平行的可见行
 * @param rowHeights 每行实测高度
 * @param pointerY 指针相对第一行顶部的纵向位置
 * @param pointerX 指针横坐标
 * @param treeLeft 树滚动容器左边界横坐标
 * @param dragPath 被拖动子树的路径
 * @returns 落点几何与合法性
 */
export function computeEventDropTarget(
  rows: readonly IEventFlattenedRow[],
  rowHeights: readonly number[],
  pointerY: number,
  pointerX: number,
  treeLeft: number,
  dragPath: EventBlockPath,
): IEventDropTarget {
  const index = resolveDropIndex(rows.length, rowHeights, pointerY);
  const depth = resolveEventDropDepth(pointerX, treeLeft);
  const top = resolveDropTop(rowHeights, index);
  const blocks = resolveRootBlocks(rows);
  const valid = canDropEventBlock(blocks, dragPath, index, depth);

  return { index, depth, top, valid };
}

/**
 * 判断指针是否落在一条槽位矩形的纵向区间内（含上下沿）
 * @param rect 槽位矩形
 * @param pointerY 指针纵向位置
 * @returns 落在区间内时为 true
 */
function containsPointer(rect: IEventSlotRect, pointerY: number): boolean {
  return pointerY >= rect.top && pointerY <= rect.bottom;
}

/**
 * 从已测量的槽位矩形里取指针最合适的落点：先看包含区间，再按中点距离取最近者
 * @param rects 槽位矩形，调用方保证已按 top 升序排列且坐标与 pointerY 同源
 * @param pointerY 指针相对树容器内容顶部的纵向位置
 * @returns 命中的落点；矩形列表为空时为 null
 */
export function resolveEventSlotDropTarget(
  rects: readonly IEventSlotRect[],
  pointerY: number,
): IEventSlotTarget | null {
  const first = rects[0];

  if (first === undefined) return null;
  if (!Number.isFinite(pointerY)) return first.target;

  let hit: IEventSlotRect | undefined = undefined;

  for (const rect of rects) {
    if (!containsPointer(rect, pointerY)) continue;
    if (hit === undefined || rect.top >= hit.top) hit = rect;
  }

  if (hit !== undefined) return hit.target;
  if (pointerY < first.top) return first.target;

  const last = rects[rects.length - 1];

  if (pointerY > last.bottom) return last.target;

  for (let index = 0; index + 1 < rects.length; index++) {
    const upper = rects[index];
    const lower = rects[index + 1];

    if (pointerY > upper.bottom && pointerY < lower.top) {
      return pointerY - upper.bottom <= lower.top - pointerY ? upper.target : lower.target;
    }
  }

  return last.target;
}

/**
 * 按指针与容器上下边缘的距离算出本帧的滚动增量。
 * 树内拖拽与调色板拖拽共用一个函数，两边才不会出现两套感应边缘与步长。
 * @param containerTop 容器视口上沿
 * @param containerBottom 容器视口下沿
 * @param pointerClientY 指针视口纵坐标
 * @returns 贴近上沿为负、贴近下沿为正、不在感应区内或输入非有限时为 0
 */
export function resolveAutoScrollDelta(containerTop: number, containerBottom: number, pointerClientY: number): number {
  if (!Number.isFinite(containerTop) || !Number.isFinite(containerBottom)) return 0;
  if (!Number.isFinite(pointerClientY)) return 0;
  if (pointerClientY < containerTop + EVENT_AUTO_SCROLL_EDGE) return -EVENT_AUTO_SCROLL_STEP;
  if (pointerClientY > containerBottom - EVENT_AUTO_SCROLL_EDGE) return EVENT_AUTO_SCROLL_STEP;

  return 0;
}
