import { ICodeAnchorSelection } from './types';

// 打开参数收窄文件：只判断外壳投递的不透明记录像不像一次「跳到文件里的一段」，不读文件、不碰 DOM。

export interface ICodeRangeOpenTarget {
  /** 目标文件路径 */
  readonly path: string;
  /** 锚点选区 */
  readonly selection: ICodeAnchorSelection;
}

/**
 * 从外壳投递的不透明打开参数里读出「目标路径 + 锚点选区」
 *
 * 逐字段做 `typeof` 校验：`target` 必须是对象且 `path` 是字符串，`selection` 必须是对象且两个锚点都是
 * 字符串。任何一段形状不符就返回 undefined——外壳传来的东西一律按不可信字面量处理。
 * @param param 外壳投递的打开参数
 * @returns 收窄成功的目标与选区；形状不符或没有参数时为 undefined
 */
export function readCodeRangeOpenParam(
  param: Record<string, unknown> | undefined,
): ICodeRangeOpenTarget | undefined {
  if (param === undefined) return undefined;

  const target = param.target;

  if (typeof target !== 'object' || target === null) return undefined;
  if (!('path' in target) || typeof target.path !== 'string') return undefined;

  const selection = param.selection;

  if (typeof selection !== 'object' || selection === null) return undefined;
  if (!('startAnchor' in selection) || typeof selection.startAnchor !== 'string') return undefined;
  if (!('endAnchor' in selection) || typeof selection.endAnchor !== 'string') return undefined;

  return { path: target.path, selection: { startAnchor: selection.startAnchor, endAnchor: selection.endAnchor } };
}
