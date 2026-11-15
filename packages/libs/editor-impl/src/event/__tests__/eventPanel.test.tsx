import { IEditorPanelContext } from '@motajs/editor-core';
import { act, cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { EventToolbar } from '../components/EventToolbar';
import { EVENT_NEUTRAL_VERSION } from '../constants';
import { EventPanel } from '../eventPanel';
import { createEventPanelType } from '../eventPanelType';
import { BlockRegistry } from '../registry';
import {
  EventPanelStatus,
  IEventBlockNode,
  IEventEditorCapabilities,
  IEventSetRecord,
  IEventTriggerOption,
} from '../types';
import { createFakeEventSetPort, createFakeTranslator, EVENT_TEST_SCHEMAS, IFakeEventSetPort } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 事件面板的工具栏 / 列表 / 新建 / 删除 / 重试 / 触发器接线测试。
// 每个用例都用真实面板 + 内存事件集端口 + 真实视图渲染，断言走的是面板方法而不是组件内部状态。

afterEach((): void => {
  cleanup();
});

/**
 * 造一个最小面板上下文：事件面板不读路径资源，所有方法都返回空结果
 * @returns 可交给面板工厂的上下文
 */
function createFakeContext(): IEditorPanelContext {
  return {
    requestResource: async () => null,
    createResource: async () => null,
    deleteResource: async (): Promise<void> => {},
    moveResource: async (): Promise<void> => {},
    listDirectory: async () => [],
    flushResource: async (): Promise<void> => {},
    discardPendingResource: (): void => {},
    watchPendingChange: () => (): void => {},
    focusResourceTab: (): boolean => false,
    reportResourcePaths: (): void => {},
    addUndoContext: (): void => {},
  };
}

/**
 * 造一个叶子文本块
 * @param text 文本参数
 * @returns 文本块节点
 */
function textBlock(text: string): IEventBlockNode {
  return { type: 'data.text', params: { text }, bodies: {}, values: {} };
}

/**
 * 造一条可用转译器读出的真实事件记录
 * @param id 事件 id
 * @param trigger 触发器字符串 id
 * @param blocks 根块数组
 * @returns 事件记录
 */
function createRecord(
  id: string,
  trigger: string,
  blocks: readonly IEventBlockNode[] = [textBlock('hello')],
): IEventSetRecord {
  return { id, trigger, data: { version: EVENT_NEUTRAL_VERSION, trigger, blocks } };
}

/** 测试用的面板与端口 */
interface IEventPanelHarness {
  /** 已构造但未必初始化的面板 */
  readonly panel: EventPanel;
  /** 内存事件集端口 */
  readonly port: IFakeEventSetPort;
}

interface IHarnessOptions {
  /** 初始事件记录 */
  readonly records: readonly IEventSetRecord[];
  /** 注入的触发器清单；省略表示宿主未提供 */
  readonly triggers?: readonly IEventTriggerOption[];
  /** 打开参数里指定的目标事件 id；省略时打开第一条 */
  readonly targetEventId?: string;
}

/**
 * 用给定记录与触发器清单造一个真实面板（尚未初始化）
 * @param options 记录、触发器清单与目标事件
 * @returns 面板与内存事件集端口
 */
function createHarness(options: IHarnessOptions): IEventPanelHarness {
  const registry = new BlockRegistry();

  registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

  const port = createFakeEventSetPort(options.records);
  const capabilities: IEventEditorCapabilities = {
    registry,
    eventSet: port,
    translator: createFakeTranslator(),
    triggers: options.triggers,
  };
  const type = createEventPanelType(capabilities);
  const created = type.create({
    context: createFakeContext(),
    instanceId: 'panel-1',
    openParam: { target: { eventId: options.targetEventId ?? options.records[0]?.id ?? '' } },
  });

  if (!(created instanceof EventPanel)) throw new Error('事件面板工厂未返回 EventPanel');

  return { panel: created, port };
}

/**
 * 初始化面板并渲染它的缓存视图
 * @param harness 面板与端口
 */
async function start(harness: IEventPanelHarness): Promise<void> {
  await harness.panel.initialize();
  render(createElement(harness.panel.render()));
}

/**
 * 在触发器下拉里选择一个选项
 * @param label 选项显示文案
 */
async function pickTriggerOption(label: string): Promise<void> {
  const trigger = screen.getByTestId('event-trigger');
  const content = trigger.querySelector('.ant-select-content');

  if (content === null) throw new Error('触发器下拉未渲染内容区');

  fireEvent.mouseDown(content);
  await act(async (): Promise<void> => {});
  fireEvent.click(screen.getByText(label));
}

/**
 * 用默认回调渲染一个独立工具栏
 * @param dirty 是否有未保存改动
 * @param saving 是否正在保存
 * @param readonly 是否只读
 */
function renderToolbar(dirty: boolean, saving: boolean, readonly: boolean): void {
  render(
    createElement(EventToolbar, {
      id: 'custom-1',
      trigger: 'on-enter',
      triggerOptions: [{ id: 'on-enter', label: '进入地图' }],
      triggerCatalogAvailable: true,
      readonly,
      dirty,
      saving,
      onSetTrigger: (): void => {},
      onSave: (): void => {},
    }),
  );
}

describe('工具栏保存按钮禁用', () => {
  // 没有未保存改动时禁用，并在 title 里说明原因
  it('无脏改动时禁用保存并给出原因', () => {
    renderToolbar(false, false, false);

    const save = screen.getByTestId('event-save');

    expect(save.hasAttribute('disabled')).toBe(true);
    expect(save.getAttribute('title')).toBe('没有未保存的改动。');
  });

  // 保存中禁用，并显示「正在保存…」
  it('保存中禁用保存并显示正在保存', () => {
    renderToolbar(true, true, false);

    expect(screen.getByTestId('event-save').hasAttribute('disabled')).toBe(true);
    expect(screen.getByTestId('event-save').getAttribute('title')).toBe('正在保存，请稍候。');
    expect(screen.getByTestId('event-saving').textContent).toContain('正在保存…');
  });

  // 只读时禁用保存，并在 title 里说明只读
  it('只读时禁用保存并给出原因', () => {
    renderToolbar(true, false, true);

    expect(screen.getByTestId('event-save').hasAttribute('disabled')).toBe(true);
    expect(screen.getByTestId('event-save').getAttribute('title')).toBe('事件处于只读状态，无法保存。');
  });

  // 有脏改动且可写时保存可用，且没有禁用原因
  it('有脏改动时可保存', () => {
    renderToolbar(true, false, false);

    const save = screen.getByTestId('event-save');

    expect(save.hasAttribute('disabled')).toBe(false);
    expect(save.getAttribute('title')).toBeNull();
  });
});

describe('触发器清单发布', () => {
  // 注入清单后，就绪态的 triggerOptions 与清单逐项相同，工具栏渲染可编辑下拉
  it('就绪后 triggerOptions 等于注入清单', async () => {
    const triggers: readonly IEventTriggerOption[] = [
      { id: 'on-enter', label: '进入地图' },
      { id: 'on-leave', label: '离开地图' },
    ];
    const harness = createHarness({ records: [createRecord('custom-1', 'on-enter')], triggers });

    await start(harness);

    expect(harness.panel['store'].state.triggerOptions).toEqual(triggers);
    expect(harness.panel['store'].state.triggerCatalogAvailable).toBe(true);
    expect(screen.queryByTestId('event-trigger')).not.toBeNull();
    expect(screen.queryByTestId('event-trigger-readonly')).toBeNull();
  });

  // 未注入清单时触发器降级为只读文本，并带宿主未提供清单的 title
  it('未注入清单时触发器只读', async () => {
    const harness = createHarness({ records: [createRecord('custom-1', 'on-enter')] });

    await start(harness);

    expect(harness.panel['store'].state.triggerOptions).toEqual([]);
    expect(harness.panel['store'].state.triggerCatalogAvailable).toBe(false);
    expect(screen.queryByTestId('event-trigger')).toBeNull();

    const readonly = screen.getByTestId('event-trigger-readonly');

    expect(readonly.textContent).toBe('on-enter');
    expect(readonly.getAttribute('title')).toBe('宿主未提供触发器清单，无法修改触发器。');
  });

  // 内部事件的触发器只读，并带锁与内部事件的 title
  it('内部事件触发器只读且带锁', async () => {
    const harness = createHarness({
      records: [createRecord('@internal/init', 'on-enter')],
      triggers: [{ id: 'on-enter', label: '进入地图' }],
      targetEventId: '@internal/init',
    });

    await start(harness);

    const readonly = screen.getByTestId('event-trigger-readonly');

    expect(readonly.getAttribute('title')).toBe('内部事件的触发器不可修改。');
    expect(readonly.querySelector('svg')).not.toBeNull();
    expect(screen.queryByTestId('event-trigger')).toBeNull();
  });

  // 当前值不在清单里时显示「(未知触发器) 原值」，仍可以从清单重选
  it('未知触发器显示未知前缀', async () => {
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-mystery')],
      triggers: [{ id: 'on-enter', label: '进入地图' }],
    });

    await start(harness);

    expect(screen.getByTestId('event-trigger').textContent).toContain('(未知触发器) on-mystery');
  });
});

