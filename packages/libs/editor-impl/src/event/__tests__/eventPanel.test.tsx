import { EditorEntryKind, IEditorPanelContext } from '@motajs/editor-core';
import { act, cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { createElement, ReactElement, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventToolbar } from '../components/EventToolbar';
import { EventList } from '../components/EventList';
import { EventSideBar } from '../components/EventSideBar';
import { EVENT_NEUTRAL_VERSION, EVENT_PALETTE_PREFS_PATH } from '../constants';
import { EventPanel } from '../eventPanel';
import { createEventPanelType } from '../eventPanelType';
import { BlockRegistry } from '../registry';
import { IAssetPickerOpener, IPointSelectOpener } from '../../react/capabilities';
import { IAssetPickerOpenRequest, IPointSelectOpenRequest } from '../../react/types';
import {
  EventPaletteDisplayMode,
  EventPanelStatus,
  EventSidebarView,
  IEventBlockNode,
  IEventBlockSchema,
  IEventEditorCapabilities,
  IEventMeta,
  IEventSetRecord,
  IEventTranslateResult,
  IEventTriggerOption,
  INeutralEvent,
} from '../types';
import { createFakeEventSetPort, createFakeTranslator, EVENT_TEST_SCHEMAS, IFakeEventSetPort } from './fixtures';
import { PointParam, SelectParam } from '../params';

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

/** 内存资源上下文的写入日志 */
interface IMemoryContextLog {
  /** 每次写入的资源路径 */
  readonly writes: string[];
  /** 每次 flush 的资源路径 */
  readonly flushes: string[];
}

/**
 * 造一个带内存文件表的上下文：`.editor` 偏好读写走它，供持久化用例断言真实写盘与 flush
 * @param files 路径到文本的内存文件表
 * @param log 写入与 flush 记录
 * @returns 可交给面板工厂的上下文
 */
function createMemoryContext(files: Map<string, string>, log: IMemoryContextLog): IEditorPanelContext {
  /**
   * 造一个资源句柄
   * @param path 资源路径
   * @returns 资源句柄
   */
  const createResourceHandle = (path: string) => ({
    identifier: path,
    request: async (): Promise<string | undefined> => files.get(path),
    requestBinary: async (): Promise<Uint8Array | undefined> => {
      const text = files.get(path);

      return text === undefined ? undefined : new TextEncoder().encode(text);
    },
    write: async (data: string | Uint8Array): Promise<void> => {
      files.set(path, typeof data === 'string' ? data : '');
      log.writes.push(path);
    },
  });

  return {
    requestResource: async (path) => (files.has(path) ? createResourceHandle(path) : null),
    createResource: async (path, content) => {
      files.set(path, typeof content === 'string' ? content : '');
      log.writes.push(path);

      return createResourceHandle(path);
    },
    deleteResource: async (): Promise<void> => {},
    moveResource: async (): Promise<void> => {},
    listDirectory: async (directory) => {
      const prefix = directory === '' ? '' : `${directory}/`;
      const entries: { path: string; name: string; kind: EditorEntryKind }[] = [];

      for (const path of files.keys()) {
        if (!path.startsWith(prefix)) continue;

        const name = path.slice(prefix.length);

        if (name.includes('/')) continue;

        entries.push({ path, name, kind: EditorEntryKind.File });
      }

      return entries;
    },
    flushResource: async (path): Promise<void> => {
      log.flushes.push(path);
    },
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
  return { type: 'data.text', params: [text] };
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

/**
 * 造一个只带单个参数的叶子块
 * @param type 积木类型 id
 * @param paramId 参数 id
 * @param value 参数值
 * @returns 积木节点
 */
function paramBlock(type: string, _paramId: string, value: unknown): IEventBlockNode {
  return { type, params: [value] };
}

/** 能力用例额外注册的 schema：坐标参数块与素材参数块 */
const CAPABILITY_SCHEMAS: readonly IEventBlockSchema[] = [
  {
    type: 'demo.point',
    label: '坐标',
    category: '数据',
    params: [new PointParam()],
  },
  {
    type: 'demo.asset',
    label: '素材',
    category: '数据',
    params: [new SelectParam({ options: () => [] })],
  },
];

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
  /** 额外注册的 schema；省略时只注册测试基础块 */
  readonly extraSchemas?: readonly IEventBlockSchema[];
  /** 注入的选点能力；省略表示宿主未提供 */
  readonly pointSelect?: IPointSelectOpener;
  /** 注入的素材选择能力；省略表示宿主未提供 */
  readonly assetPicker?: IAssetPickerOpener;
  /** 注入的面板上下文；省略时用空上下文 */
  readonly context?: IEditorPanelContext;
}

/**
 * 用给定记录与触发器清单造一个真实面板（尚未初始化）
 * @param options 记录、触发器清单与目标事件
 * @returns 面板与内存事件集端口
 */
function createHarness(options: IHarnessOptions): IEventPanelHarness {
  const registry = new BlockRegistry();

  registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

  if (options.extraSchemas !== undefined) {
    registry.registerPack({ id: 'extra', version: 1, blocks: options.extraSchemas });
  }

  const port = createFakeEventSetPort(options.records);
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
    triggers: options.triggers,
    pointSelect: options.pointSelect,
    assetPicker: options.assetPicker,
  };
  const type = createEventPanelType(capabilities);
  const targetEventId = options.targetEventId ?? options.records[0]?.id;
  const created = type.create({
    context: options.context ?? createFakeContext(),
    instanceId: 'panel-1',
    openParam: targetEventId === undefined ? {} : { target: { eventId: targetEventId } },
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
 * @param textError 中立结构文本草稿的非法错误；省略表示无错误
 */
function renderToolbar(dirty: boolean, saving: boolean, textError?: string | null): void {
  render(
    createElement(EventToolbar, {
      id: 'custom-1',
      trigger: 'on-enter',
      triggerOptions: [{ id: 'on-enter', label: '进入地图' }],
      triggerCatalogAvailable: true,
      textError,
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
    renderToolbar(false, false);

    const save = screen.getByTestId('event-save');

    expect(save.hasAttribute('disabled')).toBe(true);
    expect(save.getAttribute('title')).toBe('没有未保存的改动。');
  });

  // 保存中禁用，并显示「正在保存…」
  it('保存中禁用保存并显示正在保存', () => {
    renderToolbar(true, true);

    expect(screen.getByTestId('event-save').hasAttribute('disabled')).toBe(true);
    expect(screen.getByTestId('event-save').getAttribute('title')).toBe('正在保存，请稍候。');
    expect(screen.getByTestId('event-saving').textContent).toContain('正在保存…');
  });

  // 有脏改动且可写时保存可用，且没有禁用原因
  it('有脏改动时可保存', () => {
    renderToolbar(true, false);

    const save = screen.getByTestId('event-save');

    expect(save.hasAttribute('disabled')).toBe(false);
    expect(save.getAttribute('title')).toBeNull();
  });

  // 中立结构文本存在未应用且非法的修改时禁用，title 说明该原因
  it('非法文本草稿时禁用保存并给出原因', () => {
    renderToolbar(true, false, '结构文本无法解析：意外的符号。修正后才能应用到积木。');

    const save = screen.getByTestId('event-save');

    expect(save.hasAttribute('disabled')).toBe(true);
    expect(save.getAttribute('title')).toBe('结构文本存在未应用且非法的修改。');
  });

  // 文本错误为空串 / null 时不额外禁用，脏改动仍可保存
  it('无文本错误时脏改动可保存', () => {
    renderToolbar(true, false, null);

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

  // 参数改回原值：布尔脏标记会先置位，但保存时的精确比对判定为不脏，因此不写盘
  it('改回原值后保存判定为不脏', async () => {
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter', [paramBlock('data.variable', 'name', '')])],
    });

    await start(harness);
    harness.panel.setParam('0', 0, 'hero');
    harness.panel.setParam('0', 0, '');

    const write = vi.spyOn(harness.port, 'write');

    await act(async (): Promise<void> => {
      const saved = await harness.panel.save();

      expect(saved).toBe(true);
    });

    expect(write).not.toHaveBeenCalled();
    expect(harness.panel['store'].state.dirty).toBe(false);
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

  // 错误态点重试会强制重读：不被「同 id 就返回」的短路挡住
  it('读取失败后重试会强制重读', async () => {
    const harness = createHarness({ records: [createRecord('custom-1', 'on-enter')] });
    const originalRead = harness.port.read.bind(harness.port);
    let failed = false;
    let reads = 0;

    harness.port.read = (id: string): Promise<IEventSetRecord | null> => {
      reads += 1;

      if (failed) return originalRead(id);

      failed = true;
      return Promise.reject(new Error('磁盘读取失败'));
    };

    await start(harness);

    expect(reads).toBe(1);
    expect(harness.panel['store'].state.status).toBe(EventPanelStatus.Error);

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-retry'));
    });

    expect(reads).toBe(2);
    expect(harness.panel['store'].state.status).toBe(EventPanelStatus.Ready);
    expect(screen.queryByTestId('event-error')).toBeNull();
  });
  // 错误态下再点列表里的同一事件是「重试」：必须重读，不被同 id 短路挡住
  it('读取失败后在列表里再点同一事件会重读并回到就绪态', async () => {
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter', [paramBlock('data.variable', 'name', '')])],
    });
    const originalRead = harness.port.read.bind(harness.port);
    let reads = 0;

    harness.port.read = (id: string): Promise<IEventSetRecord | null> => {
      reads += 1;

      // 第 2 次读（放弃改动后的重读）失败，模拟磁盘 / 端口报错；其余读取照常成功
      if (reads !== 2) return originalRead(id);

      return Promise.reject(new Error('磁盘读取失败'));
    };

    await start(harness);
    harness.panel.setParam('0', 0, 'hero');

    // 进入错误态用的是强制重读（R-12：普通点击不再触发重读）
    await act(async (): Promise<void> => {
      harness.panel.retryLoad();
    });

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-switch-discard'));
    });

    expect(reads).toBe(2);
    expect(harness.panel['store'].state.status).toBe(EventPanelStatus.Error);
    expect(screen.queryByTestId('event-error')).not.toBeNull();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-list-item-custom-1'));
    });

    expect(reads).toBe(3);
    expect(harness.panel['store'].state.status).toBe(EventPanelStatus.Ready);
    expect(screen.queryByTestId('event-error')).toBeNull();
    expect(screen.queryByTestId('event-block-tree')).not.toBeNull();
  });
});

