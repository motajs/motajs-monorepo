import { EVENT_FOLD_MAX_EVENTS, EVENT_FOLD_MAX_PATH_LENGTH, EVENT_FOLD_MAX_PATHS_PER_EVENT } from '../constants';
import { EventBlockPath, IEventBlockNode, IEventFlattenedRow, IEventFoldState } from '../types';

// 折叠状态的纯函数：把文件内容按不可信输入归一化，按节点对象身份迁移路径，并按事件序列化。
// 本文件不读文件、不碰 React / 宿主，也不含模块级可变状态。

/** 不允许作为事件 id 的危险键 */
const EVENT_FOLD_FORBIDDEN_KEYS: readonly string[] = Object.freeze(['__proto__', 'constructor', 'prototype']);

/**
 * 判断一个值是否为普通对象（非 null、非数组）
 * @param value 待判断的值
 * @returns 是普通对象时为 true
 */
function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 把一组原始路径过滤成合法字符串数组：只留字符串、丢弃空串与超长串，并限制条目数
 * @param raw 文件里的路径数组
 * @returns 过滤后的路径数组；不是数组时为空数组
 */
function normalizePaths(raw: unknown): readonly EventBlockPath[] {
  if (!Array.isArray(raw)) return [];

  const paths: EventBlockPath[] = [];

  for (const item of raw) {
    if (typeof item !== 'string') continue;
    if (item.length === 0) continue;
    if (item.length > EVENT_FOLD_MAX_PATH_LENGTH) continue;

    paths.push(item);

    if (paths.length >= EVENT_FOLD_MAX_PATHS_PER_EVENT) break;
  }

  return paths;
}

/**
 * 把任意原始输入归一化成折叠状态：只留字符串数组、过滤危险键，并限制事件数 / 条目数 / 路径长度
 *
 * 读到的文件内容一律按不可信输入处理：不是普通对象、值不是数组、条目不是字符串、空串、
 * 超长路径、过多事件与过多路径都会被静默丢弃，绝不抛错。
 * @param raw 任意原始输入（通常是 `parseTableText` 解析出来的对象）
 * @returns 归一化后的折叠状态
 */
export function normalizeEventFoldState(raw: unknown): IEventFoldState {
  const result: Record<string, readonly EventBlockPath[]> = Object.create(null);

  if (!isPlainRecord(raw)) return result;

  let eventCount = 0;

  for (const eventId of Object.keys(raw)) {
    if (eventCount >= EVENT_FOLD_MAX_EVENTS) break;
    if (eventId.length === 0) continue;
    if (EVENT_FOLD_FORBIDDEN_KEYS.includes(eventId)) continue;

    const paths = normalizePaths(raw[eventId]);

    if (paths.length === 0) continue;

    result[eventId] = paths;
    eventCount += 1;
  }

  return result;
}

/**
 * 按节点对象身份把折叠路径从变更前的行迁到变更后的行
 *
 * 只用节点对象本身作为身份依据，绝不使用用户提供的下标；节点已不存在于变更后的树里时丢弃该条。
 * 输出按原顺序去重，同一条新路径只保留一次。
 * @param beforeRows 变更前的压平行
 * @param afterRows 变更后的压平行
 * @param paths 变更前的折叠路径
 * @returns 迁移后的折叠路径
 */
export function remapEventFoldPaths(
  beforeRows: readonly IEventFlattenedRow[],
  afterRows: readonly IEventFlattenedRow[],
  paths: readonly EventBlockPath[],
): readonly EventBlockPath[] {
  if (paths.length === 0) return [];

  const nodeByPath = new Map<EventBlockPath, IEventBlockNode>();

  for (const row of beforeRows) nodeByPath.set(row.path, row.node);

  const pathByNode = new Map<IEventBlockNode, EventBlockPath>();

  for (const row of afterRows) {
    if (!pathByNode.has(row.node)) pathByNode.set(row.node, row.path);
  }

  const next: EventBlockPath[] = [];
  const seen = new Set<EventBlockPath>();

  for (const path of paths) {
    const node = nodeByPath.get(path);

    if (node === undefined) continue;

    const nextPath = pathByNode.get(node);

    if (nextPath === undefined) continue;
    if (seen.has(nextPath)) continue;

    seen.add(nextPath);
    next.push(nextPath);
  }

  return next;
}

/**
 * 把折叠状态序列化为文件文本：只写被折叠的条目，空数组与危险键不写入
 * @param state 折叠状态
 * @returns 可直接写入 `.editor/event-fold.json` 的 JSON 文本
 */
export function serializeEventFoldState(state: IEventFoldState): string {
  const result: Record<string, readonly EventBlockPath[]> = Object.create(null);

  for (const eventId of Object.keys(state)) {
    if (EVENT_FOLD_FORBIDDEN_KEYS.includes(eventId)) continue;

    const paths = state[eventId];

    if (!Array.isArray(paths)) continue;
    if (paths.length === 0) continue;

    result[eventId] = paths;
  }

  return JSON.stringify(result, null, 2);
}
