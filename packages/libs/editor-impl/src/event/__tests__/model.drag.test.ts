import { describe, expect, it } from 'vitest';
import { EVENT_AUTO_SCROLL_EDGE, EVENT_AUTO_SCROLL_STEP, EVENT_TREE_CONTENT_INSET } from '../constants';
import { resolveAutoScrollDelta, resolveEventDropDepth, resolveEventSlotDropTarget } from '../model/drag';
import { IEventSlotRect } from '../types';

// 槽位几何与自动滚动感应的纯函数测试：落点全部由槽位矩形给出，不再按行高累加。

/** 构造一条槽位矩形的入参 */
interface ISlotRectSpec {
  /** 父行路径；根层为 null */
  readonly parentPath: string | null;
  /** 目标 body id；根层为 null */
  readonly bodyId: string | null;
  /** 该容器内的插入下标 */
  readonly index: number;
  /** 目标深度 */
  readonly depth: number;
  /** 矩形上沿（容器内容坐标） */
  readonly top: number;
  /** 矩形下沿（容器内容坐标） */
  readonly bottom: number;
}

/**
 * 造一条槽位矩形
 * @param spec 落点四件套与矩形上下沿
 * @returns 槽位矩形
 */
function slotRect(spec: ISlotRectSpec): IEventSlotRect {
  return {
    target: { parentPath: spec.parentPath, bodyId: spec.bodyId, index: spec.index, depth: spec.depth },
    top: spec.top,
    bottom: spec.bottom,
  };
}

/**
 * 造三条根层槽位：块之前的上边界（零高）与根部空行
 * @returns 已按 top 升序排列的槽位矩形
 */
function threeRootSlots(): readonly IEventSlotRect[] {
  return [
    slotRect({ parentPath: null, bodyId: null, index: 0, depth: 0, top: 0, bottom: 8 }),
    slotRect({ parentPath: null, bodyId: null, index: 1, depth: 0, top: 40, bottom: 48 }),
    slotRect({ parentPath: null, bodyId: null, index: 2, depth: 0, top: 80, bottom: 88 }),
  ];
}

describe('resolveEventSlotDropTarget', () => {
  // 没有任何槽位时没有落点
  it('空矩形列表返回 null', () => {
    expect(resolveEventSlotDropTarget([], 10)).toBeNull();
  });

  // 指针落在某条矩形内就取它自己的落点
  it('指针落在矩形内时返回该落点', () => {
    const rects = threeRootSlots();

    expect(resolveEventSlotDropTarget(rects, 44)).toEqual({
      parentPath: null,
      bodyId: null,
      index: 1,
      depth: 0,
    });
  });

  // 落在两条矩形之间且离上面更近 → 取上面那条
  it('落在间隙且离上面更近时取上面那条', () => {
    const rects = threeRootSlots();

    expect(resolveEventSlotDropTarget(rects, 20)).toEqual({ parentPath: null, bodyId: null, index: 0, depth: 0 });
  });

  // 落在两条矩形之间且离下面更近 → 取下面那条
  it('落在间隙且离下面更近时取下面那条', () => {
    const rects = threeRootSlots();

    expect(resolveEventSlotDropTarget(rects, 36)).toEqual({ parentPath: null, bodyId: null, index: 1, depth: 0 });
  });

  // 指针在全部矩形之上 → 取第一条
  it('指针在全部矩形之上时取第一条', () => {
    const rects = threeRootSlots();

    expect(resolveEventSlotDropTarget(rects, -10)).toEqual({ parentPath: null, bodyId: null, index: 0, depth: 0 });
  });

  // 指针在全部矩形之下 → 取最后一条（事件结尾槽）
  it('指针在全部矩形之下时取最后一条', () => {
    const rects = threeRootSlots();

    expect(resolveEventSlotDropTarget(rects, 200)).toEqual({ parentPath: null, bodyId: null, index: 2, depth: 0 });
  });

  // 非有限指针不抛异常，回退到第一条
  it('指针非有限时回退到第一条', () => {
    const rects = threeRootSlots();

    expect(resolveEventSlotDropTarget(rects, Number.NaN)).toEqual({
      parentPath: null,
      bodyId: null,
      index: 0,
      depth: 0,
    });
  });
});

describe('resolveEventDropDepth', () => {
  // 行号列加宽后，深度吸附以新的树内容左内边距为基准；旧的 8px 起点会让吸附整体偏一列
  it('以行号列后的内容内边距为基准吸附深度', () => {
    expect(EVENT_TREE_CONTENT_INSET).toBeGreaterThan(8);
    expect(resolveEventDropDepth(EVENT_TREE_CONTENT_INSET, 0)).toBe(0);
    expect(resolveEventDropDepth(EVENT_TREE_CONTENT_INSET + 24, 0)).toBe(1);
    expect(resolveEventDropDepth(EVENT_TREE_CONTENT_INSET + 48, 0)).toBe(2);
    expect(resolveEventDropDepth(EVENT_TREE_CONTENT_INSET + 96, 0)).toBe(4);
  });

  // 旧基准 32px 不再被当成第 1 层，锁住「不整体偏一列」
  it('旧基准位置保持第 0 层', () => {
    expect(resolveEventDropDepth(32, 0)).toBe(0);
  });
});

describe('resolveAutoScrollDelta', () => {
  // 指针停在上边缘感应区内 → 向上滚一帧
  it('贴近上边缘时为负的步长', () => {
    expect(resolveAutoScrollDelta(100, 300, 100 + EVENT_AUTO_SCROLL_EDGE - 1)).toBe(-EVENT_AUTO_SCROLL_STEP);
  });

  // 指针停在下边缘感应区内 → 向下滚一帧
  it('贴近下边缘时为正的步长', () => {
    expect(resolveAutoScrollDelta(100, 300, 300 - EVENT_AUTO_SCROLL_EDGE + 1)).toBe(EVENT_AUTO_SCROLL_STEP);
  });

  // 容器中间不滚动，非有限指针同样为 0
  it('容器中间与非法指针都不滚动', () => {
    expect(resolveAutoScrollDelta(100, 300, 200)).toBe(0);
    expect(resolveAutoScrollDelta(100, 300, Number.NaN)).toBe(0);
  });
});
