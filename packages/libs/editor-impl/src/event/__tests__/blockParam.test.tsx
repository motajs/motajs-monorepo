import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlockParam, resolveColorParamValue } from '../components/BlockParam';
import {
  CheckboxParam,
  CodeParam,
  ColorParam,
  InputParam,
  MultiLineCodeParam,
  MultiLineInputParam,
  MultiPointParam,
  MultiSelectParam,
  PointParam,
  SelectParam,
} from '../params';
import { IBlockParamProps, IEventBlockParam, IEventBlockParamOption, EventColorFormat } from '../types';

configure({ testIdAttribute: 'data-test-id' });

// 参数控件测试：唯一分派按 kind + 类型守卫；输入类失焦 / 回车提交、值没变不提交、可选参数清空写 undefined；
// 多行控件有行数上限与内部滚动；代码双击打开弹层；复选框提交布尔值；颜色按格式原样提交。

afterEach((): void => {
  cleanup();
});

/**
 * 造一份参数控件入参
 * @param param 参数实例
 * @param value 当前值
 * @param onChange 提交回调
 * @returns 参数 props
 */
function createProps(
  param: IEventBlockParam,
  value: unknown,
  onChange: (next: unknown) => void = vi.fn(),
): IBlockParamProps {
  return { path: '0', param, paramIndex: 0, value, onChange };
}

