import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlockParam, resolveColorParamValue } from '../components/BlockParam';
import {
  CheckboxParam,
  CodeParam,
  ColorParam,
  InputParam,
  MultiLineCodeParam,
  MultiLineInputParam,
} from '../params';
import { IBlockParamProps, IEventBlockParam, EventColorFormat } from '../types';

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
function createProps(param: IEventBlockParam, value: unknown, onChange: (next: unknown) => void = vi.fn()): IBlockParamProps {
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
    render(<BlockParam {...createProps(new MultiLineCodeParam({ defaultValue: '', maxLines: 5 }), 'a\nb\nc\nd\ne\nf')} />);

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
    const { container } = render(<BlockParam {...createProps(new ColorParam({ defaultValue: '#00ff00' }), '#00ff00')} />);

    const control = screen.getByTestId('event-param-color-0-0');
    const items = Array.from(control.querySelectorAll('.ant-segmented-item'));

    expect((control.textContent ?? '').toUpperCase()).toContain('#00FF00');
    expect(items.map((item): string => item.textContent ?? '')).toEqual(['Hex', 'RGB']);
    expect(container.querySelectorAll('.ant-color-picker-trigger')).toHaveLength(1);
  });
});
