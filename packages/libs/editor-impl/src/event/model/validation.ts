import { EVENT_INTERNAL_ID_PREFIX } from '../constants';
import { BlockParamKind, IEventBlockParam } from '../types';

// 事件 id、触发器、参数颜色与参数值的可读校验：全部返回 { ok, reason } 或原样字符串，不抛异常、不写模型。

/** `#rgb` / `#rrggbb` 块底色字面量的形状 */
const COLOR_HEX_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** `rgb(r, g, b)` 颜色字面量的形状，分量允许两侧空格 */
const COLOR_RGB_PATTERN = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/;

/** `hsl(h, s%, l%)` 颜色字面量的形状，分量允许两侧空格 */
const COLOR_HSL_PATTERN = /^hsl\(\s*(\d{1,3})\s*,\s*(\d{1,3})%\s*,\s*(\d{1,3})%\s*\)$/;

/** 参数颜色接受的 `#RRGGBB`：恰好六位，拒绝 `#RRGGBBAA` 与三位缩写 */
const PARAM_COLOR_HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

/** 参数颜色接受的 `rgb(...)`：三分量、每项不超过 255 */
const PARAM_COLOR_RGB_PATTERN = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/;

/** 参数颜色接受的 `rgba(...)`：三分量 + alpha（0 ~ 1） */
const PARAM_COLOR_RGBA_PATTERN = /^rgba\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(0|1|0?\.\d+)\s*\)$/;

export interface IEventValidationResult {
  /** 校验是否通过 */
  readonly ok: boolean;
  /** 失败时的人读原因；通过时为 null */
  readonly reason: string | null;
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
function isEventBlockNodeLike(value: unknown): value is { readonly type: string; readonly params: readonly unknown[] } {
  if (!isRecord(value)) return false;

  return typeof value.type === 'string' && Array.isArray(value.params);
}

/**
 * 判断一个值里是否含 NaN / Infinity（递归检查数组与普通对象）
 * @param value 待检查的值
 * @returns 含非有限数时为 true
 */
function hasNonFiniteNumber(value: unknown): boolean {
  if (typeof value === 'number') return !Number.isFinite(value);
  if (Array.isArray(value)) return value.some((item) => hasNonFiniteNumber(item));
  if (!isRecord(value)) return false;

  return Object.keys(value).some((key) => hasNonFiniteNumber(value[key]));
}

/**
 * 造一条校验通过结果
 * @returns ok 为 true、reason 为 null
 */
function createValidationOk(): IEventValidationResult {
  return { ok: true, reason: null };
}

/**
 * 造一条校验失败结果
 * @param reason 人读原因
 * @returns ok 为 false 的校验结果
 */
function createValidationFailure(reason: string): IEventValidationResult {
  return { ok: false, reason };
}

/**
 * 校验事件 id：非空、无空白、不以 @internal 开头且不与现有 id 重复
 * @param id 待校验的事件 id
 * @param existingIds 现有事件 id 清单
 * @returns 校验结果
 */
export function validateEventId(id: string, existingIds: readonly string[] = []): IEventValidationResult {
  if (id.length === 0) return createValidationFailure('事件 id 不能为空');
  if (/\s/.test(id)) return createValidationFailure('事件 id 不能包含空白字符');
  if (id.startsWith(EVENT_INTERNAL_ID_PREFIX)) return createValidationFailure('事件 id 不能以 @internal 开头');
  if (existingIds.includes(id)) return createValidationFailure('事件 id 已存在');

  return createValidationOk();
}

/**
 * 校验触发器字符串 id 的形状：非空且不含空白
 * @param trigger 待校验的触发器 id
 * @returns 校验结果
 */
export function validateEventTrigger(trigger: string): IEventValidationResult {
  if (trigger.length === 0) return createValidationFailure('触发器不能为空');
  if (/\s/.test(trigger)) return createValidationFailure('触发器不能包含空白字符');

  return createValidationOk();
}

/**
 * 判断 rgb / hsl 的命中的三个数值分量是否都不超过各自上界
 * @param match 正则命中结果，捕获组依次是三个分量
 * @param limits 三个分量的上界（含）
 * @returns 全部落在范围内时为 true
 */
function isWithinColorRange(match: RegExpExecArray, limits: readonly number[]): boolean {
  return limits.every((limit, index): boolean => Number(match[index + 1]) <= limit);
}

/**
 * 底色白名单校验：只放行 `#rgb` / `#rrggbb` / `rgb()` / `hsl()` 三种形状，其余一律丢弃。
 * 底色来自宿主或第三方 pack，最终会被写进内联样式与 CSS 变量；不做白名单就等于把任意字符串
 * 塞进 style，`red; background:url(x)` 这类注入会直接生效，因此这里同时校验形状与数值范围。
 * @param value 待校验的底色值
 * @returns `trim` 后的合法颜色文本；非字符串或形状不合法时为 undefined
 */
export function sanitizeEventBlockColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;

