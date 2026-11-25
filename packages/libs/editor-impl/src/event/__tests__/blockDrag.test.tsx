import { IEditorPanelContext } from '@motajs/editor-core';
import { act, cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BlockTree } from '../components/BlockTree';
import { EVENT_AUTO_SCROLL_STEP, EVENT_NEUTRAL_VERSION } from '../constants';
import { EventPanel } from '../eventPanel';
import { createEventPanelType } from '../eventPanelType';
import { canDropEventBlock, flattenEventTree } from '../model';
import { computeEventDropTarget, resolveEventDropDepth } from '../model/drag';
import { BlockRegistry } from '../registry';
import { IEventBlockNode } from '../types';
import { createFakeEventSetPort, createFakeTranslator, EVENT_TEST_SCHEMAS } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 拖拽测试：纯几何（行中点 / 缩进步长吸附 / 非法落点 / 变行高）、指针拖动（插入线 / 让位 / 自动滚动）。
// jsdom 的 getBoundingClientRect 恒为 0，这里按 data-test-id 造矩形；PointerEvent 用 MouseEvent 顶替。

/** 测试里用的一行布局：路径与高度 */
interface IRowLayout {
  /** 行路径 */
  readonly path: string;
  /** 行高像素 */
  readonly height: number;
}

/** 测试里用的一条槽位布局：data-test-id 与上下沿 */
interface ISlotLayout {
  /** 槽位元素的 data-test-id */
  readonly testId: string;
  /** 槽位上沿（容器内容坐标） */
  readonly top: number;
  /** 槽位下沿（容器内容坐标） */
  readonly bottom: number;
}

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
    width: 400,
    height: bottom - top,
    top,
    left: 0,
    right: 400,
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
 * 按行布局给树容器、每行与槽位一个矩形；行首留 8px 内边距，容器的 scrollTop 从每个矩形上扣掉
 * @param layout 行路径与高度
 * @param slots 槽位元素的 data-test-id 与上下沿；未列出的槽位贴在最后一行之后
 */
function stubRects(layout: readonly IRowLayout[], slots: readonly ISlotLayout[] = []): ReturnType<typeof vi.spyOn> {
  const indexByPath = new Map<string, number>(layout.map((row, index) => [row.path, index]));
  const tops: number[] = [];
  const slotTops = new Map<string, number>();
  const slotBottoms = new Map<string, number>();
  let cursor = 8;

  for (const row of layout) {
    tops.push(cursor);
    cursor += row.height;
  }

  const rowsEnd = cursor;

  for (const slot of slots) {
    slotTops.set(slot.testId, slot.top);
    slotBottoms.set(slot.testId, slot.bottom);
  }

  const containerBottom = Math.max(rowsEnd + 8, ...slots.map((slot) => slot.bottom + 8));

  return vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ): DOMRect {
    const testId = this.getAttribute('data-test-id') ?? '';

    if (testId === 'event-block-tree') return makeDomRect(0, containerBottom);

    const scrollTop = this.closest('.eevent-tree')?.scrollTop ?? 0;
    const match = /^event-block-row-(.+)$/.exec(testId);

    if (match !== null) {
      const index = indexByPath.get(match[1]);

      if (index !== undefined) {
        const top = tops[index] - scrollTop;

        return makeDomRect(top, top + layout[index].height);
      }
    }

    if (this.classList.contains('eevent-slot')) {
      const top = (slotTops.get(testId) ?? rowsEnd) - scrollTop;

      return makeDomRect(top, (slotBottoms.get(testId) ?? rowsEnd) - scrollTop);
    }

    return makeDomRect(0, 0);
  });
}

/**
 * 造一个叶子文本块
 * @param text 文本参数
 * @returns 文本块节点
 */
function textBlock(text: string): IEventBlockNode {
  return { type: 'data.text', params: [text] };
}

/**
 * 造一个只有 body 的循环块
 * @param body 循环体子块
 * @returns 循环块节点
 */
function loopBlock(body: readonly IEventBlockNode[]): IEventBlockNode {
  return { type: 'control.loop', params: ['', [...body]] };
}

/**
 * 数出当前渲染出的积木行数量
 * @returns 行元素数量
 */
function countRows(): number {
  return screen.queryAllByTestId(/^event-block-row-/).length;
}

/**
 * 造一棵三行顺序文本树
 * @returns 根块数组
 */
function threeTextBlocks(): readonly IEventBlockNode[] {
  return [textBlock('A'), textBlock('B'), textBlock('C')];
}

beforeEach((): void => {
  // jsdom 没有 PointerEvent：用 MouseEvent 顶上，测试才能带 clientX / clientY 触发拖动
  Object.defineProperty(window, 'PointerEvent', { configurable: true, writable: true, value: MouseEvent });
});

afterEach((): void => {
  cleanup();
  vi.restoreAllMocks();
});

