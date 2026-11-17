import {
  EventBlockPath,
  EventSlotKind,
  IEventBlockNode,
  IEventFlattenedRow,
  IEventSlot,
  IEventSlotTarget,
} from '../types';

// 事件树纯函数：压平、查找、插入、删除、移动、改参数、改值槽与落点合法性。
// 压平与子树查找使用显式栈，全树遍历绝不递归；只有沿单条路径的克隆使用深度递归（受 EVENT_MAX_DEPTH 约束）。
// 路径是「数字段」与「值槽段」的组合：数字段是合并 body 序列或值槽数组里的下标（如 `0.1`），
// 值槽段写成 `#<转义后的值槽 id>` 且后面必须紧跟数字段（如 `0#value.0`、`0#value.0#initial.1`）。

/** 单个数字段的形状：非负整数，禁止前导零 */
const EVENT_PATH_INDEX_PATTERN = /^(?:0|[1-9]\d*)$/;

/** 值槽段前缀 */
const EVENT_PATH_SLOT_PREFIX = '#';

interface IEventCombinedChild {
  /** 子节点所属的 body id */
  readonly bodyId: string;
  /** 子节点在所属 body 里的下标 */
  readonly index: number;
  /** 子节点本身 */
  readonly node: IEventBlockNode;
}

interface IEventIndexStep {
  /** 步骤种类：进入一个容器数组 */
  readonly kind: 'index';
  /** 在容器数组里的下标 */
  readonly index: number;
}

interface IEventSlotStep {
  /** 步骤种类：进入一个具名值槽 */
  readonly kind: 'slot';
  /** 值槽 id */
  readonly slotId: string;
}

/** 路径步骤：进入一个容器数组，或进入一个具名值槽 */
type IEventPathStep = IEventIndexStep | IEventSlotStep;

interface IEventContainerRef {
  /** 容器种类 */
  readonly kind: 'root' | 'body' | 'slot';
  /** body 容器对应的 body id；根容器与值槽容器为 undefined */
  readonly bodyId?: string;
  /** 值槽容器对应的值槽 id；根容器与 body 容器为 undefined */
  readonly slotId?: string;
}

interface IEventNodeLocation {
  /** 节点所在的父节点路径；根层为 null */
  readonly parentPath: EventBlockPath | null;
  /** 节点所在的 body id；根层或值槽子块为 null */
  readonly bodyId: string | null;
  /** 节点所在的值槽 id；body 子块与根层为 null */
  readonly slotId: string | null;
  /** 节点在所在 body、值槽数组或根数组里的下标 */
  readonly index: number;
}

