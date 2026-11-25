import { IEditorPanelContext } from '@motajs/editor-core';
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EVENT_NEUTRAL_VERSION } from '../constants';
import { EventPanel } from '../eventPanel';
import { createEventPanelType } from '../eventPanelType';
import { BlockRegistry } from '../registry';
import { EventUndoType, IEventBlockNode, IEventPanelViewState } from '../types';
import { createFakeEventSetPort, createFakeTranslator, EVENT_TEST_SCHEMAS, IFakeEventSetPort } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 选择集、锚点与选择快捷键测试：点击 / Ctrl 加选与减选 / Shift 区间 / Esc / Ctrl+A / Shift+End /
// 多块删除只记一条撤销 / 输入框内不劫持。全部用真实面板 + 内存事件集端口驱动。

afterEach((): void => {
  cleanup();
  vi.restoreAllMocks();
});

/**
 * 造一个叶子文本块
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

/** 选择测试用的面板与端口 */
interface ISelectionHarness {
  /** 真实事件面板 */
  readonly panel: EventPanel;
  /** 内存事件集端口 */
  readonly port: IFakeEventSetPort;
  /** 撤销登记监听 */
  readonly undo: ReturnType<typeof vi.fn>;
}

/**
 * 造一个最小面板上下文：事件面板不读路径资源，只记录撤销登记
 * @param undo 撤销登记监听
 * @returns 可交给面板工厂的上下文
 */
