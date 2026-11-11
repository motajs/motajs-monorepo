import {
  EditorCore,
  IEditorPanelContext,
  IFileEntry,
  IResource,
  IResourceIdentifier,
  PanelCloseChoice,
} from '@motajs/editor-core';
import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CodePanel } from '../codePanel';
import { createCodeHarness, FakeFileSystem } from './fixtures';

vi.mock('@motajs/react-monaco-editor', () => import('./fakeMonaco'));

configure({ testIdAttribute: 'data-test-id' });

// 关闭三态专项测试：干净直接放行、脏时弹共享三态框、三支各走各的结算，以及切走只进缓冲。
// 弹窗由面板根固定挂载，关闭后 antd 只把外层隐藏，因此「关没关」按可见性判断。

/** 主文件路径 */
const ITEM_PATH = 'src/content/item.ts';

/** 主文件初始文本 */
const ITEM_TEXT = 'export const item200 = 1;\n';

/** 编辑后的草稿文本 */
const EDITED_TEXT = 'export const item200 = 2;\n';

interface ICloseTestContext extends IEditorPanelContext {
  /** 每次 `requestResource` 收到的路径 */
  readonly requestedPaths: IResourceIdentifier[];

  /** 每次 `discardPendingResource` 收到的路径 */
  readonly discardedPaths: IResourceIdentifier[];

  /** 每次 `flushResource` 收到的路径 */
  readonly flushedPaths: IResourceIdentifier[];

  /** 每次 `createResource` 收到的路径 */
  readonly createdPaths: IResourceIdentifier[];

  /** `focusResourceTab` 的固定返回值 */
  focusResult: boolean;

  /** 设置后 `requestResource` 直接抛错；用来验证切出落盘的失败提示 */
  requestFailure: string | undefined;

  /** 设置后 `flushResource` 抛错并带上这句话；用来验证保存失败与长文兜底 */
  flushFailure: string | undefined;
}

interface IPanelHarness {
  /** 内存文件系统替身 */
  readonly fs: FakeFileSystem;

  /** 已初始化的编辑器核心 */
  readonly core: EditorCore;

  /** 记录调用的面板上下文 */
  readonly context: ICloseTestContext;

  /** 被测代码面板 */
  readonly panel: CodePanel;
}

/**
 * 造一个把读写转给真实资源层、并记录关键调用的面板上下文
 * @param core 已初始化的编辑器核心
 * @returns 可观察、可干预的测试上下文
 */
