import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { EditorCore } from '@motajs/editor-core';
import {
  BlockRegistry,
  createBuiltinEventPack,
  createEventPanelType,
  EVENT_PANEL_TYPE_ID,
  IEventBlockNode,
  IEventEditorCapabilities,
  INeutralEvent,
} from '@motajs/editor-impl/event';
import { ICopyCapability } from '@motajs/editor-impl/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryBackend } from '../backend/memoryBackend';
import {
  createDemoBlocks,
  createDemoEventPort,
  createEventDemoCapabilities,
  EVENT_DEMO_INTERNAL_MENU_ID,
  EVENT_DEMO_INTERNAL_MENU_TITLE,
  EVENT_DEMO_MENU_ID,
  EVENT_DEMO_MENU_TITLE,
} from '../demo/eventDemo';
import mainSource from '../main.tsx?raw';

// 开发宿主事件面板的端到端测试：打开演示事件 → 渲染积木树 → 改参数 → 保存 → 切走再切回读回；
// 单行输入与可选参数清空都走真实链路；内部事件锁定、三视图、复制与异步多选同样覆盖。
// 事件集全程走内存演示端口，不写文件；复制能力由用例注入假实现，测试不接触 document / navigator。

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

interface IEventHostOptions {
  /** 覆盖演示复制能力；传 null 表示宿主未注入复制能力 */
  readonly copy?: ICopyCapability | null;
}

interface IFakeCopy {
  /** 假复制能力本身 */
  readonly capability: ICopyCapability;

  /** 每次复制写入的文本，供断言 */
  readonly texts: string[];
}

/**
 * 造一个记录调用的假复制能力，避免测试触碰 navigator.clipboard
 * @returns 假复制能力与它收到的文本列表
 */
function createFakeCopy(): IFakeCopy {
  const texts: string[] = [];

  return {
    texts,
    capability: {
      copyText(text: string): Promise<void> {
        texts.push(text);
        return Promise.resolve();
      },
    },
  };
}

/**
 * 装配开发宿主：注册内置与演示积木、注入演示事件集并注册事件面板类型
 * @param options 覆盖能力（目前只有复制能力），缺省用演示能力包
 * @returns 编辑器核心与它使用中的演示事件集端口
 */
