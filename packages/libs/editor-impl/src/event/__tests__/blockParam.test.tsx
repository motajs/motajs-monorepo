import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlockParam, resolveColorParamValue } from '../components/BlockParam';
import { EVENT_PARAM_DEFAULT_WIDTH } from '../constants';
import { BlockParamKind, IEventBlockParamOption, IEventParamOptionsProvider } from '../types';

configure({ testIdAttribute: 'data-test-id' });

// 参数控件测试：标签常显、定宽与夹取、文本 / 数字提交守卫、双击编辑、颜色写回、异步多选三态。
// 每例直接构造 IBlockParamProps，不经过 BlockTree；provider 用 vi.fn 返回可控 Promise。

afterEach((): void => {
  cleanup();
});

describe('参数标签与宽度', () => {
  // 标签常显，且参数值是一个可编辑的文本框
  it('标签常显且文本参数是输入框', () => {
    render(
      <BlockParam
        path="0"
        param={{ id: 'text', kind: BlockParamKind.Text, label: '文本' }}
        value="旧值"
        onChange={vi.fn()}
      />,
    );

    const param = screen.getByTestId('event-block-param-0-text');

    expect(param.textContent).toContain('文本');
    expect(within(param).getByRole('textbox')).not.toBeNull();
  });

  // 未配宽度时用参数种类的默认表（Number 为 64）
  it('未配宽度时取默认宽度表', () => {
    const { container } = render(
      <BlockParam path="0" param={{ id: 'count', kind: BlockParamKind.Number }} value={1} onChange={vi.fn()} />,
    );

    expect(container.querySelector<HTMLElement>('.eevent-param-control')?.style.width).toBe('64px');
  });

  // schema 宽度夹在 40..600 之间，合法值原样使用
  it('schema 宽度被夹在上下限之间', () => {
    const { container, rerender } = render(
      <BlockParam
        path="0"
        param={{ id: 'count', kind: BlockParamKind.Number, width: 300 }}
        value={1}
        onChange={vi.fn()}
      />,
    );

    expect(container.querySelector<HTMLElement>('.eevent-param-control')?.style.width).toBe('300px');

    rerender(
      <BlockParam
        path="0"
        param={{ id: 'count', kind: BlockParamKind.Number, width: 5 }}
        value={1}
        onChange={vi.fn()}
      />,
    );
    expect(container.querySelector<HTMLElement>('.eevent-param-control')?.style.width).toBe('40px');

    rerender(
      <BlockParam
        path="0"
        param={{ id: 'count', kind: BlockParamKind.Number, width: 99999 }}
        value={1}
        onChange={vi.fn()}
      />,
    );
    expect(container.querySelector<HTMLElement>('.eevent-param-control')?.style.width).toBe('600px');
  });

  // 枚举与多选两个新种类的默认宽度键与枚举成员在同一计划内闭合
  it('新种类的默认宽度键齐备', () => {
    expect(EVENT_PARAM_DEFAULT_WIDTH[BlockParamKind.Color]).toBe(96);
    expect(EVENT_PARAM_DEFAULT_WIDTH[BlockParamKind.MultiSelect]).toBe(160);
  });
});

