import { IEditorPanelContext, PanelCloseChoice } from '@motajs/editor-core';
import { act, cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { EVENT_NEUTRAL_VERSION } from '../constants';
import { EventPanel } from '../eventPanel';
import { createEventPanelType } from '../eventPanelType';
import { BlockRegistry } from '../registry';
import {
  IEventBlockNode,
  IEventEditorCapabilities,
  IEventSetRecord,
  IEventTranslateResult,
  INeutralEvent,
} from '../types';
import { createFakeEventSetPort, createFakeTranslator, EVENT_TEST_SCHEMAS, IFakeEventSetPort } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 事件面板的切换三态与关闭三态：未保存改动必须经三态表态，不得静默丢弃。
// 每个用例都渲染真实面板视图，选择通过对话框按钮投递，断言最终落在面板字段与端口记录上。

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
 * @returns 事件记录
 */
function createRecord(id: string, trigger: string): IEventSetRecord {
  return { id, trigger, data: { version: EVENT_NEUTRAL_VERSION, trigger, blocks: [textBlock('hello')] } };
}

/** 测试用的面板与端口 */
interface IEventPanelHarness {
  /** 已初始化的面板 */
  readonly panel: EventPanel;
  /** 内存事件集端口 */
  readonly port: IFakeEventSetPort;
}

/**
 * 造一个已初始化的真实面板并渲染它的缓存视图
 * @param records 初始事件记录
 * @param targetEventId 打开参数里指定的事件 id；省略时打开第一条
 * @returns 面板与内存事件集端口
 */
async function start(records: readonly IEventSetRecord[], targetEventId?: string): Promise<IEventPanelHarness> {
  const registry = new BlockRegistry();

  registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

  const port = createFakeEventSetPort(records);
  const fake = createFakeTranslator();
  const capabilities: IEventEditorCapabilities = {
    registry,
    eventSet: port,
    translator: {
      toNeutral(record: IEventSetRecord): IEventTranslateResult<INeutralEvent> {
        if (typeof record.data !== 'string') return fake.toNeutral(record);

        return { ok: true, diagnostics: [], value: JSON.parse(record.data) as INeutralEvent };
      },
      toReal(neutral: INeutralEvent): IEventTranslateResult<unknown> {
        return fake.toReal(neutral);
      },
    },
    triggers: [
      { id: 'on-enter', label: '进入地图' },
      { id: 'on-leave', label: '离开地图' },
    ],
  };
  const type = createEventPanelType(capabilities);
  const created = type.create({
    context: createFakeContext(),
    instanceId: 'panel-1',
    openParam: { target: { eventId: targetEventId ?? records[0]?.id ?? '' } },
  });

  if (!(created instanceof EventPanel)) throw new Error('事件面板工厂未返回 EventPanel');

  await created.initialize();
  render(createElement(created.render()));

  return { panel: created, port };
}

/**
 * 造一条「当前事件有未保存改动」的脏状态
 * @param harness 面板与端口
 */
function makeDirty(harness: IEventPanelHarness): void {
  harness.panel.setTrigger('on-leave');
}

/**
 * 点另一个事件行，触发切换流程并等待弹窗出现
 * @param id 目标事件 id
 */
async function requestSwitch(id: string): Promise<void> {
  await act(async (): Promise<void> => {
    fireEvent.click(screen.getByTestId(`event-list-item-${id}`));
  });
}

describe('切换事件三态', () => {
  // 保存并切换：先写盘再换事件，脏状态清掉
  it('保存并切换会保存当前事件再打开目标事件', async () => {
    const harness = await start([createRecord('custom-1', 'on-enter'), createRecord('custom-2', 'on-enter')]);

    makeDirty(harness);
    await requestSwitch('custom-2');

    expect(screen.queryByTestId('event-switch-dialog')).not.toBeNull();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-switch-save'));
    });

    expect(harness.port.records.get('custom-1')?.trigger).toBe('on-leave');
    expect(harness.panel['store'].state.currentEventId).toBe('custom-2');
    expect(harness.panel['store'].state.dirty).toBe(false);
    expect(screen.queryByTestId('event-switch-dialog')).toBeNull();
  });

  // 不保存切换：丢弃草稿，端口保持原值
  it('不保存切换会丢弃草稿并打开目标事件', async () => {
    const harness = await start([createRecord('custom-1', 'on-enter'), createRecord('custom-2', 'on-enter')]);

    makeDirty(harness);
    await requestSwitch('custom-2');

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-switch-discard'));
    });

    expect(harness.port.records.get('custom-1')?.trigger).toBe('on-enter');
    expect(harness.panel['store'].state.currentEventId).toBe('custom-2');
    expect(harness.panel['store'].state.dirty).toBe(false);
  });

  // 取消：留在当前事件，未保存改动仍然保留
  it('取消切换会留在当前事件且保持脏', async () => {
    const harness = await start([createRecord('custom-1', 'on-enter'), createRecord('custom-2', 'on-enter')]);

    makeDirty(harness);
    await requestSwitch('custom-2');

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-switch-cancel'));
    });

    expect(harness.panel['store'].state.currentEventId).toBe('custom-1');
    expect(harness.panel['store'].state.dirty).toBe(true);
    expect(screen.queryByTestId('event-switch-dialog')).toBeNull();
  });

  // 保存失败：停留在当前事件，草稿不丢，通知行给出原因
  it('保存并切换失败会留在当前事件并显示错误', async () => {
    const harness = await start([createRecord('custom-1', 'on-enter'), createRecord('custom-2', 'on-enter')]);

    harness.port.failingWriteIds.add('custom-1');
    makeDirty(harness);
    await requestSwitch('custom-2');

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-switch-save'));
    });

    expect(harness.panel['store'].state.currentEventId).toBe('custom-1');
    expect(harness.panel['store'].state.dirty).toBe(true);
    expect(screen.getByTestId('event-notice').textContent).toContain('保存失败');
    expect(screen.getByTestId('event-list-item-custom-1').getAttribute('aria-current')).toBe('true');
  });
});

