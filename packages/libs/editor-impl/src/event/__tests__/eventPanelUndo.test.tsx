import { IEditorPanel, IEditorPanelContext, IUndoContext, PanelCloseChoice, UndoSystem } from '@motajs/editor-core';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EVENT_NEUTRAL_VERSION } from '../constants';
import { EventPanel } from '../eventPanel';
import { createEventPanelType } from '../eventPanelType';
import { normalizeNeutralEvent, serializeNeutralEvent } from '../model';
import { BlockRegistry } from '../registry';
import {
  EventSearchAnchorKind,
  EventSlotKind,
  EventUndoType,
  EventViewMode,
  IEventBlockNode,
  IEventEditorCapabilities,
  IEventFlattenedRow,
  IEventSetRecord,
  IEventSlot,
  INeutralEvent,
} from '../types';
import { createFakeEventSetPort, createFakeTranslator, EVENT_TEST_SCHEMAS, IFakeEventSetPort } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 撤销 / 重做 / 屏障 / 跨事件守卫的测试：真实 UndoSystem + 假面板上下文 + 内存事件集。
// 面板不渲染 DOM，直接调用数据层方法，因此不需要指针或布局打桩。

afterEach((): void => {
  cleanup();
  vi.restoreAllMocks();
});

/**
 * 造一个把 addUndoContext 转发给真实 UndoSystem 的假面板上下文
 * @param system 接收撤销记录的真实撤销系统
 * @returns 面板上下文替身
 */
function createUndoContext(system: UndoSystem): IEditorPanelContext {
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
    addUndoContext: (panel: IEditorPanel, context: IUndoContext<unknown>): void => {
      system.addUndoContext(panel, context);
    },
  };
}

/**
 * 造一个只有文本参数的叶子块
 * @param text 文本参数的值
 * @returns 新的文本块节点
 */
function textBlock(text: string): IEventBlockNode {
  return { type: 'data.text', params: { text }, bodies: {}, values: {} };
}

/**
 * 造一个带 Text 参数的变量块
 * @param name 变量名
 * @returns 新的变量块节点
 */
function variableBlock(name: string): IEventBlockNode {
  return { type: 'data.variable', params: { name }, bodies: {}, values: {} };
}

/**
 * 造一个手写 JS 值槽
 * @param code JS 原文
 * @returns 代码值槽
 */
function codeSlot(code: string): IEventSlot {
  return { kind: EventSlotKind.Code, code };
}

/**
 * 造一条内存事件记录
 * @param id 事件 id
 * @param blocks 根块数组
 * @param trigger 触发器字符串 id
 * @returns 事件记录
 */
function createRecord(id: string, blocks: readonly IEventBlockNode[], trigger: string = 'on-enter'): IEventSetRecord {
  return { id, trigger, data: { version: EVENT_NEUTRAL_VERSION, trigger, blocks } };
}

/** 撤销测试的装配结果 */
interface IUndoHarness {
  /** 真实事件面板 */
  readonly panel: EventPanel;
  /** 真实撤销系统 */
  readonly system: UndoSystem;
  /** 内存事件集端口 */
  readonly port: IFakeEventSetPort;
}

/**
 * 装配真实 UndoSystem 与事件面板
 * @param records 初始事件记录
 * @param targetEventId 初始化后要打开的事件 id；缺省为第一条
 * @returns 面板、撤销系统与事件集端口
 */
async function createHarness(records: readonly IEventSetRecord[], targetEventId?: string): Promise<IUndoHarness> {
  const system = new UndoSystem();

  await system.initialize({ maxUndoStep: 100 });

  const registry = new BlockRegistry();

  registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

  const port = createFakeEventSetPort(records);
  const fake = createFakeTranslator();
  const capabilities: IEventEditorCapabilities = {
    registry,
    eventSet: port,
    translator: {
      toNeutral(record) {
        if (typeof record.data !== 'string') return fake.toNeutral(record);

        return { ok: true, diagnostics: [], value: normalizeNeutralEvent(JSON.parse(record.data)) };
      },
      toReal(neutral) {
        return fake.toReal(neutral);
      },
    },
    triggers: [
      { id: 'on-enter', label: '进入' },
      { id: 'on-leave', label: '离开' },
    ],
  };
  const type = createEventPanelType(capabilities);
  const created = type.create({
    context: createUndoContext(system),
    instanceId: 'panel-1',
    openParam: { target: { eventId: targetEventId ?? records[0].id } },
  });

  if (!(created instanceof EventPanel)) throw new Error('事件面板工厂应当返回 EventPanel');

  await created.initialize();

  return { panel: created, system, port };
}

/**
 * 读取当前压平后的可见行
 * @param panel 事件面板
 * @returns 当前可见行
 */
function currentRows(panel: EventPanel): readonly IEventFlattenedRow[] {
  return panel['store'].state.rows;
}

/**
 * 读取当前根行的文本参数值
 * @param panel 事件面板
 * @returns 各根行的文本参数值
 */
