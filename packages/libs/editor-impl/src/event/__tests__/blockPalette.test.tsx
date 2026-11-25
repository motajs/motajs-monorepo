import { IEditorPanelContext } from '@motajs/editor-core';
import { Store } from '@tanstack/store';
import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement, PointerEvent, ReactElement, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BlockPalette } from '../components/BlockPalette';
import { EventEditorView } from '../components/EventEditorView';
import { EVENT_AUTO_SCROLL_STEP, EVENT_NEUTRAL_VERSION } from '../constants';
import { EventPanel } from '../eventPanel';
import { createEventPanelType } from '../eventPanelType';
import { flattenEventTree } from '../model';
import { BlockRegistry } from '../registry';
import {
  EventPaletteDisplayMode,
  EventPanelStatus,
  EventViewMode,
  IEventBlockNode,
  IEventBlockSchema,
  IEventPanelViewState,
} from '../types';
import { createFakeEventSetPort, createFakeTranslator, EVENT_TEST_SCHEMAS } from './fixtures';
import { InputParam, SubBlockParam, TextParam } from '../params';

configure({ testIdAttribute: 'data-test-id' });

// 调色板测试：分组顺序 / 折叠多开 / 搜索与高亮 / 点击待插入 / 点击插入行 / 拖拽插入 / 取消 / 自动滚动 / 真实面板集成。
// jsdom 的 getBoundingClientRect 恒为 0，这里按 data-test-id 造矩形；PointerEvent 用 MouseEvent 顶替。
// 拖拽用例把 pointermove 派发在调色板项上：真实指针捕获后事件只发给捕获元素再冒泡到 eevent-main，
// 派发到树容器上会让「控制器挂错位置」的实现蒙混过关。

/** 调色板测试 schema：内置块去掉 demo.jsonPayload，再加一个「演示」分类的注入块 */
const PALETTE_SCHEMAS: readonly IEventBlockSchema[] = Object.freeze([
  ...EVENT_TEST_SCHEMAS.filter(
    (schema): boolean => schema.type !== 'demo.jsonPayload' && schema.type !== 'demo.allParams',
  ),
  { type: 'demo.toggle', label: '演示开关', category: '演示', keywords: ['demo'] },
]);

/** 测试里用的一行布局：路径与高度 */
interface IRowLayout {
  /** 行路径 */
  readonly path: string;
  /** 行高像素 */
  readonly height: number;
}

