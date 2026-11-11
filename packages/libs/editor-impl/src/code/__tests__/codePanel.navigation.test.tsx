import {
  EditorCore,
  IEditorPanelContext,
  IResource,
  IResourceIdentifier,
  PendingChangeListener,
} from '@motajs/editor-core';
import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CodePanel } from '../codePanel';
import { DEFAULT_CODE_EXTENSIONS } from '../constants';
import { codeExtensionOf } from '../monaco/language';
import { createCodeHarness, FakeFileSystem } from './fixtures';

vi.mock('@motajs/react-monaco-editor', () => import('./fakeMonaco'));

configure({ testIdAttribute: 'data-test-id' });

// 文件导航与脏拦截专项测试：同路径短路、干净切换、跳已有标签、D-25 阻止切换、路径登记、
// 待写第二来源、零字节与 CRLF，以及左栏顺序。资源读写仍走真实资源层，只有外壳换成了记录型替身。

/** 第一个文件路径 */
const ITEM_PATH = 'src/content/item.ts';

/** 第一个文件文本 */
const ITEM_TEXT = 'export const item200 = 1;\n';

/** 第二个文件路径 */
const ENEMY_PATH = 'src/content/enemy.ts';

/** 第二个文件文本 */
const ENEMY_TEXT = 'export const enemy100 = 1;\n';

/** 有改动时切换文件被拒的固定文案 */
const SWITCH_REFUSED = '当前文件有未保存的改动，请先保存后再切换文件。';

interface ITestContext extends IEditorPanelContext {
  /** 每次 `requestResource` 收到的路径 */
  readonly requestedPaths: IResourceIdentifier[];

  /** 每次 `reportResourcePaths` 收到的整份路径集合 */
  readonly reportedPaths: readonly (readonly IResourceIdentifier[])[];

  /** 每次订阅得到的待写回调（包装了「订阅时立刻回调一次」的记录） */
  readonly pendingListeners: PendingChangeListener[];

  /** 每次待写回调收到的路径集合 */
  readonly pendingListenerCalls: readonly (readonly string[])[];

  /** `focusResourceTab` 的固定返回值 */
  focusResult: boolean;
}

interface IPanelHarness {
  /** 内存文件系统替身 */
  readonly fs: FakeFileSystem;

  /** 已初始化的编辑器核心 */
  readonly core: EditorCore;

  /** 记录调用的面板上下文 */
  readonly context: ITestContext;

  /** 被测代码面板 */
  readonly panel: CodePanel;
}

/**
 * 造一个把读写转给真实资源层、并记录关键调用的面板上下文
 * @param core 已初始化的编辑器核心
 * @returns 可观察、可干预的测试上下文
 */
function createTestContext(core: EditorCore): ITestContext {
  const requestedPaths: IResourceIdentifier[] = [];
  const reportedPaths: IResourceIdentifier[][] = [];
  const pendingListeners: PendingChangeListener[] = [];
  const pendingListenerCalls: string[][] = [];

  const context: ITestContext = {
    requestedPaths,
    reportedPaths,
    pendingListeners,
    pendingListenerCalls,
    focusResult: false,
    requestResource: async (identifier): Promise<IResource | null> => {
      requestedPaths.push(identifier);
      return core.resourceSystem.requestResource(identifier);
    },
    createResource: (identifier, content): Promise<IResource | null> =>
      core.resourceSystem.createResource(identifier, content),
    deleteResource: (identifier): Promise<void> => core.resourceSystem.deleteResource(identifier),
    moveResource: (source, destination): Promise<void> => core.resourceSystem.moveResource(source, destination),
    listDirectory: (path) => core.resourceSystem.listDirectory(path),
    flushResource: (identifier): Promise<void> => core.resourceSystem.flushContent(identifier),
    discardPendingResource: (identifier): void => core.resourceSystem.discardPendingContent(identifier),
    watchPendingChange: (listener): (() => void) => {
      const wrapped: PendingChangeListener = (paths): void => {
        pendingListenerCalls.push([...paths]);
        listener(paths);
      };

      pendingListeners.push(wrapped);
      return core.resourceSystem.watchPendingChange(wrapped);
    },
    focusResourceTab: (): boolean => context.focusResult,
    reportResourcePaths: (identifiers): void => {
      reportedPaths.push([...identifiers]);
    },
    addUndoContext: (): void => {},
  };

  return context;
}

/**
 * 用预置好的文件系统装配核心、上下文与代码面板，并完成初始化
 * @param fs 已预置文件的内存文件系统
 * @returns 面板测试装置
 */
