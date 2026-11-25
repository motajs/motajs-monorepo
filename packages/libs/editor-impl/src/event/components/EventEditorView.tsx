import { useStore } from '@tanstack/react-store';
import { Button, Segmented, Spin } from 'antd';
import { KeyboardEvent, PointerEvent, ReactElement, ReactNode, useEffect, useRef, useState } from 'react';
import { BlockPalette } from './BlockPalette';
import { BlockDeleteDialog } from './BlockDeleteDialog';
import { BlockSearchPopover } from './BlockSearchPopover';
import { BlockTree } from './BlockTree';
import { EventRealTextView } from './EventRealTextView';
import { EventStatusBlock } from './EventStatusBlock';
import { EventTextView } from './EventTextView';
import { EventToolbar } from './EventToolbar';
import { collectSlotRects } from './slotRects';
import { EVENT_DELETE_ZONE_MARGIN, EVENT_SIDEBAR_WIDTH } from '../constants';
import {
  buildEventVisualTree,
  EventPointerGesture,
  resolveAutoScrollDelta,
  resolveEventPointerGesture,
  resolveEventSlotDropTarget,
} from '../model';
import {
  EventBlockPath,
  EventPanelStatus,
  EventSearchAnchorKind,
  EventViewMode,
  IEventBlockSchema,
  IEventBlockNode,
  IEventDeleteZoneBounds,
  IEventEditorRenderExtras,
  IEventEditorViewProps,
  IEventExternalInsertState,
  IEventFlattenedRow,
  IEventPaletteDragState,
  IEventPanelViewState,
  IEventPointerPosition,
  IEventSidebarRenderExtras,
  IEventSlotRect,
  IEventSlotTarget,
} from '../types';

// 可复用的事件编辑组件：左侧侧栏（外部传入的 renderSidebar，未传时是内置积木调色板）+ 右侧编辑列
// （工具栏 / 通知 / 视图条 / 内容区），不含事件列表。调色板拖拽由本组件驱动：指针在调色板项上捕获后
// 只发给该项再冒泡，所以四个指针处理函数挂在侧栏与编辑列的共同祖先 `div.eevent-main` 上，不能挂在编辑列
// （那是侧栏的兄弟节点）。
//
// 手势守卫：调色板项同时是拖拽源与点击源，浏览器在 pointerup 之后还会替用户补发一次 click。拖拽已经插入
// 之后那次 click 会把「待插入类型」重新点亮，用户再点插入行就多插一块。这里用两个私有 ref 记下「本次
// 手势有没有越过拖动阈值」，松手时据此布防、点选时消费：只吞紧跟拖拽手势之后的那一次 click，吞完立刻
// 复位，因此真正的单击与键盘 Enter / Space 完全不受影响。

/**
 * 不提供回调时的空实现
 */
function noop(): void {}

/** 正文读取失败通知的标题前缀；状态块已有同名标题，原因里要去掉它避免重复 */
const EVENT_LOAD_ERROR_PREFIX = '事件读取失败：';

/** 正文读取失败原因的兜底文案 */
const EVENT_LOAD_ERROR_FALLBACK = '请稍后重试，或选择其他事件。';

/**
 * 去掉正文读取失败通知开头的标题前缀，保留后面的原因与重试后缀
 * @param text 通知行里的完整错误文案
 * @returns 去掉标题前缀后的原因
 */
function stripEventLoadErrorPrefix(text: string): string {
  if (!text.startsWith(EVENT_LOAD_ERROR_PREFIX)) return text;

  return text.slice(EVENT_LOAD_ERROR_PREFIX.length);
}

/**
 * 把 Segmented 的数值 / 字符串值收窄回三态视图枚举
 * @param value Segmented 回调值
 * @returns 对应的视图模式；未知值回落到积木视图
 */
function toViewMode(value: string | number): EventViewMode {
  if (value === EventViewMode.Neutral) return EventViewMode.Neutral;
  if (value === EventViewMode.Real) return EventViewMode.Real;

  return EventViewMode.Blocks;
}

/**
 * 把指针视口坐标换算成树容器的内容坐标，与 collectSlotRects 的矩形同一个原点
 * @param container 树滚动容器
 * @param clientY 指针视口纵坐标
 * @returns 指针的容器内容坐标
 */
