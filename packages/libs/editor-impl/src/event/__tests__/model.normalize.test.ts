import { EVENT_MAX_BLOCKS, EVENT_MAX_DEPTH } from '../constants';
import { EventSlotKind, IEventBlockNode } from '../types';
import { describe, expect, it } from 'vitest';
import { normalizeNeutralEvent } from '../model/normalize';
import { serializeNeutralEvent } from '../model/serialize';
import { createLargeEventTree, createSampleNeutralEvent } from './fixtures';

/**
 * 造一条指定深度的嵌套循环链
 * @param depth 外层循环层数
 * @returns 根块数组
 */
function createDeepTree(depth: number): readonly IEventBlockNode[] {
  let blocks: readonly IEventBlockNode[] = [{ type: 'data.text', params: { text: 'leaf' }, bodies: {}, values: {} }];

  for (let index = 0; index < depth; index++) {
    blocks = [{ type: 'control.loop', params: {}, bodies: { body: blocks }, values: {} }];
  }

  return blocks;
}

describe('normalizeNeutralEvent', () => {
  it('同一棵树两种键构造顺序序列化为同一文本', () => {
    const first = {
      version: 1,
      trigger: 't',
      blocks: [{ type: 'data.text', params: { b: 2, a: 1 }, bodies: {}, values: {} }],
    };
    const second = {
      blocks: [{ values: {}, bodies: {}, params: { a: 1, b: 2 }, type: 'data.text' }],
      trigger: 't',
      version: 1,
    };

    const text = serializeNeutralEvent(first);

    expect(serializeNeutralEvent(second)).toBe(text);
    expect(text).toContain('\n  "version": 1');
  });

  it('重建顶层与节点时使用固定键序', () => {
    const result = normalizeNeutralEvent({
      blocks: [{ values: {}, type: 'data.text', bodies: {}, params: {} }],
      trigger: 't',
      version: 1,
    });

    expect(Object.keys(result)).toEqual(['version', 'trigger', 'blocks']);
    expect(Object.keys(result.blocks[0])).toEqual(['type', 'params', 'bodies', 'values']);
  });

  it('参数与 body 的键按字母序排列', () => {
    const result = normalizeNeutralEvent({
      version: 1,
      trigger: 't',
      blocks: [{ type: 'x', params: { z: 1, a: 2 }, bodies: { b: [], a: [] }, values: {} }],
    });

    expect(Object.keys(result.blocks[0].params)).toEqual(['a', 'z']);
    expect(Object.keys(result.blocks[0].bodies)).toEqual(['a', 'b']);
  });

  it('__proto__ / constructor / prototype 被丢弃且不污染原型', () => {
    const input = JSON.parse(
      '{"version":1,"trigger":"t","blocks":[{"type":"x","params":{"__proto__":{"polluted":true},"constructor":{"x":1},"prototype":1,"ok":1},"bodies":{},"values":{},"raw":{"__proto__":{"polluted":true},"safe":true}}]}',
    );
    const result = normalizeNeutralEvent(input);
    const probe: Record<string, unknown> = {};

    expect(Object.keys(result.blocks[0].params)).toEqual(['ok']);
    expect(JSON.stringify(result.blocks[0].raw)).toBe('{"safe":true}');
    expect(probe.polluted).toBeUndefined();
  });

  it('参数里的 NaN 被拒绝', () => {
    expect(() =>
      normalizeNeutralEvent({
        version: 1,
        trigger: 't',
        blocks: [{ type: 'x', params: { n: Number.NaN }, bodies: {}, values: {} }],
      }),
    ).toThrow();
  });

  it('嵌套对象与数组里的非有限数都被拒绝', () => {
    expect(() =>
      normalizeNeutralEvent({
        version: 1,
        trigger: 't',
        blocks: [{ type: 'x', params: { nested: { value: Number.POSITIVE_INFINITY } }, bodies: {}, values: {} }],
      }),
    ).toThrow();
    expect(() =>
      normalizeNeutralEvent({
        version: 1,
        trigger: 't',
        blocks: [{ type: 'x', params: { list: [1, Number.NaN] }, bodies: {}, values: {} }],
      }),
    ).toThrow();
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

  it('未超限的两态样本可被规范化', () => {
    const result = normalizeNeutralEvent(createSampleNeutralEvent());

    expect(result.blocks).toHaveLength(2);
    expect(result.blocks[0].values.condition).toEqual({ kind: EventSlotKind.Code, code: 'hero.hp > 0' });
  });

  it('值槽同时带 code 与 blocks 时归一为 Code', () => {
    const result = normalizeNeutralEvent({
      version: 1,
      trigger: 't',
      blocks: [
        {
          type: 'control.if',
          params: {},
          bodies: {},
          values: {
            condition: {
              kind: EventSlotKind.Blocks,
              code: 'true',
              blocks: [{ type: 'data.text', params: {}, bodies: {}, values: {} }],
            },
          },
        },
      ],
    });

    expect(result.blocks[0].values.condition).toEqual({ kind: EventSlotKind.Code, code: 'true' });
  });
});
