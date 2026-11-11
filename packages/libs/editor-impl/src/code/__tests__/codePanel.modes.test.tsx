import { EditorCore } from '@motajs/editor-core';
import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ICodeFragmentOpenRequest } from '../../react/types';
import { createCodePanelType } from '../codePanelType';
import { createCodeHarness, FakeFileSystem } from './fixtures';

// 注入源模式的保存 / 只读 / 关闭与片段范围测试：外壳与文件系统是真实实现，只有 Monaco 是替身。
// 本文件按任务分段：保存端到端、关闭信号与新开标签、片段范围 marker 与检查模型隔离。

const captured = vi.hoisted(() => ({ editorOptions: undefined as Record<string, unknown> | undefined }));

vi.mock('@motajs/react-monaco-editor', async () => {
  const actual = await import('./fakeMonaco');

  return {
    ...actual,
    MonacoEditor: (props: Parameters<typeof actual.MonacoEditor>[0]) => {
      captured.editorOptions = props.options;

      return createElement(actual.MonacoEditor, props);
    },
  };
});

configure({ testIdAttribute: 'data-test-id' });

interface IFragmentHarness {
  /** 已初始化的编辑器核心 */
  readonly core: EditorCore;

  /** 承载注入源面板的标签标识 */
  readonly tabId: string;
}

/**
 * 等待 React 异步队列跑完
 * @returns 无返回值的 Promise
 */
async function flush(): Promise<void> {
  await act(async (): Promise<void> => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

/**
 * 装配外壳并打开一个注入源标签
 * @param request 注入源打开请求
 * @returns 外壳与标签标识
 */
async function openFragment(request: ICodeFragmentOpenRequest): Promise<IFragmentHarness> {
  const core = await createCodeHarness(new FakeFileSystem());

  core.shellSystem.registerPanelType(createCodePanelType({}));

  const tabId = core.shellSystem.listTabs()[0].id;

  await core.shellSystem.openPanelInTab(tabId, 'code', { fragment: request });
  render(createElement(core.shellSystem.render()));
  await flush();
  await screen.findByTestId('code-editor');

  return { core, tabId };
}

/**
 * 取编辑器当前文本
 * @returns 编辑器输入框里的文本
 */
function currentEditorText(): string {
  return (screen.getByTestId('code-editor-input') as HTMLTextAreaElement).value;
}

/**
 * 在编辑器里输入一份新文本
 * @param value 新的整份文本
 * @returns 无返回值的 Promise
 */
async function changeText(value: string): Promise<void> {
  const input = screen.getByTestId('code-editor-input') as HTMLTextAreaElement;

  await act(async (): Promise<void> => {
    fireEvent.change(input, { target: { value } });
  });
}

// 每个用例结束后卸载已挂载的组件并还原替身，避免 DOM 累积与跨用例污染
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('代码面板注入源模式：保存', () => {
  // 打开片段：没有左栏与文件浏览器，模式标记为「片段编辑」，编辑器初值是片段文本
  it('打开片段后只有 Monaco 且模式标记为片段编辑', async () => {
    const onSave = vi.fn(async (_text: string): Promise<void> => {});

    await openFragment({
      title: 'item200',
      content: 'export const item200 = 1;',
      language: 'typescript',
      extension: 'ts',
      wrapper: { prefix: '{\n', suffix: '\n}' },
      onSave,
    });

    expect(screen.getByTestId('code-panel')).toBeTruthy();
    expect(screen.queryByTestId('code-browser')).toBeNull();
    expect(screen.queryByTestId('code-side')).toBeNull();
    expect(screen.getByTestId('code-mode').textContent).toBe('片段编辑');
    expect(currentEditorText()).toBe('export const item200 = 1;');
  });

  // 改一处再点保存：onSave 只收到可见片段文本（不含包裹前缀 / 后缀），成功后未保存标记消失
  it('保存只把可见片段交给 onSave', async () => {
    const onSave = vi.fn(async (_text: string): Promise<void> => {});

    await openFragment({
      title: 'item200',
      content: 'export const item200 = 1;',
      language: 'typescript',
      extension: 'ts',
      wrapper: { prefix: '{\n', suffix: '\n}' },
      onSave,
    });

    await changeText('export const item200 = 2;');

    expect(screen.getByTestId('code-unsaved')).toBeTruthy();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-save'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('code-notice').textContent).toBe('已保存');
    });

    expect(screen.queryByTestId('code-unsaved')).toBeNull();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toBe('export const item200 = 2;');
    expect(onSave.mock.calls[0][0]).not.toContain('{\n');
    expect(onSave.mock.calls[0][0]).not.toContain('\n}');
  });

  // 保存失败：通知行红字显示原因，内容与未保存标记都保留，标签不关闭
  it('保存失败时保留内容与标签', async () => {
    const onSave = vi.fn(async (_text: string): Promise<void> => {
      throw new Error('远程只读');
    });

    const harness = await openFragment({
      title: 'item200',
      content: 'export const item200 = 1;',
      language: 'typescript',
      extension: 'ts',
      onSave,
    });

    await changeText('export const item200 = 2;');

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-save'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('code-notice').textContent).toBe('保存失败：远程只读');
    });

    expect(screen.getByTestId('code-notice').getAttribute('data-state')).toBe('error');
    expect(screen.getByTestId('code-unsaved')).toBeTruthy();
    expect(currentEditorText()).toBe('export const item200 = 2;');
    expect(harness.core.shellSystem.listTabs().length).toBe(1);
  });

  // 空片段是合法的：编辑器为空，Ctrl+S 保存时 onSave 收到空字符串
  it('空片段可以保存空字符串', async () => {
    const onSave = vi.fn(async (_text: string): Promise<void> => {});

    await openFragment({ title: 'empty', content: '', language: 'typescript', extension: 'ts', onSave });

    expect(currentEditorText()).toBe('');

    await act(async (): Promise<void> => {
      fireEvent.keyDown(screen.getByTestId('code-panel'), { key: 's', ctrlKey: true });
    });

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });

    expect(onSave.mock.calls[0][0]).toBe('');
  });
});