describe('单行输入', () => {
  // 单行输入常显为输入框，当前值直接写在框里
  it('渲染当前值', () => {
    render(<BlockParam {...createProps(new InputParam({ defaultValue: '' }), '旧值')} />);

    const input = screen.getByRole<HTMLInputElement>('textbox');

    expect(input.value).toBe('旧值');
  });

  // 回车提交新值，且值没变时不提交
  it('回车提交、值没变不提交', () => {
    const onChange = vi.fn();

    render(<BlockParam {...createProps(new InputParam({ defaultValue: '' }), '旧值', onChange)} />);

    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: '新值' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('新值');

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  // 失焦也提交，值没变不重复提交
  it('失焦提交', () => {
    const onChange = vi.fn();

    render(<BlockParam {...createProps(new InputParam({ defaultValue: '' }), '旧值', onChange)} />);

    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: '改后' } });
    fireEvent.blur(input);

    expect(onChange).toHaveBeenCalledWith('改后');

    fireEvent.blur(input);

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  // 可选参数（无 defaultValue）清空时提交 undefined，绝不写空字符串
  it('可选参数清空提交 undefined', () => {
    const onChange = vi.fn();

    render(<BlockParam {...createProps(new InputParam(), '有值', onChange)} />);

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '' } });
    fireEvent.blur(screen.getByRole('textbox'));

    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  // 带默认值的参数清空时提交空字符串
  it('带默认值的参数清空提交空字符串', () => {
    const onChange = vi.fn();

    render(<BlockParam {...createProps(new InputParam({ defaultValue: 'x' }), '有值', onChange)} />);

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '' } });
    fireEvent.blur(screen.getByRole('textbox'));

    expect(onChange).toHaveBeenCalledWith('');
  });

  // 内容里的换行显示成可见符号，提交时还原为换行
  it('换行显示成符号、提交时还原', () => {
    const onChange = vi.fn();

    render(<BlockParam {...createProps(new InputParam({ defaultValue: '' }), 'a\nb', onChange)} />);

    const input = screen.getByRole<HTMLInputElement>('textbox');

    expect(input.value).toBe('a↵b');

    fireEvent.change(input, { target: { value: 'c↵d' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledWith('c\nd');
  });

  // 双击打开文本编辑器，确认后写回完整文本
  it('双击打开文本编辑器', () => {
    const onChange = vi.fn();

    render(<BlockParam {...createProps(new InputParam({ defaultValue: '' }), 'a', onChange)} />);

    fireEvent.doubleClick(screen.getByRole('textbox'));

    const area = screen.getByTestId('event-code-input') as HTMLTextAreaElement;

    fireEvent.change(area, { target: { value: 'b' } });
    fireEvent.click(screen.getByTestId('event-code-confirm'));

    expect(onChange).toHaveBeenCalledWith('b');
  });
});

describe('多行输入与代码', () => {
  // 多行输入渲染 textarea，默认行数不超过 3，内容行数少时按内容行数
  it('多行输入按内容行数显示且不超过最高行数', () => {
    const { rerender } = render(<BlockParam {...createProps(new MultiLineInputParam({ defaultValue: '' }), 'a')} />);

    expect(screen.getByRole<HTMLTextAreaElement>('textbox').rows).toBe(1);

    rerender(<BlockParam {...createProps(new MultiLineInputParam({ defaultValue: '' }), 'a\nb\nc\nd\ne')} />);

    expect(screen.getByRole<HTMLTextAreaElement>('textbox').rows).toBe(3);
  });

  // 多行输入失焦提交整段文本
  it('多行输入失焦提交', () => {
    const onChange = vi.fn();

    render(<BlockParam {...createProps(new MultiLineInputParam({ defaultValue: '' }), 'a', onChange)} />);

    const area = screen.getByRole('textbox');

    fireEvent.change(area, { target: { value: 'a\nb' } });
    fireEvent.blur(area);

    expect(onChange).toHaveBeenCalledWith('a\nb');
  });

  // 可选多行参数清空提交 undefined
  it('可选多行输入清空提交 undefined', () => {
    const onChange = vi.fn();

    render(<BlockParam {...createProps(new MultiLineInputParam(), 'a', onChange)} />);

    const area = screen.getByRole('textbox');

    fireEvent.change(area, { target: { value: '' } });
    fireEvent.blur(area);

    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  // 单行代码回车提交，双击打开弹层确认
  it('单行代码回车提交、双击弹层写回', () => {
    const onChange = vi.fn();

    render(<BlockParam {...createProps(new CodeParam({ defaultValue: '' }), 'a();', onChange)} />);

    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: 'b();' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledWith('b();');

    fireEvent.doubleClick(input);
    fireEvent.change(screen.getByTestId('event-code-input'), { target: { value: 'c();' } });
    fireEvent.click(screen.getByTestId('event-code-confirm'));

    expect(onChange).toHaveBeenLastCalledWith('c();');
  });

  // 多行代码渲染 textarea 并按内容行数控制高度
  it('多行代码渲染 textarea', () => {
    render(
      <BlockParam {...createProps(new MultiLineCodeParam({ defaultValue: '', maxLines: 5 }), 'a\nb\nc\nd\ne\nf')} />,
    );

    const area = screen.getByRole<HTMLTextAreaElement>('textbox');

    expect(area.rows).toBe(5);
  });
});

describe('复选框', () => {
  // 勾选即提交布尔值
  it('勾选提交布尔值', () => {
    const onChange = vi.fn();

    render(<BlockParam {...createProps(new CheckboxParam({ defaultValue: false }), false, onChange)} />);

    fireEvent.click(within(screen.getByTestId('event-block-param-0-0')).getByRole('checkbox'));

    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe('颜色参数', () => {
  // Hex 格式写 #RRGGBB，RGB 格式写 rgb/rgba
  it('按格式返回颜色字符串', () => {
    const color = {
      toHexString: (): string => '#00ff00',
      toRgbString: (): string => 'rgba(0, 255, 0, 0.5)',
    };

    expect(resolveColorParamValue(color, EventColorFormat.Hex)).toBe('#00ff00');
    expect(resolveColorParamValue(color, EventColorFormat.Rgb)).toBe('rgba(0, 255, 0, 0.5)');
  });

  // 颜色控件受控显示当前值，格式只有 Hex / RGB 两档
  it('颜色控件显示当前值与两档格式', () => {
    const { container } = render(
      <BlockParam {...createProps(new ColorParam({ defaultValue: '#00ff00' }), '#00ff00')} />,
    );

    const control = screen.getByTestId('event-param-color-0-0');
    const items = Array.from(control.querySelectorAll('.ant-segmented-item'));

    expect((control.textContent ?? '').toUpperCase()).toContain('#00FF00');
    expect(items.map((item): string => item.textContent ?? '')).toEqual(['Hex', 'RGB']);
    expect(container.querySelectorAll('.ant-color-picker-trigger')).toHaveLength(1);
  });
});

/**
 * 造一份指定数量的候选项清单
 * @param count 选项数量
 * @returns 值 `v<i>`、显示文本 `标签<i>` 的候选项
 */
function createOptionList(count: number): IEventBlockParamOption[] {
  return Array.from({ length: count }, (_, index) => ({ value: `v${index}`, label: `标签${index}` }));
}

describe('选择类参数', () => {
  // 单选候选项只由 param.options(request, provider) 取得，请求带块类型、参数下标与行路径
  it('单选选项由 options 函数按请求取得', async () => {
    const options = vi.fn((): readonly IEventBlockParamOption[] => [{ value: 'a', label: '甲' }]);
    const param = new SelectParam({ options, defaultValue: 'a' });
    const props: IBlockParamProps = { ...createProps(param, 'a'), blockType: 'demo.pick' };

    render(<BlockParam {...props} />);

    await waitFor((): void => {
      expect(options).toHaveBeenCalled();
    });
    expect(options).toHaveBeenCalledWith(
      { blockType: 'demo.pick', paramIndex: 0, path: '0' },
      expect.objectContaining({ load: expect.any(Function) }),
    );
  });

  // 选项不超过阈值时用下拉，选中项同时显示文本与浅灰值
  it('选项不超过阈值时用下拉并显示文本与值', async () => {
    const param = new SelectParam({ options: () => createOptionList(2), defaultValue: 'v0' });

    render(<BlockParam {...createProps(param, 'v0')} />);

    await waitFor((): void => {
      expect(screen.getByRole('combobox')).not.toBeNull();
    });

    const root = screen.getByTestId('event-block-param-0-0');

    expect(root.querySelector('.ant-select')).not.toBeNull();
    expect(root.textContent).toContain('标签0');
    expect(root.textContent).toContain('v0');
    expect(screen.queryByTestId('event-param-select-open-0-0')).toBeNull();
  });

  // 下拉里输入列表外的值会出现「采用」候选，选中即提交原始输入
  it('下拉可搜索并可采用列表外的值', async () => {
    const param = new SelectParam({ options: () => createOptionList(2), defaultValue: 'v0' });
    const onChange = vi.fn();

    render(<BlockParam {...createProps(param, 'v0', onChange)} />);

    const combobox = await screen.findByRole('combobox');

    fireEvent.mouseDown(combobox);
    fireEvent.change(combobox, { target: { value: 'zzz' } });

    const adopt = await screen.findByText('使用「zzz」');

    fireEvent.click(adopt);

    expect(onChange).toHaveBeenCalledWith('zzz');
  });

  // 选项超过阈值时块上只有入口按钮，点击打开对话框
  it('选项超过阈值时用入口按钮打开对话框', async () => {
    const param = new SelectParam({ options: () => createOptionList(21), defaultValue: 'v0' });

    render(<BlockParam {...createProps(param, 'v0')} />);

    const open = await screen.findByTestId('event-param-select-open-0-0');

    expect(screen.queryByRole('combobox')).toBeNull();

    fireEvent.click(open);

    expect(screen.getByTestId('event-select-dialog')).not.toBeNull();
  });

  // 对话框输入框可按值或显示文本过滤，列表外内容可直接采用，点确定才写回
  it('单选对话框可过滤、可采用列表外值、确定才写', async () => {
    const param = new SelectParam({ options: () => createOptionList(21), defaultValue: 'v0' });
    const onChange = vi.fn();

    render(<BlockParam {...createProps(param, 'v0', onChange)} />);
    fireEvent.click(await screen.findByTestId('event-param-select-open-0-0'));

    const filter = screen.getByTestId('event-select-filter');

    // 按值过滤
    fireEvent.change(filter, { target: { value: 'v5' } });

    expect(screen.getByText('标签5')).not.toBeNull();

    // 按显示文本过滤
    fireEvent.change(filter, { target: { value: '标签7' } });

    expect(screen.getByText('标签7')).not.toBeNull();

    // 列表外内容可直接采用
    fireEvent.change(filter, { target: { value: 'zzz' } });
    fireEvent.click(screen.getByTestId('event-select-adopt'));
    fireEvent.click(screen.getByTestId('event-select-confirm'));

    expect(onChange).toHaveBeenCalledWith('zzz');
  });

  // 单选对话框取消不写
  it('单选对话框取消不写', async () => {
    const param = new SelectParam({ options: () => createOptionList(21), defaultValue: 'v0' });
    const onChange = vi.fn();

    render(<BlockParam {...createProps(param, 'v0', onChange)} />);
    fireEvent.click(await screen.findByTestId('event-param-select-open-0-0'));
    fireEvent.click(screen.getByTestId('event-select-cancel'));

    expect(onChange).not.toHaveBeenCalled();
  });

  // 多选块上只有一个按钮，对话框只过滤、不允许手动加值，确定提交字符串数组
  it('多选只有一个按钮，对话框只过滤不加值，确定提交数组', async () => {
    const param = new MultiSelectParam({ options: () => createOptionList(3), defaultValue: [] });
    const onChange = vi.fn();

    render(<BlockParam {...createProps(param, [], onChange)} />);

    const open = await screen.findByTestId('event-param-multiselect-open-0-0');

    expect(screen.queryByRole('combobox')).toBeNull();

    fireEvent.click(open);

    expect(screen.getByTestId('event-multiselect-dialog')).not.toBeNull();

    // 输入框只过滤：过滤到空时既没有勾选项，也没有「采用」入口
    fireEvent.change(screen.getByTestId('event-select-filter'), { target: { value: 'zzz' } });

    expect(screen.queryByTestId('event-select-adopt')).toBeNull();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);

    // 过滤到「标签1」后勾选并确定，提交值是字符串数组
    fireEvent.change(screen.getByTestId('event-select-filter'), { target: { value: '标签1' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByTestId('event-multiselect-confirm'));

    expect(onChange).toHaveBeenCalledWith(['v1']);
  });

  // 多选对话框取消不写
  it('多选对话框取消不写', async () => {
    const param = new MultiSelectParam({ options: () => createOptionList(3), defaultValue: [] });
    const onChange = vi.fn();

    render(<BlockParam {...createProps(param, [], onChange)} />);
    fireEvent.click(await screen.findByTestId('event-param-multiselect-open-0-0'));
    fireEvent.click(screen.getByTestId('event-multiselect-cancel'));

    expect(onChange).not.toHaveBeenCalled();
  });

  // 异步选项先显示加载态，返回后显示候选项
  it('异步选项先加载再显示', async () => {
    let resolveOptions: (value: readonly IEventBlockParamOption[]) => void = (): void => {};
    const pending = new Promise<readonly IEventBlockParamOption[]>((resolve): void => {
      resolveOptions = resolve;
    });
    const param = new SelectParam({ options: () => pending });
    const { container } = render(<BlockParam {...createProps(param, undefined)} />);

    expect(container.querySelector('.ant-select-disabled')).not.toBeNull();

    await act(async (): Promise<void> => {
      resolveOptions([{ value: 'a', label: '甲' }]);
      await pending;
    });
    await waitFor((): void => {
      expect(container.querySelector('.ant-select-disabled')).toBeNull();
    });
  });

  // 选项函数失败时按无选项降级并禁用，不抛错
  it('异步选项失败按无选项降级并禁用', async () => {
    const param = new SelectParam({ options: () => Promise.reject(new Error('取选项失败')) });
    const { container } = render(<BlockParam {...createProps(param, undefined)} />);

    await act(async (): Promise<void> => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.querySelector('.ant-select-disabled')).not.toBeNull();
    expect(screen.queryByRole('option')).toBeNull();
  });

  // provider 缺席时用空返回占位：依赖 provider.load 的选项函数按无选项降级并禁用
  it('provider 缺席时按无选项降级并禁用', async () => {
    const param = new SelectParam({
      options: async (request, provider) => provider.load(request),
    });
    const { container } = render(<BlockParam {...createProps(param, undefined)} />);

    await act(async (): Promise<void> => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.querySelector('.ant-select-disabled')).not.toBeNull();
  });
});

describe('地图点参数', () => {
  // 单点在块上显示坐标；点击打开内建棋盘格对话框，不再请求宿主选点能力
  it('单点显示坐标，点击打开内建对话框且不调用宿主选点', () => {
    const onPickPoint = vi.fn();

    render(<BlockParam {...createProps(new PointParam(), [1, 2])} onPickPoint={onPickPoint} />);

    const control = screen.getByRole<HTMLInputElement>('textbox');

    expect(control.value).toBe('(1, 2)');

    fireEvent.click(control);

    expect(screen.getByTestId('event-map-point-board')).not.toBeNull();
    expect(onPickPoint).not.toHaveBeenCalled();
  });

  // 多点只显示数量摘要；点击打开同一个内建对话框，也不调用宿主选点
  it('多点显示数量，点击打开内建对话框且不调用宿主选点', () => {
    const onPickPoint = vi.fn();

    render(
      <BlockParam
        {...createProps(new MultiPointParam(), [
          [1, 2],
          [3, 4],
        ])}
        onPickPoint={onPickPoint}
      />,
    );

    const control = screen.getByRole<HTMLInputElement>('textbox');

    expect(control.value).toBe('2 个点');

    fireEvent.click(control);

    expect(screen.getByTestId('event-map-point-board')).not.toBeNull();
    expect(onPickPoint).not.toHaveBeenCalled();
  });

  // 非法元组不参与显示：NaN 分量按未设置处理
  it('非法点值按未设置显示', () => {
    render(<BlockParam {...createProps(new PointParam(), [Number.NaN, 2])} />);

    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('(未设置)');
  });
});

describe('user-select 白名单', () => {
  // 真实输入控件带可选白名单类，恢复 user-select: text
  it('单行输入、颜色与单选控件带可选白名单类', async () => {
    const inputView = render(<BlockParam {...createProps(new InputParam({ defaultValue: '' }), 'x')} />);

    expect(screen.getByRole('textbox').className).toContain('eevent-text-selectable');

    inputView.unmount();

    render(<BlockParam {...createProps(new ColorParam({ defaultValue: '#000000' }), '#000000')} />);

    expect(screen.getByTestId('event-param-color-0-0').className).toContain('eevent-text-selectable');

    cleanup();

    const param = new SelectParam({ options: () => createOptionList(2), defaultValue: 'v0' });

    render(<BlockParam {...createProps(param, 'v0')} />);
    await waitFor((): void => {
      expect(screen.getByTestId('event-param-select-0-0')).not.toBeNull();
    });

    expect(screen.getByTestId('event-param-select-0-0').className).toContain('eevent-text-selectable');
  });
});