describe('拖拽几何纯函数', () => {
  // 指针落在行上半 → 插入到该行之前；落在下半 → 插入到该行之后
  it('按行中点决定插入下标', () => {
    const rows = flattenEventTree(threeTextBlocks());

    expect(computeEventDropTarget(rows, [24, 24, 24], 10, 0, 0, '0').index).toBe(0);
    expect(computeEventDropTarget(rows, [24, 24, 24], 14, 0, 0, '0').index).toBe(1);
    expect(computeEventDropTarget(rows, [24, 24, 24], 40, 0, 0, '0').index).toBe(2);
    expect(computeEventDropTarget(rows, [24, 24, 24], 100, 0, 0, '0').index).toBe(3);
  });

  // 水平按缩进步长吸附，去掉行号列后的内容内边距再换算深度
  it('按缩进步长吸附换算目标深度', () => {
    expect(resolveEventDropDepth(0, 0)).toBe(0);
    expect(resolveEventDropDepth(36, 0)).toBe(0);
    expect(resolveEventDropDepth(60, 0)).toBe(1);
    expect(resolveEventDropDepth(84, 0)).toBe(2);
    expect(resolveEventDropDepth(132, 0)).toBe(4);
  });

  // 把父块拖进自己的子树 → 非法
  it('拖进自身子树时落点非法', () => {
    const rows = flattenEventTree([{ type: 'control.if', params: ['', [textBlock('x')], []] }, textBlock('y')]);
    const target = computeEventDropTarget(rows, [24, 24, 24], 24, 60, 0, '0');

    expect(target.index).toBe(1);
    expect(target.depth).toBe(1);
    expect(target.valid).toBe(false);
  });

  // 目标深度超过前一个兄弟深度 + 1 → 隔层悬挂 → 非法
  it('隔层悬挂时落点非法', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const target = computeEventDropTarget(rows, [24, 24, 24], 48, 84, 0, '0');

    expect(target.index).toBe(2);
    expect(target.depth).toBe(2);
    expect(target.valid).toBe(false);
  });

  // 越界下标由 canDropEventBlock 直接拒绝
  it('越界下标非法', () => {
    const blocks = threeTextBlocks();
    const rows = flattenEventTree(blocks);

    expect(canDropEventBlock(blocks, '0', rows.length + 1, 0)).toBe(false);
    expect(canDropEventBlock(blocks, '0', -1, 0)).toBe(false);
  });

  // 变行高：插入线位置按累计实测高度计算，不按固定行高
  it('按变行高累计计算插入位置', () => {
    const rows = flattenEventTree(threeTextBlocks());

    expect(computeEventDropTarget(rows, [28, 24, 28], 30, 0, 0, '0')).toMatchObject({ index: 1, top: 28 });
    expect(computeEventDropTarget(rows, [28, 24, 28], 55, 0, 0, '0')).toMatchObject({ index: 2, top: 52 });
  });
});

