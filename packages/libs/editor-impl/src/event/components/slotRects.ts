import {
  EventBlockPath,
  IEventSlotRect,
  IEventSlotRectOptions,
  IEventSlotTarget,
  IEventVisualBlock,
  IEventVisualTree,
} from '../types';

// 槽位测量：从已渲染的树 DOM 里收集每个落点的矩形，全部换算成容器内容坐标。
// 树内移动拖拽与调色板拖拽共用这一份测量（从 BlockTree 搬出），两边的落点口径因此完全一致。

/** 块行元素的 data-test-id 前缀，用来从 DOM 反查路径 */
const ROW_TEST_ID_PREFIX = 'event-block-row-';

/**
 * 按前序把每个视觉块按路径登记进查找表，供「插到某块之前」的落点回填父行 / body / 同级下标
 * @param blocks 同一层的视觉块
 * @param lookup 路径到视觉块的查找表，就地写入
 */
function indexVisualBlocks(blocks: readonly IEventVisualBlock[], lookup: Map<EventBlockPath, IEventVisualBlock>): void {
  for (const block of blocks) {
    lookup.set(block.path, block);

    for (const body of block.bodies) indexVisualBlocks(body.blocks, lookup);
  }
}

/**
 * 收集容器里全部落点的矩形：每条 `.eevent-slot` 一条，每个块的「插到它之前」再一条。
 * 所有 top / bottom 都换算成容器内容坐标（视口坐标减去容器上沿、加回 scrollTop），
 * 与指针位置换算出来的 pointerY 同一个原点，滚动不会改变已测好的矩形。
 * @param container 树滚动容器
 * @param visual 当前视觉行模型
 * @param options 采集选项；多选时 includeInsertRows 为 false，几何上不再产插入落点
 * @returns 按 top 升序排列的槽位矩形
 */
export function collectSlotRects(
  container: HTMLElement,
  visual: IEventVisualTree,
  options?: IEventSlotRectOptions,
): readonly IEventSlotRect[] {
  const containerRect = container.getBoundingClientRect();
  const scrollTop = container.scrollTop;
  const lookup = new Map<EventBlockPath, IEventVisualBlock>();
  const rects: IEventSlotRect[] = [];
  const includeInsertRows = options?.includeInsertRows !== false;

  indexVisualBlocks(visual.roots, lookup);

  if (includeInsertRows) {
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
      });
    }
  }

  for (const element of container.querySelectorAll<HTMLElement>('[data-test-id^="event-block-row-"]')) {
    const path = (element.getAttribute('data-test-id') ?? '').slice(ROW_TEST_ID_PREFIX.length);
    const block = lookup.get(path);

    if (block === undefined) continue;

    const top = element.getBoundingClientRect().top - containerRect.top + scrollTop;

    rects.push({
      target: { parentPath: block.parentPath, bodyId: block.bodyId, index: block.indexInParent, depth: block.depth },
      top,
      bottom: top,
    });
  }

  return rects.sort((left, right) => left.top - right.top);
}
