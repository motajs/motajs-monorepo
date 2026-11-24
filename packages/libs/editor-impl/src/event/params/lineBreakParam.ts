import { BlockParamKind, ILineBreakParam } from '../types';

export class LineBreakParam implements ILineBreakParam {
  /** 参数类型标签：强制后续参数换行 */
  readonly kind: BlockParamKind.LineBreak = BlockParamKind.LineBreak;

  /** 换行不占事件数据下标 */
  readonly mutable = false as const;
}
