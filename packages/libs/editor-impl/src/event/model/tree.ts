import { EVENT_CLIPBOARD_MAX_BLOCKS, EVENT_CLIPBOARD_MAX_DEPTH } from '../constants';
import { EventBlockPath, IEventBlockNode, IEventFlattenedRow, IEventSlotTarget } from '../types';

// 事件树纯函数：压平、查找、插入、删除、移动、改参数与落点合法性。
// 压平与子树查找使用显式栈，全树遍历绝不递归；只有沿单条路径的克隆使用深度递归（受 EVENT_MAX_DEPTH 约束）。
// 路径是纯整数下标链：每段是该节点在父块「全部子块参数按参数顺序拼成的合并序列」里的下标，
// 子块值就存放在父节点 params 数组中对应的数据下标位置；不再有 #slot 段与转义。

/** 单个路径段的形状：非负整数，禁止前导零 */
const EVENT_PATH_INDEX_PATTERN = /^(?:0|[1-9]\d*)$/;

interface IEventCombinedChild {
  /** 子节点所在子块参数的参数数组下标 */
  readonly paramIndex: number;
  /** 子节点在该子块数组内的下标 */
  readonly index: number;
  /** 子节点本身 */
  readonly node: IEventBlockNode;
}

interface IEventNodeLocation {
  /** 节点所在的父节点路径；根层为 null */
  readonly parentPath: EventBlockPath | null;
  /** 节点所在子块参数的参数数组下标；根层为 null */
  readonly paramIndex: number | null;
  /** 节点在该子块数组或根数组里的下标 */
  readonly index: number;
}

interface IEventMoveTarget {
  /** 目标父节点本身；根层为 null */
  readonly parent: IEventBlockNode | null;
  /** 目标父节点的路径；根层为 null */
  readonly parentPath: EventBlockPath | null;
  /** 目标子块参数的参数数组下标；根层为 null */
  readonly paramIndex: number | null;
  /** 目标下标（该子块数组内、尚未扣除被移除的源节点） */
  readonly index: number;
}

interface IEventFlattenTask {
  /** 当前节点 */
  readonly node: IEventBlockNode;
  /** 当前节点深度 */
  readonly depth: number;
  /** 当前节点的绝对路径 */
  readonly path: EventBlockPath;
  /** 当前节点父行路径；根层为 null */
  readonly parentPath: EventBlockPath | null;
  /** 当前节点在其子块数组或根数组里的下标 */
  readonly indexInParent: number;
}

interface IEventNodeSearchTask {
  /** 当前节点 */
  readonly node: IEventBlockNode;
  /** 当前节点的绝对路径 */
  readonly path: EventBlockPath;
}

/** 沿路径替换单个节点的回调 */
type EventNodeUpdater = (node: IEventBlockNode) => IEventBlockNode;

/**
 * 判断一个未知值是否是中立节点（含非空 type 与数组 params）
 * @param value 待判断的值
 * @returns 形状符合中立节点时为 true
 */
function isEventBlockNodeLike(value: unknown): value is IEventBlockNode {
  if (typeof value !== 'object' || value === null) return false;

  const record = value as Record<string, unknown>;

  return typeof record.type === 'string' && Array.isArray(record.params);
}

/**
 * 判断一个参数值是否是子块数组（元素全是中立节点；空数组视为子块容器）
 * @param value 待判断的参数值
 * @returns 是子块数组时为 true
 */
function isEventNodeArray(value: unknown): value is readonly IEventBlockNode[] {
  return Array.isArray(value) && value.every((item) => isEventBlockNodeLike(item));
}

/**
 * 取一个节点的全部子块参数下标（按参数数组顺序）
 * @param node 父节点
 * @returns 子块参数下标数组
 */
function getChildParamIndices(node: IEventBlockNode): number[] {
  const indices: number[] = [];

  for (let paramIndex = 0; paramIndex < node.params.length; paramIndex++) {
    if (isEventNodeArray(node.params[paramIndex])) indices.push(paramIndex);
  }

  return indices;
}

/**
 * 取一个节点的子块数组；不是子块时返回空数组
 * @param node 父节点
 * @param paramIndex 参数数组下标
 * @returns 该子块数组
 */
function getChildArray(node: IEventBlockNode, paramIndex: number): readonly IEventBlockNode[] {
  const value = node.params[paramIndex];

  return isEventNodeArray(value) ? value : [];
}

/**
 * 把父节点某个子块参数替换成新数组，其余参数保持原引用
 * @param node 父节点
 * @param paramIndex 参数数组下标
 * @param children 新的子块数组
 * @returns 替换后的新节点
 */
