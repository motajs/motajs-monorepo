import { EventBlockPath, IEventSlotRect, IEventSlotTarget, IEventVisualBlock, IEventVisualTree } from '../types';

// 槽位测量：从已渲染的树 DOM 里收集每个落点的矩形，全部换算成容器内容坐标。
// 树内移动拖拽与调色板拖拽共用这一份测量（从 BlockTree 搬出），两边的落点口径因此完全一致。

/** 块行元素的 data-test-id 前缀，用来从 DOM 反查路径 */
const ROW_TEST_ID_PREFIX = 'event-block-row-';

interface IVisualRowIndexEntry {
  /** 该行对应的视觉块 */
  readonly block: IEventVisualBlock;
  /** 该行在压平行里的下标 */
  readonly rowIndex: number;
  /** 该行子树（含自身）的行数 */
  readonly subtreeSize: number;
}

/**
 * 给一段同一层的视觉块按压平顺序编号，并把每块的行号与子树行数记进索引
 * @param blocks 同一层的视觉块
 * @param startIndex 这一段第一个块的行下标
 * @param indexes 路径到行号 / 子树行数的索引，就地写入
 * @returns 这一段之后的下一个行下标
 */
function indexVisualBlocks(
  blocks: readonly IEventVisualBlock[],
  startIndex: number,
  indexes: Map<EventBlockPath, IVisualRowIndexEntry>,
): number {
  let cursor = startIndex;

  for (const block of blocks) cursor = indexVisualBlock(block, cursor, indexes);

  return cursor;
}

/**
 * 给单个视觉块编号，再递归编号它的 body 子块与值槽子块（顺序与压平行一致）
 * @param block 视觉块
 * @param startIndex 该块自己的行下标
 * @param indexes 路径到行号 / 子树行数的索引，就地写入
 * @returns 该块整棵子树之后的下一个行下标
 */
function indexVisualBlock(
  block: IEventVisualBlock,
  startIndex: number,
  indexes: Map<EventBlockPath, IVisualRowIndexEntry>,
): number {
  let cursor = startIndex + 1;

  for (const body of block.bodies) cursor = indexVisualBlocks(body.blocks, cursor, indexes);
  for (const value of block.values) cursor = indexVisualBlocks(value.blocks, cursor, indexes);

  indexes.set(block.path, { block, rowIndex: startIndex, subtreeSize: cursor - startIndex });

  return cursor;
}

/**
 * 算一条槽位在压平行里的下标，只给让位动画用：body 槽取该 body 第 index 个子块的行号，
 * 没有第 index 个子块时取最后一个子块的后一行，空 body 取父块子树结束的下一行
 * @param target 槽位落点
 * @param indexes 路径到行号 / 子树行数的索引
 * @param rowCount 整棵树的压平行行数
 * @returns 压平行下标
 */
function resolveSlotRowIndex(
  target: IEventSlotTarget,
  indexes: ReadonlyMap<EventBlockPath, IVisualRowIndexEntry>,
  rowCount: number,
): number {
  if (target.parentPath === null) return rowCount;

  const parent = indexes.get(target.parentPath);

  if (parent === undefined) return rowCount;

  const body = parent.block.bodies.find((candidate) => candidate.bodyId === target.bodyId);
  if (body === undefined) return parent.rowIndex + parent.subtreeSize;

  const child = body.blocks[target.index];

  if (child !== undefined) {
    const entry = indexes.get(child.path);

    if (entry !== undefined) return entry.rowIndex;
  }

  const last = body.blocks[body.blocks.length - 1];

  if (last !== undefined) {
    const entry = indexes.get(last.path);

    if (entry !== undefined) return entry.rowIndex + entry.subtreeSize;
  }

  return parent.rowIndex + parent.subtreeSize;
}

/**
 * 收集容器里全部落点的矩形：每条 `.eevent-slot` 一条，每个块的「插到它之前」再一条。
 * 所有 top / bottom 都换算成容器内容坐标（视口坐标减去容器上沿、加回 scrollTop），
 * 与指针位置换算出来的 pointerY 同一个原点，滚动不会改变已测好的矩形。
 * @param container 树滚动容器
 * @param visual 当前视觉行模型
 * @returns 按 top 升序排列的槽位矩形
 */
export function collectSlotRects(container: HTMLElement, visual: IEventVisualTree): readonly IEventSlotRect[] {
  const containerRect = container.getBoundingClientRect();
  const scrollTop = container.scrollTop;
  const indexes = new Map<EventBlockPath, IVisualRowIndexEntry>();
  let rowCount = 0;

  for (const root of visual.roots) rowCount = indexVisualBlock(root, rowCount, indexes);

  const rects: IEventSlotRect[] = [];

  for (const element of container.querySelectorAll<HTMLElement>('.eevent-slot[data-insert-parent]')) {
    const elementRect = element.getBoundingClientRect();
    const target: IEventSlotTarget = {
      parentPath: element.getAttribute('data-insert-parent') || null,
      bodyId: element.getAttribute('data-insert-body') || null,
      index: Number(element.getAttribute('data-insert-index') ?? ''),
      depth: Number(element.getAttribute('data-insert-depth') ?? ''),
    };

    rects.push({
      target,
      top: elementRect.top - containerRect.top + scrollTop,
      bottom: elementRect.bottom - containerRect.top + scrollTop,
      rowIndex: resolveSlotRowIndex(target, indexes, rowCount),
    });
  }

  for (const element of container.querySelectorAll<HTMLElement>('[data-test-id^="event-block-row-"]')) {
    const path = (element.getAttribute('data-test-id') ?? '').slice(ROW_TEST_ID_PREFIX.length);
    const entry = indexes.get(path);

    if (entry === undefined) continue;

    const top = element.getBoundingClientRect().top - containerRect.top + scrollTop;

    rects.push({
      target: {
        parentPath: entry.block.parentPath,
        bodyId: entry.block.bodyId,
        index: entry.block.indexInParent,
        depth: entry.block.depth,
      },
      top,
      bottom: top,
      rowIndex: entry.rowIndex,
    });
  }

  return rects.sort((left, right) => left.top - right.top);
}
