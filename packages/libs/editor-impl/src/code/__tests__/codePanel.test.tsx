import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCodePanelType } from '../codePanelType';
import { createCodeHarness, FakeFileSystem } from './fixtures';

vi.mock('@motajs/react-monaco-editor', () => import('./fakeMonaco'));

configure({ testIdAttribute: 'data-test-id' });

// 每个用例结束后卸载已挂载的组件，避免 DOM 在用例之间累积
afterEach(() => {
  cleanup();
});

// 主文件路径与初始文本
const MAIN_PATH = 'src/content/item.ts';
const MAIN_TEXT = 'export const item200 = 1;\n';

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
 * 装配外壳、注册代码面板类型，并按目标路径打开一个代码标签
 * @param fs 已预置文件的内存文件系统
 * @param path 要打开的文件路径
 * @returns 已初始化的编辑器核心
 */
async function openCodePanel(fs: FakeFileSystem, path: string) {
  const core = await createCodeHarness(fs);

  core.shellSystem.registerPanelType(createCodePanelType({}));

  const tabId = core.shellSystem.listTabs()[0].id;

  await core.shellSystem.openPanelInTab(tabId, 'code', { target: { path } });
  render(createElement(core.shellSystem.render()));
  await flush();

  return core;
}

describe('代码面板端到端 tracer', () => {
  // 注册类型 → 打开文件 → 读原文 → 渲染编辑器 → 改一处 → 保存 → 立刻能从磁盘读回
  it('打开文件、渲染原文、改一处并保存后立刻落盘', async () => {
    const fs = new FakeFileSystem();

    fs.seed(MAIN_PATH, MAIN_TEXT);
    const core = await openCodePanel(fs, MAIN_PATH);

    await screen.findByTestId('code-editor');

    expect(screen.getByTestId('code-panel')).toBeTruthy();
    expect(screen.getByTestId('code-browser')).toBeTruthy();
    expect(screen.getByTestId('code-path').textContent).toBe(MAIN_PATH);

    const input = screen.getByTestId('code-editor-input') as HTMLTextAreaElement;

    expect(input.value).toBe(MAIN_TEXT);

    // 两个编辑器 test id 在面板内各只出现一次
    expect(document.querySelectorAll('[data-test-id="code-editor"]').length).toBe(1);
    expect(document.querySelectorAll('[data-test-id="code-editor-input"]').length).toBe(1);

    await act(async (): Promise<void> => {
      fireEvent.change(input, { target: { value: 'export const item200 = 2;\n' } });
    });

    expect(screen.getByTestId('code-unsaved')).toBeTruthy();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('code-save'));
    });

    await waitFor(() => {
      expect(screen.queryByTestId('code-unsaved')).toBeNull();
    });

    expect(screen.getByTestId('code-notice').textContent).toBe('已保存');
    expect(await core.resourceSystem.readContent(MAIN_PATH)).toBe('export const item200 = 2;\n');
    // 直接读盘：证明内容已离开写缓冲
    expect(await fs.readFile(MAIN_PATH)).toBe('export const item200 = 2;\n');
  });

  // 打开一个磁盘上不存在的路径：进 Error 状态（含重试），编辑器不挂载、面板不抛错
  it('读取失败进入错误状态且不挂载编辑器', async () => {
    const fs = new FakeFileSystem();

    fs.seed('src/content/item.ts', MAIN_TEXT);
    const core = await openCodePanel(fs, 'src/content/missing.ts');

    await screen.findByTestId('code-error');

    expect(screen.getByTestId('code-error-retry')).toBeTruthy();
    expect(screen.queryByTestId('code-editor')).toBeNull();
    expect(screen.getByTestId('code-path').textContent).toBe('src/content/missing.ts');
    expect(core.shellSystem.listTabs().length).toBe(1);
  });

  // 零字节的代码文件可打开，并可保存为空字符串
  it('零字节文件可打开并以空字符串保存', async () => {
    const fs = new FakeFileSystem();

    fs.seed('src/empty.ts', '');
    const core = await openCodePanel(fs, 'src/empty.ts');

    await screen.findByTestId('code-editor');
    expect((screen.getByTestId('code-editor-input') as HTMLTextAreaElement).value).toBe('');

    await act(async (): Promise<void> => {
      fireEvent.keyDown(screen.getByTestId('code-panel'), { key: 's', ctrlKey: true });
    });

    await waitFor(() => {
      expect(screen.getByTestId('code-notice').textContent).toBe('已保存');
    });

    expect(await fs.readFile('src/empty.ts')).toBe('');
    expect(core.shellSystem.listTabs().length).toBe(1);
  });

  // 含 CRLF 的文件保存后逐字保留 CRLF，不做换行归一化
  it('含 CRLF 的文件保存后仍逐字保留 CRLF', async () => {
    const fs = new FakeFileSystem();

    fs.seed('src/crlf.ts', 'const a = 1;\r\nconst b = 2;\r\n');
    const core = await openCodePanel(fs, 'src/crlf.ts');

    await screen.findByTestId('code-editor');

    await act(async (): Promise<void> => {
      fireEvent.keyDown(screen.getByTestId('code-panel'), { key: 's', ctrlKey: true });
    });

    await waitFor(() => {
      expect(screen.getByTestId('code-notice').textContent).toBe('已保存');
    });

    expect(await fs.readFile('src/crlf.ts')).toBe('const a = 1;\r\nconst b = 2;\r\n');
    expect(core.shellSystem.listTabs().length).toBe(1);
  });
});
