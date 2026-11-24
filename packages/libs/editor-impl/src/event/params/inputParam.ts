import { BlockParamKind, IInputParam } from '../types';

export class InputParam implements IInputParam {
  /** 参数类型标签：单行输入 */
  readonly kind: BlockParamKind.Input = BlockParamKind.Input;

  /** 单行输入占事件数据下标 */
  readonly mutable = true as const;

  /** 控件宽度（像素） */
  readonly width: number;

  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: string;

  constructor(config: Omit<IInputParam, 'kind' | 'mutable'> = {}) {
    this.width = config.width ?? 240;
    this.defaultValue = config.defaultValue;
  }
}