/** 事件集端口上的读写计数 */
interface IEventSetCallCounters {
  /** 正文读盘次数 */
  reads: number;
  /** 写回次数 */
  writes: number;
}

/**
 * 给事件集端口的 read / write 各包一层计数，用于断言重开当前事件到底读没读盘、写没写回
 * @param port 内存事件集端口
 * @returns 随读写自增的计数器
 */
function countEventSetCalls(port: IFakeEventSetPort): IEventSetCallCounters {
  const counters: IEventSetCallCounters = { reads: 0, writes: 0 };
  const read = port.read.bind(port);
  const write = port.write.bind(port);

  port.read = (id: string): Promise<IEventSetRecord | null> => {
    counters.reads += 1;

    return read(id);
  };
  port.write = (record: IEventSetRecord): Promise<void> => {
    counters.writes += 1;

    return write(record);
  };

  return counters;
}

describe('再次打开当前事件', () => {
  // 这一组锁两件事：同 id 的普通点击一律是空操作；强制重读（retryLoad）仍然先走三态
  // 没有改动时再点当前事件：不弹窗、不重读、状态不变
  it('没有改动时再次点击当前事件不重读', async () => {
    const harness = createHarness({ records: [createRecord('custom-1', 'on-enter')] });
    const counters = countEventSetCalls(harness.port);

    await start(harness);

    expect(counters.reads).toBe(1);

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-list-item-custom-1'));
    });

    expect(counters.reads).toBe(1);
    expect(screen.queryByTestId('event-switch-dialog')).toBeNull();
    expect(harness.panel['store'].state.switchDialog.open).toBe(false);
    expect(harness.panel['store'].state.dirty).toBe(false);
  });

  // 有改动时再点当前事件仍然是空操作：不弹三态、不重读、脏状态与改动都原样保留
  it('有改动时再次点击当前事件仍然什么都不发生', async () => {
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter', [paramBlock('data.variable', 'name', '')])],
    });
    const counters = countEventSetCalls(harness.port);

    await start(harness);
    harness.panel.setParam('0', 0, 'hero');

    expect(harness.panel['store'].state.dirty).toBe(true);

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-list-item-custom-1'));
    });

    expect(screen.queryByTestId('event-switch-dialog')).toBeNull();
    expect(harness.panel['store'].state.switchDialog.open).toBe(false);
    expect(counters.reads).toBe(1);
    expect(harness.panel['store'].state.dirty).toBe(true);
    expect(harness.panel['store'].state.rows[0]?.node.params[0]).toBe('hero');
  });

  // 强制重读：有改动时先弹三态，放弃后按磁盘内容重读一次，脏状态归零，改动消失
  it('强制重读时先弹三态、放弃后按磁盘内容重读', async () => {
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter', [paramBlock('data.variable', 'name', '')])],
    });
    const counters = countEventSetCalls(harness.port);

    await start(harness);
    harness.panel.setParam('0', 0, 'hero');

    await act(async (): Promise<void> => {
      harness.panel.retryLoad();
    });

    expect(screen.queryByTestId('event-switch-dialog')).not.toBeNull();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-switch-discard'));
    });

    expect(counters.reads).toBe(2);
    expect(harness.panel['store'].state.dirty).toBe(false);
    expect(harness.panel['store'].state.rows[0]?.node.params[0]).toBe('');
  });

  // 强制重读：有改动时先弹三态，保存后先写回一次再重读一次，脏状态归零
  it('强制重读时保存后先写回再重读', async () => {
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter', [paramBlock('data.variable', 'name', '')])],
    });
    const counters = countEventSetCalls(harness.port);

    await start(harness);
    harness.panel.setParam('0', 0, 'hero');

    await act(async (): Promise<void> => {
      harness.panel.retryLoad();
    });

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-switch-save'));
    });

    expect(counters.writes).toBe(1);
    expect(counters.reads).toBe(2);
    expect(harness.panel['store'].state.dirty).toBe(false);
    expect(harness.panel['store'].state.rows[0]?.node.params[0]).toBe('hero');
  });
});

