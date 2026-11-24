import { BlockParamKind, ICheckboxParam } from '../types';

export class CheckboxParam implements ICheckboxParam {
  /** 参数类型标签：复选框 */
  readonly kind: BlockParamKind.Checkbox = BlockParamKind.Checkbox;

  /** 复选框占事件数据下标 */
  readonly mutable = true as const;

  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: boolean;

  constructor(config: Omit<ICheckboxParam, 'kind' | 'mutable'> = {}) {
    this.defaultValue = config.defaultValue;
  }
}
