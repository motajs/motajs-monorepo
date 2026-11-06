// 图层别名与中文显示名的唯一来源：只做字符串查表，不读文件、不碰 React 与引擎。
// 显示名只服务界面；数据里的图层名始终是原始别名。

/** 内置图层别名到中文显示名的只读映射；未列出的别名由 `resolveLayerDisplayName` 原样返回 */
export const MAP_LAYER_DISPLAY_NAMES: Readonly<Record<string, string>> = Object.freeze({
  bg: '背景层 1',
  bg2: '背景层 2',
  event: '事件层',
  fg: '前景层 1',
  fg2: '前景层 2',
});

/** 新建地图预置的五个图层别名，按自底向顶排列 */
export const MAP_DEFAULT_LAYER_ALIASES: readonly string[] = Object.freeze(['bg', 'bg2', 'event', 'fg', 'fg2']);

/** 自建图层的默认别名前缀；完整别名是它加「当前层数 + 1」 */
export const MAP_CUSTOM_LAYER_ALIAS_PREFIX = 'layer';

/**
 * 取图层别名的显示名：命中内置映射时返回中文名，否则原样返回
 *
 * 不 trim、不改写、不抛错；空串与自定义别名都原样返回，由调用方保留「图层 N」空名兜底。
 * @param alias 图层的原始别名
 * @returns 用于界面显示的图层名
 */
export function resolveLayerDisplayName(alias: string): string {
  return Object.prototype.hasOwnProperty.call(MAP_LAYER_DISPLAY_NAMES, alias) ? MAP_LAYER_DISPLAY_NAMES[alias] : alias;
}
