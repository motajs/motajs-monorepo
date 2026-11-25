import { describe, expect, it } from 'vitest';
import {
  EVENT_FOLD_MAX_EVENTS,
  EVENT_FOLD_MAX_PATH_LENGTH,
  EVENT_FOLD_MAX_PATHS_PER_EVENT,
} from '../constants';
import {
  flattenEventTree,
  normalizeEventFoldState,
  remapEventFoldPaths,
  serializeEventFoldState,
} from '../model';
import { createLoopBlock, createTextBlock } from './fixtures';

// 折叠状态纯函数测试：坏输入归一、按对象身份迁移路径、只序列化折叠条目。

describe('fold state normalization', () => {
  // 非对象输入直接回空；值不是数组、数组里混入非字符串与空串时逐条丢弃
  it('drops non-object input and invalid entries', () => {
    expect(normalizeEventFoldState(undefined)).toEqual({});
    expect(normalizeEventFoldState('0')).toEqual({});
    expect(normalizeEventFoldState([])).toEqual({});
    expect(normalizeEventFoldState({ e1: '0', e2: [0, '', '0.1'] })).toEqual({ e2: ['0.1'] });
  });

  // 危险键一律丢弃，正常事件保留
  it('filters dangerous keys', () => {
    const raw = JSON.parse('{"__proto__":["0"],"constructor":["1"],"prototype":["2"],"e1":["0.1"]}');
    const state = normalizeEventFoldState(raw);

    expect(Object.keys(state)).toEqual(['e1']);
    expect(state.e1).toEqual(['0.1']);
  });

  // 超长路径与空事件 id 被丢弃；单事件条目数截到上限
  it('caps path length, event count and paths per event', () => {
    const longPath = '0'.repeat(EVENT_FOLD_MAX_PATH_LENGTH + 1);
    const paths = Array.from({ length: EVENT_FOLD_MAX_PATHS_PER_EVENT + 3 }, (_unused, index): string => `${index}`);

    expect(normalizeEventFoldState({ e1: [longPath] })).toEqual({});
    expect(normalizeEventFoldState({ '': ['0'] })).toEqual({});
    expect(normalizeEventFoldState({ e1: paths }).e1).toHaveLength(EVENT_FOLD_MAX_PATHS_PER_EVENT);
  });

  // 事件总数超出上限时只保留前面的合法事件
  it('caps total event count', () => {
    const raw: Record<string, readonly string[]> = {};

    for (let index = 0; index < EVENT_FOLD_MAX_EVENTS + 5; index++) raw[`e${index}`] = ['0'];

    expect(Object.keys(normalizeEventFoldState(raw))).toHaveLength(EVENT_FOLD_MAX_EVENTS);
  });
});

describe('fold path remap', () => {
  // 同容器插入：折叠的块按对象身份跟随到新下标
  it('remaps paths after insert', () => {
    const first = createTextBlock('a');
    const second = createTextBlock('b');
    const before = flattenEventTree([createLoopBlock([first, second])]);
    const after = flattenEventTree([createLoopBlock([createTextBlock('new'), first, second])]);

    expect(remapEventFoldPaths(before, after, ['0.0', '0.1'])).toEqual(['0.1', '0.2']);
  });

  // 删除前面的兄弟：折叠的块下标前移；被删块自己的折叠记录丢弃
  it('remaps paths after delete and drops removed nodes', () => {
    const first = createTextBlock('a');
    const second = createTextBlock('b');
    const before = flattenEventTree([createLoopBlock([first, second])]);
    const after = flattenEventTree([createLoopBlock([second])]);

    expect(remapEventFoldPaths(before, after, ['0.1'])).toEqual(['0.0']);
    expect(remapEventFoldPaths(before, after, ['0.0'])).toEqual([]);
  });

  // 跨父级移动：折叠的块按对象身份找到新路径
  it('remaps paths after move', () => {
    const first = createTextBlock('a');
    const second = createTextBlock('b');
    const before = flattenEventTree([createLoopBlock([first, second])]);
    const after = flattenEventTree([createLoopBlock([second]), first]);

    expect(remapEventFoldPaths(before, after, ['0.0'])).toEqual(['1']);
  });

  // 原路径不存在或新树找不到同一个节点时丢弃
  it('drops missing paths and nodes', () => {
    const before = flattenEventTree([createTextBlock('a')]);
    const after = flattenEventTree([createTextBlock('a')]);

    expect(remapEventFoldPaths(before, after, ['9'])).toEqual([]);
    expect(remapEventFoldPaths(before, after, ['0'])).toEqual([]);
  });

  // 重复映射到同一新路径时只保留一次
  it('dedupes remapped paths', () => {
    const shared = createTextBlock('shared');
    const before = flattenEventTree([createLoopBlock([shared])]);
    const after = flattenEventTree([shared]);

    expect(remapEventFoldPaths(before, after, ['0.0', '0.0'])).toEqual(['0']);
  });
});

describe('fold state serialization', () => {
  // 只写被折叠的条目；空事件与危险键不写
  it('writes only collapsed entries', () => {
    const text = serializeEventFoldState({ e1: ['0', '0.1'], e2: [] });

    expect(JSON.parse(text)).toEqual({ e1: ['0', '0.1'] });
    expect(text).not.toContain('e2');
  });

  // 没有任何折叠条目时输出空对象
  it('writes an empty object when nothing is collapsed', () => {
    expect(JSON.parse(serializeEventFoldState({ e1: [] }))).toEqual({});
    expect(JSON.parse(serializeEventFoldState({}))).toEqual({});
  });
});
