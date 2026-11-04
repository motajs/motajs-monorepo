import { describe, expect, it } from 'vitest';
import { IMapDocument, IMapLayer } from '../types';
import { createMapDocument } from './fixtures';
import {
  addLayerToDocument,
  canRemoveLayer,
  moveLayerInDocument,
  normalizeLayerOrder,
  reindexLayers,
  removeLayerFromDocument,
  renameLayerInDocument,
  resolveNextLayerId,
} from '../model/layers';
import { moveItem } from '../model/list';

/**
 * 造一张三层文档，用于断言整列重算与移动后的顺序
 * @returns 三层文档
 */
function createThreeLayerDocument(): IMapDocument {
  const base = createMapDocument();
  const top: IMapLayer = {
    id: 'layer-top',
    name: '顶层',
    zIndex: 2,
    isEventLayer: false,
    cells: base.layers[0].cells,
  };

  return { ...base, layers: [...base.layers, top] };
}

/**
 * 造一张三层、zIndex 已按数组位置排好的文档
 * @returns 层序与 zIndex 一致的文档
 */
function createOrderedDocument(): IMapDocument {
  const document = createThreeLayerDocument();

  return { ...document, layers: reindexLayers(document.layers) };
}

/**
 * 造一个图层
 * @param id 图层标识
 * @param zIndex 绘制顺序
 * @returns 图层
 */
function createLayer(id: string, zIndex: number): IMapLayer {
  return { id, name: id, zIndex, isEventLayer: false, cells: [[0]] };
}

describe('reindexLayers', () => {
  // 按数组下标重算 zIndex：0 / 10 / 20，顺序不变
  it('按数组下标重算 zIndex 且不改顺序', () => {
    const layers: readonly IMapLayer[] = createThreeLayerDocument().layers;
    const result = reindexLayers(layers);

    expect(result.map((layer) => layer.zIndex)).toEqual([0, 10, 20]);
    expect(result.map((layer) => layer.id)).toEqual(['layer-base', 'layer-upper', 'layer-top']);
    expect(result).not.toBe(layers);
  });

  // 除 zIndex 外的字段（尤其 cells）保持原引用，不深拷贝格子
  it('只替换 zIndex，cells 与其余字段保持原引用', () => {
    const upper = createThreeLayerDocument().layers[1];
    const result = reindexLayers([upper]);

    expect(result[0].zIndex).toBe(0);
    expect(result[0].cells).toBe(upper.cells);
    expect(result[0].name).toBe(upper.name);
    expect(result[0].id).toBe(upper.id);
  });
});

describe('resolveNextLayerId', () => {
  // 取现有 layer-{数字} 的最大序号 + 1
  it('取最大数字序号加一', () => {
    expect(resolveNextLayerId([createLayer('layer-3', 0), createLayer('layer-7', 10)])).toBe('layer-8');
  });

  // 没有形如 layer-{数字} 的 id 时从 layer-1 开始
  it('没有数字序号时从 layer-1 开始', () => {
    expect(resolveNextLayerId([createLayer('layer-base', 0)])).toBe('layer-1');
  });

  // 删除中间层后新增仍取最大序号 + 1，不复用仍在使用的 id
  it('不复用仍在使用的 id', () => {
    expect(resolveNextLayerId([createLayer('layer-1', 0), createLayer('layer-3', 10)])).toBe('layer-4');
  });
});

describe('canRemoveLayer', () => {
  // 两层时还可以再删
  it('两层时可删', () => {
    expect(canRemoveLayer(createMapDocument())).toBe(true);
  });

  // 只剩一层时不可删
  it('单层时不可删', () => {
    const document = createMapDocument();

    expect(canRemoveLayer({ ...document, layers: document.layers.slice(0, 1) })).toBe(false);
  });
});

describe('addLayerToDocument', () => {
  // 新层追加在末尾（最上层）、整列重算 zIndex、格子全 0 且尺寸等于地图宽高
  it('追加在末尾并整列重算 zIndex', () => {
    const document = createThreeLayerDocument();
    const next = addLayerToDocument(document, '新层');
    const added = next.layers[3];

    expect(next.layers.map((layer) => layer.name)).toEqual(['基础层', '上层', '顶层', '新层']);
    expect(next.layers.map((layer) => layer.zIndex)).toEqual([0, 10, 20, 30]);
    expect(added.id).toBe('layer-1');
    expect(added.isEventLayer).toBe(false);
    expect(added.cells).toHaveLength(document.height);
    expect(added.cells.every((row) => row.length === document.width && row.every((cell) => cell === 0))).toBe(true);
  });

  // 原有图层对象与格子保持原引用，不因整列重算而复制内容
  it('不改动原有图层的格子', () => {
    const document = createThreeLayerDocument();
    const next = addLayerToDocument(document, '新层');

    expect(next.layers[0].cells).toBe(document.layers[0].cells);
    expect(next.layers[1].cells).toBe(document.layers[1].cells);
  });
});

