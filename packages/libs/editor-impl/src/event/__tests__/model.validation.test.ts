import { EVENT_INTERNAL_ID_PREFIX } from '../constants';
import { BlockParamKind } from '../types';
import { describe, expect, it } from 'vitest';
import {
  sanitizeEventBlockColor,
  validateEventId,
  validateEventParamValue,
  validateEventTrigger,
} from '../model/validation';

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

  // 颜色参数的值必须是一段字符串；空串表示清空，同样合法
  it('颜色参数接受字符串并拒绝非字符串', () => {
    const param = { id: 'color', kind: BlockParamKind.Color };

    expect(validateEventParamValue(param, '#ff0000').ok).toBe(true);
    expect(validateEventParamValue(param, '').ok).toBe(true);
    expect(validateEventParamValue(param, 42).ok).toBe(false);
  });

  // 多选参数的值必须是纯字符串数组
  it('多选参数接受字符串数组并拒绝混合数组', () => {
    const param = { id: 'tags', kind: BlockParamKind.MultiSelect };

    expect(validateEventParamValue(param, ['a', 'b']).ok).toBe(true);
    expect(validateEventParamValue(param, ['a', 1]).ok).toBe(false);
  });
});

describe('sanitizeEventBlockColor', () => {
  // 白名单放行三种合法形状，返回去掉两侧空白的原文本
  it('放行十六进制、rgb 与 hsl 字面量', () => {
    expect(sanitizeEventBlockColor('#abc')).toBe('#abc');
    expect(sanitizeEventBlockColor('#aabbcc')).toBe('#aabbcc');
    expect(sanitizeEventBlockColor('rgb(1, 2, 3)')).toBe('rgb(1, 2, 3)');
    expect(sanitizeEventBlockColor('hsl(120, 50%, 50%)')).toBe('hsl(120, 50%, 50%)');
    expect(sanitizeEventBlockColor('  #aabbcc  ')).toBe('#aabbcc');
  });

  // 注入形态、错误位数、越界分量与非字符串一律丢弃
  it('拒绝注入形态、越界分量与非字符串', () => {
    expect(sanitizeEventBlockColor('red; background:url(x)')).toBeUndefined();
    expect(sanitizeEventBlockColor('#abcd')).toBeUndefined();
    expect(sanitizeEventBlockColor('rgb(300,0,0)')).toBeUndefined();
    expect(sanitizeEventBlockColor('hsl(400, 10%, 10%)')).toBeUndefined();
    expect(sanitizeEventBlockColor(42)).toBeUndefined();
    expect(sanitizeEventBlockColor(undefined)).toBeUndefined();
  });
});
