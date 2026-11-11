import { cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CodeToolbar } from '../components/CodeToolbar';
import { CodePanelMode, ICodeToolbarProps } from '../types';

configure({ testIdAttribute: 'data-test-id' });

// 代码面板工具栏的组件测试：七项顺序、三个按钮的禁用条件、六项常用命令（含禁用项仍渲染）、
// 外观浮层的两个控件与字号越界回退，以及注入源模式的模式标记。

/** 工具栏默认 props：文件源模式、干净、可格式化与可执行命令 */
function createProps(overrides: Partial<ICodeToolbarProps> = {}): ICodeToolbarProps {
  return {
    mode: CodePanelMode.FileSource,
    path: 'src/content/item.ts',
    dirty: false,
    saving: false,
    canSave: false,
    canFormat: true,
    canRunAction: true,
    readOnly: false,
    fontSize: 14,
    bold: false,
    onSave: vi.fn(),
    onFormat: vi.fn(),
    onRunAction: vi.fn(),
    onChangeFontSize: vi.fn(),
    onChangeBold: vi.fn(),
    ...overrides,
  };
}

/**
 * 渲染工具栏并返回容器
 * @param overrides 覆盖默认 props 的字段
 * @returns 渲染结果
 */
function renderToolbar(overrides: Partial<ICodeToolbarProps> = {}) {
  return render(createElement(CodeToolbar, createProps(overrides)));
}

/**
 * 取工具栏内所有 data-test-id 的顺序
 * @param element 查询范围
 * @returns test id 数组
 */
function testIdsIn(element: Element): string[] {
  return Array.from(element.querySelectorAll('[data-test-id]')).map((node) => node.getAttribute('data-test-id') ?? '');
}

/**
 * 取外观浮层里的字号输入框：test id 可能落在 InputNumber 根节点或内部 input 上
 * @returns 原生 input 元素
 */
function fontSizeInput(): HTMLInputElement {
  const element = screen.getByTestId('code-font-size');

  if (element instanceof HTMLInputElement) return element;

  const inner = element.querySelector('input');

  if (inner === null) throw new Error('font size input not found');

  return inner;
}

// 每个用例结束后卸载已挂载的组件，避免弹层在用例之间累积
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('代码面板工具栏', () => {
  // 文件源模式：保存 / 格式化 / 常用命令 / 路径 / 未保存 / 外观，顺序固定
  it('文件源模式按顺序渲染七项', () => {
    renderToolbar({ dirty: true });

    expect(testIdsIn(screen.getByTestId('code-toolbar'))).toEqual([
      'code-save',
      'code-format',
      'code-commands',
      'code-path',
      'code-unsaved',
      'code-appearance',
    ]);
    expect(screen.getByTestId('code-path').getAttribute('title')).toBe('src/content/item.ts');
  });

  // 保存：不可保存时禁用并把原因放 title；保存中显示「保存中…」
  it('保存按钮按可用性与保存状态切换', () => {
    const props = createProps({ saveDisabledReason: '没有需要保存的改动。' });

    renderToolbar(props);

    const button = screen.getByTestId('code-save') as HTMLButtonElement;

    expect(button.disabled).toBe(true);
    expect(button.getAttribute('title')).toBe('没有需要保存的改动。');

    cleanup();
    renderToolbar({ saving: true, canSave: false });

    expect(screen.getByTestId('code-save').textContent).toContain('保存中…');
  });

  // 格式化：不可格式化时禁用并给「纯文本无法格式化。」；可用时点击回调
  it('格式化按钮按可用性禁用并给出原因', () => {
    const props = createProps({ canFormat: false, formatDisabledReason: '纯文本无法格式化。' });

    renderToolbar(props);

    const button = screen.getByTestId('code-format') as HTMLButtonElement;

    expect(button.disabled).toBe(true);
    expect(button.getAttribute('title')).toBe('纯文本无法格式化。');

    cleanup();
    const enabled = createProps();

    renderToolbar(enabled);
    fireEvent.click(screen.getByTestId('code-format'));
    expect(enabled.onFormat).toHaveBeenCalledTimes(1);
  });

  // 常用命令：菜单固定六项；不可执行时六项仍渲染为禁用，可执行时点击项按 key 分发 Monaco 动作
  it('常用命令固定六项且禁用项仍渲染', async () => {
    const disabled = createProps({ canRunAction: false });

    render(createElement(CodeToolbar, disabled));
    fireEvent.click(screen.getByTestId('code-commands'));
    await waitFor(() => expect(screen.getByTestId('code-command-comment')).toBeTruthy());

    const ids = screen.getAllByTestId(/^code-command-/).map((node) => node.getAttribute('data-test-id') ?? '');

    expect(ids).toEqual([
      'code-command-comment',
      'code-command-definition',
      'code-command-rename',
      'code-command-find',
      'code-command-replace',
      'code-command-fold',
    ]);

    for (const id of ids) {
      expect(screen.getByTestId(id).closest('.ant-dropdown-menu-item')?.getAttribute('aria-disabled')).toBe('true');
    }

    cleanup();

    const enabled = createProps();

    render(createElement(CodeToolbar, enabled));
    fireEvent.click(screen.getByTestId('code-commands'));
    await waitFor(() => expect(screen.getByTestId('code-command-comment')).toBeTruthy());
    fireEvent.click(screen.getByTestId('code-command-comment'));
    expect(enabled.onRunAction).toHaveBeenCalledWith('editor.action.commentLine');
  });

  // 外观浮层：字号输入与加粗勾选立即回调；越界字号不提交，失焦后回到上一合法值
  it('外观浮层两个控件立即生效且非法字号回退', async () => {
    const props = createProps();

    renderToolbar(props);
    fireEvent.click(screen.getByTestId('code-appearance'));
    await waitFor(() => expect(screen.getByTestId('code-font-size')).toBeTruthy());

    fireEvent.change(fontSizeInput(), { target: { value: '16' } });
    expect(props.onChangeFontSize).toHaveBeenCalledWith(16);

    fireEvent.change(fontSizeInput(), { target: { value: '99' } });
    expect(props.onChangeFontSize).toHaveBeenCalledTimes(1);

    fireEvent.blur(fontSizeInput());
    await waitFor(() => {
      expect(fontSizeInput().value).toBe('14');
    });
    expect(props.onChangeFontSize).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('code-font-bold'));
    expect(props.onChangeBold).toHaveBeenCalledWith(true);
  });

  // 注入源模式：没有路径标签，改为模式标记；只读时标记为「只读」
  it('注入源模式用模式标记替换路径标签', () => {
    renderToolbar({ mode: CodePanelMode.FragmentSource, path: undefined });

    expect(screen.queryByTestId('code-path')).toBeNull();
    expect(screen.getByTestId('code-mode').textContent).toBe('片段编辑');

    cleanup();
    renderToolbar({ mode: CodePanelMode.FragmentSource, path: undefined, readOnly: true });

    expect(screen.getByTestId('code-mode').textContent).toBe('只读');
  });
});
