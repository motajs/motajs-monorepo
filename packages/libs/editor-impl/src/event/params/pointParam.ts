import { BlockParamKind, EventMapPointValue, IPointParam } from '../types';

export class PointParam implements IPointParam {
  /** 参数类型标签：地图单点 */
  readonly kind: BlockParamKind.Point = BlockParamKind.Point;

  /** 地图单点占事件数据下标 */
  readonly mutable = true as const;

  /** 是否需要楼层 id */
  readonly requiresFloorId: boolean;

  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: EventMapPointValue;

  constructor(config: Omit<IPointParam, 'kind' | 'mutable'> = {}) {
    this.requiresFloorId = config.requiresFloorId ?? false;
    this.defaultValue = config.defaultValue;
  }
}