function textValues(panel: EventPanel): readonly unknown[] {
  return currentRows(panel)
    .filter((row) => row.depth === 0)
    .map((row) => row.node.params.text);
}

describe('编辑撤销与重做', () => {
  // 插入积木后撤销恢复原树
  it('插入积木后撤销恢复原树', async () => {
    const { panel, system } = await createHarness([createRecord('event-a', [textBlock('a')])]);

    panel.openSearch({ kind: EventSearchAnchorKind.AfterRow, targetPath: null });
    panel.insertBlock('data.text');

    expect(textValues(panel)).toEqual(['a', '']);

    expect(await system.undo()).toBe(true);
    expect(textValues(panel)).toEqual(['a']);

    expect(await system.redo()).toBe(true);
    expect(textValues(panel)).toEqual(['a', '']);
  });

  // 删除含子树的积木后撤销恢复整棵子树
  it('删除含子树的积木后撤销恢复整棵子树', async () => {
    const ifBlock: IEventBlockNode = {
      type: 'control.if',
      params: {},
      bodies: { then: [textBlock('then')], else: [] },
      values: {},
    };
    const { panel, system } = await createHarness([createRecord('event-a', [ifBlock])]);

    panel.deleteBlock('0');

    expect(currentRows(panel)).toHaveLength(0);

    expect(await system.undo()).toBe(true);
    expect(currentRows(panel)).toHaveLength(2);
    expect(currentRows(panel)[0].node.type).toBe('control.if');
    expect(currentRows(panel)[1].node.params.text).toBe('then');
  });

  // 移动积木后撤销恢复原顺序，重做再换回
  it('移动积木后撤销恢复原顺序', async () => {
    const { panel, system } = await createHarness([createRecord('event-a', [textBlock('a'), textBlock('b')])]);

    panel.moveBlock('1', 0, 0);

    expect(textValues(panel)).toEqual(['b', 'a']);

    expect(await system.undo()).toBe(true);
    expect(textValues(panel)).toEqual(['a', 'b']);

    expect(await system.redo()).toBe(true);
    expect(textValues(panel)).toEqual(['b', 'a']);
  });

  // 一次参数提交只登记一条撤销，撤销恢复旧值
  it('一次参数提交只登记一条撤销', async () => {
    const { panel, system } = await createHarness([createRecord('event-a', [variableBlock('')])]);
    const addUndo = vi.spyOn(system, 'addUndoContext');

    panel.setParam('0', 'name', 'hero');

    expect(addUndo).toHaveBeenCalledTimes(1);
    expect(addUndo.mock.calls[0][1]).toMatchObject({ type: EventUndoType.Param });
    expect(currentRows(panel)[0].node.params.name).toBe('hero');

    expect(await system.undo()).toBe(true);
    expect(currentRows(panel)[0].node.params.name).toBe('');
  });

  // 手写 JS 确定后撤销恢复旧代码，重做再写回
  it('手写 JS 确定后撤销恢复旧代码', async () => {
    const block: IEventBlockNode = {
      type: 'control.return',
      params: {},
      bodies: {},
      values: { value: codeSlot('old') },
    };
    const { panel, system } = await createHarness([createRecord('event-a', [block])]);

    panel.setValue('0', 'value', codeSlot('new'));

    expect(currentRows(panel)[0].node.values.value).toEqual(codeSlot('new'));

    expect(await system.undo()).toBe(true);
    expect(currentRows(panel)[0].node.values.value).toEqual(codeSlot('old'));

    expect(await system.redo()).toBe(true);
    expect(currentRows(panel)[0].node.values.value).toEqual(codeSlot('new'));
  });

  // 结构文本应用到积木后撤销恢复原树，重做再应用
  it('结构文本应用后撤销恢复原树', async () => {
    const { panel, system } = await createHarness([createRecord('event-a', [textBlock('a')])]);
    const next: INeutralEvent = {
      version: EVENT_NEUTRAL_VERSION,
      trigger: 'on-enter',
      blocks: [textBlock('b')],
    };

    panel.setViewMode(EventViewMode.Neutral);
    panel['updateTextDraft'](serializeNeutralEvent(next));

    expect(panel.applyTextDraft()).toBe(true);
    expect(textValues(panel)).toEqual(['b']);

    expect(await system.undo()).toBe(true);
    expect(textValues(panel)).toEqual(['a']);

    expect(await system.redo()).toBe(true);
    expect(textValues(panel)).toEqual(['b']);
  });

  // 触发器修改后撤销恢复旧触发器，重做再写回
  it('触发器修改后撤销恢复旧触发器', async () => {
    const { panel, system } = await createHarness([createRecord('event-a', [textBlock('a')])]);

    panel.setTrigger('on-leave');

    expect(panel['store'].state.trigger).toBe('on-leave');

    expect(await system.undo()).toBe(true);
    expect(panel['store'].state.trigger).toBe('on-enter');

    expect(await system.redo()).toBe(true);
    expect(panel['store'].state.trigger).toBe('on-leave');
  });

  // 保存本身不登记撤销，也不登记屏障
  it('保存不登记撤销也不登记屏障', async () => {
    const { panel, system } = await createHarness([createRecord('event-a', [variableBlock('')])]);
    const addUndo = vi.spyOn(system, 'addUndoContext');

    panel.setParam('0', 'name', 'hero');
    addUndo.mockClear();

    expect(await panel.save()).toBe(true);
    expect(addUndo).not.toHaveBeenCalled();
  });

  // 删除值槽子块后撤销恢复槽内容
  it('删除值槽子块后撤销恢复槽内容', async () => {
    const returnBlock: IEventBlockNode = {
      type: 'control.return',
      params: {},
      bodies: {},
      values: { value: { kind: EventSlotKind.Blocks, blocks: [textBlock('a')] } },
    };
    const { panel, system } = await createHarness([createRecord('event-a', [returnBlock])]);

    panel.deleteBlock('0#value.0');

    expect(currentRows(panel)).toHaveLength(1);

    const emptied = currentRows(panel)[0].node.values.value;

    expect(emptied.kind).toBe(EventSlotKind.Blocks);

    if (emptied.kind === EventSlotKind.Blocks) expect(emptied.blocks).toHaveLength(0);

    expect(await system.undo()).toBe(true);
    expect(currentRows(panel)).toHaveLength(2);

    const restored = currentRows(panel)[0].node.values.value;

    expect(restored.kind).toBe(EventSlotKind.Blocks);

    if (restored.kind === EventSlotKind.Blocks) {
      expect(restored.blocks).toHaveLength(1);
      expect(restored.blocks[0].params.text).toBe('a');
    }
  });
});

