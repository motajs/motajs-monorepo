import { BlockParamKind, EventMapPointListValue, IMultiPointParam } from '../types';

export class MultiPointParam implements IMultiPointParam {
  /** 参数类型标签：地图多点 */
  readonly kind: BlockParamKind.MultiPoint = BlockParamKind.MultiPoint;

  /** 地图多点占事件数据下标 */
  readonly mutable = true as const;

  /** 是否需要楼层 id */
  readonly requiresFloorId: boolean;

  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: EventMapPointListValue;

  constructor(config: Omit<IMultiPointParam, 'kind' | 'mutable'> = {}) {
    this.requiresFloorId = config.requiresFloorId ?? false;
    this.defaultValue = config.defaultValue;
  }
}
