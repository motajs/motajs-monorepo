import { IEditorPanel, IEditorPanelContext, IUndoContext, UndoSystem } from '@motajs/editor-core';
import { Store } from '@tanstack/store';
import { act, cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventEditorView } from '../components/EventEditorView';
import { EVENT_NEUTRAL_VERSION } from '../constants';
import { EventPanel } from '../eventPanel';
import { createEventPanelType } from '../eventPanelType';
import { flattenEventTree } from '../model';
import { BlockRegistry } from '../registry';
import {
  EventPaletteDisplayMode,
  EventPanelStatus,
  EventViewMode,
  IEventBlockNode,
  IEventPanelViewState,
} from '../types';
import { createFakeEventSetPort, createFakeTranslator, EVENT_TEST_SCHEMAS } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 含子块删除的二次确认：真实 EventPanel + 真实 UndoSystem，验证按钮与拖拽两条入口都汇合到同一个确认点。
// 夹具避开「删掉前置根行后路径重排」：被删的块永远是最后一个根（或单根）。几何用例复用 blockDrag 的矩形打桩。

/** 测试里用的一行布局：路径与高度 */
interface IRowLayout {
  /** 行路径 */
  readonly path: string;
  /** 行高像素 */
  readonly height: number;
}

interface IRectLike {
  /** 左上角横坐标 */
  readonly x: number;
  /** 左上角纵坐标 */
  readonly y: number;
  /** 宽 */
  readonly width: number;
  /** 高 */
  readonly height: number;
  /** 上边 */
  readonly top: number;
  /** 左边 */
  readonly left: number;
  /** 右边 */
  readonly right: number;
  /** 下边 */
  readonly bottom: number;
  /** 序列化替身 */
  toJSON(): Record<string, never>;
}

/** 真实面板与撤销系统的装配结果 */
interface IHarness {
  /** 真实事件面板 */
  readonly panel: EventPanel;
  /** 真实撤销系统 */
  readonly system: UndoSystem;
}

/**
 * 造一个可指定左右边界的矩形替身
 * @param left 左边
 * @param right 右边
 * @param top 上边
 * @param bottom 下边
 * @returns 矩形替身
 */
function makeRectOf(left: number, right: number, top: number, bottom: number): IRectLike {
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
 * 造一个矩形替身（树容器与行用的 400px 定宽）
 * @param top 上边
 * @param bottom 下边
 * @returns 矩形替身
 */
function makeRect(top: number, bottom: number): IRectLike {
  return makeRectOf(0, 400, top, bottom);
}

/**
 * 把矩形替身当作 DOMRect 交给实现
 * @param top 上边
 * @param bottom 下边
 * @returns DOMRect 形状的矩形
 */
function makeDomRect(top: number, bottom: number): DOMRect {
  return makeRect(top, bottom);
}

/**
 * 把可指定左右边界的矩形替身当作 DOMRect 交给实现
 * @param left 左边
 * @param right 右边
 * @param top 上边
 * @param bottom 下边
 * @returns DOMRect 形状的矩形
 */
function makeDomRectOf(left: number, right: number, top: number, bottom: number): DOMRect {
  return makeRectOf(left, right, top, bottom);
}

/**
 * 按行布局给树容器、每行、侧栏宿主与调色板视图区造矩形；树容器左边界固定为 0，
 * 侧栏宿主是 -260 到 0（活动栏 40 + 视图区 220），调色板视图区是 -220 到 0
 * @param layout 行路径与高度
 */
function stubRects(layout: readonly IRowLayout[]): void {
  const indexByPath = new Map<string, number>(layout.map((row, index) => [row.path, index]));
  const tops: number[] = [];
  let cursor = 8;

  for (const row of layout) {
    tops.push(cursor);
    cursor += row.height;
  }

  const containerBottom = cursor + 8;

  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement): DOMRect {
    const testId = this.getAttribute('data-test-id') ?? '';

    if (testId === 'event-block-tree') return makeDomRect(0, containerBottom);

    // 侧栏宿主 = 活动栏 40px + 视图区 220px：左侧比视图区多 40，右侧与视图区同沿
    if (testId === 'event-sidebar-host') return makeDomRectOf(-260, 0, 0, containerBottom);

    // 调色板视图区：活动栏占左侧 40px，因此视图区是 -220 到 0；删除区再让出右侧 24px
    if (testId === 'event-sidebar-view') return makeDomRectOf(-220, 0, 0, containerBottom);

    const scrollTop = this.closest('.eevent-tree')?.scrollTop ?? 0;
    const match = /^event-block-row-(.+)$/.exec(testId);

    if (match !== null) {
      const index = indexByPath.get(match[1]);

      if (index !== undefined) {
        const top = tops[index] - scrollTop;

        return makeDomRect(top, top + layout[index].height);
      }
    }

    return makeDomRect(0, 0);
  });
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
 * 夹具 A：根层两块，被删的是最后一个根；第二块带一个子块，路径不会因删除重排
 * @returns 根块数组
 */
