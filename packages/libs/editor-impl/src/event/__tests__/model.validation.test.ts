import { EVENT_INTERNAL_ID_PREFIX } from '../constants';
import { BlockParamKind } from '../types';
import { describe, expect, it } from 'vitest';
import { validateEventId, validateEventParamValue, validateEventTrigger } from '../model/validation';

describe('validateEventId', () => {
  it('空事件 id 被拒绝', () => {
    const result = validateEventId('');

    expect(result.ok).toBe(false);
    expect(result.reason).toBeTruthy();
  });

  it('含空白的事件 id 被拒绝', () => {
    const result = validateEventId('bad id');

    expect(result.ok).toBe(false);
    expect(result.reason).toBeTruthy();
  });

  it('以 @internal 开头的事件 id 被拒绝', () => {
    const result = validateEventId(`${EVENT_INTERNAL_ID_PREFIX}/demo`);

    expect(result.ok).toBe(false);
    expect(result.reason).toBeTruthy();
  });

  it('与现有 id 重复的事件 id 被拒绝', () => {
    const result = validateEventId('custom-1', ['custom-1', 'custom-2']);

    expect(result.ok).toBe(false);
    expect(result.reason).toBeTruthy();
  });

  it('合法事件 id 通过', () => {
    const result = validateEventId('custom-1', ['custom-2']);

    expect(result.ok).toBe(true);
    expect(result.reason).toBeNull();
  });
});

describe('validateEventTrigger', () => {
  it('空触发器与含空白触发器被拒绝', () => {
    expect(validateEventTrigger('').ok).toBe(false);
    expect(validateEventTrigger('on enter').ok).toBe(false);
  });

  it('合法触发器通过', () => {
    expect(validateEventTrigger('on-enter').ok).toBe(true);
  });
});

describe('validateEventParamValue', () => {
  it('数字参数的非有限值被拒绝', () => {
    const param = { id: 'count', kind: BlockParamKind.Number };

    expect(validateEventParamValue(param, Number.NaN).ok).toBe(false);
    expect(validateEventParamValue(param, Number.POSITIVE_INFINITY).ok).toBe(false);
  });

  it('数字参数的有限值通过', () => {
    expect(validateEventParamValue({ id: 'count', kind: BlockParamKind.Number }, 3).ok).toBe(true);
  });

  it('字符串参数的类型不符被拒绝', () => {
    expect(validateEventParamValue({ id: 'text', kind: BlockParamKind.Text }, 3).ok).toBe(false);
  });

  it('Json 参数里嵌套的非有限数被拒绝', () => {
    const param = { id: 'payload', kind: BlockParamKind.Json };

    expect(validateEventParamValue(param, { list: [1, Number.NaN] }).ok).toBe(false);
  });
});
