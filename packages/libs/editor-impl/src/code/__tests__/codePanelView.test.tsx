import { EditorCore, EditorFileChangeKind, IEditorPanelContext, IFileEntry, IResource } from '@motajs/editor-core';
import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CodePanel } from '../codePanel';
import { MonacoEditor as FakeMonacoEditor } from './fakeMonaco';
import { createCodeHarness, FakeFileSystem } from './fixtures';

vi.mock('@motajs/react-monaco-editor', () => import('./fakeMonaco'));

configure({ testIdAttribute: 'data-test-id' });

// 代码面板根视图的布局与状态分支测试：四态状态块、就绪时的左右栏与编辑器挂载、
// 通知行的 role / aria-live、路径 title，以及各时机下的焦点落点。
// 全部经真实 CodePanel + 真实视图渲染，只有 Monaco 与文件系统是替身。

/** 主文件路径 */
const ITEM_PATH = 'src/content/item.ts';

/** 主文件初始文本 */
const ITEM_TEXT = 'export const item200 = 1;\n';

/** 编辑后的草稿文本 */
const EDITED_TEXT = 'export const item200 = 2;\n';

/** 第二个文件路径 */
const OTHER_PATH = 'src/content/other.ts';

/** 第二个文件文本 */
const OTHER_TEXT = 'export const other = 1;\n';

/** 有改动时切换文件被拒的固定文案 */
const SWITCH_REFUSED = '当前文件有未保存的改动，请先保存后再切换文件。';

interface IFocusableEditor {
  /** 聚焦编辑器 */
  focus(): void;
}

interface IPanelHarness {
  /** 内存文件系统替身 */
  readonly fs: FakeFileSystem;

  /** 已初始化的编辑器核心 */
  readonly core: EditorCore;

  /** 被测代码面板 */
  readonly panel: CodePanel;
}

/**
 * 造一个把读写转给真实资源层的最小面板上下文
 * @param core 已初始化的编辑器核心
 * @returns 面板上下文
 */
function createTestContext(core: EditorCore): IEditorPanelContext {
  return {
    requestResource: (identifier): Promise<IResource | null> => core.resourceSystem.requestResource(identifier),
    createResource: (identifier, content): Promise<IResource | null> =>
      core.resourceSystem.createResource(identifier, content),
    deleteResource: (identifier): Promise<void> => core.resourceSystem.deleteResource(identifier),
    moveResource: (source, destination): Promise<void> => core.resourceSystem.moveResource(source, destination),
    listDirectory: (path): Promise<readonly IFileEntry[]> => core.resourceSystem.listDirectory(path),
    flushResource: async (identifier): Promise<void> => {
      await core.resourceSystem.flushContent(identifier);
    },
    discardPendingResource: (identifier): void => core.resourceSystem.discardPendingContent(identifier),
    watchPendingChange: (listener): (() => void) => core.resourceSystem.watchPendingChange(listener),
    focusResourceTab: (): boolean => false,
    reportResourcePaths: (): void => {},
    addUndoContext: (): void => {},
  };
}

/**
 * 装配一个已完成初始化的代码面板
 * @param fs 已预置文件的内存文件系统
 * @returns 面板测试装置
 */
async function createPanelHarness(fs: FakeFileSystem): Promise<IPanelHarness> {
  const core = await createCodeHarness(fs);
  const context = createTestContext(core);
  const panel = new CodePanel({ context, instanceId: 'code-view-test' }, {});

  await panel.initialize();
  return { fs, core, panel };
}

/**
 * 等待 React 与异步读取把队列里的微任务跑完
 * @returns 无返回值的 Promise
 */
