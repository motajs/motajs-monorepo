import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EditorCore, IEditorMenuItem } from '@motajs/editor-core';
import { createCodePanelType } from '@motajs/editor-impl/code';
import { CapabilityProvider, ITableEditorCapabilities } from '@motajs/editor-impl/react';
import { parseTableText, serializeTableText, SYSTEM_PREFIX_END_MARKER } from '@motajs/editor-impl/shared';
import { tablePanelType } from '@motajs/editor-impl/table';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryBackend } from '../backend/memoryBackend';
import {
  CODE_DEMO_EXTERNAL_EDIT_MENU_ID,
  CODE_DEMO_EXTERNAL_EDIT_MENU_TITLE,
  CODE_DEMO_ITEM_200_END_ANCHOR,
  CODE_DEMO_ITEM_200_MENU_ID,
  CODE_DEMO_ITEM_200_START_ANCHOR,
  CODE_DEMO_ITEM_PATH,
  CODE_DEMO_ITEM_TEXT,
  CODE_DEMO_JSONC_PATH,
  CODE_DEMO_VIEW_PATH,
  createCodePanelOpener,
  registerCodeDemo,
  seedCodeDemo,
} from '../demo/codeDemo';
import {
  createTablePanelOpener,
  TABLE_DEMO_SAMPLE_SCHEMA,
  TABLE_DEMO_SYSTEM_PREFIX_DATA,
  TABLE_DEMO_SYSTEM_PREFIX_DATA_PATH,
  TABLE_DEMO_SYSTEM_PREFIX_SCHEMA_PATH,
  TABLE_PRESETS,
} from '../demo/tableDemo';
import mainSource from '../main.tsx?raw';

// 开发宿主代码面板的端到端测试：空白标签、文件源打开、编辑保存、脏时切换被拒、切换与切回、
// 表格注入源、片段菜单跳到文件并选中、组合根接线与旧 test id 退役。Monaco 封装库一律换成替身，
// 真实入口会把 Monaco 也拉进 jsdom。
vi.mock('@motajs/react-monaco-editor', () => import('./fakeMonaco'));

configure({ testIdAttribute: 'data-test-id' });

/** 脏状态下切换文件被拒的固定文案（D-25） */
const SWITCH_REFUSED = '当前文件有未保存的改动，请先保存后再切换文件。';

/** 一个行列位置 */
interface IPosition {
  /** 行号，从 1 起 */
  readonly lineNumber: number;

  /** 列号，从 1 起 */
  readonly column: number;
}

/** 替身记录的选区区间：与 Monaco 的 IRange 同形 */
interface IExpectedSelection {
  /** 选区起始行号 */
  readonly startLineNumber: number;

  /** 选区起始列号 */
  readonly startColumn: number;

  /** 选区结束行号 */
  readonly endLineNumber: number;

  /** 选区结束列号 */
  readonly endColumn: number;
}

interface ICodeHost {
  /** 已初始化的编辑器核心 */
  readonly core: EditorCore;

  /** 开发宿主的内存文件系统，供用例追加表格演示文件 */
  readonly backend: MemoryBackend;
}

// 每个用例结束后卸载已挂载的组件，避免 DOM 在用例之间累积
afterEach(() => {
  cleanup();
});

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
 * 按 UTF-16 偏移算行列，与模型坐标系一致
 * @param text 整份文本
 * @param offset 字符偏移
 * @returns 行号与列号
 */
function positionAt(text: string, offset: number): IPosition {
  const before = text.slice(0, offset);
  const lines = before.split('\n');

  return { lineNumber: lines.length, column: lines[lines.length - 1].length + 1 };
}

/**
 * 按两个锚点现算期望选区：起点取起点锚点下一行行首，终点取终点锚点行行首
 * @param text 整份文本
 * @param startAnchor 起点锚点字符串
 * @param endAnchor 终点锚点字符串
 * @returns 期望的选区区间
 */