function fixtureWithChildren(): readonly IEventBlockNode[] {
  return [textBlock('A'), { type: 'control.loop', params: ['', [textBlock('child')]] }];
}

/**
 * 夹具 B：根层只有一块叶子，删除不需要确认
 * @returns 根块数组
 */
function fixtureLeafOnly(): readonly IEventBlockNode[] {
  return [textBlock('A')];
}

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
 * 造一份只够渲染积木树的面板视图快照
 * @param blocks 当前中立树根块
 * @returns 只读视图快照
 */
function createEditorState(blocks: readonly IEventBlockNode[]): IEventPanelViewState {
  return {
    status: EventPanelStatus.Ready,
    listStatus: EventPanelStatus.Ready,
    events: [],
    currentEventId: 'custom-1',
    schemas: EVENT_TEST_SCHEMAS,
    rows: flattenEventTree(blocks),
    trigger: 'on-enter',
    triggerOptions: [],
    triggerCatalogAvailable: false,
    dirty: false,
    saving: false,
    selectedPaths: new Set<string>(),
    selectionAnchor: null,
    collapsedPaths: new Set<string>(),
    paletteDisplay: EventPaletteDisplayMode.Full,
    viewMode: EventViewMode.Blocks,
    search: { open: false, query: '', groups: [], anchor: null },
    closeDialog: { open: false, saving: false },
    switchDialog: { open: false, saving: false },
    deleteDialog: { open: false, eventId: null },
    create: { open: false, input: '', error: null },
    notice: null,
    textDraft: '',
    textError: null,
    realText: '',
    realTextError: null,
  };
}

/**
 * 渲染只挂积木树的编辑组件，返回可改写的视图快照 store
 * @param blocks 当前中立树根块
 * @param onDeleteBlock 删除确认回调
 * @returns 视图快照 store
 */
function renderEditorView(
  blocks: readonly IEventBlockNode[],
  onDeleteBlock: (path: string) => void,
): Store<IEventPanelViewState> {
  const store = new Store<IEventPanelViewState>(createEditorState(blocks));

  render(
    <EventEditorView
      store={store}
      onSave={(): void => {}}
      onParamChange={(): void => {}}
      onSelectRow={(): void => {}}
      onDeleteBlock={onDeleteBlock}
    />,
  );

  return store;
}

/**
 * 装配真实事件面板并渲染
 * @param blocks 初始根块数组
 * @returns 面板与撤销系统
 */
async function createHarness(blocks: readonly IEventBlockNode[]): Promise<IHarness> {
  const system = new UndoSystem();

  await system.initialize({ maxUndoStep: 100 });

  const registry = new BlockRegistry();

  registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

  const initial = { version: EVENT_NEUTRAL_VERSION, trigger: 'on-enter', blocks };
  const port = createFakeEventSetPort([{ id: 'custom-1', trigger: 'on-enter', data: initial }]);
  const type = createEventPanelType({ registry, eventSet: port, translator: createFakeTranslator() });
  const created = type.create({
    context: createUndoContext(system),
    instanceId: 'panel-1',
    openParam: { target: { eventId: 'custom-1' } },
  });

  if (!(created instanceof EventPanel)) throw new Error('事件面板工厂未返回 EventPanel');

  await created.initialize();
  render(createElement(created.render()));

  return { panel: created, system };
}

beforeEach((): void => {
  // jsdom 没有 PointerEvent：用 MouseEvent 顶上，测试才能带 clientX / clientY 触发拖动
  Object.defineProperty(window, 'PointerEvent', { configurable: true, writable: true, value: MouseEvent });
});

afterEach((): void => {
  cleanup();
  vi.restoreAllMocks();
});

