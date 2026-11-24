import { BlockParamKind, EventParamOptionsFunction, ISelectParam } from '../types';

export class SelectParam implements ISelectParam {
  /** 参数类型标签：单选 */
  readonly kind: BlockParamKind.Select = BlockParamKind.Select;

  /** 单选占事件数据下标 */
  readonly mutable = true as const;

  /** 候选清单函数 */
  readonly options: EventParamOptionsFunction;

  /** 控件宽度（像素） */
  readonly width: number;

  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: string;

  constructor(config: Omit<ISelectParam, 'kind' | 'mutable'>) {
    this.options = config.options;
    this.width = config.width ?? 240;
    this.defaultValue = config.defaultValue;
  }
}
