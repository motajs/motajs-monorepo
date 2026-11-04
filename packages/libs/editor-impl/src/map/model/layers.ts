import { IMapDocument, IMapLayer } from '../types';
import { moveItem } from './list';

// 图层结构编辑的纯逻辑：数组顺序是图层顺序的唯一权威，zIndex 一律按下标 × 10 重算。
// 这一层不读文件、不碰 React / Pixi；新增 / 删除 / 改名 / 排序都只在这里实现一次。

export interface INormalizedLayerOrder {
  /** 归一化后的中立文档；没有不一致时就是入参本身 */
  readonly document: IMapDocument;
  /** 这次归一化是否真的改过 `zIndex`；为真时调用方最多记一条警告 */
  readonly hadMismatch: boolean;
}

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
 * 生成新图层 id：`layer-{现有最大序号 + 1}`
 *
 * 只认形如 `layer-{数字}` 的 id；结果还要与现存 id 比对一次，保证删除后再新增不复用仍在使用的 id。
 * @param layers 文档里的图层数组
 * @returns 不与现存 id 冲突的新图层 id
 */
export function resolveNextLayerId(layers: readonly IMapLayer[]): string {
  const used: Set<string> = new Set(layers.map((layer) => layer.id));
  let next = 1;

  for (const id of used) {
    const match = /^layer-(\d+)$/.exec(id);

    if (match === null) continue;

    next = Math.max(next, Number(match[1]) + 1);
  }

  let candidate = `layer-${next}`;

  while (used.has(candidate)) {
    next += 1;
    candidate = `layer-${next}`;
  }

  return candidate;
}

/**
 * 判断文档是否还能再删一层：图层数大于 1 才可删
 *
 * 这是「至少保留一层」的唯一判据：模型测试、面板命令与视图禁用共用它，避免三处各写一遍。
 * @param document 中立文档
 * @returns 还可以删除图层时为 true
 */
export function canRemoveLayer(document: IMapDocument): boolean {
  return document.layers.length > 1;
}

/**
 * 在数组末尾（最上层）追加一个图层，并整列重算 `zIndex`
 *
 * 新图层的格子按文档宽高造全 0 二维数组；其它图层对象原样保留引用。
 * @param document 原文档
 * @param name 新图层名（调用方已校验）
 * @returns 追加后的新文档
 */
export function addLayerToDocument(document: IMapDocument, name: string): IMapDocument {
  const cells: number[][] = [];

  for (let y = 0; y < document.height; y += 1) {
    const row: number[] = [];

    for (let x = 0; x < document.width; x += 1) row.push(0);

    cells.push(row);
  }

  const layer: IMapLayer = {
    id: resolveNextLayerId(document.layers),
    name,
    zIndex: 0,
    isEventLayer: false,
    cells,
  };

  return { ...document, layers: reindexLayers([...document.layers, layer]) };
}

/**
 * 删除指定图层并整列重算 `zIndex`
 *
 * 只剩一层时返回入参同一引用（与 `canRemoveLayer` 同一判据）；找不到目标时同样返回同一引用。
 * @param document 原文档
 * @param layerId 要删除的图层标识
 * @returns 删除后的新文档；没有实际删除时为入参本身
 */
export function removeLayerFromDocument(document: IMapDocument, layerId: string): IMapDocument {
  if (!canRemoveLayer(document)) return document;

  const layers = document.layers.filter((layer) => layer.id !== layerId);

  if (layers.length === document.layers.length) return document;

  return { ...document, layers: reindexLayers(layers) };
}

/**
 * 只改目标图层的 `name`，生成新图层对象
 *
 * `id` / `cells` / 顺序 / `zIndex` 都不动；找不到目标时返回入参同一引用。
 * @param document 原文档
 * @param layerId 要改名的图层标识
 * @param name 新图层名（调用方已校验）
 * @returns 改名后的新文档；找不到目标时为入参本身
 */
export function renameLayerInDocument(document: IMapDocument, layerId: string, name: string): IMapDocument {
  const index = document.layers.findIndex((layer) => layer.id === layerId);

  if (index === -1) return document;

  const layers = document.layers.map((layer, current) => (current === index ? { ...layer, name } : layer));

  return { ...document, layers };
}

/**
 * 在文档接收边界统一层序：外部 `zIndex` 与数组位置不一致时按数组重算
 *
 * D-13 要求忽略外部 `zIndex`、以数组顺序为准，且**不拒绝加载**：本函数只改 `zIndex`，
 * 不校验尺寸、不丢图层、不动格子。没有不一致时返回入参同一引用，调用方可据此短路。
 * @param document 宿主交来的中立文档
 * @returns 归一化后的文档与是否发现过不一致
 */
export function normalizeLayerOrder(document: IMapDocument): INormalizedLayerOrder {
  const hadMismatch = document.layers.some((layer, index) => layer.zIndex !== index * 10);

  if (!hadMismatch) return { document, hadMismatch };

  return { document: { ...document, layers: reindexLayers(document.layers) }, hadMismatch };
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