function withChildArray(
  node: IEventBlockNode,
  paramIndex: number,
  children: readonly IEventBlockNode[],
): IEventBlockNode {
  const params = node.params.slice();
  params[paramIndex] = children;

  return { ...node, params };
}

/**
 * 把一个节点的全部子块参数按参数顺序合并成一条子节点序列
 * @param node 父节点
 * @returns 带参数下标与子块内下标的子节点序列
 */
function getCombinedChildren(node: IEventBlockNode): readonly IEventCombinedChild[] {
  const children: IEventCombinedChild[] = [];

  for (let paramIndex = 0; paramIndex < node.params.length; paramIndex++) {
    const value = node.params[paramIndex];

    if (!isEventNodeArray(value)) continue;

    for (let index = 0; index < value.length; index++) {
      children.push({ paramIndex, index, node: value[index] });
    }
  }

  return children;
}

/**
 * 在合并子序列里定位第 combinedIndex 个子节点
 * @param node 父节点
 * @param combinedIndex 合并子序列下标
 * @returns 子节点位置；越界时为 null
 */
function resolveCombinedChild(node: IEventBlockNode, combinedIndex: number): IEventCombinedChild | null {
  if (combinedIndex < 0) return null;

  let offset = 0;

  for (let paramIndex = 0; paramIndex < node.params.length; paramIndex++) {
    const value = node.params[paramIndex];

    if (!isEventNodeArray(value)) continue;

    const localIndex = combinedIndex - offset;

    if (localIndex < value.length) return { paramIndex, index: localIndex, node: value[localIndex] };

    offset += value.length;
  }

  return null;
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

    if (isEventNodeArray(value) && value.includes(child)) return paramIndex;
  }

  return null;
}

/**
 * 取父节点的第一个子块参数下标
 * @param parent 父节点
 * @returns 参数数组下标；没有子块时为 null
 */
function firstChildParamIndex(parent: IEventBlockNode): number | null {
  for (let paramIndex = 0; paramIndex < parent.params.length; paramIndex++) {
    if (isEventNodeArray(parent.params[paramIndex])) return paramIndex;
  }

  return null;
}

/**
 * 拼一条绝对路径：根 `a`、子块子节点 `a.b`
 * @param parentPath 父行路径；根层为 null
 * @param index 子节点在合并子序列里的下标
 * @returns 绝对路径
 */
function formatEventBlockPath(parentPath: EventBlockPath | null, index: number): EventBlockPath {
  return parentPath === null ? `${index}` : `${parentPath}.${index}`;
}

/**
 * 把 `0.1.2` 形式的路径拆成整数下标数组
 * @param path 行路径
 * @returns 下标数组；出现空段或非整数段时为 null
 */
function parseEventBlockPath(path: EventBlockPath): readonly number[] | null {
  const sections = path.split('.');
  const steps: number[] = [];

  for (const section of sections) {
    if (!EVENT_PATH_INDEX_PATTERN.test(section)) return null;

    steps.push(Number(section));
  }

  return steps.length === 0 ? null : steps;
}

/**
 * 按路径定位节点所在容器
 * @param blocks 根块数组
 * @param path 行路径
 * @returns 父路径、子块参数下标与容器内下标；路径不存在时为 null
 */
function locateEventBlock(blocks: readonly IEventBlockNode[], path: EventBlockPath): IEventNodeLocation | null {
  const steps = parseEventBlockPath(path);
  if (steps === null) return null;

  const firstIndex = steps[0];
  if (firstIndex >= blocks.length) return null;

  let node = blocks[firstIndex];
  let parentPath: EventBlockPath | null = null;
  let paramIndex: number | null = null;
  let index = firstIndex;

  for (let stepIndex = 1; stepIndex < steps.length; stepIndex++) {
    const child = resolveCombinedChild(node, steps[stepIndex]);
    if (child === null) return null;

    parentPath = formatEventBlockPath(parentPath, steps[stepIndex - 1]);
    paramIndex = child.paramIndex;
    index = child.index;
    node = child.node;
  }

  return { parentPath, paramIndex, index };
}

/**
 * 沿路径把单个节点替换成 updater 的结果，未命中的兄弟节点保持原引用
 * @param container 当前容器数组
 * @param steps 剩余路径步骤
 * @param updater 替换回调
 * @returns 新容器数组；路径不存在时为 null
 */