describe('删除积木的二次确认', () => {
  // 含子块的块先弹确认，确认前树保持不变；点删除后才移除整棵子树
  it('含子块的删除先弹确认，确认后才删', async () => {
    await createHarness(fixtureWithChildren());

    fireEvent.click(screen.getByTestId('event-block-delete-1'));

    expect(screen.getByTestId('event-block-delete-dialog')).not.toBeNull();
    expect(screen.queryByTestId('event-block-row-1')).not.toBeNull();

    fireEvent.click(screen.getByTestId('event-block-delete-confirm'));

    expect(screen.queryByTestId('event-block-delete-dialog')).toBeNull();
    expect(screen.queryByTestId('event-block-row-1')).toBeNull();
  });

  // 确认路径只产生一条删除撤销记录：打开确认弹窗本身不记撤销
  it('确认后撤销栈只新增一条', async () => {
    const harness = await createHarness(fixtureWithChildren());
    const record = vi.spyOn(harness.system, 'addUndoContext');

    expect(record).toHaveBeenCalledTimes(0);

    fireEvent.click(screen.getByTestId('event-block-delete-1'));

    expect(record).toHaveBeenCalledTimes(0);

    fireEvent.click(screen.getByTestId('event-block-delete-confirm'));

    expect(record).toHaveBeenCalledTimes(1);
  });

  // 取消确认后树不变，撤销栈里也没有新记录
  it('取消确认后树不变、也没有新撤销记录', async () => {
    const harness = await createHarness(fixtureWithChildren());

    fireEvent.click(screen.getByTestId('event-block-delete-1'));
    fireEvent.click(screen.getByTestId('event-block-delete-cancel'));

    expect(screen.queryByTestId('event-block-delete-dialog')).toBeNull();
    expect(screen.queryByTestId('event-block-row-1')).not.toBeNull();
    await expect(harness.system.undo()).resolves.toBe(false);
  });

  // WR-06：弹窗打开期间路径被前序删除顶掉，确认时按节点身份重新定位，删的仍是原来那块
  it('弹窗打开期间路径重排后确认删的是同一节点', () => {
    const onDeleteBlock = vi.fn();
    const blocks = fixtureWithChildren();
    const store = renderEditorView(blocks, onDeleteBlock);

    fireEvent.click(screen.getByTestId('event-block-delete-1'));

    expect(screen.getByTestId('event-block-delete-dialog').textContent).toContain('1 个子块');

    act((): void => {
      store.setState((state) => ({ ...state, rows: flattenEventTree([blocks[1]]) }));
    });

    // 子块数量按节点当前路径重数：路径从 1 变成 0，但仍是 1 个子块
    expect(screen.getByTestId('event-block-delete-dialog').textContent).toContain('1 个子块');

    fireEvent.click(screen.getByTestId('event-block-delete-confirm'));

    expect(onDeleteBlock).toHaveBeenCalledTimes(1);
    expect(onDeleteBlock).toHaveBeenCalledWith('0');
  });

  // WR-06：弹窗打开期间节点从树里消失，确认时静默取消，不碰树、不回调
  it('弹窗打开期间节点消失后确认静默取消', () => {
    const onDeleteBlock = vi.fn();
    const blocks = fixtureWithChildren();
    const store = renderEditorView(blocks, onDeleteBlock);

    fireEvent.click(screen.getByTestId('event-block-delete-1'));

    act((): void => {
      store.setState((state) => ({ ...state, rows: flattenEventTree([blocks[0]]) }));
    });

    fireEvent.click(screen.getByTestId('event-block-delete-confirm'));

    expect(onDeleteBlock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('event-block-delete-dialog')).toBeNull();
  });

  // 不含子块的块不弹确认，行为与原来一致
  it('不含子块的删除不弹确认', async () => {
    await createHarness(fixtureLeafOnly());

    fireEvent.click(screen.getByTestId('event-block-delete-0'));

    expect(screen.queryByTestId('event-block-delete-dialog')).toBeNull();
    expect(screen.queryByTestId('event-block-row-0')).toBeNull();
  });

  // G-06.1-23：叠加层从拖拽一开始就出现、松手才消失，中途移到树内也不收起
  it('叠加层从拖拽一开始就出现、松手才消失', async () => {
    await createHarness(fixtureWithChildren());
    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '1.0', height: 24 },
    ]);

    // 面板默认是事件列表视图，删除区默认停用；先切到积木调色板视图
    fireEvent.click(screen.getByTestId('event-activity-toggle-palette'));

    expect(screen.queryByTestId('event-block-delete-zone')).toBeNull();

    const handle = screen.getByTestId('event-block-drag-1');

    fireEvent.pointerDown(handle, { clientY: 40, clientX: 0, pointerId: 1 });

    const zone = screen.getByTestId('event-block-delete-zone') as HTMLElement;

    // 叠加层相对宿主定位：左沿 = 视图区左沿（宿主左侧 40px 活动栏被排除 ≈ bounds.left - host.left = 40）；
    // 右沿 = 宿主右沿 -（视图区右沿 - 24）。写死 40 / 24，公式漏扣留白或把左右写反都会变红
    expect(zone.style.left).toBe('40px');
    expect(zone.style.right).toBe('24px');

    fireEvent.pointerMove(handle, { clientY: 40, clientX: 20, pointerId: 1 });

    expect(screen.queryByTestId('event-block-delete-zone')).not.toBeNull();

    fireEvent.pointerUp(handle, { clientY: 40, clientX: 20, pointerId: 1 });

    expect(screen.queryByTestId('event-block-delete-zone')).toBeNull();
  });

  // WR-02 / R-14 反向锁：调色板拖的是模板，没有可删对象——拖到删除区内也不显示叠加层、不插入、不改树
  it('调色板拖拽不显示删除叠加层、也不插入', async () => {
    await createHarness(fixtureWithChildren());
    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '1.0', height: 24 },
    ]);

    fireEvent.click(screen.getByTestId('event-activity-toggle-palette'));

    const item = screen.getByTestId('event-palette-item-data.text');
    const before = screen.queryAllByTestId(/^event-block-row-/).length;

    // clientX = -40 落在调色板视图区（-220..0）内，也落在树内拖拽的删除区里
    fireEvent.pointerDown(item, { clientY: 40, clientX: 0, pointerId: 1 });

    // 先证明这次调色板拖拽真的在进行：指针在树内（20）时外部插入线会出现
    fireEvent.pointerMove(item, { clientY: 40, clientX: 20, pointerId: 1 });

    expect(screen.queryAllByTestId('event-block-insert')).toHaveLength(1);

    // 再移进调色板 / 删除区：resolveTarget 因指针在树左侧而返回 null，插入线消失，叠加层始终不出现
    fireEvent.pointerMove(item, { clientY: 40, clientX: -40, pointerId: 1 });

    expect(screen.queryByTestId('event-block-delete-zone')).toBeNull();
    expect(screen.queryAllByTestId('event-block-insert')).toHaveLength(0);

    fireEvent.pointerUp(item, { clientY: 40, clientX: -40, pointerId: 1 });

    expect(screen.queryByTestId('event-block-delete-zone')).toBeNull();
    expect(screen.queryAllByTestId('event-block-insert')).toHaveLength(0);
    expect(screen.queryAllByTestId(/^event-block-row-/).length).toBe(before);
  });

  // 拖拽入口同样经过确认点：拖到调色板删除区松手先弹窗，确认后子树才消失
  it('拖到删除区松手同样会先弹确认', async () => {
    await createHarness(fixtureWithChildren());
    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '1.0', height: 24 },
    ]);

    fireEvent.click(screen.getByTestId('event-activity-toggle-palette'));

    const handle = screen.getByTestId('event-block-drag-1');

    fireEvent.pointerDown(handle, { clientY: 40, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 40, clientX: -40, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 40, clientX: -40, pointerId: 1 });

    expect(screen.queryByTestId('event-block-delete-dialog')).not.toBeNull();
    expect(screen.queryByTestId('event-block-row-1')).not.toBeNull();

    await act(async (): Promise<void> => {
      fireEvent.click(screen.getByTestId('event-block-delete-confirm'));
    });

    expect(screen.queryByTestId('event-block-delete-dialog')).toBeNull();
    expect(screen.queryByTestId('event-block-row-1')).toBeNull();
  });

  // G-06.1-23 选项 A：侧栏停在事件列表视图时，拖到左侧一律取消——不提示、不删除、不移动
  it('侧栏停在事件列表时拖到左侧不删也不提示', async () => {
    await createHarness(fixtureWithChildren());
    stubRects([
      { path: '0', height: 24 },
      { path: '1', height: 24 },
      { path: '1.0', height: 24 },
    ]);

    const handle = screen.getByTestId('event-block-drag-1');

    fireEvent.pointerDown(handle, { clientY: 40, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 40, clientX: -40, pointerId: 1 });

    expect(screen.queryByTestId('event-block-delete-zone')).toBeNull();

    fireEvent.pointerUp(handle, { clientY: 40, clientX: -40, pointerId: 1 });

    expect(screen.queryByTestId('event-block-delete-zone')).toBeNull();
    expect(screen.queryByTestId('event-block-delete-dialog')).toBeNull();
    expect(screen.queryByTestId('event-block-row-1')).not.toBeNull();
  });
});
