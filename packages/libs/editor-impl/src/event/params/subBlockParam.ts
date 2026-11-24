import { BlockParamKind, IEventBlockNode, ISubBlockParam } from '../types';

export class SubBlockParam implements ISubBlockParam {
  /** 参数类型标签：子块 */
  readonly kind: BlockParamKind.SubBlock = BlockParamKind.SubBlock;

  /** 子块占事件数据下标 */
  readonly mutable = true as const;

  /** 子块提示词，如「那么 / 否则 / 循环体」 */
  readonly label?: string;

  /** 子块默认值恒为空数组 */
  readonly defaultValue: readonly IEventBlockNode[] = [];

  constructor(config: Omit<ISubBlockParam, 'kind' | 'mutable' | 'defaultValue'> = {}) {
    this.label = config.label;
  }
}
