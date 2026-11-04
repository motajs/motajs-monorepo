// 与具体模型无关的数组移动：地图列表与图层列表共用同一份语义。
// 越界下标夹到 0..length - 1；原地不动或不足两项时返回入参同一引用，调用方可据此短路。

/**
 * 把下标夹到 `0..last`；非有限数按 0 处理
 * @param value 待夹取的下标
 * @param last 数组最大合法下标
 * @returns 夹取后的下标
 */
function clampIndex(value: number, last: number): number {
  if (!Number.isFinite(value)) return 0;

  return Math.min(last, Math.max(0, Math.trunc(value)));
}

/**
 * 把数组里的一项从 `from` 移到 `to`，返回新数组
 *
 * 语义与收藏栏的 `reorderFavorite` 一致：先 `splice(from, 1)` 取出，再 `splice(to, 0, item)` 插入。
 * 入参不被修改；越界下标夹到 `0..length - 1`，原地不动或数组长度小于 2 时返回入参同一引用。
 * @param items 原数组
 * @param from 起始下标
 * @param to 目标下标
 * @returns 移动后的新数组；没有实际移动时为入参本身
 */
export function moveItem<T>(items: readonly T[], from: number, to: number): readonly T[] {
  if (items.length < 2) return items;

  const source = clampIndex(from, items.length - 1);
  const target = clampIndex(to, items.length - 1);

  if (source === target) return items;

  const next = [...items];
  const moved = next.splice(source, 1)[0];

  next.splice(target, 0, moved);
  return next;
}