function updateNodeAtPath(
  container: readonly IEventBlockNode[],
  steps: readonly number[],
  updater: EventNodeUpdater,
): readonly IEventBlockNode[] | null {
  const step = steps[0];
  if (step === undefined || step >= container.length) return null;

  const node = container[step];

  if (steps.length === 1) {
    const next = container.slice();
    next[step] = updater(node);
    return next;
  }

  const child = resolveCombinedChild(node, steps[1]);
  if (child === null) return null;

  const nextChildren = updateNodeAtPath(
    getChildArray(node, child.paramIndex),
    [child.index, ...steps.slice(2)],
    updater,
  );
  if (nextChildren === null) return null;

  const next = container.slice();
  next[step] = withChildArray(node, child.paramIndex, nextChildren);

  return next;
}

/**
 * 沿路径删除一个节点（连同子树），未命中的兄弟节点保持原引用
 * @param container 当前容器数组
 * @param steps 剩余路径步骤
 * @returns 新容器数组；路径不存在时为 null
 */
function removeNodeAtPath(
  container: readonly IEventBlockNode[],
  steps: readonly number[],
): readonly IEventBlockNode[] | null {
  const step = steps[0];
  if (step === undefined || step >= container.length) return null;

  if (steps.length === 1) return container.slice(0, step).concat(container.slice(step + 1));

  const node = container[step];
  const child = resolveCombinedChild(node, steps[1]);
  if (child === null) return null;

  const nextChildren = removeNodeAtPath(getChildArray(node, child.paramIndex), [child.index, ...steps.slice(2)]);
  if (nextChildren === null) return null;

  const next = container.slice();
  next[step] = withChildArray(node, child.paramIndex, nextChildren);

  return next;
}

/**
 * 判断一条路径是否落在某个子树内（含子树根自身）
 * @param path 待判断的路径
 * @param ancestor 子树根路径
 * @returns 落在子树内时为 true
 */
function isPathInside(path: EventBlockPath, ancestor: EventBlockPath): boolean {
  return path === ancestor || path.startsWith(`${ancestor}.`);
}

/**
 * 把插入下标夹取到合法范围
 * @param index 目标下标；负数或越界时追加
 * @param length 容器长度
 * @returns 合法下标
 */
function clampIndex(index: number, length: number): number {
  if (!Number.isFinite(index) || index < 0 || index > length) return length;

  return Math.trunc(index);
}

/**
 * 统计整棵树的节点总数（含各级子块），用显式栈遍历
 * @param blocks 根块数组
 * @returns 节点总数
 */
function countEventNodes(blocks: readonly IEventBlockNode[]): number {
  let count = 0;
  const stack: IEventBlockNode[] = [...blocks];

  while (stack.length > 0) {
    const node = stack.pop()!;
    count += 1;

    for (const child of getCombinedChildren(node)) stack.push(child.node);
  }

  return count;
}

/**
 * 按对象身份找回节点路径，用显式栈遍历
 * @param blocks 根块数组
 * @param target 目标节点
 * @returns 该节点的绝对路径；不在当前树里时为 null
 */
function findEventNodePath(blocks: readonly IEventBlockNode[], target: IEventBlockNode): EventBlockPath | null {
  const stack: IEventNodeSearchTask[] = [];

  for (let index = blocks.length - 1; index >= 0; index--) {
    stack.push({ node: blocks[index], path: formatEventBlockPath(null, index) });
  }

  while (stack.length > 0) {
    const task = stack.pop()!;
    if (task.node === target) return task.path;

    const children = getCombinedChildren(task.node);

    for (let index = children.length - 1; index >= 0; index--) {
      stack.push({ node: children[index].node, path: formatEventBlockPath(task.path, index) });
    }
  }

  return null;
}

/**
 * 把「压平行下标 + 目标深度」换算成目标容器与下标
 * @param blocks 根块数组
 * @param toIndex 插入位置在压平行里的下标
 * @param toDepth 目标深度
 * @returns 目标容器；落点非法（越界 / 隔层悬挂）时为 null
 */
