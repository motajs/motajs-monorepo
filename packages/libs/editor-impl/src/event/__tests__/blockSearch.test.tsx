import { IEditorPanelContext } from '@motajs/editor-core';
import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlockSearchPopover } from '../components/BlockSearchPopover';
import { EVENT_BUILTIN_CATEGORIES, EVENT_NEUTRAL_VERSION } from '../constants';
import { EventPanel } from '../eventPanel';
import { createEventPanelType } from '../eventPanelType';
import {
  filterEventBlockSchemas,
  groupEventSearchItems,
  highlightEventSearchLabel,
  resolveEventInsertAnchor,
} from '../model/search';
import { flattenEventTree } from '../model/tree';
import { BlockRegistry } from '../registry';
import { EventSearchAnchorKind, EventSlotKind, IEventBlockNode, IEventBlockSchema, INeutralEvent } from '../types';
import { createFakeEventSetPort, createFakeTranslator, EVENT_TEST_SCHEMAS } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 积木搜索测试：过滤 / 分组 / 高亮片段 / 三类插入锚点的纯函数，以及弹层与真实面板的插入接线。
// 纯函数部分不碰 DOM；组件与面板用例每个跑完都卸载，避免 antd 弹层在用例之间累积。

afterEach((): void => {
  cleanup();
});

/**
 * 造一个叶子文本块
 * @param text 文本参数
 * @returns 文本块节点
 */
function textBlock(text: string): IEventBlockNode {
  return { type: 'data.text', params: { text }, bodies: {}, values: {} };
}

/**
 * 造一棵「条件块（then 有子块、else 为空）+ 根文本」的两层树
 * @returns 根块数组
 */
function anchorTree(): readonly IEventBlockNode[] {
  return [
    {
      type: 'control.if',
      params: {},
      bodies: { then: [textBlock('a'), textBlock('b')], else: [] },
      values: {},
    },
    textBlock('d'),
  ];
}

describe('积木搜索过滤', () => {
  // 空查询与纯空白查询都返回全部 schema
  it('空查询返回全部 schema', () => {
    expect(filterEventBlockSchemas(EVENT_TEST_SCHEMAS, '').length).toBe(EVENT_TEST_SCHEMAS.length);
    expect(filterEventBlockSchemas(EVENT_TEST_SCHEMAS, '   ').length).toBe(EVENT_TEST_SCHEMAS.length);
  });

  // 按类型 id 命中的结果只保留类型 id 含查询串的块
  it('按类型 id 匹配且大小写不敏感', () => {
    const types = filterEventBlockSchemas(EVENT_TEST_SCHEMAS, 'CONTROL').map((schema) => schema.type);

    expect(types).toEqual(['control.if', 'control.loop', 'control.return']);
  });

  // 按名称命中：查询「文本」只留下文本块
  it('按名称匹配', () => {
    const types = filterEventBlockSchemas(EVENT_TEST_SCHEMAS, '文本').map((schema) => schema.type);

    expect(types).toEqual(['data.text']);
  });

  // 关键字命中属于名称 / 类型 id 之外的第三路匹配
  it('按关键字匹配', () => {
    const schemas: readonly IEventBlockSchema[] = [
      { type: 'pack.move', label: '移动', keywords: ['位移', 'move'] },
      { type: 'pack.stop', label: '停下' },
    ];

    expect(filterEventBlockSchemas(schemas, '位移').map((schema) => schema.type)).toEqual(['pack.move']);
    expect(filterEventBlockSchemas(schemas, 'MOVE').map((schema) => schema.type)).toEqual(['pack.move']);
  });
});