describe('关闭标签三态', () => {
  // 干净时直接放行：返回 Save 且不弹框
  it('没有脏改动时直接返回保存', async () => {
    const harness = await start([createRecord('custom-1', 'on-enter')]);

    let choice: PanelCloseChoice = PanelCloseChoice.Cancel;

    await act(async (): Promise<void> => {
      choice = await harness.panel.onRequestClose();
    });

    expect(choice).toBe(PanelCloseChoice.Save);
    expect(screen.queryByTestId('panel-close-dialog')).toBeNull();
  });

  // 保存并关闭：弹框出现，选择保存后写盘一次并返回 Save
  it('保存并关闭会写盘并返回 Save', async () => {
    const harness = await start([createRecord('custom-1', 'on-enter')]);

    makeDirty(harness);

    let closing: Promise<PanelCloseChoice> = Promise.resolve(PanelCloseChoice.Cancel);

    await act(async (): Promise<void> => {
      closing = harness.panel.onRequestClose();
    });

    expect(screen.queryByTestId('panel-close-dialog')).not.toBeNull();

    let choice: PanelCloseChoice = PanelCloseChoice.Cancel;

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('panel-close-save'));
    });
    await act(async (): Promise<void> => {
      choice = await closing;
    });

    expect(choice).toBe(PanelCloseChoice.Save);
    expect(harness.port.records.get('custom-1')?.trigger).toBe('on-leave');
    expect(screen.queryByTestId('panel-close-dialog')).toBeNull();
  });

  // 不保存关闭：返回 Discard，一次盘都不写
  it('不保存关闭返回 Discard 且不写盘', async () => {
    const harness = await start([createRecord('custom-1', 'on-enter')]);

    makeDirty(harness);

    let closing: Promise<PanelCloseChoice> = Promise.resolve(PanelCloseChoice.Cancel);

    await act(async (): Promise<void> => {
      closing = harness.panel.onRequestClose();
    });

    let choice: PanelCloseChoice = PanelCloseChoice.Save;

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('panel-close-discard'));
    });
    await act(async (): Promise<void> => {
      choice = await closing;
    });

    expect(choice).toBe(PanelCloseChoice.Discard);
    expect(harness.port.records.get('custom-1')?.trigger).toBe('on-enter');
    expect(screen.queryByTestId('panel-close-dialog')).toBeNull();
  });

  // 取消关闭：返回 Cancel，标签与脏状态都保留
  it('取消关闭返回 Cancel 且保持脏', async () => {
    const harness = await start([createRecord('custom-1', 'on-enter')]);

    makeDirty(harness);

    let closing: Promise<PanelCloseChoice> = Promise.resolve(PanelCloseChoice.Save);

    await act(async (): Promise<void> => {
      closing = harness.panel.onRequestClose();
    });

    let choice: PanelCloseChoice = PanelCloseChoice.Save;

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('panel-close-cancel'));
    });
    await act(async (): Promise<void> => {
      choice = await closing;
    });

    expect(choice).toBe(PanelCloseChoice.Cancel);
    expect(harness.panel['store'].state.dirty).toBe(true);
    expect(screen.queryByTestId('panel-close-dialog')).toBeNull();
  });
});

describe('不保存关闭后的兜底', () => {
  // onDiscard 把基线抬到当前树；随后 dispose 与 save 都不写盘
  it('onDiscard 之后 dispose 与 save 都是空操作', async () => {
    const harness = await start([createRecord('custom-1', 'on-enter')]);

    makeDirty(harness);

    let closing: Promise<PanelCloseChoice> = Promise.resolve(PanelCloseChoice.Cancel);

    await act(async (): Promise<void> => {
      closing = harness.panel.onRequestClose();
    });
    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('panel-close-discard'));
    });
    await act(async (): Promise<void> => {
      await closing;
    });

    harness.panel.onDiscard();

    expect(harness.panel['store'].state.dirty).toBe(false);

    await act(async (): Promise<void> => {
      await harness.panel.dispose();
      await harness.panel.save();
    });

    expect(harness.port.records.get('custom-1')?.trigger).toBe('on-enter');
    expect(harness.panel['store'].state.dirty).toBe(false);
  });

  // dispose 会结算未决的关闭弹窗，等待方拿到 Cancel 而不是永远悬着
  it('dispose 结算未决的关闭弹窗为取消', async () => {
    const harness = await start([createRecord('custom-1', 'on-enter')]);

    makeDirty(harness);

    let closing: Promise<PanelCloseChoice> = Promise.resolve(PanelCloseChoice.Save);

    await act(async (): Promise<void> => {
      closing = harness.panel.onRequestClose();
    });

    let choice: PanelCloseChoice = PanelCloseChoice.Save;

    await act(async (): Promise<void> => {
      await harness.panel.dispose();
    });
    await act(async (): Promise<void> => {
      choice = await closing;
    });

    expect(choice).toBe(PanelCloseChoice.Cancel);
    expect(harness.panel['store'].state.dirty).toBe(true);
  });
});