function resolveMoveTarget(
  blocks: readonly IEventBlockNode[],
  toIndex: number,
  toDepth: number,
): IEventMoveTarget | null {
  if (!Number.isFinite(toIndex) || !Number.isFinite(toDepth) || toDepth < 0) return null;

  const rows = flattenEventTree(blocks);
  if (toIndex < 0 || toIndex > rows.length) return null;

  if (toDepth === 0) {
    let index = 0;
    for (let rowIndex = 0; rowIndex < toIndex; rowIndex++) {
      if (rows[rowIndex].parentPath === null) index += 1;
    }

    return { parent: null, parentPath: null, paramIndex: null, index };
  }

  let parentRowIndex = -1;
  for (let rowIndex = toIndex - 1; rowIndex >= 0; rowIndex--) {
    if (rows[rowIndex].depth < toDepth - 1) return null;
    if (rows[rowIndex].depth === toDepth - 1) {
      parentRowIndex = rowIndex;
      break;
    }
  }

  if (parentRowIndex < 0) return null;

  const parentRow = rows[parentRowIndex];
  const parent = parentRow.node;
  let paramIndex: number | null = null;

  for (let rowIndex = parentRowIndex + 1; rowIndex < toIndex; rowIndex++) {
    const row = rows[rowIndex];
    if (row.depth !== toDepth || row.parentPath !== parentRow.path) continue;

    const found = findChildParamIndex(parent, row.node);
    if (found !== null) paramIndex = found;
  }

  if (paramIndex === null) {
    for (let rowIndex = toIndex; rowIndex < rows.length; rowIndex++) {
      const row = rows[rowIndex];
      if (row.depth <= parentRow.depth) break;
      if (row.depth !== toDepth || row.parentPath !== parentRow.path) continue;

      const found = findChildParamIndex(parent, row.node);
      if (found !== null) {
        paramIndex = found;
        break;
      }
    }
  }

  if (paramIndex === null) paramIndex = firstChildParamIndex(parent);
  if (paramIndex === null) return null;

  let index = 0;
  for (let rowIndex = 0; rowIndex < toIndex; rowIndex++) {
    const row = rows[rowIndex];
    if (row.parentPath !== parentRow.path || row.depth !== toDepth) continue;
    if (findChildParamIndex(parent, row.node) === paramIndex) index += 1;
  }

  return { parent, parentPath: parentRow.path, paramIndex, index };
}

/**
 * 用显式栈把中立树压平成可见行（子块子节点按参数顺序合并、前序排列）
 * @param blocks 根块数组
 * @returns 前序可见行
 */
export function flattenEventTree(blocks: readonly IEventBlockNode[]): readonly IEventFlattenedRow[] {
  const rows: IEventFlattenedRow[] = [];
  const stack: IEventFlattenTask[] = [];

  for (let index = blocks.length - 1; index >= 0; index--) {
    stack.push({
      node: blocks[index],
      depth: 0,
      path: formatEventBlockPath(null, index),
      parentPath: null,
      indexInParent: index,
    });
  }

  while (stack.length > 0) {
    const task = stack.pop()!;

    rows.push({
      node: task.node,
      depth: task.depth,
      path: task.path,
      parentPath: task.parentPath,
      indexInParent: task.indexInParent,
    });

    const children = getCombinedChildren(task.node);

    for (let index = children.length - 1; index >= 0; index--) {
      const child = children[index];

      stack.push({
        node: child.node,
        depth: task.depth + 1,
        path: formatEventBlockPath(task.path, index),
        parentPath: task.path,
        indexInParent: child.index,
      });
    }
  }

  return rows;
}

/**
 * 按路径找到单个节点
 * @param blocks 根块数组
 * @param path 行路径
 * @returns 节点；路径不存在时为 null
 */
export function findEventBlock(blocks: readonly IEventBlockNode[], path: EventBlockPath): IEventBlockNode | null {
  const steps = parseEventBlockPath(path);
  if (steps === null) return null;

  const firstIndex = steps[0];
  if (firstIndex >= blocks.length) return null;

  let node = blocks[firstIndex];

  for (let stepIndex = 1; stepIndex < steps.length; stepIndex++) {
    const child = resolveCombinedChild(node, steps[stepIndex]);
    if (child === null) return null;

    node = child.node;
  }

  return node;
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
  const root = findEventBlock(blocks, path);
  if (root === null) return null;

  const subtree: IEventBlockNode[] = [];
  const stack: IEventBlockNode[] = [root];

  while (stack.length > 0) {
    const node = stack.pop()!;
    subtree.push(node);

    const children = getCombinedChildren(node);

    for (let index = children.length - 1; index >= 0; index--) stack.push(children[index].node);
  }

  return subtree;
}

/**
 * 在根末尾或指定父块的子块里插入一块
 * @param blocks 根块数组
 * @param node 要插入的节点
 * @param parentPath 父节点路径；根层为 null
 * @param bodyId 目标子块参数的参数数组下标（字符串形式）；为 null 时落到父节点第一个子块
 * @param index 目标下标；负数或越界时追加
 * @returns 新根块数组；父块或子块不存在时返回原数组
 */
