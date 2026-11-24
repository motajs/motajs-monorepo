import { EVENT_MAX_BLOCKS, EVENT_MAX_DEPTH, EVENT_NEUTRAL_VERSION } from '../constants';
import { IEventBlockNode, INeutralEvent } from '../types';

// 中立事件规范化：按固定键序重建对象、过滤 __proto__ / constructor / prototype、递归拒绝 NaN / Infinity，
// 并执行块数 / 深度上限。参数是数组，按下标保留顺序；子块数组里的每个节点递归规范化；
// 可选参数空位（undefined / null）统一归一为 undefined，保证 serialize → parse 往返后仍与规范化结果深等。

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
 * 判断一个未知值是否是中立节点（含非空 type 与数组 params）
 * @param value 待判断的值
 * @returns 形状符合中立节点时为 true
 */
function isEventBlockNodeLike(value: unknown): value is IEventBlockNode {
  if (!isRecord(value)) return false;

  return typeof value.type === 'string' && Array.isArray(value.params);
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
 * 规范化一个参数值：空位归一为 undefined；子块数组递归规范化；其它数组 / 标量按不可信值处理
 * @param value 待规范化的参数值
 * @param depth 该参数所属节点的深度；子块子节点深度为 depth + 1
 * @param counter 块计数器
 * @returns 规范化后的参数值
 */
function cloneAndNormalizeParamValue(value: unknown, depth: number, counter: IEventNormalizeCounter): unknown {
  if (value === undefined || value === null) return undefined;

  if (Array.isArray(value) && value.every((item) => isEventBlockNodeLike(item))) {
    return value.map((item) => cloneAndNormalizeNode(item, depth + 1, counter));
  }

  return cloneAndNormalizeUnknown(value);
}

/**
 * 规范化一个块节点：键序固定为 type / params / raw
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

  const rawParams = input.params;

  if (rawParams !== undefined && !Array.isArray(rawParams)) throw new Error('params 必须是数组');

  const params = (rawParams ?? []).map((item) => cloneAndNormalizeParamValue(item, depth, counter));

  if (input.raw === undefined) return { type, params };

  return { type, params, raw: cloneAndNormalizeUnknown(input.raw) };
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