/**
 * 只渲染侧栏组件（默认事件列表视图），用于观察四态
 * @param status 列表读取态
 * @param events 事件快照
 * @param onRetry 列表重试；省略时不渲染重试按钮
 */
function renderList(status: EventPanelStatus, events: readonly IEventMeta[], onRetry?: () => void): void {
  render(
    createElement(EventSideBar, {
      view: EventSidebarView.Events,
      onChangeView: (): void => {},
      list: {
        status,
        events,
        currentEventId: null,
        create: { open: false, input: '', error: null },
        onOpenEvent: (): void => {},
        onBeginCreate: (): void => {},
        onChangeCreateInput: (): void => {},
        onConfirmCreate: (): void => {},
        onCancelCreate: (): void => {},
        onRequestDelete: (): void => {},
        onRetry,
      },
      schemas: [],
      pendingType: null,
      onPick: (): void => {},
    }),
  );
}

describe('事件列表四态', () => {
  // 加载态：显示「正在加载事件…」且不挂列表容器
  it('加载态显示加载文案', () => {
    renderList(EventPanelStatus.Loading, []);

    expect(screen.getByTestId('event-sidebar')).not.toBeNull();
    expect(screen.getByTestId('event-list-loading').textContent).toContain('正在加载事件…');
    expect(screen.queryByTestId('event-list')).toBeNull();
  });

  // 读取失败态：显示失败文案与重试按钮
  it('失败态显示失败文案与重试', () => {
    renderList(EventPanelStatus.Error, [], (): void => {});

    expect(screen.getByTestId('event-list-error').textContent).toContain('事件列表读取失败');
    expect(screen.queryByTestId('event-list-retry')).not.toBeNull();
    expect(screen.queryByTestId('event-list')).toBeNull();
  });

  // 未提供重试回调时不渲染重试按钮
  it('失败态缺少重试回调时不渲染按钮', () => {
    renderList(EventPanelStatus.Error, []);

    expect(screen.getByTestId('event-list-error').textContent).toContain('事件列表读取失败');
    expect(screen.queryByTestId('event-list-retry')).toBeNull();
  });

  // 空态：显示「还没有任何事件」与新建指引
  it('空态显示新建指引', () => {
    renderList(EventPanelStatus.Ready, []);

    expect(screen.getByTestId('event-list-empty').textContent).toContain('还没有任何事件');
    expect(screen.getByTestId('event-list-empty').textContent).toContain('点击上方的 + 新建第一个事件。');
    expect(screen.queryByTestId('event-list')).toBeNull();
  });

  // 就绪态：挂列表容器，自定义分组在前、内部分组在后，内部事件带锁与标签
  it('就绪态按自定义在前内部在后分组', () => {
    renderList(EventPanelStatus.Ready, [
      { id: 'custom-1', trigger: 'on-enter', isInternal: false },
      { id: '@internal/x', trigger: 'on-enter', isInternal: true },
    ]);

    expect(screen.getByTestId('event-list')).not.toBeNull();

    const groups = screen.getAllByTestId(/^event-list-group-/);

    expect(groups.map((group) => group.getAttribute('data-test-id'))).toEqual([
      'event-list-group-custom',
      'event-list-group-internal',
    ]);
    expect(screen.queryByTestId('event-list-item-custom-1')).not.toBeNull();
    expect(screen.queryByTestId('event-list-item-@internal/x')).not.toBeNull();
    expect(screen.queryByTestId('event-tag-@internal/x')).not.toBeNull();
    expect(screen.getByTestId('event-delete-@internal/x').hasAttribute('disabled')).toBe(true);
  });
});