describe('保存', () => {
  // 保存成功：写回端口、清掉未保存标记、通知行显示已保存
  it('保存成功后清脏并把触发器写回端口', async () => {
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter')],
      triggers: [
        { id: 'on-enter', label: '进入地图' },
        { id: 'on-leave', label: '离开地图' },
      ],
    });

    await start(harness);
    await pickTriggerOption('离开地图');

    expect(harness.panel['store'].state.trigger).toBe('on-leave');
    expect(harness.panel['store'].state.dirty).toBe(true);

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-save'));
    });

    const record = await harness.port.read('custom-1');

    expect(record?.trigger).toBe('on-leave');
    expect(harness.panel['store'].state.dirty).toBe(false);
    expect(harness.panel['store'].state.notice).toBe('已保存');
    expect(screen.queryByTestId('event-unsaved')).toBeNull();
  });

  // 保存失败：保留脏状态，通知行给出原因且提示修改仍保留
  it('保存失败保留脏状态并显示原因', async () => {
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter')],
      triggers: [
        { id: 'on-enter', label: '进入地图' },
        { id: 'on-leave', label: '离开地图' },
      ],
    });

    await start(harness);
    harness.port.failingWriteIds.add('custom-1');
    await pickTriggerOption('离开地图');

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-save'));
    });

    const notice = screen.getByTestId('event-notice').textContent ?? '';

    expect(harness.panel['store'].state.dirty).toBe(true);
    expect(notice).toContain('保存失败');
    expect(notice).toContain('修改仍保留在面板中');
    expect(screen.queryByTestId('event-unsaved')).not.toBeNull();
  });
});

describe('正文读取失败重试', () => {
  // 首次读取失败显示错误与重试；点击重试后重新读取成功，积木树渲染出来
  it('读取失败后点重试恢复', async () => {
    const harness = createHarness({ records: [createRecord('custom-1', 'on-enter')] });
    const originalRead = harness.port.read.bind(harness.port);
    let failed = false;

    harness.port.read = (id: string): Promise<IEventSetRecord | null> => {
      if (failed) return originalRead(id);

      failed = true;
      return Promise.reject(new Error('磁盘读取失败'));
    };

    await start(harness);

    expect(screen.queryByTestId('event-error')).not.toBeNull();
    expect(screen.getByTestId('event-error').textContent).toContain('磁盘读取失败');

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-retry'));
    });

    expect(harness.panel['store'].state.status).toBe(EventPanelStatus.Ready);
    expect(screen.queryByTestId('event-error')).toBeNull();
    expect(screen.queryByTestId('event-block-tree')).not.toBeNull();
  });
});