describe('积木搜索分组', () => {
  // 分组顺序：内置四类在前，注入分类随后，缺失分类归「其他」排在最后
  it('内置分类在前、注入分类随后、缺失分类归其他', () => {
    const schemas: readonly IEventBlockSchema[] = [
      ...EVENT_TEST_SCHEMAS,
      { type: 'pack.extra', label: '扩展块', category: '扩展' },
      { type: 'pack.orphan', label: '无分类块' },
    ];
    const groups = groupEventSearchItems(schemas, '');

    expect(groups.map((group) => group.key)).toEqual([...EVENT_BUILTIN_CATEGORIES, '扩展', '其他']);
  });

  // 每条结果带插入用的类型 id、显示名称与分类；缺失分类的项 category 为 null
  it('结果项带类型 id、名称与分类', () => {
    const groups = groupEventSearchItems([...EVENT_TEST_SCHEMAS, { type: 'pack.orphan', label: '无分类块' }], '');

    expect(groups[0]).toMatchObject({ key: '流程', label: '流程' });
    expect(groups[0].items[0]).toEqual({ type: 'control.if', label: '条件', category: '流程' });
    expect(groups[groups.length - 1].items).toEqual([{ type: 'pack.orphan', label: '无分类块', category: null }]);
  });

  // 过滤后没有结果的分组不出现，只留下仍有命中的分类
  it('过滤后空分类不出现', () => {
    const groups = groupEventSearchItems(EVENT_TEST_SCHEMAS, '文本');

    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe('数据');
    expect(groups[0].items.map((item) => item.type)).toEqual(['data.text']);
  });
});

describe('积木搜索高亮', () => {
  // 中文查询：命中段与未命中段切成两个片段
  it('中文标签切成命中与未命中片段', () => {
    expect(highlightEventSearchLabel('条件', '件')).toEqual([
      { text: '条', matched: false },
      { text: '件', matched: true },
    ]);
  });

  // 大小写不敏感，命中段保留原文大小写
  it('英文匹配保留原文大小写', () => {
    expect(highlightEventSearchLabel('Control If', 'control')).toEqual([
      { text: 'Control', matched: true },
      { text: ' If', matched: false },
    ]);
  });

  // 同一标签里的多处命中都切成片段
  it('多处命中都切成片段', () => {
    expect(highlightEventSearchLabel('a-b-a', 'a')).toEqual([
      { text: 'a', matched: true },
      { text: '-b-', matched: false },
      { text: 'a', matched: true },
    ]);
  });

  // 空查询不产生命中片段，整段原文作为未命中片段返回
  it('空查询返回整段未命中片段', () => {
    expect(highlightEventSearchLabel('文本', '')).toEqual([{ text: '文本', matched: false }]);
  });

  // 未命中时只返回一个未命中片段
  it('未命中时整段返回', () => {
    expect(highlightEventSearchLabel('文本', '循环')).toEqual([{ text: '文本', matched: false }]);
  });
});

