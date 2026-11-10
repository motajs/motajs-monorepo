import { describe, expect, it } from 'vitest';
import { clipDiagnosticsToFragment, composeFragmentText } from '../monaco/fragment';

describe('composeFragmentText', () => {
  // 有包裹时按前缀 + 片段 + 后缀拼接
  it('拼接前缀、片段与后缀', () => {
    expect(composeFragmentText('B', { prefix: 'A', suffix: 'C' })).toBe('ABC');
  });

  // 无包裹时原样返回片段
  it('无包裹时原样返回片段', () => {
    expect(composeFragmentText('B')).toBe('B');
  });
});

describe('clipDiagnosticsToFragment', () => {
  // 整段落在前缀里的诊断被丢弃
  it('丢弃落在前缀里的诊断', () => {
    expect(clipDiagnosticsToFragment([{ start: 0, length: 1, message: '左' }], 2, 3)).toEqual([]);
  });

  // 片段内部的诊断换算成相对片段的起止
  it('换算片段内部的诊断', () => {
    expect(clipDiagnosticsToFragment([{ start: 2, length: 1, message: '内' }], 2, 3)).toEqual([
      { start: 0, end: 1, message: '内' },
    ]);
  });

  // 越过片段末尾的诊断被夹到片段长度
  it('夹取越过片段末尾的诊断', () => {
    expect(clipDiagnosticsToFragment([{ start: 4, length: 1, message: '右' }], 2, 3)).toEqual([
      { start: 2, end: 3, message: '右' },
    ]);
  });

  // 整段落在后缀里的诊断被丢弃
  it('丢弃落在后缀里的诊断', () => {
    expect(clipDiagnosticsToFragment([{ start: 6, length: 1, message: '外' }], 2, 3)).toEqual([]);
  });

  // 跨片段边界的诊断被夹到 [0, fragmentLength]
  it('裁剪跨边界的诊断', () => {
    expect(clipDiagnosticsToFragment([{ start: 1, length: 5, message: '跨' }], 2, 3)).toEqual([
      { start: 0, end: 3, message: '跨' },
    ]);
  });

  // 偏移按 UTF-16 码元计算，emoji 占两个长度单位
  it('按 UTF-16 码元计算代理对长度', () => {
    const fragment = '😀a';

    expect(fragment.length).toBe(3);
    expect(clipDiagnosticsToFragment([{ start: 1, length: 2, message: 'emoji' }], 1, fragment.length)).toEqual([
      { start: 0, end: 2, message: 'emoji' },
    ]);
  });

  // 结果保持输入顺序，且越界项被跳过
  it('保持顺序并跳过越界项', () => {
    expect(
      clipDiagnosticsToFragment(
        [
          { start: 4, length: 1, message: '右' },
          { start: 0, length: 1, message: '左' },
          { start: 2, length: 1, message: '内' },
        ],
        2,
        3,
      ),
    ).toEqual([
      { start: 2, end: 3, message: '右' },
      { start: 0, end: 1, message: '内' },
    ]);
  });
});