describe('指针拖动', () => {
  // 按下手柄即标记被拖行 40% 不透明与拖动类名
  it('按下手柄标记被拖行', () => {
    const rows = flattenEventTree(threeTextBlocks());

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={vi.fn()}
        onMoveBlockTo={vi.fn()}
      />,
    );

    fireEvent.pointerDown(screen.getByTestId('event-block-drag-0'), { clientY: 18, clientX: 0, pointerId: 1 });

    const row = screen.getByTestId('event-block-row-0');

    expect(row.classList.contains('eevent-block-dragging')).toBe(true);
    expect(row.style.opacity).toBe('0.4');
  });

  // 非主键按下不进入拖动态（右键不抢上下文菜单）
  it('右键按下不进入拖动态', () => {
    const rows = flattenEventTree(threeTextBlocks());

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={vi.fn()}
        onMoveBlockTo={vi.fn()}
      />,
    );

    fireEvent.pointerDown(screen.getByTestId('event-block-drag-0'), {
      clientY: 18,
      clientX: 0,
      pointerId: 1,
      button: 2,
    });

    expect(screen.getByTestId('event-block-row-0').classList.contains('eevent-block-dragging')).toBe(false);
  });

  // 拖到目标块的上边界出现插入线；松手只上报一次 onMoveBlockTo 并撤掉插入线
  it('拖动到目标位置松手只上报一次并撤掉插入线', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const onMoveBlock = vi.fn();
    const onMoveBlockTo = vi.fn();
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0');

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={onMoveBlock}
        onMoveBlockTo={onMoveBlockTo}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: 56, clientX: 0, pointerId: 1 });

    expect(screen.getByTestId('event-block-insert')).not.toBeNull();

    fireEvent.pointerUp(handle(), { clientY: 56, clientX: 0, pointerId: 1 });

    expect(onMoveBlockTo).toHaveBeenCalledTimes(1);
    expect(onMoveBlockTo).toHaveBeenCalledWith('0', { parentPath: null, bodyId: null, index: 2, depth: 0 });
    expect(onMoveBlock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('event-block-insert')).toBeNull();
    expect(screen.getByTestId('event-block-row-0').classList.contains('eevent-block-dragging')).toBe(false);
  });

  // body 内的子块拖动时只有被拖行变淡，落点仍由槽位矩形给出
  it('嵌套行拖动时只有被拖行变淡、落点正确', () => {
    const rows = flattenEventTree([loopBlock([textBlock('A'), textBlock('B'), textBlock('C')])]);
    const onMoveBlock = vi.fn();
    const onMoveBlockTo = vi.fn();
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0.0');

    stubRects([
      { path: '0', height: 24 },
      { path: '0.0', height: 24 },
      { path: '0.1', height: 24 },
      { path: '0.2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={onMoveBlock}
        onMoveBlockTo={onMoveBlockTo}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 40, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: 84, clientX: 0, pointerId: 1 });

    const dragged = screen.getByTestId('event-block-row-0.0');

    expect(dragged.classList.contains('eevent-block-dragging')).toBe(true);
    expect(dragged.style.opacity).toBe('0.4');

    const root = screen.getByTestId('event-block-row-0');

    expect(root.style.transform).toBe('');

    fireEvent.pointerUp(handle(), { clientY: 84, clientX: 0, pointerId: 1 });

    expect(onMoveBlockTo).toHaveBeenCalledTimes(1);
    expect(onMoveBlockTo).toHaveBeenCalledWith('0.0', { parentPath: '0', bodyId: '1', index: 2, depth: 1 });
    expect(onMoveBlock).not.toHaveBeenCalled();
  });

  // G-06.1-9 回归锁：拖动 0.0 越过 0.1 时相邻行完全不动，只有插入线跟随指针
  it('拖动中相邻行不位移', () => {
    const rows = flattenEventTree([loopBlock([textBlock('A'), textBlock('B'), textBlock('C')])]);
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0.0');

    stubRects([
      { path: '0', height: 24 },
      { path: '0.0', height: 24 },
      { path: '0.1', height: 24 },
      { path: '0.2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={vi.fn()}
        onMoveBlockTo={vi.fn()}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 40, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: 84, clientX: 0, pointerId: 1 });

    const sibling = screen.getByTestId('event-block-row-0.1');

    expect(sibling.style.transform).toBe('');
    expect(sibling.style.transition).toBe('');

    const root = screen.getByTestId('event-block-row-0');

    expect(root.style.transform).toBe('');
    expect(screen.getByTestId('event-block-insert')).not.toBeNull();
  });

  // 非法落点：插入线根本不出现（不再变灰），松手不写模型
  it('非法落点不画线且松手不写模型', () => {
    const rows = flattenEventTree([{ type: 'control.if', params: ['', [textBlock('x')], []] }, textBlock('y')]);
    const onMoveBlock = vi.fn();
    const onMoveBlockTo = vi.fn();
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0');

    stubRects([
      { path: '0', height: 24 },
      { path: '0.0', height: 24 },
      { path: '1', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={onMoveBlock}
        onMoveBlockTo={onMoveBlockTo}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: 30, clientX: 24, pointerId: 1 });

    expect(screen.queryByTestId('event-block-insert')).toBeNull();

    fireEvent.pointerUp(handle(), { clientY: 30, clientX: 24, pointerId: 1 });

    expect(onMoveBlock).not.toHaveBeenCalled();
    expect(onMoveBlockTo).not.toHaveBeenCalled();
    expect(screen.queryByTestId('event-block-insert')).toBeNull();
  });

  // G-06.1-19：拖进自己的子块槽位同样不画线，松手不写模型
  it('拖进自己的子块槽位不画线', () => {
    const rows = flattenEventTree([loopBlock([textBlock('A')])]);
    const onMoveBlock = vi.fn();
    const onMoveBlockTo = vi.fn();
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0');

    stubRects(
      [
        { path: '0', height: 24 },
        { path: '0.0', height: 24 },
      ],
      [{ testId: 'event-block-add-child-0-1', top: 56, bottom: 80 }],
    );
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={onMoveBlock}
        onMoveBlockTo={onMoveBlockTo}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: 68, clientX: 24, pointerId: 1 });

    expect(screen.queryByTestId('event-block-insert')).toBeNull();

    fireEvent.pointerUp(handle(), { clientY: 68, clientX: 24, pointerId: 1 });

    expect(onMoveBlock).not.toHaveBeenCalled();
    expect(onMoveBlockTo).not.toHaveBeenCalled();
    expect(screen.queryByTestId('event-block-insert')).toBeNull();
  });

  // 原地松手视为无变化，不写模型
  it('原地松手不写模型', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const onMoveBlockTo = vi.fn();

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
      />,
    );

    const handle = screen.getByTestId('event-block-drag-0');

    fireEvent.pointerDown(handle, { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 18, clientX: 0, pointerId: 1 });

    expect(onMoveBlockTo).not.toHaveBeenCalled();
  });

  // 指针被系统取消后松手不写模型
  it('pointercancel 取消拖动', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const onMoveBlockTo = vi.fn();

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
      />,
    );

    const handle = screen.getByTestId('event-block-drag-0');

    fireEvent.pointerDown(handle, { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 56, clientX: 0, pointerId: 1 });
    fireEvent.pointerCancel(screen.getByTestId('event-block-tree'), { pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 56, clientX: 0, pointerId: 1 });

    expect(onMoveBlockTo).not.toHaveBeenCalled();
  });

  // 指针拖出容器上下边界后松手不写模型，也不删除（删除区只在树左边界之外）
  it('拖出容器松手不写模型', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const onMoveBlockTo = vi.fn();
    const onDeleteBlock = vi.fn();

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
        onDeleteBlock={onDeleteBlock}
      />,
    );

    const handle = screen.getByTestId('event-block-drag-0');

    fireEvent.pointerDown(handle, { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: -20, clientX: 0, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: -20, clientX: 0, pointerId: 1 });

    // 树内手势不经过调色板的一次性守卫：这里显式补一次 click（浏览器在 pointerup 之后可能补发），
    // 落在树容器上既不该插入也不该删除
    fireEvent.click(screen.getByTestId('event-block-tree'));

    expect(onMoveBlockTo).not.toHaveBeenCalled();
    expect(onDeleteBlock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('event-block-insert')).toBeNull();
  });

  // G-06.1-8 / G-06.1-16：拖到删除带内（树容器左边界减 24 的竖带）松手，整棵子树被删除且不写移动
  it('拖到删除带内松手删除整棵子树', () => {
    const rows = flattenEventTree([loopBlock([textBlock('A'), textBlock('B')]), textBlock('C')]);
    const onDeleteBlock = vi.fn();
    const onMoveBlockTo = vi.fn();
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0');

    stubRects([
      { path: '0', height: 24 },
      { path: '0.0', height: 24 },
      { path: '0.1', height: 24 },
      { path: '1', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
        onDeleteBlock={onDeleteBlock}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: 30, clientX: -40, pointerId: 1 });
    fireEvent.pointerUp(handle(), { clientY: 30, clientX: -40, pointerId: 1 });

    expect(onDeleteBlock).toHaveBeenCalledTimes(1);
    expect(onDeleteBlock).toHaveBeenCalledWith('0');
    expect(onMoveBlockTo).not.toHaveBeenCalled();
    expect(screen.queryByTestId('event-block-insert')).toBeNull();
  });

  // WR-01 回归锁：删除区里不算落点——没有 onDeleteBlock 时也不得退化成「搬运到最近槽位」
  it('删除区里不画插入线，没有删除回调时也不移动', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const onMoveBlockTo = vi.fn();
    const onDeleteOverlayChange = vi.fn();
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0');

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
        onDeleteOverlayChange={onDeleteOverlayChange}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: 30, clientX: -40, pointerId: 1 });

    // 删除区内：叠加层整场显示，但树里不出现任何落点提示
    expect(onDeleteOverlayChange).toHaveBeenLastCalledWith(true);
    expect(screen.queryByTestId('event-block-insert')).toBeNull();

    fireEvent.pointerUp(handle(), { clientY: 30, clientX: -40, pointerId: 1 });

    expect(onMoveBlockTo).not.toHaveBeenCalled();
    expect(screen.queryByTestId('event-block-insert')).toBeNull();
  });

  // 带内删除优先于纵向取消：先滑出上边界（第一分类所在位置），再横移到带内松手仍然删除
  it('带内即使纵向越界也删除', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const onDeleteBlock = vi.fn();
    const onMoveBlockTo = vi.fn();
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0');

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
        onDeleteBlock={onDeleteBlock}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: -20, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: -20, clientX: -40, pointerId: 1 });
    fireEvent.pointerUp(handle(), { clientY: -20, clientX: -40, pointerId: 1 });

    expect(onDeleteBlock).toHaveBeenCalledTimes(1);
    expect(onDeleteBlock).toHaveBeenCalledWith('0');
    expect(onMoveBlockTo).not.toHaveBeenCalled();
    expect(screen.queryByTestId('event-block-insert')).toBeNull();
  });

  // 删除带与树之间留出 24px：在留白里松手既不删除也不插入、也不移动
  it('留白里松手既不删除也不移动', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const onDeleteBlock = vi.fn();
    const onMoveBlockTo = vi.fn();
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0');

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
        onDeleteBlock={onDeleteBlock}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: 30, clientX: -10, pointerId: 1 });
    fireEvent.pointerUp(handle(), { clientY: 30, clientX: -10, pointerId: 1 });

    expect(onDeleteBlock).not.toHaveBeenCalled();
    expect(onMoveBlockTo).not.toHaveBeenCalled();
    expect(screen.queryByTestId('event-block-insert')).toBeNull();
  });

  // G-06.1-23：叠加层整场可见——拖拽一开始就报 true，指针在树内外移动都不再改，松手才收起
  it('拖拽一开始就上报叠加层、松手才收起', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const onDeleteOverlayChange = vi.fn();
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0');

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlockTo={vi.fn()}
        onDeleteBlock={vi.fn()}
        onDeleteOverlayChange={onDeleteOverlayChange}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });

    expect(onDeleteOverlayChange).toHaveBeenLastCalledWith(true);
    expect(onDeleteOverlayChange).toHaveBeenCalledTimes(1);

    fireEvent.pointerMove(handle(), { clientY: 30, clientX: 20, pointerId: 1 });

    expect(onDeleteOverlayChange).toHaveBeenLastCalledWith(true);
    expect(onDeleteOverlayChange).toHaveBeenCalledTimes(1);

    fireEvent.pointerUp(handle(), { clientY: 30, clientX: 20, pointerId: 1 });

    expect(onDeleteOverlayChange).toHaveBeenLastCalledWith(false);
  });

  // IN-02：叠加层显示期间树被卸载，也必须通知父组件收起，不能只复位内部 ref
  it('卸载时把删除叠加层复位为 false', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const onDeleteOverlayChange = vi.fn();
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0');

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    const { unmount } = render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlockTo={vi.fn()}
        onDeleteOverlayChange={onDeleteOverlayChange}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });

    expect(onDeleteOverlayChange).toHaveBeenLastCalledWith(true);

    unmount();

    expect(onDeleteOverlayChange).toHaveBeenLastCalledWith(false);
  });

  // G-06.1-23：给了 getter 就只认它——活动栏所在的一列（-230）不是删除区，调色板区内（-40）才删
  it('传了删除区 getter 就只认它的左右边界', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const onDeleteBlock = vi.fn();
    const onMoveBlockTo = vi.fn();
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0');

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
        onDeleteBlock={onDeleteBlock}
        getDeleteZoneBounds={(): { left: number; right: number } => ({ left: -220, right: 0 })}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: 30, clientX: -230, pointerId: 1 });
    fireEvent.pointerUp(handle(), { clientY: 30, clientX: -230, pointerId: 1 });

    expect(onDeleteBlock).not.toHaveBeenCalled();
    expect(onMoveBlockTo).not.toHaveBeenCalled();

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: 30, clientX: -40, pointerId: 1 });
    fireEvent.pointerUp(handle(), { clientY: 30, clientX: -40, pointerId: 1 });

    expect(onDeleteBlock).toHaveBeenCalledTimes(1);
    expect(onDeleteBlock).toHaveBeenCalledWith('0');
    expect(onMoveBlockTo).not.toHaveBeenCalled();
  });

  // G-06.1-23 选项 A：getter 返回 null 就是「本次没有删除区」，拖到左侧一律取消、也不画叠加层
  it('getter 返回 null 时左侧一律取消', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const onDeleteBlock = vi.fn();
    const onMoveBlockTo = vi.fn();
    const onDeleteOverlayChange = vi.fn();
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0');

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
        onDeleteBlock={onDeleteBlock}
        onDeleteOverlayChange={onDeleteOverlayChange}
        getDeleteZoneBounds={(): null => null}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });

    expect(onDeleteOverlayChange).not.toHaveBeenCalled();

    fireEvent.pointerMove(handle(), { clientY: 30, clientX: -40, pointerId: 1 });
    fireEvent.pointerUp(handle(), { clientY: 30, clientX: -40, pointerId: 1 });

    expect(onDeleteOverlayChange).not.toHaveBeenCalled();
    expect(onDeleteBlock).not.toHaveBeenCalled();
    expect(onMoveBlockTo).not.toHaveBeenCalled();
    expect(screen.queryByTestId('event-block-insert')).toBeNull();
  });

  // G-06.1-23：不传 getter 时沿用旧的树边界几何——单独内嵌 BlockTree 与第三方嵌入行为不变
  it('不传 getter 时沿用旧的树边界几何', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const onDeleteBlock = vi.fn();
    const onMoveBlockTo = vi.fn();
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0');

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
        onDeleteBlock={onDeleteBlock}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: 30, clientX: -40, pointerId: 1 });
    fireEvent.pointerUp(handle(), { clientY: 30, clientX: -40, pointerId: 1 });

    expect(onDeleteBlock).toHaveBeenCalledTimes(1);
    expect(onDeleteBlock).toHaveBeenCalledWith('0');

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: 30, clientX: -10, pointerId: 1 });
    fireEvent.pointerUp(handle(), { clientY: 30, clientX: -10, pointerId: 1 });

    expect(onDeleteBlock).toHaveBeenCalledTimes(1);
    expect(onMoveBlockTo).not.toHaveBeenCalled();
    expect(screen.queryByTestId('event-block-insert')).toBeNull();
  });

  // 带外取消：先滑出上边界、再移到删除带右侧留白，松手仍是取消（带内才删除）
  it('带外把指针移出上下边界后左移仍是取消', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const onDeleteBlock = vi.fn();
    const onMoveBlockTo = vi.fn();
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0');

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
        onDeleteBlock={onDeleteBlock}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: -20, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: -20, clientX: -1, pointerId: 1 });
    fireEvent.pointerUp(handle(), { clientY: -20, clientX: -1, pointerId: 1 });

    expect(onDeleteBlock).not.toHaveBeenCalled();
    expect(onMoveBlockTo).not.toHaveBeenCalled();
    expect(screen.queryByTestId('event-block-insert')).toBeNull();
  });

  // 拖动中按 Escape 取消，松手不写模型
  it('Escape 取消拖动', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const onMoveBlockTo = vi.fn();

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
      />,
    );

    const handle = screen.getByTestId('event-block-drag-0');

    fireEvent.pointerDown(handle, { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 56, clientX: 0, pointerId: 1 });
    fireEvent.keyDown(screen.getByTestId('event-block-tree'), { key: 'Escape' });
    fireEvent.pointerUp(handle, { clientY: 56, clientX: 0, pointerId: 1 });

    expect(onMoveBlockTo).not.toHaveBeenCalled();
  });

  // 滚动后指针位置与槽位矩形仍用同一个原点：内容坐标 [120, 144] 的槽位在 scrollTop=100 时命中
  it('滚动后仍命中同一槽位', () => {
    const rows = flattenEventTree([textBlock('A'), textBlock('B'), textBlock('C'), textBlock('D'), textBlock('E')]);
    const onMoveBlockTo = vi.fn();

    stubRects(
      [
        { path: '0', height: 24 },
        { path: '1', height: 24 },
        { path: '2', height: 24 },
        { path: '3', height: 24 },
        { path: '4', height: 24 },
      ],
      [{ testId: 'event-block-slot-root', top: 120, bottom: 144 }],
    );
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
      />,
    );

    const tree = screen.getByTestId('event-block-tree');

    Object.defineProperty(tree, 'scrollTop', { configurable: true, writable: true, value: 100 });

    const handle = screen.getByTestId('event-block-drag-0');

    fireEvent.pointerDown(handle, { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 22, clientX: 0, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 22, clientX: 0, pointerId: 1 });

    expect(onMoveBlockTo).toHaveBeenCalledTimes(1);
    expect(onMoveBlockTo).toHaveBeenCalledWith('0', { parentPath: null, bodyId: null, index: 5, depth: 0 });
  });

  // 自动滚动后按新的 scrollTop 重算落点：指针不动时内容滑过，插入线也跟着换槽位
  it('树内自动滚动后重算落点', () => {
    const frames: FrameRequestCallback[] = [];
    const onMoveBlockTo = vi.fn();

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback: FrameRequestCallback): number => {
      frames.push(callback);

      return frames.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((): void => {});

    const blocks: readonly IEventBlockNode[] = [
      { type: 'control.if', params: ['', [], []] },
      textBlock('A'),
      textBlock('B'),
    ];

    stubRects(
      [
        { path: '0', height: 24 },
        { path: '1', height: 24 },
        { path: '2', height: 24 },
      ],
      [
        { testId: 'event-block-add-child-0-1', top: 60, bottom: 64 },
        { testId: 'event-block-add-child-0-2', top: 70, bottom: 74 },
        { testId: 'event-block-slot-root', top: 90, bottom: 94 },
      ],
    );
    render(
      <BlockTree
        rows={flattenEventTree(blocks)}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
      />,
    );

    const tree = screen.getByTestId('event-block-tree');
    let scrollTop = 0;

    Object.defineProperty(tree, 'scrollTop', {
      configurable: true,
      get: (): number => scrollTop,
      set: (value: number): void => {
        scrollTop = value;
      },
    });

    const handle = screen.getByTestId('event-block-drag-1');

    fireEvent.pointerDown(handle, { clientY: 40, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 79, clientX: 0, pointerId: 1 });

    act((): void => {
      frames.shift()?.(0);
    });

    expect(scrollTop).toBe(EVENT_AUTO_SCROLL_STEP);

    fireEvent.pointerUp(handle, { clientY: 79, clientX: 0, pointerId: 1 });

    expect(onMoveBlockTo).toHaveBeenCalledTimes(1);
    expect(onMoveBlockTo).toHaveBeenCalledWith('1', { parentPath: null, bodyId: null, index: 3, depth: 0 });
  });

  // 自动滚动在拖动时请求动画帧，卸载后取消
  it('自动滚动在卸载后取消动画帧', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((): number => 1);
    const caf = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((): void => {});

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);

    const { unmount } = render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={vi.fn()}
        onMoveBlockTo={vi.fn()}
      />,
    );
    const handle = screen.getByTestId('event-block-drag-0');

    fireEvent.pointerDown(handle, { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 85, clientX: 0, pointerId: 1 });

    expect(raf).toHaveBeenCalled();

    unmount();

    expect(caf).toHaveBeenCalled();
  });
});