describe('积木搜索插入锚点', () => {
  // 选中行之后：插入到同一 body、选中行下标 +1
  it('选中行之后同深度插入', () => {
    const rows = flattenEventTree(anchorTree());

    expect(resolveEventInsertAnchor(rows, '0.0', EventSearchAnchorKind.AfterRow)).toMatchObject({
      parentPath: '0',
      bodyId: 'then',
      index: 1,
      slotId: null,
    });
  });

  // 无选中行：追加到根数组末尾
  it('无选中时追加根末尾', () => {
    const rows = flattenEventTree(anchorTree());

    expect(resolveEventInsertAnchor(rows, null, EventSearchAnchorKind.AfterRow)).toMatchObject({
      parentPath: null,
      bodyId: null,
      index: 2,
      slotId: null,
    });
  });

  // 选中路径已失效：按无选中处理，仍追加根末尾
  it('选中路径失效时追加根末尾', () => {
    const rows = flattenEventTree(anchorTree());

    expect(resolveEventInsertAnchor(rows, '9.9', EventSearchAnchorKind.AfterRow)).toMatchObject({
      parentPath: null,
      bodyId: null,
      index: 2,
    });
  });

  // body 末尾：优先选空 body，等价于「添加子块」插入到该 body 末尾
  it('body 末尾优先选空 body', () => {
    const rows = flattenEventTree(anchorTree());

    expect(resolveEventInsertAnchor(rows, null, EventSearchAnchorKind.BodyEnd, '0')).toMatchObject({
      parentPath: '0',
      bodyId: 'else',
      index: 0,
      slotId: null,
    });
  });

  // body 末尾：所有 body 都非空时追加到最后一个 body
  it('body 全部非空时追加最后一个 body', () => {
    const rows = flattenEventTree([
      {
        type: 'control.if',
        params: {},
        bodies: { then: [textBlock('a')], else: [textBlock('b')] },
        values: {},
      },
    ]);

    expect(resolveEventInsertAnchor(rows, null, EventSearchAnchorKind.BodyEnd, '0')).toMatchObject({
      parentPath: '0',
      bodyId: 'else',
      index: 1,
    });
  });

  // 叶子块没有 body：body 末尾锚点无法换算
  it('叶子块没有 body 时返回 null', () => {
    const rows = flattenEventTree(anchorTree());

    expect(resolveEventInsertAnchor(rows, null, EventSearchAnchorKind.BodyEnd, '0.0')).toBeNull();
  });

  // 值槽锚点：选中第一个空槽，供面板把新块写进该槽
  it('值槽锚点选第一个空槽', () => {
    const rows = flattenEventTree([
      {
        type: 'control.return',
        params: {},
        bodies: {},
        values: { value: { kind: EventSlotKind.Blocks, blocks: [] } },
      },
    ]);

    expect(resolveEventInsertAnchor(rows, null, EventSearchAnchorKind.ValueSlot, '0')).toMatchObject({
      parentPath: '0',
      bodyId: null,
      slotId: 'value',
    });
  });

  // 值槽都已填内容时仍回落到第一个槽
  it('值槽都非空时回落到第一个槽', () => {
    const rows = flattenEventTree([
      {
        type: 'control.return',
        params: {},
        bodies: {},
        values: { value: { kind: EventSlotKind.Code, code: 'result' } },
      },
    ]);

    expect(resolveEventInsertAnchor(rows, null, EventSearchAnchorKind.ValueSlot, '0')).toMatchObject({
      parentPath: '0',
      slotId: 'value',
    });
  });

  // 没有值槽的块无法按值槽锚点插入
  it('没有值槽时返回 null', () => {
    const rows = flattenEventTree(anchorTree());

    expect(resolveEventInsertAnchor(rows, null, EventSearchAnchorKind.ValueSlot, '0.0')).toBeNull();
  });
});

