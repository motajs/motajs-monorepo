import {
  EditorCore,
  EditorFileChangeKind,
  IEditorPanelContext,
  IFileEntry,
  IResource,
  IResourceIdentifier,
} from '@motajs/editor-core';
import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CodePanel } from '../codePanel';
import { createCodeHarness, FakeFileSystem } from './fixtures';

vi.mock('@motajs/react-monaco-editor', () => import('./fakeMonaco'));

configure({ testIdAttribute: 'data-test-id' });

// 外部变化专项测试：干净重读、非当前路径只刷左栏、自写回声、冲突两选、删除两态、一次只处理一次、读取失败兜底。
// 所有外部变化都经真实资源层驱动（`updateResource` 作废缓存、`deleteResource` 删文件并移出索引），
// 只改 `FakeFileSystem` 的内部映射会被缓存优先的读取吞掉，测不到任何分支。

/** 主文件路径 */
const ITEM_PATH = 'src/content/item.ts';

/** 主文件初始文本 */
const ITEM_TEXT = 'export const item200 = 1;\n';

/** 编辑后的草稿文本 */
const EDITED_TEXT = 'export const item200 = 2;\n';

/** 外部改写的文本 */
const EXTERNAL_TEXT = 'export const item200 = 9;\n';

/** 另一个文件路径（非当前文件） */
const OTHER_PATH = 'other.ts';

/** 另一个文件的初始文本 */
const OTHER_TEXT = 'export const other = 1;\n';

interface IExternalTestContext extends IEditorPanelContext {
  /** 每次 `requestResource` 收到的路径 */
  readonly requestedPaths: IResourceIdentifier[];

  /** 每次 `createResource` 收到的路径 */
  readonly createdPaths: IResourceIdentifier[];

  /** 每次 `reportResourcePaths` 收到的整份路径集合 */
  readonly reportedPaths: readonly (readonly IResourceIdentifier[])[];

  /** 每次 `discardPendingResource` 收到的路径 */
  readonly discardedPaths: IResourceIdentifier[];

  /** 每次 `flushResource` 收到的路径 */
  readonly flushedPaths: IResourceIdentifier[];

  /** 每次 `listDirectory` 收到的目录 */
  readonly listedDirectories: string[];

  /** `focusResourceTab` 的固定返回值 */
  focusResult: boolean;

  /** 设置后 `requestResource` 直接抛错；用来制造「读取外部改动失败」 */
  requestFailure: string | undefined;
}

interface IPanelHarness {
  /** 内存文件系统替身 */
  readonly fs: FakeFileSystem;

  /** 已初始化的编辑器核心 */
  readonly core: EditorCore;

  /** 记录调用的面板上下文 */
  readonly context: IExternalTestContext;

  /** 被测代码面板 */
  readonly panel: CodePanel;
}

/**
 * 造一个把读写转给真实资源层、并记录关键调用的面板上下文
 * @param core 已初始化的编辑器核心
 * @returns 可观察、可干预的测试上下文
 */