describe('拖动轻量更新', () => {
  // 拖动过程中不重测全部槽位矩形：拖动开始量一次后，每次指针移动只量容器一次
  it('拖动过程中不逐帧重测全部槽位矩形', () => {
    const rows = flattenEventTree([loopBlock([textBlock('A'), textBlock('B'), textBlock('C')])]);
    const rectSpy = stubRects([
      { path: '0', height: 24 },
      { path: '0.0', height: 24 },
      { path: '0.1', height: 24 },
      { path: '0.2', height: 24 },
    ]);
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0.0');

    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={vi.fn()}
        onMoveBlockTo={vi.fn()}
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 40, clientX: 0, pointerId: 1 });

    const afterDown = rectSpy.mock.calls.length;

    fireEvent.pointerMove(handle(), { clientY: 70, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: 84, clientX: 0, pointerId: 1 });

    const afterMoves = rectSpy.mock.calls.length;

    // 两次移动只应各量容器一次；逐帧全量重测会按行 / 槽位数量级增长到 8 次以上
    expect(afterMoves - afterDown).toBeLessThanOrEqual(4);
  });

  // 拖动中邻居行保持同一 DOM 节点，不重建整棵树
  it('拖动中邻居行不重建', () => {
    const rows = flattenEventTree([loopBlock([textBlock('A'), textBlock('B'), textBlock('C')])]);
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0.0');

    stubRects([
      { path: '0', height: 24 },
      { path: '0.0', height: 24 },
      { path: '0.1', height: 24 },
      { path: '0.2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={vi.fn()}
        onMoveBlockTo={vi.fn()}
      />,
    );

    const sibling = screen.getByTestId('event-block-row-0.1');
    const root = screen.getByTestId('event-block-row-0');

    fireEvent.pointerDown(handle(), { clientY: 40, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientY: 84, clientX: 0, pointerId: 1 });

    expect(screen.getByTestId('event-block-row-0.1')).toBe(sibling);
    expect(screen.getByTestId('event-block-row-0')).toBe(root);
    expect(screen.getByTestId('event-block-insert')).not.toBeNull();
  });
});