async function flush(): Promise<void> {
  await act(async (): Promise<void> => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

/**
 * 渲染面板自己的根组件并跑完首帧
 * @param harness 面板测试装置
 * @returns 无返回值的 Promise
 */
async function renderPanel(harness: IPanelHarness): Promise<void> {
  render(createElement(harness.panel.render()));
  await flush();
}

/**
 * 打开一个文件并渲染面板
 * @param harness 面板测试装置
 * @param path 要打开的文件路径
 * @returns 无返回值的 Promise
 */
async function openAndRender(harness: IPanelHarness, path: string): Promise<void> {
  await act(async (): Promise<void> => {
    await harness.panel.openFile(path);
  });
  await renderPanel(harness);
}

/**
 * 把 Monaco 替身编辑器原型上的 focus 换成可计数的替身
 * @returns 记录 focus 调用次数的替身
 */
function spyOnEditorFocus(): ReturnType<typeof vi.fn> {
  const spy = vi.fn();
  let prototype: IFocusableEditor | undefined;
  const probe = render(
    createElement(FakeMonacoEditor, {
      getEditorInstance: (editor): void => {
        if (editor !== undefined) prototype = Object.getPrototypeOf(editor);
      },
    }),
  );

  probe.unmount();

  if (prototype !== undefined) vi.spyOn(prototype, 'focus').mockImplementation((): void => spy());

  return spy;
}

// 每个用例结束后卸载已挂载的组件并还原替身，避免 DOM 累积与跨用例污染
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('代码面板根视图', () => {
  // 未选文件：右栏渲染空态标题与说明，左栏浏览器仍在，编辑器不挂载
  it('未选文件时渲染空态与文件浏览器', async () => {
    const fs = new FakeFileSystem();
    const harness = await createPanelHarness(fs);

    await renderPanel(harness);

    expect(screen.getByTestId('code-empty-title').textContent).toBe('尚未选择文件');
    expect(screen.getByTestId('code-empty').textContent).toContain('在左侧文件列表中点击一个文件开始编辑。');
    expect(screen.getByTestId('code-browser')).toBeTruthy();
    expect(screen.getByTestId('code-side')).toBeTruthy();
    expect(screen.queryByTestId('code-editor')).toBeNull();
  });

  // 读取中：右栏渲染 Spin +「正在读取文件…」，容器带 aria-busy
  it('读取中时渲染加载态', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    fs.hanging.add(ITEM_PATH);
    const harness = await createPanelHarness(fs);

    void harness.panel.openFile(ITEM_PATH);
    await renderPanel(harness);

    expect(screen.getByTestId('code-loading').textContent).toContain('正在读取文件…');
    expect(screen.getByTestId('code-loading').getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByTestId('code-editor')).toBeNull();
  });

  // 读取失败：右栏渲染「文件读取失败」+ 说明 +「重试」，标题的 title 是失败原因
  it('读取失败时渲染错误态与重试按钮', async () => {
    const fs = new FakeFileSystem();
    const harness = await createPanelHarness(fs);

    await act(async (): Promise<void> => {
      await harness.panel.openFile('src/content/missing.ts');
    });
    await renderPanel(harness);

    const block = screen.getByTestId('code-error');

    expect(block.textContent).toContain('文件读取失败');
    expect(block.textContent).toContain('请稍后重试。');
    expect(screen.getByTestId('code-error-retry')).toBeTruthy();
    expect(block.querySelector('.ecode-state-title')?.getAttribute('title')).toBeTruthy();
    expect(screen.queryByTestId('code-editor')).toBeNull();
  });

  // 文件被外部删除：右栏切到「文件已被删除」状态块，编辑器卸载
  it('文件被外部删除时渲染已删除态', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await screen.findByTestId('code-editor');

    await act(async (): Promise<void> => {
      await harness.panel.onResourceChange(ITEM_PATH, EditorFileChangeKind.Delete);
    });
    await flush();

    const block = screen.getByTestId('code-deleted');

    expect(block.textContent).toContain('文件已被删除');
    expect(block.textContent).toContain('这个文件已不在项目中，请从左侧选择其他文件。');
    expect(screen.queryByTestId('code-editor')).toBeNull();
  });

  // 就绪：右栏挂载 Monaco，左右栏与浏览器都在；两个编辑器 test id 各只有一个且不在包裹层上
  it('就绪时挂载编辑器并保留左右栏', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await screen.findByTestId('code-editor');

    expect(screen.getByTestId('code-body')).toBeTruthy();
    expect(screen.getByTestId('code-side')).toBeTruthy();
    expect(screen.getByTestId('code-browser')).toBeTruthy();
    expect(screen.getAllByTestId('code-editor').length).toBe(1);
    expect(screen.getAllByTestId('code-editor-input').length).toBe(1);
    expect(screen.getByTestId('code-path').textContent).toBe(ITEM_PATH);
    expect(screen.getByTestId('code-path').getAttribute('title')).toBe(ITEM_PATH);
    expect(screen.getByTestId('code-editor').closest('.ecode-editor-surface')?.hasAttribute('data-test-id')).toBe(
      false,
    );
  });

  // 面板根：role=region + aria-label + tabIndex=-1
  it('面板根带 region 语义与可编程焦点', async () => {
    const fs = new FakeFileSystem();
    const harness = await createPanelHarness(fs);

    await renderPanel(harness);

    const panel = screen.getByTestId('code-panel');

    expect(panel.getAttribute('role')).toBe('region');
    expect(panel.getAttribute('aria-label')).toBe('代码编辑器');
    expect(panel.getAttribute('tabindex')).toBe('-1');
  });

  // 通知行：空文案不渲染 role；保存成功为 status/polite，失败为 alert/assertive
  it('通知行按结果切换 role 与 aria-live', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await screen.findByTestId('code-editor');

    const notice = screen.getByTestId('code-notice');

    expect(notice.getAttribute('role')).toBeNull();
    expect(notice.getAttribute('aria-live')).toBeNull();

    const input = screen.getByTestId('code-editor-input') as HTMLTextAreaElement;

    await act(async (): Promise<void> => {
      fireEvent.change(input, { target: { value: EDITED_TEXT } });
    });
    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-save'));
    });
    await flush();

    expect(notice.textContent).toBe('已保存');
    expect(notice.getAttribute('role')).toBe('status');
    expect(notice.getAttribute('aria-live')).toBe('polite');
    expect(notice.getAttribute('data-state')).toBeNull();

    await act(async (): Promise<void> => {
      fireEvent.change(input, { target: { value: `${EDITED_TEXT}// dirty` } });
    });
    await act(async (): Promise<void> => {
      await harness.panel.openFile('src/content/other.ts');
    });
    await flush();

    expect(notice.textContent).toBe(SWITCH_REFUSED);
    expect(notice.getAttribute('role')).toBe('alert');
    expect(notice.getAttribute('aria-live')).toBe('assertive');
    expect(notice.getAttribute('data-state')).toBe('error');
    expect(notice.getAttribute('title')).toBe(SWITCH_REFUSED);
  });

  // 焦点：就绪后、切换文件成功后、保存结束后都回到 Monaco；被拒切换不抢走左栏焦点
  it('焦点在就绪、切换与保存结束后回到编辑器', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    fs.seed(OTHER_PATH, OTHER_TEXT);
    const focusSpy = spyOnEditorFocus();
    const harness = await createPanelHarness(fs);

    await openAndRender(harness, ITEM_PATH);
    await screen.findByTestId('code-editor');
    await flush();

    const afterReady = focusSpy.mock.calls.length;

    expect(afterReady).toBeGreaterThan(0);

    await act(async (): Promise<void> => {
      await harness.panel.openFile(OTHER_PATH);
    });
    await flush();

    const afterSwitch = focusSpy.mock.calls.length;

    expect(afterSwitch).toBeGreaterThan(afterReady);

    await act(async (): Promise<void> => {
      fireEvent.change(screen.getByTestId('code-editor-input'), { target: { value: `${OTHER_TEXT}// x` } });
    });
    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-save'));
    });
    await flush();
    await waitFor(() => expect(screen.getByTestId('code-notice').textContent).toBe('已保存'));

    const afterSave = focusSpy.mock.calls.length;

    expect(afterSave).toBeGreaterThan(afterSwitch);

    await act(async (): Promise<void> => {
      fireEvent.change(screen.getByTestId('code-editor-input'), { target: { value: `${OTHER_TEXT}// dirty` } });
    });
    const afterDirty = focusSpy.mock.calls.length;

    await act(async (): Promise<void> => {
      await harness.panel.openFile('src/content/third.ts');
    });
    await flush();

    expect(screen.getByTestId('code-notice').textContent).toBe(SWITCH_REFUSED);
    expect(focusSpy.mock.calls.length).toBe(afterDirty);
  });

  // 未选文件时焦点落在面板根（根带 tabIndex=-1）
  it('未选文件时焦点落在面板根', async () => {
    const fs = new FakeFileSystem();
    const harness = await createPanelHarness(fs);

    await renderPanel(harness);

    expect(window.document.activeElement).toBe(screen.getByTestId('code-panel'));
  });
});
