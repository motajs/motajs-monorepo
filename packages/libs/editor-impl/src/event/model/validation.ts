import { EVENT_INTERNAL_ID_PREFIX } from '../constants';
import { BlockParamKind, IEventBlockParamSchema } from '../types';

// 事件 id、触发器与参数值的可读校验：全部返回 { ok, reason }，不抛异常、不写模型。

/** `#rgb` / `#rrggbb` 颜色字面量的形状 */
const COLOR_HEX_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** `rgb(r, g, b)` 颜色字面量的形状，分量允许两侧空格 */
const COLOR_RGB_PATTERN = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/;

/** `hsl(h, s%, l%)` 颜色字面量的形状，分量允许两侧空格 */
const COLOR_HSL_PATTERN = /^hsl\(\s*(\d{1,3})\s*,\s*(\d{1,3})%\s*,\s*(\d{1,3})%\s*\)$/;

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
 * 校验一个参数值是否符合 schema：类型匹配且不含非有限数
 * @param param 参数说明书
 * @param value 待校验的值
 * @returns 校验结果
 */
export function validateEventParamValue(param: IEventBlockParamSchema, value: unknown): IEventValidationResult {
  if (value === undefined) return createValidationOk();
  if (hasNonFiniteNumber(value)) return createValidationFailure('参数值不得为 NaN / Infinity');

  switch (param.kind) {
    case BlockParamKind.Bool:
      return typeof value === 'boolean' ? createValidationOk() : createValidationFailure('参数应为布尔值');
    case BlockParamKind.Enum: {
      if (typeof value !== 'string') return createValidationFailure('参数应为枚举字符串');

      const options = param.options;
      if (options !== undefined && !options.some((option) => option.value === value)) {
        return createValidationFailure('参数值不在候选清单里');
      }

      return createValidationOk();
    }
    case BlockParamKind.Number:
      return typeof value === 'number' ? createValidationOk() : createValidationFailure('参数应为数字');
    case BlockParamKind.Text:
    case BlockParamKind.Code:
    case BlockParamKind.Asset:
    case BlockParamKind.EventRef:
    case BlockParamKind.Color:
      return typeof value === 'string' ? createValidationOk() : createValidationFailure('参数应为字符串');
    case BlockParamKind.Point:
      if (!isRecord(value) || typeof value.x !== 'number' || typeof value.y !== 'number') {
        return createValidationFailure('坐标参数应为含 x / y 数字的对象');
      }

      return createValidationOk();
    case BlockParamKind.EventRefList:
      if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
        return createValidationFailure('事件引用列表应为字符串数组');
      }

      return createValidationOk();
    case BlockParamKind.MultiSelect:
      if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
        return createValidationFailure('多选参数应为字符串数组');
      }

      return createValidationOk();
    default:
      return createValidationOk();
  }
}