function expectedSelectionOf(text: string, startAnchor: string, endAnchor: string): IExpectedSelection {
  const startIndex = text.indexOf(startAnchor);
  const startOffset = text.indexOf('\n', startIndex + startAnchor.length) + 1;
  const endOffset = text.lastIndexOf('\n', text.indexOf(endAnchor, startIndex + startAnchor.length) - 1) + 1;
  const start = positionAt(text, startOffset);
  const end = positionAt(text, endOffset);

  return {
    startLineNumber: start.lineNumber,
    startColumn: start.column,
    endLineNumber: end.lineNumber,
    endColumn: end.column,
  };
}

/**
 * 装配开发宿主：seed 演示文件、注册表格与代码面板类型
 * @returns 编辑器核心与它使用中的内存文件系统
 */
async function createCodeHost(): Promise<ICodeHost> {
  const core = new EditorCore();
  const backend = new MemoryBackend();

  seedCodeDemo(backend);
  core.shellSystem.registerPanelType(tablePanelType);
  core.shellSystem.registerPanelType(createCodePanelType({}));

  await core.initialize({ fs: backend, maxUndoStep: backend.maxUndoStep });
  return { core, backend };
}

/**
 * 在首个空白标签页里打开代码面板
 * @param core 编辑器核心
 * @param openParam 可选的打开参数；缺省时打开空面板
 * @returns 无返回值的 Promise
 */
async function openCodePanel(core: EditorCore, openParam?: Record<string, unknown>): Promise<void> {
  const tabId = core.shellSystem.listTabs()[0].id;

  await act(async (): Promise<void> => {
    await core.shellSystem.openPanelInTab(tabId, 'code', openParam);
  });
}

/**
 * 用能力 Provider 包裹外壳渲染根，注入开发宿主的打开器（对应 main.tsx 的接线）
 * @param host 开发宿主
 * @returns 渲染结果
 */
function renderWithCapabilities(host: ICodeHost): ReturnType<typeof render> {
  const capabilities: ITableEditorCapabilities = {
    tablePanel: createTablePanelOpener(host.core),
    tablePresets: TABLE_PRESETS,
    codePanel: createCodePanelOpener(host.core),
  };

  return render(
    createElement(CapabilityProvider, {
      capabilities,
      children: createElement(host.core.shellSystem.render()),
    }),
  );
}

/**
 * 读取一个路径的磁盘原文
 * @param core 编辑器核心
 * @param path 文件路径
 * @returns 文本内容；不是文本时为空串
 */
async function readRaw(core: EditorCore, path: string): Promise<string> {
  const text = await core.resourceSystem.readContent(path);

  return typeof text === 'string' ? text : '';
}

/**
 * 取当前挂载的 Monaco 替身文本域
 * @returns 文本域元素
 */
function currentInput(): HTMLTextAreaElement {
  return screen.getByTestId<HTMLTextAreaElement>('code-editor-input');
}

/**
 * 在编辑器的文本域里输入一份新文本
 * @param value 新文本
 * @returns 无返回值的 Promise
 */
async function changeText(value: string): Promise<void> {
  await act(async (): Promise<void> => {
    fireEvent.change(currentInput(), { target: { value } });
  });
}

/**
 * 按 id 找已注册的演示菜单项，避免依赖菜单注册顺序
 * @param core 编辑器核心
 * @param id 菜单项 id
 * @returns 菜单项；未注册时抛错
 */
function findMenuItem(core: EditorCore, id: string): IEditorMenuItem {
  const item = core.shellSystem.listMenuItems().find((candidate) => candidate.id === id);

  if (item === undefined) throw new Error(`演示菜单未注册：${id}`);

  return item;
}

/**
 * 等内存后端的通知（下一宏任务）与资源层转发、面板重读都跑完
 * @returns 无返回值的 Promise
 */
async function flushExternalChange(): Promise<void> {
  await act(async (): Promise<void> => {
    await new Promise<void>((resolve): void => {
      setTimeout(resolve, 0);
    });
  });
  await flush();
  await flush();
}

