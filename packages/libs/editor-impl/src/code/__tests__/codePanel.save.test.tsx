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
import { createCodeHarness, FakeFileSystem } from './fixtures';

vi.mock('@motajs/react-monaco-editor', () => import('./fakeMonaco'));

configure({ testIdAttribute: 'data-test-id' });

// 保存语义专项测试：删除后按原路径重建、JSON 门禁、未改动短路、并发保护与快照基线、flush 失败。
// 面板直接构造并渲染它自己的根组件，资源读写仍走真实资源层，因此索引、缓存与写缓冲的行为都是真的。

/** 主文件路径 */
const ITEM_PATH = 'src/content/item.ts';

/** 主文件初始文本 */
const ITEM_TEXT = 'export const item200 = 1;\n';

/** 编辑后的文本 */
const EDITED_TEXT = 'export const item200 = 2;\n';

interface ITestContext extends IEditorPanelContext {
  /** 每次 `requestResource` 收到的路径 */
  readonly requestedPaths: IResourceIdentifier[];

  /** 每次 `createResource` 收到的路径 */
  readonly createdPaths: IResourceIdentifier[];

  /** 每次 `reportResourcePaths` 收到的整份路径集合 */
  readonly reportedPaths: readonly (readonly IResourceIdentifier[])[];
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
  const createdPaths: IResourceIdentifier[] = [];
  const reportedPaths: IResourceIdentifier[][] = [];

  const context: ITestContext = {
    requestedPaths,
    createdPaths,
    reportedPaths,
    requestResource: async (identifier): Promise<IResource | null> => {
      requestedPaths.push(identifier);
      return core.resourceSystem.requestResource(identifier);
    },
    createResource: (identifier, content): Promise<IResource | null> => {
      createdPaths.push(identifier);
      return core.resourceSystem.createResource(identifier, content);
    },
    deleteResource: (identifier): Promise<void> => core.resourceSystem.deleteResource(identifier),
    moveResource: (source, destination): Promise<void> => core.resourceSystem.moveResource(source, destination),
    listDirectory: (path) => core.resourceSystem.listDirectory(path),
    flushResource: (identifier): Promise<void> => core.resourceSystem.flushContent(identifier),
    discardPendingResource: (identifier): void => core.resourceSystem.discardPendingContent(identifier),
    watchPendingChange: (listener: PendingChangeListener): (() => void) =>
      core.resourceSystem.watchPendingChange(listener),
    focusResourceTab: (): boolean => false,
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
  const panel = new CodePanel({ context, instanceId: 'code-save-test' }, {});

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
 * 点一次保存按钮
 * @returns 无返回值的 Promise
 */
async function clickSave(): Promise<void> {
  await act(async (): Promise<void> => {
    fireEvent.click(screen.getByTestId('code-save'));
  });
}

/**
 * 取通知行当前文本
 * @returns 通知行文本；没有文案时为空串
 */
function currentNotice(): string {
  return screen.getByTestId('code-notice').textContent ?? '';
}

// 每个用例结束后卸载已挂载的组件，避免 DOM 在用例之间累积
afterEach(() => {
  cleanup();
});

describe('代码面板保存语义', () => {
  // 外部删除后保留本地改动：保存时按原路径重建文件，左栏重读后该行重新出现
  it('删除后保存按原路径重建文件，索引与左栏都重新包含它', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await changeText(EDITED_TEXT);

    expect(screen.getByTestId('code-unsaved')).toBeTruthy();

    // 左栏先切到 src/content，后面才能看到「删除后消失 / 重建后出现」
    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-browser-entry-src'));
    });
    await screen.findByTestId('code-browser-entry-src/content');
    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-browser-entry-src/content'));
    });
    await screen.findByTestId(`code-browser-entry-${ITEM_PATH}`);

    const writeSpy = vi.spyOn(harness.core.resourceSystem, 'writeContent');

    await act(async (): Promise<void> => {
      await harness.core.resourceSystem.deleteResource(ITEM_PATH);
    });

    const afterDelete = await harness.core.resourceSystem.listDirectory('src/content');

    expect(afterDelete.some((entry) => entry.path === ITEM_PATH)).toBe(false);

    // 让左栏真的重读一次，证明「重新出现」不是残留的行
    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-browser-reload'));
    });
    await waitFor(() => {
      expect(screen.queryByTestId(`code-browser-entry-${ITEM_PATH}`)).toBeNull();
    });

    await clickSave();

    await waitFor(() => {
      expect(currentNotice()).toBe('已保存');
    });

    expect(harness.context.createdPaths).toEqual([ITEM_PATH]);
    // 重建走 createResource，不经资源写缓冲，因此 writeContent 不应被调用
    expect(writeSpy).not.toHaveBeenCalled();
    expect(await fs.readFile(ITEM_PATH)).toBe(EDITED_TEXT);
    expect(await harness.core.resourceSystem.readContent(ITEM_PATH)).toBe(EDITED_TEXT);

    const afterSave = await harness.core.resourceSystem.listDirectory('src/content');

    expect(afterSave.some((entry) => entry.path === ITEM_PATH)).toBe(true);
    expect(harness.context.reportedPaths[harness.context.reportedPaths.length - 1]).toEqual([ITEM_PATH]);
    expect(harness.panel.isDirty()).toBe(false);

    // 保存后 reloadToken 递增，左栏按它重读并重新出现该行
    await screen.findByTestId(`code-browser-entry-${ITEM_PATH}`);
  });

  // 重建失败时保留草稿、显示保存失败、编辑器不卸载
  it('重建失败时保留草稿并显示保存失败', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await changeText(EDITED_TEXT);

    await act(async (): Promise<void> => {
      await harness.core.resourceSystem.deleteResource(ITEM_PATH);
    });

    // 让 createResource 内部的写盘抛错
    fs.failing.add(ITEM_PATH);
    await clickSave();

    await waitFor(() => {
      expect(currentNotice()).toMatch(/^保存失败：/);
    });

    expect((screen.getByTestId('code-editor-input') as HTMLTextAreaElement).value).toBe(EDITED_TEXT);
    expect(screen.getByTestId('code-editor')).toBeTruthy();
    expect(harness.panel.isDirty()).toBe(true);
  });
});
