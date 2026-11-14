import JSON5 from 'json5';
import { EVENT_MAX_TEXT_LENGTH } from '../constants';
import { INeutralEvent } from '../types';
import { normalizeNeutralEvent } from './normalize';

// 中立事件的确定性序列化与读入：写出严格 JSON（2 空格、LF、无尾随换行）；
// 读入先尝试严格 JSON，失败再尝试 JSON5（允许注释与尾逗号）；任何失败都返回 ok:false，绝不抛异常。

export interface IEventParseResult {
  /** 解析是否成功 */
  readonly ok: boolean;
  /** 成功时的规范化中立事件 */
  readonly value?: INeutralEvent;
  /** 失败时的人读原因 */
  readonly error?: string;
}

interface IParseAttempt {
  /** 是否解析成功 */
  readonly ok: boolean;
  /** 解析出的原始值；失败时缺省 */
  readonly value?: unknown;
}

/**
 * 尝试对一段文本做严格 JSON 解析
 * @param text 待解析文本
 * @returns 成功标志与解析值；失败时不抛穿
 */
function attemptStrictParse(text: string): IParseAttempt {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

/**
 * 尝试对一段文本做 JSON5 宽松解析
 * @param text 待解析文本
 * @returns 成功标志与解析值；失败时不抛穿
 */
function attemptLenientParse(text: string): IParseAttempt {
  try {
    return { ok: true, value: JSON5.parse(text) };
  } catch {
    return { ok: false };
  }
}

/**
 * 把任意错误转成可读文案
 * @param error 捕获到的错误
 * @returns 错误文案
 */
function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * 把中立事件写出为严格 JSON（2 空格、LF、无尾随换行）
 * @param neutral 中立事件
 * @returns 序列化文本；同一棵树多次调用逐字相同
 */
export function serializeNeutralEvent(neutral: INeutralEvent): string {
  return JSON.stringify(normalizeNeutralEvent(neutral), null, 2);
}

/**
 * 先严格 JSON、再 JSON5 解析，并规范化为中立事件
 * @param text 待解析文本
 * @returns 解析结果；失败返回 ok:false，绝不抛异常
 */
export function parseNeutralEvent(text: string): IEventParseResult {
  if (typeof text !== 'string') return { ok: false, error: '中立结构文本必须是字符串' };
  if (text.length > EVENT_MAX_TEXT_LENGTH)
    return { ok: false, error: `中立结构文本超过长度上限 ${EVENT_MAX_TEXT_LENGTH}` };

  const strict = attemptStrictParse(text);
  const parsed = strict.ok ? strict : attemptLenientParse(text);

  if (!parsed.ok) return { ok: false, error: '无法解析为 JSON 或 JSON5' };

  try {
    return { ok: true, value: normalizeNeutralEvent(parsed.value) };
  } catch (error) {
    return { ok: false, error: describeError(error) };
  }
}
