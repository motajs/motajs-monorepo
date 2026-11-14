import { IEventSetRecord, INeutralEvent } from '../types';
import { describe, expect, it } from 'vitest';
import { createFakeTranslator, createSampleNeutralEvent } from './fixtures';
import { createRawCarryingNeutralEvent } from './fixtures.eventSet';

// 转译器契约测试：toNeutral / toReal 都返回 { ok, diagnostics, value? } 且失败不抛；
// toReal 对同一棵中立树两次调用逐字相同；未注册块的 raw 原文原样保留。

/**
 * 造一条以中立事件为 data 的宿主记录
 * @param neutral 事件集记录里的真实格式
 * @returns 宿主事件记录
 */
function createRecord(neutral: INeutralEvent): IEventSetRecord {
  return { id: 'custom-1', trigger: neutral.trigger, data: neutral };
}

describe('IEventTranslator 契约', () => {
  // toNeutral 成功时返回 ok:true 与完整中立树
  it('toNeutral 成功返回中立树', () => {
    const translator = createFakeTranslator();
    const sample = createSampleNeutralEvent();

    const result = translator.toNeutral(createRecord(sample));

    expect(result.ok).toBe(true);
    expect(result.diagnostics).toEqual([]);
    expect(result.value).toEqual(sample);
  });

  // toReal 对同一棵中立树两次调用输出逐字相同
  it('toReal 两次输出逐字相同', () => {
    const translator = createFakeTranslator();
    const sample = createSampleNeutralEvent();

    const first = translator.toReal(sample);
    const second = translator.toReal(sample);

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(second.value).toBe(first.value);
  });

  // 含 raw 的未知块在 toReal 输出里原样保留
  it('raw 原文在 toReal 输出里保留', () => {
    const translator = createFakeTranslator();
    const rawEvent = createRawCarryingNeutralEvent();

    const result = translator.toReal(rawEvent);

    expect(result.ok).toBe(true);
    if (typeof result.value !== 'string') {
      throw new Error('假转译器的 toReal 应输出字符串');
    }
    const parsed: INeutralEvent = JSON.parse(result.value);
    expect(parsed.blocks[0].type).toBe('unknown.vendorBlock');
    expect(parsed.blocks[0].raw).toEqual(rawEvent.blocks[0].raw);
  });

  // 失败开关打开后 toNeutral 返回 ok:false + 非空诊断且不抛
  it('toNeutral 失败返回 ok:false 且不抛', () => {
    const translator = createFakeTranslator();
    translator.setFailing(true);

    expect(() => translator.toNeutral(createRecord(createSampleNeutralEvent()))).not.toThrow();
    const result = translator.toNeutral(createRecord(createSampleNeutralEvent()));

    expect(result.ok).toBe(false);
    expect(result.diagnostics.length).toBeGreaterThan(0);
  });

  // 失败开关打开后 toReal 返回 ok:false + 非空诊断且不抛
  it('toReal 失败返回 ok:false 且不抛', () => {
    const translator = createFakeTranslator();
    translator.setFailing(true);

    expect(() => translator.toReal(createSampleNeutralEvent())).not.toThrow();
    const result = translator.toReal(createSampleNeutralEvent());

    expect(result.ok).toBe(false);
    expect(result.diagnostics.length).toBeGreaterThan(0);
    expect(result.value).toBeUndefined();
  });
});