describe('文本与数字提交', () => {
  // Escape 不提交，随后 Enter 提交新值且只提交一次
  it('文本参数 Escape 不提交、Enter 提交', () => {
    const onChange = vi.fn();

    render(
      <BlockParam
        path="0"
        param={{ id: 'text', kind: BlockParamKind.Text, label: '文本' }}
        value="旧值"
        onChange={onChange}
      />,
    );

    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: '临时' } });
    fireEvent.keyDown(input, { key: 'Escape' });

    expect(onChange).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: '新值' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('新值');
  });

  // 有限数字提交为 number；非数字文本标记 data-invalid 且不写模型
  it('数字参数只提交有限值', () => {
    const onChange = vi.fn();

    render(<BlockParam path="0" param={{ id: 'count', kind: BlockParamKind.Number }} value={1} onChange={onChange} />);

    const input = screen.getByRole('spinbutton');

    fireEvent.change(input, { target: { value: '3' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledWith(3);
    expect(input.getAttribute('data-invalid')).toBeNull();
  });

  // 非数字文本不写模型，并在控件上留下 data-invalid 标记
  it('数字参数的非数字文本不写入模型', () => {
    const onChange = vi.fn();

    render(<BlockParam path="0" param={{ id: 'count', kind: BlockParamKind.Number }} value={1} onChange={onChange} />);

    const input = screen.getByRole('spinbutton');

    fireEvent.change(input, { target: { value: 'NaN' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(input.getAttribute('data-invalid')).toBe('true');
    expect(onChange).not.toHaveBeenCalled();
  });

  // 代码参数不必先双击：常显输入框直接改、Enter 即提交
  it('代码参数 inline 输入并 Enter 提交', () => {
    const onChange = vi.fn();

    render(
      <BlockParam
        path="0"
        param={{ id: 'body', kind: BlockParamKind.Code, label: '代码' }}
        value="a();"
        onChange={onChange}
      />,
    );

    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: 'b();' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('b();');
  });

  // inline 提交非法 JSON 不写模型，只在输入框上标 data-invalid
  it('JSON 参数 inline 输入非法文本不写入模型', () => {
    const onChange = vi.fn();

    render(
      <BlockParam
        path="0"
        param={{ id: 'payload', kind: BlockParamKind.Json, label: '数据' }}
        value={{ a: 1 }}
        onChange={onChange}
      />,
    );

    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: '{oops' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(input.getAttribute('data-invalid')).toBe('true');
    expect(onChange).not.toHaveBeenCalled();
  });

  // 多行值 inline 编辑只换首行，第 2 行起的原文原样保留
  it('多行值 inline 编辑只替换首行', () => {
    const onChange = vi.fn();

    render(
      <BlockParam
        path="0"
        param={{ id: 'body', kind: BlockParamKind.Code, label: '代码' }}
        value={'a();\nb();'}
        onChange={onChange}
      />,
    );

    const input = screen.getByRole('textbox');

    expect((input as HTMLInputElement).value).toBe('a();');

    fireEvent.change(input, { target: { value: 'c();' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('c();\nb();');
  });
});

describe('双击编辑', () => {
  // 代码参数双击打开弹层，确认后交出文本；未打开时不渲染任何按钮
  it('代码参数双击打开弹层并写回文本', () => {
    const onChange = vi.fn();

    render(
      <BlockParam
        path="0"
        param={{ id: 'body', kind: BlockParamKind.Code, label: '代码' }}
        value="a();"
        onChange={onChange}
      />,
    );

    expect(screen.queryByTestId('event-code-input')).toBeNull();

    fireEvent.doubleClick(screen.getByRole('textbox'));

    const area = screen.getByTestId('event-code-input') as HTMLTextAreaElement;

    expect(area.value).toBe('a();');

    fireEvent.change(area, { target: { value: 'b();' } });
    fireEvent.click(screen.getByTestId('event-code-confirm'));

    expect(onChange).toHaveBeenCalledWith('b();');
  });

  // JSON 双击后输入非法文本：显示可读错误、保持弹层打开且不写模型
  it('JSON 参数非法文本不写入模型', () => {
    const onChange = vi.fn();

    render(
      <BlockParam
        path="0"
        param={{ id: 'payload', kind: BlockParamKind.Json, label: '数据' }}
        value={{ a: 1 }}
        onChange={onChange}
      />,
    );

    fireEvent.doubleClick(screen.getByRole('textbox'));
    fireEvent.change(screen.getByTestId('event-code-input'), { target: { value: '{oops' } });
    fireEvent.click(screen.getByTestId('event-code-confirm'));

    expect(screen.getByTestId('event-json-param-error')).not.toBeNull();
    expect(screen.getByTestId('event-code-input')).not.toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  // 坐标参数双击调用选点，且不再渲染准星按钮
  it('坐标参数双击请求选点且没有准星按钮', () => {
    const onPickPoint = vi.fn();

    render(
      <BlockParam
        path="0"
        param={{ id: 'pos', kind: BlockParamKind.Point, label: '坐标' }}
        value={{ x: 1, y: 2 }}
        onChange={vi.fn()}
        onPickPoint={onPickPoint}
      />,
    );

    fireEvent.doubleClick(screen.getByRole('textbox'));

    expect(onPickPoint).toHaveBeenCalledTimes(1);
    expect(onPickPoint).toHaveBeenCalledWith('0', 'pos');
    expect(screen.queryByLabelText('选择坐标')).toBeNull();
  });

  // 界面上不出现「双击」提示文案
  it('界面不显示双击提示', () => {
    const { container } = render(
      <BlockParam
        path="0"
        param={{ id: 'text', kind: BlockParamKind.Text, label: '文本' }}
        value="旧值"
        onChange={vi.fn()}
      />,
    );

    expect(container.textContent ?? '').not.toContain('双击');
  });
});

describe('颜色参数', () => {
  // 写回值是确定性的十六进制文本，颜色控件拿到的受控值与之相同
  it('颜色值写成十六进制并由控件受控显示', () => {
    expect(resolveColorParamValue({ toHexString: (): string => '#00ff00' })).toBe('#00ff00');

    render(
      <BlockParam
        path="0"
        param={{ id: 'color', kind: BlockParamKind.Color, label: '颜色' }}
        value="#00ff00"
        onChange={vi.fn()}
      />,
    );

    const control = screen.getByTestId('event-param-color-0-color');

    expect((control.textContent ?? '').toUpperCase()).toContain('#00FF00');
  });

  // 取色拖动只更新本地预览，松手才写回一次（一次手势只产生一条撤销）
  it('取色拖动过程只预览，松手写回一次', async () => {
    const onChange = vi.fn();

    const { baseElement } = render(
      <BlockParam
        path="0"
        param={{ id: 'color', kind: BlockParamKind.Color, label: '颜色' }}
        value="#00ff00"
        onChange={onChange}
      />,
    );

    const trigger = baseElement.querySelector('.ant-color-picker-trigger');

    expect(trigger).not.toBeNull();

    fireEvent.click(trigger!);

    const panel = await waitFor((): HTMLElement => {
      const element = baseElement.querySelector<HTMLElement>('.ant-color-picker-select');

      expect(element).not.toBeNull();

      return element!;
    });

    const realRect = HTMLElement.prototype.getBoundingClientRect;

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement): DOMRect {
      if (this.classList.contains('ant-color-picker-select')) {
        return { x: 0, y: 0, width: 100, height: 100, top: 0, left: 0, right: 100, bottom: 100, toJSON: () => ({}) };
      }

      if (this.closest('.ant-color-picker-select') !== null) {
        return { x: 0, y: 0, width: 10, height: 10, top: 0, left: 0, right: 10, bottom: 10, toJSON: () => ({}) };
      }

      return realRect.call(this);
    });

    fireEvent.mouseDown(panel, { pageX: 20, pageY: 20 });
    fireEvent.mouseMove(baseElement, { pageX: 50, pageY: 50 });
    fireEvent.mouseMove(baseElement, { pageX: 60, pageY: 60 });

    expect(onChange).not.toHaveBeenCalled();

    fireEvent.mouseUp(baseElement);

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  // 这条用例是「只有两档格式 + 切换不写模型 + 显示随格式变化 + 写回仍是十六进制」的唯一行为判据，不要换回 grep。
  it('颜色格式只有 Hex / RGB 两档、切换不写模型', async () => {
    const onChange = vi.fn();

    const { baseElement } = render(
      <BlockParam
        path="0"
        param={{ id: 'color', kind: BlockParamKind.Color, label: '颜色' }}
        value="#00ff00"
        onChange={onChange}
      />,
    );

    const control = screen.getByTestId('event-param-color-0-color');
    const formatControl = screen.getByTestId('event-param-color-format-0-color');
    const items = Array.from(formatControl.querySelectorAll('.ant-segmented-item'));

    // 两档：多出 HSB 一项就会在这里失败
    expect(items.map((item): string => item.textContent ?? '')).toEqual(['Hex', 'RGB']);
    expect(control.querySelector('.ant-color-picker-trigger-text')?.textContent ?? '').toMatch(/^#[0-9A-F]{6}$/i);

    // 点 radio 而不是 label：点 label 在 jsdom 里不一定传导到 rc-segmented 的 onChange，那样「点击没生效」也会被判成通过
    fireEvent.click(items[1].querySelector('input.ant-segmented-item-input')!);

    expect(onChange).not.toHaveBeenCalled();
    expect(control.querySelector('.ant-color-picker-trigger-text')?.textContent ?? '').toMatch(/^rgb\(/i);

    fireEvent.click(items[0].querySelector('input.ant-segmented-item-input')!);

    expect(onChange).not.toHaveBeenCalled();
    expect(control.querySelector('.ant-color-picker-trigger-text')?.textContent ?? '').toBe('#00FF00');

    // 格式切到 RGB 后再取一次色：显示是 rgb，写回仍是十六进制
    fireEvent.click(items[1].querySelector('input.ant-segmented-item-input')!);

    const trigger = baseElement.querySelector('.ant-color-picker-trigger');

    expect(trigger).not.toBeNull();

    fireEvent.click(trigger!);

    const panel = await waitFor((): HTMLElement => {
      const element = baseElement.querySelector<HTMLElement>('.ant-color-picker-select');

      expect(element).not.toBeNull();

      return element!;
    });

    const realRect = HTMLElement.prototype.getBoundingClientRect;
    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ): DOMRect {
      if (this.classList.contains('ant-color-picker-select')) {
        return { x: 0, y: 0, width: 100, height: 100, top: 0, left: 0, right: 100, bottom: 100, toJSON: () => ({}) };
      }

      if (this.closest('.ant-color-picker-select') !== null) {
        return { x: 0, y: 0, width: 10, height: 10, top: 0, left: 0, right: 10, bottom: 10, toJSON: () => ({}) };
      }

      return realRect.call(this);
    });

    fireEvent.mouseDown(panel, { pageX: 20, pageY: 20 });
    fireEvent.mouseMove(baseElement, { pageX: 50, pageY: 50 });
    fireEvent.mouseMove(baseElement, { pageX: 60, pageY: 60 });
    fireEvent.mouseUp(baseElement);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(expect.stringMatching(/^#[0-9a-f]{6}$/i));

    rectSpy.mockRestore();
  });
});

describe('多选参数', () => {
  // 缺 provider 时控件禁用，并用 title 说明原因
  it('缺 provider 时禁用并说明原因', () => {
    render(
      <BlockParam
        path="0"
        param={{ id: 'tags', kind: BlockParamKind.MultiSelect, label: '标签', optionsSource: 'demo' }}
        value={[]}
        onChange={vi.fn()}
      />,
    );

    const control = screen.getByTestId('event-param-multiselect-0-tags');

    expect(control.getAttribute('title')).toContain('宿主未提供');
    expect(control.querySelector('.ant-select')?.className).toContain('ant-select-disabled');
  });

  // provider 成功后候选项进入下拉，选中即提交字符串数组
  it('provider 成功时出现候选并提交字符串数组', async () => {
    const options: readonly IEventBlockParamOption[] = [
      { value: 'a', label: '甲' },
      { value: 'b', label: '乙' },
    ];
    const load = vi.fn((): Promise<readonly IEventBlockParamOption[]> => Promise.resolve(options));
    const provider: IEventParamOptionsProvider = { load };
    const onChange = vi.fn();

    render(
      <BlockParam
        path="0"
        param={{ id: 'tags', kind: BlockParamKind.MultiSelect, label: '标签', optionsSource: 'demo' }}
        value={['a']}
        onChange={onChange}
        blockType="demo.tags"
        optionsProvider={provider}
      />,
    );

    expect(await screen.findByText('甲')).not.toBeNull();
    expect(load).toHaveBeenCalledWith({ blockType: 'demo.tags', paramId: 'tags', source: 'demo', path: '0' });

    const control = screen.getByTestId('event-param-multiselect-0-tags');

    fireEvent.mouseDown(within(control).getByRole('combobox'));
    fireEvent.click(await screen.findByTitle('乙'));

    expect(onChange).toHaveBeenCalledWith(['a', 'b']);
  });

  // provider 失败时降级为空候选并显示失败占位，不抛异常
  it('provider 失败时降级为空候选', async () => {
    const load = vi.fn((): Promise<readonly IEventBlockParamOption[]> => Promise.reject(new Error('boom')));
    const provider: IEventParamOptionsProvider = { load };

    expect(() =>
      render(
        <BlockParam
          path="0"
          param={{ id: 'tags', kind: BlockParamKind.MultiSelect, label: '标签', optionsSource: 'demo' }}
          value={[]}
          onChange={vi.fn()}
          optionsProvider={provider}
        />,
      ),
    ).not.toThrow();

    const control = screen.getByTestId('event-param-multiselect-0-tags');

    await waitFor((): void => {
      expect(control.textContent ?? '').toContain('选项加载失败。');
    });
  });

  // provider 同步抛错时不击穿渲染，降级为空候选并禁用
  it('provider 同步抛错时降级为禁用状态', async () => {
    const load = vi.fn((): Promise<readonly IEventBlockParamOption[]> => {
      throw new Error('sync boom');
    });
    const provider: IEventParamOptionsProvider = { load };

    expect(() =>
      render(
        <BlockParam
          path="0"
          param={{ id: 'tags', kind: BlockParamKind.MultiSelect, label: '标签', optionsSource: 'demo' }}
          value={[]}
          onChange={vi.fn()}
          optionsProvider={provider}
        />,
      ),
    ).not.toThrow();

    const control = screen.getByTestId('event-param-multiselect-0-tags');

    await waitFor((): void => {
      expect(control.getAttribute('title')).toContain('选项加载失败');
    });

    expect(control.querySelector('.ant-select')?.className).toContain('ant-select-disabled');
  });

  // 卸载后到达的选项结果被丢弃，不产生状态更新告警
  it('卸载后到达的选项结果被丢弃', async () => {
    let settle: (value: readonly IEventBlockParamOption[]) => void = () => {};
    const load = vi.fn(
      (): Promise<readonly IEventBlockParamOption[]> =>
        new Promise((resolve): void => {
          settle = resolve;
        }),
    );
    const provider: IEventParamOptionsProvider = { load };
    const errorSpy = vi.spyOn(console, 'error').mockImplementation((): void => {});

    const view = render(
      <BlockParam
        path="0"
        param={{ id: 'tags', kind: BlockParamKind.MultiSelect, label: '标签', optionsSource: 'demo' }}
        value={[]}
        onChange={vi.fn()}
        optionsProvider={provider}
      />,
    );

    view.unmount();
    settle([{ value: 'a', label: '甲' }]);
    await Promise.resolve();

    expect(errorSpy).not.toHaveBeenCalled();

    errorSpy.mockRestore();
  });
});
