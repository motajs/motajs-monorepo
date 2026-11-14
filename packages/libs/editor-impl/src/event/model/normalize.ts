import { EVENT_MAX_BLOCKS, EVENT_MAX_DEPTH, EVENT_NEUTRAL_VERSION } from '../constants';
import { EventSlotKind, IEventBlockNode, IEventSlot, INeutralEvent } from '../types';

// 中立事件规范化：按固定键序重建对象、过滤 __proto__ / constructor / prototype、递归拒绝 NaN / Infinity，
// 并执行块数 / 深度上限。嵌套参数、body、值槽与 raw 的键一律按字母序排序，保证「同一棵树两种构造顺序 → 同一文本」。

interface IEventNormalizeCounter {
  /** 已规范化的块数量 */
  blockCount: number;
}

/**
 * 判断一个未知值是否为普通对象（非 null、非数组）
 * @param value 待判断的值
 * @returns 是普通对象时为 true
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 判断一个键是否为会改动对象原型链的危险键
 * @param key 待判断的键
 * @returns 为 `__proto__` / `constructor` / `prototype` 之一时为 true
 */
function isUnsafeKey(key: string): boolean {
  return key === '__proto__' || key === 'constructor' || key === 'prototype';
}

/**
 * 递归克隆并规范化任意值：数组逐项、普通对象逐键、数字必须是有限数
 * @param value 待规范化的值
 * @returns 规范化后的新值
 */
function cloneAndNormalizeUnknown(value: unknown): unknown {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('参数值不得为 NaN / Infinity');
    return value;
  }

  if (typeof value === 'string' || typeof value === 'boolean' || value === null || value === undefined) return value;

  if (Array.isArray(value)) return value.map((item) => cloneAndNormalizeUnknown(item));

  if (!isRecord(value)) throw new Error('中立结构里出现无法序列化的值');

  const result: Record<string, unknown> = Object.create(null);

  for (const key of Object.keys(value).sort()) {
    if (isUnsafeKey(key)) continue;
    result[key] = cloneAndNormalizeUnknown(value[key]);
  }

  return result;
}

/**
 * 规范化一个字符串键映射（参数表 / body 表 / 值槽表）
 * @param input 待规范化的映射
 * @param label 出错时用于描述位置
 * @returns 按字母序重建的映射
 */
function cloneAndNormalizeStringMap(input: unknown, label: string): Record<string, unknown> {
  if (input === undefined) return Object.create(null);

  if (!isRecord(input)) throw new Error(`${label}必须是对象`);

  const result: Record<string, unknown> = Object.create(null);

  for (const key of Object.keys(input).sort()) {
    if (isUnsafeKey(key)) continue;
    result[key] = cloneAndNormalizeUnknown(input[key]);
  }

  return result;
}

/**
 * 递归规范化一组块节点
 * @param input 待规范化的块数组
 * @param depth 这一组节点的深度
 * @param counter 块计数器
 * @returns 规范化后的块数组
 */
function cloneAndNormalizeNodes(
  input: unknown,
  depth: number,
  counter: IEventNormalizeCounter,
): readonly IEventBlockNode[] {
  if (!Array.isArray(input)) throw new Error('块列表必须是数组');

  return input.map((item) => cloneAndNormalizeNode(item, depth, counter));
}

/**
 * 规范化一个值槽：code 与 blocks 同时存在时以 code 为准
 * @param input 待规范化的值槽
 * @param childDepth 值槽内子块的深度
 * @param counter 块计数器
 * @returns 规范化后的值槽
 */
function cloneAndNormalizeSlot(input: unknown, childDepth: number, counter: IEventNormalizeCounter): IEventSlot {
  if (!isRecord(input)) throw new Error('值槽必须是对象');

  const code = input.code;
  if (typeof code === 'string') return { kind: EventSlotKind.Code, code };

  const blocks = input.blocks;
  if (Array.isArray(blocks)) {
    return { kind: EventSlotKind.Blocks, blocks: cloneAndNormalizeNodes(blocks, childDepth, counter) };
  }

  throw new Error('值槽必须带 code 字符串或 blocks 数组');
}

