import { IEditorPanelContext } from '@motajs/editor-core';
import { act, cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { EventTextView } from '../components/EventTextView';
import { EVENT_NEUTRAL_VERSION } from '../constants';
import { EventPanel } from '../eventPanel';
import { createEventPanelType } from '../eventPanelType';
import { serializeNeutralEvent } from '../model';
import { BlockRegistry } from '../registry';
import {
  EventViewMode,
  IEventBlockNode,
  IEventEditorCapabilities,
  IEventSetRecord,
  IEventTranslateResult,
  INeutralEvent,
} from '../types';
import {
  createFakeEventSetPort,
  createFakeTranslator,
  EVENT_TEST_SCHEMAS,
  IFakeEventSetPort,
  IFakeTranslator,
} from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 事件面板的双视图与文本草稿：中立结构可编辑、应用 / 还原 / 解析失败、保存前先应用。
// 每个用例都渲染真实面板，文本变化与按钮点击走真实 DOM，断言落在面板字段与内存端口上。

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

/**
 * 造一份只含单个文本块的中立结构文本
 * @param text 文本内容
 * @returns 严格 JSON 文本
 */
function textDraftOf(text: string): string {
  return JSON.stringify({ version: EVENT_NEUTRAL_VERSION, trigger: 'on-enter', blocks: [textBlock(text)] }, null, 2);
}

/** 测试用的面板、端口与转译器 */
interface ITextHarness {
  /** 已初始化的面板 */
  readonly panel: EventPanel;
  /** 内存事件集端口 */
  readonly port: IFakeEventSetPort;
  /** 可切换失败的转译器 */
  readonly translator: IFakeTranslator;
  /** 复制能力实际收到的文本；无复制能力时为空 */
  readonly copied: readonly string[];
}

/** 测试面板的构造选项 */
interface ITextHarnessOptions {
  /** 初始事件记录；省略时用一条 `custom-1` */
  readonly records?: readonly IEventSetRecord[];
  /** 复制能力：`ok` 成功、`fail` 拒绝；省略表示宿主未提供 */
  readonly copy?: 'ok' | 'fail';
}

/**
 * 造一个已初始化的真实面板并渲染它的缓存视图
 * @param options 记录与复制能力
 * @returns 面板、端口、转译器与复制记录
 */
async function start(options: ITextHarnessOptions = {}): Promise<ITextHarness> {
  const registry = new BlockRegistry();

  registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

  const records = options.records ?? [createRecord('custom-1', 'on-enter')];
  const port = createFakeEventSetPort(records);
  const fake = createFakeTranslator();
  const copied: string[] = [];
  const copy =
    options.copy === undefined
      ? undefined
      : {
          copyText: async (text: string): Promise<void> => {
            if (options.copy === 'fail') throw new Error('clipboard unavailable');

            copied.push(text);
          },
        };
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
    copy,
  };
  const type = createEventPanelType(capabilities);
  const created = type.create({
    context: createFakeContext(),
    instanceId: 'panel-1',
    openParam: { target: { eventId: records[0]?.id ?? '' } },
  });

  if (!(created instanceof EventPanel)) throw new Error('事件面板工厂未返回 EventPanel');

  await created.initialize();
  render(createElement(created.render()));

  return { panel: created, port, translator: fake, copied };
}

/**
 * 切到中立结构文本视图并等待视图刷新
 * @param harness 面板与端口
 */
async function openNeutralView(harness: ITextHarness): Promise<void> {
  await act(async (): Promise<void> => {
    harness.panel.setViewMode(EventViewMode.Neutral);
  });
}

/**
 * 把文本域内容改成给定文本
 * @param text 新文本
 */
function changeText(text: string): void {
  fireEvent.change(screen.getByTestId('event-text-editor'), { target: { value: text } });
}

describe('中立结构文本：应用与还原', () => {
  // 应用成功：替换积木树、标记脏并切回积木视图
  it('应用合法文本后切回积木并替换树', async () => {
    const harness = await start();

    await openNeutralView(harness);
    changeText(textDraftOf('applied'));

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-text-apply'));
    });

    const state = harness.panel['store'].state;

    expect(state.viewMode).toBe(EventViewMode.Blocks);
    expect(state.rows[0]?.node.params.text).toBe('applied');
    expect(state.dirty).toBe(true);
    expect(state.textError).toBeNull();
  });

  // 解析失败：保留文本与原树，显示错误，不替换树
  it('应用非法文本保留文本与原树并显示错误', async () => {
    const harness = await start();

    await openNeutralView(harness);
    changeText('{ not json');

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-text-apply'));
    });

    const state = harness.panel['store'].state;

    expect(state.viewMode).toBe(EventViewMode.Neutral);
    expect(state.textDraft).toBe('{ not json');
    expect(state.rows[0]?.node.params.text).toBe('hello');
    expect(state.textError).toContain('结构文本无法解析');
    expect((screen.getByTestId('event-text-editor') as HTMLTextAreaElement).value).toBe('{ not json');
  });

  // 还原：丢弃草稿并从当前树重新序列化
  it('还原文本会按当前树重新序列化', async () => {
    const harness = await start();

    await openNeutralView(harness);
    changeText('{ not json');

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-text-revert'));
    });

    const state = harness.panel['store'].state;
    const expected = serializeNeutralEvent({
      version: EVENT_NEUTRAL_VERSION,
      trigger: 'on-enter',
      blocks: [textBlock('hello')],
    });

    expect(state.textDraft).toBe(expected);
    expect(state.textError).toBeNull();
    expect((screen.getByTestId('event-text-editor') as HTMLTextAreaElement).value).toBe(expected);
  });

  // 文本域内 Ctrl+Z 停止冒泡，交给原生撤销
  it('文本域内 Ctrl+Z 不冒泡到外壳', () => {
    let bubbled = false;

    render(
      <div
        onKeyDown={(): void => {
          bubbled = true;
        }}
      >
        <EventTextView
          text=""
          error={null}
          onChange={(): void => {}}
          onApply={(): void => {}}
          onRevert={(): void => {}}
        />
      </div>,
    );

    fireEvent.keyDown(screen.getByTestId('event-text-editor'), { key: 'z', ctrlKey: true });

    expect(bubbled).toBe(false);
  });
});

describe('保存前先应用文本草稿', () => {
  // 保存时草稿未应用：先应用到树，再把新树写入端口
  it('保存会先应用合法文本草稿再写盘', async () => {
    const harness = await start();

    await openNeutralView(harness);
    changeText(textDraftOf('saved'));

    let saved = false;

    await act(async (): Promise<void> => {
      saved = await harness.panel.save();
    });

    expect(saved).toBe(true);
    expect(harness.panel['store'].state.dirty).toBe(false);

    const data = harness.port.records.get('custom-1')?.data;

    expect(typeof data).toBe('string');

    const written = JSON.parse(data as string) as INeutralEvent;

    expect(written.blocks[0]?.params.text).toBe('saved');
  });

  // 保存时草稿非法：拒绝保存，端口保持原值，文本与树都不丢
  it('文本草稿非法时拒绝保存', async () => {
    const harness = await start();

    await openNeutralView(harness);
    changeText('{ not json');

    let saved = true;

    await act(async (): Promise<void> => {
      saved = await harness.panel.save();
    });

    expect(saved).toBe(false);
    expect(typeof harness.port.records.get('custom-1')?.data).not.toBe('string');
    expect(harness.panel['store'].state.rows[0]?.node.params.text).toBe('hello');
    expect(harness.panel['store'].state.textDraft).toBe('{ not json');
    expect(harness.panel['store'].state.textError).toContain('结构文本无法解析');
  });
});
