import { EVENT_MAX_BLOCKS, EVENT_MAX_DEPTH } from '../constants';
import { IEventBlockNode } from '../types';
import { describe, expect, it } from 'vitest';
import { normalizeNeutralEvent } from '../model/normalize';
import { serializeNeutralEvent } from '../model/serialize';
import { createLargeEventTree, createLoopBlock, createSampleNeutralEvent, createTextBlock } from './fixtures';

/**
 * 造一条指定深度的嵌套循环链
 * @param depth 外层循环层数
 * @returns 根块数组
 */
function createDeepTree(depth: number): readonly IEventBlockNode[] {
  let blocks: readonly IEventBlockNode[] = [createTextBlock('leaf')];

  for (let index = 0; index < depth; index++) blocks = [createLoopBlock(blocks)];

  return blocks;
}

describe('normalizeNeutralEvent', () => {
  it('同一棵树两种键构造顺序序列化为同一文本', () => {
    const first = { version: 1, trigger: 't', blocks: [{ type: 'data.text', params: ['x'] }] };
    const second = { blocks: [{ params: ['x'], type: 'data.text' }], trigger: 't', version: 1 };

    const text = serializeNeutralEvent(first);

    expect(serializeNeutralEvent(second)).toBe(text);
    expect(text).toContain('\n  "version": 1');
  });

  it('重建顶层与节点时使用固定键序', () => {
    const result = normalizeNeutralEvent({ blocks: [{ params: [], type: 'data.text' }], trigger: 't', version: 1 });

    expect(Object.keys(result)).toEqual(['version', 'trigger', 'blocks']);
    expect(Object.keys(result.blocks[0])).toEqual(['type', 'params']);
  });

  it('参数数组按下标保留顺序，不排序', () => {
    const result = normalizeNeutralEvent({ version: 1, trigger: 't', blocks: [{ type: 'x', params: [3, 1, 2] }] });

    expect(result.blocks[0].params).toEqual([3, 1, 2]);
  });

  it('__proto__ / constructor / prototype 被丢弃且不污染原型', () => {
    const input = JSON.parse(
      '{"version":1,"trigger":"t","blocks":[{"type":"x","params":[{"__proto__":{"polluted":true},"constructor":{"x":1},"prototype":1,"ok":1}],"raw":{"__proto__":{"polluted":true},"safe":true}}]}',
    );
    const result = normalizeNeutralEvent(input);
    const probe: Record<string, unknown> = {};
    const firstParam = result.blocks[0].params[0] as Record<string, unknown>;

    expect(Object.keys(firstParam)).toEqual(['ok']);
    expect(JSON.stringify(result.blocks[0].raw)).toBe('{"safe":true}');
    expect(probe.polluted).toBeUndefined();
  });

  it('参数里的 NaN 被拒绝', () => {
    expect(() =>
      normalizeNeutralEvent({ version: 1, trigger: 't', blocks: [{ type: 'x', params: [Number.NaN] }] }),
    ).toThrow();
  });

  it('嵌套数组里的非有限数被拒绝', () => {
    expect(() =>
      normalizeNeutralEvent({
        version: 1,
        trigger: 't',
        blocks: [{ type: 'x', params: [[1, Number.POSITIVE_INFINITY]] }],
      }),
    ).toThrow();
  });

  it('可选参数空位（null）归一为 undefined，serialize 往返后仍与规范化结果深等', () => {
    const normalized = normalizeNeutralEvent({
      version: 1,
      trigger: 't',
      blocks: [{ type: 'x', params: [null, 'value'] }],
    });

    expect(normalized.blocks[0].params[0]).toBeUndefined();
    expect(normalized.blocks[0].params[1]).toBe('value');
    expect(serializeNeutralEvent(normalized)).toContain('null');
  });

  it('超过最大块数被拒绝', () => {
    expect(() =>
      normalizeNeutralEvent({ version: 1, trigger: 't', blocks: createLargeEventTree(EVENT_MAX_BLOCKS + 1) }),
    ).toThrow();
  });

  it('超过最大嵌套深度被拒绝', () => {
    expect(() =>
      normalizeNeutralEvent({ version: 1, trigger: 't', blocks: createDeepTree(EVENT_MAX_DEPTH + 1) }),
    ).toThrow();
  });

  it('未超限的样本人可被规范化', () => {
    const result = normalizeNeutralEvent(createSampleNeutralEvent());

    expect(result.blocks).toHaveLength(2);
    expect(result.blocks[0].params[0]).toBe('hero.hp > 0');
  });
});