/**
 * 规范化 body 表：每个键对应一个块数组
 * @param input 待规范化的 body 表
 * @param childDepth body 内子块的深度
 * @param counter 块计数器
 * @returns 按字母序重建的 body 表
 */
function cloneAndNormalizeBodies(
  input: unknown,
  childDepth: number,
  counter: IEventNormalizeCounter,
): Readonly<Record<string, readonly IEventBlockNode[]>> {
  if (input === undefined) return Object.create(null);

  if (!isRecord(input)) throw new Error('bodies 必须是对象');

  const result: Record<string, readonly IEventBlockNode[]> = Object.create(null);

  for (const key of Object.keys(input).sort()) {
    if (isUnsafeKey(key)) continue;
    result[key] = cloneAndNormalizeNodes(input[key], childDepth, counter);
  }

  return result;
}

/**
 * 规范化值槽表：每个键对应一个两态值槽
 * @param input 待规范化的值槽表
 * @param childDepth 值槽内子块的深度
 * @param counter 块计数器
 * @returns 按字母序重建的值槽表
 */
function cloneAndNormalizeValues(
  input: unknown,
  childDepth: number,
  counter: IEventNormalizeCounter,
): Readonly<Record<string, IEventSlot>> {
  if (input === undefined) return Object.create(null);

  if (!isRecord(input)) throw new Error('values 必须是对象');

  const result: Record<string, IEventSlot> = Object.create(null);

  for (const key of Object.keys(input).sort()) {
    if (isUnsafeKey(key)) continue;
    result[key] = cloneAndNormalizeSlot(input[key], childDepth, counter);
  }

  return result;
}

/**
 * 规范化一个块节点：键序固定为 type / params / bodies / values / raw
 * @param input 待规范化的节点
 * @param depth 当前节点深度
 * @param counter 块计数器
 * @returns 规范化后的新节点
 */
function cloneAndNormalizeNode(input: unknown, depth: number, counter: IEventNormalizeCounter): IEventBlockNode {
  if (depth > EVENT_MAX_DEPTH) throw new Error(`事件树深度超过上限 ${EVENT_MAX_DEPTH}`);
  if (!isRecord(input)) throw new Error('积木节点必须是对象');

  counter.blockCount += 1;
  if (counter.blockCount > EVENT_MAX_BLOCKS) throw new Error(`事件块数超过上限 ${EVENT_MAX_BLOCKS}`);

  const type = input.type;
  if (typeof type !== 'string' || type.length === 0) throw new Error('积木节点必须带非空 type');

  const params = cloneAndNormalizeStringMap(input.params, 'params');
  const bodies = cloneAndNormalizeBodies(input.bodies, depth + 1, counter);
  const values = cloneAndNormalizeValues(input.values, depth + 1, counter);

  if (input.raw === undefined) return { type, params, bodies, values };

  return { type, params, bodies, values, raw: cloneAndNormalizeUnknown(input.raw) };
}

/**
 * 按固定键序重建中立事件，过滤不安全键并拒绝非有限数与超限输入
 * @param input 待规范化的未知值
 * @returns 规范化后的中立事件
 */
export function normalizeNeutralEvent(input: unknown): INeutralEvent {
  if (!isRecord(input)) throw new Error('中立事件必须是对象');

  const version = input.version === undefined ? EVENT_NEUTRAL_VERSION : input.version;
  if (typeof version !== 'number' || !Number.isFinite(version)) throw new Error('version 必须是有限数');

  const trigger = input.trigger;
  if (typeof trigger !== 'string') throw new Error('trigger 必须是字符串');

  const counter: IEventNormalizeCounter = { blockCount: 0 };
  const blocks = cloneAndNormalizeNodes(input.blocks, 0, counter);

  return { version, trigger, blocks };
}
