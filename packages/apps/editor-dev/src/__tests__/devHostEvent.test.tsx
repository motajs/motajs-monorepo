import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EditorCore } from '@motajs/editor-core';
import {
  BlockRegistry,
  createBuiltinEventPack,
  createEventPanelType,
  EVENT_PANEL_TYPE_ID,
} from '@motajs/editor-impl/event';
import { createElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryBackend } from '../backend/memoryBackend';
import { createDemoBlocks, createDemoEventPort, createEventDemoCapabilities } from '../demo/eventDemo';
import mainSource from '../main.tsx?raw';

// 开发宿主事件面板的端到端 tracer：打开演示事件 → 渲染积木树 → 勾选布尔参数 → 保存 → 重开读回。
// 事件集全程走内存演示端口，不写文件；面板类型用真实的 createEventPanelType。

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

interface IEventHost {
  /** 已初始化的编辑器核心 */
  readonly core: EditorCore;

  /** 演示内存事件集端口，供用例检查写回结果 */
  readonly port: ReturnType<typeof createDemoEventPort>;
}

/**
 * 装配开发宿主：注册内置与演示积木、注入演示事件集并注册事件面板类型
 * @returns 编辑器核心与它使用中的演示事件集端口
 */
async function createEventHost(): Promise<IEventHost> {
  const core = new EditorCore();
  const backend = new MemoryBackend();
  const registry = new BlockRegistry();

  registry.registerPack(createBuiltinEventPack());
  registry.registerPack({ id: 'demo', version: 1, blocks: createDemoBlocks() });

  const port = createDemoEventPort();

  core.shellSystem.registerPanelType(createEventPanelType(createEventDemoCapabilities(registry, port)));

  await core.initialize({ fs: backend, maxUndoStep: backend.maxUndoStep });
  return { core, port };
}

/**
 * 新开一个空白标签并在其中打开事件面板
 * @param core 编辑器核心
 * @param eventId 要打开的事件 id
 * @returns 无返回值的 Promise
 */
async function openEventPanel(core: EditorCore, eventId: string): Promise<void> {
  const tabId = core.shellSystem.openBlankTab();

  await act(async (): Promise<void> => {
    await core.shellSystem.openPanelInTab(tabId, EVENT_PANEL_TYPE_ID, { target: { eventId } });
  });
}

/**
 * 读取一条事件的真实格式文本
 * @param port 演示内存事件集端口
 * @param id 事件 id
 * @returns 真实格式文本；事件不存在时抛错
 */
async function readDemoData(port: IEventHost['port'], id: string): Promise<string> {
  const record = await port.read(id);

  if (record === null) throw new Error(`演示事件不存在：${id}`);

  return String(record.data);
}

describe('开发宿主事件面板：端到端 tracer', () => {
  // 打开 custom-1 后同时渲染事件列表行、积木树与布尔参数
  it('打开 custom-1 后渲染事件列表与积木树', async () => {
    const host = await createEventHost();

    await openEventPanel(host.core, 'custom-1');
    render(createElement(host.core.shellSystem.render()));

    expect(await screen.findByTestId('event-block-tree')).not.toBeNull();
    expect(screen.getByTestId('event-list-item-custom-1')).not.toBeNull();
    expect(screen.getByTestId('event-block-row-0.0')).not.toBeNull();
    expect(screen.getByTestId('event-block-param-0.0-enabled')).not.toBeNull();
  });

  // 勾选布尔参数 → 保存 → 端口数据变化 → 第二个面板重开读回 enabled 为 true
  it('勾选参数保存后端口写回，重开读回 enabled 为 true', async () => {
    const host = await createEventHost();
    const before = await readDemoData(host.port, 'custom-1');

    await openEventPanel(host.core, 'custom-1');
    render(createElement(host.core.shellSystem.render()));

    const checkbox = await screen.findByTestId<HTMLInputElement>('event-block-param-0.0-enabled');

    expect(checkbox.checked).toBe(false);

    await act(async (): Promise<void> => {
      fireEvent.click(checkbox);
    });
    await flush();

    expect(screen.getByTestId('event-unsaved')).not.toBeNull();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-save'));
    });
    await flush();

    await waitFor(() => {
      expect(screen.queryByTestId('event-unsaved')).toBeNull();
    });

    const after = await readDemoData(host.port, 'custom-1');

    expect(after).not.toBe(before);
    expect(after).toContain('"enabled": true');

    await openEventPanel(host.core, 'custom-1');
    await flush();

    await waitFor(() => {
      expect(screen.getByTestId<HTMLInputElement>('event-block-param-0.0-enabled').checked).toBe(true);
    });
  });

  // 组合根装配了事件注册表、内置 / 演示 pack 与事件面板类型
  it('组合根注册事件注册表、演示积木与事件面板类型', () => {
    expect(mainSource).toMatch(/new BlockRegistry\(\)/);
    expect(mainSource).toMatch(/registerPack\(createBuiltinEventPack\(\)\)/);
    expect(mainSource).toMatch(/registerPack\(\{ id: 'demo'/);
    expect(mainSource).toMatch(/registerPanelType\(createEventPanelType\(/);
  });
});