describe('积木搜索弹层', () => {
  // 打开时同时渲染查询框、分组标题与结果项
  it('打开时渲染输入框与分组结果', () => {
    const groups = groupEventSearchItems(EVENT_TEST_SCHEMAS, '');

    render(
      <BlockSearchPopover
        open
        query=""
        groups={groups}
        anchor={{ kind: EventSearchAnchorKind.AfterRow, targetPath: null }}
        onQueryChange={vi.fn()}
        onPick={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByTestId('event-block-search-input')).not.toBeNull();
    expect(screen.getByTestId('event-block-search-item-control.if')).not.toBeNull();
    expect(screen.getAllByText('流程').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('event-block-search-empty')).toBeNull();
  });

  // 没有命中时显示居中空结果文案
  it('空结果显示没有匹配的积木', () => {
    const groups = groupEventSearchItems(EVENT_TEST_SCHEMAS, '不存在的积木');

    render(
      <BlockSearchPopover
        open
        query="不存在的积木"
        groups={groups}
        anchor={{ kind: EventSearchAnchorKind.AfterRow, targetPath: null }}
        onQueryChange={vi.fn()}
        onPick={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByTestId('event-block-search-empty').textContent).toContain('没有匹配的积木。');
  });

  // 输入变化只上报查询串，由面板重算分组
  it('输入变化上报查询串', () => {
    const onQueryChange = vi.fn();

    render(
      <BlockSearchPopover
        open
        query=""
        groups={groupEventSearchItems(EVENT_TEST_SCHEMAS, '')}
        anchor={{ kind: EventSearchAnchorKind.AfterRow, targetPath: null }}
        onQueryChange={onQueryChange}
        onPick={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByTestId('event-block-search-input'), { target: { value: '循环' } });

    expect(onQueryChange).toHaveBeenCalledWith('循环');
  });

  // 回车插入当前高亮的首条结果
  it('回车插入首条结果', () => {
    const onPick = vi.fn();

    render(
      <BlockSearchPopover
        open
        query=""
        groups={groupEventSearchItems(EVENT_TEST_SCHEMAS, '')}
        anchor={{ kind: EventSearchAnchorKind.AfterRow, targetPath: null }}
        onQueryChange={vi.fn()}
        onPick={onPick}
        onClose={vi.fn()}
      />,
    );

    fireEvent.keyDown(screen.getByTestId('event-block-search-input'), { key: 'Enter' });

    expect(onPick).toHaveBeenCalledWith('control.if');
  });

  // 下方向键移动高亮后回车插入第二条结果
  it('下方向键移动高亮后回车插入', () => {
    const onPick = vi.fn();
    const input = (): HTMLElement => screen.getByTestId('event-block-search-input');

    render(
      <BlockSearchPopover
        open
        query=""
        groups={groupEventSearchItems(EVENT_TEST_SCHEMAS, '')}
        anchor={{ kind: EventSearchAnchorKind.AfterRow, targetPath: null }}
        onQueryChange={vi.fn()}
        onPick={onPick}
        onClose={vi.fn()}
      />,
    );

    fireEvent.keyDown(input(), { key: 'ArrowDown' });
    fireEvent.keyDown(input(), { key: 'Enter' });

    expect(onPick).toHaveBeenCalledWith('control.loop');
  });

  // 上方向键从首条回绕到末条
  it('上方向键回绕到末条', () => {
    const onPick = vi.fn();
    const input = (): HTMLElement => screen.getByTestId('event-block-search-input');

    render(
      <BlockSearchPopover
        open
        query=""
        groups={groupEventSearchItems(EVENT_TEST_SCHEMAS, '')}
        anchor={{ kind: EventSearchAnchorKind.AfterRow, targetPath: null }}
        onQueryChange={vi.fn()}
        onPick={onPick}
        onClose={vi.fn()}
      />,
    );

    fireEvent.keyDown(input(), { key: 'ArrowUp' });
    fireEvent.keyDown(input(), { key: 'Enter' });

    expect(onPick).toHaveBeenCalledWith('comment.note');
  });

  // Escape 关闭弹层
  it('Escape 关闭弹层', () => {
    const onClose = vi.fn();

    render(
      <BlockSearchPopover
        open
        query=""
        groups={groupEventSearchItems(EVENT_TEST_SCHEMAS, '')}
        anchor={{ kind: EventSearchAnchorKind.AfterRow, targetPath: null }}
        onQueryChange={vi.fn()}
        onPick={vi.fn()}
        onClose={onClose}
      />,
    );

    fireEvent.keyDown(screen.getByTestId('event-block-search-input'), { key: 'Escape' });

    expect(onClose).toHaveBeenCalled();
  });

  // 鼠标点击结果项直接插入对应类型
  it('点击结果项插入', () => {
    const onPick = vi.fn();

    render(
      <BlockSearchPopover
        open
        query=""
        groups={groupEventSearchItems(EVENT_TEST_SCHEMAS, '')}
        anchor={{ kind: EventSearchAnchorKind.AfterRow, targetPath: null }}
        onQueryChange={vi.fn()}
        onPick={onPick}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByTestId('event-block-search-item-control.loop'));

    expect(onPick).toHaveBeenCalledWith('control.loop');
  });

  // 命中关键字只用 mark 包住文本片段
  it('命中关键字用 mark 包住文本', () => {
    const groups = groupEventSearchItems(EVENT_TEST_SCHEMAS, '循');

    render(
      <BlockSearchPopover
        open
        query="循"
        groups={groups}
        anchor={{ kind: EventSearchAnchorKind.AfterRow, targetPath: null }}
        onQueryChange={vi.fn()}
        onPick={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const item = screen.getByTestId('event-block-search-item-control.loop');

    expect(item.querySelector('mark')?.textContent).toBe('循');
  });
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
 * 用给定初始块造一个已初始化的真实面板并渲染它的缓存视图
 * @param blocks 初始中立树根块
 * @returns 面板与内存事件集端口
 */
async function renderRealPanel(blocks: readonly IEventBlockNode[]): Promise<{
  /** 已初始化的面板 */
  readonly panel: EventPanel;
  /** 内存事件集端口 */
  readonly port: ReturnType<typeof createFakeEventSetPort>;
}> {
  const registry = new BlockRegistry();

  registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

  const initial = { version: EVENT_NEUTRAL_VERSION, trigger: 'on-enter', blocks };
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

  return { panel: created, port };
}

/**
 * 在搜索弹层里输入关键字并回车插入第一条结果
 * @param query 搜索关键字
 */
function searchAndPickFirst(query: string): void {
  const input = screen.getByTestId('event-block-search-input');

  fireEvent.change(input, { target: { value: query } });
  fireEvent.keyDown(screen.getByTestId('event-block-search-input'), { key: 'Enter' });
}

describe('真实面板插入', () => {
  // 空树「添加积木」：没有选中行时新块追加到根末尾
  it('从空树添加积木插入到根末尾', async () => {
    const { panel, port } = await renderRealPanel([]);

    fireEvent.click(screen.getByTestId('event-block-add'));
    searchAndPickFirst('文本');

    await act(async (): Promise<void> => {
      await panel.save();
    });

    const record = await port.read('custom-1');
    const parsed = JSON.parse(String(record?.data)) as INeutralEvent;

    expect(parsed.blocks.map((block) => block.type)).toEqual(['data.text']);
  });

  // 选中一行后从视图条搜索插入：新块落在该行之后、同深度，保存后端口树多出中间一块
  it('从视图条搜索插入到选中行之后', async () => {
    const { panel, port } = await renderRealPanel([textBlock('A'), textBlock('B'), textBlock('C')]);

    fireEvent.click(screen.getByTestId('event-block-row-1'));
    fireEvent.click(screen.getByTestId('event-block-search'));
    searchAndPickFirst('文本');

    expect(screen.queryByTestId('event-block-search-input')).toBeNull();
    expect(screen.getByTestId('event-block-row-2').getAttribute('aria-selected')).toBe('true');

    await act(async (): Promise<void> => {
      await panel.save();
    });

    const record = await port.read('custom-1');
    const parsed = JSON.parse(String(record?.data)) as INeutralEvent;

    expect(parsed.blocks.map((block) => block.params.text)).toEqual(['A', 'B', '', 'C']);
  });

  // 从容器块行尾加号搜索插入：新块追加到该 body 末尾
  it('从容器块加号插入到 body 末尾', async () => {
    const { panel, port } = await renderRealPanel([
      { type: 'control.loop', params: {}, bodies: { body: [textBlock('A')] }, values: {} },
    ]);

    fireEvent.click(screen.getByTestId('event-block-add-child-0'));
    searchAndPickFirst('文本');

    await act(async (): Promise<void> => {
      await panel.save();
    });

    const record = await port.read('custom-1');
    const parsed = JSON.parse(String(record?.data)) as INeutralEvent;

    expect(parsed.blocks[0].bodies.body.map((block) => block.params.text)).toEqual(['A', '']);
  });

  // 从空 body「添加子块」搜索插入：新块作为该 body 的第一个子块
  it('从空 body 添加子块插入', async () => {
    const { panel, port } = await renderRealPanel([
      { type: 'control.loop', params: {}, bodies: { body: [] }, values: {} },
    ]);

    fireEvent.click(screen.getByText('添加子块'));
    searchAndPickFirst('文本');

    await act(async (): Promise<void> => {
      await panel.save();
    });

    const record = await port.read('custom-1');
    const parsed = JSON.parse(String(record?.data)) as INeutralEvent;

    expect(parsed.blocks[0].bodies.body).toHaveLength(1);
    expect(parsed.blocks[0].bodies.body[0].type).toBe('data.text');
  });

  // 从值槽「选择积木」搜索插入：新块写进该值槽的结构化子块数组
  it('从值槽选择积木插入', async () => {
    const { panel, port } = await renderRealPanel([
      {
        type: 'control.return',
        params: {},
        bodies: {},
        values: { value: { kind: EventSlotKind.Blocks, blocks: [] } },
      },
    ]);

    fireEvent.click(screen.getByText('选择积木'));
    searchAndPickFirst('文本');

    await act(async (): Promise<void> => {
      await panel.save();
    });

    const record = await port.read('custom-1');
    const parsed = JSON.parse(String(record?.data)) as INeutralEvent;
    const slot = parsed.blocks[0].values.value;

    expect(slot.kind).toBe(EventSlotKind.Blocks);

    if (slot.kind === EventSlotKind.Blocks) {
      expect(slot.blocks).toHaveLength(1);
      expect(slot.blocks[0].type).toBe('data.text');
    }
  });

  // then 与 else 都为空时：点 then 下的「添加子块」，新块只进 then，else 保持空
  it('then 与 else 都为空时点 then 下的按钮插入 then', async () => {
    const { panel, port } = await renderRealPanel([
      { type: 'control.if', params: {}, bodies: { then: [], else: [] }, values: {} },
    ]);
    const addButtons = screen.getAllByText('添加子块');

    fireEvent.click(addButtons[0]);
    searchAndPickFirst('文本');

    await act(async (): Promise<void> => {
      await panel.save();
    });

    const record = await port.read('custom-1');
    const parsed = JSON.parse(String(record?.data)) as INeutralEvent;

    expect(parsed.blocks[0].bodies.then).toHaveLength(1);
    expect(parsed.blocks[0].bodies.then[0].type).toBe('data.text');
    expect(parsed.blocks[0].bodies.else).toHaveLength(0);
  });

  // then 与 else 都为空时：点 else 下的「添加子块」，新块只进 else，then 保持空
  it('then 与 else 都为空时点 else 下的按钮插入 else', async () => {
    const { panel, port } = await renderRealPanel([
      { type: 'control.if', params: {}, bodies: { then: [], else: [] }, values: {} },
    ]);
    const addButtons = screen.getAllByText('添加子块');

    fireEvent.click(addButtons[1]);
    searchAndPickFirst('文本');

    await act(async (): Promise<void> => {
      await panel.save();
    });

    const record = await port.read('custom-1');
    const parsed = JSON.parse(String(record?.data)) as INeutralEvent;

    expect(parsed.blocks[0].bodies.then).toHaveLength(0);
    expect(parsed.blocks[0].bodies.else).toHaveLength(1);
    expect(parsed.blocks[0].bodies.else[0].type).toBe('data.text');
  });

  // 两个空 body 的「添加子块」容器各有自己的 test id，测试选择器不会重复命中
  it('两个空 body 的添加按钮 test id 互不相同', async () => {
    await renderRealPanel([{ type: 'control.if', params: {}, bodies: { then: [], else: [] }, values: {} }]);

    expect(screen.getByTestId('event-block-add-child-0-then')).not.toBeNull();
    expect(screen.getByTestId('event-block-add-child-0-else')).not.toBeNull();
  });

  // 选中值槽子块后从视图条搜索插入：新块回落到同一个值槽，且追加在原有子块之后
  it('选中值槽子块后从视图条搜索插入回同一槽', async () => {
    const { panel, port } = await renderRealPanel([
      {
        type: 'control.return',
        params: {},
        bodies: {},
        values: { value: { kind: EventSlotKind.Blocks, blocks: [textBlock('A')] } },
      },
    ]);

    fireEvent.click(screen.getByTestId('event-block-row-0#value.0'));
    fireEvent.click(screen.getByTestId('event-block-search'));
    searchAndPickFirst('文本');

    expect(screen.queryByTestId('event-block-row-0#value.1')).not.toBeNull();

    await act(async (): Promise<void> => {
      await panel.save();
    });

    const record = await port.read('custom-1');
    const parsed = JSON.parse(String(record?.data)) as INeutralEvent;
    const slot = parsed.blocks[0].values.value;

    expect(slot.kind).toBe(EventSlotKind.Blocks);

    if (slot.kind === EventSlotKind.Blocks) {
      expect(slot.blocks).toHaveLength(2);
      expect(slot.blocks.map((block) => block.params.text)).toEqual(['A', '']);
    }
  });
});

describe('值槽子块编辑', () => {
  // 改值槽子块的文本参数只写子块，根块参数保持为空
  it('改值槽子块参数只改子块', async () => {
    const { panel, port } = await renderRealPanel([
      {
        type: 'control.return',
        params: {},
        bodies: {},
        values: { value: { kind: EventSlotKind.Blocks, blocks: [textBlock('A')] } },
      },
    ]);
    const row = screen.getByTestId('event-block-row-0#value.0');
    const param = within(row).getByTestId('event-block-param-0#value.0-text');

    fireEvent.click(param.querySelector('button')!);

    const input = within(row).getByTestId('event-block-param-0#value.0-text').querySelector('input');

    if (input !== null) {
      fireEvent.change(input, { target: { value: 'B' } });
      fireEvent.blur(input);
    }

    await act(async (): Promise<void> => {
      await panel.save();
    });

    const record = await port.read('custom-1');
    const parsed = JSON.parse(String(record?.data)) as INeutralEvent;
    const slot = parsed.blocks[0].values.value;

    expect(slot.kind).toBe(EventSlotKind.Blocks);

    if (slot.kind === EventSlotKind.Blocks) expect(slot.blocks[0].params.text).toBe('B');
    expect(parsed.blocks[0].params).toEqual({});
  });

  // 嵌套值槽里手写代码只写内层槽，外层结构化槽保持原样
  it('嵌套值槽手写代码只写内层槽', async () => {
    const { panel, port } = await renderRealPanel([
      {
        type: 'control.return',
        params: {},
        bodies: {},
        values: {
          value: {
            kind: EventSlotKind.Blocks,
            blocks: [
              {
                type: 'data.variable',
                params: { name: '' },
                bodies: {},
                values: { initial: { kind: EventSlotKind.Blocks, blocks: [] } },
              },
            ],
          },
        },
      },
    ]);
    const inner = screen.getByTestId('event-block-value-0#value.0-initial');

    fireEvent.click(within(inner).getByText('手写代码'));
    fireEvent.change(screen.getByTestId('event-code-input'), { target: { value: 'result' } });
    fireEvent.click(screen.getByTestId('event-code-confirm'));

    await act(async (): Promise<void> => {
      await panel.save();
    });

    const record = await port.read('custom-1');
    const parsed = JSON.parse(String(record?.data)) as INeutralEvent;
    const outer = parsed.blocks[0].values.value;

    expect(outer.kind).toBe(EventSlotKind.Blocks);

    if (outer.kind === EventSlotKind.Blocks) {
      expect(outer.blocks[0].values.initial.kind).toBe(EventSlotKind.Code);
    }
  });

  // 从值槽插入后选中的是新子块，而不是父行
  it('插入到值槽后选中新块', async () => {
    const { panel } = await renderRealPanel([
      {
        type: 'control.return',
        params: {},
        bodies: {},
        values: { value: { kind: EventSlotKind.Blocks, blocks: [] } },
      },
    ]);

    fireEvent.click(screen.getByText('选择积木'));
    searchAndPickFirst('文本');

    expect(screen.getByTestId('event-block-row-0#value.0').getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('event-block-row-0').getAttribute('aria-selected')).toBe('false');

    await act(async (): Promise<void> => {
      await panel.save();
    });
  });
});
