import {
  MAP_LAYOUT_PREFS_COLLAPSED_KEY,
  MAP_LAYOUT_PREFS_PAGE_KEY,
  MAP_LAYOUT_PREFS_WIDTH_KEY,
  MAP_RAIL_WIDTH_DEFAULT,
  MAP_RAIL_WIDTH_MAX,
  MAP_RAIL_WIDTH_MIN,
} from '../constants';
import { MapRailPage } from '../types';

// 左侧栏偏好的纯函数：把可能被改坏的偏好文件归一化成合法形状，并把内存枚举与文件字符串互转。
// 这一层不读文件、不碰 React / Pixi / editor-core；面板负责解析文件与写回。

export interface IRailPreferences {
  /** 面板宽度（像素，240–480）；只影响渲染，不进保存域 */
  readonly width: number;
  /** 当前选中的页面 */
  readonly page: MapRailPage;
  /** 面板是否折叠 */
  readonly collapsed: boolean;
}

/**
 * 判断一个值是否是普通对象（非 null 且不是数组）
 * @param value 待判断的值
 * @returns 是普通对象时为 true
 */
function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 把任意宽度输入归一化成合法像素值：非有限数回退默认，有限数越界夹到 240–480
 * @param value 任意宽度输入
 * @returns 合法的面板宽度（像素）
 */
function clampWidth(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return MAP_RAIL_WIDTH_DEFAULT;

  return Math.min(MAP_RAIL_WIDTH_MAX, Math.max(MAP_RAIL_WIDTH_MIN, value));
}

/**
 * 把内存里的页面枚举映射成偏好文件里的字符串
 * @param page 当前页面枚举
 * @returns 文件里使用的字符串值
 */
export function toRailPageText(page: MapRailPage): string {
  if (page === MapRailPage.Maps) return 'maps';
  if (page === MapRailPage.Layers) return 'layers';

  return 'properties';
}

/**
 * 把偏好文件里的字符串解析回页面枚举；无法识别时返回 undefined，由调用方回退默认
 * @param value 文件里的页面字段
 * @returns 页面枚举；不是本阶段的页面字符串时为 undefined
 */
export function parseRailPage(value: unknown): MapRailPage | undefined {
  if (value === 'properties') return MapRailPage.Properties;
  if (value === 'maps') return MapRailPage.Maps;
  if (value === 'layers') return MapRailPage.Layers;

  return undefined;
}

/**
 * 把任意输入归一化成合法偏好：宽度越界夹取、缺失 / 非数 / 非法页面值回退默认，绝不抛错
 *
 * 只读三个白名单键，未知键一律丢弃；`railCollapsed` 只有真正的布尔值才采用。
 * @param raw 任意原始输入（通常是 `parseTableText` 解析出来的对象）
 * @returns 归一化后的左侧栏偏好
 */
export function normalizeRailPreferences(raw: unknown): IRailPreferences {
  if (!isPlainRecord(raw)) {
    return { width: MAP_RAIL_WIDTH_DEFAULT, page: MapRailPage.Properties, collapsed: false };
  }

  return {
    width: clampWidth(raw[MAP_LAYOUT_PREFS_WIDTH_KEY]),
    page: parseRailPage(raw[MAP_LAYOUT_PREFS_PAGE_KEY]) ?? MapRailPage.Properties,
    collapsed: raw[MAP_LAYOUT_PREFS_COLLAPSED_KEY] === true,
  };
}

/**
 * 把偏好写成可直接序列化的普通对象
 *
 * 只输出三个白名单字段；对象以 `Object.create(null)` 创建，因此不带任何原型键。
 * 页面按文件格式写成字符串。
 * @param preferences 归一化后的左侧栏偏好
 * @returns 交给 `serializeTableText` 包成文件的对象
 */
export function serializeRailPreferences(preferences: IRailPreferences): Record<string, unknown> {
  const result: Record<string, unknown> = Object.create(null);

  result[MAP_LAYOUT_PREFS_WIDTH_KEY] = preferences.width;
  result[MAP_LAYOUT_PREFS_PAGE_KEY] = toRailPageText(preferences.page);
  result[MAP_LAYOUT_PREFS_COLLAPSED_KEY] = preferences.collapsed;

  return result;
}