function createFakeContext(undo: ReturnType<typeof vi.fn>): IEditorPanelContext {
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
 * 用给定根块造一个真实面板并初始化渲染
 * @param blocks 根块数组
 * @returns 面板、端口与撤销监听
 */
async function createHarness(blocks: readonly IEventBlockNode[]): Promise<ISelectionHarness> {
  const registry = new BlockRegistry();

  registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

  const port = createFakeEventSetPort([
    { id: 'custom-1', trigger: 'on-enter', data: { version: EVENT_NEUTRAL_VERSION, trigger: 'on-enter', blocks } },
  ]);
  const undo = vi.fn();
  const type = createEventPanelType({
    registry,
    eventSet: port,
    translator: createFakeTranslator(),
  });
  const created = type.create({
    context: createFakeContext(undo),
    instanceId: 'panel-1',
    openParam: { target: { eventId: 'custom-1' } },
  });

  if (!(created instanceof EventPanel)) throw new Error('事件面板工厂未返回 EventPanel');

  await created.initialize();
  render(createElement(created.render()));

  return { panel: created, port, undo };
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
 * 点击一行积木
 * @param path 行路径
 * @param init 点击修饰键
 */
function clickRow(path: string, init: MouseEventInit = {}): void {
  fireEvent.click(screen.getByTestId(`event-block-row-${path}`), init);
}

/**
 * 在编辑区共同祖先上按一次键
 * @param key 键名
 * @param init 键盘修饰键
 */
function pressMain(key: string, init: KeyboardEventInit = {}): void {
  fireEvent.keyDown(screen.getByTestId('event-main'), { key, ...init });
}

/**
 * 造一棵两父级、三层深的测试树：循环块含两个文本子块，另有根文本块 C 与 D
 * @returns 根块数组
 */
function selectionTree(): readonly IEventBlockNode[] {
  return [loopBlock([textBlock('A'), textBlock('B')]), textBlock('C'), textBlock('D')];
}

describe('选择集与锚点', () => {
  // 点击父块：选择集只有该父块，子树每一行都高亮，锚点更新为该块
  it('点击父块选中整棵子树并更新锚点', async () => {
    const harness = await createHarness(selectionTree());

    clickRow('0');

    expect([...viewState(harness.panel).selectedPaths]).toEqual(['0']);
    expect(viewState(harness.panel).selectionAnchor).toBe('0');
    expect(screen.getByTestId('event-block-row-0').getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('event-block-row-0.0').getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('event-block-row-0.1').getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('event-block-row-1').getAttribute('aria-selected')).toBe('false');
  });

  // Ctrl+点击跨父级加选；再次点击已选块则减选
  it('Ctrl 点击跨父级加选并可减选', async () => {
    const harness = await createHarness(selectionTree());

    clickRow('0');
    clickRow('1', { ctrlKey: true });

    expect([...viewState(harness.panel).selectedPaths].sort()).toEqual(['0', '1']);
    expect(viewState(harness.panel).selectionAnchor).toBe('1');

    clickRow('1', { ctrlKey: true });

    expect([...viewState(harness.panel).selectedPaths]).toEqual(['0']);
  });

  // Shift+点击从锚点扩展为连续范围
  it('Shift 点击扩展连续范围', async () => {
    const harness = await createHarness(selectionTree());

    clickRow('0');
    clickRow('1', { shiftKey: true });

    expect([...viewState(harness.panel).selectedPaths].sort()).toEqual(['0', '1']);
  });

  // Shift+点击从子块跨到根兄弟：区间内的兄弟根都进入选择集
  it('Shift 点击从子块跨到根兄弟', async () => {
    const harness = await createHarness(selectionTree());

    clickRow('0.0');
    clickRow('1', { shiftKey: true });

    expect([...viewState(harness.panel).selectedPaths].sort()).toEqual(['0.0', '0.1', '1']);
  });

  // Esc 清空选择与锚点，不产生撤销
  it('Esc 清空选择', async () => {
    const harness = await createHarness(selectionTree());

    clickRow('0');
    pressMain('Escape');

    expect(viewState(harness.panel).selectedPaths.size).toBe(0);
    expect(viewState(harness.panel).selectionAnchor).toBeNull();
    expect(harness.undo).not.toHaveBeenCalled();
  });
});

describe('选择快捷键', () => {
  // Ctrl+A 选中锚点所在层的全部兄弟（循环体里的 A / B）
  it('Ctrl+A 选中锚点所在层的兄弟', async () => {
    const harness = await createHarness(selectionTree());

    clickRow('0.0');
    pressMain('a', { ctrlKey: true });

    expect([...viewState(harness.panel).selectedPaths].sort()).toEqual(['0.0', '0.1']);
    expect(viewState(harness.panel).selectionAnchor).toBe('0.0');
  });

  // 无选中时 Ctrl+A 选中顶层全部
  it('无选中时 Ctrl+A 选中顶层全部', async () => {
    const harness = await createHarness(selectionTree());

    pressMain('a', { ctrlKey: true });

    expect([...viewState(harness.panel).selectedPaths].sort()).toEqual(['0', '1', '2']);
  });

  // Shift+End 从当前块选到本层最后一个兄弟
  it('Shift+End 选到本层最后一个兄弟', async () => {
    const harness = await createHarness(selectionTree());

    clickRow('0.0');
    pressMain('End', { shiftKey: true });

    expect([...viewState(harness.panel).selectedPaths].sort()).toEqual(['0.0', '0.1']);
  });

  // 焦点在输入框内时 Ctrl+A / Backspace 一律放行，不改选择也不删块
  it('输入框内不劫持快捷键', async () => {
    const harness = await createHarness(selectionTree());
    const row = screen.getByTestId('event-block-param-1-0');
    const input = within(row).getByRole<HTMLInputElement>('textbox');

    clickRow('1');
    fireEvent.keyDown(input, { key: 'a', ctrlKey: true });
    fireEvent.keyDown(input, { key: 'Backspace' });

    expect([...viewState(harness.panel).selectedPaths]).toEqual(['1']);
    expect(viewState(harness.panel).rows).toHaveLength(5);
    expect(harness.undo).not.toHaveBeenCalled();
  });
});

describe('多块删除', () => {
  // 多选后按 Delete：删除全部选中块，只登记一条 Delete 撤销
  it('多块删除只记一条撤销', async () => {
    const harness = await createHarness(selectionTree());

    clickRow('0');
    clickRow('1', { ctrlKey: true });
    pressMain('Delete');

    const state = viewState(harness.panel);

    expect(state.rows).toHaveLength(1);
    expect(state.rows[0].node.params[0]).toBe('D');
    expect(state.selectedPaths.size).toBe(0);
    expect(state.selectionAnchor).toBeNull();
    expect(state.dirty).toBe(true);
    expect(harness.undo).toHaveBeenCalledTimes(1);

    const context = harness.undo.mock.calls[0][1];

    expect(context.type).toBe(EventUndoType.Delete);
    expect(context.data.before.blocks).toHaveLength(3);
    expect(context.data.after.blocks).toHaveLength(1);
  });

  // 选择只是视图状态：不写事件集、不进撤销、不影响脏状态
  it('选择不写入数据与撤销', async () => {
    const harness = await createHarness(selectionTree());
    const before = harness.port.records.get('custom-1');

    clickRow('0');
    clickRow('1', { ctrlKey: true });

    expect(harness.port.records.get('custom-1')).toBe(before);
    expect(harness.undo).not.toHaveBeenCalled();
    expect(viewState(harness.panel).dirty).toBe(false);
  });
});
