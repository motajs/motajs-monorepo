import { describe, expect, it } from 'vitest';
import {
  CheckboxParam,
  CodeParam,
  ColorParam,
  DividerParam,
  InputParam,
  isTextParam,
  LineBreakParam,
  MultiLineCodeParam,
  MultiLineInputParam,
  MultiPointParam,
  MultiSelectParam,
  PointParam,
  SelectParam,
  SubBlockParam,
  TextParam,
} from '../params';
import { BlockParamKind, EventParamOptionsFunction, IEventBlockParam } from '../types';

const options: EventParamOptionsFunction = () => [{ value: 'alpha', label: 'Alpha' }];

describe('参数类构造与默认值', () => {
  // TextParam 的 kind / mutable / text / textColor 与类型守卫收窄
  it('TextParam 保留文字、默认无颜色，且可被 isTextParam 收窄', () => {
    const param: IEventBlockParam = new TextParam('说明文字');

    expect(param.kind).toBe(BlockParamKind.Text);
    expect(param.mutable).toBe(false);
    expect(isTextParam(param)).toBe(true);

    if (!isTextParam(param)) throw new Error('isTextParam 未收窄');

    expect(param.text).toBe('说明文字');
    expect(param.textColor).toBeUndefined();
  });

  // TextParam 在传入颜色时原样保留
  it('TextParam 保留显式文字颜色', () => {
    const param = new TextParam('说明文字', '#ff0000');

    expect(param.textColor).toBe('#ff0000');
  });

  // DividerParam 的 kind 与缺省 margin
  it('DividerParam 缺省左右 margin 为 0，并可覆盖', () => {
    const param = new DividerParam();

    expect(param.kind).toBe(BlockParamKind.Divider);
    expect(param.mutable).toBe(false);
    expect(param.marginLeft).toBe(0);
    expect(param.marginRight).toBe(0);

    const custom = new DividerParam({ marginLeft: 4, marginRight: 8 });

    expect(custom.marginLeft).toBe(4);
    expect(custom.marginRight).toBe(8);
  });

  // LineBreakParam 的 kind 与不变性质
  it('LineBreakParam 为不变参数且无额外配置', () => {
    const param = new LineBreakParam();

    expect(param.kind).toBe(BlockParamKind.LineBreak);
    expect(param.mutable).toBe(false);
  });

  // InputParam 的默认宽度与可选默认值
  it('InputParam 缺省宽度 240，默认值可省略', () => {
    const param = new InputParam();

    expect(param.kind).toBe(BlockParamKind.Input);
    expect(param.mutable).toBe(true);
    expect(param.width).toBe(240);
    expect(param.defaultValue).toBeUndefined();

    const custom = new InputParam({ width: 300, defaultValue: 'hero' });

    expect(custom.width).toBe(300);
    expect(custom.defaultValue).toBe('hero');
  });

  // MultiLineInputParam 的默认宽度与最高行数
  it('MultiLineInputParam 缺省宽度 240、最高 3 行', () => {
    const param = new MultiLineInputParam();

    expect(param.kind).toBe(BlockParamKind.MultiLineInput);
    expect(param.mutable).toBe(true);
    expect(param.width).toBe(240);
    expect(param.maxLines).toBe(3);
    expect(param.defaultValue).toBeUndefined();

    const custom = new MultiLineInputParam({ width: 320, maxLines: 6, defaultValue: '剧情' });

    expect(custom.width).toBe(320);
    expect(custom.maxLines).toBe(6);
    expect(custom.defaultValue).toBe('剧情');
  });

  // CodeParam 的默认宽度与可选默认值
  it('CodeParam 缺省宽度 240，默认值可省略', () => {
    const param = new CodeParam();

    expect(param.kind).toBe(BlockParamKind.Code);
    expect(param.mutable).toBe(true);
    expect(param.width).toBe(240);
    expect(param.defaultValue).toBeUndefined();
  });

  // MultiLineCodeParam 的默认宽度与最高行数
  it('MultiLineCodeParam 缺省宽度 240、最高 3 行', () => {
    const param = new MultiLineCodeParam({ defaultValue: '{ "a": 1 }' });

    expect(param.kind).toBe(BlockParamKind.MultiLineCode);
    expect(param.mutable).toBe(true);
    expect(param.width).toBe(240);
    expect(param.maxLines).toBe(3);
    expect(param.defaultValue).toBe('{ "a": 1 }');
  });

  // CheckboxParam 的默认值可省略或显式传入
  it('CheckboxParam 默认值可省略，也可显式传入布尔值', () => {
    const param = new CheckboxParam();

    expect(param.kind).toBe(BlockParamKind.Checkbox);
    expect(param.mutable).toBe(true);
    expect(param.defaultValue).toBeUndefined();

    const checked = new CheckboxParam({ defaultValue: true });

    expect(checked.defaultValue).toBe(true);
  });

  // ColorParam 的默认宽度与可选默认值
  it('ColorParam 缺省宽度 240，默认值可省略', () => {
    const param = new ColorParam({ defaultValue: 'rgb(1, 2, 3)' });

    expect(param.kind).toBe(BlockParamKind.Color);
    expect(param.mutable).toBe(true);
    expect(param.width).toBe(240);
    expect(param.defaultValue).toBe('rgb(1, 2, 3)');
  });

  // SelectParam 的必填 options 与默认宽度
  it('SelectParam 必填 options 函数，缺省宽度 240', () => {
    const param = new SelectParam({ options });

    expect(param.kind).toBe(BlockParamKind.Select);
    expect(param.mutable).toBe(true);
    expect(param.width).toBe(240);
    expect(param.options).toBe(options);
    expect(param.defaultValue).toBeUndefined();
  });

  // MultiSelectParam 的必填 options 与可选默认数组
  it('MultiSelectParam 必填 options 函数，默认值可省略', () => {
    const param = new MultiSelectParam({ options });

    expect(param.kind).toBe(BlockParamKind.MultiSelect);
    expect(param.mutable).toBe(true);
    expect(param.options).toBe(options);
    expect(param.defaultValue).toBeUndefined();

    const custom = new MultiSelectParam({ options, defaultValue: ['alpha'] });

    expect(custom.defaultValue).toEqual(['alpha']);
  });

  // SubBlockParam 的提示词与恒定空数组默认值
  it('SubBlockParam 保留提示词，默认值恒为空数组', () => {
    const param = new SubBlockParam();

    expect(param.kind).toBe(BlockParamKind.SubBlock);
    expect(param.mutable).toBe(true);
    expect(param.label).toBeUndefined();
    expect(param.defaultValue).toEqual([]);

    const custom = new SubBlockParam({ label: '那么' });

    expect(custom.label).toBe('那么');
    expect(custom.defaultValue).toEqual([]);
  });

  // PointParam 的 requiresFloorId 缺省与元组默认值
  it('PointParam 缺省不需要楼层 id，默认值可用二元组', () => {
    const param = new PointParam({ defaultValue: [3, 4] });

    expect(param.kind).toBe(BlockParamKind.Point);
    expect(param.mutable).toBe(true);
    expect(param.requiresFloorId).toBe(false);
    expect(param.defaultValue).toEqual([3, 4]);

    const withFloor = new PointParam({ requiresFloorId: true, defaultValue: [3, 4, 'floor-a'] });

    expect(withFloor.requiresFloorId).toBe(true);
    expect(withFloor.defaultValue).toEqual([3, 4, 'floor-a']);
  });

  // MultiPointParam 的 requiresFloorId 缺省与元组数组默认值
  it('MultiPointParam 缺省不需要楼层 id，默认值可用元组数组', () => {
    const param = new MultiPointParam();

    expect(param.kind).toBe(BlockParamKind.MultiPoint);
    expect(param.mutable).toBe(true);
    expect(param.requiresFloorId).toBe(false);
    expect(param.defaultValue).toBeUndefined();

    const custom = new MultiPointParam({
      defaultValue: [
        [1, 2],
        [3, 4],
      ],
    });

    expect(custom.defaultValue).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });
});
