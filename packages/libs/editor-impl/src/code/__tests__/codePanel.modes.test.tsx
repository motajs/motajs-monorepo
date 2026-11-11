import { EditorCore, IEditorPanelContext, IResource, IResourceIdentifier } from '@motajs/editor-core';
import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ICodeFragmentOpenRequest } from '../../react/types';
import { CodePanel } from '../codePanel';
import { createCodePanelType } from '../codePanelType';
import { codeModelUriOf } from '../monaco/language';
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

const fake = await import('./fakeMonaco');

/** 等待一次防抖 + worker 往返的时长 */
const DEBOUNCE_WAIT_MS = 450;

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

// 每个用例开始前清空 Monaco 替身的调用记录与预置诊断，避免跨用例串味
beforeEach(() => {
  vi.clearAllMocks();
  captured.editorOptions = undefined;
  fake.fakeWorker.reset();
});

// 每个用例结束后卸载已挂载的组件并还原替身，避免 DOM 累积与跨用例污染
afterEach(() => {
  cleanup();
  captured.editorOptions = undefined;
  vi.restoreAllMocks();
});

describe('代码面板注入源模式：保存', () => {
  // 打开片段：没有左栏与文件浏览器，模式标记为「片段编辑」，编辑器初值是片段文本
  it('打开片段后只有 Monaco 且模式标记为片段编辑', async () => {
    const onSave = vi.fn<(text: string) => Promise<void>>(async (): Promise<void> => {});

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
    const onSave = vi.fn<(text: string) => Promise<void>>(async (): Promise<void> => {});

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
    const onSave = vi.fn<(text: string) => Promise<void>>(async (): Promise<void> => {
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
    const onSave = vi.fn<(text: string) => Promise<void>>(async (): Promise<void> => {});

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

/**
 * 判断某个共享弹窗是否真的展示在屏幕上
 * @param testId 弹窗正文的 test id
 * @returns 弹窗正文存在且外层没有隐藏时为 true
 */
function isDialogOpen(testId: string): boolean {
  const element = screen.queryByTestId(testId);

  if (element === null) return false;

  const wrap = element.closest('.ant-modal-wrap');

  return wrap !== null && window.getComputedStyle(wrap).display !== 'none';
}

/** 常用命令下拉的六项 key */
const COMMAND_KEYS = ['comment', 'definition', 'rename', 'find', 'replace', 'fold'];

describe('代码面板注入源模式：只读与关闭信号', () => {
  // 没有 onSave：模式标记「只读」、Monaco readOnly、保存 / 格式化 / 常用命令项禁用、外观可用
  it('没有 onSave 时进入只读态', async () => {
    await openFragment({
      title: 'view',
      content: 'export const item200 = 1;',
      language: 'typescript',
      extension: 'ts',
    });

    expect(screen.getByTestId('code-mode').textContent).toBe('只读');
    expect(screen.getByTestId('code-save').hasAttribute('disabled')).toBe(true);
    expect(screen.getByTestId('code-format').hasAttribute('disabled')).toBe(true);
    expect(captured.editorOptions?.readOnly).toBe(true);

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-commands'));
    });

    await waitFor(() => expect(screen.getByTestId('code-command-comment')).toBeTruthy());

    for (const key of COMMAND_KEYS) {
      expect(
        screen.getByTestId(`code-command-${key}`).closest('.ant-dropdown-menu-item')?.getAttribute('aria-disabled'),
      ).toBe('true');
    }

    expect(screen.getByTestId('code-appearance').hasAttribute('disabled')).toBe(false);
  });

  // 干净状态点 ✕：不弹三态框，onRequestClose 返回 Discard，外壳投递 onDiscard 后 onCancel 恰好调用一次
  it('干净关闭回调 onCancel 一次且不调用 onSave', async () => {
    const onSave = vi.fn<(text: string) => Promise<void>>(async (): Promise<void> => {});
    const onCancel = vi.fn();
    const harness = await openFragment({
      title: 'item200',
      content: 'export const item200 = 1;',
      language: 'typescript',
      extension: 'ts',
      onSave,
      onCancel,
    });

    await act(async (): Promise<void> => {
      await harness.core.shellSystem.closeTab(harness.tabId);
    });

    expect(isDialogOpen('panel-close-dialog')).toBe(false);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
    expect(harness.core.shellSystem.listTabs().some((tab) => tab.id === harness.tabId)).toBe(false);
  });

  // 脏状态点 ✕ 选「不保存关闭」：标签立即关闭、无 toast、onCancel 一次、onSave 未调用
  it('不保存关闭回调 onCancel 一次且不调用 onSave', async () => {
    const onSave = vi.fn<(text: string) => Promise<void>>(async (): Promise<void> => {});
    const onCancel = vi.fn();
    const harness = await openFragment({
      title: 'item200',
      content: 'export const item200 = 1;',
      language: 'typescript',
      extension: 'ts',
      onSave,
      onCancel,
    });

    await changeText('export const item200 = 2;');

    let closing: Promise<void> = Promise.resolve();

    await act(async (): Promise<void> => {
      closing = harness.core.shellSystem.closeTab(harness.tabId);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(isDialogOpen('panel-close-dialog')).toBe(true);

    fireEvent.click(screen.getByTestId('panel-close-discard'));

    await act(async (): Promise<void> => {
      await closing;
    });

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
    expect(harness.core.shellSystem.listTabs().some((tab) => tab.id === harness.tabId)).toBe(false);
  });

  // 「保存并关闭」：先 onSave；成功才关闭，且不回调 onCancel
  it('保存并关闭成功后不回调 onCancel', async () => {
    const onSave = vi.fn<(text: string) => Promise<void>>(async (): Promise<void> => {});
    const onCancel = vi.fn();
    const harness = await openFragment({
      title: 'item200',
      content: 'export const item200 = 1;',
      language: 'typescript',
      extension: 'ts',
      onSave,
      onCancel,
    });

    await changeText('export const item200 = 2;');

    let closing: Promise<void> = Promise.resolve();

    await act(async (): Promise<void> => {
      closing = harness.core.shellSystem.closeTab(harness.tabId);
      await Promise.resolve();
      await Promise.resolve();
    });

    fireEvent.click(screen.getByTestId('panel-close-save'));

    await act(async (): Promise<void> => {
      await closing;
    });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toBe('export const item200 = 2;');
    expect(onCancel).not.toHaveBeenCalled();
    expect(harness.core.shellSystem.listTabs().some((tab) => tab.id === harness.tabId)).toBe(false);
  });

  // 「取消」：标签与内容不变，onCancel 未调用
  it('取消关闭后标签与内容都不变', async () => {
    const onSave = vi.fn<(text: string) => Promise<void>>(async (): Promise<void> => {});
    const onCancel = vi.fn();
    const harness = await openFragment({
      title: 'item200',
      content: 'export const item200 = 1;',
      language: 'typescript',
      extension: 'ts',
      onSave,
      onCancel,
    });

    await changeText('export const item200 = 2;');

    let closing: Promise<void> = Promise.resolve();

    await act(async (): Promise<void> => {
      closing = harness.core.shellSystem.closeTab(harness.tabId);
      await Promise.resolve();
      await Promise.resolve();
    });

    fireEvent.click(screen.getByTestId('panel-close-cancel'));

    await act(async (): Promise<void> => {
      await closing;
    });

    expect(harness.core.shellSystem.listTabs().length).toBe(1);
    expect(onCancel).not.toHaveBeenCalled();
    expect(currentEditorText()).toBe('export const item200 = 2;');
    expect(screen.getByTestId('code-unsaved')).toBeTruthy();
  });

  // 切走标签：注入源是显式保存模型，onSwitchOut 不调用 onSave
  it('切走标签不调用 onSave', async () => {
    const onSave = vi.fn<(text: string) => Promise<void>>(async (): Promise<void> => {});
    const onCancel = vi.fn();
    const harness = await openFragment({
      title: 'item200',
      content: 'export const item200 = 1;',
      language: 'typescript',
      extension: 'ts',
      onSave,
      onCancel,
    });

    await changeText('export const item200 = 2;');

    const otherTab = harness.core.shellSystem.openBlankTab();

    await act(async (): Promise<void> => {
      await harness.core.shellSystem.activateTab(otherTab);
    });

    expect(onSave).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
    expect(harness.core.shellSystem.listTabs().length).toBe(2);
  });
});

/**
 * 造一个把读写转给真实资源层的面板上下文
 * @param core 已初始化的编辑器核心
 * @returns 面板上下文
 */
function createContext(core: EditorCore): IEditorPanelContext {
  return {
    requestResource: (identifier: IResourceIdentifier): Promise<IResource | null> =>
      core.resourceSystem.requestResource(identifier),
    createResource: (identifier: IResourceIdentifier, content): Promise<IResource | null> =>
      core.resourceSystem.createResource(identifier, content),
    deleteResource: (identifier: IResourceIdentifier): Promise<void> => core.resourceSystem.deleteResource(identifier),
    moveResource: (source: IResourceIdentifier, destination: IResourceIdentifier): Promise<void> =>
      core.resourceSystem.moveResource(source, destination),
    listDirectory: (path: string) => core.resourceSystem.listDirectory(path),
    flushResource: (identifier: IResourceIdentifier): Promise<void> => core.resourceSystem.flushContent(identifier),
    discardPendingResource: (identifier: IResourceIdentifier): void =>
      core.resourceSystem.discardPendingContent(identifier),
    watchPendingChange: (listener) => core.resourceSystem.watchPendingChange(listener),
    focusResourceTab: (): boolean => false,
    reportResourcePaths: (): void => {},
    addUndoContext: (): void => {},
  };
}

/**
 * 直接装配一个已知实例 id 的注入源面板并渲染
 * @param request 注入源打开请求
 * @param instanceId 面板实例标识
 * @returns 被测面板
 */
async function createFragmentPanel(
  request: ICodeFragmentOpenRequest,
  instanceId: string = 'code-fragment-test',
): Promise<CodePanel> {
  const core = await createCodeHarness(new FakeFileSystem());
  const panel = new CodePanel({ context: createContext(core), instanceId }, {});

  panel.setFragment(request);
  await panel.initialize();
  render(createElement(panel.render()));
  await screen.findByTestId('code-editor');

  return panel;
}

/**
 * 等一段超过防抖时长的真实时间
 * @returns 无返回值的 Promise
 */
async function waitDebounce(): Promise<void> {
  await act(async (): Promise<void> => {
    await new Promise<void>((resolve): void => {
      setTimeout(resolve, DEBOUNCE_WAIT_MS);
    });
  });
}

describe('代码面板注入源模式：片段范围 marker', () => {
  // 有包裹模板：只发布落在片段范围内的 marker；检查模型与可见模型的 id / uri 都不同
  it('只显示片段范围内的 marker 且不改写可见模型', async () => {
    const prefix = 'export const item200 = ';
    const suffix = ';';
    const onSave = vi.fn<(text: string) => Promise<void>>(async (): Promise<void> => {});
    const scopeSpy = vi.spyOn(fake.MonacoModelScope.prototype, 'get');

    fake.fakeWorker.setDiagnostics([
      { start: 0, length: 6, messageText: 'prefix-error' },
      { start: prefix.length, length: 1, messageText: 'inside-error' },
      { start: prefix.length + 1, length: 1, messageText: 'suffix-error' },
    ]);

    await createFragmentPanel({
      title: 'item200',
      content: '1',
      language: 'typescript',
      extension: 'ts',
      wrapper: { prefix, suffix },
      onSave,
    });

    await waitDebounce();

    const calls = fake.monaco.editor.setModelMarkers.mock.calls;
    const last = calls[calls.length - 1];
    const visibleUri = codeModelUriOf('code-fragment-test', 'item200', 'ts');
    const checkUri = codeModelUriOf('code-fragment-test:check', 'item200', 'ts');

    expect(last[1]).toBe('motajs-code');
    expect(last[2].length).toBe(1);
    expect(last[2][0].message).toBe('inside-error');
    expect(last[0].uri).toBe(visibleUri);

    const descriptors = scopeSpy.mock.calls.map((call) => call[0]);
    const visible = descriptors.find((descriptor) => descriptor.id === 'code-fragment-test:fragment');
    const check = descriptors.find((descriptor) => descriptor.id === 'code-fragment-test:check');

    expect(visible?.uri).toBe(visibleUri);
    expect(check?.uri).toBe(checkUri);
    expect(check?.uri).not.toBe(visible?.uri);
    expect(currentEditorText()).toBe('1');

    // 改片段：检查模型同步更新，保存仍只交给 onSave 可见片段
    await changeText('2');
    await waitDebounce();

    const checkModel = scopeSpy.mock.results.find((_, index) => descriptors[index]?.id === 'code-fragment-test:check');

    expect(checkModel?.value.getValue()).toBe(`${prefix}2${suffix}`);

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-save'));
    });

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));

    expect(onSave.mock.calls[0][0]).toBe('2');
    expect(onSave.mock.calls[0][0]).not.toContain(prefix);
    expect(onSave.mock.calls[0][0]).not.toContain(suffix);
    expect(currentEditorText()).toBe('2');
  });

  // 无包裹模板：不请求 worker、不发 marker，只保留高亮
  it('没有包裹模板时不请求诊断', async () => {
    await createFragmentPanel({ title: 'plain', content: 'const a = 1;', language: 'typescript', extension: 'ts' });

    await waitDebounce();

    expect(fake.monaco.typescript.getTypeScriptWorker).not.toHaveBeenCalled();
    expect(fake.monaco.typescript.getJavaScriptWorker).not.toHaveBeenCalled();
    expect(fake.monaco.editor.setModelMarkers).not.toHaveBeenCalled();

    await changeText('const b = 2;');
    await waitDebounce();

    expect(fake.monaco.editor.setModelMarkers).not.toHaveBeenCalled();
  });
});
