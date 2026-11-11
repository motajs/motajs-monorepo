import { EditorCore, IEditorPanelContext, IResource, IResourceIdentifier } from '@motajs/editor-core';
import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CodePanel } from '../codePanel';
import { codeModelUriOf } from '../monaco/language';
import { createCodeHarness, FakeFileSystem } from './fixtures';

vi.mock('@motajs/react-monaco-editor', () => import('./fakeMonaco'));

// 面板诊断接线测试：防抖发布、保存放行、worker 失败降级、切换 / 释放清理、晚到结果丢弃，
// 以及初始化时一次性关掉全局 TypeScript 诊断适配器、配置 JSON / JSONC 诊断选项。
// Monaco 与文件系统都是替身，面板与资源层是真实实现。

const fake = await import('./fakeMonaco');

configure({ testIdAttribute: 'data-test-id' });

/** 第一个文件路径 */
const ITEM_PATH = 'src/content/item.ts';

/** 第一个文件文本 */
const ITEM_TEXT = 'export const item200 = 1;\n';

/** 第二个文件路径 */
const ENEMY_PATH = 'src/content/enemy.ts';

/** 第二个文件文本 */
const ENEMY_TEXT = 'export const enemy100 = 1;\n';

/** 等待一次防抖 + worker 往返的时长 */
const DEBOUNCE_WAIT_MS = 450;

interface IPanelHarness {
  /** 内存文件系统替身 */
  readonly fs: FakeFileSystem;

  /** 已初始化的编辑器核心 */
  readonly core: EditorCore;

  /** 被测代码面板 */
  readonly panel: CodePanel;
}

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
 * 装配核心与面板，打开一个文件并渲染面板根组件
 * @param fs 已预置文件的内存文件系统
 * @param path 要打开的文件路径
 * @returns 面板测试装置
 */
