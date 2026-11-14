import { EVENT_MAX_TEXT_LENGTH } from '../constants';
import { describe, expect, it } from 'vitest';
import { normalizeNeutralEvent } from '../model/normalize';
import { parseNeutralEvent, serializeNeutralEvent } from '../model/serialize';
import { createSampleNeutralEvent } from './fixtures';

describe('serializeNeutralEvent / parseNeutralEvent', () => {
  it('严格 JSON 往返后文本逐字相同', () => {
    const text = serializeNeutralEvent(createSampleNeutralEvent());
    const parsed = parseNeutralEvent(text);

    expect(parsed.ok).toBe(true);
    expect(serializeNeutralEvent(parsed.value!)).toBe(text);
  });

  it('输出 2 空格缩进、LF 且无尾随换行', () => {
    const text = serializeNeutralEvent(createSampleNeutralEvent());

    expect(text).toContain('\n  "version"');
    expect(text.includes('\r')).toBe(false);
    expect(text.endsWith('\n')).toBe(false);
  });

  it('解析接受 JSON5 注释与尾逗号', () => {
    const text = "{\n  // 注释\n  version: 1,\n  trigger: 'on-enter',\n  blocks: [],\n}";
    const parsed = parseNeutralEvent(text);

    expect(parsed.ok).toBe(true);
    expect(parsed.value?.trigger).toBe('on-enter');
  });

  it('解析失败返回 ok:false 且绝不抛异常', () => {
    expect(() => parseNeutralEvent('{')).not.toThrow();

    const parsed = parseNeutralEvent('{');

    expect(parsed.ok).toBe(false);
    expect(parsed.error).toBeTruthy();
  });

  it('文本超过最大长度时拒绝解析', () => {
    const parsed = parseNeutralEvent(' '.repeat(EVENT_MAX_TEXT_LENGTH + 1));

    expect(parsed.ok).toBe(false);
    expect(parsed.error).toContain('长度');
  });

  it('parse(serialize(x)) 与规范化后的 x 深等', () => {
    const sample = createSampleNeutralEvent();
    const parsed = parseNeutralEvent(serializeNeutralEvent(sample));

    expect(parsed.value).toEqual(normalizeNeutralEvent(sample));
  });

  it('同一棵树两次序列化输出逐字相同', () => {
    const sample = createSampleNeutralEvent();

    expect(serializeNeutralEvent(sample)).toBe(serializeNeutralEvent(sample));
  });
});