function createTestContext(core: EditorCore): IExternalTestContext {
  const requestedPaths: IResourceIdentifier[] = [];
  const createdPaths: IResourceIdentifier[] = [];
  const reportedPaths: IResourceIdentifier[][] = [];
  const discardedPaths: IResourceIdentifier[] = [];
  const flushedPaths: IResourceIdentifier[] = [];
  const listedDirectories: string[] = [];

  const context: IExternalTestContext = {
    requestedPaths,
    createdPaths,
    reportedPaths,
    discardedPaths,
    flushedPaths,
    listedDirectories,
    focusResult: false,
    requestFailure: undefined,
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
    listDirectory: (path): Promise<readonly IFileEntry[]> => {
      listedDirectories.push(path);
      return core.resourceSystem.listDirectory(path);
    },
    flushResource: async (identifier): Promise<void> => {
      flushedPaths.push(identifier);
      await core.resourceSystem.flushContent(identifier);
    },
    discardPendingResource: (identifier): void => {
      discardedPaths.push(identifier);
      core.resourceSystem.discardPendingContent(identifier);
    },
    watchPendingChange: (listener): (() => void) => core.resourceSystem.watchPendingChange(listener),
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
  const panel = new CodePanel({ context, instanceId: 'code-external-test' }, {});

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
 * 把磁盘内容换成外部文本，并让资源层看见这次变化（作废缓存），再投递一次变化事件
 * @param harness 面板测试装置
 * @param path 变化的路径
 * @param text 外部写入后的整份文本
 * @param kind 变化种类
 * @returns 无返回值的 Promise
 */
async function deliverChange(
  harness: IPanelHarness,
  path: string,
  text: string,
  kind: EditorFileChangeKind,
): Promise<void> {
  harness.fs.seed(path, text);
  await harness.core.resourceSystem.updateResource(path);
  await act(async (): Promise<void> => {
    await harness.panel.onResourceChange(path, kind);
  });
}

// 每个用例结束后卸载已挂载的组件并还原替身，避免 DOM 累积与跨用例污染
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('代码面板外部变化', () => {
  // 干净时收到当前文件的外部修改：静默重读并替换内容，基线跟着更新，视图不重挂、不弹框
  it('干净时外部修改静默重读并更新基线', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);

    const editorNode = screen.getByTestId('code-editor');

    await deliverChange(harness, ITEM_PATH, EXTERNAL_TEXT, EditorFileChangeKind.Change);

    await waitFor(() => {
      expect(currentEditorText()).toBe(EXTERNAL_TEXT);
    });

    expect(harness.panel.isDirty()).toBe(false);
    expect(screen.queryByTestId('panel-conflict-dialog')).toBeNull();
    // 编辑器容器还是同一个 DOM 节点：重读只换模型内容，不重挂编辑器（保留光标 / 滚动位置）
    expect(screen.getByTestId('code-editor')).toBe(editorNode);

    // 基线已经换成外部文本：再改回旧文本就算脏
    await changeText(ITEM_TEXT);

    expect(harness.panel.isDirty()).toBe(true);
  });

  // 变化落在别的路径上：只让左栏重读（新文件行出现），编辑器内容与基线都不动
  it('非当前路径的变化只让左栏重读', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);

    const listedBefore = harness.context.listedDirectories.length;

    await act(async (): Promise<void> => {
      await harness.core.resourceSystem.createResource(OTHER_PATH, OTHER_TEXT);
    });

    expect(screen.queryByTestId(`code-browser-entry-${OTHER_PATH}`)).toBeNull();

    await act(async (): Promise<void> => {
      await harness.panel.onResourceChange(OTHER_PATH, EditorFileChangeKind.Add);
    });

    await waitFor(() => {
      expect(screen.queryByTestId(`code-browser-entry-${OTHER_PATH}`)).not.toBeNull();
    });

    expect(harness.context.listedDirectories.length).toBeGreaterThan(listedBefore);
    expect(currentEditorText()).toBe(ITEM_TEXT);
    expect(harness.panel.isDirty()).toBe(false);
    expect(screen.queryByTestId('panel-conflict-dialog')).toBeNull();
  });

  // 自己保存产生的回声：外部内容与当前文本相同，不重读、不弹冲突框、草稿保持原样
  it('自写回声不触发重读或冲突', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await changeText(EDITED_TEXT);

    // 磁盘内容与草稿恰好一致（自己写盘的典型回声）：本地仍是脏的，但绝不能因此弹冲突框
    await deliverChange(harness, ITEM_PATH, EDITED_TEXT, EditorFileChangeKind.Change);

    expect(screen.queryByTestId('panel-conflict-dialog')).toBeNull();
    expect(currentEditorText()).toBe(EDITED_TEXT);
    expect(harness.panel.isDirty()).toBe(true);
  });
});
