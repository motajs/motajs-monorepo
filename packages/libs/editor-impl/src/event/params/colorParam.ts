import { BlockParamKind, IColorParam } from '../types';

export class ColorParam implements IColorParam {
  /** 参数类型标签：调色板 */
  readonly kind: BlockParamKind.Color = BlockParamKind.Color;

  /** 调色板占事件数据下标 */
  readonly mutable = true as const;

  /** 控件宽度（像素） */
  readonly width: number;

  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: string;

  constructor(config: Omit<IColorParam, 'kind' | 'mutable'> = {}) {
    this.width = config.width ?? 240;
    this.defaultValue = config.defaultValue;
  }
}
