import { EditorCore } from '@motajs/editor-core';
import { act, cleanup, configure, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCodePanelType } from '../codePanelType';
import { ICodeAnchorSelection } from '../types';
import { createCodeHarness, FakeFileSystem } from './fixtures';

vi.mock('@motajs/react-monaco-editor', () => import('./fakeMonaco'));

configure({ testIdAttribute: 'data-test-id' });

// 代码面板选区专项测试：外壳投递「跳到文件里的一段」后，面板把两个锚点换算成选区并落到编辑器上。
// 覆盖「未打开先开再选」「已打开切过去选」「锚点缺失提示」「空锚点」四态。
// 选框断言一律读替身镜像到 code-editor 节点的属性，坐标由同一份文本现算。

/** 目标文件路径 */
const ITEM_PATH = 'src/content/item.ts';

/** 起点锚点行文本 */
const START_ANCHOR = '// --- item200 ---';

/** 终点锚点行文本 */
const END_ANCHOR = '// --- item200 end ---';

/** 目标文件文本：两个锚点行夹着两行正文 */
const ITEM_TEXT = [
  START_ANCHOR,
  'export const item200 = 1;',
  'export const item201 = 2;',
  END_ANCHOR,
  '',
].join('\n');

/** 锚点缺失时的中性提示文案 */
const MISSING_NOTICE = '未找到片段位置（可能已被改名或删除）';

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
 * 装配外壳并注册代码面板类型
 * @param fs 内存文件系统
 * @returns 已初始化的编辑器核心
 */
async function createShell(fs: FakeFileSystem): Promise<EditorCore> {
  const core = await createCodeHarness(fs);

  core.shellSystem.registerPanelType(createCodePanelType({}));

  return core;
}

/**
 * 在指定标签里按「路径 + 锚点选区」打开代码面板
 * @param core 编辑器核心
 * @param tabId 目标标签 id
 * @param path 目标文件路径（同时作为去重键）
 * @param selection 两个锚点
 * @returns 外壳的打开结果
 */
async function openRange(
  core: EditorCore,
  tabId: string,
  path: string,
  selection: ICodeAnchorSelection,
): Promise<boolean> {
  let opened = false;
  const openParam: Record<string, unknown> = { target: { path }, selection };

  await act(async (): Promise<void> => {
    opened = await core.shellSystem.openPanelInTab(tabId, 'code', openParam, path);
  });

  return opened;
}

/**
 * 取编辑器容器节点
 * @returns 容器节点
 */
function editorNode(): HTMLElement {
  return screen.getByTestId('code-editor');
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

describe('代码面板选区：跳到文件里的一段', () => {
  // 文件未打开：先按文件源打开并建模型，再把两个锚点之间的内容选中、滚动到可见
  it('文件未打开时先打开再选中锚点区间', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const core = await createShell(fs);
    const firstTab = core.shellSystem.listTabs()[0].id;

    const opened = await openRange(core, firstTab, ITEM_PATH, {
      startAnchor: START_ANCHOR,
      endAnchor: END_ANCHOR,
    });

    expect(opened).toBe(true);

    render(createElement(core.shellSystem.render()));
    await screen.findByTestId('code-editor');
    await flush();

    const expected = expectedSelectionOf(ITEM_TEXT, START_ANCHOR, END_ANCHOR);

    await waitFor(() => {
      expect(editorNode().getAttribute('data-fake-selection')).toBe(JSON.stringify(expected));
    });
    expect(editorNode().getAttribute('data-fake-revealed')).toBe('1');
    expect(screen.getByTestId('code-path').textContent).toBe(ITEM_PATH);
    expect((screen.getByTestId('code-editor-input') as HTMLTextAreaElement).value).toBe(ITEM_TEXT);
  });

  // 文件已打开且持有者是活动标签：再开空标签用同路径 + 另一组锚点打开，标签数不变、选区换成新的
  it('文件已打开且是活动标签时仍应用新的锚点选区', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const core = await createShell(fs);
    const firstTab = core.shellSystem.listTabs()[0].id;

    await openRange(core, firstTab, ITEM_PATH, { startAnchor: START_ANCHOR, endAnchor: END_ANCHOR });

    render(createElement(core.shellSystem.render()));
    await screen.findByTestId('code-editor');
    await flush();

    const secondStart = 'export const item200 = 1;';
    const blankTab = core.shellSystem.openBlankTab();
    const opened = await openRange(core, blankTab, ITEM_PATH, { startAnchor: secondStart, endAnchor: END_ANCHOR });

    expect(opened).toBe(true);
    expect(core.shellSystem.listTabs()).toHaveLength(1);

    const expected = expectedSelectionOf(ITEM_TEXT, secondStart, END_ANCHOR);

    await waitFor(() => {
      expect(editorNode().getAttribute('data-fake-selection')).toBe(JSON.stringify(expected));
    });
  });

  // 锚点找不到（被改名 / 删除）：文件照常打开、不产生选区，通知行给中性提示
  it('锚点缺失时照常打开文件且只给中性提示', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const core = await createShell(fs);
    const firstTab = core.shellSystem.listTabs()[0].id;

    const opened = await openRange(core, firstTab, ITEM_PATH, {
      startAnchor: '// gone start',
      endAnchor: '// gone end',
    });

    expect(opened).toBe(true);

    render(createElement(core.shellSystem.render()));
    await screen.findByTestId('code-editor');
    await flush();

    await waitFor(() => {
      expect(currentNotice()).toBe(MISSING_NOTICE);
    });
    expect(screen.getByTestId('code-path').textContent).toBe(ITEM_PATH);
    expect((screen.getByTestId('code-editor-input') as HTMLTextAreaElement).value).toBe(ITEM_TEXT);
    expect(editorNode().getAttribute('data-fake-selection')).toBeNull();
  });

  // 空锚点：与缺失同口径，不抛错、不产生空选区
  it('空锚点字符串不产生选区也不抛错', async () => {
    const fs = new FakeFileSystem();

    fs.seed(ITEM_PATH, ITEM_TEXT);
    const core = await createShell(fs);
    const firstTab = core.shellSystem.listTabs()[0].id;

    const opened = await openRange(core, firstTab, ITEM_PATH, { startAnchor: '', endAnchor: '' });

    expect(opened).toBe(true);

    render(createElement(core.shellSystem.render()));
    await screen.findByTestId('code-editor');
    await flush();

    await waitFor(() => {
      expect(currentNotice()).toBe(MISSING_NOTICE);
    });
    expect(screen.getByTestId('code-path').textContent).toBe(ITEM_PATH);
    expect(editorNode().getAttribute('data-fake-selection')).toBeNull();
  });
});