/**
 * 判断共享冲突弹窗是否真的展示在屏幕上
 *
 * antd 的 Modal 关闭后只把外层 `.ant-modal-wrap` 设成 `display: none`，DOM 仍留在文档里，
 * 因此「关没关」只能按可见性判断，不能按节点是否存在判断。
 * @param testId 弹窗正文的 test id
 * @returns 弹窗正文存在且外层没有隐藏时为 true
 */
function isDialogOpen(testId: string): boolean {
  const element = screen.queryByTestId(testId);

  if (element === null) return false;

  const wrap = element.closest('.ant-modal-wrap');

  return wrap !== null && window.getComputedStyle(wrap).display !== 'none';
}

/**
 * 在左栏进入一个目录并等面包屑切过去
 * @param path 目录的完整相对路径
 * @returns 无返回值的 Promise
 */
async function enterDirectory(path: string): Promise<void> {
  const entry = await screen.findByTestId(`code-browser-entry-${path}`);

  await act(async (): Promise<void> => {
    fireEvent.click(entry);
  });
  await waitFor(() => {
    expect(screen.getByTestId('code-browser-current').textContent).toBe(path.slice(path.lastIndexOf('/') + 1));
  });
}

/**
 * 从左栏根目录逐级进入并点开一个文件
 * @param path 文件的完整相对路径
 * @returns 无返回值的 Promise
 */
async function openFileFromBrowser(path: string): Promise<void> {
  const segments = path.split('/');
  const directories = segments.slice(0, -1);

  for (let index = 0; index < directories.length; index += 1) {
    await enterDirectory(directories.slice(0, index + 1).join('/'));
  }

  const entry = await screen.findByTestId(`code-browser-entry-${path}`);

  await act(async (): Promise<void> => {
    fireEvent.click(entry);
  });
  await flush();
}

/**
 * 点面包屑根回到项目根目录
 * @returns 无返回值的 Promise
 */
async function goToRoot(): Promise<void> {
  await act(async (): Promise<void> => {
    fireEvent.click(screen.getByTestId('code-browser-crumb-root'));
  });
  await waitFor(() => {
    expect(screen.getByTestId('code-browser-current').textContent).toBe('/');
  });
}

/**
 * 展开表格工具栏的「更多」下拉
 * @returns 无返回值的 Promise
 */
async function openToolbarMenu(): Promise<void> {
  await act(async (): Promise<void> => {
    fireEvent.click(screen.getByTestId('table-more'));
  });
}

