import { Button } from 'antd';
import { Fragment, KeyboardEvent, PointerEvent, ReactElement, useEffect, useRef, useState } from 'react';
import { EVENT_INDENT_STEP, EVENT_ROW_MIN_HEIGHT } from '../constants';
import {
  buildEventVisualTree,
  flattenEventTree,
  isEventSlotTargetValid,
  moveEventBlock,
  moveEventBlockTo,
  resolveAutoScrollDelta,
  resolveEventSlotDropTarget,
} from '../model';
import {
  EventBlockPath,
  EventSearchAnchorKind,
  IBlockTreeProps,
  IEventBlockNode,
  IEventFlattenedRow,
  IEventSlotRect,
  IEventSlotTarget,
  IEventVisualBlock,
  IEventVisualTree,
} from '../types';
import { BlockInsertRow } from './BlockInsertRow';
import { BlockNode } from './BlockNode';

// 积木树：唯一滚动容器，按视觉行模型递归渲染嵌套块容器；折叠集合只属于视图，不写模型、不进撤销。
// 拖动落点全部交给纯函数 resolveEventSlotDropTarget：本组件只负责测量槽位矩形、指针捕获、插入线、让位动画、自动滚动与键盘重排。

/** 拖出树容器上下边界的容差（像素） */
const DRAG_OUT_TOLERANCE = 2;

/** 块行元素的 data-test-id 前缀，用来从 DOM 反查路径 */
const ROW_TEST_ID_PREFIX = 'event-block-row-';

/** 拖动说明元素的稳定 id */
const DRAG_HINT_ID = 'event-block-drag-hint';

interface IEventDragState {
  /** 被拖动子树的根路径 */
  readonly fromPath: EventBlockPath;
  /** 被拖动子树根行在完整 rows 里的下标 */
  readonly fromIndex: number;
  /** 被拖动子树之后第一条不在子树内的行下标 */
  readonly subtreeEnd: number;
  /** 被拖动子树根行的深度 */
  readonly rootDepth: number;
  /** 拖动开始时每行的实测高度 */
  readonly rowHeights: readonly number[];
  /** 被拖动子树的总高度 */
  readonly subtreeHeight: number;
  /** 拖动开始时测好的槽位矩形；坐标与 pointerY 同源（容器内容坐标） */
  readonly rects: readonly IEventSlotRect[];
  /** 当前命中的落点；未命中时为 null */
  readonly target: IEventSlotTarget | null;
  /** 让位动画用的压平行下标 */
  readonly insertIndex: number;
  /** 当前目标深度 */
  readonly insertDepth: number;
  /** 插入线在容器内容坐标里的纵向位置 */
  readonly insertTop: number;
  /** 当前落点是否合法 */
  readonly valid: boolean;
  /** 指针已拖出树容器时为 true，松手不写模型 */
  readonly cancelled: boolean;
}

interface IVisualRowIndexEntry {
  /** 该行对应的视觉块 */
  readonly block: IEventVisualBlock;
  /** 该行在压平行里的下标 */
  readonly rowIndex: number;
  /** 该行子树（含自身）的行数 */
  readonly subtreeSize: number;
}

interface IEventDragTarget {
  /** 命中的落点；未命中为 null */
  readonly target: IEventSlotTarget | null;
  /** 命中的槽位矩形；未命中为 undefined */
  readonly rect: IEventSlotRect | undefined;
  /** 落点是否合法 */
  readonly valid: boolean;
}

interface IRowKeyCounter {
  /** 下一个待分配的序号 */
  next: number;
}

/**
 * 统计一行在完整 rows 里的子孙行数
 * @param rows 完整压平行
 * @param index 该行下标
 * @returns 子孙行数量
 */
function countDescendants(rows: readonly IEventFlattenedRow[], index: number): number {
  if (index < 0) return 0;

  const depth = rows[index].depth;
  let count = 0;

  for (let cursor = index + 1; cursor < rows.length; cursor++) {
    if (rows[cursor].depth <= depth) break;
    count += 1;
  }

  return count;
}