export function insertEventBlock(
  blocks: readonly IEventBlockNode[],
  node: IEventBlockNode,
  parentPath: EventBlockPath | null,
  bodyId: string | null,
  index: number,
): readonly IEventBlockNode[] {
  if (parentPath === null) {
    const next = blocks.slice();
    next.splice(clampIndex(index, blocks.length), 0, node);
    return next;
  }

  const segments = parseEventBlockPath(parentPath);
  if (segments === null) return blocks;

  const parent = findEventBlock(blocks, parentPath);
  if (parent === null) return blocks;

  const targetParamIndex = bodyId === null ? firstChildParamIndex(parent) : Number(bodyId);
  if (
    targetParamIndex === null ||
    !Number.isInteger(targetParamIndex) ||
    !isEventNodeArray(parent.params[targetParamIndex])
  ) {
    return blocks;
  }

  const existing = getChildArray(parent, targetParamIndex);
  const nextChildren = existing.slice();
  nextChildren.splice(clampIndex(index, existing.length), 0, node);

  return (
    updateNodeAtPath(blocks, segments, (current) => withChildArray(current, targetParamIndex, nextChildren)) ?? blocks
  );
}

/**
 * 删除一个节点及其子树
 * @param blocks 根块数组
 * @param path 要删除的行路径
 * @returns 新根块数组；路径不存在时返回原数组
 */
export function removeEventBlock(blocks: readonly IEventBlockNode[], path: EventBlockPath): readonly IEventBlockNode[] {
  const segments = parseEventBlockPath(path);
  if (segments === null) return blocks;

  return removeNodeAtPath(blocks, segments) ?? blocks;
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
  const source = locateEventBlock(blocks, fromPath);
  if (source === null) return blocks;

  const target = resolveMoveTarget(blocks, toIndex, toDepth);
  if (target === null) return blocks;
  if (target.parentPath !== null && isPathInside(target.parentPath, fromPath)) return blocks;

  let destinationIndex = target.index;
  const sameContainer = target.parentPath === source.parentPath && target.paramIndex === source.paramIndex;

  if (sameContainer && source.index < destinationIndex) destinationIndex -= 1;
  if (sameContainer && destinationIndex === source.index) return blocks;

  const segments = parseEventBlockPath(fromPath);
  if (segments === null) return blocks;

  const node = findEventBlock(blocks, fromPath);
  const without = removeNodeAtPath(blocks, segments);
  if (node === null || without === null) return blocks;

  let parentPath: EventBlockPath | null = null;

  if (target.parent !== null) {
    const relocated = findEventNodePath(without, target.parent);

    if (relocated !== null) {
      parentPath = relocated;
    } else if (target.parentPath !== null && findEventBlock(without, target.parentPath) !== null) {
      parentPath = target.parentPath;
    } else {
      return blocks;
    }
  }

  const result = insertEventBlock(
    without,
    node,
    parentPath,
    target.paramIndex === null ? null : String(target.paramIndex),
    destinationIndex,
  );

  if (countEventNodes(result) !== countEventNodes(blocks)) return blocks;

  return result;
}

/**
 * 判断一个显式落点是否合法：拒绝越界下标、缺父节点、缺子块与拖进自身子树
 * @param blocks 根块数组
 * @param fromPath 被拖动子树的路径
 * @param target 目标落点
 * @returns 落点合法时为 true
 */
export function isEventSlotTargetValid(
  blocks: readonly IEventBlockNode[],
  fromPath: EventBlockPath,
  target: IEventSlotTarget,
): boolean {
  if (!Number.isInteger(target.index) || target.index < 0) return false;
  if (!Number.isInteger(target.depth) || target.depth < 0) return false;
  if (target.parentPath === null) return true;
  if (target.parentPath === fromPath || isPathInside(target.parentPath, fromPath)) return false;

  const parent = findEventBlock(blocks, target.parentPath);
  if (parent === null) return false;
  if (target.bodyId === null) return false;

  const paramIndex = Number(target.bodyId);
  if (!Number.isInteger(paramIndex) || paramIndex < 0 || paramIndex >= parent.params.length) return false;
  if (!isEventNodeArray(parent.params[paramIndex])) return false;

  return target.index <= getChildArray(parent, paramIndex).length;
}

/**
 * 把一个子树搬到显式落点（指针拖拽用，目标容器由 target 直接给出）
 * @param blocks 根块数组
 * @param fromPath 被移动子树的路径
 * @param target 目标落点
 * @returns 新根块数组；非法落点、路径不存在或原地不动时返回原数组
 */
