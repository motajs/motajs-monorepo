import { INeutralEvent } from '../types';

// 中立事件的确定性序列化与 JSON / JSON5 两段式解析。RED 阶段先放占位实现。

export interface IEventParseResult {
  /** 解析是否成功 */
  readonly ok: boolean;
  /** 成功时的规范化中立事件 */
  readonly value?: INeutralEvent;
  /** 失败时的人读原因 */
  readonly error?: string;
}

/**
 * 把中立事件写出为严格 JSON（2 空格、LF、无尾随换行）
 * @param neutral 中立事件
 * @returns 序列化文本
 */
export function serializeNeutralEvent(neutral: INeutralEvent): string {
  void neutral;
  return '';
}

/**
 * 先严格 JSON、再 JSON5 解析，并规范化为中立事件
 * @param text 待解析文本
 * @returns 解析结果；失败返回 ok:false，绝不抛异常
 */
export function parseNeutralEvent(text: string): IEventParseResult {
  void text;
  return { ok: false, error: '尚未实现' };
}