/** 键盘重排用的树：一个带子块的条件块 + 两个顺序文本块 */
function keyboardBlocks(): readonly IEventBlockNode[] {
  return [{ type: 'control.if', params: ['', [textBlock('x')], []] }, textBlock('B'), textBlock('C')];
}

/**
 * 渲染键盘重排用的积木树并打桩矩形
 * @param onMoveBlock 移动回调
 */
function renderKeyboardTree(onMoveBlock: (fromPath: string, index: number, depth: number) => void): void {
  stubRects([
    { path: '0', height: 24 },
    { path: '0.0', height: 24 },
    { path: '1', height: 24 },
    { path: '2', height: 24 },
  ]);
  render(
    <BlockTree
      rows={flattenEventTree(keyboardBlocks())}
      schemas={EVENT_TEST_SCHEMAS}
      onParamChange={vi.fn()}
      onMoveBlock={onMoveBlock}
    />,
  );
}

describe('键盘重排', () => {
  // ↓ 与下一个同级兄弟交换，播报新位置与层级
  it('ArrowDown 与下一个同级兄弟交换', () => {
    const onMoveBlock = vi.fn();

    renderKeyboardTree(onMoveBlock);

    fireEvent.keyDown(screen.getByTestId('event-block-drag-1'), { key: 'ArrowDown' });

    expect(onMoveBlock).toHaveBeenCalledWith('1', 4, 0);
    expect(screen.getByTestId('event-block-announce').textContent).toBe('已移动到第 4 项，第 1 级');
  });

  // ↑ 与上一个同级兄弟交换
  it('ArrowUp 与上一个同级兄弟交换', () => {
    const onMoveBlock = vi.fn();

    renderKeyboardTree(onMoveBlock);

    fireEvent.keyDown(screen.getByTestId('event-block-drag-1'), { key: 'ArrowUp' });

    expect(onMoveBlock).toHaveBeenCalledWith('1', 0, 0);
    expect(screen.getByTestId('event-block-announce').textContent).toBe('已移动到第 1 项，第 1 级');
  });

  // Home 移到同级第一个
  it('Home 移到同级第一个', () => {
    const onMoveBlock = vi.fn();

    renderKeyboardTree(onMoveBlock);

    fireEvent.keyDown(screen.getByTestId('event-block-drag-2'), { key: 'Home' });

    expect(onMoveBlock).toHaveBeenCalledWith('2', 0, 0);
  });

  // End 移到同级最后一个
  it('End 移到同级最后一个', () => {
    const onMoveBlock = vi.fn();

    renderKeyboardTree(onMoveBlock);

    fireEvent.keyDown(screen.getByTestId('event-block-drag-1'), { key: 'End' });

    expect(onMoveBlock).toHaveBeenCalledWith('1', 4, 0);
  });

  // Alt+→ 缩进为上一个兄弟的最后一个子块
  it('Alt+ArrowRight 缩进一级', () => {
    const onMoveBlock = vi.fn();

    renderKeyboardTree(onMoveBlock);

    fireEvent.keyDown(screen.getByTestId('event-block-drag-1'), { key: 'ArrowRight', altKey: true });

    expect(onMoveBlock).toHaveBeenCalledWith('1', 2, 1);
    expect(screen.getByTestId('event-block-announce').textContent).toBe('已移动到第 3 项，第 2 级');
  });

  // Alt+← 提升一级成为父块的下一个兄弟
  it('Alt+ArrowLeft 提升一级', () => {
    const onMoveBlock = vi.fn();

    renderKeyboardTree(onMoveBlock);

    fireEvent.keyDown(screen.getByTestId('event-block-drag-0.0'), { key: 'ArrowLeft', altKey: true });

    expect(onMoveBlock).toHaveBeenCalledWith('0.0', 2, 0);
    expect(screen.getByTestId('event-block-announce').textContent).toBe('已移动到第 2 项，第 1 级');
  });

  // 越界与原地不动都不写模型
  it('越界与原地不动不写模型', () => {
    const onMoveBlock = vi.fn();

    renderKeyboardTree(onMoveBlock);

    fireEvent.keyDown(screen.getByTestId('event-block-drag-0'), { key: 'ArrowUp' });
    fireEvent.keyDown(screen.getByTestId('event-block-drag-2'), { key: 'ArrowDown' });
    fireEvent.keyDown(screen.getByTestId('event-block-drag-0'), { key: 'ArrowLeft', altKey: true });

    expect(onMoveBlock).not.toHaveBeenCalled();
  });
});

