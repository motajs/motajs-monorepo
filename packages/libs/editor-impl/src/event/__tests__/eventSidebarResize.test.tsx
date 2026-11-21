import { cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventSideBar } from '../components/EventSideBar';
import { EVENT_SIDEBAR_MAX_WIDTH, EVENT_SIDEBAR_MIN_WIDTH, EVENT_SIDEBAR_WIDTH } from '../constants';
import { EventPanelStatus, IEventListProps, EventSidebarView } from '../types';

configure({ testIdAttribute: 'data-test-id' });

// 侧栏拖宽：jsdom 不做布局，手柄的拖动事件直接派发，断言的是回调收到的具体像素值。
// jsdom 没有 PointerEvent，同坐标的 MouseEvent 顶替指针事件派发。

/** 空列表：只为了把 EventSideBar 渲染起来 */
const EMPTY_LIST: IEventListProps = {
  status: EventPanelStatus.Ready,
  events: [],
  currentEventId: null,
  create: { open: false, input: '', error: null },
  onOpenEvent: (): void => {},
  onBeginCreate: (): void => {},
  onChangeCreateInput: (): void => {},
  onConfirmCreate: (): void => {},
  onCancelCreate: (): void => {},
  onRequestDelete: (): void => {},
};

/**
 * 渲染侧栏（事件列表视图）
 * @param width 受控宽度；省略时不传，视图区按默认值渲染
 * @param onWidthChange 拖动过程中的预览回调
 * @param onWidthCommit 拖动松手（含手势丢失的兜底提交）时的最终宽度回调
 */
function renderSidebar(
  width?: number,
  onWidthChange?: (width: number) => void,
  onWidthCommit?: (width: number) => void,
): void {
  render(
    createElement(EventSideBar, {
      view: EventSidebarView.Events,
      onChangeView: (): void => {},
      list: EMPTY_LIST,
      schemas: [],
      pendingType: null,
      onPick: (): void => {},
      width,
      onWidthChange,
      onWidthCommit,
    }),
  );
}

afterEach(cleanup);

/**
 * 派发一个指针事件；jsdom 没有 PointerEvent，用同坐标的 MouseEvent 顶替
 * @param element 目标元素
 * @param type 指针事件名
 * @param clientX 指针横坐标
 * @param buttons 按下的按键位掩码；按下 / 拖动默认 1（主键），用来覆盖「无按键视为手势丢失」
 */
function firePointer(element: HTMLElement, type: string, clientX: number, buttons = 1): void {
  fireEvent(element, new MouseEvent(type, { bubbles: true, cancelable: true, clientX, buttons }));
}