  const text = value.trim();

  if (COLOR_HEX_PATTERN.test(text)) return text;

  const rgb = COLOR_RGB_PATTERN.exec(text);
  if (rgb !== null && isWithinColorRange(rgb, [255, 255, 255])) return text;

  const hsl = COLOR_HSL_PATTERN.exec(text);
  if (hsl !== null && isWithinColorRange(hsl, [360, 100, 100])) return text;

  return undefined;
}

/**
 * 参数颜色校验：接受 `#RRGGBB` / `rgb()` / `rgba()`，拒绝 `#RRGGBBAA` 等带 Alpha 的 Hex；
 * 与只负责块底色的 `sanitizeEventBlockColor` 是两个用途，不得混用。
 * @param value 待校验的参数颜色
 * @returns `trim` 后的原样颜色文本；不合法时为 undefined
 */
export function validateEventParamColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;

  const text = value.trim();

  if (PARAM_COLOR_HEX_PATTERN.test(text)) return text;

  const rgb = PARAM_COLOR_RGB_PATTERN.exec(text);
  if (rgb !== null && isWithinColorRange(rgb, [255, 255, 255])) return text;

  const rgba = PARAM_COLOR_RGBA_PATTERN.exec(text);
  if (rgba !== null && isWithinColorRange(rgba, [255, 255, 255, 1]) && Number(rgba[4]) <= 1) return text;

  return undefined;
}

/**
 * 校验一个地图点值是否是坐标元组：长度 2 或 3，前两项必须是有限数，第三项存在时必须是非空字符串
 * @param value 待校验的点值
 * @returns 形状符合时为 true
 */
function isMapPointValue(value: unknown): boolean {
  if (!Array.isArray(value) || (value.length !== 2 && value.length !== 3)) return false;

  const x = value[0];
  const y = value[1];

  if (typeof x !== 'number' || typeof y !== 'number') return false;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (value.length === 3) return typeof value[2] === 'string' && value[2].length > 0;

  return true;
}

/**
 * 校验一个参数值是否符合参数实例：类型匹配且不含非有限数
 * @param param 参数实例
 * @param value 待校验的值
 * @returns 校验结果
 */
export function validateEventParamValue(param: IEventBlockParam, value: unknown): IEventValidationResult {
  if (value === undefined) return createValidationOk();
  if (hasNonFiniteNumber(value)) return createValidationFailure('参数值不得为 NaN / Infinity');

  switch (param.kind) {
    case BlockParamKind.Input:
    case BlockParamKind.MultiLineInput:
    case BlockParamKind.Code:
    case BlockParamKind.MultiLineCode:
    case BlockParamKind.Color:
    case BlockParamKind.Select:
      return typeof value === 'string' ? createValidationOk() : createValidationFailure('参数应为字符串');
    case BlockParamKind.Checkbox:
      return typeof value === 'boolean' ? createValidationOk() : createValidationFailure('参数应为布尔值');
    case BlockParamKind.MultiSelect:
      if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
        return createValidationFailure('多选参数应为字符串数组');
      }

      return createValidationOk();
    case BlockParamKind.SubBlock:
      if (!Array.isArray(value) || !value.every((item) => isEventBlockNodeLike(item))) {
        return createValidationFailure('子块参数应为积木节点数组');
      }

      return createValidationOk();
    case BlockParamKind.Point:
      return isMapPointValue(value) ? createValidationOk() : createValidationFailure('坐标参数应为 [x, y] 元组');
    case BlockParamKind.MultiPoint:
      if (!Array.isArray(value) || !value.every((item) => isMapPointValue(item))) {
        return createValidationFailure('多点参数应为坐标元组数组');
      }

      return createValidationOk();
    default:
      return createValidationOk();
  }
}