/**
 * 按路径查找行下标
 * @param rows 完整压平行
 * @param path 行路径
 * @returns 行下标；不存在时为 -1
 */
function findRowIndex(rows: readonly IEventFlattenedRow[], path: EventBlockPath): number {
  return rows.findIndex((row) => row.path === path);
}

/**
 * 计算一行子树的结束下标（第一条不在子树内的行）
 * @param rows 完整压平行
 * @param fromIndex 子树根行下标
 * @returns 子树结束下标
 */
function resolveSubtreeEnd(rows: readonly IEventFlattenedRow[], fromIndex: number): number {
  const depth = rows[fromIndex].depth;

  for (let cursor = fromIndex + 1; cursor < rows.length; cursor++) {
    if (rows[cursor].depth <= depth) return cursor;
  }

  return rows.length;
}

/**
 * 从压平行还原根块数组：根行节点本身仍持有完整子树
 * @param rows 压平行
 * @returns 根块数组
 */
function resolveRootBlocks(rows: readonly IEventFlattenedRow[]): readonly IEventBlockNode[] {
  return rows.filter((row) => row.depth === 0).map((row) => row.node);
}

/**
 * 取一个节点的稳定 React key：按对象身份分配一次，之后一直复用
 * @param keys 节点到 key 的弱映射
 * @param counter key 序号计数器
 * @param node 当前节点
 * @returns 稳定 key
 */
function getStableRowKey(keys: WeakMap<object, string>, counter: IRowKeyCounter, node: object): string {
  const existing = keys.get(node);

  if (existing !== undefined) return existing;

  const key = `event-row-${counter.next}`;

  counter.next += 1;
  keys.set(node, key);

  return key;
}

/**
 * 按 data-test-id 测量每行实际高度；缺失或无效时回退到最小行高
 * @param container 树滚动容器
 * @param rows 完整压平行
 * @returns 每行高度数组
 */