describe('侧栏拖宽手柄', () => {
  // 拖动实时预览、松手提交一次，且松手不重复触发预览
  it('拖动手柄实时预览并在松手时提交一次', () => {
    const onWidthChange = vi.fn();
    const onWidthCommit = vi.fn();

    renderSidebar(EVENT_SIDEBAR_WIDTH, onWidthChange, onWidthCommit);

    const handle = screen.getByTestId('event-sidebar-resize');

    firePointer(handle, 'pointerdown', 300);
    firePointer(handle, 'pointermove', 340);

    expect(onWidthChange).toHaveBeenCalledTimes(1);
    expect(onWidthChange).toHaveBeenLastCalledWith(EVENT_SIDEBAR_WIDTH + 40);

    firePointer(handle, 'pointerup', 340);

    expect(onWidthCommit).toHaveBeenCalledTimes(1);
    expect(onWidthCommit).toHaveBeenLastCalledWith(EVENT_SIDEBAR_WIDTH + 40);
    expect(onWidthChange).toHaveBeenCalledTimes(1);
  });

  // 拖到屏幕外也只会落在 180 / 480，不产生 0 或负数
  it('宽度夹在上下限之间', () => {
    const onWidthChange = vi.fn();

    renderSidebar(EVENT_SIDEBAR_WIDTH, onWidthChange);

    const handle = screen.getByTestId('event-sidebar-resize');

    firePointer(handle, 'pointerdown', 300);
    firePointer(handle, 'pointermove', -10000);

    expect(onWidthChange).toHaveBeenLastCalledWith(EVENT_SIDEBAR_MIN_WIDTH);

    firePointer(handle, 'pointermove', 10000);

    expect(onWidthChange).toHaveBeenLastCalledWith(EVENT_SIDEBAR_MAX_WIDTH);
  });

  // R-13 / G-06.1-24：方向键调宽已退役；这条锁的是「不再提交」，不是「提交到同一个值」
  it('方向键不再调宽、手柄也不可聚焦', () => {
    const onWidthChange = vi.fn();
    const onWidthCommit = vi.fn();

    renderSidebar(EVENT_SIDEBAR_WIDTH, onWidthChange, onWidthCommit);

    const handle = screen.getByTestId('event-sidebar-resize');

    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    fireEvent.keyDown(handle, { key: 'ArrowUp' });
    fireEvent.keyDown(handle, { key: 'Home' });

    expect(onWidthCommit).toHaveBeenCalledTimes(0);
    expect(onWidthChange).toHaveBeenCalledTimes(0);
    expect(handle.hasAttribute('tabindex')).toBe(false);
    // IN-05：不可聚焦的分隔条把「不可操作」显式化，读屏不会误以为可以调宽
    expect(handle.getAttribute('aria-disabled')).toBe('true');
  });

  // IN-05：非主键（右键）按下不进入拖宽，后续移动也不改宽度
  it('右键按下不拖宽', () => {
    const onWidthChange = vi.fn();
    const onWidthCommit = vi.fn();

    renderSidebar(EVENT_SIDEBAR_WIDTH, onWidthChange, onWidthCommit);

    const handle = screen.getByTestId('event-sidebar-resize');

    fireEvent(
      handle,
      new MouseEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        clientX: 300,
        buttons: 2,
        button: 2,
      }),
    );
    firePointer(handle, 'pointermove', 340);

    expect(onWidthChange).not.toHaveBeenCalled();
    expect(onWidthCommit).not.toHaveBeenCalled();
  });

  // WR-05：丢失指针捕获（失焦 / alt-tab / 甩出窗口）后按最后预览宽度提交一次并停手，
  // 之后鼠标只是划过手柄也不能再改宽度
  it('丢失指针捕获后提交最后预览宽度且不再跟随', () => {
    const onWidthChange = vi.fn();
    const onWidthCommit = vi.fn();

    renderSidebar(EVENT_SIDEBAR_WIDTH, onWidthChange, onWidthCommit);

    const handle = screen.getByTestId('event-sidebar-resize');

    firePointer(handle, 'pointerdown', 300);
    firePointer(handle, 'pointermove', 340);

    expect(onWidthChange).toHaveBeenLastCalledWith(EVENT_SIDEBAR_WIDTH + 40);

    fireEvent(handle, new MouseEvent('lostpointercapture', { bubbles: true }));

    expect(onWidthCommit).toHaveBeenCalledTimes(1);
    expect(onWidthCommit).toHaveBeenLastCalledWith(EVENT_SIDEBAR_WIDTH + 40);

    firePointer(handle, 'pointermove', 400);

    expect(onWidthChange).toHaveBeenCalledTimes(1);
    expect(onWidthCommit).toHaveBeenCalledTimes(1);
  });

  // WR-05 的另一条兜底：没有按键的 pointermove 说明手势已经结束，同样提交并停手
  it('无按键的移动提交最后预览宽度并停手', () => {
    const onWidthChange = vi.fn();
    const onWidthCommit = vi.fn();

    renderSidebar(EVENT_SIDEBAR_WIDTH, onWidthChange, onWidthCommit);

    const handle = screen.getByTestId('event-sidebar-resize');

    firePointer(handle, 'pointerdown', 300);
    firePointer(handle, 'pointermove', 340);
    firePointer(handle, 'pointermove', 400, 0);

    expect(onWidthCommit).toHaveBeenCalledTimes(1);
    expect(onWidthCommit).toHaveBeenLastCalledWith(EVENT_SIDEBAR_WIDTH + 40);
    expect(onWidthChange).toHaveBeenCalledTimes(1);
  });

  // 不传宽度时视图区仍是 220，手柄照旧渲染并报出同一个值
  it('不传宽度时视图区就是 220', () => {
    renderSidebar();

    expect((screen.getByTestId('event-sidebar-view') as HTMLElement).style.width).toBe(`${EVENT_SIDEBAR_WIDTH}px`);

    const handle = screen.getByTestId('event-sidebar-resize');

    expect(handle.getAttribute('aria-valuenow')).toBe(String(EVENT_SIDEBAR_WIDTH));
    expect(handle.getAttribute('aria-valuemin')).toBe(String(EVENT_SIDEBAR_MIN_WIDTH));
    expect(handle.getAttribute('aria-valuemax')).toBe(String(EVENT_SIDEBAR_MAX_WIDTH));
  });
});
