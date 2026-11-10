import JSON5 from 'json5';

// JSON / JSONC 保存门禁：整段文本能按 json5 解析即放行（允许注释与尾逗号）。

export interface ICodeJsonParseResult {
  /** 是否解析成功 */
  readonly ok: boolean;

  /** 失败原因；成功时缺省 */
  readonly error?: string;
}

/**
 * 判断一段文本能否作为 JSON / JSONC 解析
 * @param text 待解析文本
 * @returns 成功标志；失败时附带可直接拼进提示的原因
 */
export function parseCodeJson(text: string): ICodeJsonParseResult {
  try {
    JSON5.parse(text);

    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : '未知解析错误' };
  }
}