export function moveEventBlockTo(
  blocks: readonly IEventBlockNode[],
  fromPath: EventBlockPath,
  target: IEventSlotTarget,
): readonly IEventBlockNode[] {
  if (!isEventSlotTargetValid(blocks, fromPath, target)) return blocks;

  const source = locateEventBlock(blocks, fromPath);
  const node = findEventBlock(blocks, fromPath);
  if (source === null || node === null) return blocks;

  let destinationIndex = target.index;
  const targetParamIndex = target.bodyId === null ? null : Number(target.bodyId);
  const sameContainer = target.parentPath === source.parentPath && targetParamIndex === source.paramIndex;

  if (sameContainer && source.index < destinationIndex) destinationIndex -= 1;
  if (sameContainer && destinationIndex === source.index) return blocks;

  const segments = parseEventBlockPath(fromPath);
  if (segments === null) return blocks;

  const without = removeNodeAtPath(blocks, segments);
  if (without === null) return blocks;

  let parentPath: EventBlockPath | null = null;

  if (target.parentPath !== null) {
    const parent = findEventBlock(blocks, target.parentPath);

    if (parent === null) return blocks;

    const relocated = findEventNodePath(without, parent);

    if (relocated !== null) {
      parentPath = relocated;
    } else if (findEventBlock(without, target.parentPath) !== null) {
      parentPath = target.parentPath;
    } else {
      return blocks;
    }
  }

  const result = insertEventBlock(without, node, parentPath, target.bodyId, destinationIndex);

  if (countEventNodes(result) !== countEventNodes(blocks)) return blocks;

  return result;
}

/**
 * 读取一个容器的直接子节点数组：根层就是根数组，子块参数就是该参数值
 * @param blocks 根块数组
 * @param parentPath 容器父路径；根层为 null
 * @param paramIndex 子块参数的参数数组下标；根层为 null
 * @returns 子节点数组；容器不存在或不是节点数组时为 null
 */
function readContainerChildren(
  blocks: readonly IEventBlockNode[],
  parentPath: EventBlockPath | null,
  paramIndex: number | null,
): readonly IEventBlockNode[] | null {
  if (parentPath === null) return blocks;
  if (paramIndex === null) return null;

  const parent = findEventBlock(blocks, parentPath);
  if (parent === null) return null;
  if (!isEventNodeArray(parent.params[paramIndex])) return null;

  return getChildArray(parent, paramIndex);
}

/**
 * 判断两个节点序列是否逐位同一引用（用于识别「落回原位」的空操作）
 * @param left 序列 A
 * @param right 序列 B
 * @returns 长度相同且每个位置都是同一节点时为 true
 */
function isSameNodeSequence(
  left: readonly IEventBlockNode[],
  right: readonly IEventBlockNode[],
): boolean {
  if (left.length !== right.length) return false;

  for (let index = 0; index < left.length; index++) {
    if (left[index] !== right[index]) return false;
  }

  return true;
}

/**
 * 判断一个显式落点对整组同父级选中项是否都合法（目标不得落在任一成员的子树内）
 * @param blocks 根块数组
 * @param fromPaths 被拖动子树的根路径集合
 * @param target 目标落点
 * @returns 所有来源都合法时为 true
 */
export function isEventGroupSlotTargetValid(
  blocks: readonly IEventBlockNode[],
  fromPaths: readonly EventBlockPath[],
  target: IEventSlotTarget,
): boolean {
  if (fromPaths.length === 0) return false;

  for (const path of fromPaths) {
    if (!isEventSlotTargetValid(blocks, path, target)) return false;
  }

  return true;
}

/**
 * 把一组同父级的子树整组搬到显式落点：按原顺序插入，只产出一棵新树
 * @param blocks 根块数组
 * @param fromPaths 被移动子树的根路径集合；必须同父级
 * @param target 目标落点
 * @returns 新根块数组；非法落点、来源不同父级、原地不动时返回原数组
 */