interface IEventMoveTarget {
  /** 目标父节点本身；根层为 null */
  readonly parent: IEventBlockNode | null;
  /** 目标父节点的路径；根层为 null */
  readonly parentPath: EventBlockPath | null;
  /** 目标 body id；根层为 null */
  readonly bodyId: string | null;
  /** 目标下标（该容器内、尚未扣除被移除的源节点） */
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
  /** 当前节点在所属 body、值槽数组或根数组里的下标 */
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
 * 把值槽 id 转义成路径段载荷
 * @param slotId 值槽 id
 * @returns 转义后的载荷；`%`、`#`、`.` 分别变成 `%25`、`%23`、`%2E`
 */
function encodeEventSlotPathSegment(slotId: string): string {
  return slotId.replace(/%/g, '%25').replace(/#/g, '%23').replace(/\./g, '%2E');
}

/**
 * 把路径里的值槽段载荷还原成值槽 id
 * @param segment 值槽段载荷
 * @returns 值槽 id；出现非法 `%` 序列时为 null
 */
function decodeEventSlotPathSegment(segment: string): string | null {
  let decoded = '';

  for (let index = 0; index < segment.length; index++) {
    const char = segment[index];

    if (char !== '%') {
      decoded += char;
      continue;
    }

    const code = segment.slice(index + 1, index + 3).toUpperCase();

    if (code === '25') decoded += '%';
    else if (code === '23') decoded += '#';
    else if (code === '2E') decoded += '.';
    else return null;

    index += 2;
  }

  return decoded;
}

/**
 * 拼一条绝对路径：根 `a`、body 子块 `a.b`、值槽子块 `a#slot.b`
 * @param parentPath 父行路径；根层为 null
 * @param container 子块所在容器
 * @param index 子块在容器里的下标
 * @returns 绝对路径
 */
function formatEventBlockPath(
  parentPath: EventBlockPath | null,
  container: IEventContainerRef,
  index: number,
): EventBlockPath {
  if (container.kind === 'root') return `${index}`;

  if (container.kind === 'slot') {
    const prefix = parentPath === null ? '' : parentPath;

    return `${prefix}${EVENT_PATH_SLOT_PREFIX}${encodeEventSlotPathSegment(container.slotId!)}.${index}`;
  }

  return parentPath === null ? `${index}` : `${parentPath}.${index}`;
}

/**
 * 把 `0.1.2`、`0#value.0` 形式的路径拆成步骤数组
 * @param path 行路径
 * @returns 步骤数组；首段不是数字、值槽段后没有数字段或转义非法时为 null
 */
function parseEventBlockPath(path: EventBlockPath): readonly IEventPathStep[] | null {
  const sections = path.split('.');
  const steps: IEventPathStep[] = [];

  for (const section of sections) {
    if (section === '') return null;

    const slotIndex = section.indexOf(EVENT_PATH_SLOT_PREFIX);
    const indexPart = slotIndex === -1 ? section : section.slice(0, slotIndex);

    if (!EVENT_PATH_INDEX_PATTERN.test(indexPart)) return null;

    steps.push({ kind: 'index', index: Number(indexPart) });

    if (slotIndex === -1) continue;

    const slotSegment = section.slice(slotIndex + 1);
    if (slotSegment === '' || slotSegment.includes(EVENT_PATH_SLOT_PREFIX)) return null;

    const slotId = decodeEventSlotPathSegment(slotSegment);
    if (slotId === null) return null;

    steps.push({ kind: 'slot', slotId });
  }

  if (steps.length === 0 || steps[steps.length - 1].kind !== 'index') return null;

  return steps;
}

/**
 * 把一个节点的全部 body 子块按声明顺序合并成一条序列
 * @param node 父节点
 * @returns 带 body id 与 body 内下标的子节点序列
 */
function getCombinedChildren(node: IEventBlockNode): readonly IEventCombinedChild[] {
  const children: IEventCombinedChild[] = [];

  for (const bodyId of Object.keys(node.bodies)) {
    const bodyBlocks = node.bodies[bodyId];

    for (let index = 0; index < bodyBlocks.length; index++) {
      children.push({ bodyId, index, node: bodyBlocks[index] });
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

  for (const bodyId of Object.keys(node.bodies)) {
    const bodyBlocks = node.bodies[bodyId];
    const localIndex = combinedIndex - offset;

    if (localIndex < bodyBlocks.length) return { bodyId, index: localIndex, node: bodyBlocks[localIndex] };

    offset += bodyBlocks.length;
  }

  return null;
}

/**
 * 按路径定位节点所在容器
 * @param blocks 根块数组
 * @param path 行路径
 * @returns 父路径、body id / 值槽 id 与容器内下标；路径不存在时为 null
 */
function locateEventBlock(blocks: readonly IEventBlockNode[], path: EventBlockPath): IEventNodeLocation | null {
  const steps = parseEventBlockPath(path);
  if (steps === null) return null;

  const firstStep = steps[0];
  if (firstStep.kind !== 'index' || firstStep.index >= blocks.length) return null;

  let node = blocks[firstStep.index];
  let nodePath = formatEventBlockPath(null, { kind: 'root' }, firstStep.index);
  let parentPath: EventBlockPath | null = null;
  let bodyId: string | null = null;
  let slotId: string | null = null;
  let index = firstStep.index;
  let stepIndex = 1;

  while (stepIndex < steps.length) {
    const step = steps[stepIndex];

    if (step.kind === 'slot') {
      const slot = node.values[step.slotId];
      if (slot === undefined || slot.kind !== EventSlotKind.Blocks) return null;

      const childStep = steps[stepIndex + 1];
      if (childStep === undefined || childStep.kind !== 'index' || childStep.index >= slot.blocks.length) return null;

      parentPath = nodePath;
      bodyId = null;
      slotId = step.slotId;
      index = childStep.index;
      node = slot.blocks[childStep.index];
      nodePath = formatEventBlockPath(parentPath, { kind: 'slot', slotId }, childStep.index);
      stepIndex += 2;
      continue;
    }

    const child = resolveCombinedChild(node, step.index);
    if (child === null) return null;

    parentPath = nodePath;
    bodyId = child.bodyId;
    slotId = null;
    index = child.index;
    node = child.node;
    nodePath = formatEventBlockPath(parentPath, { kind: 'body', bodyId: child.bodyId }, step.index);
    stepIndex += 1;
  }

  return { parentPath, bodyId, slotId, index };
}

/**
 * 沿路径把单个节点替换成 updater 的结果，未命中的兄弟节点保持原引用
 * @param blocks 根块数组
 * @param steps 路径步骤数组
 * @param updater 替换回调
 * @returns 新根块数组；路径不存在或值槽已退化为手写代码时为 null
 */
function updateNodeAtPath(
  blocks: readonly IEventBlockNode[],
  steps: readonly IEventPathStep[],
  updater: EventNodeUpdater,
): readonly IEventBlockNode[] | null {
  const step = steps[0];
  if (step === undefined || step.kind !== 'index' || step.index >= blocks.length) return null;

  const node = blocks[step.index];

  if (steps.length === 1) {
    const next = blocks.slice();
    next[step.index] = updater(node);
    return next;
  }

  const nextStep = steps[1];
  let rebuilt: IEventBlockNode;

  if (nextStep.kind === 'slot') {
    const slot = node.values[nextStep.slotId];
    if (slot === undefined || slot.kind !== EventSlotKind.Blocks) return null;

    const nextSlotBlocks = updateNodeAtPath(slot.blocks, steps.slice(2), updater);
    if (nextSlotBlocks === null) return null;

    rebuilt = { ...node, values: { ...node.values, [nextStep.slotId]: { ...slot, blocks: nextSlotBlocks } } };
  } else {
    const child = resolveCombinedChild(node, nextStep.index);
    if (child === null) return null;

    const bodyBlocks = node.bodies[child.bodyId];
    const nextBody = updateNodeAtPath(bodyBlocks, [{ kind: 'index', index: child.index }, ...steps.slice(2)], updater);
    if (nextBody === null) return null;

    rebuilt = { ...node, bodies: { ...node.bodies, [child.bodyId]: nextBody } };
  }

  const next = blocks.slice();
  next[step.index] = rebuilt;
  return next;
}

/**
 * 沿路径删除一个节点（连同子树），未命中的兄弟节点保持原引用
 * @param blocks 根块数组
 * @param steps 路径步骤数组
 * @returns 新根块数组；路径不存在或值槽已退化为手写代码时为 null
 */
function removeNodeAtPath(
  blocks: readonly IEventBlockNode[],
  steps: readonly IEventPathStep[],
): readonly IEventBlockNode[] | null {
  const step = steps[0];
  if (step === undefined || step.kind !== 'index' || step.index >= blocks.length) return null;

  if (steps.length === 1) return blocks.slice(0, step.index).concat(blocks.slice(step.index + 1));

  const node = blocks[step.index];
  const nextStep = steps[1];
  let rebuilt: IEventBlockNode;

  if (nextStep.kind === 'slot') {
    const slot = node.values[nextStep.slotId];
    if (slot === undefined || slot.kind !== EventSlotKind.Blocks) return null;

    const nextSlotBlocks = removeNodeAtPath(slot.blocks, steps.slice(2));
    if (nextSlotBlocks === null) return null;

    rebuilt = { ...node, values: { ...node.values, [nextStep.slotId]: { ...slot, blocks: nextSlotBlocks } } };
  } else {
    const child = resolveCombinedChild(node, nextStep.index);
    if (child === null) return null;

    const bodyBlocks = node.bodies[child.bodyId];
    const nextBody = removeNodeAtPath(bodyBlocks, [{ kind: 'index', index: child.index }, ...steps.slice(2)]);
    if (nextBody === null) return null;

    rebuilt = { ...node, bodies: { ...node.bodies, [child.bodyId]: nextBody } };
  }

  const next = blocks.slice();
  next[step.index] = rebuilt;
  return next;
}

/**
 * 判断一条路径是否落在某个子树内（含子树根自身与它的值槽子块）
 * @param path 待判断的路径
 * @param ancestor 子树根路径
 * @returns 落在子树内时为 true
 */
function isPathInside(path: EventBlockPath, ancestor: EventBlockPath): boolean {
  return (
    path === ancestor || path.startsWith(`${ancestor}.`) || path.startsWith(`${ancestor}${EVENT_PATH_SLOT_PREFIX}`)
  );
}

/**
 * 在合并子序列里找第 combinedIndex 个下标之后要插入的下标
 * @param length 合并子序列长度
 * @param index 目标下标；负数或越界时追加
 * @returns 合法下标
 */
function clampIndex(index: number, length: number): number {
  if (!Number.isFinite(index) || index < 0 || index > length) return length;

  return Math.trunc(index);
}

/**
 * 判断一个节点是否属于指定 body
 * @param node 父节点
 * @param bodyId body id
 * @param child 待查找的子节点
 * @returns 属于该 body 时为 true
 */
function bodyContains(node: IEventBlockNode, bodyId: string, child: IEventBlockNode): boolean {
  return node.bodies[bodyId].includes(child);
}

/**
 * 找子节点所在的 body id
 * @param node 父节点
 * @param child 待查找的子节点
 * @returns body id；不在任何 body 里时为 null
 */
function findBodyOfChild(node: IEventBlockNode, child: IEventBlockNode): string | null {
  for (const bodyId of Object.keys(node.bodies)) {
    if (bodyContains(node, bodyId, child)) return bodyId;
  }

  return null;
}

/**
 * 统计整棵树的节点总数（含 body 子块与结构化值槽子块），用显式栈遍历
 * @param blocks 根块数组
 * @returns 节点总数
 */
function countEventNodes(blocks: readonly IEventBlockNode[]): number {
  let count = 0;
  const stack: IEventBlockNode[] = [...blocks];

  while (stack.length > 0) {
    const node = stack.pop()!;
    count += 1;

    for (const bodyId of Object.keys(node.bodies)) {
      for (const child of node.bodies[bodyId]) stack.push(child);
    }

    for (const slotId of Object.keys(node.values)) {
      const slot = node.values[slotId];

      if (slot.kind !== EventSlotKind.Blocks) continue;

      for (const child of slot.blocks) stack.push(child);
    }
  }

  return count;
}

/**
 * 按对象身份找回节点路径（含 body 子块与结构化值槽子块），用显式栈遍历
 * @param blocks 根块数组
 * @param target 目标节点
 * @returns 该节点的绝对路径；不在当前树里时为 null
 */
function findEventNodePath(blocks: readonly IEventBlockNode[], target: IEventBlockNode): EventBlockPath | null {
  const stack: IEventNodeSearchTask[] = [];

  for (let index = blocks.length - 1; index >= 0; index--) {
    stack.push({ node: blocks[index], path: formatEventBlockPath(null, { kind: 'root' }, index) });
  }

  while (stack.length > 0) {
    const task = stack.pop()!;
    if (task.node === target) return task.path;

    const slotIds = Object.keys(task.node.values);

    for (let slotIndex = slotIds.length - 1; slotIndex >= 0; slotIndex--) {
      const slotId = slotIds[slotIndex];
      const slot = task.node.values[slotId];

      if (slot.kind !== EventSlotKind.Blocks) continue;

      for (let index = slot.blocks.length - 1; index >= 0; index--) {
        stack.push({
          node: slot.blocks[index],
          path: formatEventBlockPath(task.path, { kind: 'slot', slotId }, index),
        });
      }
    }

    const children = getCombinedChildren(task.node);

    for (let index = children.length - 1; index >= 0; index--) {
      const child = children[index];

      stack.push({
        node: child.node,
        path: formatEventBlockPath(task.path, { kind: 'body', bodyId: child.bodyId }, index),
      });
    }
  }

  return null;
}

/**
 * 把「压平行下标 + 目标深度」换算成目标容器与下标
 * @param blocks 根块数组
 * @param toIndex 插入位置在压平行里的下标
 * @param toDepth 目标深度
 * @returns 目标容器；落点非法（越界 / 隔层悬挂 / 落进值槽）时为 null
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

    return { parent: null, parentPath: null, bodyId: null, index };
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
  let bodyChildCount = 0;
  let slotChildCount = 0;
  let childrenBeforeLine = 0;

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex];
    if (row.depth !== toDepth || row.parentPath !== parentRow.path) continue;

    if (row.path.startsWith(`${parentRow.path}${EVENT_PATH_SLOT_PREFIX}`)) slotChildCount += 1;
    else bodyChildCount += 1;

    if (rowIndex < toIndex) childrenBeforeLine += 1;
  }

  // 值槽子块排在 body 子块之后；插入线落在值槽区间时目标容器是值槽，拖拽不往值槽里塞块
  if (slotChildCount > 0 && childrenBeforeLine >= bodyChildCount) return null;

  const parent = parentRow.node;
  let bodyId: string | null = null;

  for (let rowIndex = toIndex - 1; rowIndex > parentRowIndex; rowIndex--) {
    const row = rows[rowIndex];
    if (row.depth !== toDepth || row.parentPath !== parentRow.path) continue;

    bodyId = findBodyOfChild(parent, row.node);
    if (bodyId !== null) break;
  }

  if (bodyId === null) {
    for (let rowIndex = parentRowIndex + 1; rowIndex < rows.length; rowIndex++) {
      const row = rows[rowIndex];
      if (row.depth <= parentRow.depth) break;
      if (row.depth !== toDepth || row.parentPath !== parentRow.path) continue;

      bodyId = findBodyOfChild(parent, row.node);
      if (bodyId !== null) break;
    }
  }

  if (bodyId === null) {
    const bodyIds = Object.keys(parent.bodies);
    bodyId = bodyIds.length > 0 ? bodyIds[0] : null;
  }

  if (bodyId === null) return null;

  let index = 0;
  for (let rowIndex = 0; rowIndex < toIndex; rowIndex++) {
    const row = rows[rowIndex];
    if (row.parentPath !== parentRow.path || row.depth !== toDepth) continue;
    if (bodyContains(parent, bodyId, row.node)) index += 1;
  }

  return { parent, parentPath: parentRow.path, bodyId, index };
}

/**
 * 用显式栈把中立树压平成可见行（body 子块在前、结构化值槽子块在后）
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
      path: formatEventBlockPath(null, { kind: 'root' }, index),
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

    const slotIds = Object.keys(task.node.values);

    for (let slotIndex = slotIds.length - 1; slotIndex >= 0; slotIndex--) {
      const slotId = slotIds[slotIndex];
      const slot = task.node.values[slotId];

      if (slot.kind !== EventSlotKind.Blocks) continue;

      for (let index = slot.blocks.length - 1; index >= 0; index--) {
        stack.push({
          node: slot.blocks[index],
          depth: task.depth + 1,
          path: formatEventBlockPath(task.path, { kind: 'slot', slotId }, index),
          parentPath: task.path,
          indexInParent: index,
        });
      }
    }

    const children = getCombinedChildren(task.node);

    for (let index = children.length - 1; index >= 0; index--) {
      const child = children[index];

      stack.push({
        node: child.node,
        depth: task.depth + 1,
        path: formatEventBlockPath(task.path, { kind: 'body', bodyId: child.bodyId }, index),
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
 * @returns 节点；路径不存在或值槽已退化为手写代码时为 null
 */
export function findEventBlock(blocks: readonly IEventBlockNode[], path: EventBlockPath): IEventBlockNode | null {
  const steps = parseEventBlockPath(path);
  if (steps === null) return null;

  const firstStep = steps[0];
  if (firstStep.kind !== 'index' || firstStep.index >= blocks.length) return null;

  let node = blocks[firstStep.index];
  let stepIndex = 1;

  while (stepIndex < steps.length) {
    const step = steps[stepIndex];

    if (step.kind === 'slot') {
      const slot = node.values[step.slotId];
      if (slot === undefined || slot.kind !== EventSlotKind.Blocks) return null;

      const childStep = steps[stepIndex + 1];
      if (childStep === undefined || childStep.kind !== 'index' || childStep.index >= slot.blocks.length) return null;

      node = slot.blocks[childStep.index];
      stepIndex += 2;
      continue;
    }

    const child = resolveCombinedChild(node, step.index);
    if (child === null) return null;

    node = child.node;
    stepIndex += 1;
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

    const valueKeys = Object.keys(node.values);

    for (let index = valueKeys.length - 1; index >= 0; index--) {
      const slot = node.values[valueKeys[index]];
      if (slot.kind !== EventSlotKind.Blocks) continue;

      for (let childIndex = slot.blocks.length - 1; childIndex >= 0; childIndex--) {
        stack.push(slot.blocks[childIndex]);
      }
    }

    const children = getCombinedChildren(node);

    for (let index = children.length - 1; index >= 0; index--) {
      stack.push(children[index].node);
    }
  }

  return subtree;
}

/**
 * 在根末尾 / 指定行的 body 里插入一块
 * @param blocks 根块数组
 * @param node 要插入的节点
 * @param parentPath 父节点路径；根层为 null
 * @param bodyId 目标 body id；为 null 时落到父节点的第一个 body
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
  if (parentPath === null) {
    const next = blocks.slice();
    next.splice(clampIndex(index, blocks.length), 0, node);
    return next;
  }

  const segments = parseEventBlockPath(parentPath);
  if (segments === null) return blocks;

  const parent = findEventBlock(blocks, parentPath);
  if (parent === null) return blocks;

  const bodyIds = Object.keys(parent.bodies);
  const targetBodyId = bodyId ?? (bodyIds.length > 0 ? bodyIds[0] : null);
  if (targetBodyId === null || !Object.prototype.hasOwnProperty.call(parent.bodies, targetBodyId)) return blocks;

  const bodyBlocks = parent.bodies[targetBodyId];
  const nextBody = bodyBlocks.slice();
  nextBody.splice(clampIndex(index, bodyBlocks.length), 0, node);

  return (
    updateNodeAtPath(blocks, segments, (current) => ({
      ...current,
      bodies: { ...current.bodies, [targetBodyId]: nextBody },
    })) ?? blocks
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
  const sameContainer =
    target.parentPath === source.parentPath && target.bodyId === source.bodyId && source.slotId === null;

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
      // 移除源节点会克隆它路径上的祖先，目标父正好是祖先时按身份找不回；祖先自身路径不变，改按路径兜底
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
 * 判断一个显式槽位落点是否合法：拒绝越界下标、缺父节点、缺 body 与拖进自身子树
 * @param blocks 根块数组
 * @param fromPath 被拖动子树的路径
 * @param target 目标槽位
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
  if (!Object.prototype.hasOwnProperty.call(parent.bodies, target.bodyId)) return false;

  return target.index <= parent.bodies[target.bodyId].length;
}

/**
 * 把一个子树搬到显式槽位落点（指针拖拽用，目标容器由 target 直接给出）
 * @param blocks 根块数组
 * @param fromPath 被移动子树的路径
 * @param target 目标槽位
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
  const sameContainer =
    target.parentPath === source.parentPath && target.bodyId === source.bodyId && source.slotId === null;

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
      // 移除源节点会克隆它路径上的祖先，目标父正好是祖先时按身份找不回；祖先自身路径不变，改按路径兜底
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
  if (typeof value === 'number' && !Number.isFinite(value)) return blocks;

  const segments = parseEventBlockPath(path);
  if (segments === null) return blocks;

  return (
    updateNodeAtPath(blocks, segments, (node) => ({
      ...node,
      params: { ...node.params, [paramId]: value },
    })) ?? blocks
  );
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
  const segments = parseEventBlockPath(path);
  if (segments === null) return blocks;

  return (
    updateNodeAtPath(blocks, segments, (node) => ({
      ...node,
      values: { ...node.values, [slotId]: slot },
    })) ?? blocks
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
