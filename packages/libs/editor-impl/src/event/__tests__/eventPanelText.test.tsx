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
  EventUndoType,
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

/**
 * 造一份只把触发器改成 `on-leave` 的中立结构文本，块内容与基线相同
 * @returns 严格 JSON 文本
 */
function triggerChangedDraft(): string {
  return JSON.stringify({ version: EVENT_NEUTRAL_VERSION, trigger: 'on-leave', blocks: [textBlock('hello')] }, null, 2);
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
  /** 打开参数里指定的事件 id；省略时打开第一条 */
  readonly targetEventId?: string;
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
    openParam: { target: { eventId: options.targetEventId ?? records[0]?.id ?? '' } },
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
 * 切到真实格式只读视图并等待视图刷新
 * @param harness 面板与端口
 */
async function openRealView(harness: ITextHarness): Promise<void> {
  await act(async (): Promise<void> => {
    harness.panel.setViewMode(EventViewMode.Real);
  });
}

/**
 * 点击复制并等待异步反馈落定
 */
async function clickCopy(): Promise<void> {
  await act(async (): Promise<void> => {
    fireEvent.click(screen.getByTestId('event-copy'));
    await Promise.resolve();
    await Promise.resolve();
  });
}

/**
 * 点击视图条上的一个中文选项并等待视图刷新
 * @param label 选项文案
 */
async function clickView(label: string): Promise<void> {
  await act(async (): Promise<void> => {
    fireEvent.click(screen.getByText(label));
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

describe('真实格式只读视图', () => {
  // 真实格式只渲染 pre，不出现可编辑文本域
  it('真实格式渲染只读 pre', async () => {
    const harness = await start();

    await openRealView(harness);

    const pre = screen.getByTestId('event-real-text');

    expect(pre.tagName).toBe('PRE');
    expect(pre.className).toContain('eevent-text-readonly');
    expect(screen.queryByTestId('event-text-editor')).toBeNull();
    expect(harness.panel['store'].state.realText).toContain('hello');
  });

  // 复制成功：按钮短暂显示「已复制」，能力收到真实文本，通知行同步
  it('复制成功显示已复制并调用注入能力', async () => {
    const harness = await start({ copy: 'ok' });

    await openRealView(harness);

    const realText = screen.getByTestId('event-real-text').textContent ?? '';

    await clickCopy();

    expect(harness.copied).toEqual([realText]);
    expect(screen.getByTestId('event-copy').textContent).toBe('已复制');
    expect(harness.panel['store'].state.notice).toBe('已复制');
  });

  // 复制失败：按钮显示「复制失败」，通知行给出原因
  it('复制失败显示复制失败并进通知行', async () => {
    const harness = await start({ copy: 'fail' });

    await openRealView(harness);
    await clickCopy();

    expect(screen.getByTestId('event-copy').textContent).toBe('复制失败');
    expect(harness.panel['store'].state.notice).toContain('复制失败');
  });

  // 无复制能力：按钮禁用且 title 说明宿主未提供
  it('无复制能力时按钮禁用', async () => {
    const harness = await start();

    await openRealView(harness);

    const button = screen.getByTestId('event-copy');

    expect(button.hasAttribute('disabled')).toBe(true);
    expect(button.getAttribute('title')).toBe('宿主未提供复制能力。');
  });

  // 转译失败：显示状态块与原因，复制禁用；重试成功后恢复真实文本
  it('转译失败显示状态块且重试可恢复', async () => {
    const harness = await start({ copy: 'ok' });

    harness.translator.setFailing(true);
    await openRealView(harness);

    const error = screen.getByTestId('event-translate-error');

    expect(error.textContent).toContain('无法生成真实格式文本');
    expect(error.textContent).toContain('假转译器被切换为失败');
    expect(screen.getByTestId('event-copy').hasAttribute('disabled')).toBe(true);

    harness.translator.setFailing(false);

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-translate-retry'));
    });

    expect(screen.queryByTestId('event-translate-error')).toBeNull();
    expect(screen.getByTestId('event-real-text').textContent).toContain('hello');
  });

  // 每次切到真实格式都重新转译，看到的是当前树写入的内容
  it('切回真实格式会重新生成文本', async () => {
    const harness = await start();

    await openRealView(harness);

    const before = screen.getByTestId('event-real-text').textContent ?? '';

    await act(async (): Promise<void> => {
      harness.panel.setViewMode(EventViewMode.Blocks);
      harness.panel.setParam('0', 'text', 'changed');
      harness.panel.setViewMode(EventViewMode.Real);
    });

    const after = screen.getByTestId('event-real-text').textContent ?? '';

    expect(after).not.toBe(before);
    expect(after).toContain('changed');
  });
});

describe('真实格式刷新与结构文本同步', () => {
  // 真实格式视图停留时应用一次整树撤销，右侧 pre 立即重算为新树
  it('真实格式视图在撤销后重算', async () => {
    const harness = await start();

    await openRealView(harness);
    expect(screen.getByTestId('event-real-text').textContent).toContain('hello');

    await act(async (): Promise<void> => {
      await harness.panel.undo({
        type: EventUndoType.ReplaceTree,
        data: {
          eventId: 'custom-1',
          before: { version: EVENT_NEUTRAL_VERSION, trigger: 'on-enter', blocks: [textBlock('撤销后')] },
          after: { version: EVENT_NEUTRAL_VERSION, trigger: 'on-enter', blocks: [textBlock('hello')] },
        },
      });
    });

    expect(screen.getByTestId('event-real-text').textContent).toContain('撤销后');
  });

  // 真实格式视图停留时改触发器，右侧 pre 立即重算并带上新触发器
  it('真实格式视图在改触发器后重算', async () => {
    const harness = await start();

    await openRealView(harness);
    expect(screen.getByTestId('event-real-text').textContent).toContain('on-enter');

    await act(async (): Promise<void> => {
      harness.panel.setTrigger('on-leave');
    });

    expect(screen.getByTestId('event-real-text').textContent).toContain('on-leave');
  });

  // 撤销载荷带有不可序列化值：不抛异常、写通知行、保留上一份结构文本
  it('不可序列化快照不抛异常', async () => {
    const harness = await start();
    const beforeText = harness.panel['store'].state.textDraft;
    const bad: INeutralEvent = {
      version: EVENT_NEUTRAL_VERSION,
      trigger: 'on-enter',
      blocks: [{ type: 'data.text', params: { text: 'bad', score: Number.NaN }, bodies: {}, values: {} }],
    };
    const good: INeutralEvent = {
      version: EVENT_NEUTRAL_VERSION,
      trigger: 'on-enter',
      blocks: [textBlock('hello')],
    };

    await act(async (): Promise<void> => {
      await harness.panel.undo({
        type: EventUndoType.ReplaceTree,
        data: { eventId: 'custom-1', before: bad, after: good },
      });
    });

    expect(harness.panel['store'].state.notice).toContain('无法序列化');
    expect(harness.panel['store'].state.textDraft).toBe(beforeText);
  });

  // 改触发器后中立文本同步为新触发器，应用文本不会再改回旧值
  it('改触发器后中立文本同步', async () => {
    const harness = await start();

    await openNeutralView(harness);

    await act(async (): Promise<void> => {
      harness.panel.setTrigger('on-leave');
    });

    expect(harness.panel['store'].state.textDraft).toContain('on-leave');

    await act(async (): Promise<void> => {
      harness.panel.applyTextDraft();
    });

    expect(harness.panel['store'].state.trigger).toBe('on-leave');
  });
});

describe('视图条与三视图切换', () => {
  // 视图条渲染三个中文选项，点击后依次切到文本视图与积木视图
  it('三个视图选项可切换', async () => {
    const harness = await start();

    expect(screen.getByTestId('event-view-toggle')).not.toBeNull();
    expect(screen.getByText('积木')).not.toBeNull();
    expect(screen.getByText('中立结构')).not.toBeNull();
    expect(screen.getByText('真实格式')).not.toBeNull();

    await clickView('中立结构');

    expect(screen.queryByTestId('event-text-editor')).not.toBeNull();

    await clickView('真实格式');

    expect(screen.queryByTestId('event-real-text')).not.toBeNull();

    await clickView('积木');

    expect(screen.queryByTestId('event-block-search')).not.toBeNull();
    expect(harness.panel['store'].state.viewMode).toBe(EventViewMode.Blocks);
  });

  // 从中立视图带未应用草稿切走：先应用再切到积木
  it('带未应用草稿切走会先应用', async () => {
    const harness = await start();

    await clickView('中立结构');
    changeText(textDraftOf('from-draft'));
    await clickView('积木');

    const state = harness.panel['store'].state;

    expect(state.viewMode).toBe(EventViewMode.Blocks);
    expect(state.rows[0]?.node.params.text).toBe('from-draft');
    expect(state.dirty).toBe(true);
  });

  // 未应用草稿解析失败：停留中立视图，保留文本与树
  it('草稿非法时切走会停留在中立视图', async () => {
    const harness = await start();

    await clickView('中立结构');
    changeText('{ not json');
    await clickView('积木');

    const state = harness.panel['store'].state;

    expect(state.viewMode).toBe(EventViewMode.Neutral);
    expect(screen.queryByTestId('event-text-editor')).not.toBeNull();
    expect(screen.queryByTestId('event-text-error')).not.toBeNull();
    expect(state.rows[0]?.node.params.text).toBe('hello');
  });
});

describe('面板级错误与搜索接线', () => {
  // 面板级读取失败由 EventStatusBlock 渲染，重试按钮可重新打开事件
  it('读取失败用状态块渲染并可重试', async () => {
    const harness = await start({ targetEventId: 'missing' });

    const error = screen.getByTestId('event-error');

    expect(error.className).toContain('eevent-state');
    expect(error.textContent).toContain('事件读取失败');

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-retry'));
    });

    expect(screen.queryByTestId('event-error')).toBeNull();
    expect(harness.panel['store'].state.rows[0]?.node.params.text).toBe('hello');
  });

  // BlockSearchPopover 迁到 EventEditorView 后，搜索插入仍然生效
  it('搜索弹层仍可插入积木', async () => {
    const harness = await start();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-block-search'));
    });

    expect(screen.queryByTestId('event-block-search-popover')).not.toBeNull();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-block-search-item-data.text'));
    });

    expect(harness.panel['store'].state.rows.length).toBe(2);
  });
});

