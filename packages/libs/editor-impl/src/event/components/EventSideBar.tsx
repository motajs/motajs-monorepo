import { KeyboardEvent, PointerEvent, ReactElement, useRef } from 'react';
import { EVENT_SIDEBAR_MAX_WIDTH, EVENT_SIDEBAR_MIN_WIDTH, EVENT_SIDEBAR_WIDTH } from '../constants';
import { EventSidebarView, IEventSideBarProps } from '../types';
import { BlockPalette } from './BlockPalette';
import { EventActivityBar } from './EventActivityBar';
import { EventList } from './EventList';

// 侧栏外壳：左侧活动栏 + 右侧视图区；两个视图互斥，同一时刻只渲染一个。
// 视图区右缘有一条拖宽手柄：8px 命中热区本体 + 4px 可见分隔条，宽度只由
// EVENT_SIDEBAR_MIN_WIDTH..EVENT_SIDEBAR_MAX_WIDTH 夹取，CSS 不写 min-width / max-width。
// 手柄的四个指针处理都挂在手柄自己身上且不阻止冒泡：拖宽过程中的 pointerup 仍会冒泡到 `.eevent-main`，
// 但那时调色板拖拽状态是 null，不会误插入。

/** 键盘调整侧栏宽度时每次的步长（像素） */
const SIDEBAR_WIDTH_STEP = 8;

/**
 * 把宽度夹到侧栏允许的范围
 * @param value 目标宽度（像素）
 * @returns 夹取到 180–480 的宽度
 */
function clampSidebarWidth(value: number): number {
  return Math.min(EVENT_SIDEBAR_MAX_WIDTH, Math.max(EVENT_SIDEBAR_MIN_WIDTH, value));
}

/**
 * 侧栏外壳
 * @param props 当前视图、切换回调、事件列表入参、调色板入参与受控宽度
 * @returns 侧栏元素
 */
export function EventSideBar(props: IEventSideBarProps): ReactElement {
  const width = props.width ?? EVENT_SIDEBAR_WIDTH;
  // 起点横坐标、起点宽度与最近一次预览宽度都在 ref 里：拖动过程中读到的必须是同步值，不能等重渲染
  const dragStartX = useRef(0);
  const dragStartWidth = useRef(width);
  const dragWidth = useRef(width);
  const draggingRef = useRef(false);

  /**
   * 结束一次拖动并提交一次宽度；重复调用是安全的（pointerup 之后浏览器还会补发 lostpointercapture）
   * @param value 要提交的最终宽度（像素）
   */
  const commitDrag = (value: number): void => {
    if (!draggingRef.current) return;

    draggingRef.current = false;
    props.onWidthCommit?.(value);
  };

  /**
   * 按下缩放手柄：记下起点并尝试捕获指针
   * @param event 指针按下事件
   */
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    dragStartX.current = event.clientX;
    dragStartWidth.current = width;
    dragWidth.current = width;
    draggingRef.current = true;
    // jsdom 没有 setPointerCapture，必须可选调用
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  /**
   * 拖动缩放手柄：实时预览夹取后的宽度；没有按键时视为手势已结束，提交并停手
   * @param event 指针移动事件
   */
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (!draggingRef.current) return;

    if (event.buttons === 0) {
      commitDrag(dragWidth.current);

      return;
    }

    const next = clampSidebarWidth(dragStartWidth.current + event.clientX - dragStartX.current);

    dragWidth.current = next;
    props.onWidthChange?.(next);
  };

  /**
   * 松开缩放手柄：按松手位置提交一次最终宽度
   * @param event 指针松开事件
   */
  const handlePointerUp = (event: PointerEvent<HTMLDivElement>): void => {
    if (!draggingRef.current) return;

    const next = clampSidebarWidth(dragStartWidth.current + event.clientX - dragStartX.current);

    draggingRef.current = false;
    props.onWidthCommit?.(next);
  };

  /** 指针被取消：按最后一次预览宽度提交，不把宽度停在半路 */
  const handlePointerCancel = (): void => {
    commitDrag(dragWidth.current);
  };

  /** 捕获被浏览器主动释放（失焦 / alt-tab / 甩出窗口）：按最后预览宽度提交，避免 dragging 卡住 */
  const handleLostCapture = (): void => {
    commitDrag(dragWidth.current);
  };

  /**
   * 缩放手柄的键盘调整：左右方向键每次 ±8px
   * @param event 键盘事件
   */
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;

    event.preventDefault();

    const delta = event.key === 'ArrowLeft' ? -SIDEBAR_WIDTH_STEP : SIDEBAR_WIDTH_STEP;

    props.onWidthCommit?.(clampSidebarWidth(width + delta));
  };

  return (
    <div className="eevent-sidebar" data-test-id="event-sidebar">
      <EventActivityBar view={props.view} onChange={props.onChangeView} />
      <div className="eevent-sidebar-view" data-test-id="event-sidebar-view" style={{ width }}>
        {props.view === EventSidebarView.Events ? (
          <EventList {...props.list} />
        ) : (
          <BlockPalette
            schemas={props.schemas}
            pendingType={props.pendingType}
            onPick={props.onPick}
            onDragItemPointerDown={props.onDragItemPointerDown}
          />
        )}
        <div
          className="eevent-sidebar-resize"
          data-test-id="event-sidebar-resize"
          role="separator"
          aria-orientation="vertical"
          aria-label="调整侧栏宽度"
          aria-valuenow={width}
          aria-valuemin={EVENT_SIDEBAR_MIN_WIDTH}
          aria-valuemax={EVENT_SIDEBAR_MAX_WIDTH}
          title="调整侧栏宽度"
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onLostPointerCapture={handleLostCapture}
          onKeyDown={handleKeyDown}
        />
      </div>
    </div>
  );
}
