import { ICodeFragmentWrapper } from '../../react/types';

// 片段包裹与诊断裁剪的纯函数：不接触 Monaco、DOM 或文件系统。

export interface ICodeFragmentDiagnostic {
  /** 诊断在检查文本中的起始偏移（UTF-16 码元） */
  readonly start: number;

  /** 诊断长度（UTF-16 码元） */
  readonly length: number;

  /** 诊断文案 */
  readonly message: string;
}

export interface ICodeFragmentMarkerSpan {
  /** 片段内的起始偏移（UTF-16 码元） */
  readonly start: number;

  /** 片段内的结束偏移（UTF-16 码元） */
  readonly end: number;

  /** 诊断文案 */
  readonly message: string;
}

/**
 * 拼接用于语法检查的文本
 * @param fragment 用户可见的片段文本
 * @param wrapper 片段两侧的包裹文本；缺省时原样返回片段
 * @returns 前缀 + 片段 + 后缀
 */
export function composeFragmentText(fragment: string, wrapper?: ICodeFragmentWrapper): string {
  if (wrapper === undefined) return fragment;

  return `${wrapper.prefix}${fragment}${wrapper.suffix}`;
}

/**
 * 把检查文本上的诊断裁剪并换算到片段坐标
 * @param diagnostics 检查文本上的诊断列表
 * @param prefixLength 前缀长度（UTF-16 码元）
 * @param fragmentLength 片段长度（UTF-16 码元）
 * @returns 与片段相交的诊断，起止都夹到 `[0, fragmentLength]`；片段外的诊断被丢弃
 */
export function clipDiagnosticsToFragment(
  diagnostics: readonly ICodeFragmentDiagnostic[],
  prefixLength: number,
  fragmentLength: number,
): ICodeFragmentMarkerSpan[] {
  const spans: ICodeFragmentMarkerSpan[] = [];

  for (const diagnostic of diagnostics) {
    const start = diagnostic.start - prefixLength;
    const end = diagnostic.start + diagnostic.length - prefixLength;

    if (end <= 0 || start >= fragmentLength) continue;

    spans.push({
      start: Math.max(0, start),
      end: Math.min(fragmentLength, end),
      message: diagnostic.message,
    });
  }

  return spans;
}
