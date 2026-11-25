import { EVENT_MAP_POINT_COLUMNS, EVENT_MAP_POINT_ROWS } from '../constants';
import { EventMapPointValue } from '../types';

// 地图选点的坐标换算：把指针相对棋盘格容器的偏移换成格坐标。
// 只做纯计算，不读 DOM、不写模型；0 尺寸容器直接返回 null，绝不做除法。

/**
 * 把指针相对棋盘格的偏移换算成格坐标。
 *
 * 容器宽度或高度为 0（或非有限数）时返回 `null`，调用方据此忽略本次点击；
 * 结果坐标夹在格范围内，不会产生负值或越界值。
 * @param offsetX 指针相对容器左沿的横向偏移（像素）
 * @param offsetY 指针相对容器上沿的纵向偏移（像素）
 * @param width 容器宽度（像素）
 * @param height 容器高度（像素）
 * @returns 格坐标 `[x, y]`；尺寸无效或偏移非有限数时为 null
 */
export function resolveEventMapPointCell(
  offsetX: number,
  offsetY: number,
  width: number,
  height: number,
): EventMapPointValue | null {
  if (!Number.isFinite(offsetX) || !Number.isFinite(offsetY)) return null;
  if (!Number.isFinite(width) || !Number.isFinite(height)) return null;
  if (width <= 0 || height <= 0) return null;

  const column = Math.floor((offsetX / width) * EVENT_MAP_POINT_COLUMNS);
  const row = Math.floor((offsetY / height) * EVENT_MAP_POINT_ROWS);

  return [
    Math.min(EVENT_MAP_POINT_COLUMNS - 1, Math.max(0, column)),
    Math.min(EVENT_MAP_POINT_ROWS - 1, Math.max(0, row)),
  ];
}
