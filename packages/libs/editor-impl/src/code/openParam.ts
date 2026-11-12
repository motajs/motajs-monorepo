import { ICodeAnchorSelection } from './types';

// 打开参数收窄文件，函数在 Plan 03 加入

export interface ICodeRangeOpenTarget {
  /** 目标文件路径 */
  readonly path: string;
  /** 锚点选区 */
  readonly selection: ICodeAnchorSelection;
}