export function moveEventBlocks(
  blocks: readonly IEventBlockNode[],
  fromPaths: readonly EventBlockPath[],
  target: IEventSlotTarget,
): readonly IEventBlockNode[] {
  const firstPath = fromPaths[0];
  if (firstPath === undefined) return blocks;
  if (fromPaths.length === 1) return moveEventBlockTo(blocks, firstPath, target);
  if (!isEventGroupSlotTargetValid(blocks, fromPaths, target)) return blocks;

  const sources = fromPaths.map((path): { readonly path: EventBlockPath; readonly location: IEventNodeLocation | null } => {
    return { path, location: locateEventBlock(blocks, path) };
  });
  const firstLocation = sources[0].location;
  if (firstLocation === null) return blocks;

  const groupParentPath = firstLocation.parentPath;
  const groupParamIndex = firstLocation.paramIndex;

  for (const source of sources) {
    const location = source.location;

    if (location === null) return blocks;
    if (location.parentPath !== groupParentPath || location.paramIndex !== groupParamIndex) return blocks;
  }

  for (const outer of sources) {
    for (const inner of sources) {
      if (outer === inner) continue;
      if (isPathInside(inner.path, outer.path)) return blocks;
    }
  }

  const targetParamIndex = target.bodyId === null ? null : Number(target.bodyId);
  const targetParent = target.parentPath === null ? null : findEventBlock(blocks, target.parentPath);

  if (target.parentPath !== null && targetParent === null) return blocks;

  const sameContainer = target.parentPath === groupParentPath && targetParamIndex === groupParamIndex;
  const originalChildren = sameContainer ? readContainerChildren(blocks, groupParentPath, groupParamIndex) : null;

  const ordered = sources
    .slice()
    .sort((left, right): number => {
      const leftIndex = left.location === null ? 0 : left.location.index;
      const rightIndex = right.location === null ? 0 : right.location.index;

      return rightIndex - leftIndex;
    });

  let without = blocks;
  const collected: IEventBlockNode[] = [];

  for (const source of ordered) {
    const node = findEventBlock(without, source.path);

    if (node === null) return blocks;

    collected.unshift(node);
    without = removeEventBlock(without, source.path);
  }

  let destinationIndex = target.index;

  for (const source of sources) {
    const location = source.location;

    if (location === null) return blocks;
    if (
      location.parentPath === target.parentPath &&
      location.paramIndex === targetParamIndex &&
      location.index < target.index
    ) {
      destinationIndex -= 1;
    }
  }

  let parentPathAfterRemoval: EventBlockPath | null = null;

  if (targetParent !== null) {
    const relocated = findEventNodePath(without, targetParent);

    if (relocated === null) return blocks;

    parentPathAfterRemoval = relocated;
  }

  let result = without;
  let insertIndex = Math.max(0, destinationIndex);

  for (const node of collected) {
    const inserted = insertEventBlock(result, node, parentPathAfterRemoval, target.bodyId, insertIndex);

    if (inserted === result) return blocks;

    result = inserted;
    insertIndex += 1;
  }

  if (countEventNodes(result) !== countEventNodes(blocks)) return blocks;

  if (originalChildren !== null) {
    const nextChildren = readContainerChildren(result, parentPathAfterRemoval, targetParamIndex);

    if (nextChildren !== null && isSameNodeSequence(originalChildren, nextChildren)) return blocks;
  }

  return result;
}

/**
 * 修改一个参数（按数据数组下标）
 * @param blocks 根块数组
 * @param path 行路径
 * @param paramIndex 参数在数据数组里的下标（只数可变参数）
 * @param value 新参数值
 * @returns 新根块数组；路径不存在或值为非有限数时返回原数组
 */
export function setEventParam(
  blocks: readonly IEventBlockNode[],
  path: EventBlockPath,
  paramIndex: number,
  value: unknown,
): readonly IEventBlockNode[] {
  if (typeof value === 'number' && !Number.isFinite(value)) return blocks;

  const segments = parseEventBlockPath(path);
  if (segments === null) return blocks;

  return (
    updateNodeAtPath(blocks, segments, (node) => {
      const params = node.params.slice();
      params[paramIndex] = value;

      return { ...node, params };
    }) ?? blocks
  );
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
  const source = locateEventBlock(blocks, fromPath);
  if (source === null) return false;

  const target = resolveMoveTarget(blocks, toIndex, toDepth);
  if (target === null) return false;

  return target.parentPath === null || !isPathInside(target.parentPath, fromPath);
}

/** 剪贴板规范化计数器 */
interface IClipboardCloneCounter {
  /** 已克隆的块数 */
  blocks: number;
}

/**
 * 判断一个键是否为会改动对象原型链的危险键
 * @param key 待判断的键
 * @returns 为 `__proto__` / `constructor` / `prototype` 之一时为 true
 */
function isUnsafeClipboardKey(key: string): boolean {
  return key === '__proto__' || key === 'constructor' || key === 'prototype';
}

