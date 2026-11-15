import { EVENT_INDENT_STEP, EVENT_ROW_MIN_HEIGHT } from '../constants';
import { canDropEventBlock } from './tree';
import { EventBlockPath, IEventBlockNode, IEventFlattenedRow } from '../types';

// 拖拽几何纯函数：把指针坐标与每行实测高度换算成插入下标、目标深度、插入线位置与落点合法性。
// 无 DOM、无 React、无模块级可变状态；合法性复用 tree.ts 的 canDropEventBlock，组件只负责把坐标交进来。

/** 行首内边距（像素）：深度 0 的行从这个偏移开始，深度吸附与插入线都以它为基准 */
const EVENT_ROW_INSET = 8;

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

  const offset = pointerX - treeLeft - EVENT_ROW_INSET;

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
