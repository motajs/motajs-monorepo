// 锚点换算的纯函数文件：只做字符串查找与偏移计算，不接触 Monaco、DOM 或文件系统。

export interface ICodeAnchorRange {
  /** 选区起点偏移，基于模型文本的 UTF-16 码元 */
  readonly startOffset: number;
  /** 选区终点偏移，基于模型文本的 UTF-16 码元 */
  readonly endOffset: number;
}

/**
 * 把「整份文本 + 起点锚点 + 终点锚点」换算成选区两端的字符偏移
 *
 * 起点锚点取第一次出现，终点锚点取起点之后的第一次出现；只用 `indexOf` / `lastIndexOf` 做精确子串匹配，
 * 不使用正则、不要求锚点唯一。选区起点是起点锚点所在行的下一行行首，终点是终点锚点所在行的行首，
 * 因此选区天然不含两个锚点行。偏移与 `ITextModel.getPositionAt` 使用同一坐标系（`model.getValue()`
 * 的 UTF-16 码元），CRLF 因此不需要特殊处理。
 * @param text 整份文本，必须是模型文本
 * @param startAnchor 起点锚点字符串
 * @param endAnchor 终点锚点字符串
 * @returns 两个字符偏移；锚点为空、缺失、顺序反转或区间为空时为 undefined
 */
export function locateAnchorRange(
  text: string,
  startAnchor: string,
  endAnchor: string,
): ICodeAnchorRange | undefined {
  if (startAnchor.length === 0 || endAnchor.length === 0) return undefined;

  const startIndex = text.indexOf(startAnchor);

  if (startIndex === -1) return undefined;

  const endIndex = text.indexOf(endAnchor, startIndex + startAnchor.length);

  if (endIndex === -1) return undefined;

  const lineBreakAfterStart = text.indexOf('\n', startIndex + startAnchor.length);
  const startOffset = lineBreakAfterStart === -1 ? text.length : lineBreakAfterStart + 1;
  const endOffset = text.lastIndexOf('\n', endIndex - 1) + 1;

  if (startOffset >= endOffset) return undefined;

  return { startOffset, endOffset };
}