/**
 * 按不可信输入递归克隆一个参数值：数组逐项、普通对象逐键、数字必须是有限数
 * @param value 待克隆的值
 * @param depth 该值所属节点的深度；子块子节点深度为 depth + 1
 * @param counter 块计数器
 * @returns 克隆后的新值
 */
function cloneClipboardValue(value: unknown, depth: number, counter: IClipboardCloneCounter): unknown {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('剪贴板参数值不得为 NaN / Infinity');
    return value;
  }

  if (typeof value === 'string' || typeof value === 'boolean' || value === null || value === undefined) return value;

  if (Array.isArray(value)) {
    if (value.every((item) => isEventBlockNodeLike(item))) {
      return value.map((item) => cloneClipboardNode(item, depth + 1, counter));
    }

    return value.map((item) => cloneClipboardValue(item, depth, counter));
  }

  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const result: Record<string, unknown> = Object.create(null);

    for (const key of Object.keys(record).sort()) {
      if (isUnsafeClipboardKey(key)) continue;
      result[key] = cloneClipboardValue(record[key], depth, counter);
    }

    return result;
  }

  throw new Error('剪贴板里出现无法规范化的值');
}

/**
 * 按不可信输入校验并克隆一个块节点：类型非空字符串、参数数组、块数 / 深度上限
 * @param input 待校验的节点
 * @param depth 当前节点深度
 * @param counter 块计数器
 * @returns 克隆后的新节点
 */
function cloneClipboardNode(input: unknown, depth: number, counter: IClipboardCloneCounter): IEventBlockNode {
  if (depth > EVENT_CLIPBOARD_MAX_DEPTH) throw new Error(`剪贴板深度超过上限 ${EVENT_CLIPBOARD_MAX_DEPTH}`);
  if (typeof input !== 'object' || input === null) throw new Error('剪贴板节点必须是对象');

  const record = input as Record<string, unknown>;
  const type = record.type;

  if (typeof type !== 'string' || type.length === 0) throw new Error('剪贴板节点必须带非空 type');
  if (!Array.isArray(record.params)) throw new Error('剪贴板节点的 params 必须是数组');

  counter.blocks += 1;
  if (counter.blocks > EVENT_CLIPBOARD_MAX_BLOCKS) {
    throw new Error(`剪贴板块数超过上限 ${EVENT_CLIPBOARD_MAX_BLOCKS}`);
  }

  const params = record.params.map((item) => cloneClipboardValue(item, depth, counter));

  if (record.raw === undefined) return { type, params };

  return { type, params, raw: cloneClipboardValue(record.raw, depth, counter) };
}

/**
 * 粘贴前对内存内容做形状校验与规范化：不合格内容整批丢弃，绝不部分入树
 * @param input 待校验的剪贴板内容（不可信）
 * @returns 规范化后的新节点数组；不合格或为空时为 null
 */
export function normalizeClipboardBlocks(input: unknown): readonly IEventBlockNode[] | null {
  if (!Array.isArray(input) || input.length === 0) return null;

  const counter: IClipboardCloneCounter = { blocks: 0 };
  const nodes: IEventBlockNode[] = [];

  try {
    for (const item of input) nodes.push(cloneClipboardNode(item, 0, counter));
  } catch {
    return null;
  }

  return nodes;
}

/**
 * 复制用递归克隆：只深拷贝一棵子树，不做形状规范化、不校验上限
 * @param value 待克隆的值
 * @returns 克隆后的新值；无法深拷贝的标量按原引用返回
 */
function cloneSubtreeValue(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return value;

  if (Array.isArray(value)) {
    return value.map((item) =>
      isEventBlockNodeLike(item) ? cloneEventBlockSubtree(item) : cloneSubtreeValue(item),
    );
  }

  const record = value as Record<string, unknown>;
  const result: Record<string, unknown> = Object.create(null);

  for (const key of Object.keys(record)) {
    if (isUnsafeClipboardKey(key)) continue;
    result[key] = cloneSubtreeValue(record[key]);
  }

  return result;
}

/**
 * 只克隆一棵子树（复制用）：保留参数、子块与未注册块原文，不跑整树规范化
 * @param node 要克隆的子树根节点
 * @returns 全新的子树根节点
 */
export function cloneEventBlockSubtree(node: IEventBlockNode): IEventBlockNode {
  const params = node.params.map((item): unknown => cloneSubtreeValue(item));

  if (node.raw === undefined) return { type: node.type, params };

  return { type: node.type, params, raw: cloneSubtreeValue(node.raw) };
}