/** 测试里用的一条槽位布局：data-test-id 与上下沿（容器内容坐标） */
interface ISlotLayout {
  /** 槽位元素的 data-test-id */
  readonly testId: string;
  /** 槽位上沿 */
  readonly top: number;
  /** 槽位下沿 */
  readonly bottom: number;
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

/**
 * 造一个矩形替身
 * @param top 上边
 * @param bottom 下边
 * @returns 矩形替身
 */
function makeRect(top: number, bottom: number): IRectLike {
  return {
    x: 0,
    y: top,
    width: 400,
    height: bottom - top,
    top,
    left: 0,
    right: 400,
    bottom,
    toJSON: (): Record<string, never> => ({}),
  };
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
 * 按行布局给树容器、每行与槽位造矩形；元素矩形扣掉容器 scrollTop，使内容坐标在滚动后仍不变
 * @param layout 行路径与高度
 * @param slots 槽位元素的 data-test-id 与上下沿
 * @param containerBottom 容器视口下沿；缺省按内容高度留 8px 底边
 */
function stubRects(layout: readonly IRowLayout[], slots: readonly ISlotLayout[] = [], containerBottom = 0): void {
  const indexByPath = new Map<string, number>(layout.map((row, index) => [row.path, index]));
  const tops: number[] = [];
  const slotTops = new Map<string, number>();
  const slotBottoms = new Map<string, number>();
  let cursor = 8;

  for (const row of layout) {
    tops.push(cursor);
    cursor += row.height;
  }

  const rowsEnd = cursor;
  const bottom = containerBottom > 0 ? containerBottom : Math.max(rowsEnd + 8, ...slots.map((slot) => slot.bottom + 8));

  for (const slot of slots) {
    slotTops.set(slot.testId, slot.top);
    slotBottoms.set(slot.testId, slot.bottom);
  }

  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement): DOMRect {
    const testId = this.getAttribute('data-test-id') ?? '';

    if (testId === 'event-block-tree') return makeDomRect(0, bottom);

    const scrollTop = this.closest('.eevent-tree')?.scrollTop ?? 0;
    const rowMatch = /^event-block-row-(.+)$/.exec(testId);

    if (rowMatch !== null) {
      const index = indexByPath.get(rowMatch[1]);

      if (index !== undefined) {
        const top = tops[index] - scrollTop;

        return makeDomRect(top, top + layout[index].height);
      }
    }

    if (this.classList.contains('eevent-slot')) {
      const top = (slotTops.get(testId) ?? rowsEnd) - scrollTop;

      return makeDomRect(top, (slotBottoms.get(testId) ?? rowsEnd) - scrollTop);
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
 * 造一个 then / else 都为空的条件块
 * @returns 条件块节点
 */
function ifBlock(): IEventBlockNode {
  return { type: 'control.if', params: ['', [], []] };
}

/**
 * 造一份面板视图快照，供直接渲染 EventEditorView 的用例使用
 * @param blocks 当前中立树根块
 * @returns 只读视图快照
 */
function createState(blocks: readonly IEventBlockNode[]): IEventPanelViewState {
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

/** 调色板受控宿主的入参 */
interface IPaletteHarnessProps {
  /** schema 快照 */
  readonly schemas: readonly IEventBlockSchema[];
  /** 点选回调 */
  readonly onPick: (type: string) => void;
  /** 拖拽源回调 */
  readonly onDragItemPointerDown?: (event: PointerEvent<HTMLElement>, type: string) => void;
  /** 初始显示模式 */
  readonly initialDisplay: EventPaletteDisplayMode;
  /** 侧栏宽度 */
  readonly width?: number;
}

/**
 * 受控显示模式的调色板宿主：切换开关会真的重渲染，模拟面板把模式传回组件
 * @param props schema 快照、点选 / 拖拽回调与初始显示模式
 * @returns 调色板元素
 */
function PaletteHarness(props: IPaletteHarnessProps): ReactElement {
  const [display, setDisplay] = useState<EventPaletteDisplayMode>(props.initialDisplay);

  return (
    <BlockPalette
      schemas={props.schemas}
      pendingType={null}
      display={display}
      width={props.width}
      onPick={props.onPick}
      onDragItemPointerDown={props.onDragItemPointerDown}
      onDisplayChange={setDisplay}
    />
  );
}

/**
 * 渲染只挂调色板的元素
 * @param schemas 调色板 schema 快照
 * @param onPick 点选回调；缺省为空实现
 * @param initialDisplay 初始显示模式；缺省为完整显示
 * @param onDragItemPointerDown 拖拽源回调；缺省不传
 * @param width 侧栏宽度；缺省用常量
 * @returns 渲染结果
 */
function renderPalette(
  schemas: readonly IEventBlockSchema[] = PALETTE_SCHEMAS,
  onPick: (type: string) => void = (): void => {},
  initialDisplay: EventPaletteDisplayMode = EventPaletteDisplayMode.Full,
  onDragItemPointerDown?: (event: PointerEvent<HTMLElement>, type: string) => void,
  width?: number,
): ReturnType<typeof render> {
  return render(
    <PaletteHarness
      schemas={schemas}
      onPick={onPick}
      onDragItemPointerDown={onDragItemPointerDown}
      initialDisplay={initialDisplay}
      width={width}
    />,
  );
}

/**
 * 渲染一个带真实 store 的编辑组件
 * @param blocks 当前中立树根块
 * @param onInsertAt 插入回调
 * @returns 渲染结果
 */
function renderEditor(blocks: readonly IEventBlockNode[], onInsertAt: (type: string, slot: unknown) => void) {
  const store = new Store<IEventPanelViewState>(createState(blocks));

  return render(
    <EventEditorView
      store={store}
      onSave={(): void => {}}
      onParamChange={(): void => {}}
      onSelectRow={(): void => {}}
      onOpenSearch={(): void => {}}
      onInsertAt={onInsertAt}
    />,
  );
}

/**
 * 同步跑掉排队的动画帧回调
 * @param frames 排队的帧回调
 * @param count 跑几帧
 */
function flushFrames(frames: FrameRequestCallback[], count: number): void {
  act((): void => {
    for (let index = 0; index < count; index++) {
      const callback = frames.shift();

      if (callback === undefined) return;

      callback(0);
    }
  });
}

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

beforeEach((): void => {
  // jsdom 没有 PointerEvent：用 MouseEvent 顶上，测试才能带 clientY / pointerId 触发拖拽
  Object.defineProperty(window, 'PointerEvent', { configurable: true, writable: true, value: MouseEvent });
});

afterEach((): void => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('调色板分组与搜索', () => {
  // 内置四类在前，注入分类「演示」随后
  it('按内置分类顺序分组，注入分类排在后面', () => {
    renderPalette();

    const ids = screen.getAllByTestId(/^event-palette-group-/).map((element): string | null => {
      return element.getAttribute('data-test-id');
    });

    expect(ids).toEqual([
      'event-palette-group-流程',
      'event-palette-group-数据',
      'event-palette-group-调用',
      'event-palette-group-注释',
      'event-palette-group-演示',
    ]);
  });

  // 每个分组带分类底色类；宿主注入的「演示」分类落到兜底类
  it('每个分组带分类底色类，注入分类落到兜底', () => {
    renderPalette();

    const flow = screen.getByTestId('event-palette-group-流程');
    const demo = screen.getByTestId('event-palette-group-演示');

    expect(flow.className).toContain('eevent-palette-group-flow');
    expect(flow.classList.contains('eevent-palette-group')).toBe(true);
    expect(demo.className).toContain('eevent-palette-group-default');
    expect(demo.classList.contains('eevent-palette-group')).toBe(true);
  });

  // WR-03 回归锁：宿主分类串是 constructor / __proto__ / toString 时也必须落到兜底类，
  // 不能被原型链上的函数或对象绕过白名单、拼进 className
  it('原型链上的分类名不会绕过白名单', () => {
    const schemas: readonly IEventBlockSchema[] = ['constructor', '__proto__', 'toString'].map((category) => ({
      type: `demo.${category}`,
      label: `演示 ${category}`,
      category,
    }));

    renderPalette(schemas);

    for (const category of ['constructor', '__proto__', 'toString']) {
      const group = screen.getByTestId(`event-palette-group-${category}`);

      expect(group.className).toContain('eevent-palette-group-default');
      expect(group.className).not.toContain('function');
      expect(group.classList.contains('eevent-palette-group')).toBe(true);
      expect(group.className.split(' ')).toHaveLength(2);
    }
  });

  // 默认全部展开；收起一个分类只影响它自己，多个分类可同时收起
  it('分组可折叠，且可同时收起多个', () => {
    renderPalette();

    expect(screen.queryByTestId('event-palette-item-control.if')).not.toBeNull();

    fireEvent.click(screen.getByTestId('event-palette-toggle-流程'));

    expect(screen.queryByTestId('event-palette-item-control.if')).toBeNull();
    expect(screen.queryByTestId('event-palette-item-data.text')).not.toBeNull();

    fireEvent.click(screen.getByTestId('event-palette-toggle-数据'));

    expect(screen.queryByTestId('event-palette-item-data.text')).toBeNull();

    fireEvent.click(screen.getByTestId('event-palette-toggle-流程'));

    expect(screen.queryByTestId('event-palette-item-control.if')).not.toBeNull();
    expect(screen.queryByTestId('event-palette-item-data.text')).toBeNull();
  });

  // 搜索 demo 后只剩演示分类
  it('搜索按名称 / 类型过滤分组', () => {
    renderPalette();

    fireEvent.change(screen.getByTestId('event-palette-search'), { target: { value: 'demo' } });

    const ids = screen.getAllByTestId(/^event-palette-group-/).map((element): string | null => {
      return element.getAttribute('data-test-id');
    });

    expect(ids).toEqual(['event-palette-group-演示']);
  });

  // 命中片段渲染成 <mark>，不拼 HTML（只显示名称模式才有块名文本可高亮）
  it('搜索命中处渲染 mark', () => {
    const { container } = renderPalette(PALETTE_SCHEMAS, (): void => {}, EventPaletteDisplayMode.NameOnly);

    fireEvent.change(screen.getByTestId('event-palette-search'), { target: { value: '文本' } });

    expect(container.querySelectorAll('mark').length).toBeGreaterThan(0);
  });

  // 没有命中时给出空态文案
  it('搜索无结果时显示空态', () => {
    renderPalette();

    fireEvent.change(screen.getByTestId('event-palette-search'), { target: { value: 'zzz-nothing' } });

    expect(screen.getByTestId('event-palette-empty').textContent).toBe('没有匹配的积木。');
  });

  // 固定文字参数也能在调色板里命中块（条件块的「那么」）
  it('搜索命中块定义里的固定文字参数', () => {
    renderPalette();

    fireEvent.change(screen.getByTestId('event-palette-search'), { target: { value: '那么' } });

    expect(screen.queryByTestId('event-palette-item-control.if')).not.toBeNull();
    expect(screen.queryByTestId('event-palette-item-data.text')).toBeNull();
  });

  // 两种显示模式共用同一套匹配与分组：结果项完全一致
  it('两种显示模式下搜索结果一致', () => {
    const first = renderPalette(PALETTE_SCHEMAS, (): void => {}, EventPaletteDisplayMode.Full);

    fireEvent.change(screen.getByTestId('event-palette-search'), { target: { value: '文本' } });

    const fullItems = screen
      .getAllByTestId(/^event-palette-item-/)
      .map((element): string | null => element.getAttribute('data-test-id'));

    first.unmount();
    renderPalette(PALETTE_SCHEMAS, (): void => {}, EventPaletteDisplayMode.NameOnly);
    fireEvent.change(screen.getByTestId('event-palette-search'), { target: { value: '文本' } });

    const nameItems = screen
      .getAllByTestId(/^event-palette-item-/)
      .map((element): string | null => element.getAttribute('data-test-id'));

    expect(nameItems).toEqual(fullItems);
  });

  // Enter / Space 等价于点击
  it('键盘 Enter 与 Space 等价于点选积木', () => {
    const onPick = vi.fn();

    renderPalette(PALETTE_SCHEMAS, onPick);
    fireEvent.keyDown(screen.getByTestId('event-palette-item-data.text'), { key: 'Enter' });
    fireEvent.keyDown(screen.getByTestId('event-palette-item-control.if'), { key: ' ' });

    expect(onPick).toHaveBeenCalledWith('data.text');
    expect(onPick).toHaveBeenCalledWith('control.if');
  });

  // 显示模式开关在搜索框旁，默认完整显示
  it('显示模式开关默认完整显示', () => {
    renderPalette();

    const toggle = screen.getByTestId('event-palette-display-toggle');

    expect(toggle.querySelector('.ant-segmented-item-selected')?.textContent).toBe('完整显示');
  });

  // 切到只显示名称后再切回来；两种模式下点选行为一致
  it('切换显示模式不改变点选行为', () => {
    const onPick = vi.fn();

    renderPalette(PALETTE_SCHEMAS, onPick);

    fireEvent.click(screen.getByText('只显示名称'));

    expect(
      screen.getByTestId('event-palette-display-toggle').querySelector('.ant-segmented-item-selected')?.textContent,
    ).toBe('只显示名称');

    fireEvent.click(screen.getByTestId('event-palette-item-data.text'));

    expect(onPick).toHaveBeenCalledWith('data.text');

    fireEvent.click(screen.getByText('完整显示'));

    expect(
      screen.getByTestId('event-palette-display-toggle').querySelector('.ant-segmented-item-selected')?.textContent,
    ).toBe('完整显示');
  });

  // 两种模式下拖拽源都仍然从积木项上按下指针
  it('切换显示模式不改变拖拽行为', () => {
    const onDragItemPointerDown = vi.fn();

    renderPalette(PALETTE_SCHEMAS, (): void => {}, EventPaletteDisplayMode.NameOnly, onDragItemPointerDown);

    fireEvent.pointerDown(screen.getByTestId('event-palette-item-data.text'), {
      clientY: 20,
      clientX: 0,
      button: 0,
      pointerId: 1,
    });

    expect(onDragItemPointerDown).toHaveBeenCalledWith(expect.anything(), 'data.text');
  });
});

describe('调色板插入', () => {
  // 点一下进入待插入态，再点同一项取消
  it('点击积木项进入待插入态，再点取消', () => {
    renderEditor([textBlock('A')], vi.fn());

    const item = (): HTMLElement => screen.getByTestId('event-palette-item-data.text');

    fireEvent.click(item());

    expect(item().className).toContain('eevent-palette-item-pending');

    fireEvent.click(item());

    expect(item().className).not.toContain('eevent-palette-item-pending');
  });

  // 按下再松开但不移动只是单击：不插入，只进入待插入态；随后点插入行只插入一块
  it('按下松开但不移动不插入，只进入待插入态', () => {
    const onInsertAt = vi.fn();

    stubRects([{ path: '0', height: 24 }], [{ testId: 'event-block-slot-root', top: 40, bottom: 64 }]);
    renderEditor([textBlock('A')], onInsertAt);

    const item = screen.getByTestId('event-palette-item-data.text');

    fireEvent.pointerDown(item, { clientY: 20, clientX: 0, button: 0, pointerId: 1 });
    fireEvent.pointerUp(item, { clientY: 20, clientX: 0, button: 0, pointerId: 1 });

    expect(onInsertAt).not.toHaveBeenCalled();

    fireEvent.click(item);

    expect(item.className).toContain('eevent-palette-item-pending');

    fireEvent.click(screen.getByTestId('event-block-slot-root'));

    expect(onInsertAt).toHaveBeenCalledTimes(1);
    expect(onInsertAt).toHaveBeenCalledWith('data.text', {
      parentPath: null,
      bodyId: null,
      index: 1,
      depth: 0,
    });
  });

  // 插入行可聚焦，Enter / Space 等价于点击：无待插入时开搜索，有待插入时落到该槽
  it('插入行可用键盘 Enter / Space 激活', () => {
    const onInsertAt = vi.fn();
    const onOpenSearch = vi.fn();
    const store = new Store<IEventPanelViewState>(createState([textBlock('A')]));

    render(
      <EventEditorView
        store={store}
        onSave={(): void => {}}
        onParamChange={(): void => {}}
        onSelectRow={(): void => {}}
        onOpenSearch={onOpenSearch}
        onInsertAt={onInsertAt}
      />,
    );

    const slot = screen.getByTestId('event-block-slot-root');

    expect(slot.getAttribute('role')).toBe('button');
    expect(slot.getAttribute('tabindex')).toBe('0');

    fireEvent.keyDown(slot, { key: 'Enter' });

    expect(onOpenSearch).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('event-palette-item-data.text'));
    fireEvent.keyDown(screen.getByTestId('event-block-slot-root'), { key: ' ' });

    expect(onInsertAt).toHaveBeenCalledTimes(1);
    expect(onInsertAt).toHaveBeenCalledWith('data.text', {
      parentPath: null,
      bodyId: null,
      index: 1,
      depth: 0,
    });
  });

  // 进入待插入后点插入行，落点四字段原样交给面板
  it('点击插入行把待插入积木落到该槽位', () => {
    const onInsertAt = vi.fn();

    renderEditor([ifBlock()], onInsertAt);
    fireEvent.click(screen.getByTestId('event-palette-item-data.text'));
    fireEvent.click(screen.getByTestId('event-block-add-child-0-1'));

    expect(onInsertAt).toHaveBeenCalledTimes(1);
    expect(onInsertAt).toHaveBeenCalledWith('data.text', {
      parentPath: '0',
      bodyId: '1',
      index: 0,
      depth: 1,
    });
  });

  // G-06.1-6 回归锁：拖拽插入后浏览器补发的 click 被吞掉，不会再点亮待插入态。
  // jsdom 不会在 pointerup 之后自动派发 click，所以这里显式补一次——那正是浏览器替用户做掉的那一下。
  it('拖拽插入后补发的 click 不会留下待插入态', () => {
    const onInsertAt = vi.fn();
    const onOpenSearch = vi.fn();
    const store = new Store<IEventPanelViewState>(createState([textBlock('A')]));

    stubRects([{ path: '0', height: 24 }], [{ testId: 'event-block-slot-root', top: 40, bottom: 64 }]);
    render(
      <EventEditorView
        store={store}
        onSave={(): void => {}}
        onParamChange={(): void => {}}
        onSelectRow={(): void => {}}
        onOpenSearch={onOpenSearch}
        onInsertAt={onInsertAt}
      />,
    );

    const item = (): HTMLElement => screen.getByTestId('event-palette-item-data.text');

    fireEvent.pointerDown(item(), { clientY: 20, clientX: 0, button: 0, pointerId: 1 });
    fireEvent.pointerMove(item(), { clientY: 50, clientX: 0, button: 0, pointerId: 1 });
    fireEvent.pointerUp(item(), { clientY: 50, clientX: 0, button: 0, pointerId: 1 });

    expect(onInsertAt).toHaveBeenCalledTimes(1);

    // 显式补一次 click：jsdom 不会自动补，真实浏览器会
    fireEvent.click(item());

    expect(item().className).not.toContain('eevent-palette-item-pending');

    fireEvent.click(screen.getByTestId('event-block-slot-root'));

    expect(onInsertAt).toHaveBeenCalledTimes(1);
    expect(onOpenSearch).toHaveBeenCalledTimes(1);
  });

  // 反向锁：守卫只吞拖拽后的那一次，真正的单击仍然进入待插入态，再点插入行照样插一块
  it('真正的单击仍然进入待插入态', () => {
    const onInsertAt = vi.fn();

    stubRects([{ path: '0', height: 24 }], [{ testId: 'event-block-slot-root', top: 40, bottom: 64 }]);
    renderEditor([textBlock('A')], onInsertAt);

    const item = (): HTMLElement => screen.getByTestId('event-palette-item-data.text');

    fireEvent.click(item());

    expect(item().className).toContain('eevent-palette-item-pending');

    fireEvent.click(screen.getByTestId('event-block-slot-root'));

    expect(onInsertAt).toHaveBeenCalledTimes(1);
  });

  // 空事件也保留事件结尾插入行，调色板拖入即可插入第一块
  it('空事件下调色板仍可拖入第一块', () => {
    const onInsertAt = vi.fn();

    stubRects([], [{ testId: 'event-block-slot-root', top: 16, bottom: 40 }]);
    renderEditor([], onInsertAt);

    expect(screen.getByTestId('event-block-tree-empty')).not.toBeNull();

    const item = screen.getByTestId('event-palette-item-data.text');

    fireEvent.pointerDown(item, { clientY: 20, clientX: 0, button: 0, pointerId: 1 });
    fireEvent.pointerMove(item, { clientY: 30, clientX: 0, button: 0, pointerId: 1 });
    fireEvent.pointerUp(item, { clientY: 30, clientX: 0, button: 0, pointerId: 1 });

    expect(onInsertAt).toHaveBeenCalledTimes(1);
    expect(onInsertAt).toHaveBeenCalledWith('data.text', {
      parentPath: null,
      bodyId: null,
      index: 0,
      depth: 0,
    });
  });

  // 拖拽：pointermove 派发在调色板项上（模拟真实捕获），插入线出现，松手插入一次
  it('从调色板拖到槽位松手插入一次', () => {
    const onInsertAt = vi.fn();

    stubRects(
      [
        { path: '0', height: 24 },
        { path: '1', height: 24 },
      ],
      [
        { testId: 'event-block-add-child-0-1', top: 56, bottom: 80 },
        { testId: 'event-block-add-child-0-2', top: 80, bottom: 104 },
        { testId: 'event-block-slot-root', top: 104, bottom: 128 },
      ],
    );
    renderEditor([ifBlock(), textBlock('A')], onInsertAt);

    const item = screen.getByTestId('event-palette-item-data.text');

    fireEvent.pointerDown(item, { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(item, { clientY: 68, clientX: 0, pointerId: 1 });

    expect(screen.getByTestId('event-block-insert')).not.toBeNull();

    fireEvent.pointerUp(item, { clientY: 68, clientX: 0, pointerId: 1 });

    expect(onInsertAt).toHaveBeenCalledTimes(1);
    expect(onInsertAt).toHaveBeenCalledWith('data.text', {
      parentPath: '0',
      bodyId: '1',
      index: 0,
      depth: 1,
    });
    expect(screen.queryByTestId('event-block-insert')).toBeNull();
  });

  // G-06.1-8：拖到树容器左边界之外（积木列表所在区域）松手不插入，也不停靠到最近的一行
  it('从调色板拖到树的左侧不插入', () => {
    const onInsertAt = vi.fn();

    stubRects(
      [
        { path: '0', height: 24 },
        { path: '1', height: 24 },
      ],
      [
        { testId: 'event-block-add-child-0-1', top: 56, bottom: 80 },
        { testId: 'event-block-add-child-0-2', top: 80, bottom: 104 },
      ],
    );
    renderEditor([ifBlock(), textBlock('A')], onInsertAt);

    const item = screen.getByTestId('event-palette-item-data.text');

    fireEvent.pointerDown(item, { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(item, { clientY: 68, clientX: -1, pointerId: 1 });

    expect(screen.queryByTestId('event-block-insert')).toBeNull();

    fireEvent.pointerUp(item, { clientY: 68, clientX: -1, pointerId: 1 });

    expect(onInsertAt).not.toHaveBeenCalled();
    expect(screen.queryByTestId('event-block-insert')).toBeNull();
  });

  // 拖拽中按 Escape：插入线消失，且随后的 pointerup 因读到 cancelled 而不再插入
  it('拖拽中按 Escape 取消，随后松手也不插入', () => {
    const onInsertAt = vi.fn();

    stubRects(
      [
        { path: '0', height: 24 },
        { path: '1', height: 24 },
      ],
      [
        { testId: 'event-block-add-child-0-1', top: 56, bottom: 80 },
        { testId: 'event-block-add-child-0-2', top: 80, bottom: 104 },
      ],
    );
    renderEditor([ifBlock(), textBlock('A')], onInsertAt);

    const item = screen.getByTestId('event-palette-item-data.text');

    fireEvent.pointerDown(item, { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(item, { clientY: 68, clientX: 0, pointerId: 1 });

    expect(screen.getByTestId('event-block-insert')).not.toBeNull();

    fireEvent.keyDown(item, { key: 'Escape' });

    expect(screen.queryByTestId('event-block-insert')).toBeNull();

    fireEvent.pointerUp(item, { clientY: 68, clientX: 0, pointerId: 1 });

    expect(onInsertAt).not.toHaveBeenCalled();
  });

  // pointercancel 同样不插入
  it('pointercancel 取消后松手不插入', () => {
    const onInsertAt = vi.fn();

    stubRects(
      [
        { path: '0', height: 24 },
        { path: '1', height: 24 },
      ],
      [{ testId: 'event-block-add-child-0-1', top: 56, bottom: 80 }],
    );
    renderEditor([ifBlock(), textBlock('A')], onInsertAt);

    const item = screen.getByTestId('event-palette-item-data.text');

    fireEvent.pointerDown(item, { clientY: 18, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(item, { clientY: 68, clientX: 0, pointerId: 1 });
    fireEvent.pointerCancel(item, { pointerId: 1 });
    fireEvent.pointerUp(item, { clientY: 68, clientX: 0, pointerId: 1 });

    expect(onInsertAt).not.toHaveBeenCalled();
  });
});

describe('调色板自动滚动', () => {
  // 贴着下边缘时每帧滚动一个步长，滚动后立即重算落点；松手插入滚动后命中的槽位并收尾帧链
  it('拖到下边缘时自动滚动并重算落点', () => {
    const frames: FrameRequestCallback[] = [];
    const cancelled: number[] = [];
    const onInsertAt = vi.fn();

    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback): number => {
      frames.push(callback);

      return frames.length;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number): void => {
      cancelled.push(id);
    });
    stubRects(
      [
        { path: '0', height: 24 },
        { path: '1', height: 24 },
      ],
      [
        { testId: 'event-block-add-child-0-1', top: 180, bottom: 200 },
        { testId: 'event-block-add-child-0-2', top: 210, bottom: 230 },
      ],
      200,
    );
    renderEditor([ifBlock(), textBlock('A')], onInsertAt);

    const tree = screen.getByTestId('event-block-tree');
    let scrollTop = 0;

    Object.defineProperty(tree, 'scrollTop', {
      configurable: true,
      get: (): number => scrollTop,
      set: (value: number): void => {
        scrollTop = value;
      },
    });

    const item = screen.getByTestId('event-palette-item-data.text');

    fireEvent.pointerDown(item, { clientY: 150, clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(item, { clientY: 195, clientX: 0, pointerId: 1 });
    flushFrames(frames, 3);

    expect(scrollTop).toBe(3 * EVENT_AUTO_SCROLL_STEP);

    fireEvent.pointerUp(item, { clientY: 195, clientX: 0, pointerId: 1 });

    expect(onInsertAt).toHaveBeenCalledTimes(1);
    expect(onInsertAt).toHaveBeenCalledWith('data.text', {
      parentPath: '0',
      bodyId: '2',
      index: 0,
      depth: 1,
    });
    expect(cancelled).toHaveLength(1);
  });
});

describe('真实面板调色板插入', () => {
  // 面板根上的 onInsertAt 接通 EventPanel.insertBlockAt：点调色板项再点插入行，树里真的多出一块
  it('从调色板插入后真实面板展开出新块', async () => {
    const registry = new BlockRegistry();

    registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

    const initial = { version: EVENT_NEUTRAL_VERSION, trigger: 'on-enter', blocks: [ifBlock()] };
    const port = createFakeEventSetPort([{ id: 'custom-1', trigger: 'on-enter', data: initial }]);
    const type = createEventPanelType({ registry, eventSet: port, translator: createFakeTranslator() });
    const created = type.create({
      context: createFakeContext(),
      instanceId: 'panel-1',
      openParam: { target: { eventId: 'custom-1' } },
    });

    if (!(created instanceof EventPanel)) throw new Error('事件面板工厂未返回 EventPanel');

    const panel = created;

    await panel.initialize();
    render(createElement(panel.render()));

    fireEvent.click(screen.getByTestId('event-activity-toggle-palette'));
    fireEvent.click(screen.getByTestId('event-palette-item-data.text'));

    const body = screen.getByTestId('event-block-body-0-1');

    expect(within(body).queryAllByTestId(/^event-block-row-/)).toHaveLength(0);

    fireEvent.click(screen.getByTestId('event-block-add-child-0-1'));

    expect(within(screen.getByTestId('event-block-body-0-1')).getAllByTestId(/^event-block-row-/)).toHaveLength(1);
    expect(screen.getByTestId('event-block-type-0.0').textContent).toBe('文本');
  });

  // 待插入态不跨侧栏视图存活：切到事件列表再切回，点插入行打开搜索而不是静默插入一块
  it('切走调色板视图会清掉待插入态', async () => {
    const registry = new BlockRegistry();

    registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

    const initial = { version: EVENT_NEUTRAL_VERSION, trigger: 'on-enter', blocks: [ifBlock()] };
    const port = createFakeEventSetPort([{ id: 'custom-1', trigger: 'on-enter', data: initial }]);
    const type = createEventPanelType({ registry, eventSet: port, translator: createFakeTranslator() });
    const created = type.create({
      context: createFakeContext(),
      instanceId: 'panel-1',
      openParam: { target: { eventId: 'custom-1' } },
    });

    if (!(created instanceof EventPanel)) throw new Error('事件面板工厂未返回 EventPanel');

    await created.initialize();
    render(createElement(created.render()));

    fireEvent.click(screen.getByTestId('event-activity-toggle-palette'));
    fireEvent.click(screen.getByTestId('event-palette-item-data.text'));
    fireEvent.click(screen.getByTestId('event-activity-toggle-events'));
    fireEvent.click(screen.getByTestId('event-activity-toggle-palette'));

    expect(screen.queryByTestId('event-block-search-popover')).toBeNull();

    fireEvent.click(screen.getByTestId('event-block-add-child-0-1'));

    expect(screen.queryByTestId('event-block-search-popover')).not.toBeNull();
    expect(within(screen.getByTestId('event-block-body-0-1')).queryAllByTestId(/^event-block-row-/)).toHaveLength(0);
  });

  // 默认视图是事件列表：调色板不在 DOM 里；点活动栏图标后两个视图互斥切换
  it('默认显示事件列表，活动栏在两个视图间切换', async () => {
    const registry = new BlockRegistry();

    registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

    const initial = { version: EVENT_NEUTRAL_VERSION, trigger: 'on-enter', blocks: [ifBlock()] };
    const port = createFakeEventSetPort([{ id: 'custom-1', trigger: 'on-enter', data: initial }]);
    const type = createEventPanelType({ registry, eventSet: port, translator: createFakeTranslator() });
    const created = type.create({
      context: createFakeContext(),
      instanceId: 'panel-1',
      openParam: { target: { eventId: 'custom-1' } },
    });

    if (!(created instanceof EventPanel)) throw new Error('事件面板工厂未返回 EventPanel');

    await created.initialize();
    render(createElement(created.render()));

    expect(screen.queryByTestId('event-list')).not.toBeNull();
    expect(screen.queryByTestId('event-palette')).toBeNull();

    fireEvent.click(screen.getByTestId('event-activity-toggle-palette'));

    expect(screen.queryByTestId('event-palette')).not.toBeNull();
    expect(screen.queryByTestId('event-list')).toBeNull();
    expect(screen.getByTestId('event-activity-toggle-palette').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('event-activity-toggle-events'));

    expect(screen.queryByTestId('event-list')).not.toBeNull();
    expect(screen.queryByTestId('event-palette')).toBeNull();
    expect(screen.getByTestId('event-activity-toggle-events').getAttribute('aria-pressed')).toBe('true');
  });
});

describe('调色板完整显示预览', () => {
  /** 预览用例的 schema：固定文字 + 带默认值的输入 + 子块 */
  const PREVIEW_SCHEMAS: readonly IEventBlockSchema[] = [
    {
      type: 'demo.preview',
      label: '预览块',
      category: '数据',
      params: [
        new TextParam('说明'),
        new InputParam({ defaultValue: '默认文本' }),
        new SubBlockParam({ label: '子块' }),
      ],
    },
  ];

  // 完整模式复用渲染链路：显示参数默认值、空子块框，并把侧栏宽度显式传给预览
  it('完整模式显示默认值、空子块框与侧栏宽度', () => {
    renderPalette(PREVIEW_SCHEMAS, (): void => {}, EventPaletteDisplayMode.Full, undefined, 180);

    const preview = screen.getByTestId('event-palette-preview-demo.preview');

    expect(preview.style.pointerEvents).toBe('none');
    expect(preview.style.width).toBe('180px');
    expect(screen.getByDisplayValue('默认文本')).not.toBeNull();
    expect(screen.getByText('说明')).not.toBeNull();
    expect(screen.getByTestId('event-palette-preview-body-demo.preview-1')).not.toBeNull();
  });

  // 只显示名称模式不渲染预览，只保留块名
  it('只显示名称时不渲染预览', () => {
    renderPalette(PREVIEW_SCHEMAS, (): void => {}, EventPaletteDisplayMode.NameOnly);

    expect(screen.queryByTestId('event-palette-preview-demo.preview')).toBeNull();
    expect(screen.getByTestId('event-palette-item-demo.preview').textContent).toContain('预览块');
  });

  // 可选参数没有默认值时显示空控件，不崩溃
  it('没有默认值的参数显示空控件', () => {
    renderPalette([{ type: 'demo.empty', label: '空块', category: '数据', params: [new InputParam()] }]);

    const input = screen.getByTestId(/^event-param-input-palette-demo\.empty-0$/);

    expect((input as HTMLInputElement).value).toBe('');
  });
});