async function createPanelHarness(fs: FakeFileSystem): Promise<IPanelHarness> {
  const core = await createCodeHarness(fs);
  const context = createTestContext(core);
  const panel = new CodePanel({ context, instanceId: 'code-navigation-test' }, {});

  await panel.initialize();
  return { fs, core, context, panel };
}

/**
 * 打开一个文件并渲染面板自己的根组件，等到编辑器挂载
 * @param harness 面板测试装置
 * @param path 要打开的文件路径
 * @returns 无返回值的 Promise
 */
async function openAndRender(harness: IPanelHarness, path: string): Promise<void> {
  await harness.panel.openFile(path);
  render(createElement(harness.panel.render()));
  await screen.findByTestId('code-editor');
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
 * 取通知行当前文本
 * @returns 通知行文本；没有文案时为空串
 */
function currentNotice(): string {
  return screen.getByTestId('code-notice').textContent ?? '';
}

/**
 * 取编辑器当前文本
 * @returns 编辑器文本
 */
function currentText(): string {
  return (screen.getByTestId('code-editor-input') as HTMLTextAreaElement).value;
}

/**
 * 在左栏依次进入若干级目录
 * @param paths 从根开始的各级目录完整路径
 * @returns 无返回值的 Promise
 */
async function enterDirectories(paths: readonly string[]): Promise<void> {
  for (const path of paths) {
    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId(`code-browser-entry-${path}`));
    });
    await waitFor(() => {
      expect(screen.getByTestId('code-browser-current').textContent).toBe(path.slice(path.lastIndexOf('/') + 1));
    });
  }
}

// 每个用例结束后卸载已挂载的组件，避免 DOM 在用例之间累积
afterEach(() => {
  cleanup();
});

