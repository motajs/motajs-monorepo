import { EditorCore, IEditorPanelContext, IResource, IResourceIdentifier } from '@motajs/editor-core';
import { act, cleanup, configure, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CodePanel } from '../codePanel';
import { createCodePanelType } from '../codePanelType';
import { CODE_PANEL_NAME } from '../constants';
import { ICodeFragmentOpenRequest } from '../../react/types';
import { createCodeHarness, FakeFileSystem } from './fixtures';

// 注入源打开专项测试：每次打开都是新标签、不参与路径去重、路径登记恒为空。
// 外壳与资源层是真实实现，只有 Monaco 是替身。

vi.mock('@motajs/react-monaco-editor', () => import('./fakeMonaco'));

configure({ testIdAttribute: 'data-test-id' });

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

// 每个用例结束后卸载已挂载的组件，避免 DOM 在用例之间累积
afterEach(() => {
  cleanup();
});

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

describe('代码面板注入源模式：打开', () => {
  // 同一片段连续打开两次：两个独立标签、两个面板实例，第二个不会跳到第一个
  it('同一片段两次打开得到两个独立标签', async () => {
    const core = await createShell(new FakeFileSystem());
    const request: ICodeFragmentOpenRequest = {
      title: 'item200',
      content: 'export const item200 = 1;',
      language: 'typescript',
      extension: 'ts',
    };
    const firstTab = core.shellSystem.listTabs()[0].id;

    await core.shellSystem.openPanelInTab(firstTab, 'code', { fragment: request });

    const secondTab = core.shellSystem.openBlankTab();

    await core.shellSystem.openPanelInTab(secondTab, 'code', { fragment: request });
    render(createElement(core.shellSystem.render()));
    await flush();
    await screen.findByTestId('code-panel');

    const tabs = core.shellSystem.listTabs();
    const first = tabs.find((tab) => tab.id === firstTab);
    const second = tabs.find((tab) => tab.id === secondTab);

    expect(tabs.length).toBe(2);
    expect(first?.typeId).toBe('code');
    expect(second?.typeId).toBe('code');
    expect(first?.instanceId).not.toBe(second?.instanceId);

    // 两个标签各自都渲染出 code-panel：逐个切过去看，而不是要求同时挂在屏幕上
    expect(screen.getByTestId('code-panel')).toBeTruthy();
    expect(core.shellSystem.findResourceTab('item200')).toBeNull();

    await act(async (): Promise<void> => {
      await core.shellSystem.activateTab(firstTab);
    });

    expect(screen.getByTestId('code-panel')).toBeTruthy();

    await act(async (): Promise<void> => {
      await core.shellSystem.activateTab(secondTab);
    });

    expect(screen.getByTestId('code-panel')).toBeTruthy();
  });

  // 注入源初始化后把路径登记上报为空数组，且标题缺省时回退面板显示名
  it('注入源上报空路径并回退标题', async () => {
    const core = await createEmptyCore();
    const reported: (readonly IResourceIdentifier[])[] = [];
    const context = createRecordingContext(core, reported);
    const panel = new CodePanel({ context, instanceId: 'code-open-test' }, {});

    panel.setFragment({ title: '', content: 'export const a = 1;', language: 'typescript', extension: 'ts' });
    await panel.initialize();

    expect(reported[reported.length - 1]).toEqual([]);
    expect(panel.getTitle()).toBe(CODE_PANEL_NAME);
    await panel.dispose();
  });
});

/**
 * 造一个空文件系统的已初始化核心
 * @returns 已初始化的编辑器核心
 */
async function createEmptyCore(): Promise<EditorCore> {
  return createCodeHarness(new FakeFileSystem());
}

/**
 * 造一个记录路径登记调用的面板上下文
 * @param core 已初始化的编辑器核心
 * @param reported 收集每次 `reportResourcePaths` 的入参
 * @returns 面板上下文
 */
function createRecordingContext(core: EditorCore, reported: (readonly IResourceIdentifier[])[]): IEditorPanelContext {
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
    reportResourcePaths: (identifiers): void => {
      reported.push(identifiers);
    },
    addUndoContext: (): void => {},
  };
}