describe('removeLayerFromDocument', () => {
  // 删除目标后整列重算 zIndex，其余图层原样保留
  it('删除目标并整列重算 zIndex', () => {
    const document = createThreeLayerDocument();
    const next = removeLayerFromDocument(document, 'layer-upper');

    expect(next.layers.map((layer) => layer.id)).toEqual(['layer-base', 'layer-top']);
    expect(next.layers.map((layer) => layer.zIndex)).toEqual([0, 10]);
    expect(next.layers[0].cells).toBe(document.layers[0].cells);
  });

  // 只剩一层时返回同一引用
  it('只剩一层时返回同一引用', () => {
    const document = createMapDocument();
    const single: IMapDocument = { ...document, layers: document.layers.slice(0, 1) };

    expect(removeLayerFromDocument(single, 'layer-base')).toBe(single);
  });

  // 找不到目标时返回同一引用
  it('找不到目标时返回同一引用', () => {
    const document = createThreeLayerDocument();

    expect(removeLayerFromDocument(document, 'layer-missing')).toBe(document);
  });
});

describe('renameLayerInDocument', () => {
  // 只改目标图层的 name，id / cells / 顺序 / zIndex 都不动
  it('只改目标图层的 name', () => {
    const document = createThreeLayerDocument();
    const target = document.layers[1];
    const next = renameLayerInDocument(document, target.id, '新名字');

    expect(next.layers[1].name).toBe('新名字');
    expect(next.layers[1].id).toBe(target.id);
    expect(next.layers[1].cells).toBe(target.cells);
    expect(next.layers.map((layer) => layer.zIndex)).toEqual(document.layers.map((layer) => layer.zIndex));
    expect(next.layers[0]).toBe(document.layers[0]);
  });

  // 找不到目标时返回同一引用
  it('找不到目标时返回同一引用', () => {
    const document = createThreeLayerDocument();

    expect(renameLayerInDocument(document, 'layer-missing', '新名字')).toBe(document);
  });
});

describe('normalizeLayerOrder', () => {
  // 顺序与 zIndex 一致时返回同一引用并报告没有不一致
  it('一致时返回同一引用', () => {
    const document = createOrderedDocument();
    const result = normalizeLayerOrder(document);

    expect(result.hadMismatch).toBe(false);
    expect(result.document).toBe(document);
  });

  // 不一致时按数组重算并报告；不丢图层、不动格子，也不拒绝加载
  it('不一致时按数组重算并报告', () => {
    const document = createThreeLayerDocument();
    const result = normalizeLayerOrder(document);

    expect(result.hadMismatch).toBe(true);
    expect(result.document).not.toBe(document);
    expect(result.document.layers.map((layer) => layer.zIndex)).toEqual([0, 10, 20]);
    expect(result.document.layers.map((layer) => layer.id)).toEqual(document.layers.map((layer) => layer.id));
    expect(result.document.layers[0].cells).toBe(document.layers[0].cells);
  });
});

describe('moveItem', () => {
  // 向后移动：取出后插入目标下标
  it('把前面的项移到后面', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
  });

  // 向前移动：取出后插入目标下标
  it('把后面的项移到前面', () => {
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  });

  // 越界下标夹到两端，不抛错
  it('越界下标夹取到首尾', () => {
    expect(moveItem(['a', 'b', 'c'], -5, 99)).toEqual(['b', 'c', 'a']);
  });

  // 原地不动时返回同一引用，调用方可以靠引用相等短路
  it('原地不动返回同一引用', () => {
    const items: readonly string[] = ['a', 'b', 'c'];

    expect(moveItem(items, 1, 1)).toBe(items);
  });

  // 不足两项时没有可移动的内容，直接返回同一引用
  it('单项数组返回同一引用', () => {
    const items: readonly string[] = ['a'];

    expect(moveItem(items, 0, 0)).toBe(items);
  });

  // 入参不被修改
  it('不修改入参数组', () => {
    const items: readonly string[] = ['a', 'b', 'c'];

    moveItem(items, 0, 2);
    expect(items).toEqual(['a', 'b', 'c']);
  });
});

describe('moveLayerInDocument', () => {
  // 移动后按新顺序重算 zIndex，且 id / name / cells 跟着图层对象走
  it('移动后重算 zIndex 且图层内容不变', () => {
    const document = createThreeLayerDocument();
    const next = moveLayerInDocument(document, 2, 0);

    expect(next.layers.map((layer) => layer.id)).toEqual(['layer-top', 'layer-base', 'layer-upper']);
    expect(next.layers.map((layer) => layer.zIndex)).toEqual([0, 10, 20]);
    expect(next.layers[0].name).toBe('顶层');
    expect(next.layers[0].cells).toBe(document.layers[2].cells);
  });

  // 原地不动返回同一文档引用
  it('原地移动返回同一引用', () => {
    const document = createThreeLayerDocument();

    expect(moveLayerInDocument(document, 1, 1)).toBe(document);
  });
});