describe('开发宿主代码面板：文件源', () => {
  // 空白标签打开代码面板：面板根、未选文件状态块与文件浏览器都在
  it('空白标签打开代码面板显示空状态与文件浏览器', async () => {
    const host = await createCodeHost();

    await openCodePanel(host.core);
    renderWithCapabilities(host);

    expect(await screen.findByTestId('code-panel')).not.toBeNull();
    expect(screen.getByTestId('code-empty')).not.toBeNull();
    expect(screen.getByTestId('code-browser')).not.toBeNull();
  });

  // 带路径打开：路径标记是完整路径，编辑器初值等于演示文件的整份文本
  it('带路径打开演示文件时路径与初值都正确', async () => {
    const host = await createCodeHost();

    await openCodePanel(host.core, { target: { path: CODE_DEMO_ITEM_PATH } });
    renderWithCapabilities(host);

    const input = await screen.findByTestId<HTMLTextAreaElement>('code-editor-input');

    expect(screen.getByTestId('code-path').textContent).toBe(CODE_DEMO_ITEM_PATH);
    expect(input.value).toBe(CODE_DEMO_ITEM_TEXT);
  });

  // 编辑后点另一个文件被拒：通知行是 D-25 文案、路径不变；保存后即可切换
  it('脏状态下切换文件被拒绝，保存后可以切换', async () => {
    const host = await createCodeHost();

    await openCodePanel(host.core, { target: { path: CODE_DEMO_ITEM_PATH } });
    renderWithCapabilities(host);
    await screen.findByTestId('code-editor-input');
    await changeText(`${CODE_DEMO_ITEM_TEXT}\n// 未保存的改动`);

    expect(screen.getByTestId('code-unsaved')).not.toBeNull();

    await enterDirectory('src');
    await enterDirectory('src/content');

    const jsoncEntry = await screen.findByTestId(`code-browser-entry-${CODE_DEMO_JSONC_PATH}`);

    await act(async (): Promise<void> => {
      fireEvent.click(jsoncEntry);
    });
    await flush();

    expect(screen.getByTestId('code-path').textContent).toBe(CODE_DEMO_ITEM_PATH);
    expect(screen.getByTestId('code-notice').textContent).toBe(SWITCH_REFUSED);

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-save'));
    });
    await flush();
    await waitFor(() => {
      expect(screen.queryByTestId('code-unsaved')).toBeNull();
    });

    await act(async (): Promise<void> => {
      fireEvent.click(jsoncEntry);
    });
    await waitFor(() => {
      expect(screen.getByTestId('code-path').textContent).toBe(CODE_DEMO_JSONC_PATH);
    });
    await flush();

    expect(currentInput().value).toContain('"hp": 100');
  });

  // 切换文件后内容跟着换；切回原文件仍能读到原来的整份文本（含 JSX 的 .tsx 也一样）
  it('切换到 tsx 演示文件再切回都读到正确内容', async () => {
    const host = await createCodeHost();

    await openCodePanel(host.core);
    renderWithCapabilities(host);
    await screen.findByTestId('code-browser');

    await openFileFromBrowser(CODE_DEMO_ITEM_PATH);
    await waitFor(() => {
      expect(screen.getByTestId('code-path').textContent).toBe(CODE_DEMO_ITEM_PATH);
    });
    await waitFor(() => {
      expect(currentInput().value).toBe(CODE_DEMO_ITEM_TEXT);
    });

    await goToRoot();
    await openFileFromBrowser(CODE_DEMO_VIEW_PATH);
    await waitFor(() => {
      expect(screen.getByTestId('code-path').textContent).toBe(CODE_DEMO_VIEW_PATH);
    });
    await waitFor(() => {
      expect(currentInput().value).toContain('<div className="example-view">');
    });

    await goToRoot();
    await openFileFromBrowser(CODE_DEMO_ITEM_PATH);
    await waitFor(() => {
      expect(currentInput().value).toBe(CODE_DEMO_ITEM_TEXT);
    });
  });
});

