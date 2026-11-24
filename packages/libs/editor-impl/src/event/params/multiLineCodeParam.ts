import { BlockParamKind, IMultiLineCodeParam } from '../types';

export class MultiLineCodeParam implements IMultiLineCodeParam {
  /** 参数类型标签：多行代码 */
  readonly kind: BlockParamKind.MultiLineCode = BlockParamKind.MultiLineCode;

  /** 多行代码占事件数据下标 */
  readonly mutable = true as const;

  /** 控件宽度（像素） */
  readonly width: number;

  /** 最高显示行数 */
  readonly maxLines: number;

  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: string;

  constructor(config: Omit<IMultiLineCodeParam, 'kind' | 'mutable'> = {}) {
    this.width = config.width ?? 240;
    this.maxLines = config.maxLines ?? 3;
    this.defaultValue = config.defaultValue;
  }
}
