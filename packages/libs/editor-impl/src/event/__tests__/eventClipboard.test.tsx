import { IEditorPanel, IEditorPanelContext, IUndoContext } from '@motajs/editor-core';
import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EVENT_NEUTRAL_VERSION } from '../constants';
import { EventClipboard, IEventClipboard } from '../eventClipboard';
import { EventPanel } from '../eventPanel';
import { createEventPanelType } from '../eventPanelType';
import { normalizeClipboardBlocks } from '../model';
import { BlockRegistry } from '../registry';
import { EventUndoType, IEventBlockNode, IEventPanelViewState, IEventSetRecord, IEventUndoData } from '../types';
import { createFakeEventSetPort, createFakeTranslator, EVENT_TEST_SCHEMAS, IFakeEventSetPort } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 内存剪贴板测试：接口 / 类行为、粘贴前的形状校验、跨事件与跨面板复制粘贴、未注册块复制、多块粘贴一条撤销。
// 面板层直接调用数据层方法，不渲染 DOM。

beforeEach((): void => {
  // jsdom 没有 PointerEvent：用 MouseEvent 顶上，才能带 clientX / clientY 记录指针位置
  Object.defineProperty(window, 'PointerEvent', { configurable: true, writable: true, value: MouseEvent });
});

afterEach((): void => {
  cleanup();
  vi.restoreAllMocks();
});

/**
 * 造一个 DOMRect 形状的矩形
 * @param top 上沿
 * @param bottom 下沿
 * @param left 左沿
 * @param right 右沿
 * @returns 矩形替身
 */
function createRect(top: number, bottom: number, left: number, right: number): DOMRect {
  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
    top,
    left,
    right,
    bottom,
    toJSON: (): Record<string, never> => ({}),
  };
}

/**
 * 给树容器与根部插入行一个矩形；jsdom 的 getBoundingClientRect 恒为 0，粘贴落点必须靠它
 */
function stubPasteRects(): void {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement): DOMRect {
    const testId = this.getAttribute('data-test-id') ?? '';

    if (testId === 'event-block-tree') return createRect(0, 400, 0, 400);
    if (testId === 'event-block-slot-root') return createRect(10, 30, 0, 400);

    return createRect(0, 0, 0, 0);
  });
}

/**
 * 造一个只有文本参数的叶子块
 * @param text 文本参数
 * @returns 文本块节点
 */
function textBlock(text: string): IEventBlockNode {
  return { type: 'data.text', params: [text] };
}

/**
 * 造一个只有循环体的循环块
 * @param body 循环体子块
 * @returns 循环块节点
 */
function loopBlock(body: readonly IEventBlockNode[]): IEventBlockNode {
  return { type: 'control.loop', params: ['', [...body]] };
}

/**
 * 造一条内存事件记录
 * @param id 事件 id
 * @param blocks 根块数组
 * @returns 事件记录
 */
function createRecord(id: string, blocks: readonly IEventBlockNode[]): IEventSetRecord {
  return { id, trigger: 'on-enter', data: { version: EVENT_NEUTRAL_VERSION, trigger: 'on-enter', blocks } };
}

/**
 * 造一个最小面板上下文：事件面板只记录撤销登记
 * @param undo 撤销登记监听
 * @returns 可交给面板工厂的上下文
 */
function createFakeContext(undo: (panel: IEditorPanel, context: IUndoContext<unknown>) => void): IEditorPanelContext {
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
    addUndoContext: undo,
  };
}

/**
 * 取面板当前视图状态
 * @param panel 事件面板
 * @returns 视图快照
 */
function viewState(panel: EventPanel): IEventPanelViewState {
  return panel['store'].state;
}

/**
 * 装配面板类型与第一条事件面板
 * @param records 初始事件记录
 * @param targetEventId 面板初始化后要打开的事件 id
 * @param undo 撤销登记监听
 * @returns 面板与内存端口
 */
async function createHarness(
  records: readonly IEventSetRecord[],
  targetEventId: string,
  undo: (panel: IEditorPanel, context: IUndoContext<unknown>) => void,
): Promise<{ readonly panel: EventPanel; readonly port: IFakeEventSetPort }> {
  const registry = new BlockRegistry();

  registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

  const port = createFakeEventSetPort(records);
  const type = createEventPanelType({ registry, eventSet: port, translator: createFakeTranslator() });
  const created = type.create({
    context: createFakeContext(undo),
    instanceId: 'panel-clipboard',
    openParam: { target: { eventId: targetEventId } },
  });

  if (!(created instanceof EventPanel)) throw new Error('事件面板工厂未返回 EventPanel');

  await created.initialize();

  return { panel: created, port };
}

