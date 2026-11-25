import { Button } from 'antd';
import {
  Fragment,
  KeyboardEvent,
  PointerEvent,
  ReactElement,
  Ref,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { EVENT_DELETE_ZONE_MARGIN, EVENT_INDENT_STEP } from '../constants';
import {
  buildEventTreeModel,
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
  IEventDeleteZoneBounds,
  IEventFlattenedRow,
  IEventSlotRect,
  IEventSlotTarget,
  IEventTreeModel,
} from '../types';
import { BlockInsertRow } from './BlockInsertRow';
import { BlockNode } from './BlockNode';
import { collectSlotRects } from './slotRects';

// 积木树：唯一滚动容器，按视觉行模型递归渲染嵌套块容器；折叠集合只属于视图，不写模型、不进撤销。
// 拖动落点全部交给纯函数 resolveEventSlotDropTarget：本组件只负责测量槽位矩形、指针捕获、插入线、自动滚动与键盘重排。
// 调色板拖拽时容器引用与外部插入线由外层传入（containerRef / externalInsert），树内拖拽逻辑保持不变。
// 删除区由调用方量：面板给出积木调色板视图区的左右边界，树只按左右两条边判定；没给 getter 时沿用「树左边界减留白」的旧几何。
// 叠加层从拖拽一开始就显示，松手 / 取消 / 卸载收起；判定只用矩形几何，不查 DOM 命中。

/** 拖出树容器上下边界的容差（像素） */
const DRAG_OUT_TOLERANCE = 2;

/** 拖动说明元素的稳定 id */
const DRAG_HINT_ID = 'event-block-drag-hint';

/**
 * 判断指针横坐标是否落在删除区内
 * @param enabled 本次拖拽有没有删除区；false 时一律不算删除区
 * @param bounds 拖拽开始时量到的左右边界；null 表示调用方没给 getter，沿用旧的树左边界几何
 * @param treeLeft 树容器左边界（视口坐标）
 * @param clientX 指针横坐标（视口坐标）
 * @returns 指针是否落在删除区内
 */
function isInsideDeleteZone(
  enabled: boolean,
  bounds: IEventDeleteZoneBounds | null,
  treeLeft: number,
  clientX: number,
): boolean {
  if (!enabled) return false;

  if (bounds === null) return clientX < treeLeft - EVENT_DELETE_ZONE_MARGIN;

  return clientX >= bounds.left && clientX < bounds.right - EVENT_DELETE_ZONE_MARGIN;
}

interface IEventDragState {
  /** 被拖动子树的根路径 */
  readonly fromPath: EventBlockPath;
  /** 拖动开始时测好的槽位矩形；坐标与 pointerY 同源（容器内容坐标） */
  readonly rects: readonly IEventSlotRect[];
  /** 当前命中的落点；未命中时为 null */
  readonly target: IEventSlotTarget | null;
  /** 当前目标深度 */
  readonly insertDepth: number;
  /** 插入线在容器内容坐标里的纵向位置 */
  readonly insertTop: number;
  /** 当前落点是否合法 */
  readonly valid: boolean;
  /** 指针已拖出树容器时为 true，松手不写模型 */
  readonly cancelled: boolean;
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
 * 把树容器元素同时交给外部 ref：对象 ref 写 current，回调 ref 直接调用
 * @param ref 外层传进来的容器引用
 * @param node 树滚动容器元素
 */
function applyContainerRef(ref: Ref<HTMLDivElement>, node: HTMLDivElement | null): void {
  if (typeof ref === 'function') {
    ref(node);

    return;
  }

  if (ref !== null) ref.current = node;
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
 * 把选择根集合展开成高亮集合：父块被选中时，它整棵子树的每一行都算选中
 * @param rows 当前压平行
 * @param selectedPaths 选择根集合；未选择时为 undefined
 * @returns 高亮行路径集合；没有任何选择时为 undefined
 */
function expandSelection(
  rows: readonly IEventFlattenedRow[],
  selectedPaths: ReadonlySet<EventBlockPath> | undefined,
): ReadonlySet<EventBlockPath> | undefined {
  if (selectedPaths === undefined || selectedPaths.size === 0) return undefined;

  const highlighted = new Set<EventBlockPath>();

  for (const row of rows) {
    if (selectedPaths.has(row.path)) highlighted.add(row.path);
    else if (row.parentPath !== null && highlighted.has(row.parentPath)) highlighted.add(row.path);
  }

  return highlighted;
}

/**
 * 积木树根组件：渲染空树态或逐行积木，并把参数 / 值槽 / 选点 / 搜索 / 拖动交回面板
 * @param props 可见行、schema 快照、选中路径与交互回调
 * @returns 积木树元素
 */
export function BlockTree(props: IBlockTreeProps): ReactElement {
  const [drag, setDrag] = useState<IEventDragState | undefined>(undefined);
  const [announce, setAnnounce] = useState('');
  const treeRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const pointerClientYRef = useRef(0);
  const autoScrollRef = useRef<number | undefined>(undefined);
  const keyMapRef = useRef<WeakMap<object, string>>(new WeakMap<object, string>());
  const keyCounterRef = useRef<IRowKeyCounter>({ next: 0 });
  /** 叠加层此刻是否已上报为显示；只在值变化时上报 */
  const deleteOverlayRef = useRef(false);
  /** 本次拖拽有没有删除区；用来区分「调用方没给 getter」与「给了但返回 null」 */
  const deleteZoneEnabledRef = useRef(false);
  /** 拖拽开始时量到的删除区左右边界；移动过程中不再重测 */
  const deleteBoundsRef = useRef<IEventDeleteZoneBounds | null>(null);
  /** 最新的叠加层上报回调；卸载清理经 ref 读取，避免把整个 props 塞进依赖数组 */
  const onDeleteOverlayChangeRef = useRef(props.onDeleteOverlayChange);
  /** 最新 props：稳定的拖拽回调经它读取，避免把整份 props 塞进依赖数组 */
  const propsRef = useRef(props);
  /** 最新视觉模型：拖拽开始回调经它复用缓存产物，不再按需重算整棵树 */
  const treeModelRef = useRef<IEventTreeModel | undefined>(undefined);

  useEffect((): void => {
    onDeleteOverlayChangeRef.current = props.onDeleteOverlayChange;
  }, [props.onDeleteOverlayChange]);

  // 视觉模型与两张查询表按 rows / schemas 缓存：选中、拖动等无关重渲染不会重建整棵树
  const treeModel = useMemo((): IEventTreeModel => {
    return props.treeModel ?? buildEventTreeModel(props.rows, props.schemas);
  }, [props.treeModel, props.rows, props.schemas]);

  // 选择根集合展开成高亮集合：父块被选中时子树每一行都高亮，但面板侧仍只保存根，便于判断单选 / 多选
  const highlightedPaths = useMemo(
    (): ReadonlySet<EventBlockPath> | undefined => expandSelection(props.rows, props.selectedPaths),
    [props.rows, props.selectedPaths],
  );

  useEffect((): void => {
    propsRef.current = props;
    treeModelRef.current = treeModel;
  });

  // 自动滚动帧：拖动期间每帧检查指针是否贴近上下边缘，贴近则按纯函数给的增量滚动
  const runAutoScrollFrame = (): void => {
    autoScrollRef.current = undefined;

    const container = treeRef.current;

    if (!draggingRef.current || container === null) return;

    const rect = container.getBoundingClientRect();
    const delta = resolveAutoScrollDelta(rect.top, rect.bottom, pointerClientYRef.current);

    if (delta !== 0) {
      container.scrollTop += delta;

      // 滚动后立刻用新的 scrollTop 重算落点，与调色板路径保持同一条口径
      const pointerY = pointerClientYRef.current - rect.top + container.scrollTop;

      setDrag((previous): IEventDragState | undefined => {
        if (previous === undefined || previous.cancelled) return previous;

        const hit = resolveDragTarget(
          previous.rects,
          pointerY,
          resolveRootBlocks(propsRef.current.rows),
          previous.fromPath,
        );

        return {
          ...previous,
          target: hit.target,
          insertDepth: hit.target?.depth ?? previous.insertDepth,
          insertTop: hit.rect?.top ?? previous.insertTop,
          valid: hit.valid,
        };
      });
    }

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

  // 卸载时取消动画帧，并把删除叠加层一并复位：只清 ref 会让父组件的虚线区一直挂着
  useEffect((): (() => void) => {
    return (): void => {
      const frame = autoScrollRef.current;
      const wasVisible = deleteOverlayRef.current;

      if (frame !== undefined) cancelAnimationFrame(frame);
      autoScrollRef.current = undefined;
      draggingRef.current = false;
      deleteOverlayRef.current = false;
      deleteZoneEnabledRef.current = false;
      deleteBoundsRef.current = null;

      if (wasVisible) onDeleteOverlayChangeRef.current?.(false);
    };
  }, []);

  /**
   * 同步叠加层是否显示：只在新旧值不同时回调，避免每次指针移动都触发父组件重渲染
   * @param visible 叠加层是否应当显示
   */
  const updateDeleteOverlay = (visible: boolean): void => {
    if (deleteOverlayRef.current === visible) return;

    deleteOverlayRef.current = visible;
    onDeleteOverlayChangeRef.current?.(visible);
  };

  /**
   * 从拖拽手柄按下指针：仅手柄可发起，捕获指针并记录起点几何与全部槽位矩形
   *
   * 回调引用保持稳定，块组件才有机会跳过重渲染；最新 props 与视觉模型经 ref 读取。
   * @param event 指针按下事件
   * @param path 被拖动子树的根路径
   */
  const handleDragHandlePointerDown = useCallback((event: PointerEvent<HTMLElement>, path: EventBlockPath): void => {
    const current = propsRef.current;

    if (event.button !== 0) return;
    if (current.onMoveBlockTo === undefined) return;

    const container = treeRef.current;
    const fromIndex = findRowIndex(current.rows, path);

    if (container === null || fromIndex < 0) return;

    const visual = treeModelRef.current?.visual ?? buildEventTreeModel(current.rows, current.schemas).visual;
    const rects = collectSlotRects(container, visual);
    const blocks = resolveRootBlocks(current.rows);
    const rect = container.getBoundingClientRect();
    const pointerY = event.clientY - rect.top + container.scrollTop;
    const hit = resolveDragTarget(rects, pointerY, blocks, path);

    if (typeof event.pointerId === 'number') container.setPointerCapture?.(event.pointerId);

    draggingRef.current = true;
    pointerClientYRef.current = event.clientY;
    setDrag({
      fromPath: path,
      rects,
      target: hit.target,
      insertDepth: hit.target?.depth ?? current.rows[fromIndex].depth,
      insertTop: hit.rect?.top ?? 0,
      valid: hit.valid,
      cancelled: false,
    });

    // 删除区在拖拽一开始量一次：拖动过程中侧栏宽度不变，重测只会引入抖动
    const getBounds = current.getDeleteZoneBounds;
    const bounds = getBounds === undefined ? null : getBounds();

    deleteZoneEnabledRef.current = getBounds === undefined || bounds !== null;
    deleteBoundsRef.current = bounds;
    updateDeleteOverlay(deleteZoneEnabledRef.current);
    startAutoScroll();
  }, []);

  /**
   * 拖动中：按同一原点换算指针位置，重算落点 / 让位下标 / 插入线位置
   * @param event 指针移动事件
   */
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (drag === undefined) return;

    const container = treeRef.current;

    if (container === null) return;

    pointerClientYRef.current = event.clientY;

    const rect = container.getBoundingClientRect();
    const inZone = isInsideDeleteZone(deleteZoneEnabledRef.current, deleteBoundsRef.current, rect.left, event.clientX);
    const leftOfTree = event.clientX < rect.left;
    const outsideY = event.clientY < rect.top - DRAG_OUT_TOLERANCE || event.clientY > rect.bottom + DRAG_OUT_TOLERANCE;

    // 删除区内直接短路成取消态：不算落点、不画插入线、不跑自动滚动；松手时删除区优先判删除，因此仍可删。
    if (inZone || outsideY || leftOfTree) {
      stopAutoScroll();
      setDrag({ ...drag, target: null, valid: false, cancelled: true });
      return;
    }

    const pointerY = event.clientY - rect.top + container.scrollTop;
    const hit = resolveDragTarget(drag.rects, pointerY, resolveRootBlocks(props.rows), drag.fromPath);

    setDrag({
      ...drag,
      target: hit.target,
      insertDepth: hit.target?.depth ?? drag.insertDepth,
      insertTop: hit.rect?.top ?? drag.insertTop,
      valid: hit.valid,
      cancelled: false,
    });
    startAutoScroll();
  };

  // 松手：先按拖拽开始时量到的删除区判删除，再判取消（带外左侧或上下越界），最后才是普通落点。
  // 删除区内删除优先于取消：把积木拖到调色板最上面的第一个分类处同样能删；带外取消优先，指针回到树内或删除区时取消态会恢复。
  // 删除只走既有的 props.onDeleteBlock（EventPanel.deleteBlock 会登记可撤销的删除），不另开写模型路径。
  const handlePointerUp = (event: PointerEvent<HTMLDivElement>): void => {
    if (drag === undefined) return;

    const tree = treeRef.current;
    const treeRect = tree === null ? null : tree.getBoundingClientRect();
    const target = drag.target;
    const inZone =
      treeRect !== null &&
      isInsideDeleteZone(deleteZoneEnabledRef.current, deleteBoundsRef.current, treeRect.left, event.clientX);

    updateDeleteOverlay(false);
    stopAutoScroll();
    draggingRef.current = false;
    deleteZoneEnabledRef.current = false;
    deleteBoundsRef.current = null;

    setDrag(undefined);

    if (inZone && props.onDeleteBlock !== undefined) {
      props.onDeleteBlock(drag.fromPath);

      return;
    }

    if (drag.cancelled) return;

    if (target === null || !drag.valid) return;

    const blocks = resolveRootBlocks(props.rows);

    if (moveEventBlockTo(blocks, drag.fromPath, target) === blocks) return;

    props.onMoveBlockTo?.(drag.fromPath, target);
  };

  // 指针被系统取消：清掉视觉状态，不写模型
  const handlePointerCancel = (): void => {
    updateDeleteOverlay(false);
    stopAutoScroll();
    draggingRef.current = false;
    deleteZoneEnabledRef.current = false;
    deleteBoundsRef.current = null;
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
  const handleDragHandleKeyDown = useCallback((event: KeyboardEvent<HTMLElement>, path: EventBlockPath): void => {
    const current = propsRef.current;
    const rows = current.rows;

    if (current.onMoveBlock === undefined) return;

    const fromIndex = findRowIndex(rows, path);

    if (fromIndex < 0) return;

    const row = rows[fromIndex];
    const depth = row.depth;
    let toIndex = fromIndex;
    let toDepth = depth;

    if (event.key === 'ArrowUp') {
      const prev = findPrevSiblingIndex(rows, fromIndex);

      if (prev < 0) return;

      toIndex = prev;
    } else if (event.key === 'ArrowDown') {
      const next = findNextSiblingIndex(rows, fromIndex);

      if (next < 0) return;

      toIndex = resolveSubtreeEnd(rows, next);
    } else if (event.key === 'Home') {
      let first = fromIndex;
      let prev = findPrevSiblingIndex(rows, first);

      while (prev >= 0) {
        first = prev;
        prev = findPrevSiblingIndex(rows, first);
      }

      toIndex = first;
    } else if (event.key === 'End') {
      let last = fromIndex;
      let next = findNextSiblingIndex(rows, last);

      while (next >= 0) {
        last = next;
        next = findNextSiblingIndex(rows, last);
      }

      toIndex = resolveSubtreeEnd(rows, last);
    } else if (event.key === 'ArrowRight' && event.altKey) {
      const prev = findPrevSiblingIndex(rows, fromIndex);

      if (prev < 0) return;

      toIndex = resolveSubtreeEnd(rows, prev);
      toDepth = depth + 1;
    } else if (event.key === 'ArrowLeft' && event.altKey) {
      if (depth === 0 || row.parentPath === null) return;

      const parentIndex = findRowIndex(rows, row.parentPath);

      if (parentIndex < 0) return;

      toIndex = resolveSubtreeEnd(rows, parentIndex);
      toDepth = depth - 1;
    } else {
      return;
    }

    event.preventDefault();

    const blocks = resolveRootBlocks(rows);
    const moved = moveEventBlock(blocks, path, toIndex, toDepth);
    const movedRows = flattenEventTree(moved);

    if (moved === blocks) return;
    if (movedRows.length !== rows.length) return;

    current.onMoveBlock(path, toIndex, toDepth);

    const movedIndex = movedRows.findIndex((candidate) => candidate.node === row.node);
    const movedEntry = movedRows[movedIndex];

    if (movedEntry === undefined) return;

    setAnnounce(`已移动到第 ${movedIndex + 1} 项，第 ${movedEntry.depth + 1} 级`);
  }, []);

  const pointerHandlers = useMemo(() => {
    if (props.onMoveBlock === undefined && props.onMoveBlockTo === undefined) return undefined;

    return { onDragHandlePointerDown: handleDragHandlePointerDown, onDragHandleKeyDown: handleDragHandleKeyDown };
  }, [props.onMoveBlock, props.onMoveBlockTo]);

  // 被拖行的路径只算一遍：递归下传给每一个块，子块据此判断自己是否正被拖动（40% 透明度靠它）
  const draggingPath: EventBlockPath | null = drag === undefined ? null : drag.fromPath;

  // 内部逻辑永远读 treeRef；外层要看同一元素时从 props.containerRef 再拿一次
  const setTreeRef = (node: HTMLDivElement | null): void => {
    treeRef.current = node;

    if (props.containerRef !== undefined) applyContainerRef(props.containerRef, node);
  };

  return (
    <div
      ref={setTreeRef}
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
        padding: '8px',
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
                targetPath: props.selectionAnchor ?? null,
              })
            }
          >
            添加积木
          </Button>
        </div>
      ) : (
        <Fragment>
          {treeModel.visual.roots.map((block): ReactElement => (
            <BlockNode
              key={getStableRowKey(keyMapRef.current, keyCounterRef.current, block.node)}
              visual={block}
              expanded={props.collapsedPaths?.has(block.path) !== true}
              collapsedCount={treeModel.descendantCountByPath.get(block.path) ?? 0}
              subtreeCounts={treeModel.descendantCountByPath}
              selectedPaths={highlightedPaths}
              dragging={draggingPath === block.path}
              draggingPath={draggingPath}
              dragHintId={DRAG_HINT_ID}
              events={props.events}
              optionsProvider={props.optionsProvider}
              pendingInsertType={props.pendingInsertType ?? null}
              collapsed={props.collapsedPaths}
              onParamChange={props.onParamChange}
              onSelectRow={props.onSelectRow}
              onToggleCollapse={props.onToggleCollapse}
              onPickPoint={props.onPickPoint}
              onPickAsset={props.onPickAsset}
              onOpenSearch={props.onOpenSearch}
              onInsertAt={props.onInsertAt}
              onDeleteBlock={props.onDeleteBlock}
              onDragHandlePointerDown={pointerHandlers?.onDragHandlePointerDown}
              onDragHandleKeyDown={pointerHandlers?.onDragHandleKeyDown}
            />
          ))}
        </Fragment>
      )}
      <BlockInsertRow
        slot={treeModel.visual.rootSlot}
        pendingType={props.pendingInsertType ?? null}
        onOpenSearch={props.onOpenSearch}
        onInsertPending={(slot): void => props.onInsertAt?.(props.pendingInsertType ?? '', slot)}
      />
      {/* 非法落点（例如拖进自己的子树）不画线，免得灰线与蓝线混淆；合法性仍由松手守卫把关 */}
      {drag === undefined || drag.cancelled || drag.target === null || !drag.valid ? null : (
        <div
          className="eevent-block-insert"
          data-test-id="event-block-insert"
          style={{
            position: 'absolute',
            left: drag.insertDepth * EVENT_INDENT_STEP + 8,
            top: drag.insertTop,
            right: 8,
            height: 2,
            background: 'var(--editor-accent, #1677ff)',
            pointerEvents: 'none',
            transition: 'left 120ms ease-out, top 120ms ease-out',
          }}
        />
      )}
      {props.externalInsert === undefined || props.externalInsert === null ? null : (
        <div
          className="eevent-block-insert"
          data-test-id="event-block-insert"
          style={{
            position: 'absolute',
            left: props.externalInsert.depth * EVENT_INDENT_STEP + 8,
            top: props.externalInsert.top,
            right: 8,
            height: 2,
            pointerEvents: 'none',
            transition: 'left 120ms ease-out, top 120ms ease-out',
          }}
        />
      )}
    </div>
  );
}