/** 键盘用例的事件快照：两条作者事件 + 一条内部事件 */
const KEYBOARD_EVENTS: readonly IEventMeta[] = [
  { id: 'custom-1', trigger: 'on-enter', isInternal: false },
  { id: 'custom-2', trigger: 'on-enter', isInternal: false },
  { id: '@internal/x', trigger: 'on-enter', isInternal: true },
];

/** 键盘用例的选中态宿主：自持有当前事件 id，并把打开 / 删除回调记录到数组 */
interface IListKeyboardHarnessProps {
  /** 初始当前事件 id */
  readonly initialEventId: string | null;
  /** onOpenEvent 收到的 id 记录 */
  readonly opened: string[];
  /** onRequestDelete 收到的 id 记录 */
  readonly deleted: string[];
}

/**
 * 渲染带选中态的事件列表，模拟面板「打开即选中」
 * @param props 初始选中与回调记录
 * @returns 事件列表元素
 */
function ListKeyboardHarness(props: IListKeyboardHarnessProps): ReactElement {
  const [current, setCurrent] = useState<string | null>(props.initialEventId);

  return createElement(EventList, {
    status: EventPanelStatus.Ready,
    events: KEYBOARD_EVENTS,
    currentEventId: current,
    create: { open: false, input: '', error: null },
    onOpenEvent: (id: string): void => {
      props.opened.push(id);
      setCurrent(id);
    },
    onBeginCreate: (): void => {},
    onChangeCreateInput: (): void => {},
    onConfirmCreate: (): void => {},
    onCancelCreate: (): void => {},
    onRequestDelete: (id: string): void => {
      props.deleted.push(id);
    },
  });
}