describe('开发宿主代码面板：注入源与组合根', () => {
  // 表格「在代码编辑器中打开」：新开片段标签、改文本保存后表格数据更新，手动保存后磁盘读回包含新值
  it('表格工具栏在代码编辑器中打开并在保存后写回', async () => {
    const host = await createCodeHost();

    host.backend.seed(TABLE_DEMO_SYSTEM_PREFIX_DATA_PATH, TABLE_DEMO_SYSTEM_PREFIX_DATA);
    host.backend.seed(TABLE_DEMO_SYSTEM_PREFIX_SCHEMA_PATH, TABLE_DEMO_SAMPLE_SCHEMA);

    const tableTabId = host.core.shellSystem.listTabs()[0].id;

    await act(async (): Promise<void> => {
      await host.core.shellSystem.openPanelInTab(tableTabId, tablePanelType.id, {
        target: { dataPath: TABLE_DEMO_SYSTEM_PREFIX_DATA_PATH },
      });
    });
    renderWithCapabilities(host);
    await openToolbarMenu();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('table-open-code'));
    });
    await flush();

    expect(await screen.findByTestId('code-mode')).not.toBeNull();
    expect(screen.getByTestId('code-mode').textContent).toBe('片段编辑');

    const parsedSample = parseTableText(TABLE_DEMO_SYSTEM_PREFIX_DATA);

    await waitFor(() => {
      expect(currentInput().value).toBe(serializeTableText(parsedSample.value, parsedSample.prefix));
    });

    await changeText(serializeTableText({ title: '改后标题', level: 1 }, parsedSample.prefix));
    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-save'));
    });
    await flush();

    await act(async (): Promise<void> => {
      await host.core.shellSystem.activateTab(tableTabId);
    });
    await flush();

    expect(await screen.findByTestId('table-unsaved')).not.toBeNull();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('table-save'));
    });
    await flush();

    const raw = await readRaw(host.core, TABLE_DEMO_SYSTEM_PREFIX_DATA_PATH);
    const parsed = parseTableText(raw);

    expect(raw).toContain(SYSTEM_PREFIX_END_MARKER);
    expect(parsed.prefix).toBe(parsedSample.prefix);
    expect(parsed.value).toEqual({ title: '改后标题', level: 1 });
  });

  // 文件未打开时点片段菜单：打开的是整份文件源标签，编辑器选中两个标记行之间的内容并滚动到可见
  it('片段菜单跳到整份文件并选中锚点区间', async () => {
    const host = await createCodeHost();

    registerCodeDemo(host.core, createCodePanelOpener(host.core), host.backend);

    const menu = host.core.shellSystem.listMenuItems().find((item) => item.id === CODE_DEMO_ITEM_200_MENU_ID);

    if (menu === undefined) throw new Error('片段菜单未注册');

    const tabsBefore = host.core.shellSystem.listTabs().length;

    await act(async (): Promise<void> => {
      menu.onClick();
    });

    render(createElement(host.core.shellSystem.render()));
    await flush();

    // 文件源标签：有文件浏览器、没有注入源模式标记
    expect(await screen.findByTestId('code-browser')).not.toBeNull();
    expect(screen.queryByTestId('code-mode')).toBeNull();

    await waitFor(() => {
      expect(currentInput().value).toBe(CODE_DEMO_ITEM_TEXT);
    });

    const expected = expectedSelectionOf(
      CODE_DEMO_ITEM_TEXT,
      CODE_DEMO_ITEM_200_START_ANCHOR,
      CODE_DEMO_ITEM_200_END_ANCHOR,
    );

    await waitFor(() => {
      expect(screen.getByTestId('code-editor').getAttribute('data-fake-selection')).toBe(JSON.stringify(expected));
    });
    expect(screen.getByTestId('code-editor').getAttribute('data-fake-revealed')).not.toBeNull();
    await waitFor(() => {
      expect(host.core.shellSystem.listTabs().length).toBe(tabsBefore + 1);
    });
    expect(screen.getByTestId('code-path').textContent).toBe(CODE_DEMO_ITEM_PATH);
  });

  // 文件已打开时点同一个菜单：先等外壳串行链跑完再读标签，标签与实例都不变、只换选区
  it('片段菜单在文件已打开时只切标签并更新选区', async () => {
    const host = await createCodeHost();

    registerCodeDemo(host.core, createCodePanelOpener(host.core), host.backend);

    await openCodePanel(host.core, { target: { path: CODE_DEMO_ITEM_PATH } });
    render(createElement(host.core.shellSystem.render()));
    await screen.findByTestId('code-editor');
    await flush();

    const tabsBefore = host.core.shellSystem.listTabs();
    const instanceBefore = tabsBefore[0].instanceId;
    const menu = host.core.shellSystem.listMenuItems().find((item) => item.id === CODE_DEMO_ITEM_200_MENU_ID);

    if (menu === undefined) throw new Error('片段菜单未注册');

    await act(async (): Promise<void> => {
      menu.onClick();
    });
    await flush();

    const expected = expectedSelectionOf(
      CODE_DEMO_ITEM_TEXT,
      CODE_DEMO_ITEM_200_START_ANCHOR,
      CODE_DEMO_ITEM_200_END_ANCHOR,
    );

    await waitFor(() => {
      expect(screen.getByTestId('code-editor').getAttribute('data-fake-selection')).toBe(JSON.stringify(expected));
    });

    const tabsAfter = host.core.shellSystem.listTabs();

    expect(tabsAfter).toHaveLength(tabsBefore.length);
    expect(tabsAfter[0].instanceId).toBe(instanceBefore);
  });

  // 组合根读原文即可观测接线：注册代码面板、注入打开器，且不再有旧 Provider
  it('组合根注册代码面板并注入 codePanel 能力', () => {
    expect(mainSource).toMatch(/createCodePanelType/);
    expect(mainSource).toMatch(/createCodePanelOpener/);
    expect(mainSource).toMatch(/codePanel:/);
    expect(mainSource).not.toMatch(/devCodeEditor/);
  });

  // 旧实现的 test id 全部退役：开发宿主里不再有 dev-code-editor 节点
  it('旧 dev-code-editor test id 不再出现', async () => {
    const host = await createCodeHost();

    await openCodePanel(host.core);
    renderWithCapabilities(host);
    await screen.findByTestId('code-panel');

    expect(screen.queryByTestId('dev-code-editor')).toBeNull();
    expect(screen.queryByTestId('dev-code-editor-text')).toBeNull();
  });
});