function toContainerY(container: HTMLElement, clientY: number): number {
  return clientY - container.getBoundingClientRect().top + container.scrollTop;
}

/**
 * 把调色板拖拽状态换算成树里的外部插入线；取消、未命中或矩形缺失时不画线。
 * 调色板插入没有 fromPath，落点天然合法，因此这里没有「非法落点」分支。
 * @param drag 当前调色板拖拽状态；未拖动时为 null
 * @param rects 最近一次测量出的槽位矩形（容器内容坐标）
 * @returns 外部插入线状态；不画线时为 null
 */
function toExternalInsert(
  drag: IEventPaletteDragState | null,
  rects: readonly IEventSlotRect[],
): IEventExternalInsertState | null {
  if (drag === null || drag.cancelled) return null;

  const target = drag.target;

  if (target === null) return null;

  const rect = rects.find((candidate) => candidate.target === target);

  if (rect === undefined) return null;

  return { top: rect.top, depth: target.depth };
}

/**
 * 数出某块后面跟着几行更深层的行：按压平行数，遇到深度不大于它的行就停
 * @param rows 当前压平后的可见行
 * @param path 要检查的行路径
 * @returns 子块行数量；路径不存在时为 0
 */
function countChildRows(rows: readonly IEventFlattenedRow[], path: EventBlockPath): number {
  const index = rows.findIndex((row) => row.path === path);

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
 * 渲染右侧正文：按正文 `status` 与当前视图显示读取中 / 读取失败 / 未选择 / 文本 / 积木树
 * @param state 面板视图快照
 * @param props 编辑组件提供的全部回调与外部快照
 * @param extras 容器引用、待插入类型、外部插入线与插入回调；只有积木分支会用到
 * @returns 正文元素
 */
function renderContent(
  state: IEventPanelViewState,
  props: IEventEditorViewProps,
  extras: IEventEditorRenderExtras,
): ReactElement {
  if (state.status === EventPanelStatus.Loading) {
    return (
      <div className="eevent-state" data-test-id="event-loading" aria-busy="true">
        <Spin size="small" />
        <div className="eevent-state-label">正在读取事件…</div>
      </div>
    );
  }

  if (state.status === EventPanelStatus.Error) {
    return (
      <EventStatusBlock
        testId="event-error"
        heading="事件读取失败"
        reason={stripEventLoadErrorPrefix(state.notice ?? '') || EVENT_LOAD_ERROR_FALLBACK}
        onRetry={props.onRetryLoad}
      />
    );
  }

  if (state.currentEventId === null) {
    return (
      <div className="eevent-state" data-test-id="event-empty">
        <div className="eevent-state-title">尚未选择事件</div>
        <div className="eevent-state-label">在左侧选择一个事件，或点击上方的 + 创建。</div>
      </div>
    );
  }

  if (state.viewMode === EventViewMode.Neutral) {
    return (
      <EventTextView
        text={state.textDraft}
        error={state.textError}
        onChange={props.onTextChange ?? noop}
        onApply={props.onApplyText ?? noop}
        onRevert={props.onRevertText ?? noop}
      />
    );
  }

  if (state.viewMode === EventViewMode.Real) {
    return (
      <EventRealTextView
        text={state.realText}
        error={state.realTextError}
        copyAvailable={props.onCopyRealText !== undefined}
        onCopy={props.onCopyRealText ?? ((): Promise<boolean> => Promise.resolve(false))}
        onRetry={props.onRetryTranslate ?? noop}
      />
    );
  }

  return (
    <BlockTree
      rows={props.rows ?? state.rows}
      schemas={props.schemas ?? state.schemas}
      events={state.events}
      selectedPaths={state.selectedPaths}
      selectionAnchor={state.selectionAnchor}
      collapsedPaths={state.collapsedPaths}
      onParamChange={props.onParamChange}
      onSelectRow={props.onSelectRow}
      onToggleCollapse={props.onToggleCollapse}
      onPickPoint={props.onPickPoint}
      onPickAsset={props.onPickAsset}
      onOpenSearch={props.onOpenSearch}
      onMoveBlock={props.onMoveBlock}
      onMoveBlockTo={props.onMoveBlockTo}
      onInsertAt={extras.onInsertAt}
      optionsProvider={props.optionsProvider}
      onDeleteBlock={extras.onRequestDeleteBlock}
      onDeleteSelection={props.onDeleteSelection}
      onDeleteOverlayChange={extras.onDeleteOverlayChange}
      getDeleteZoneBounds={extras.getDeleteZoneBounds}
      containerRef={extras.containerRef}
      pendingInsertType={extras.pendingType}
      insertDisabled={state.selectedPaths.size > 1}
      externalInsert={extras.externalInsert}
    />
  );
}

/**
 * 可复用的事件编辑组件
 * @param props 面板 store 快照、外部快照与全部用户动作回调
 * @returns 调色板列 + 编辑列
 */
export function EventEditorView(props: IEventEditorViewProps): ReactElement {
  const state = useStore(props.store, (snapshot) => snapshot);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sidebarHostRef = useRef<HTMLDivElement | null>(null);
  const [pendingType, setPendingType] = useState<string | null>(null);
  const [paletteDrag, setPaletteDrag] = useState<IEventPaletteDragState | null>(null);
  // 叠加层的左右偏移：坐标相对侧栏宿主，null 表示此刻不显示
  const [deleteOverlay, setDeleteOverlay] = useState<IEventDeleteZoneBounds | null>(null);
  // 待确认删除的节点身份：只记节点对象本身，确认时再按身份在当前行里重新定位，
  // 这样弹窗打开期间路径重排也不会删错块（路径只是打开时的快照）
  const [pendingDelete, setPendingDelete] = useState<IEventBlockNode | null>(null);
  const dragRef = useRef<IEventPaletteDragState | null>(null);
  const dragStartRef = useRef<{ readonly x: number; readonly y: number } | null>(null);
  const rectsRef = useRef<readonly IEventSlotRect[]>([]);
  const pointerClientXRef = useRef(0);
  const pointerClientYRef = useRef(0);
  // 编辑区最后一次指针位置（视口坐标）：Ctrl+V 是键盘事件、没有坐标，粘贴落点靠它
  const lastPointerPositionRef = useRef<IEventPointerPosition | null>(null);
  const autoScrollRef = useRef<number | undefined>(undefined);
  // 本次手势是否越过拖动阈值；按下时清零，越过阈值后置真
  const draggedInGestureRef = useRef(false);
  // 下一次点选是否要被吞掉；松手时按上面的标记布防，点选消费一次后立刻复位
  const suppressPickRef = useRef(false);
  const rows: readonly IEventFlattenedRow[] = props.rows ?? state.rows;
  const schemas: readonly IEventBlockSchema[] = props.schemas ?? state.schemas;
  // 多选时关闭全部插入入口：搜索插入、插入行、调色板待插入与拖拽落点
  const insertDisabled = state.selectedPaths.size > 1;
  const effectivePendingType = insertDisabled ? null : pendingType;

  // 拖拽状态同时写进 ref 与 state：ref 给帧链和事件回调读最新值，state 驱动插入线渲染
  const applyDrag = (next: IEventPaletteDragState | null): void => {
    dragRef.current = next;
    setPaletteDrag(next);
  };

  // 重新测量槽位矩形：调色板拖拽与树内拖拽共用 collectSlotRects，矩形是容器内容坐标
  const refreshSlotRects = (): void => {
    const container = containerRef.current;

    if (container === null) return;

    rectsRef.current = collectSlotRects(container, buildEventVisualTree(rows, schemas), {
      includeInsertRows: !insertDisabled,
    });
  };

  // 按指针视口坐标算落点：resolveTarget(clientX: number, clientY: number)，原点与矩形一致，滚动后只需重算 pointerY。
  // 树容器左边界之外就是积木列表所在区域：只按几何判成没有落点，不查 DOM 命中，因此松手也不会插入。
  const resolveTarget = (clientX: number, clientY: number): IEventSlotTarget | null => {
    if (insertDisabled) return null;

    const container = containerRef.current;

    if (container === null) return null;

    const containerRect = container.getBoundingClientRect();

    if (clientX < containerRect.left) return null;

    return resolveEventSlotDropTarget(rectsRef.current, toContainerY(container, clientY));
  };

  // 自动滚动帧：贴边时按 Plan 06 的同一个纯函数给增量，滚动后立刻用新 scrollTop 重算落点
  const runAutoScrollFrame = (): void => {
    autoScrollRef.current = undefined;

    const container = containerRef.current;
    const drag = dragRef.current;

    if (container === null || drag === null || drag.cancelled) return;

    const rect = container.getBoundingClientRect();
    const delta = resolveAutoScrollDelta(rect.top, rect.bottom, pointerClientYRef.current);

    if (delta !== 0) {
      container.scrollTop += delta;
      applyDrag({ ...drag, target: resolveTarget(pointerClientXRef.current, pointerClientYRef.current) });
    }

    autoScrollRef.current = requestAnimationFrame(runAutoScrollFrame);
  };

  // 启动帧链；已在运行时保持单条
  const startAutoScroll = (): void => {
    if (autoScrollRef.current !== undefined) return;

    autoScrollRef.current = requestAnimationFrame(runAutoScrollFrame);
  };

  // 停止帧链并取消待执行帧
  const stopAutoScroll = (): void => {
    if (autoScrollRef.current === undefined) return;

    cancelAnimationFrame(autoScrollRef.current);
    autoScrollRef.current = undefined;
  };

  // 卸载时取消待执行帧并丢掉拖拽状态，避免对已卸载组件的回调
  useEffect((): (() => void) => {
    return (): void => {
      const frame = autoScrollRef.current;

      if (frame !== undefined) cancelAnimationFrame(frame);
      autoScrollRef.current = undefined;
      dragRef.current = null;
    };
  }, []);

  // 点调色板项：进入待插入态；再点同一项取消。
  // 若上一次手势是拖拽，浏览器补发的这次 click 只用来消账，不进入待插入态。
  const handlePalettePick = (type: string): void => {
    if (insertDisabled) return;

    if (suppressPickRef.current) {
      suppressPickRef.current = false;
      return;
    }

    setPendingType((current): string | null => (current === type ? null : type));
  };

  // 侧栏切走调色板视图时清空待插入态：待插入高亮随调色板一起消失，状态不能继续生效
  const handleClearPending = (): void => {
    setPendingType(null);
  };

  // 点插入行与拖拽松手共用这一条：先退出待插入态，再把落点四字段交给面板
  const handleInsertAt = (type: string, target: IEventSlotTarget): void => {
    if (insertDisabled) return;

    setPendingType(null);
    props.onInsertAt?.(type, {
      parentPath: target.parentPath,
      bodyId: target.bodyId,
      index: target.index,
      depth: target.depth,
    });
  };

  // 两条删除入口都在这里汇合，确认点只能有一处：含子块时只记下待确认节点，没有子块时直接删
  const handleRequestDeleteBlock = (path: EventBlockPath): void => {
    const index = rows.findIndex((row) => row.path === path);

    if (index < 0) return;

    if (countChildRows(rows, path) > 0) {
      setPendingDelete(rows[index].node);

      return;
    }

    props.onDeleteBlock?.(path);
  };

  // 只有用户在弹窗里点「删除」才真正回调；按节点身份重新认块，节点已不在树里就静默取消
  const handleConfirmDeleteBlock = (): void => {
    const node = pendingDelete;

    setPendingDelete(null);

    if (node === null) return;

    const current = rows.find((row) => row.node === node);

    if (current === undefined) return;

    props.onDeleteBlock?.(current.path);
  };

  // 从调色板项按下指针：捕获指针并记下起点；未越过拖动阈值前不产生落点，单击只进入待插入态
  const handlePaletteItemPointerDown = (event: PointerEvent<HTMLElement>, type: string): void => {
    if (event.button !== 0) return;
    if (insertDisabled) return;

    const gesture = resolveEventPointerGesture(EventPointerGesture.Palette, true);

    if (gesture !== EventPointerGesture.Palette) return;

    const container = containerRef.current;

    if (container === null || props.onInsertAt === undefined) return;

    if (typeof event.pointerId === 'number') event.currentTarget.setPointerCapture?.(event.pointerId);

    dragStartRef.current = { x: event.clientX, y: event.clientY };
    pointerClientXRef.current = event.clientX;
    pointerClientYRef.current = event.clientY;
    draggedInGestureRef.current = false;
    suppressPickRef.current = false;
    refreshSlotRects();
    // target 先置 null：插入线不出现，松手也不插入
    applyDrag({ type, target: null, cancelled: false });
  };

  // 拖动中：越过阈值后才算真拖拽并开始自动滚动；其余情况按当前指针重算落点
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    // 无论有没有拖拽都记下最后一次指针位置，供 Ctrl+V 找最近落点
    lastPointerPositionRef.current = { x: event.clientX, y: event.clientY };

    const drag = dragRef.current;
    const start = dragStartRef.current;

    if (drag === null || drag.cancelled || start === null) return;

    if (drag.target === null) {
      const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);

      if (moved < 4) return;

      draggedInGestureRef.current = true;
      startAutoScroll();
    }

    pointerClientXRef.current = event.clientX;
    pointerClientYRef.current = event.clientY;
    // 槽位矩形在拖动开始时已量一次（内容坐标，滚动不改变它），拖动过程中不重测
    applyDrag({ ...drag, target: resolveTarget(event.clientX, event.clientY) });
  };

  // 松手：先取局部快照再清空状态；取消 / 未命中 / 未拖动都不插入。
  // 布防必须早于下面几个 return，否则「拖出去但没插进去」那种手势会留下一个看不见的待插入态。
  const handlePointerUp = (): void => {
    const drag = dragRef.current;
    const cancelled = drag === null ? true : drag.cancelled;
    const target = drag === null ? null : drag.target;

    suppressPickRef.current = draggedInGestureRef.current;

    if (cancelled) suppressPickRef.current = false;

    draggedInGestureRef.current = false;
    dragStartRef.current = null;
    applyDrag(null);
    stopAutoScroll();

    if (drag === null || cancelled || target === null) return;

    handleInsertAt(drag.type, target);
  };

  // 取消：先置 cancelled 标记（Escape 之后浏览器仍会补发 pointerup，那里要读到它），再收起插入线与帧链。
  // 两个手势标记同时复位——否则一次取消会把下一次真实点击吞掉。
  const cancelPaletteDrag = (): void => {
    const drag = dragRef.current;

    if (drag !== null) applyDrag({ ...drag, target: null, cancelled: true });

    draggedInGestureRef.current = false;
    suppressPickRef.current = false;
    dragStartRef.current = null;
    stopAutoScroll();
  };

  // 指针被系统取消：浏览器不再补发 pointerup，置位后直接清空
  const handlePointerCancel = (): void => {
    cancelPaletteDrag();
    applyDrag(null);
  };

  // Ctrl+V：用此前记录的指针位置找最近合法落点；指针不在积木区、多选或没有落点时一律空操作
  const handlePasteShortcut = (): void => {
    const paste = props.onPaste;

    if (paste === undefined) return;
    if (insertDisabled) {
      paste(null);

      return;
    }

    const container = containerRef.current;
    const position = lastPointerPositionRef.current;

    if (container === null || position === null) {
      paste(null);

      return;
    }

    const rect = container.getBoundingClientRect();
    const inside =
      position.x >= rect.left && position.x <= rect.right && position.y >= rect.top && position.y <= rect.bottom;

    if (!inside) {
      paste(null);

      return;
    }

    const rects = collectSlotRects(container, buildEventVisualTree(rows, schemas), { includeInsertRows: true });
    const target = resolveEventSlotDropTarget(rects, toContainerY(container, position.y));

    paste(target);
  };

  // 共同祖先上的快捷键：Ctrl+A / Ctrl+C / Ctrl+V / Shift+End / Esc / Delete；输入控件与文本视图内一律放行，
  // 不劫持原生行为。拖拽中的 Escape 仍先交给调色板取消；树内块拖拽已在子树里 preventDefault，这里按 defaultPrevented 跳过。
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const target = event.target as HTMLElement;
    const tagName = target.tagName;
    const editable =
      tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT' || target.isContentEditable === true;
    const inTextView = target.closest('[data-test-id="event-text-view"], [data-test-id="event-real-view"]') !== null;

    if (editable || inTextView) return;
    if (event.defaultPrevented) return;

    const control = event.ctrlKey || event.metaKey;

    if (control && (event.key === 'c' || event.key === 'C')) {
      if (props.onCopySelection === undefined) return;

      event.preventDefault();
      props.onCopySelection();

      return;
    }

    if (control && (event.key === 'v' || event.key === 'V')) {
      if (props.onPaste === undefined) return;

      event.preventDefault();
      handlePasteShortcut();

      return;
    }

    if (control && (event.key === 'a' || event.key === 'A')) {
      event.preventDefault();
      props.onSelectSiblings?.();

      return;
    }

    if (event.shiftKey && event.key === 'End') {
      event.preventDefault();
      props.onSelectToLayerEnd?.();

      return;
    }

    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      props.onDeleteSelection?.();

      return;
    }

    if (event.key !== 'Escape') return;

    event.preventDefault();

    if (dragRef.current !== null) cancelPaletteDrag();
    else props.onClearSelection?.();
  };

  // 算出此刻有没有删除区、左右到哪：侧栏没在显示积木调色板时返回 null（整个删除区停用）；
  // 面板没注入 getter 时按侧栏宿主的左右边界判定（左侧以宿主左沿为界，比旧的半平面更窄，面板之外一律取消）
  const resolveDeleteZoneBounds = (): IEventDeleteZoneBounds | null => {
    if (props.paletteViewActive === false) return null;

    if (props.getDeleteZoneBounds !== undefined) return props.getDeleteZoneBounds();

    const host = sidebarHostRef.current;

    if (host === null) return null;

    const rect = host.getBoundingClientRect();

    return { left: rect.left, right: rect.right };
  };

  /**
   * 把「叠加层该不该显示」换算成宿主相对的左右偏移；位置由量到的矩形差给出，不写死活动栏宽度
   * @param visible 叠加层是否应当显示
   */
  const handleDeleteOverlayChange = (visible: boolean): void => {
    if (!visible) {
      setDeleteOverlay(null);

      return;
    }

    const bounds = resolveDeleteZoneBounds();
    const host = sidebarHostRef.current;

    if (bounds === null || host === null) {
      setDeleteOverlay(null);

      return;
    }

    const rect = host.getBoundingClientRect();

    setDeleteOverlay({
      left: bounds.left - rect.left,
      right: rect.right - (bounds.right - EVENT_DELETE_ZONE_MARGIN),
    });
  };

  const extras: IEventEditorRenderExtras = {
    containerRef,
    pendingType: effectivePendingType,
    externalInsert: toExternalInsert(paletteDrag, rectsRef.current),
    onInsertAt: handleInsertAt,
    onDeleteOverlayChange: handleDeleteOverlayChange,
    getDeleteZoneBounds: resolveDeleteZoneBounds,
    onRequestDeleteBlock: handleRequestDeleteBlock,
  };

  // 侧栏专用的渲染上下文：只有它带 onPick / onDragItemPointerDown，与正文用的 extras 互不代用
  const sidebarExtras: IEventSidebarRenderExtras = {
    pendingType: effectivePendingType,
    onPick: handlePalettePick,
    onDragItemPointerDown: handlePaletteItemPointerDown,
    onClearPending: handleClearPending,
  };

  let sidebar: ReactNode = null;

  if (props.renderSidebar === undefined) {
    if (state.viewMode === EventViewMode.Blocks) {
      sidebar = (
        <BlockPalette
          schemas={schemas}
          pendingType={effectivePendingType}
          display={state.paletteDisplay}
          width={EVENT_SIDEBAR_WIDTH}
          onPick={handlePalettePick}
          onDragItemPointerDown={handlePaletteItemPointerDown}
          onDisplayChange={props.onSetPaletteDisplay}
        />
      );
    }
  } else {
    sidebar = props.renderSidebar(sidebarExtras);
  }

  // 弹窗里的子块数量按节点身份取当前路径来数：弹窗打开期间路径重排也仍然对得上，节点消失时为 0
  const pendingDeleteRow = pendingDelete === null ? undefined : rows.find((row) => row.node === pendingDelete);

  return (
    <div
      className="eevent-main eevent-surface"
      data-test-id="event-main"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onKeyDown={handleKeyDown}
      style={{
        display: 'flex',
        flexDirection: 'row',
        flex: '1 1 auto',
        minWidth: 0,
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      {sidebar === null ? null : (
        <div className="eevent-sidebar-host" data-test-id="event-sidebar-host" ref={sidebarHostRef}>
          {sidebar}
          {deleteOverlay === null ? null : (
            <div
              className="eevent-delete-zone"
              data-test-id="event-block-delete-zone"
              aria-hidden="true"
              style={{ left: deleteOverlay.left, right: deleteOverlay.right }}
            >
              拖入以删除
            </div>
          )}
        </div>
      )}
      <div
        className="eevent-editor-column"
        data-test-id="event-editor-column"
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: '1 1 auto',
          minWidth: 0,
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        <div
          className="eevent-toolbar-row"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            height: 32,
            flex: '0 0 32px',
            padding: '0 8px',
            overflow: 'hidden',
            borderBottom: '1px solid var(--editor-border, #d0d7de)',
          }}
        >
          <EventToolbar
            id={state.currentEventId}
            trigger={state.trigger}
            triggerOptions={state.triggerOptions}
            triggerCatalogAvailable={state.triggerCatalogAvailable}
            textError={state.textError}
            dirty={state.dirty}
            saving={state.saving}
            onSetTrigger={props.onSetTrigger ?? noop}
            onSave={props.onSave}
          />
        </div>
        <div className="eevent-notice" data-test-id="event-notice" style={{ minHeight: 24, overflow: 'hidden' }}>
          {state.notice ?? ''}
        </div>
        <div
          className="eevent-viewbar"
          data-test-id="event-viewbar"
          style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px' }}
        >
          <span className="eevent-view-toggle" data-test-id="event-view-toggle" style={{ display: 'inline-flex' }}>
            <Segmented
              size="small"
              value={state.viewMode}
              options={[
                { label: '积木', value: EventViewMode.Blocks },
                { label: '中立结构', value: EventViewMode.Neutral },
                { label: '真实格式', value: EventViewMode.Real },
              ]}
              onChange={(value): void => props.onSetViewMode?.(toViewMode(value))}
            />
          </span>
          <span style={{ flex: '1 1 auto' }} />
          {state.viewMode === EventViewMode.Blocks ? (
            <Button
              size="small"
              autoInsertSpace={false}
              data-test-id="event-block-search"
              disabled={props.onOpenSearch === undefined || insertDisabled}
              title={
                insertDisabled
                  ? '多选时不能插入积木。'
                  : props.onOpenSearch === undefined
                    ? '搜索能力尚未接入。'
                    : undefined
              }
              onClick={(): void =>
                props.onOpenSearch?.({
                  kind: EventSearchAnchorKind.AfterRow,
                  targetPath: state.selectionAnchor,
                })
              }
            >
              搜索积木
            </Button>
          ) : null}
          {state.viewMode === EventViewMode.Blocks && state.search.open ? (
            <BlockSearchPopover
              open
              query={state.search.query}
              groups={state.search.groups}
              anchor={state.search.anchor}
              onQueryChange={(text): void => props.onSearchQueryChange?.(text)}
              onPick={(type): void => props.onInsertBlock?.(type)}
              onClose={(): void => props.onCloseSearch?.()}
            />
          ) : null}
        </div>
        <div
          className="eevent-content"
          style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0, overflow: 'hidden' }}
        >
          {renderContent(state, props, extras)}
        </div>
      </div>
      {pendingDelete === null ? null : (
        <BlockDeleteDialog
          open
          childCount={pendingDeleteRow === undefined ? 0 : countChildRows(rows, pendingDeleteRow.path)}
          onConfirm={handleConfirmDeleteBlock}
          onCancel={(): void => setPendingDelete(null)}
        />
      )}
    </div>
  );
}