/**
 * 渲染键盘用例列表并从列表容器触发一次键盘事件
 * @param initialEventId 初始当前事件 id
 * @param opened onOpenEvent 记录
 * @param deleted onRequestDelete 记录
 * @param key 键盘键名
 */
function pressListKey(initialEventId: string | null, opened: string[], deleted: string[], key: string): void {
  render(createElement(ListKeyboardHarness, { initialEventId, opened, deleted }));
  fireEvent.keyDown(screen.getByTestId('event-list'), { key });
}

describe('事件列表键盘', () => {
  // ↓ 打开下一个事件，aria-activedescendant 跟到新行
  it('列表键盘 ↓ 打开下一个事件', () => {
    const opened: string[] = [];
    const deleted: string[] = [];

    pressListKey('custom-1', opened, deleted, 'ArrowDown');

    expect(opened).toEqual(['custom-2']);
    expect(deleted).toEqual([]);
    expect(screen.getByTestId('event-list').getAttribute('aria-activedescendant')).toBe('event-list-item-custom-2');
  });

  // ↑ 打开上一个事件
  it('列表键盘 ↑ 打开上一个事件', () => {
    const opened: string[] = [];
    const deleted: string[] = [];

    pressListKey('custom-2', opened, deleted, 'ArrowUp');

    expect(opened).toEqual(['custom-1']);
    expect(deleted).toEqual([]);
  });

  // Delete 对作者事件上报删除请求；内部事件不动作
  it('列表键盘 Delete 删除作者事件', () => {
    const opened: string[] = [];
    const deleted: string[] = [];

    pressListKey('custom-1', opened, deleted, 'Delete');

    expect(deleted).toEqual(['custom-1']);
    expect(opened).toEqual([]);
  });

  // 内部事件的 Delete 被列表直接拦下，不上报删除
  it('列表键盘 Delete 对内部事件无动作', () => {
    const opened: string[] = [];
    const deleted: string[] = [];

    pressListKey('@internal/x', opened, deleted, 'Delete');

    expect(deleted).toEqual([]);
    expect(opened).toEqual([]);
  });

  // 先用 ↓ 移动选中，再按 Enter 打开当前事件
  it('列表键盘 Enter 打开当前事件', () => {
    const opened: string[] = [];
    const deleted: string[] = [];

    render(createElement(ListKeyboardHarness, { initialEventId: 'custom-1', opened, deleted }));
    fireEvent.keyDown(screen.getByTestId('event-list'), { key: 'ArrowDown' });
    fireEvent.keyDown(screen.getByTestId('event-list'), { key: 'Enter' });

    expect(opened).toEqual(['custom-2', 'custom-2']);
    expect(deleted).toEqual([]);
  });
});

describe('正文空态与错误文案', () => {
  // 无事件且未选事件时，空态正文与 Copywriting Contract 逐字一致
  it('未选择事件时显示契约空态正文', async () => {
    const harness = createHarness({ records: [] });

    await start(harness);

    expect(screen.getByTestId('event-empty').textContent).toContain('在左侧选择一个事件，或点击上方的 + 创建。');
  });

  // 读取失败时错误原因去掉重复的标题前缀，保留原因与重试后缀
  it('读取失败时错误原因去掉标题前缀并保留重试后缀', async () => {
    const harness = createHarness({ records: [createRecord('custom-1', 'on-enter')] });

    harness.port.read = (): Promise<IEventSetRecord | null> => Promise.reject(new Error('磁盘读取失败'));

    await start(harness);

    const reason = screen.getByTestId('event-error').querySelector('.eevent-state-label')?.textContent ?? '';

    expect(reason.startsWith('事件读取失败：')).toBe(false);
    expect(reason).toBe('磁盘读取失败。请稍后重试，或选择其他事件。');
  });
});