async function createEventHost(options: IEventHostOptions = {}): Promise<IEventHost> {
  const core = new EditorCore();
  const backend = new MemoryBackend();
  const registry = new BlockRegistry();

  registry.registerPack(createBuiltinEventPack());
  registry.registerPack({ id: 'demo', version: 1, blocks: createDemoBlocks() });

  const port = createDemoEventPort();
  const base = createEventDemoCapabilities(registry, port);
  const capabilities: IEventEditorCapabilities =
    options.copy === undefined ? base : { ...base, copy: options.copy ?? undefined };

  core.shellSystem.registerPanelType(createEventPanelType(capabilities));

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
 * 读取并解析一条事件的真实格式文本
 * @param port 演示内存事件集端口
 * @param id 事件 id
 * @returns 解析后的中立事件
 */
async function readDemoEvent(port: IEventHost['port'], id: string): Promise<INeutralEvent> {
  const record = await port.read(id);

  if (record === null) throw new Error(`演示事件不存在：${id}`);

  return JSON.parse(String(record.data)) as INeutralEvent;
}

describe('开发宿主事件面板：端到端', () => {
  // 打开 custom-1 后同时渲染事件列表行、积木树与布尔参数
  it('打开 custom-1 后渲染事件列表与积木树', async () => {
    const host = await createEventHost();

    await openEventPanel(host.core, 'custom-1');
    render(createElement(host.core.shellSystem.render()));

    expect(await screen.findByTestId('event-block-tree')).not.toBeNull();
    expect(screen.getByTestId('event-list-item-custom-1')).not.toBeNull();
    expect(screen.getByTestId('event-block-row-0.0')).not.toBeNull();
    expect(screen.getByTestId('event-block-param-0.0-0')).not.toBeNull();
    expect(screen.queryByTestId('event-palette')).toBeNull();
  });

  // 七个关键 data-test-id 在真实渲染中各出现一次
  it('渲染七个关键 data-test-id', async () => {
    const host = await createEventHost();

    await openEventPanel(host.core, 'custom-1');
    render(createElement(host.core.shellSystem.render()));

    await screen.findByTestId('event-block-tree');

    for (const testId of [
      'event-panel',
      'event-toolbar',
      'event-list',
      'event-block-tree',
      'event-view-toggle',
      'event-save',
      'event-trigger',
    ]) {
      expect(screen.getByTestId(testId)).not.toBeNull();
    }
  });

  // 打开单行输入 → 改值 → 保存 → 重开读回
  it('单行输入改值保存后重开读回', async () => {
    const host = await createEventHost();

    await openEventPanel(host.core, 'custom-1');
    render(createElement(host.core.shellSystem.render()));

    const param = await screen.findByTestId('event-block-param-3-0');
    const input = within(param).getByRole<HTMLInputElement>('textbox');

    expect(input.value).toBe('你好');

    await act(async (): Promise<void> => {
      fireEvent.change(input, { target: { value: '你好呀' } });
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    await flush();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-save'));
    });
    await flush();

    const saved = await readDemoEvent(host.port, 'custom-1');

    expect(saved.blocks[3].params[0]).toBe('你好呀');

    await openEventPanel(host.core, 'custom-1');
    await flush();

    await waitFor(() => {
      const reopened = screen.getByTestId('event-block-param-3-0');

      expect(within(reopened).getByRole<HTMLInputElement>('textbox').value).toBe('你好呀');
    });
  });

  // 可选参数清空后写回 undefined（JSON 为 null），重开仍为空位
  it('可选参数清空后不写空字符串', async () => {
    const host = await createEventHost();

    await openEventPanel(host.core, 'custom-2');
    render(createElement(host.core.shellSystem.render()));

    const param = await screen.findByTestId('event-block-param-5-0');
    const input = within(param).getByRole<HTMLInputElement>('textbox');

    expect(input.value).toBe('');

    await act(async (): Promise<void> => {
      fireEvent.change(input, { target: { value: '临时' } });
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    await flush();

    const typed = within(screen.getByTestId('event-block-param-5-0')).getByRole<HTMLInputElement>('textbox');

    expect(typed.value).toBe('临时');

    await act(async (): Promise<void> => {
      fireEvent.change(typed, { target: { value: '' } });
    });
    await flush();

    const cleared = within(screen.getByTestId('event-block-param-5-0')).getByRole<HTMLInputElement>('textbox');

    expect(cleared.value).toBe('');

    await act(async (): Promise<void> => {
      fireEvent.keyDown(cleared, { key: 'Enter' });
    });
    await flush();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-save'));
    });
    await flush();

    const saved = await readDemoEvent(host.port, 'custom-2');

    expect(saved.blocks[5].params[0]).not.toBe('');

    await openEventPanel(host.core, 'custom-2');
    await flush();

    await waitFor(() => {
      const reopened = screen.getByTestId('event-block-param-5-0');

      expect(within(reopened).getByRole<HTMLInputElement>('textbox').value).toBe('');
    });
  });

  // 勾选布尔参数 → 保存 → 端口数据变化 → 重开读回为 true
  it('勾选参数保存后端口写回，重开读回为 true', async () => {
    const host = await createEventHost();

    await openEventPanel(host.core, 'custom-1');
    render(createElement(host.core.shellSystem.render()));

    const param = await screen.findByTestId('event-block-param-0.0-0');
    const checkbox = within(param).getByRole<HTMLInputElement>('checkbox');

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

    const saved = await readDemoEvent(host.port, 'custom-1');
    const ifNode = saved.blocks[0];

    expect(ifNode.type).toBe('control.if');
    expect((ifNode.params[1] as readonly IEventBlockNode[])[0].params[0]).toBe(true);

    await openEventPanel(host.core, 'custom-1');
    await flush();

    await waitFor(() => {
      const reopened = screen.getByTestId('event-block-param-0.0-0');

      expect(within(reopened).getByRole<HTMLInputElement>('checkbox').checked).toBe(true);
    });
  });

  // 保存后切到 custom-2 再切回 custom-1，编辑结果仍然保留
  it('保存后切走再切回，内容保留', async () => {
    const host = await createEventHost();

    await openEventPanel(host.core, 'custom-1');
    render(createElement(host.core.shellSystem.render()));

    const param = await screen.findByTestId('event-block-param-0.0-0');
    const checkbox = within(param).getByRole<HTMLInputElement>('checkbox');

    await act(async (): Promise<void> => {
      fireEvent.click(checkbox);
    });
    await flush();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-save'));
    });
    await flush();

    await openEventPanel(host.core, 'custom-2');
    await flush();

    await openEventPanel(host.core, 'custom-1');
    await flush();

    await waitFor(() => {
      const reopened = screen.getByTestId('event-block-param-0.0-0');

      expect(within(reopened).getByRole<HTMLInputElement>('checkbox').checked).toBe(true);
    });
  });

  // 内部事件：删除按钮禁用、触发器只读、正文可编辑
  it('内部事件锁定删除与触发器，但正文可编辑', async () => {
    const host = await createEventHost();

    await openEventPanel(host.core, '@internal/demo-map');
    render(createElement(host.core.shellSystem.render()));

    const deleteButton = await screen.findByTestId<HTMLButtonElement>('event-delete-@internal/demo-map');

    expect(deleteButton.disabled).toBe(true);
    expect(screen.getByTestId('event-trigger-readonly')).not.toBeNull();
    expect(screen.queryByTestId('event-trigger')).toBeNull();

    const param = screen.getByTestId('event-block-param-0-0');
    const editor = within(param).getByRole<HTMLInputElement>('textbox');

    expect(editor.value).toBe('内部演示事件');

    await act(async (): Promise<void> => {
      fireEvent.change(editor, { target: { value: '内部演示事件（改）' } });
      fireEvent.keyDown(editor, { key: 'Enter' });
    });
    await flush();

    const committed = within(screen.getByTestId('event-block-param-0-0')).getByRole<HTMLInputElement>('textbox');

    expect(committed.value).toBe('内部演示事件（改）');

    await act(async (): Promise<void> => {
      fireEvent.change(committed, { target: { value: '不该写回' } });
      fireEvent.keyDown(committed, { key: 'Escape' });
    });
    await flush();

    expect(within(screen.getByTestId('event-block-param-0-0')).getByRole<HTMLInputElement>('textbox').value).toBe(
      '内部演示事件（改）',
    );
  });

  // 三视图：中立结构显示 JSON、应用到积木后树变化、真实格式只读且带复制按钮
  it('中立结构 / 积木 / 真实格式三视图可切换', async () => {
    const host = await createEventHost();

    await openEventPanel(host.core, 'custom-1');
    render(createElement(host.core.shellSystem.render()));

    await screen.findByTestId('event-block-tree');

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByText('中立结构'));
    });
    await flush();

    const textarea = await screen.findByTestId<HTMLTextAreaElement>('event-text-editor');

    expect(textarea.value).toContain('"version"');
    expect(textarea.value).toContain('"control.loop"');

    await act(async (): Promise<void> => {
      fireEvent.change(textarea, { target: { value: textarea.value.replace('你好', '你好呀') } });
      fireEvent.click(screen.getByTestId('event-text-apply'));
    });
    await flush();

    await screen.findByTestId('event-block-tree');
    expect(within(screen.getByTestId('event-block-param-3-0')).getByRole<HTMLInputElement>('textbox').value).toContain(
      '你好呀',
    );

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByText('真实格式'));
    });
    await flush();

    const realText = await screen.findByTestId('event-real-text');

    expect(realText.tagName).toBe('PRE');
    expect(realText.textContent).toContain('"version"');
    expect(screen.getByTestId('event-copy')).not.toBeNull();
  });

  // 注入复制能力时点击复制成功，按钮文案变「已复制」且收到真实格式文本
  it('注入复制能力时复制成功', async () => {
    const fake = createFakeCopy();
    const host = await createEventHost({ copy: fake.capability });

    await openEventPanel(host.core, 'custom-1');
    render(createElement(host.core.shellSystem.render()));

    await screen.findByTestId('event-block-tree');

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByText('真实格式'));
    });
    await flush();

    await screen.findByTestId('event-real-text');

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-copy'));
    });
    await flush();

    expect(fake.texts).toHaveLength(1);
    expect(fake.texts[0]).toContain('"version"');

    await waitFor(() => {
      expect(screen.getByTestId('event-copy').textContent).toBe('已复制');
    });
  });

  // 未注入复制能力时复制按钮禁用，并给出宿主未提供能力的提示
  it('未注入复制能力时复制按钮禁用', async () => {
    const host = await createEventHost({ copy: null });

    await openEventPanel(host.core, 'custom-1');
    render(createElement(host.core.shellSystem.render()));

    await screen.findByTestId('event-block-tree');

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByText('真实格式'));
    });
    await flush();

    const copy = await screen.findByTestId<HTMLButtonElement>('event-copy');

    expect(copy.disabled).toBe(true);
    expect(copy.title).toBe('宿主未提供复制能力。');
  });

  // 演示音乐块的异步多选候选由宿主注入的 provider 一路透传到参数控件
  it('演示音乐块的多选候选来自宿主注入的 provider', async () => {
    const host = await createEventHost();

    await openEventPanel(host.core, 'custom-2');
    render(createElement(host.core.shellSystem.render()));

    await screen.findByTestId('event-block-tree');

    expect(screen.getByTestId('event-block-type-4').textContent).toContain('演示音乐');

    const open = await screen.findByTestId<HTMLButtonElement>('event-param-multiselect-open-4-0');

    await waitFor((): void => {
      expect(open.disabled).toBe(false);
    });

    fireEvent.click(open);

    const options = await screen.findAllByText('bgm-1（标题曲）', undefined, { timeout: 5000 });

    expect(options.length).toBeGreaterThan(0);
  });

  // 组合根装配了事件注册表、内置 / 演示 pack、事件面板类型与两个演示菜单
  it('组合根注册事件注册表、演示积木与事件面板类型', () => {
    expect(mainSource).toMatch(/new BlockRegistry\(\)/);
    expect(mainSource).toMatch(/registerPack\(createBuiltinEventPack\(\)\)/);
    expect(mainSource).toMatch(/registerPack\(\{ id: 'demo'/);
    expect(mainSource).toMatch(/registerPanelType\(createEventPanelType\(/);
    expect(mainSource).toMatch(/registerEventDemo\(core/);
    expect(EVENT_DEMO_MENU_ID).toBe('event-demo-open');
    expect(EVENT_DEMO_MENU_TITLE).toBe('打开事件编辑器（演示）');
    expect(EVENT_DEMO_INTERNAL_MENU_ID).toBe('event-demo-open-internal');
    expect(EVENT_DEMO_INTERNAL_MENU_TITLE).toBe('打开内部事件（演示）');
  });
});
