import { describe, expect, it } from 'vitest';
import { canDropEventBlock, flattenEventTree } from '../model';
import { computeEventDropTarget, resolveEventDropDepth } from '../model/drag';
import { IEventBlockNode } from '../types';

// 拖拽几何纯函数测试：行中点、16px 深度吸附、自身子树 / 隔层悬挂 / 越界非法，以及变行高。
// 只调纯函数，不挂组件、不碰指针事件与 DOM。

/**
 * 造一个叶子文本块
 * @param text 文本参数
 * @returns 文本块节点
 */
function textBlock(text: string): IEventBlockNode {
  return { type: 'data.text', params: { text }, bodies: {}, values: {} };
}

/**
 * 造一棵三行顺序文本树
 * @returns 根块数组
 */
function threeTextBlocks(): readonly IEventBlockNode[] {
  return [textBlock('A'), textBlock('B'), textBlock('C')];
}

describe('拖拽几何纯函数', () => {
  // 指针落在行上半 → 插入到该行之前；落在下半 → 插入到该行之后
  it('按行中点决定插入下标', () => {
    const rows = flattenEventTree(threeTextBlocks());

    expect(computeEventDropTarget(rows, [24, 24, 24], 10, 0, 0, '0').index).toBe(0);
    expect(computeEventDropTarget(rows, [24, 24, 24], 14, 0, 0, '0').index).toBe(1);
    expect(computeEventDropTarget(rows, [24, 24, 24], 40, 0, 0, '0').index).toBe(2);
    expect(computeEventDropTarget(rows, [24, 24, 24], 100, 0, 0, '0').index).toBe(3);
  });

  // 水平按 16px 吸附，去掉行首 8px 内边距后换算深度
  it('按 16px 吸附换算目标深度', () => {
    expect(resolveEventDropDepth(0, 0)).toBe(0);
    expect(resolveEventDropDepth(8, 0)).toBe(0);
    expect(resolveEventDropDepth(24, 0)).toBe(1);
    expect(resolveEventDropDepth(40, 0)).toBe(2);
    expect(resolveEventDropDepth(100, 0)).toBe(6);
  });

  // 把父块拖进自己的子树 → 非法
  it('拖进自身子树时落点非法', () => {
    const rows = flattenEventTree([
      { type: 'control.if', params: {}, bodies: { then: [textBlock('x')] }, values: {} },
      textBlock('y'),
    ]);
    const target = computeEventDropTarget(rows, [24, 24, 24], 24, 24, 0, '0');

    expect(target.index).toBe(1);
    expect(target.depth).toBe(1);
    expect(target.valid).toBe(false);
  });

  // 目标深度超过前一个兄弟深度 + 1 → 隔层悬挂 → 非法
  it('隔层悬挂时落点非法', () => {
    const rows = flattenEventTree(threeTextBlocks());
    const target = computeEventDropTarget(rows, [24, 24, 24], 48, 40, 0, '0');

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
