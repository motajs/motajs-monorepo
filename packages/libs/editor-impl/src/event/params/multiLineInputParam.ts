import { BlockParamKind, IMultiLineInputParam } from '../types';

export class MultiLineInputParam implements IMultiLineInputParam {
  /** 参数类型标签：多行输入 */
  readonly kind: BlockParamKind.MultiLineInput = BlockParamKind.MultiLineInput;

  /** 多行输入占事件数据下标 */
  readonly mutable = true as const;

  /** 控件宽度（像素） */
  readonly width: number;

  /** 最高显示行数 */
  readonly maxLines: number;

  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: string;

  constructor(config: Omit<IMultiLineInputParam, 'kind' | 'mutable'> = {}) {
    this.width = config.width ?? 240;
    this.maxLines = config.maxLines ?? 3;
    this.defaultValue = config.defaultValue;
  }
}