function createTestContext(core: EditorCore): ICloseTestContext {
  const requestedPaths: IResourceIdentifier[] = [];
  const discardedPaths: IResourceIdentifier[] = [];
  const flushedPaths: IResourceIdentifier[] = [];
  const createdPaths: IResourceIdentifier[] = [];

  const context: ICloseTestContext = {
    requestedPaths,
    discardedPaths,
    flushedPaths,
    createdPaths,
    focusResult: false,
    requestFailure: undefined,
    flushFailure: undefined,
    requestResource: async (identifier): Promise<IResource | null> => {
      requestedPaths.push(identifier);

      if (context.requestFailure !== undefined) throw new Error(context.requestFailure);

      return core.resourceSystem.requestResource(identifier);
    },
    createResource: (identifier, content): Promise<IResource | null> => {
      createdPaths.push(identifier);
      return core.resourceSystem.createResource(identifier, content);
    },
    deleteResource: (identifier): Promise<void> => core.resourceSystem.deleteResource(identifier),
    moveResource: (source, destination): Promise<void> => core.resourceSystem.moveResource(source, destination),
    listDirectory: (path): Promise<readonly IFileEntry[]> => core.resourceSystem.listDirectory(path),
    flushResource: async (identifier): Promise<void> => {
      flushedPaths.push(identifier);

      if (context.flushFailure !== undefined) throw new Error(context.flushFailure);

      await core.resourceSystem.flushContent(identifier);
    },
    discardPendingResource: (identifier): void => {
      discardedPaths.push(identifier);
      core.resourceSystem.discardPendingContent(identifier);
    },
    watchPendingChange: (listener): (() => void) => core.resourceSystem.watchPendingChange(listener),
    focusResourceTab: (): boolean => context.focusResult,
    reportResourcePaths: (): void => {},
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
  const panel = new CodePanel({ context, instanceId: 'code-close-test' }, {});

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
 * 取编辑器当前文本
 * @returns 编辑器输入框里的文本
 */
function currentEditorText(): string {
  return (screen.getByTestId('code-editor-input') as HTMLTextAreaElement).value;
}

/**
 * 取通知行当前文本
 * @returns 通知行文本；没有文案时为空串
 */
function currentNotice(): string {
  return screen.getByTestId('code-notice').textContent ?? '';
}

/**
 * 判断某个共享弹窗是否真的展示在屏幕上
 *
 * antd 的 Modal 关闭后只把外层 `.ant-modal-wrap` 设成 `display: none`，DOM 仍留在文档里；
 * 面板视图固定挂载两个共享弹窗，因此「关没关」只能按可见性判断，不能按节点是否存在判断。
 * @param testId 弹窗正文的 test id
 * @returns 弹窗正文存在且外层没有隐藏时为 true
 */
function isDialogOpen(testId: string): boolean {
  const element = screen.queryByTestId(testId);

  if (element === null) return false;

  const wrap = element.closest('.ant-modal-wrap');

  return wrap !== null && window.getComputedStyle(wrap).display !== 'none';
}

// 每个用例结束后卸载已挂载的组件并还原替身，避免 DOM 累积与跨用例污染
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('代码面板关闭三态', () => {
  // 没有改动点 ✕：直接放行，不弹三态框
  it('不脏时直接放行且不弹窗', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);

    let choice: PanelCloseChoice = PanelCloseChoice.Cancel;

    await act(async (): Promise<void> => {
      choice = await harness.panel.onRequestClose();
    });

    expect(choice).toBe(PanelCloseChoice.Save);
    expect(isDialogOpen('panel-close-dialog')).toBe(false);
  });

  // 有改动点 ✕：返回一个还没结算的 Promise，并弹出三态框
  it('脏时返回未解决的 Promise 并弹出三态框', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await changeText(EDITED_TEXT);

    let settled = false;
    let closing: Promise<PanelCloseChoice> = Promise.resolve(PanelCloseChoice.Cancel);

    await act(async (): Promise<void> => {
      closing = harness.panel.onRequestClose();
      void closing.then((): void => {
        settled = true;
      });
      await Promise.resolve();
    });

    expect(settled).toBe(false);
    expect(isDialogOpen('panel-close-dialog')).toBe(true);
    expect(screen.getByTestId('panel-close-save')).toBeTruthy();
    expect(screen.getByTestId('panel-close-discard')).toBeTruthy();
    expect(screen.getByTestId('panel-close-cancel')).toBeTruthy();

    fireEvent.click(screen.getByTestId('panel-close-cancel'));
    await act(async (): Promise<void> => {
      await closing;
    });
  });

  // 保存并关闭：先保存成功，弹窗收起、Promise 解决为 Save、磁盘写入草稿
  it('保存并关闭成功后结算为 Save', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await changeText(EDITED_TEXT);

    let closing: Promise<PanelCloseChoice> = Promise.resolve(PanelCloseChoice.Cancel);

    await act(async (): Promise<void> => {
      closing = harness.panel.onRequestClose();
      await Promise.resolve();
    });

    fireEvent.click(screen.getByTestId('panel-close-save'));

    await act(async (): Promise<void> => {
      await closing;
    });

    expect(await closing).toBe(PanelCloseChoice.Save);
    expect(isDialogOpen('panel-close-dialog')).toBe(false);
    expect(await fs.readFile(ITEM_PATH)).toBe(EDITED_TEXT);
    expect(harness.panel.isDirty()).toBe(false);
  });

  // 保存失败：弹窗留在屏上显示「保存失败：原因」，Promise 结算为 Cancel，标签不会永久等待
  it('保存失败时弹窗保持打开并结算为 Cancel', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await changeText(EDITED_TEXT);

    harness.context.flushFailure = '磁盘只读';

    let closing: Promise<PanelCloseChoice> = Promise.resolve(PanelCloseChoice.Save);

    await act(async (): Promise<void> => {
      closing = harness.panel.onRequestClose();
      await Promise.resolve();
    });

    fireEvent.click(screen.getByTestId('panel-close-save'));

    await act(async (): Promise<void> => {
      await closing;
    });

    expect(await closing).toBe(PanelCloseChoice.Cancel);
    expect(isDialogOpen('panel-close-dialog')).toBe(true);
    expect(screen.getByTestId('panel-close-error').textContent).toBe('保存失败：磁盘只读');
    expect(harness.panel.isDirty()).toBe(true);
    expect(currentEditorText()).toBe(EDITED_TEXT);
    expect(screen.getByTestId('panel-close-save').hasAttribute('disabled')).toBe(false);
  });

  // 不保存关闭：先丢弃该路径的待写，再把草稿清回基线，弹窗收起、Promise 解决为 Discard
  it('不保存关闭丢弃待写与草稿并结算为 Discard', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await changeText(EDITED_TEXT);

    let closing: Promise<PanelCloseChoice> = Promise.resolve(PanelCloseChoice.Cancel);

    await act(async (): Promise<void> => {
      closing = harness.panel.onRequestClose();
      await Promise.resolve();
    });

    fireEvent.click(screen.getByTestId('panel-close-discard'));

    await act(async (): Promise<void> => {
      await closing;
    });

    expect(await closing).toBe(PanelCloseChoice.Discard);
    expect(isDialogOpen('panel-close-dialog')).toBe(false);
    expect(harness.context.discardedPaths).toContain(ITEM_PATH);
    expect(harness.panel.isDirty()).toBe(false);
    expect(currentEditorText()).toBe(ITEM_TEXT);
    expect(await fs.readFile(ITEM_PATH)).toBe(ITEM_TEXT);
  });

  // 取消：弹窗收起、Promise 解决为 Cancel，内容与脏标记都不变
  it('取消后内容与脏标记都不变', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await changeText(EDITED_TEXT);

    let closing: Promise<PanelCloseChoice> = Promise.resolve(PanelCloseChoice.Save);

    await act(async (): Promise<void> => {
      closing = harness.panel.onRequestClose();
      await Promise.resolve();
    });

    fireEvent.click(screen.getByTestId('panel-close-cancel'));

    await act(async (): Promise<void> => {
      await closing;
    });

    expect(await closing).toBe(PanelCloseChoice.Cancel);
    expect(isDialogOpen('panel-close-dialog')).toBe(false);
    expect(harness.panel.isDirty()).toBe(true);
    expect(currentEditorText()).toBe(EDITED_TEXT);
    expect(await fs.readFile(ITEM_PATH)).toBe(ITEM_TEXT);
  });

  // 切走标签：只把草稿写进写缓冲，不立刻落盘、不抛错
  it('切走时只写缓冲不落盘', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await changeText(EDITED_TEXT);

    const flushSpy = vi.spyOn(harness.core.resourceSystem, 'flushContent');

    await act(async (): Promise<void> => {
      await harness.panel.onSwitchOut();
    });

    expect(flushSpy).not.toHaveBeenCalled();
    expect(harness.context.flushedPaths).toEqual([]);
    expect(harness.core.resourceSystem.listPendingPaths()).toContain(ITEM_PATH);
    expect(await fs.readFile(ITEM_PATH)).toBe(ITEM_TEXT);
    expect(harness.panel.isDirty()).toBe(true);

    // 清掉排进缓冲的待写，避免 5 秒定时器在用例结束后才写盘
    harness.core.resourceSystem.discardPendingContent(ITEM_PATH);
  });

  // 切走时写缓冲失败（资源句柄拿不到）：只在通知行提示，绝不抛给外壳
  it('切走失败只在通知行提示', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await changeText(EDITED_TEXT);

    harness.context.requestFailure = '资源不可用';

    await act(async (): Promise<void> => {
      await harness.panel.onSwitchOut();
    });

    await waitFor(() => {
      expect(currentNotice()).toBe('保存失败：资源不可用');
    });

    expect(harness.panel.isDirty()).toBe(true);
    expect(currentEditorText()).toBe(EDITED_TEXT);
  });

  // 关闭弹窗长文兜底：失败原因极长时错误行仍完整渲染，弹窗结构仍在
  it('保存失败原因很长时错误行完整渲染', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await changeText(EDITED_TEXT);

    const reason = '磁盘已满，无法写入：'.repeat(40) + 'END';

    harness.context.flushFailure = reason;

    let closing: Promise<PanelCloseChoice> = Promise.resolve(PanelCloseChoice.Save);

    await act(async (): Promise<void> => {
      closing = harness.panel.onRequestClose();
      await Promise.resolve();
    });

    fireEvent.click(screen.getByTestId('panel-close-save'));

    await act(async (): Promise<void> => {
      await closing;
    });

    expect(await closing).toBe(PanelCloseChoice.Cancel);
    expect(isDialogOpen('panel-close-dialog')).toBe(true);
    expect(screen.getByTestId('panel-close-error').textContent).toBe(`保存失败：${reason}`);
    expect(screen.getByTestId('panel-close-cancel')).toBeTruthy();
  });
});