describe('内部事件触发器守卫', () => {
  // 中立文本改触发器后应用：保留原触发器、给出提示、草稿回到与基线一致的未脏状态
  it('应用内部事件文本时保留原触发器并提示不可修改', async () => {
    const harness = await start({
      records: [createRecord('@internal/demo', 'on-enter')],
      targetEventId: '@internal/demo',
    });

    await openNeutralView(harness);
    changeText(triggerChangedDraft());

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-text-apply'));
    });

    const state = harness.panel['store'].state;

    expect(state.trigger).toBe('on-enter');
    expect(state.notice).toContain('内部事件触发器不可修改');
    expect(state.dirty).toBe(false);
    expect(state.textDraft).toContain('on-enter');
    expect(state.textDraft).not.toContain('on-leave');
  });

  // 从中立结构直接切到真实格式：同样应用草稿并保留原触发器
  it('切到真实格式时保留内部事件原触发器', async () => {
    const harness = await start({
      records: [createRecord('@internal/demo', 'on-enter')],
      targetEventId: '@internal/demo',
    });

    await openNeutralView(harness);
    changeText(triggerChangedDraft());
    await openRealView(harness);

    const state = harness.panel['store'].state;

    expect(state.trigger).toBe('on-enter');
    expect(state.realText).toContain('on-enter');
    expect(state.realText).not.toContain('on-leave');
  });

  // 保存后端口记录触发器不变
  it('保存后端口记录触发器不变', async () => {
    const harness = await start({
      records: [createRecord('@internal/demo', 'on-enter')],
      targetEventId: '@internal/demo',
    });

    await openNeutralView(harness);
    changeText(triggerChangedDraft());

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-text-apply'));
    });

    let saved = false;

    await act(async (): Promise<void> => {
      saved = await harness.panel.save();
    });

    const record = await harness.port.read('@internal/demo');

    expect(saved).toBe(true);
    expect(record?.trigger).toBe('on-enter');
    expect(record?.data).toMatchObject({ trigger: 'on-enter' });
  });

  // 保存守卫直接拒绝被改写的内部触发器：不经过文本应用，第二道防线仍生效
  it('保存守卫直接拒绝被改写的内部触发器', async () => {
    const harness = await start({
      records: [createRecord('@internal/demo', 'on-enter')],
      targetEventId: '@internal/demo',
    });
    const neutral = harness.panel['neutral'];

    if (neutral === undefined) throw new Error('内部事件没有打开中立树');

    const next: INeutralEvent = { ...neutral, trigger: 'on-leave' };
    const serialized = serializeNeutralEvent(next);

    harness.panel['neutral'] = next;
    harness.panel['publish']({ textDraft: serialized });
    harness.panel['textBaseline'] = serialized;

    let saved = true;

    await act(async (): Promise<void> => {
      saved = await harness.panel.save();
    });

    const record = await harness.port.read('@internal/demo');

    expect(saved).toBe(false);
    expect(harness.panel['store'].state.notice).toContain('内部事件触发器不可修改，已拒绝保存');
    expect(record?.trigger).toBe('on-enter');
    expect(record?.data).toEqual(createRecord('@internal/demo', 'on-enter').data);
  });
});