describe('内存剪贴板类', () => {
  // copy 深拷贝子树：新对象、子块与 raw 都保留，且与原对象不共享引用
  it('copy 深拷贝子树并保留子块与原文', () => {
    const clipboard: IEventClipboard = new EventClipboard();
    const child: IEventBlockNode = { type: 'data.text', params: ['子块'] };
    const node: IEventBlockNode = { type: 'control.loop', params: ['', [child]], raw: { kind: 'loop' } };

    clipboard.copy([node]);

    expect(clipboard.isEmpty()).toBe(false);

    const taken = clipboard.take();

    expect(taken).toHaveLength(1);
    expect(taken?.[0]).not.toBe(node);
    expect(taken?.[0].params).not.toBe(node.params);

    const takenChildren = taken?.[0].params[1];

    expect(Array.isArray(takenChildren)).toBe(true);
    expect((takenChildren as readonly IEventBlockNode[])[0]).not.toBe(child);
    expect(taken?.[0].raw).toEqual({ kind: 'loop' });

    expect(clipboard.isEmpty()).toBe(true);
    expect(clipboard.take()).toBeNull();
  });

  // 空数组复制后视为空剪贴板
  it('复制空数组视为空剪贴板', () => {
    const clipboard = new EventClipboard();

    clipboard.copy([]);

    expect(clipboard.isEmpty()).toBe(true);
  });
});

describe('粘贴形状校验', () => {
  // 畸形内容整批拒绝，返回 null，不部分入树
  it('拒绝畸形内容', () => {
    expect(normalizeClipboardBlocks(null)).toBeNull();
    expect(normalizeClipboardBlocks([])).toBeNull();
    expect(normalizeClipboardBlocks([{ type: '', params: [] }])).toBeNull();
    expect(normalizeClipboardBlocks([{ type: 'x', params: 'nope' }])).toBeNull();
    expect(normalizeClipboardBlocks([{ type: 'x', params: [Number.NaN] }])).toBeNull();
    expect(normalizeClipboardBlocks([{ type: 'x', params: [Infinity] }])).toBeNull();
    expect(normalizeClipboardBlocks([{ params: [] }])).toBeNull();
  });

  // 合法内容规范化成新副本
  it('接受合法内容并返回新副本', () => {
    const input: readonly IEventBlockNode[] = [
      { type: 'control.loop', params: ['', [textBlock('A')]] },
      textBlock('B'),
    ];
    const result = normalizeClipboardBlocks(input);

    expect(result).not.toBeNull();
    expect(result?.[0]).not.toBe(input[0]);
    expect(result?.[1]).not.toBe(input[1]);
    expect(result).toHaveLength(2);
  });
});