describe('新建事件', () => {
  // 点「+」打开内联输入并预填第一个未占用的事件 id
  it('点新建打开内联输入并预填建议 id', async () => {
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter'), createRecord('event-1', 'on-enter')],
    });

    await start(harness);
    fireEvent.click(screen.getByTestId('event-create'));

    const input = screen.getByTestId('event-create-input') as HTMLInputElement;

    expect(input.value).toBe('event-2');
  });

  // 四类非法 id 都显示错误且不关闭输入
  it('空 id / 空白 / 内部前缀 / 重名都显示错误且不关闭输入', async () => {
    const harness = createHarness({ records: [createRecord('custom-1', 'on-enter')] });

    await start(harness);
    fireEvent.click(screen.getByTestId('event-create'));

    const invalid: readonly string[] = ['', 'a b', '@internal/x', 'custom-1'];

    for (const id of invalid) {
      fireEvent.change(screen.getByTestId('event-create-input'), { target: { value: id } });

      expect(screen.queryByTestId('event-create-input')).not.toBeNull();
      expect(screen.queryByTestId('event-create-error')).not.toBeNull();
    }
  });

  // Escape 取消新建：关闭输入且不新建任何事件
  it('Escape 取消新建', async () => {
    const harness = createHarness({ records: [createRecord('custom-1', 'on-enter')] });

    await start(harness);
    fireEvent.click(screen.getByTestId('event-create'));
    fireEvent.keyDown(screen.getByTestId('event-create-input'), { key: 'Escape' });

    expect(screen.queryByTestId('event-create-input')).toBeNull();
    expect(harness.panel['store'].state.events).toHaveLength(1);
  });

  // 失焦取消新建：关闭输入且不新建任何事件
  it('失焦取消新建', async () => {
    const harness = createHarness({ records: [createRecord('custom-1', 'on-enter')] });

    await start(harness);
    fireEvent.click(screen.getByTestId('event-create'));
    fireEvent.blur(screen.getByTestId('event-create-input'));

    expect(screen.queryByTestId('event-create-input')).toBeNull();
    expect(harness.panel['store'].state.events).toHaveLength(1);
  });

  // 合法 id 回车确认：事件写入端口、列表出现新行、并自动打开
  it('合法 id 回车后新建并打开', async () => {
    const harness = createHarness({ records: [createRecord('custom-1', 'on-enter')] });

    await start(harness);
    fireEvent.click(screen.getByTestId('event-create'));
    fireEvent.change(screen.getByTestId('event-create-input'), { target: { value: 'custom-2' } });

    await act(async (): Promise<void> => {
      fireEvent.keyDown(screen.getByTestId('event-create-input'), { key: 'Enter' });
    });

    expect(harness.port.records.has('custom-2')).toBe(true);
    expect(screen.queryByTestId('event-create-input')).toBeNull();
    expect(screen.queryByTestId('event-list-item-custom-2')).not.toBeNull();
    expect(harness.panel['store'].state.currentEventId).toBe('custom-2');
  });
});

describe('删除事件', () => {
  // 点垃圾桶先弹二次确认；取消后事件仍在
  it('删除需要二次确认且可取消', async () => {
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter'), createRecord('custom-2', 'on-enter')],
    });

    await start(harness);
    fireEvent.click(screen.getByTestId('event-delete-custom-2'));

    expect(screen.getByTestId('event-delete-dialog').textContent).toContain('确定要删除事件「custom-2」吗？');
    fireEvent.click(screen.getByTestId('event-delete-cancel'));

    expect(screen.queryByTestId('event-delete-dialog')).toBeNull();
    expect(harness.port.records.has('custom-2')).toBe(true);
  });

  // 确认后删除；删的是当前事件时选中下一项
  it('确认删除当前事件后选中下一项', async () => {
    const harness = createHarness({
      records: [
        createRecord('custom-1', 'on-enter'),
        createRecord('custom-2', 'on-enter'),
        createRecord('custom-3', 'on-enter'),
      ],
      targetEventId: 'custom-2',
    });

    await start(harness);
    fireEvent.click(screen.getByTestId('event-delete-custom-2'));

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-delete-confirm'));
    });

    expect(harness.port.records.has('custom-2')).toBe(false);
    expect(screen.queryByTestId('event-list-item-custom-2')).toBeNull();
    expect(harness.panel['store'].state.currentEventId).toBe('custom-3');
    expect(screen.getByTestId('event-list-item-custom-3').getAttribute('aria-current')).toBe('true');
  });

  // 删掉最后一项后没有下一项，进入「尚未选择事件」空态
  it('删除最后一项后进入未选择空态', async () => {
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter'), createRecord('custom-2', 'on-enter')],
      targetEventId: 'custom-2',
    });

    await start(harness);
    fireEvent.click(screen.getByTestId('event-delete-custom-2'));

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-delete-confirm'));
    });

    expect(harness.port.records.has('custom-2')).toBe(false);
    expect(harness.panel['store'].state.currentEventId).toBeNull();
    expect(screen.queryByTestId('event-empty')).not.toBeNull();
  });

  // 内部事件的删除按钮禁用，面板也直接拒绝请求
  it('内部事件不能删除', async () => {
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter'), createRecord('@internal/x', 'on-enter')],
    });

    await start(harness);

    const button = screen.getByTestId('event-delete-@internal/x');

    expect(button.hasAttribute('disabled')).toBe(true);
    expect(button.getAttribute('title')).toBe('内部事件不能删除。');

    fireEvent.click(button);

    expect(harness.panel['store'].state.deleteDialog.open).toBe(false);
    expect(harness.port.records.has('@internal/x')).toBe(true);
  });
});

