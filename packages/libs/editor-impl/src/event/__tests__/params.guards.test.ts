import { describe, expect, it } from 'vitest';
import {
  CheckboxParam,
  CodeParam,
  ColorParam,
  DividerParam,
  InputParam,
  isCheckboxParam,
  isCodeParam,
  isColorParam,
  isDividerParam,
  isInputParam,
  isKnownParamKind,
  isLineBreakParam,
  isMultiLineCodeParam,
  isMultiLineInputParam,
  isMultiPointParam,
  isMultiSelectParam,
  isMutableEventParamKind,
  isPointParam,
  isSelectParam,
  isSubBlockParam,
  isTextParam,
  LineBreakParam,
  MultiLineCodeParam,
  MultiLineInputParam,
  MultiPointParam,
  MultiSelectParam,
  PointParam,
  resolveEventParamStorageIndex,
  SelectParam,
  SubBlockParam,
  TextParam,
} from '../params';
import { BlockParamKind, EventParamOptionsFunction, IEventBlockParam } from '../types';

type ParamGuard = (param: IEventBlockParam) => boolean;

interface IGuardCase {
  readonly param: IEventBlockParam;
  readonly guard: ParamGuard;
}

const options: EventParamOptionsFunction = () => [{ value: 'alpha', label: 'Alpha' }];

describe('参数类型守卫与存储下标换算', () => {
  // 每个类只被自己的守卫命中，其余 13 个守卫都返回 false
  it('14 个守卫与 14 个参数类一一对应', () => {
    const cases: readonly IGuardCase[] = [
      { param: new TextParam('说明文字'), guard: isTextParam },
      { param: new DividerParam(), guard: isDividerParam },
      { param: new LineBreakParam(), guard: isLineBreakParam },
      { param: new InputParam(), guard: isInputParam },
      { param: new MultiLineInputParam(), guard: isMultiLineInputParam },
      { param: new CodeParam(), guard: isCodeParam },
      { param: new MultiLineCodeParam(), guard: isMultiLineCodeParam },
      { param: new CheckboxParam(), guard: isCheckboxParam },
      { param: new ColorParam(), guard: isColorParam },
      { param: new SelectParam({ options }), guard: isSelectParam },
      { param: new MultiSelectParam({ options }), guard: isMultiSelectParam },
      { param: new SubBlockParam(), guard: isSubBlockParam },
      { param: new PointParam(), guard: isPointParam },
      { param: new MultiPointParam(), guard: isMultiPointParam },
    ];

    expect(cases).toHaveLength(14);

    for (const current of cases) {
      for (const other of cases) {
        expect(other.guard(current.param)).toBe(other === current);
      }
    }
  });

  // isKnownParamKind 对 14 个成员为真、对未知值为假
  it('isKnownParamKind 只认 14 个已知成员', () => {
    const kinds: readonly BlockParamKind[] = [
      BlockParamKind.Text,
      BlockParamKind.Divider,
      BlockParamKind.LineBreak,
      BlockParamKind.Input,
      BlockParamKind.MultiLineInput,
      BlockParamKind.Code,
      BlockParamKind.MultiLineCode,
      BlockParamKind.Checkbox,
      BlockParamKind.Color,
      BlockParamKind.Select,
      BlockParamKind.MultiSelect,
      BlockParamKind.SubBlock,
      BlockParamKind.Point,
      BlockParamKind.MultiPoint,
    ];

    expect(kinds).toHaveLength(14);

    for (const kind of kinds) expect(isKnownParamKind(kind)).toBe(true);

    expect(isKnownParamKind(999 as BlockParamKind)).toBe(false);
  });

  // isMutableEventParamKind 只把 3 个不变成员判为 false
  it('isMutableEventParamKind 只对 3 个不变成员返回 false', () => {
    const immutableKinds: readonly BlockParamKind[] = [
      BlockParamKind.Text,
      BlockParamKind.Divider,
      BlockParamKind.LineBreak,
    ];
    const mutableKinds: readonly BlockParamKind[] = [
      BlockParamKind.Input,
      BlockParamKind.MultiLineInput,
      BlockParamKind.Code,
      BlockParamKind.MultiLineCode,
      BlockParamKind.Checkbox,
      BlockParamKind.Color,
      BlockParamKind.Select,
      BlockParamKind.MultiSelect,
      BlockParamKind.SubBlock,
      BlockParamKind.Point,
      BlockParamKind.MultiPoint,
    ];

    expect(immutableKinds).toHaveLength(3);
    expect(mutableKinds).toHaveLength(11);

    for (const kind of immutableKinds) expect(isMutableEventParamKind(kind)).toBe(false);
    for (const kind of mutableKinds) expect(isMutableEventParamKind(kind)).toBe(true);
  });

  // 完整参数下标换算成「只数可变参数」的数据下标
  it('resolveEventParamStorageIndex 在混合列表里给出正确数据下标', () => {
    const params: readonly IEventBlockParam[] = [
      new TextParam('a'),
      new InputParam(),
      new DividerParam(),
      new CodeParam(),
      new SubBlockParam(),
    ];

    expect(resolveEventParamStorageIndex(params, 0)).toBeUndefined();
    expect(resolveEventParamStorageIndex(params, 1)).toBe(0);
    expect(resolveEventParamStorageIndex(params, 2)).toBeUndefined();
    expect(resolveEventParamStorageIndex(params, 3)).toBe(1);
    expect(resolveEventParamStorageIndex(params, 4)).toBe(2);
    expect(resolveEventParamStorageIndex(params, 5)).toBeUndefined();
    expect(resolveEventParamStorageIndex(params, -1)).toBeUndefined();
    expect(resolveEventParamStorageIndex([], 0)).toBeUndefined();
  });
});
