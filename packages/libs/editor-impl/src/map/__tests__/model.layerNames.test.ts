import { describe, expect, it } from 'vitest';
import {
  MAP_CUSTOM_LAYER_ALIAS_PREFIX,
  MAP_DEFAULT_LAYER_ALIASES,
  MAP_LAYER_DISPLAY_NAMES,
  resolveLayerDisplayName,
} from '../model/layerNames';

// 图层显示名映射：五个内置别名、未命中原样返回、空串原样返回、默认别名顺序与自建前缀。

describe('图层显示名映射', () => {
  // 五个内置别名各自映射到写死的中文层名，序号前是一个半角空格
  it('五个内置别名映射到中文层名', () => {
    expect(MAP_LAYER_DISPLAY_NAMES.bg).toBe('背景层 1');
    expect(MAP_LAYER_DISPLAY_NAMES.bg2).toBe('背景层 2');
    expect(MAP_LAYER_DISPLAY_NAMES.event).toBe('事件层');
    expect(MAP_LAYER_DISPLAY_NAMES.fg).toBe('前景层 1');
    expect(MAP_LAYER_DISPLAY_NAMES.fg2).toBe('前景层 2');
    expect(resolveLayerDisplayName('bg')).toBe('背景层 1');
    expect(resolveLayerDisplayName('bg2')).toBe('背景层 2');
    expect(resolveLayerDisplayName('event')).toBe('事件层');
    expect(resolveLayerDisplayName('fg')).toBe('前景层 1');
    expect(resolveLayerDisplayName('fg2')).toBe('前景层 2');
  });

  // 表里没有的别名原样返回，包括与对象原型同名的字符串
  it('未命中的别名原样返回', () => {
    expect(resolveLayerDisplayName('layer6')).toBe('layer6');
    expect(resolveLayerDisplayName('自定义层')).toBe('自定义层');
    expect(resolveLayerDisplayName('toString')).toBe('toString');
  });

  // 空串不 trim、不改写，也原样返回
  it('空串原样返回', () => {
    expect(resolveLayerDisplayName('')).toBe('');
  });
});

describe('默认图层别名与自建前缀', () => {
  // 新建地图预置五个别名，按自底向顶排列
  it('默认别名按自底向顶排列', () => {
    expect(MAP_DEFAULT_LAYER_ALIASES).toEqual(['bg', 'bg2', 'event', 'fg', 'fg2']);
  });

  // 自建图层的默认别名前缀是 layer
  it('自建别名前缀是 layer', () => {
    expect(MAP_CUSTOM_LAYER_ALIAS_PREFIX).toBe('layer');
  });
});
