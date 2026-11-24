import { BlockParamKind, EventParamOptionsFunction, IMultiSelectParam } from '../types';

export class MultiSelectParam implements IMultiSelectParam {
  /** 参数类型标签：多选 */
  readonly kind: BlockParamKind.MultiSelect = BlockParamKind.MultiSelect;

  /** 多选占事件数据下标 */
  readonly mutable = true as const;

  /** 候选清单函数 */
  readonly options: EventParamOptionsFunction;

  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: string[];

  constructor(config: Omit<IMultiSelectParam, 'kind' | 'mutable'>) {
    this.options = config.options;
    this.defaultValue = config.defaultValue;
  }
}
