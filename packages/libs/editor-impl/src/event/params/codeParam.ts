import { BlockParamKind, ICodeParam } from '../types';

export class CodeParam implements ICodeParam {
  /** 参数类型标签：单行代码 */
  readonly kind: BlockParamKind.Code = BlockParamKind.Code;

  /** 单行代码占事件数据下标 */
  readonly mutable = true as const;

  /** 控件宽度（像素） */
  readonly width: number;

  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: string;

  constructor(config: Omit<ICodeParam, 'kind' | 'mutable'> = {}) {
    this.width = config.width ?? 240;
    this.defaultValue = config.defaultValue;
  }
}