/**
 * 造一个最小面板上下文：事件面板不读路径资源，所有方法都返回空结果
 * @returns 可交给面板工厂的上下文
 */
function createFakeContext(): IEditorPanelContext {
  return {
    requestResource: async () => null,
    createResource: async () => null,
    deleteResource: async (): Promise<void> => {},
    moveResource: async (): Promise<void> => {},
    listDirectory: async () => [],
    flushResource: async (): Promise<void> => {},
    discardPendingResource: (): void => {},
    watchPendingChange: () => (): void => {},
    focusResourceTab: (): boolean => false,
    reportResourcePaths: (): void => {},
    addUndoContext: (): void => {},
  };
}

describe('真实面板拖动', () => {
  // 经 panel.render() 的缓存视图完成一次拖动，再保存，端口里的块顺序按拖动结果写回
  it('拖动后保存写回端口顺序', async () => {
    const registry = new BlockRegistry();

    registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

    const initial = { version: EVENT_NEUTRAL_VERSION, trigger: 'on-enter', blocks: threeTextBlocks() };
    const port = createFakeEventSetPort([{ id: 'custom-1', trigger: 'on-enter', data: initial }]);
    const type = createEventPanelType({ registry, eventSet: port, translator: createFakeTranslator() });
    const created = type.create({
      context: createFakeContext(),
      instanceId: 'panel-1',
      openParam: { target: { eventId: 'custom-1' } },
    });

    if (!(created instanceof EventPanel)) throw new Error('事件面板工厂未返回 EventPanel');

    const panel = created;

    await panel.initialize();
    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(createElement(panel.render()));

    const handle = screen.getByTestId('event-block-drag-0');

    fireEvent.pointerDown(handle, { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 56, clientX: 0, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 56, clientX: 0, pointerId: 1 });

    await act(async (): Promise<void> => {
      await panel.save();
    });

    const record = await port.read('custom-1');
    const parsed = JSON.parse(String(record?.data)) as { blocks: readonly IEventBlockNode[] };

    expect(parsed.blocks.map((block) => block.params[0])).toEqual(['B', 'A', 'C']);
  });

  // 向下拖进后一个块的 body：行数守恒，被拖块整棵进入 body 而不是消失（CR-01 回归）
  it('拖动进后一个块的 body 后总行数不变', async () => {
    const registry = new BlockRegistry();

    registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

    const initial = { version: EVENT_NEUTRAL_VERSION, trigger: 'on-enter', blocks: [textBlock('A'), loopBlock([])] };
    const port = createFakeEventSetPort([{ id: 'custom-2', trigger: 'on-enter', data: initial }]);
    const type = createEventPanelType({ registry, eventSet: port, translator: createFakeTranslator() });
    const created = type.create({
      context: createFakeContext(),
      instanceId: 'panel-2',
      openParam: { target: { eventId: 'custom-2' } },
    });

    if (!(created instanceof EventPanel)) throw new Error('事件面板工厂未返回 EventPanel');

    const panel = created;

    await panel.initialize();
    stubRects(
      [
        { path: '0', height: 24 },
        { path: '1', height: 24 },
      ],
      [{ testId: 'event-block-add-child-1-body', top: 56, bottom: 80 }],
    );
    render(createElement(panel.render()));

    const handle = screen.getByTestId('event-block-drag-0');
    const before = countRows();

    expect(before).toBe(2);

    fireEvent.pointerDown(handle, { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 48, clientX: 24, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 48, clientX: 24, pointerId: 1 });

    expect(countRows()).toBe(before);
    expect(screen.queryByTestId('event-block-row-0.0')).not.toBeNull();
  });

  // 拖进条件块第二个空 body（else）：整条回调链路下 else 也必须是可达落点
  it('拖进第二个空 body 时块落在 else 下', async () => {
    const registry = new BlockRegistry();

    registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

    const initial = {
      version: EVENT_NEUTRAL_VERSION,
      trigger: 'on-enter',
      blocks: [{ type: 'control.if', params: ['', [], []] }, textBlock('A')],
    };
    const port = createFakeEventSetPort([{ id: 'custom-3', trigger: 'on-enter', data: initial }]);
    const type = createEventPanelType({ registry, eventSet: port, translator: createFakeTranslator() });
    const created = type.create({
      context: createFakeContext(),
      instanceId: 'panel-3',
      openParam: { target: { eventId: 'custom-3' } },
    });

    if (!(created instanceof EventPanel)) throw new Error('事件面板工厂未返回 EventPanel');

    const panel = created;

    await panel.initialize();
    stubRects(
      [
        { path: '0', height: 24 },
        { path: '1', height: 24 },
      ],
      [
        { testId: 'event-block-add-child-0-1', top: 56, bottom: 80 },
        { testId: 'event-block-add-child-0-2', top: 80, bottom: 104 },
        { testId: 'event-block-slot-root', top: 104, bottom: 128 },
      ],
    );
    render(createElement(panel.render()));

    const handle = screen.getByTestId('event-block-drag-1');

    fireEvent.pointerDown(handle, { clientY: 40, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 90, clientX: 0, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 90, clientX: 0, pointerId: 1 });

    await act(async (): Promise<void> => {
      await panel.save();
    });

    const record = await port.read('custom-3');
    const parsed = JSON.parse(String(record?.data)) as { blocks: readonly IEventBlockNode[] };

    expect(parsed.blocks).toHaveLength(1);
    expect((parsed.blocks[0].params[2] as readonly IEventBlockNode[]).map((block) => block.params[0])).toEqual(['A']);
    expect(parsed.blocks[0].params[1] as readonly IEventBlockNode[]).toHaveLength(0);
  });

  // 调色板拖拽只在按下时量一次矩形：拖动过程中只换算指针坐标，不重新 querySelectorAll 全量测量
  it('调色板拖拽拖动中不重测矩形', async () => {
    const registry = new BlockRegistry();

    registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

    const initial = { version: EVENT_NEUTRAL_VERSION, trigger: 'on-enter', blocks: threeTextBlocks() };
    const port = createFakeEventSetPort([{ id: 'custom-4', trigger: 'on-enter', data: initial }]);
    const type = createEventPanelType({ registry, eventSet: port, translator: createFakeTranslator() });
    const created = type.create({
      context: createFakeContext(),
      instanceId: 'panel-4',
      openParam: { target: { eventId: 'custom-4' } },
    });

    if (!(created instanceof EventPanel)) throw new Error('事件面板工厂未返回 EventPanel');

    const panel = created;

    await panel.initialize();

    const rectSpy = stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);

    render(createElement(panel.render()));

    // 切到积木调色板视图，让拖拽源出现
    fireEvent.click(screen.getByTestId('event-activity-toggle-palette'));

    fireEvent.pointerDown(screen.getByTestId('event-palette-item-data.text'), {
      clientY: 40,
      clientX: 10,
      pointerId: 1,
    });

    const afterDown = rectSpy.mock.calls.length;

    fireEvent.pointerMove(screen.getByTestId('event-main'), { clientY: 80, clientX: 300, pointerId: 1 });

    const afterMove = rectSpy.mock.calls.length;

    // 一次移动只做容器坐标换算；若逐帧全量测量，调用数会按槽位与行数量增长
    expect(afterMove - afterDown).toBeLessThanOrEqual(4);
  });
});

