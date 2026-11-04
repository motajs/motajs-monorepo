import { IMapDocument, IMapLayer } from '../types';
import { moveItem } from './list';

// 图层结构编辑的纯逻辑：数组顺序是图层顺序的唯一权威，zIndex 一律按下标 × 10 重算。
// 这一层不读文件、不碰 React / Pixi；新增 / 删除 / 改名 / 排序都只在这里实现一次。

/**
 * 按数组顺序重算整列 `zIndex`：`zIndex = 下标 × 10`
 *
 * 数组顺序是层序的唯一权威，宿主给的 `zIndex` 一律被覆盖，步进 10 便于日后在两层之间插入。
 * 只复制需要改 `zIndex` 的图层对象，`cells` 与其余字段一律共享原引用。
 * @param layers 文档里的图层数组
 * @returns 重算后的新数组；入参不被修改
 */
export function reindexLayers(layers: readonly IMapLayer[]): readonly IMapLayer[] {
  return layers.map((layer, index) => (layer.zIndex === index * 10 ? layer : { ...layer, zIndex: index * 10 }));
}

/**
 * 按数组下标移动图层，并整列重算 `zIndex`
 *
 * 只改顺序与 `zIndex`，不改 `id` / `name` / `cells`；越界下标夹取，原地不动时返回入参同一引用。
 * @param document 原文档
 * @param from 起始下标
 * @param to 目标下标
 * @returns 移动后的新文档；没有实际移动时为入参本身
 */
export function moveLayerInDocument(document: IMapDocument, from: number, to: number): IMapDocument {
  const layers = moveItem(document.layers, from, to);

  if (layers === document.layers) return document;

  return { ...document, layers: reindexLayers(layers) };
}
