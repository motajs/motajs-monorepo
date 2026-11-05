// 滚动盒取整：只给 DOM 的滚动视口与占位层用，画布本体与 `resolveMapLayout` 的数学保持精确小数。
// 小数像素在浏览器里可能被向上 / 向下取整成不同整数；把盒子取整到不小于内容的整数，避免亚像素溢出产生滚动条。
// 本文件不读 DOM、不读窗口，只做纯算术，可对 0.5–2 的 31 档逐档单测。

export interface ICanvasBox {
  /** 滚动视口宽（整数像素） */
  readonly viewportWidth: number;
  /** 滚动视口高（整数像素） */
  readonly viewportHeight: number;
  /** 占位层宽（整数像素） */
  readonly spacerWidth: number;
  /** 占位层高（整数像素） */
  readonly spacerHeight: number;
}

/**
 * 把画布与内容的小数宽高向上取整成滚动盒 / 占位层尺寸
 *
 * 只给 `.emap-canvas-viewport` 与 `.emap-canvas-spacer` 用：盒子取整后不会小于内容，
 * 文档不大于视口时不会多出滚动条；文档更大时内容仍更大，滚动照常可用。
 * **不要**用它改画布本体或 `resolveMapLayout` 的返回值，否则会改变可见列数与渲染尺寸。
 * @param canvasWidth 画布宽（可含小数）
 * @param canvasHeight 画布高（可含小数）
 * @param contentWidth 占位层内容宽（可含小数）
 * @param contentHeight 占位层内容高（可含小数）
 * @returns 四个向上取整的整数尺寸
 */
export function resolveCanvasBox(
  canvasWidth: number,
  canvasHeight: number,
  contentWidth: number,
  contentHeight: number,
): ICanvasBox {
  return {
    viewportWidth: Math.ceil(canvasWidth),
    viewportHeight: Math.ceil(canvasHeight),
    spacerWidth: Math.ceil(contentWidth),
    spacerHeight: Math.ceil(contentHeight),
  };
}