async function openPanel(fs: FakeFileSystem, path: string): Promise<IPanelHarness> {
  const core = await createCodeHarness(fs);
  const panel = new CodePanel({ context: createContext(core), instanceId: 'code-diagnostics-test' }, {});

  await panel.initialize();
  await panel.openFile(path);
  render(createElement(panel.render()));
  await screen.findByTestId('code-editor');

  return { fs, core, panel };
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

/**
 * 等待至少若干次 marker 发布
 * @param count 最少调用次数
 * @returns 无返回值的 Promise
 */
async function waitForMarkerCalls(count: number): Promise<void> {
  await waitFor(
    () => {
      expect(fake.monaco.editor.setModelMarkers.mock.calls.length).toBeGreaterThanOrEqual(count);
    },
    { timeout: 2000 },
  );
}

/**
 * 取 marker 发布调用
 * @returns 全部调用参数
 */
function markerCalls() {
  return fake.monaco.editor.setModelMarkers.mock.calls;
}

// 每个用例结束后卸载已挂载的组件，避免 DOM 在用例之间累积
afterEach(() => {
  cleanup();
});

describe('代码面板语法诊断', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fake.fakeWorker.reset();
  });

  // 内容变化后防抖发布一条语法 marker，owner 固定为 motajs-code
  it('内容变化后防抖发布语法 marker', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    fake.fakeWorker.setDiagnostics([{ start: 0, length: 5, messageText: 'syntax' }]);

    await openPanel(fs, ITEM_PATH);
    await waitForMarkerCalls(1);
    vi.clearAllMocks();

    await changeText('const b = ;\n');
    await waitDebounce();

    const calls = markerCalls();

    expect(calls.length).toBe(1);
    expect(calls[0][1]).toBe('motajs-code');
    expect(calls[0][2].length).toBe(1);
    expect(calls[0][2][0].message).toBe('syntax');
    expect(fake.fakeWorker.semanticCalls).toBe(0);
  });

  // 有语法 marker 时保存仍然成功，磁盘能读回新文本（D-15）
  it('有语法 marker 时仍然可以保存', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    fake.fakeWorker.setDiagnostics([{ start: 0, length: 5, messageText: 'syntax' }]);

    await openPanel(fs, ITEM_PATH);
    await waitForMarkerCalls(1);

    await changeText('const b = 2;\n');
    await waitDebounce();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-save'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('code-notice').textContent).toBe('已保存');
    });
    expect(await fs.readFile(ITEM_PATH)).toBe('const b = 2;\n');
  });

  // worker 抛错时降级为无 marker，编辑与保存都不受影响
  it('worker 失败时降级为无 marker 且不打断保存', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    fake.fakeWorker.fail();

    await openPanel(fs, ITEM_PATH);
    await waitForMarkerCalls(1);

    expect(markerCalls()[markerCalls().length - 1][2]).toEqual([]);

    await changeText('const b = 3;\n');
    await waitDebounce();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-save'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('code-notice').textContent).toBe('已保存');
    });
    expect(await fs.readFile(ITEM_PATH)).toBe('const b = 3;\n');
  });

  // 切换文件时先清旧模型 marker，并取消旧文件还没发的诊断
  it('切换文件时清空旧模型的 marker 并取消定时器', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    fs.seed(ENEMY_PATH, ENEMY_TEXT);
    fake.fakeWorker.setDiagnostics([{ start: 0, length: 5, messageText: 'syntax' }]);

    const harness = await openPanel(fs, ITEM_PATH);

    await waitForMarkerCalls(1);

    const itemModel = markerCalls()[0][0];

    vi.clearAllMocks();

    await act(async (): Promise<void> => {
      await harness.panel.openFile(ENEMY_PATH);
    });

    const clearCall = markerCalls().find((call) => call[0] === itemModel && call[2].length === 0);

    expect(clearCall).toBeTruthy();

    await waitDebounce();

    const itemCalls = markerCalls().filter((call) => call[0] === itemModel);

    expect(itemCalls.every((call) => call[2].length === 0)).toBe(true);
  });

  // 连续输入只发一次诊断
  it('连续输入只发布一次诊断', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    fake.fakeWorker.setDiagnostics([{ start: 0, length: 5, messageText: 'syntax' }]);

    await openPanel(fs, ITEM_PATH);
    await waitForMarkerCalls(1);
    vi.clearAllMocks();

    await changeText('const a = 1;\n');
    await changeText('const ab = 1;\n');
    await changeText('const abc = 1;\n');
    await waitDebounce();

    expect(fake.monaco.editor.setModelMarkers).toHaveBeenCalledTimes(1);
  });

  // 晚到的旧结果不覆盖新模型：切换后旧模型只收到清空调用
  it('切换文件后晚到的诊断结果被丢弃', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    fs.seed(ENEMY_PATH, ENEMY_TEXT);
    fake.fakeWorker.setDiagnostics([{ start: 0, length: 5, messageText: 'late' }]);
    fake.fakeWorker.hold();

    const harness = await openPanel(fs, ITEM_PATH);

    // 首次诊断的 worker 往返被挂起，此时还没有任何 marker 发布
    await waitDebounce();

    await act(async (): Promise<void> => {
      await harness.panel.openFile(ENEMY_PATH);
    });

    fake.fakeWorker.release();
    await waitDebounce();

    const itemUri = codeModelUriOf('code-diagnostics-test', ITEM_PATH, 'ts');
    const itemCalls = markerCalls().filter((call) => call[0].uri === itemUri);

    // 切换时清空过旧模型 marker；释放后晚到的结果不得再往旧模型上写 marker
    expect(itemCalls.length).toBeGreaterThan(0);
    expect(itemCalls.every((call) => call[2].length === 0)).toBe(true);
  });

  // dispose 后不再发布任何 marker
  it('释放面板后不再发布 marker', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    fake.fakeWorker.setDiagnostics([{ start: 0, length: 5, messageText: 'syntax' }]);

    const harness = await openPanel(fs, ITEM_PATH);

    await waitForMarkerCalls(1);
    vi.clearAllMocks();

    await act(async (): Promise<void> => {
      await harness.panel.dispose();
    });

    const countAfterDispose = markerCalls().length;

    await waitDebounce();

    expect(markerCalls().length).toBe(countAfterDispose);
  });

  // json / plaintext 不请求 worker，只清空 marker
  it('json 文件不请求 worker', async () => {
    const fs = new FakeFileSystem();

    fs.seed('src/content/data.json', '{ "a": 1 }\n');
    await openPanel(fs, 'src/content/data.json');
    await waitForMarkerCalls(1);

    expect(fake.monaco.typescript.getTypeScriptWorker).not.toHaveBeenCalled();
    expect(fake.monaco.typescript.getJavaScriptWorker).not.toHaveBeenCalled();
    expect(markerCalls()[markerCalls().length - 1][2]).toEqual([]);
  });

  // typescript 走 TS worker、javascript 走 JS worker
  it('按语言选择 TypeScript / JavaScript worker', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    fs.seed('src/content/script.js', 'const a = 1;\n');

    const harness = await openPanel(fs, ITEM_PATH);

    await waitForMarkerCalls(1);
    expect(fake.monaco.typescript.getTypeScriptWorker).toHaveBeenCalled();

    await act(async (): Promise<void> => {
      await harness.panel.openFile('src/content/script.js');
    });
    await waitDebounce();

    expect(fake.monaco.typescript.getJavaScriptWorker).toHaveBeenCalled();
  });

  // initialize 只关一次全局 TS 诊断适配器，且从不触碰旧编辑器的 JavaScript 诊断默认值
  it('initialize 一次性关掉全局 TypeScript 诊断适配器', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const core = await createCodeHarness(fs);
    const panel = new CodePanel({ context: createContext(core), instanceId: 'code-diag-config-test' }, {});

    await panel.initialize();
    await panel.initialize();

    expect(fake.monaco.typescript.typescriptDefaults.setDiagnosticsOptions).toHaveBeenCalledTimes(1);
    expect(fake.monaco.typescript.typescriptDefaults.setDiagnosticsOptions).toHaveBeenCalledWith({
      noSyntaxValidation: true,
      noSemanticValidation: true,
      noSuggestionDiagnostics: true,
    });
  });

  // initialize 一次性配置 JSON 诊断选项：允许注释与尾逗号、不做 schema 校验
  it('initialize 一次性放行 JSONC 注释与尾逗号', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const core = await createCodeHarness(fs);
    const panel = new CodePanel({ context: createContext(core), instanceId: 'code-json-config-test' }, {});

    await panel.initialize();
    await panel.initialize();

    expect(fake.jsonDefaults.setDiagnosticsOptions).toHaveBeenCalledTimes(1);
    expect(fake.jsonDefaults.setDiagnosticsOptions).toHaveBeenCalledWith(
      expect.objectContaining({
        validate: true,
        allowComments: true,
        comments: 'ignore',
        trailingCommas: 'ignore',
        schemas: [],
        enableSchemaRequest: false,
        schemaRequest: 'ignore',
        schemaValidation: 'ignore',
      }),
    );
  });

  // 带注释与尾逗号的 jsonc 可以编辑并保存（保存门禁是解析而不是 marker）
  it('jsonc 注释与尾逗号不阻止保存', async () => {
    const fs = new FakeFileSystem();
    const jsoncText = '{\n  // note\n  "a": 1,\n}\n';

    fs.seed('src/content/data.jsonc', jsoncText);
    await openPanel(fs, 'src/content/data.jsonc');
    await waitForMarkerCalls(1);

    await changeText('{\n  // note\n  "a": 2,\n}\n');

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-save'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('code-notice').textContent).toBe('已保存');
    });
    expect(await fs.readFile('src/content/data.jsonc')).toBe('{\n  // note\n  "a": 2,\n}\n');
  });
});
