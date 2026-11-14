import { INeutralEvent } from '../types';

// 中立事件规范化：键序固定、不安全键过滤、非有限数拒绝与规模上限。RED 阶段先放占位实现。

/**
 * 按固定键序重建中立事件，过滤不安全键并拒绝非有限数与超限输入
 * @param input 待规范化的未知值
 * @returns 规范化后的中立事件
 */
export function normalizeNeutralEvent(input: unknown): INeutralEvent {
  void input;
  return { version: 0, trigger: '', blocks: [] };
}