describe('跨事件复制粘贴', () => {
  // 复制循环子树后切到另一个事件粘贴，保存读回得到带子块的同一子树
  it('复制子树后跨事件粘贴并持久化', async () => {
    const undo = vi.fn<(panel: IEditorPanel, context: IUndoContext<unknown>) => void>();
    const { panel, port } = await createHarness(
      [createRecord('event-a', [loopBlock([textBlock('A')])]), createRecord('event-b', [textBlock('Z')])],
      'event-a',
      undo,
    );

    panel.selectBlock('0');
    panel.copySelection();

    expect(undo).not.toHaveBeenCalled();

    await panel.openEvent('event-b');

    expect(viewState(panel).currentEventId).toBe('event-b');

    // 切换事件会登记一条不可撤销屏障；只为粘贴计数，这里清掉前面的登记
    undo.mockClear();

    panel.pasteFromClipboard({ parentPath: null, bodyId: null, index: 0, depth: 0 });

    const rows = viewState(panel).rows;

    expect(rows).toHaveLength(3);
    expect(rows[0].node.type).toBe('control.loop');
    expect(undo).toHaveBeenCalledTimes(1);
    expect((undo.mock.calls[0][1].data as IEventUndoData).eventId).toBe('event-b');

    await panel.save();

    const record = await port.read('event-b');
    const parsed = JSON.parse(String(record?.data)) as { blocks: readonly IEventBlockNode[] };

    expect(parsed.blocks[0].type).toBe('control.loop');
    expect((parsed.blocks[0].params[1] as readonly IEventBlockNode[])[0].params[0]).toBe('A');
    expect(parsed.blocks[1].params[0]).toBe('Z');
  });

  // 未注册块（带 raw）也可复制并粘贴，原文原样保留
  it('未注册块可复制粘贴并保留原文', async () => {
    const unknown: IEventBlockNode = { type: 'unknown.block', params: [1], raw: { foo: 'bar' } };
    const undo = vi.fn<(panel: IEditorPanel, context: IUndoContext<unknown>) => void>();
    const { panel } = await createHarness(
      [createRecord('event-a', [unknown]), createRecord('event-b', [])],
      'event-a',
      undo,
    );

    panel.selectBlock('0');
    panel.copySelection();

    await panel.openEvent('event-b');
    panel.pasteFromClipboard({ parentPath: null, bodyId: null, index: 0, depth: 0 });

    const pasted = viewState(panel).rows[0].node;

    expect(pasted.type).toBe('unknown.block');
    expect(pasted.params).toEqual([1]);
    expect(pasted.raw).toEqual({ foo: 'bar' });
  });

  // 多块粘贴一次插入，只记一条 Insert 撤销
  it('多块粘贴只记一条撤销', async () => {
    const undo = vi.fn<(panel: IEditorPanel, context: IUndoContext<unknown>) => void>();
    const { panel } = await createHarness(
      [createRecord('event-a', [textBlock('A'), textBlock('B')]), createRecord('event-b', [])],
      'event-a',
      undo,
    );

    panel.selectBlock('0');
    panel.addToSelection('1');
    panel.copySelection();

    await panel.openEvent('event-b');
    // 切事件会登记屏障撤销；只为粘贴计数，这里清掉
    undo.mockClear();
    panel.pasteFromClipboard({ parentPath: null, bodyId: null, index: 0, depth: 0 });

    const rows = viewState(panel).rows;

    expect(rows).toHaveLength(2);
    expect(rows[0].node.params[0]).toBe('A');
    expect(rows[1].node.params[0]).toBe('B');
    expect(undo).toHaveBeenCalledTimes(1);
    expect(undo.mock.calls[0][1].type).toBe(EventUndoType.Insert);
  });

  // 空剪贴板或空落点粘贴都是空操作，不记撤销
  it('空剪贴板与空落点粘贴不写模型', async () => {
    const undo = vi.fn<(panel: IEditorPanel, context: IUndoContext<unknown>) => void>();
    const { panel } = await createHarness([createRecord('event-a', [textBlock('A')])], 'event-a', undo);

    panel.selectBlock('0');
    panel.pasteFromClipboard({ parentPath: null, bodyId: null, index: 0, depth: 0 });
    panel.pasteFromClipboard(null);

    expect(viewState(panel).rows).toHaveLength(1);
    expect(undo).not.toHaveBeenCalled();
  });
});

describe('跨面板复制粘贴', () => {
  // 同一面板类型工厂的两个实例共享闭包剪贴板：A 复制、B 粘贴
  it('同一工厂的两个面板共享剪贴板', async () => {
    const registry = new BlockRegistry();

    registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

    const port = createFakeEventSetPort([
      createRecord('event-a', [textBlock('A')]),
      createRecord('event-b', [textBlock('Z')]),
    ]);
    const undo = vi.fn<(panel: IEditorPanel, context: IUndoContext<unknown>) => void>();
    const type = createEventPanelType({ registry, eventSet: port, translator: createFakeTranslator() });
    const createdA = type.create({
      context: createFakeContext(undo),
      instanceId: 'panel-a',
      openParam: { target: { eventId: 'event-a' } },
    });
    const createdB = type.create({
      context: createFakeContext(undo),
      instanceId: 'panel-b',
      openParam: { target: { eventId: 'event-b' } },
    });

    if (!(createdA instanceof EventPanel) || !(createdB instanceof EventPanel)) {
      throw new Error('事件面板工厂未返回 EventPanel');
    }

    await createdA.initialize();
    await createdB.initialize();

    createdA.selectBlock('0');
    createdA.copySelection();

    createdB.pasteFromClipboard({ parentPath: null, bodyId: null, index: 0, depth: 0 });

    expect(viewState(createdB).rows).toHaveLength(2);
    expect(viewState(createdB).rows[0].node.params[0]).toBe('A');
  });
});

