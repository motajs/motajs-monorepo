import { act, cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { EditorCore } from '@motajs/editor-core';
import { createCodePanelType } from '@motajs/editor-impl/code';
import { tablePanelType } from '@motajs/editor-impl/table';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryBackend } from '../backend/memoryBackend';
import {
  CODE_DEMO_ITEM_200,
  CODE_DEMO_ITEM_200_MENU_ID,
  CODE_DEMO_ITEM_201,
  CODE_DEMO_ITEM_PATH,
  CODE_DEMO_ITEM_TEXT,
  createCodePanelOpener,
  registerCodeDemo,
  seedCodeDemo,
} from '../demo/codeDemo';

// 开发宿主代码面板的端到端测试。Monaco 封装库一律换成替身：真实入口会把 Monaco 也拉进 jsdom。
vi.mock('@motajs/react-monaco-editor', () => import('./fakeMonaco'));

configure({ testIdAttribute: 'data-test-id' });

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
 * 装配开发宿主：seed 演示文件、注册表格与代码面板类型
 * @returns 已初始化的编辑器核心
 */
async function createCodeHost(): Promise<EditorCore> {
  const core = new EditorCore();
  const backend = new MemoryBackend();

  seedCodeDemo(backend);
  core.shellSystem.registerPanelType(tablePanelType);
  core.shellSystem.registerPanelType(createCodePanelType({}));

  await core.initialize({ fs: backend, maxUndoStep: backend.maxUndoStep });
  return core;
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

describe('开发宿主代码面板端到端', () => {
  // 带路径打开演示文件、改写文本并保存后，磁盘读回的正是新文本
  it('打开演示文件、编辑并保存后磁盘读回新文本', async () => {
    const core = await createCodeHost();
    const tabId = core.shellSystem.listTabs()[0].id;

    await act(async () => {
      await core.shellSystem.openPanelInTab(tabId, 'code', { target: { path: CODE_DEMO_ITEM_PATH } });
    });

    render(createElement(core.shellSystem.render()));
    await flush();

    const input = await screen.findByTestId<HTMLTextAreaElement>('code-editor-input');

    expect(input.value).toBe(CODE_DEMO_ITEM_TEXT);

    const next = `${CODE_DEMO_ITEM_TEXT}\n// 追加一行`;

    await act(async () => {
      fireEvent.change(input, { target: { value: next } });
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('code-save'));
    });
    await flush();

    expect(await readRaw(core, CODE_DEMO_ITEM_PATH)).toBe(next);
  });

  // 片段菜单保存后只替换目标片段：另一片段与标记行逐字不变，整份文件不被覆盖
  it('片段菜单保存后把新片段按原位置拼回', async () => {
    const core = await createCodeHost();

    registerCodeDemo(core, createCodePanelOpener(core));

    const menu = core.shellSystem.listMenuItems().find((item) => item.id === CODE_DEMO_ITEM_200_MENU_ID);

    if (menu === undefined) throw new Error('片段菜单未注册');

    await act(async () => {
      menu.onClick();
    });

    render(createElement(core.shellSystem.render()));
    await flush();

    expect((await screen.findByTestId('code-mode')).textContent).toBe('片段编辑');

    const input = await screen.findByTestId<HTMLTextAreaElement>('code-editor-input');

    expect(input.value).toBe(CODE_DEMO_ITEM_200);

    const next = [
      'export const item200: ItemEffect = {',
      "  id: 'item200',",
      "  name: '恢复药水（加强）',",
      '  effect: { hp: 200 },',
      '};',
    ].join('\n');

    await act(async () => {
      fireEvent.change(input, { target: { value: next } });
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('code-save'));
    });
    await flush();

    const raw = await readRaw(core, CODE_DEMO_ITEM_PATH);

    expect(raw).toContain(next);
    expect(raw).toContain(CODE_DEMO_ITEM_201);
    expect(raw).toContain('// --- SYSTEM ITEM 200 --- //');
    expect(raw).not.toContain(CODE_DEMO_ITEM_200);
  });
});
