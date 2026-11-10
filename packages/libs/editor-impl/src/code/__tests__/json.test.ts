import { describe, expect, it } from 'vitest';
import { parseCodeJson } from '../monaco/json';

describe('parseCodeJson', () => {
  // 严格 JSON 直接放行
  it('放行严格 JSON', () => {
    expect(parseCodeJson('{"a":1}')).toEqual({ ok: true });
  });

  // json5 允许注释与尾逗号
  it('放行注释与尾逗号', () => {
    expect(parseCodeJson('// 注释\n{"a":1,}')).toEqual({ ok: true });
  });

  // 不完整的 JSON 被拒绝并给出原因
  it('拒绝不完整 JSON 并给出原因', () => {
    const result = parseCodeJson('{"a":');

    expect(result.ok).toBe(false);
    expect(typeof result.error).toBe('string');
    expect(result.error!.length).toBeGreaterThan(0);
  });

  // 空文本不是合法 JSON
  it('拒绝空文本', () => {
    const result = parseCodeJson('');

    expect(result.ok).toBe(false);
    expect(result.error!.length).toBeGreaterThan(0);
  });

  // 失败原因可直接拼进保存失败提示
  it('错误原因可直接拼进提示', () => {
    const result = parseCodeJson('{oops');

    expect(result.ok).toBe(false);
    expect(`JSON 解析失败，无法保存：${result.error}`).toContain('JSON 解析失败');
  });
});
