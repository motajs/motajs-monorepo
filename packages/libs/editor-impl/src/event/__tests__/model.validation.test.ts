import { EVENT_INTERNAL_ID_PREFIX } from '../constants';
import { describe, expect, it } from 'vitest';
import {
  CheckboxParam,
  InputParam,
  MultiPointParam,
  MultiSelectParam,
  PointParam,
  SelectParam,
  SubBlockParam,
} from '../params';
import {
  sanitizeEventBlockColor,
  validateEventId,
  validateEventParamColor,
  validateEventParamValue,
  validateEventTrigger,
} from '../model/validation';

describe('validateEventId', () => {
  it('空事件 id 被拒绝', () => {
    expect(validateEventId('').ok).toBe(false);
  });

  it('含空白的事件 id 被拒绝', () => {
    expect(validateEventId('bad id').ok).toBe(false);
  });

  it('以 @internal 开头的事件 id 被拒绝', () => {
    expect(validateEventId(`${EVENT_INTERNAL_ID_PREFIX}/demo`).ok).toBe(false);
  });

  it('与现有 id 重复的事件 id 被拒绝', () => {
    expect(validateEventId('custom-1', ['custom-1', 'custom-2']).ok).toBe(false);
  });

  it('合法事件 id 通过', () => {
    const result = validateEventId('custom-1', ['custom-2']);

    expect(result.ok).toBe(true);
    expect(result.reason).toBeNull();
  });
});

describe('validateEventTrigger', () => {
  it('空触发器与含空白触发器被拒绝', () => {
    expect(validateEventTrigger('').ok).toBe(false);
    expect(validateEventTrigger('on enter').ok).toBe(false);
  });

  it('合法触发器通过', () => {
    expect(validateEventTrigger('on-enter').ok).toBe(true);
  });
});

describe('validateEventParamValue', () => {
  it('单行输入接受字符串并拒绝非字符串', () => {
    const param = new InputParam();

    expect(validateEventParamValue(param, 'abc').ok).toBe(true);
    expect(validateEventParamValue(param, 3).ok).toBe(false);
  });

  it('非有限数被拒绝', () => {
    expect(validateEventParamValue(new InputParam(), Number.NaN).ok).toBe(false);
    expect(validateEventParamValue(new PointParam(), [Number.POSITIVE_INFINITY, 0]).ok).toBe(false);
  });

  it('复选框接受布尔并拒绝字符串', () => {
    const param = new CheckboxParam();

    expect(validateEventParamValue(param, true).ok).toBe(true);
    expect(validateEventParamValue(param, 'true').ok).toBe(false);
  });

  it('单选接受字符串', () => {
    const param = new SelectParam({ options: () => [] });

    expect(validateEventParamValue(param, 'opt').ok).toBe(true);
    expect(validateEventParamValue(param, ['opt']).ok).toBe(false);
  });

  it('多选接受字符串数组并拒绝混合数组', () => {
    const param = new MultiSelectParam({ options: () => [] });

    expect(validateEventParamValue(param, ['a', 'b']).ok).toBe(true);
    expect(validateEventParamValue(param, ['a', 1]).ok).toBe(false);
  });

  it('地图单点接受 [x, y] 元组并拒绝对象', () => {
    const param = new PointParam();

    expect(validateEventParamValue(param, [1, 2]).ok).toBe(true);
    expect(validateEventParamValue(param, [1, 2, 'floor']).ok).toBe(true);
    expect(validateEventParamValue(param, { x: 1, y: 2 }).ok).toBe(false);
    expect(validateEventParamValue(param, [1]).ok).toBe(false);
  });

  it('地图多点接受元组数组', () => {
    const param = new MultiPointParam();

    expect(
      validateEventParamValue(param, [
        [1, 2],
        [3, 4],
      ]).ok,
    ).toBe(true);
    expect(validateEventParamValue(param, [[1, 2], [3]]).ok).toBe(false);
  });

  it('子块接受节点数组', () => {
    const param = new SubBlockParam();

    expect(validateEventParamValue(param, [{ type: 'data.text', params: ['a'] }]).ok).toBe(true);
    expect(validateEventParamValue(param, [{ type: 'data.text' }]).ok).toBe(false);
  });

  it('undefined 视为可选缺值通过', () => {
    expect(validateEventParamValue(new InputParam(), undefined).ok).toBe(true);
  });
});

describe('sanitizeEventBlockColor', () => {
  it('放行十六进制、rgb 与 hsl 字面量', () => {
    expect(sanitizeEventBlockColor('#abc')).toBe('#abc');
    expect(sanitizeEventBlockColor('#aabbcc')).toBe('#aabbcc');
    expect(sanitizeEventBlockColor('rgb(1, 2, 3)')).toBe('rgb(1, 2, 3)');
    expect(sanitizeEventBlockColor('hsl(120, 50%, 50%)')).toBe('hsl(120, 50%, 50%)');
    expect(sanitizeEventBlockColor('  #aabbcc  ')).toBe('#aabbcc');
  });

  it('拒绝注入形态、错误位数、越界分量与非字符串', () => {
    expect(sanitizeEventBlockColor('red; background:url(x)')).toBeUndefined();
    expect(sanitizeEventBlockColor('#abcd')).toBeUndefined();
    expect(sanitizeEventBlockColor('rgb(300,0,0)')).toBeUndefined();
    expect(sanitizeEventBlockColor('hsl(400, 10%, 10%)')).toBeUndefined();
    expect(sanitizeEventBlockColor(42)).toBeUndefined();
    expect(sanitizeEventBlockColor(undefined)).toBeUndefined();
  });
});

describe('validateEventParamColor', () => {
  it('接受 #RRGGBB / rgb() / rgba() 并原样保留', () => {
    expect(validateEventParamColor('#aabbcc')).toBe('#aabbcc');
    expect(validateEventParamColor('rgb(1, 2, 3)')).toBe('rgb(1, 2, 3)');
    expect(validateEventParamColor('rgba(1, 2, 3, 0.5)')).toBe('rgba(1, 2, 3, 0.5)');
    expect(validateEventParamColor('  #aabbcc  ')).toBe('#aabbcc');
  });

  it('拒绝带 Alpha 的 Hex 与三位缩写', () => {
    expect(validateEventParamColor('#aabbccdd')).toBeUndefined();
    expect(validateEventParamColor('#abcd')).toBeUndefined();
    expect(validateEventParamColor('#abc')).toBeUndefined();
  });

  it('拒绝越界分量、hsl 与非字符串', () => {
    expect(validateEventParamColor('rgb(300, 0, 0)')).toBeUndefined();
    expect(validateEventParamColor('rgba(1, 2, 3, 2)')).toBeUndefined();
    expect(validateEventParamColor('hsl(120, 50%, 50%)')).toBeUndefined();
    expect(validateEventParamColor(42)).toBeUndefined();
    expect(validateEventParamColor(undefined)).toBeUndefined();
  });
});
