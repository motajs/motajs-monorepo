import { IEventBlockParamSchema } from '../types';

// 事件 id、触发器与参数值的可读校验。RED 阶段先放占位实现。

export interface IEventValidationResult {
  /** 校验是否通过 */
  readonly ok: boolean;
  /** 失败时的人读原因；通过时为 null */
  readonly reason: string | null;
}

/**
 * 校验事件 id：非空、无空白、不以 @internal 开头且不与现有 id 重复
 * @param id 待校验的事件 id
 * @param existingIds 现有事件 id 清单
 * @returns 校验结果
 */
export function validateEventId(id: string, existingIds: readonly string[] = []): IEventValidationResult {
  void id;
  void existingIds;
  return { ok: true, reason: null };
}

/**
 * 校验触发器字符串 id 的形状
 * @param trigger 待校验的触发器 id
 * @returns 校验结果
 */
export function validateEventTrigger(trigger: string): IEventValidationResult {
  void trigger;
  return { ok: true, reason: null };
}

/**
 * 校验一个参数值是否符合 schema：类型匹配且不含非有限数
 * @param param 参数说明书
 * @param value 待校验的值
 * @returns 校验结果
 */
export function validateEventParamValue(param: IEventBlockParamSchema, value: unknown): IEventValidationResult {
  void param;
  void value;
  return { ok: true, reason: null };
}
