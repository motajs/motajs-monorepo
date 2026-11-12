// 锚点换算的纯函数文件，函数在 Plan 03 加入

export interface ICodeAnchorRange {
  /** 选区起点偏移，基于模型文本的 UTF-16 码元 */
  readonly startOffset: number;
  /** 选区终点偏移，基于模型文本的 UTF-16 码元 */
  readonly endOffset: number;
}
