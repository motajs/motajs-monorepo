import { cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IMapListPageProps, MapListPage } from '../components/MapListPage';
import { IMapSummary, MapPanelStatus } from '../types';

configure({ testIdAttribute: 'data-test-id' });

// 拖拽排序测试：只从 24px 手柄发起、拖动行 40% 不透明、2px 插入线；
// 原地不动不写盘、拖出列表即取消；键盘 ↑ / ↓ / Home / End 每次移动写一次。
// jsdom 的 getBoundingClientRect 恒为 0，这里按 data-test-id 造出 32px 行高，插入下标才有意义。

/** 默认的三张地图清单 */
const SUMMARIES: readonly IMapSummary[] = [
  { id: 'm1', title: '地图一' },
  { id: 'm2', title: '地图二' },
  { id: 'm3', title: '地图三' },
];

/** 每行高（像素） */
const ROW_HEIGHT = 32;

/** 列表容器高（像素） */
const LIST_HEIGHT = ROW_HEIGHT * SUMMARIES.length;

interface IRectLike {
  /** 左上角横坐标 */
  readonly x: number;
  /** 左上角纵坐标 */
  readonly y: number;
  /** 宽 */
  readonly width: number;
  /** 高 */
  readonly height: number;
  /** 上边 */
  readonly top: number;
  /** 左边 */
  readonly left: number;
  /** 右边 */
  readonly right: number;
  /** 下边 */
  readonly bottom: number;
  /** 序列化替身 */
  toJSON(): Record<string, never>;
}

/**
 * 造一个矩形替身
 * @param top 上边
 * @param bottom 下边
 * @returns 矩形替身
 */
function makeRect(top: number, bottom: number): IRectLike {
  return {
    x: 0,
    y: top,
    width: 200,
    height: bottom - top,
    top,
    left: 0,
    right: 200,
    bottom,
    toJSON: (): Record<string, never> => ({}),
  };
}

/**
 * 把矩形替身当作 DOMRect 交给实现
 * @param top 上边
 * @param bottom 下边
 * @returns DOMRect 形状的矩形
 */
function makeDomRect(top: number, bottom: number): DOMRect {
  return makeRect(top, bottom);
}

/**
 * 按 data-test-id 给列表容器与每行一个递增的矩形
 */
function stubRects(): void {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement): DOMRect {
    const testId = this.getAttribute('data-test-id') ?? '';

    if (testId === 'map-list') return makeDomRect(0, LIST_HEIGHT);

    const match = /^map-list-row-(.+)$/.exec(testId);

    if (match !== null) {
      const index = SUMMARIES.findIndex((summary) => summary.id === match[1]);

      return makeDomRect(index * ROW_HEIGHT, (index + 1) * ROW_HEIGHT);
    }

    return makeDomRect(0, 0);
  });
}

/**
 * 造一份地图页 props，可按用例覆盖个别字段
 * @param overrides 覆盖的 props
 * @returns 地图页 props
 */
function createProps(overrides: Partial<IMapListPageProps> = {}): IMapListPageProps {
  return {
    status: MapPanelStatus.Ready,
    summaries: SUMMARIES,
    missingIds: [],
    currentMapId: 'm1',
    canCreateMap: true,
    canRename: true,
    canReorder: true,
    canDelete: true,
    onCreate: vi.fn(),
    onSelectMap: vi.fn(),
    onRenameMap: vi.fn(() => null),
    onReorderMaps: vi.fn(),
    onRequestDelete: vi.fn(),
    onRetryList: vi.fn(),
    ...overrides,
  };
}

/**
 * 取插入线元素
 * @param scope 查询范围元素（取它的 ownerDocument）
 * @returns 插入线；不存在时为 null
 */
function insertLine(scope: Element): Element | null {
  return scope.ownerDocument.querySelector('.emap-map-list-insert');
}

