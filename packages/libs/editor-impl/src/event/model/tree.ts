import { IEventBlockNode, IEventFlattenedRow, IEventSlot, EventBlockPath } from '../types';

// 事件树纯函数的实现位置。当前为 RED 阶段的占位实现，全部函数都会在 GREEN 阶段补全。

/**
 * 用显式栈把中立树压平成可见行
 * @param blocks 根块数组
 * @returns 前序可见行
 */
export function flattenEventTree(blocks: readonly IEventBlockNode[]): readonly IEventFlattenedRow[] {
  void blocks;
  return [];
}

/**
 * 按路径找到单个节点
 * @param blocks 根块数组
 * @param path 行路径
 * @returns 节点；路径不存在时为 null
 */
export function findEventBlock(blocks: readonly IEventBlockNode[], path: EventBlockPath): IEventBlockNode | null {
  void blocks;
  void path;
  return null;
}

/**
 * 按路径取出整棵子树（含节点自身）的前序节点列表
 * @param blocks 根块数组
 * @param path 子树根路径
 * @returns 前序节点列表；路径不存在时为 null
 */
export function findEventSubtree(
  blocks: readonly IEventBlockNode[],
  path: EventBlockPath,
): readonly IEventBlockNode[] | null {
  void blocks;
  void path;
  return null;
}

/**
 * 在根末尾 / 指定行的 body 里插入一块
 * @param blocks 根块数组
 * @param node 要插入的节点
 * @param parentPath 父节点路径；根层为 null
 * @param bodyId 目标 body id；根层为 null
 * @param index 目标下标；负数或越界时追加
 * @returns 新根块数组
 */
export function insertEventBlock(
  blocks: readonly IEventBlockNode[],
  node: IEventBlockNode,
  parentPath: EventBlockPath | null,
  bodyId: string | null,
  index: number,
): readonly IEventBlockNode[] {
  void node;
  void parentPath;
  void bodyId;
  void index;
  return blocks;
}

/**
 * 删除一个节点及其子树
 * @param blocks 根块数组
 * @param path 要删除的行路径
 * @returns 新根块数组；路径不存在时返回原数组
 */
export function removeEventBlock(
  blocks: readonly IEventBlockNode[],
  path: EventBlockPath,
): readonly IEventBlockNode[] {
  void path;
  return blocks;
}

/**
 * 把一个子树移动到目标下标 / 深度
 * @param blocks 根块数组
 * @param fromPath 被移动子树的路径
 * @param toIndex 插入位置在压平行里的下标
 * @param toDepth 目标深度
 * @returns 新根块数组；非法落点或原地不动时返回原数组
 */
export function moveEventBlock(
  blocks: readonly IEventBlockNode[],
  fromPath: EventBlockPath,
  toIndex: number,
  toDepth: number,
): readonly IEventBlockNode[] {
  void fromPath;
  void toIndex;
  void toDepth;
  return blocks;
}

/**
 * 修改一个标量参数
 * @param blocks 根块数组
 * @param path 行路径
 * @param paramId 参数 id
 * @param value 新参数值
 * @returns 新根块数组；路径不存在或值为非有限数时返回原数组
 */
export function setEventParam(
  blocks: readonly IEventBlockNode[],
  path: EventBlockPath,
  paramId: string,
  value: unknown,
): readonly IEventBlockNode[] {
  void path;
  void paramId;
  void value;
  return blocks;
}

/**
 * 修改一个值槽
 * @param blocks 根块数组
 * @param path 行路径
 * @param slotId 值槽 id
 * @param slot 新值槽内容
 * @returns 新根块数组；路径不存在时返回原数组
 */
export function setEventValue(
  blocks: readonly IEventBlockNode[],
  path: EventBlockPath,
  slotId: string,
  slot: IEventSlot,
): readonly IEventBlockNode[] {
  void path;
  void slotId;
  void slot;
  return blocks;
}

/**
 * 判断一个落点是否合法：拒绝拖进自身子树、隔层悬挂与越界下标
 * @param blocks 根块数组
 * @param fromPath 被拖动子树的路径
 * @param toIndex 插入位置在压平行里的下标
 * @param toDepth 目标深度
 * @returns 落点合法时为 true
 */
export function canDropEventBlock(
  blocks: readonly IEventBlockNode[],
  fromPath: EventBlockPath,
  toIndex: number,
  toDepth: number,
): boolean {
  void blocks;
  void fromPath;
  void toIndex;
  void toDepth;
  return false;
}