describe('屏障与跨事件守卫', () => {
  // 切换事件后撤销命中屏障返回 false，且不改当前树
  it('切换事件后撤销命中屏障', async () => {
    const { panel, system } = await createHarness([
      createRecord('event-a', [textBlock('a')]),
      createRecord('event-b', [textBlock('b')]),
    ]);

    await panel.openEvent('event-b');

    const before = textValues(panel);

    expect(before).toEqual(['b']);
    expect(await system.undo()).toBe(false);
    expect(textValues(panel)).toEqual(before);
  });

  // 新建事件后撤销命中屏障返回 false，且不改新建的空树
  it('新建事件后撤销命中屏障', async () => {
    const { panel, system } = await createHarness([createRecord('event-a', [textBlock('a')])]);

    panel.beginCreate();
    panel.setCreateInput('event-new');
    await panel.confirmCreate('event-new');

    const before = textValues(panel);

    expect(before).toEqual([]);
    expect(await system.undo()).toBe(false);
    expect(textValues(panel)).toEqual(before);
  });

  // 删除事件后撤销命中屏障返回 false，且不改空态
  it('删除事件后撤销命中屏障', async () => {
    const { panel, system } = await createHarness([createRecord('event-a', [textBlock('a')])]);

    panel.requestDelete('event-a');
    await panel.confirmDelete();

    const before = textValues(panel);

    expect(before).toEqual([]);
    expect(await system.undo()).toBe(false);
    expect(textValues(panel)).toEqual(before);
  });

  // 同 id 强制重读（retryLoad）后，被丢弃的旧树不能被撤销复原
  // 普通点击当前事件已经不会重读（R-12），所以屏障只能从强制路径验证
  it('同 id 强制重读后旧树不能被撤销复原', async () => {
    const { panel, system } = await createHarness([createRecord('event-a', [variableBlock('')])]);

    panel.setParam('0', 'name', 'edited');

    expect(currentRows(panel)[0].node.params.name).toBe('edited');

    const reopening = panel.retryLoad();

    await panel.resolveSwitch(PanelCloseChoice.Discard);
    await reopening;

    expect(currentRows(panel)[0].node.params.name).toBe('');
    expect(panel['store'].state.dirty).toBe(false);

    expect(await system.undo()).toBe(false);
    expect(currentRows(panel)[0].node.params.name).toBe('');
    expect(panel['store'].state.dirty).toBe(false);
  });

  // 把 A 事件的旧撤销上下文套到 B 事件时被 id 守卫跳过
  it('跨事件撤销上下文被跳过', async () => {
    const { panel, system } = await createHarness([
      createRecord('event-a', [variableBlock('a')]),
      createRecord('event-b', [textBlock('b')]),
    ]);
    const addUndo = vi.spyOn(system, 'addUndoContext');

    panel.setParam('0', 'name', 'edited');

    const savedContext = addUndo.mock.calls[0][1];

    await panel.save();
    await panel.openEvent('event-b');

    const before = textValues(panel);

    await panel.undo(savedContext);
    await panel.redo(savedContext);

    expect(panel['store'].state.currentEventId).toBe('event-b');
    expect(textValues(panel)).toEqual(before);
  });
});