describe('多选禁用拖拽落点', () => {
  // 多选时拖动手柄不进入拖动态，也不出现插入线
  it('insertDisabled 时手柄拖动不画插入线', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const onMoveBlockTo = vi.fn();
    const handle = (): HTMLElement => screen.getByTestId('event-block-drag-0');

    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '2', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onMoveBlock={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
        insertDisabled
      />,
    );

    fireEvent.pointerDown(handle(), { clientY: 18, clientX: 0, pointerId: 1 });

    expect(screen.getByTestId('event-block-row-0').classList.contains('eevent-block-dragging')).toBe(false);

    fireEvent.pointerMove(handle(), { clientY: 56, clientX: 0, pointerId: 1 });

    expect(screen.queryByTestId('event-block-insert')).toBeNull();

    fireEvent.pointerUp(handle(), { clientY: 56, clientX: 0, pointerId: 1 });

    expect(onMoveBlockTo).not.toHaveBeenCalled();
  });
});

describe('整组拖动', () => {
  // 同父级多选：拖任一已选中块的拖柄，整组一起移动，只上报一次 onMoveBlockTo
  it('同父级多选拖动整组只上报一次', () => {
    const rows = flattenEventTree([textBlock('A'), textBlock('B'), textBlock('C'), textBlock('D')]);
    const onMoveBlockTo = vi.fn();

    stubRects(
      [
        { path: '0', height: 24 },
        { path: '1', height: 24 },
        { path: '2', height: 24 },
        { path: '3', height: 24 },
      ],
      [{ testId: 'event-block-slot-root', top: 104, bottom: 128 }],
    );
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        selectedPaths={new Set(['0', '1'])}
        onParamChange={vi.fn()}
        onMoveBlock={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
      />,
    );

    const handle = screen.getByTestId('event-block-drag-0');

    fireEvent.pointerDown(handle, { clientY: 18, clientX: 0, pointerId: 1 });

    // 整组每个成员都进入 40% 透明的拖动态
    expect(screen.getByTestId('event-block-row-0').classList.contains('eevent-block-dragging')).toBe(true);
    expect(screen.getByTestId('event-block-row-1').classList.contains('eevent-block-dragging')).toBe(true);

    fireEvent.pointerMove(handle, { clientY: 110, clientX: 0, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 110, clientX: 0, pointerId: 1 });

    expect(onMoveBlockTo).toHaveBeenCalledTimes(1);
    expect(onMoveBlockTo).toHaveBeenCalledWith('0', { parentPath: null, bodyId: null, index: 4, depth: 0 });
  });

  // 跨父级多选：拖动不响应，不进入拖动态、不画插入线、松手不写模型
  it('跨父级多选拖动不响应', () => {
    const rows = flattenEventTree([loopBlock([textBlock('A'), textBlock('B')]), textBlock('C')]);
    const onMoveBlockTo = vi.fn();

    stubRects([
      { path: '0', height: 24 },
      { path: '0.0', height: 24 },
      { path: '0.1', height: 24 },
      { path: '1', height: 24 },
    ]);
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        selectedPaths={new Set(['0.0', '1'])}
        onParamChange={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
      />,
    );

    const handle = screen.getByTestId('event-block-drag-0.0');

    fireEvent.pointerDown(handle, { clientY: 40, clientX: 0, pointerId: 1 });

    expect(screen.getByTestId('event-block-row-0.0').classList.contains('eevent-block-dragging')).toBe(false);

    fireEvent.pointerMove(handle, { clientY: 90, clientX: 0, pointerId: 1 });

    expect(screen.queryByTestId('event-block-insert')).toBeNull();

    fireEvent.pointerUp(handle, { clientY: 90, clientX: 0, pointerId: 1 });

    expect(onMoveBlockTo).not.toHaveBeenCalled();
  });

  // 整组落点不得落进组内任一成员的子树：插入线不出现，松手不写模型
  it('整组落进组内子树时落点非法', () => {
    const rows = flattenEventTree([loopBlock([textBlock('A'), textBlock('B')]), textBlock('C')]);
    const onMoveBlockTo = vi.fn();

    stubRects(
      [
        { path: '0', height: 24 },
        { path: '0.0', height: 24 },
        { path: '0.1', height: 24 },
        { path: '1', height: 24 },
      ],
      [{ testId: 'event-block-add-child-0-1', top: 56, bottom: 80 }],
    );
    render(
      <BlockTree
        rows={rows}
        schemas={EVENT_TEST_SCHEMAS}
        selectedPaths={new Set(['0', '1'])}
        onParamChange={vi.fn()}
        onMoveBlockTo={onMoveBlockTo}
      />,
    );

    const handle = screen.getByTestId('event-block-drag-0');

    fireEvent.pointerDown(handle, { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 68, clientX: 24, pointerId: 1 });

    expect(screen.queryByTestId('event-block-insert')).toBeNull();

    fireEvent.pointerUp(handle, { clientY: 68, clientX: 24, pointerId: 1 });

    expect(onMoveBlockTo).not.toHaveBeenCalled();
  });
});
