import { BlockParamKind, IDividerParam } from '../types';

export class DividerParam implements IDividerParam {
  /** 参数类型标签：竖向分隔线 */
  readonly kind: BlockParamKind.Divider = BlockParamKind.Divider;

  /** 竖向分隔线不占事件数据下标 */
  readonly mutable = false as const;

  /** 左外边距 */
  readonly marginLeft: number;

  /** 右外边距 */
  readonly marginRight: number;

  constructor(config: Omit<IDividerParam, 'kind' | 'mutable' | 'defaultValue'> = {}) {
    this.marginLeft = config.marginLeft ?? 0;
    this.marginRight = config.marginRight ?? 0;
  }
}
