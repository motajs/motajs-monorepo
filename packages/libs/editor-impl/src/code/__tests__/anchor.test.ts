import { describe, expect, it } from 'vitest';
import { ICodeAnchorRange, locateAnchorRange } from '../monaco/anchor';

// 锚点换算纯函数测试：只做精确子串查找与偏移计算，覆盖正常区间、缺失、反转、空区间、
// CRLF、重复锚点、尾部无换行、空锚点与空文件。期望值一律由同一份文本现算，不硬编码偏移。

/** 起点锚点行文本 */
const START_ANCHOR = '// --- item200 ---';

/** 终点锚点行文本 */
const END_ANCHOR = '// --- item200 end ---';

/**
 * 取一段文本里两个偏移之间的内容，用于断言选区范围
 * @param text 整份文本
 * @param range 锚点换算结果
 * @returns 选区覆盖的文本
 */
function sliceOf(text: string, range: ICodeAnchorRange | undefined): string | undefined {
  return range === undefined ? undefined : text.slice(range.startOffset, range.endOffset);
}

/**
 * 按起点锚点行之后一行、终点锚点行行首现算期望偏移
 * @param text 整份文本
 * @param startAnchor 起点锚点字符串
 * @param endAnchor 终点锚点字符串
 * @returns 期望的选区偏移
 */
function expectedRangeOf(text: string, startAnchor: string, endAnchor: string): ICodeAnchorRange {
  const startIndex = text.indexOf(startAnchor);
  const endIndex = text.indexOf(endAnchor, startIndex + startAnchor.length);
  const lineBreakAfterStart = text.indexOf('\n', startIndex + startAnchor.length);

  return {
    startOffset: lineBreakAfterStart === -1 ? text.length : lineBreakAfterStart + 1,
    endOffset: text.lastIndexOf('\n', endIndex - 1) + 1,
  };
}

describe('锚点换算（locateAnchorRange）', () => {
  // 正常两锚点：选区从起点锚点下一行行首到终点锚点行行首，天然不含两个锚点行
  it('正常两锚点时选区不含两个锚点行', () => {
    const text = [START_ANCHOR, 'export const item200 = 1;', 'export const item201 = 2;', END_ANCHOR, ''].join('\n');
    const range = locateAnchorRange(text, START_ANCHOR, END_ANCHOR);

    expect(range).toEqual(expectedRangeOf(text, START_ANCHOR, END_ANCHOR));
    expect(sliceOf(text, range)).toBe('export const item200 = 1;\nexport const item201 = 2;\n');
  });

  // 缺起点锚点：整份文本里找不到起点，返回 undefined
  it('缺起点锚点时返回 undefined', () => {
    const text = ['export const item200 = 1;', END_ANCHOR, ''].join('\n');

    expect(locateAnchorRange(text, START_ANCHOR, END_ANCHOR)).toBeUndefined();
  });

  // 缺终点锚点：起点之后找不到终点，返回 undefined
  it('缺终点锚点时返回 undefined', () => {
    const text = [START_ANCHOR, 'export const item200 = 1;', ''].join('\n');

    expect(locateAnchorRange(text, START_ANCHOR, END_ANCHOR)).toBeUndefined();
  });

  // 顺序反转：终点锚点出现在起点锚点之前，起点之后没有终点，返回 undefined
  it('两锚点顺序反转时返回 undefined', () => {
    const text = [END_ANCHOR, 'export const item200 = 1;', START_ANCHOR, ''].join('\n');

    expect(locateAnchorRange(text, START_ANCHOR, END_ANCHOR)).toBeUndefined();
  });

  // 同段空区间：两个锚点相邻行、中间没有任何内容，起点偏移不小于终点偏移，返回 undefined
  it('两锚点相邻且中间为空时返回 undefined', () => {
    const text = [START_ANCHOR, END_ANCHOR, ''].join('\n');

    expect(locateAnchorRange(text, START_ANCHOR, END_ANCHOR)).toBeUndefined();
  });

  // CRLF 文本：偏移按同一份文本的 UTF-16 码元计算，选区两端不会整体错位
  it('CRLF 文本的选区与同一份文本的偏移一致', () => {
    const text = [START_ANCHOR, 'export const item200 = 1;', 'export const item201 = 2;', END_ANCHOR, ''].join('\r\n');
    const range = locateAnchorRange(text, START_ANCHOR, END_ANCHOR);

    expect(range).toEqual(expectedRangeOf(text, START_ANCHOR, END_ANCHOR));
    expect(sliceOf(text, range)).toBe('export const item200 = 1;\r\nexport const item201 = 2;\r\n');
  });

  // 锚点重复：起点取第一次出现，终点取起点之后的第一次出现，静默取第一对
  it('锚点重复时取第一对', () => {
    const text = [
      START_ANCHOR,
      'first block',
      END_ANCHOR,
      START_ANCHOR,
      'second block',
      END_ANCHOR,
      '',
    ].join('\n');
    const range = locateAnchorRange(text, START_ANCHOR, END_ANCHOR);
    const firstEndLineStart = text.indexOf('\n', text.indexOf(START_ANCHOR) + START_ANCHOR.length) + 1;

    expect(range?.startOffset).toBe(firstEndLineStart);
    expect(sliceOf(text, range)).toBe('first block\n');
  });

  // 尾部无换行：终点锚点行是最后一行且没有结尾换行，选区仍止于该行行首
  it('终点锚点位于末行且无结尾换行时仍能选中中间内容', () => {
    const text = [START_ANCHOR, 'export const item200 = 1;', END_ANCHOR].join('\n');
    const range = locateAnchorRange(text, START_ANCHOR, END_ANCHOR);

    expect(range).toEqual(expectedRangeOf(text, START_ANCHOR, END_ANCHOR));
    expect(sliceOf(text, range)).toBe('export const item200 = 1;\n');
  });

  // 空锚点字符串：起点或终点为空串时立即返回 undefined，不做查找
  it('任一锚点为空串时返回 undefined', () => {
    const text = [START_ANCHOR, 'export const item200 = 1;', END_ANCHOR, ''].join('\n');

    expect(locateAnchorRange(text, '', END_ANCHOR)).toBeUndefined();
    expect(locateAnchorRange(text, START_ANCHOR, '')).toBeUndefined();
    expect(locateAnchorRange(text, '', '')).toBeUndefined();
  });

  // 空文件：没有任何内容可匹配，返回 undefined
  it('空文件时返回 undefined', () => {
    expect(locateAnchorRange('', START_ANCHOR, END_ANCHOR)).toBeUndefined();
  });
});