function measureRowHeights(container: HTMLElement, rows: readonly IEventFlattenedRow[]): readonly number[] {
  return rows.map((row): number => {
    const element = container.querySelector<HTMLElement>(`[data-test-id="event-block-row-${row.path}"]`);
    const height = element?.getBoundingClientRect().height ?? 0;

    return Number.isFinite(height) && height > 0 ? height : EVENT_ROW_MIN_HEIGHT;
  });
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
 * 所有 top / bottom 都换算成容器内容坐标（视口坐标减去容器上沿、加回 scrollTop），与 handlePointerMove 里的 pointerY 同一个原点
 * @param container 树滚动容器
 * @param visual 当前视觉行模型
 * @returns 按 top 升序排列的槽位矩形
 */
function collectSlotRects(container: HTMLElement, visual: IEventVisualTree): readonly IEventSlotRect[] {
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

/**
 * 按指针位置算出当前落点、命中的槽位矩形与合法性
 * @param rects 拖动开始时测好的槽位矩形（容器内容坐标）
 * @param pointerY 指针的容器内容坐标
 * @param blocks 根块数组
 * @param fromPath 被拖动子树的路径
 * @returns 落点、矩形与合法性；没有命中任何矩形时落点为 null
 */
function resolveDragTarget(
  rects: readonly IEventSlotRect[],
  pointerY: number,
  blocks: readonly IEventBlockNode[],
  fromPath: EventBlockPath,
): IEventDragTarget {
  const target = resolveEventSlotDropTarget(rects, pointerY);

  if (target === null) return { target: null, rect: undefined, valid: false };

  const rect = rects.find((candidate) => candidate.target === target);

  return { target, rect, valid: isEventSlotTargetValid(blocks, fromPath, target) };
}

/**
 * 计算某行在拖动中的让位位移
 * @param drag 当前拖动状态；未拖动时为 undefined
 * @param index 该行在完整 rows 里的下标
 * @returns 让位位移像素；0 表示不位移
 */
function resolveShift(drag: IEventDragState | undefined, index: number): number {
  if (drag === undefined || drag.cancelled || !drag.valid) return 0;
  if (index >= drag.fromIndex && index < drag.subtreeEnd) return 0;
  if (drag.insertIndex < drag.fromIndex && index >= drag.insertIndex && index < drag.fromIndex)
    return drag.subtreeHeight;
  if (drag.insertIndex > drag.subtreeEnd && index >= drag.subtreeEnd && index < drag.insertIndex) {
    return -drag.subtreeHeight;
  }

  return 0;
}

/**
 * 找上一个同级兄弟行下标
 * @param rows 完整压平行
 * @param fromIndex 当前行下标
 * @returns 上一个同级兄弟下标；没有时为 -1
 */
function findPrevSiblingIndex(rows: readonly IEventFlattenedRow[], fromIndex: number): number {
  const depth = rows[fromIndex].depth;
  const parentPath = rows[fromIndex].parentPath;

  for (let cursor = fromIndex - 1; cursor >= 0; cursor--) {
    const row = rows[cursor];

    if (row.depth < depth) break;
    if (row.depth === depth && row.parentPath === parentPath) return cursor;
  }

  return -1;
}

/**
 * 找下一个同级兄弟行下标
 * @param rows 完整压平行
 * @param fromIndex 当前行下标
 * @returns 下一个同级兄弟下标；没有时为 -1
 */
function findNextSiblingIndex(rows: readonly IEventFlattenedRow[], fromIndex: number): number {
  const depth = rows[fromIndex].depth;
  const parentPath = rows[fromIndex].parentPath;

  for (let cursor = resolveSubtreeEnd(rows, fromIndex); cursor < rows.length; cursor++) {
    const row = rows[cursor];

    if (row.depth < depth) break;
    if (row.depth === depth && row.parentPath === parentPath) return cursor;
  }

  return -1;
}

/**
 * 积木树根组件：渲染空树态或逐行积木，并把参数 / 值槽 / 选点 / 搜索 / 拖动交回面板
 * @param props 可见行、schema 快照、选中路径与交互回调
 * @returns 积木树元素
 */
export function BlockTree(props: IBlockTreeProps): ReactElement {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>((): ReadonlySet<string> => new Set<string>());
  const [drag, setDrag] = useState<IEventDragState | undefined>(undefined);
  const [announce, setAnnounce] = useState('');
  const treeRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const pointerClientYRef = useRef(0);
  const autoScrollRef = useRef<number | undefined>(undefined);
  const keyMapRef = useRef<WeakMap<object, string>>(new WeakMap<object, string>());
  const keyCounterRef = useRef<IRowKeyCounter>({ next: 0 });

  // 折叠只影响渲染：命中的行保留，子孙行暂时不渲染
  const handleToggle = (path: string): void => {
    setCollapsed((previous): ReadonlySet<string> => {
      const next = new Set(previous);

      if (next.has(path)) next.delete(path);
      else next.add(path);

      return next;
    });
  };

  // 自动滚动帧：拖动期间每帧检查指针是否贴近上下边缘，贴近则按纯函数给的增量滚动
  const runAutoScrollFrame = (): void => {
    autoScrollRef.current = undefined;

    const container = treeRef.current;

    if (!draggingRef.current || container === null) return;

    const rect = container.getBoundingClientRect();
    const delta = resolveAutoScrollDelta(rect.top, rect.bottom, pointerClientYRef.current);

    if (delta !== 0) container.scrollTop += delta;

    autoScrollRef.current = requestAnimationFrame(runAutoScrollFrame);
  };

  // 启动自动滚动帧链；已在运行时保持单条链
  const startAutoScroll = (): void => {
    if (autoScrollRef.current !== undefined) return;

    autoScrollRef.current = requestAnimationFrame(runAutoScrollFrame);
  };

  // 停止自动滚动并取消待执行帧
  const stopAutoScroll = (): void => {
    if (autoScrollRef.current === undefined) return;

    cancelAnimationFrame(autoScrollRef.current);
    autoScrollRef.current = undefined;
  };

  // 卸载时取消动画帧，避免对已卸载组件的回调
  useEffect((): (() => void) => {
    return (): void => {
      const frame = autoScrollRef.current;

      if (frame !== undefined) cancelAnimationFrame(frame);
      autoScrollRef.current = undefined;
      draggingRef.current = false;
    };
  }, []);

  /**
   * 从拖拽手柄按下指针：仅手柄可发起，捕获指针并记录起点几何与全部槽位矩形
   * @param event 指针按下事件
   * @param path 被拖动子树的根路径
   */
  const handleDragHandlePointerDown = (event: PointerEvent<HTMLElement>, path: EventBlockPath): void => {
    if (props.onMoveBlockTo === undefined) return;

    const container = treeRef.current;
    const fromIndex = findRowIndex(props.rows, path);

    if (container === null || fromIndex < 0) return;

    const rowHeights = measureRowHeights(container, props.rows);
    const subtreeEnd = resolveSubtreeEnd(props.rows, fromIndex);
    const visual = buildEventVisualTree(props.rows, props.schemas);
    const rects = collectSlotRects(container, visual);
    const blocks = resolveRootBlocks(props.rows);
    const rect = container.getBoundingClientRect();
    const pointerY = event.clientY - rect.top + container.scrollTop;
    const hit = resolveDragTarget(rects, pointerY, blocks, path);
    let subtreeHeight = 0;

    for (let cursor = fromIndex; cursor < subtreeEnd; cursor++) subtreeHeight += rowHeights[cursor];

    if (typeof event.pointerId === 'number') container.setPointerCapture?.(event.pointerId);

    draggingRef.current = true;
    pointerClientYRef.current = event.clientY;
    setDrag({
      fromPath: path,
      fromIndex,
      subtreeEnd,
      rootDepth: props.rows[fromIndex].depth,
      rowHeights,
      subtreeHeight,
      rects,
      target: hit.target,
      insertIndex: hit.rect?.rowIndex ?? fromIndex,
      insertDepth: hit.target?.depth ?? props.rows[fromIndex].depth,
      insertTop: hit.rect?.top ?? 0,
      valid: hit.valid,
      cancelled: false,
    });
    startAutoScroll();
  };

  /**
   * 拖动中：按同一原点换算指针位置，重算落点 / 让位下标 / 插入线位置；拖出容器则标记取消
   * @param event 指针移动事件
   */
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (drag === undefined || drag.cancelled) return;

    const container = treeRef.current;

    if (container === null) return;

    pointerClientYRef.current = event.clientY;

    const rect = container.getBoundingClientRect();
    const outside = event.clientY < rect.top - DRAG_OUT_TOLERANCE || event.clientY > rect.bottom + DRAG_OUT_TOLERANCE;

    if (outside) {
      stopAutoScroll();
      setDrag({ ...drag, cancelled: true });
      return;
    }

    const pointerY = event.clientY - rect.top + container.scrollTop;
    const hit = resolveDragTarget(drag.rects, pointerY, resolveRootBlocks(props.rows), drag.fromPath);

    setDrag({
      ...drag,
      target: hit.target,
      insertIndex: hit.rect?.rowIndex ?? drag.insertIndex,
      insertDepth: hit.target?.depth ?? drag.insertDepth,
      insertTop: hit.rect?.top ?? drag.insertTop,
      valid: hit.valid,
    });
    startAutoScroll();
  };

  // 松手：取消 / 未命中 / 非法 / 原地不动都不写模型，其余只上报一次 onMoveBlockTo
  const handlePointerUp = (): void => {
    if (drag === undefined) return;

    stopAutoScroll();
    draggingRef.current = false;

    const target = drag.target;

    setDrag(undefined);

    if (drag.cancelled || target === null || !drag.valid) return;

    const blocks = resolveRootBlocks(props.rows);

    if (moveEventBlockTo(blocks, drag.fromPath, target) === blocks) return;

    props.onMoveBlockTo?.(drag.fromPath, target);
  };

  // 指针被系统取消：清掉视觉状态，不写模型
  const handlePointerCancel = (): void => {
    stopAutoScroll();
    draggingRef.current = false;
    setDrag(undefined);
  };

  // 容器键盘：拖动中按 Escape 取消
  const handleTreeKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Escape' || drag === undefined) return;

    event.preventDefault();
    handlePointerCancel();
  };

  /**
   * 手柄键盘重排：同级上下交换、首尾、缩进与提升一级
   * @param event 键盘事件
   * @param path 被移动子树的根路径
   */
  const handleDragHandleKeyDown = (event: KeyboardEvent<HTMLElement>, path: EventBlockPath): void => {
    if (props.onMoveBlock === undefined) return;

    const fromIndex = findRowIndex(props.rows, path);

    if (fromIndex < 0) return;

    const row = props.rows[fromIndex];
    const depth = row.depth;
    let toIndex = fromIndex;
    let toDepth = depth;

    if (event.key === 'ArrowUp') {
      const prev = findPrevSiblingIndex(props.rows, fromIndex);

      if (prev < 0) return;

      toIndex = prev;
    } else if (event.key === 'ArrowDown') {
      const next = findNextSiblingIndex(props.rows, fromIndex);

      if (next < 0) return;

      toIndex = resolveSubtreeEnd(props.rows, next);
    } else if (event.key === 'Home') {
      let first = fromIndex;
      let prev = findPrevSiblingIndex(props.rows, first);

      while (prev >= 0) {
        first = prev;
        prev = findPrevSiblingIndex(props.rows, first);
      }

      toIndex = first;
    } else if (event.key === 'End') {
      let last = fromIndex;
      let next = findNextSiblingIndex(props.rows, last);

      while (next >= 0) {
        last = next;
        next = findNextSiblingIndex(props.rows, last);
      }

      toIndex = resolveSubtreeEnd(props.rows, last);
    } else if (event.key === 'ArrowRight' && event.altKey) {
      const prev = findPrevSiblingIndex(props.rows, fromIndex);

      if (prev < 0) return;

      toIndex = resolveSubtreeEnd(props.rows, prev);
      toDepth = depth + 1;
    } else if (event.key === 'ArrowLeft' && event.altKey) {
      if (depth === 0 || row.parentPath === null) return;

      const parentIndex = findRowIndex(props.rows, row.parentPath);

      if (parentIndex < 0) return;

      toIndex = resolveSubtreeEnd(props.rows, parentIndex);
      toDepth = depth - 1;
    } else {
      return;
    }

    event.preventDefault();

    const blocks = resolveRootBlocks(props.rows);
    const moved = moveEventBlock(blocks, path, toIndex, toDepth);
    const movedRows = flattenEventTree(moved);

    if (moved === blocks) return;
    if (movedRows.length !== props.rows.length) return;

    props.onMoveBlock(path, toIndex, toDepth);

    const movedIndex = movedRows.findIndex((candidate) => candidate.node === row.node);

    setAnnounce(`已移动到第 ${movedIndex + 1} 项，第 ${movedRows[movedIndex].depth + 1} 级`);
  };

  const visual = buildEventVisualTree(props.rows, props.schemas);
  const pointerHandlers =
    props.onMoveBlock === undefined && props.onMoveBlockTo === undefined
      ? undefined
      : {
          onDragHandlePointerDown: handleDragHandlePointerDown,
          onDragHandleKeyDown: handleDragHandleKeyDown,
        };

  return (
    <div
      ref={treeRef}
      className="eevent-tree"
      data-test-id="event-block-tree"
      role="tree"
      aria-label="积木"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onKeyDown={handleTreeKeyDown}
      style={{
        position: 'relative',
        flex: '1 1 auto',
        minHeight: 0,
        overflow: 'auto',
        padding: '8px 0',
      }}
    >
      <span
        className="eevent-block-announce"
        data-test-id="event-block-announce"
        aria-live="polite"
        style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}
      >
        {announce}
      </span>
      {props.rows.length === 0 ? (
        <div
          className="eevent-tree-empty"
          data-test-id="event-block-tree-empty"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            minHeight: 160,
            padding: 24,
          }}
        >
          <div className="eevent-state-title" style={{ fontSize: 14, fontWeight: 600 }}>
            这个事件还没有积木
          </div>
          <div className="eevent-state-label" style={{ fontSize: 12, opacity: 0.65 }}>
            点击「添加积木」插入第一块。
          </div>
          <Button
            type="primary"
            size="small"
            autoInsertSpace={false}
            data-test-id="event-block-add"
            disabled={props.onOpenSearch === undefined}
            title={props.onOpenSearch === undefined ? '搜索能力尚未接入。' : undefined}
            onClick={(): void =>
              props.onOpenSearch?.({
                kind: EventSearchAnchorKind.AfterRow,
                targetPath: props.selectedPath ?? null,
              })
            }
          >
            添加积木
          </Button>
        </div>
      ) : (
        <Fragment>
          {visual.roots.map((block): ReactElement => {
            const index = findRowIndex(props.rows, block.path);
            const dragging = drag !== undefined && drag.fromPath === block.path;

            return (
              <BlockNode
                key={getStableRowKey(keyMapRef.current, keyCounterRef.current, block.node)}
                visual={block}
                expanded={!collapsed.has(block.path)}
                collapsedCount={countDescendants(props.rows, index)}
                selected={props.selectedPath === block.path}
                selectedPath={props.selectedPath ?? null}
                dragging={dragging}
                shiftOffset={resolveShift(drag, index)}
                dragHintId={dragging ? DRAG_HINT_ID : undefined}
                events={props.events}
                optionsProvider={props.optionsProvider}
                pendingInsertType={props.pendingInsertType ?? null}
                collapsed={collapsed}
                onParamChange={props.onParamChange}
                onSelectRow={props.onSelectRow}
                onToggleCollapse={handleToggle}
                onValueChange={props.onValueChange}
                onPickPoint={props.onPickPoint}
                onPickAsset={props.onPickAsset}
                onOpenSearch={props.onOpenSearch}
                onInsertAt={props.onInsertAt}
                onDeleteBlock={props.onDeleteBlock}
                onDragHandlePointerDown={pointerHandlers?.onDragHandlePointerDown}
                onDragHandleKeyDown={pointerHandlers?.onDragHandleKeyDown}
              />
            );
          })}
          <BlockInsertRow
            slot={visual.rootSlot}
            pendingType={props.pendingInsertType ?? null}
            onOpenSearch={props.onOpenSearch}
            onInsertPending={(slot): void => props.onInsertAt?.(props.pendingInsertType ?? '', slot)}
          />
        </Fragment>
      )}
      {drag === undefined || drag.cancelled || drag.target === null ? null : (
        <div
          className="eevent-block-insert"
          data-test-id="event-block-insert"
          data-invalid={drag.valid ? undefined : 'true'}
          style={{
            position: 'absolute',
            left: drag.insertDepth * EVENT_INDENT_STEP + 8,
            top: drag.insertTop,
            right: 8,
            height: 2,
            background: drag.valid ? 'var(--editor-accent, #1677ff)' : 'var(--editor-muted, #8f959e)',
            pointerEvents: 'none',
            transition: 'left 120ms ease-out, top 120ms ease-out',
          }}
        />
      )}
    </div>
  );
}