describe('代码面板文件导航', () => {
  // 同一文件重复点击是纯无操作：不重读、不换模型、文本不变
  it('同一路径重复点击不触发再次读取', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);

    const callsBefore = harness.context.requestedPaths.length;

    await act(async (): Promise<void> => {
      await harness.panel.openFile(ITEM_PATH);
    });

    expect(harness.context.requestedPaths.length).toBe(callsBefore);
    expect(currentText()).toBe(ITEM_TEXT);
    expect(screen.getByTestId('code-path').textContent).toBe(ITEM_PATH);
  });

  // 干净状态下换文件：读取新文件并整份替换路径登记
  it('干净状态下可以切换文件并整份替换路径登记', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    fs.seed(ENEMY_PATH, ENEMY_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    expect(harness.context.reportedPaths[harness.context.reportedPaths.length - 1]).toEqual([ITEM_PATH]);

    await act(async (): Promise<void> => {
      await harness.panel.openFile(ENEMY_PATH);
    });
    await waitFor(() => {
      expect(screen.getByTestId('code-path').textContent).toBe(ENEMY_PATH);
    });

    expect(harness.context.requestedPaths).toContain(ENEMY_PATH);
    expect(harness.context.reportedPaths[harness.context.reportedPaths.length - 1]).toEqual([ENEMY_PATH]);
    expect(currentText()).toBe(ENEMY_TEXT);
    expect(harness.panel.isDirty()).toBe(false);
  });

  // 目标已在别的标签打开：focusResourceTab 返回真时本面板不读、内容不变
  it('目标已在别处打开时只跳转不读取', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    fs.seed(ENEMY_PATH, ENEMY_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);

    harness.context.focusResult = true;

    await act(async (): Promise<void> => {
      await harness.panel.openFile(ENEMY_PATH);
    });

    expect(harness.context.requestedPaths).not.toContain(ENEMY_PATH);
    expect(screen.getByTestId('code-path').textContent).toBe(ITEM_PATH);
    expect(currentText()).toBe(ITEM_TEXT);
    expect(currentNotice()).toBe('');
  });

  // 脏状态下目标已在别处打开：仍先跳转，不发切换被拒通知
  it('脏状态下点已在别处打开的文件仍然跳转', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    fs.seed(ENEMY_PATH, ENEMY_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await changeText('export const item200 = 9;\n');

    harness.context.focusResult = true;

    await act(async (): Promise<void> => {
      await harness.panel.openFile(ENEMY_PATH);
    });

    expect(harness.context.requestedPaths).not.toContain(ENEMY_PATH);
    expect(currentNotice()).not.toBe(SWITCH_REFUSED);
    expect(screen.getByTestId('code-path').textContent).toBe(ITEM_PATH);
    expect(currentText()).toBe('export const item200 = 9;\n');
  });

  // 脏状态下点未在别处打开的文件：阻止切换并显示固定文案
  it('脏状态下点另一个文件被拒绝切换', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    fs.seed(ENEMY_PATH, ENEMY_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await changeText('export const item200 = 9;\n');

    await act(async (): Promise<void> => {
      await harness.panel.openFile(ENEMY_PATH);
    });

    expect(harness.context.requestedPaths).not.toContain(ENEMY_PATH);
    expect(screen.getByTestId('code-path').textContent).toBe(ITEM_PATH);
    expect(currentText()).toBe('export const item200 = 9;\n');
    expect(currentNotice()).toBe(SWITCH_REFUSED);
    expect(harness.panel.isDirty()).toBe(true);
  });

  // 待写是未保存的第二来源：订阅时立刻回调一次，当前路径在待写里时按钮可用
  it('当前路径在待写集合里时算脏且保存按钮可用', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);

    // 订阅时资源层会立刻回调一次当前待写路径
    expect(harness.context.pendingListenerCalls.length).toBeGreaterThan(0);

    await act(async (): Promise<void> => {
      harness.context.pendingListeners[0]([ITEM_PATH]);
    });

    expect(screen.getByTestId('code-unsaved')).toBeTruthy();
    expect((screen.getByTestId('code-save') as HTMLButtonElement).disabled).toBe(false);
    expect(harness.panel.isDirty()).toBe(true);

    await act(async (): Promise<void> => {
      harness.context.pendingListeners[0]([]);
    });

    expect(screen.queryByTestId('code-unsaved')).toBeNull();
    expect(harness.panel.isDirty()).toBe(false);
  });

  // 未选文件时路径登记被清空
  it('没有目标文件时上报空路径集合', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    expect(harness.context.reportedPaths[0]).toEqual([]);
  });

  // 零字节文件可打开、可编辑，清空后的空字符串也能真正保存回磁盘
  it('零字节文件可打开且能把空字符串保存回磁盘', async () => {
    const fs = new FakeFileSystem();

    fs.seed('src/empty.ts', '');
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, 'src/empty.ts');
    expect(currentText()).toBe('');

    // 先写入非空内容并保存，让基线离开空串
    await act(async (): Promise<void> => {
      harness.panel.onChangeText('const a = 1;\n');
    });
    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-save'));
    });
    await waitFor(() => {
      expect(harness.panel.isDirty()).toBe(false);
    });
    expect(await fs.readFile('src/empty.ts')).toBe('const a = 1;\n');

    // 再清空并保存：空字符串是真内容，必须逐字写回磁盘
    await act(async (): Promise<void> => {
      harness.panel.onChangeText('');
    });
    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-save'));
    });
    await waitFor(() => {
      expect(harness.panel.isDirty()).toBe(false);
    });
    expect(await fs.readFile('src/empty.ts')).toBe('');
  });

  // 含 CRLF 的文件改一处后保存，仍逐字保留 CRLF
  it('含 CRLF 的文件保存后仍逐字保留 CRLF', async () => {
    const fs = new FakeFileSystem();

    fs.seed('src/crlf.ts', 'const a = 1;\r\nconst b = 2;\r\n');
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, 'src/crlf.ts');
    // 直接经面板的文本回传入口注入含 CRLF 的文本：HTML textarea 会把 CRLF 归一成 LF，
    // 那样测到的是 DOM 而不是面板是否逐字写回
    await act(async (): Promise<void> => {
      harness.panel.onChangeText('const a = 1;\r\nconst b = 3;\r\n');
    });

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-save'));
    });

    await waitFor(() => {
      expect(currentNotice()).toBe('已保存');
    });
    expect(await fs.readFile('src/crlf.ts')).toBe('const a = 1;\r\nconst b = 3;\r\n');
  });

  // 左栏文件顺序完全沿用共享浏览器，面板不排序
  it('左栏文件顺序与目录列举顺序一致', async () => {
    const fs = new FakeFileSystem();

    fs.seed('src/order/b.ts', 'const b = 1;\n');
    fs.seed('src/order/a.ts', 'const a = 1;\n');
    fs.seed('src/order/c.ts', 'const c = 1;\n');
    fs.seed('src/order/d.txt', 'not code\n');
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, 'src/order/a.ts');
    await enterDirectories(['src', 'src/order']);
    await waitFor(() => {
      expect(screen.getByTestId('code-browser-entry-src/order/b.ts')).toBeTruthy();
    });

    const extensions: readonly string[] = DEFAULT_CODE_EXTENSIONS;
    const expected = (await harness.core.resourceSystem.listDirectory('src/order'))
      .filter((entry) => extensions.includes(codeExtensionOf(entry.path)))
      .map((entry) => `code-browser-entry-${entry.path}`);
    const rendered = screen
      .getAllByTestId(/^code-browser-entry-src\/order\//)
      .map((element) => element.getAttribute('data-test-id') ?? '');

    expect(rendered).toEqual(expected);
    expect(rendered).not.toContain('code-browser-entry-src/order/d.txt');
  });
});