beforeEach(() => {
  stubRects();
  // jsdom 没有 PointerEvent：用 MouseEvent 顶上，测试才能带 clientY 触发拖动
  Object.defineProperty(window, 'PointerEvent', { configurable: true, writable: true, value: MouseEvent });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('拖拽排序', () => {
  // 按下手柄即进入拖动：被拖行 40% 不透明、容器 aria-grabbed、被拖行指向说明文本
  it('按下手柄进入拖动并标记被拖行', () => {
    render(<MapListPage {...createProps()} />);

    fireEvent.pointerDown(screen.getByTestId('map-list-drag-m1'), { clientY: 10, pointerId: 1 });

    const row = screen.getByTestId('map-list-row-m1');
    const describedBy = row.getAttribute('aria-describedby');

    expect(row.classList.contains('is-dragging')).toBe(true);
    expect(screen.getByTestId('map-list').getAttribute('aria-grabbed')).toBe('true');
    expect(describedBy).not.toBeNull();
    expect(row.ownerDocument.getElementById(describedBy ?? '')).not.toBeNull();
  });

  // 移到第二行下方 → 插入线出现；松手上报归一后的目标下标并清掉视觉状态
  it('拖动到第二行下方松手上报一次重排', () => {
    const onReorderMaps = vi.fn();

    render(<MapListPage {...createProps({ onReorderMaps })} />);

    const handle = screen.getByTestId('map-list-drag-m1');

    fireEvent.pointerDown(handle, { clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 50, pointerId: 1 });

    expect(insertLine(screen.getByTestId('map-list'))).not.toBeNull();

    fireEvent.pointerUp(handle, { clientY: 50, pointerId: 1 });

    expect(onReorderMaps).toHaveBeenCalledWith(0, 1);
    expect(screen.getByTestId('map-list-row-m1').classList.contains('is-dragging')).toBe(false);
    expect(insertLine(screen.getByTestId('map-list'))).toBeNull();
    expect(screen.getByTestId('map-list').getAttribute('aria-grabbed')).toBeNull();
  });

  // 原地松手：视为无变化，不写盘
  it('原地松手不写盘', () => {
    const onReorderMaps = vi.fn();

    render(<MapListPage {...createProps({ onReorderMaps })} />);

    const handle = screen.getByTestId('map-list-drag-m1');

    fireEvent.pointerDown(handle, { clientY: 10, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 10, pointerId: 1 });

    expect(onReorderMaps).not.toHaveBeenCalled();
  });

  // 指针移出列表上下边界后松手 = 取消：不写盘、视觉状态清掉
  it('拖出列表后松手取消且顺序不变', () => {
    const onReorderMaps = vi.fn();

    render(<MapListPage {...createProps({ onReorderMaps })} />);

    const handle = screen.getByTestId('map-list-drag-m1');

    fireEvent.pointerDown(handle, { clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: -10, pointerId: 1 });

    expect(screen.getByTestId('map-list-row-m1').classList.contains('is-dragging')).toBe(false);
    expect(insertLine(screen.getByTestId('map-list'))).toBeNull();

    fireEvent.pointerUp(handle, { clientY: -10, pointerId: 1 });

    expect(onReorderMaps).not.toHaveBeenCalled();
  });

  // Esc 取消拖动，顺序不变
  it('Esc 取消拖动', () => {
    const onReorderMaps = vi.fn();

    render(<MapListPage {...createProps({ onReorderMaps })} />);

    const handle = screen.getByTestId('map-list-drag-m1');

    fireEvent.pointerDown(handle, { clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 40, pointerId: 1 });
    fireEvent.keyDown(handle, { key: 'Escape' });
    fireEvent.pointerUp(handle, { clientY: 40, pointerId: 1 });

    expect(onReorderMaps).not.toHaveBeenCalled();
    expect(insertLine(screen.getByTestId('map-list'))).toBeNull();
  });

  // 指针被取消同样不重排
  it('pointercancel 取消拖动', () => {
    const onReorderMaps = vi.fn();

    render(<MapListPage {...createProps({ onReorderMaps })} />);

    const handle = screen.getByTestId('map-list-drag-m1');

    fireEvent.pointerDown(handle, { clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 40, pointerId: 1 });
    fireEvent.pointerCancel(screen.getByTestId('map-list'), { pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 40, pointerId: 1 });

    expect(onReorderMaps).not.toHaveBeenCalled();
  });

  // 键盘替代：↑ / ↓ 每次一行，Home / End 到首尾
  it('键盘方向键与 Home / End 上报正确下标', () => {
    const onReorderMaps = vi.fn();

    render(<MapListPage {...createProps({ onReorderMaps })} />);

    fireEvent.keyDown(screen.getByTestId('map-list-drag-m1'), { key: 'ArrowDown' });

    expect(onReorderMaps).toHaveBeenLastCalledWith(0, 1);

    fireEvent.keyDown(screen.getByTestId('map-list-drag-m2'), { key: 'Home' });

    expect(onReorderMaps).toHaveBeenLastCalledWith(1, 0);

    fireEvent.keyDown(screen.getByTestId('map-list-drag-m1'), { key: 'End' });

    expect(onReorderMaps).toHaveBeenLastCalledWith(0, 2);

    fireEvent.keyDown(screen.getByTestId('map-list-drag-m1'), { key: 'ArrowUp' });

    expect(onReorderMaps).toHaveBeenCalledTimes(3);
  });

  // 拖动期间点其它行不触发打开
  it('拖动期间点其它行不触发打开', () => {
    const onSelectMap = vi.fn();

    render(<MapListPage {...createProps({ onSelectMap })} />);

    fireEvent.pointerDown(screen.getByTestId('map-list-drag-m1'), { clientY: 10, pointerId: 1 });
    fireEvent.click(screen.getByTestId('map-list-title-m2'));

    expect(onSelectMap).not.toHaveBeenCalled();
  });
});