describe('开发宿主代码面板：在后台修改 item.ts', () => {
  // 干净态点菜单：面板静默把外部内容读进来，不弹冲突框、不弹红字、不留下未保存标记
  it('干净态点后台修改菜单只静默重读外部内容', async () => {
    const host = await createCodeHost();

    registerCodeDemo(host.core, createCodePanelOpener(host.core), host.backend);
    await openCodePanel(host.core, { target: { path: CODE_DEMO_ITEM_PATH } });
    renderWithCapabilities(host);
    await screen.findByTestId('code-editor-input');
    await waitFor(() => {
      expect(currentInput().value).toBe(CODE_DEMO_ITEM_TEXT);
    });

    const menu = findMenuItem(host.core, CODE_DEMO_EXTERNAL_EDIT_MENU_ID);

    expect(menu.title).toBe(CODE_DEMO_EXTERNAL_EDIT_MENU_TITLE);

    await act(async (): Promise<void> => {
      menu.onClick();
    });
    await flushExternalChange();

    await waitFor(() => {
      expect(currentInput().value).toBe(`${CODE_DEMO_ITEM_TEXT}\n// 外部修改`);
    });

    expect(screen.queryByTestId('panel-conflict-dialog')).toBeNull();
    expect(screen.queryByTestId('code-unsaved')).toBeNull();
    expect(screen.getByTestId('code-notice').textContent).toBe('');
    expect(screen.getByTestId('code-notice').getAttribute('data-state')).toBeNull();
    expect(await readRaw(host.core, CODE_DEMO_ITEM_PATH)).toBe(`${CODE_DEMO_ITEM_TEXT}\n// 外部修改`);
  });

  // 脏态点菜单：弹冲突框，两个选项都在；选「放弃我的改动并刷新」后编辑器换成外部最新内容
  it('脏态点后台修改菜单弹冲突框并在放弃后换成外部内容', async () => {
    const host = await createCodeHost();

    registerCodeDemo(host.core, createCodePanelOpener(host.core), host.backend);
    await openCodePanel(host.core, { target: { path: CODE_DEMO_ITEM_PATH } });
    renderWithCapabilities(host);
    await screen.findByTestId('code-editor-input');
    await changeText(`${CODE_DEMO_ITEM_TEXT}\n// 我的改动`);

    expect(screen.getByTestId('code-unsaved')).not.toBeNull();

    const menu = findMenuItem(host.core, CODE_DEMO_EXTERNAL_EDIT_MENU_ID);

    await act(async (): Promise<void> => {
      menu.onClick();
    });
    await flushExternalChange();

    await waitFor(() => {
      expect(isDialogOpen('panel-conflict-dialog')).toBe(true);
    });
    expect(screen.getByTestId('panel-conflict-discard')).not.toBeNull();
    expect(screen.getByTestId('panel-conflict-keep')).not.toBeNull();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('panel-conflict-discard'));
    });
    await flush();

    await waitFor(() => {
      expect(currentInput().value).toBe(`${CODE_DEMO_ITEM_TEXT}\n// 外部修改`);
    });
    await waitFor(() => {
      expect(isDialogOpen('panel-conflict-dialog')).toBe(false);
    });
    expect(screen.queryByTestId('code-unsaved')).toBeNull();
  });
});