describe('Ctrl+C / Ctrl+V 接线', () => {
  // Ctrl+C 复制当前选择，切到另一个事件后指针在树内 Ctrl+V，粘贴成功并可保存读回
  it('跨事件 Ctrl+C / Ctrl+V 粘贴并保存读回', async () => {
    const undo = vi.fn<(panel: IEditorPanel, context: IUndoContext<unknown>) => void>();
    const { panel, port } = await createHarness(
      [createRecord('event-a', [textBlock('A')]), createRecord('event-b', [])],
      'event-a',
      undo,
    );

    render(createElement(panel.render()));
    stubPasteRects();

    fireEvent.click(screen.getByTestId('event-block-row-0'));
    fireEvent.keyDown(screen.getByTestId('event-main'), { key: 'c', ctrlKey: true });

    await act(async (): Promise<void> => {
      await panel.openEvent('event-b');
    });

    fireEvent.pointerMove(screen.getByTestId('event-main'), { clientX: 40, clientY: 20, pointerId: 1 });
    fireEvent.keyDown(screen.getByTestId('event-main'), { key: 'v', ctrlKey: true });

    expect(viewState(panel).rows).toHaveLength(1);
    expect(viewState(panel).rows[0].node.params[0]).toBe('A');

    await act(async (): Promise<void> => {
      await panel.save();
    });

    const record = await port.read('event-b');
    const parsed = JSON.parse(String(record?.data)) as { blocks: readonly IEventBlockNode[] };

    expect(parsed.blocks[0].params[0]).toBe('A');
  });

  // 指针不在积木区：Ctrl+V 不粘贴
  it('指针在树外时不粘贴', async () => {
    const undo = vi.fn<(panel: IEditorPanel, context: IUndoContext<unknown>) => void>();
    const { panel } = await createHarness(
      [createRecord('event-a', [textBlock('A')]), createRecord('event-b', [])],
      'event-a',
      undo,
    );

    render(createElement(panel.render()));
    stubPasteRects();

    fireEvent.click(screen.getByTestId('event-block-row-0'));
    fireEvent.keyDown(screen.getByTestId('event-main'), { key: 'c', ctrlKey: true });

    await act(async (): Promise<void> => {
      await panel.openEvent('event-b');
    });

    fireEvent.pointerMove(screen.getByTestId('event-main'), { clientX: 40, clientY: -50, pointerId: 1 });
    fireEvent.keyDown(screen.getByTestId('event-main'), { key: 'v', ctrlKey: true });

    expect(viewState(panel).rows).toHaveLength(0);
  });

  // 多选状态下不允许插入：Ctrl+V 是空操作
  it('多选时 Ctrl+V 不粘贴', async () => {
    const undo = vi.fn<(panel: IEditorPanel, context: IUndoContext<unknown>) => void>();
    const { panel } = await createHarness(
      [createRecord('event-a', [textBlock('A')]), createRecord('event-b', [textBlock('X'), textBlock('Y')])],
      'event-a',
      undo,
    );

    render(createElement(panel.render()));
    stubPasteRects();

    fireEvent.click(screen.getByTestId('event-block-row-0'));
    fireEvent.keyDown(screen.getByTestId('event-main'), { key: 'c', ctrlKey: true });

    await act(async (): Promise<void> => {
      await panel.openEvent('event-b');
    });

    fireEvent.click(screen.getByTestId('event-block-row-0'));
    fireEvent.click(screen.getByTestId('event-block-row-1'), { ctrlKey: true });
    fireEvent.pointerMove(screen.getByTestId('event-main'), { clientX: 40, clientY: 20, pointerId: 1 });
    fireEvent.keyDown(screen.getByTestId('event-main'), { key: 'v', ctrlKey: true });

    expect(viewState(panel).rows).toHaveLength(2);
  });

  // 输入框内 Ctrl+C / Ctrl+V 一律放行：不复制、不粘贴
  it('输入框内不劫持 Ctrl+C / Ctrl+V', async () => {
    const undo = vi.fn<(panel: IEditorPanel, context: IUndoContext<unknown>) => void>();
    const { panel } = await createHarness(
      [createRecord('event-a', [textBlock('A')]), createRecord('event-b', [textBlock('Z')])],
      'event-a',
      undo,
    );

    render(createElement(panel.render()));

    fireEvent.click(screen.getByTestId('event-block-row-0'));
    fireEvent.keyDown(screen.getByTestId('event-main'), { key: 'c', ctrlKey: true });

    await act(async (): Promise<void> => {
      await panel.openEvent('event-b');
    });

    const input = within(screen.getByTestId('event-block-param-0-0')).getByRole<HTMLInputElement>('textbox');

    fireEvent.keyDown(input, { key: 'c', ctrlKey: true });
    fireEvent.keyDown(input, { key: 'v', ctrlKey: true });

    expect(viewState(panel).rows).toHaveLength(1);
  });
});
