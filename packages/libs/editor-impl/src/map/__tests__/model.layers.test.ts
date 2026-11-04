import { describe, expect, it } from 'vitest';
import { IMapDocument, IMapLayer } from '../types';
import { createMapDocument } from './fixtures';
import { moveLayerInDocument, reindexLayers } from '../model/layers';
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