describe('事件列表读取失败重试', () => {
  // 列表首次读取失败显示失败态；点重试后列表恢复就绪
  it('列表失败后点重试恢复', async () => {
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter'), createRecord('custom-2', 'on-enter')],
    });
    const originalList = harness.port.list.bind(harness.port);
    let failed = false;

    harness.port.list = (): Promise<readonly IEventSetRecord[]> => {
      if (failed) return originalList();

      failed = true;
      return Promise.reject(new Error('列表读取失败'));
    };

    await start(harness);

    expect(screen.queryByTestId('event-list-error')).not.toBeNull();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-list-retry'));
    });

    expect(harness.panel['store'].state.listStatus).toBe(EventPanelStatus.Ready);
    expect(screen.queryByTestId('event-list-error')).toBeNull();
    expect(screen.queryByTestId('event-list-item-custom-1')).not.toBeNull();
    expect(screen.queryByTestId('event-list-item-custom-2')).not.toBeNull();
  });
});

describe('移动后选中', () => {
  // 移动块后选中跟随被移动节点，而不是留在原地
  it('移动后选中跟随被移动节点', async () => {
    const loop: IEventBlockNode = {
      type: 'control.loop',
      params: ['', [textBlock('A'), textBlock('B'), textBlock('C')]],
    };
    const harness = createHarness({ records: [createRecord('custom-1', 'on-enter', [loop])] });

    await start(harness);
    harness.panel.selectRow('0.0');
    harness.panel.moveBlock('0.0', 4, 1);

    expect(harness.panel['store'].state.selectedPaths.has('0.2')).toBe(true);
    expect(harness.panel['store'].state.selectionAnchor).toBe('0.2');

    const moved = harness.panel['store'].state.rows.find((row) => row.path === '0.2');

    expect(moved?.node.params[0]).toBe('A');
  });
});

describe('选点与素材能力', () => {
  // 选点返回 NaN 坐标：只写通知行，模型保持原值
  it('选点能力返回非法坐标时不写模型', async () => {
    const opener: IPointSelectOpener = {
      open: () => Promise.resolve({ x: Number.NaN, y: 1 }),
    };
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter', [paramBlock('demo.point', 'at', [1, 2])])],
      extraSchemas: CAPABILITY_SCHEMAS,
      pointSelect: opener,
    });

    await start(harness);

    await act(async (): Promise<void> => {
      harness.panel.pickPoint('0', 0);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(harness.panel['store'].state.rows[0]?.node.params[0]).toEqual([1, 2]);
    expect(harness.panel['store'].state.notice).toContain('选点返回的坐标无效');
  });

  // 选点回填当前坐标，确认后把合法坐标写进模型
  it('选点能力回填当前坐标并写入合法坐标', async () => {
    const requests: IPointSelectOpenRequest[] = [];
    const opener: IPointSelectOpener = {
      open: (request) => {
        requests.push(request);
        return Promise.resolve({ x: 3, y: 4 });
      },
    };
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter', [paramBlock('demo.point', 'at', [1, 2])])],
      extraSchemas: CAPABILITY_SCHEMAS,
      pointSelect: opener,
    });

    await start(harness);

    await act(async (): Promise<void> => {
      harness.panel.pickPoint('0', 0);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(requests[0]?.x).toBe(1);
    expect(requests[0]?.y).toBe(2);
    expect(harness.panel['store'].state.rows[0]?.node.params[0]).toEqual([3, 4]);
  });

  // 素材能力回填已选素材，确认后把结果写成逗号分隔字符串
  it('素材能力回填已选素材并写入', async () => {
    const requests: IAssetPickerOpenRequest[] = [];
    const opener: IAssetPickerOpener = {
      open: (request) => {
        requests.push(request);
        return Promise.resolve({ ids: ['a', 'b'] });
      },
    };
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter', [paramBlock('demo.asset', 'assets', ['a'])])],
      extraSchemas: CAPABILITY_SCHEMAS,
      assetPicker: opener,
    });

    await start(harness);

    await act(async (): Promise<void> => {
      harness.panel.pickAsset('0', 0);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(requests[0]?.selectedIds).toEqual(['a']);
    expect(harness.panel['store'].state.rows[0]?.node.params[0]).toBe('a, b');
  });

  // 素材能力返回非数组：只写通知行，模型保持原值
  it('素材能力返回非法数据时不写模型', async () => {
    const opener: IAssetPickerOpener = {
      open: () => Promise.resolve(JSON.parse('{"ids":"x"}')),
    };
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter', [paramBlock('demo.asset', 'assets', ['a'])])],
      extraSchemas: CAPABILITY_SCHEMAS,
      assetPicker: opener,
    });

    await start(harness);

    await act(async (): Promise<void> => {
      harness.panel.pickAsset('0', 0);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(harness.panel['store'].state.rows[0]?.node.params[0]).toEqual(['a']);
    expect(harness.panel['store'].state.notice).toContain('素材选择返回的数据无效');
  });
});

describe('调色板偏好持久化', () => {
  // 缺少偏好文件：默认完整显示，且启动时不写盘
  it('缺少偏好文件时默认完整显示', async () => {
    const files = new Map<string, string>();
    const log: IMemoryContextLog = { writes: [], flushes: [] };
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter')],
      context: createMemoryContext(files, log),
    });

    await start(harness);

    expect(harness.panel['store'].state.paletteDisplay).toBe(EventPaletteDisplayMode.Full);
    expect(log.writes).toEqual([]);
  });

  // 文件损坏：静默回到完整显示，不发布错误态
  it('坏文件静默回到完整显示', async () => {
    const files = new Map<string, string>([[EVENT_PALETTE_PREFS_PATH, '{ 坏掉的']]);
    const log: IMemoryContextLog = { writes: [], flushes: [] };
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter')],
      context: createMemoryContext(files, log),
    });

    await start(harness);

    expect(harness.panel['store'].state.paletteDisplay).toBe(EventPaletteDisplayMode.Full);
    expect(harness.panel['store'].state.notice ?? '').not.toContain('调色板');
  });

  // 合法文件：按文件里的模式发布
  it('读取已有偏好文件', async () => {
    const files = new Map<string, string>([
      [EVENT_PALETTE_PREFS_PATH, JSON.stringify({ display: EventPaletteDisplayMode.NameOnly })],
    ]);
    const log: IMemoryContextLog = { writes: [], flushes: [] };
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter')],
      context: createMemoryContext(files, log),
    });

    await start(harness);

    expect(harness.panel['store'].state.paletteDisplay).toBe(EventPaletteDisplayMode.NameOnly);
  });

  // 切换开关：写一次独立文件并 flush，面板切走时再写一次；不进脏状态
  it('切换显示模式写回独立文件并 flush，切走再写一次', async () => {
    const files = new Map<string, string>();
    const log: IMemoryContextLog = { writes: [], flushes: [] };
    const harness = createHarness({
      records: [createRecord('custom-1', 'on-enter')],
      context: createMemoryContext(files, log),
    });

    await start(harness);

    await act(async (): Promise<void> => {
      harness.panel.setPaletteDisplay(EventPaletteDisplayMode.NameOnly);
      await new Promise((resolve): void => {
        setTimeout(resolve, 0);
      });
    });

    expect(harness.panel['store'].state.paletteDisplay).toBe(EventPaletteDisplayMode.NameOnly);
    expect(harness.panel['store'].state.dirty).toBe(false);
    expect(files.get(EVENT_PALETTE_PREFS_PATH)).toContain(`"display": ${EventPaletteDisplayMode.NameOnly}`);
    expect(log.flushes).toContain(EVENT_PALETTE_PREFS_PATH);

    const paletteWrites = (): number => log.writes.filter((path): boolean => path === EVENT_PALETTE_PREFS_PATH).length;
    const writesAfterToggle = paletteWrites();

    await act(async (): Promise<void> => {
      await harness.panel.onSwitchOut();
    });

    expect(paletteWrites()).toBe(writesAfterToggle + 1);
  });
});
