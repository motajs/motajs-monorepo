import {
  BlockParamKind,
  EventLayoutItemKind,
  EventSlotKind,
  IEventBlockNode,
  IEventBlockLayoutItem,
  IEventBlockParamSchema,
  IEventBlockSchema,
  IEventVisualBlock,
} from '../types';
import { describe, expect, it } from 'vitest';
import { normalizeNeutralEvent } from '../model/normalize';
import { flattenEventTree } from '../model/tree';
import { buildEventVisualTree, splitEventParamRows } from '../model/visual';
import { EVENT_TEST_SCHEMAS } from './fixtures';

// 视觉行模型的纯函数测试：覆盖空 body、非空 body 末尾、两个 body、嵌套、参数换行、值槽两态、
// 未知块与顺序守恒；全部只做结构断言，不引入 DOM。

/** 三参数、中间参数另起一行的测试 schema */
const BREAK_PARAM_SCHEMAS: readonly IEventBlockSchema[] = [
  {
    type: 'demo.params',
    label: '参数块',
    params: [
      { id: 'a', kind: BlockParamKind.Text, label: '甲' },
      { id: 'b', kind: BlockParamKind.Text, label: '乙', breakBefore: true },
      { id: 'c', kind: BlockParamKind.Text, label: '丙' },
    ],
  },
];

/** 首参数带 breakBefore 的测试 schema */
const BREAK_FIRST_PARAM_SCHEMAS: readonly IEventBlockSchema[] = [
  {
    type: 'demo.params',
    label: '参数块',
    params: [
      { id: 'a', kind: BlockParamKind.Text, label: '甲', breakBefore: true },
      { id: 'b', kind: BlockParamKind.Text, label: '乙' },
    ],
  },
];

/** 条件块：子事件排在值槽之前 */
const LAYOUT_BODY_FIRST_SCHEMAS: readonly IEventBlockSchema[] = [
  {
    type: 'control.if',
    label: '条件',
    bodies: [
      { id: 'then', label: '那么' },
      { id: 'else', label: '否则' },
    ],
    values: [{ id: 'condition', label: '条件' }],
    layout: [
      { kind: EventLayoutItemKind.Body, id: 'then' },
      { kind: EventLayoutItemKind.Body, id: 'else' },
      { kind: EventLayoutItemKind.Value, id: 'condition' },
    ],
  },
];

/** 同上条件块：值槽排在子事件之前 */
const LAYOUT_VALUE_FIRST_SCHEMAS: readonly IEventBlockSchema[] = [
  {
    type: 'control.if',
    label: '条件',
    bodies: [
      { id: 'then', label: '那么' },
      { id: 'else', label: '否则' },
    ],
    values: [{ id: 'condition', label: '条件' }],
    layout: [
      { kind: EventLayoutItemKind.Value, id: 'condition' },
      { kind: EventLayoutItemKind.Body, id: 'then' },
      { kind: EventLayoutItemKind.Body, id: 'else' },
    ],
  },
];

/**
 * 造一个只有文本参数的叶子块
 * @param text 文本参数的值
 * @returns 新的文本块节点
 */
function textBlock(text: string): IEventBlockNode {
  return { type: 'data.text', params: { text }, bodies: {}, values: {} };
}

/**
 * 造一个带 then / else 两个 body 的条件块
 * @param then then body 里的子块
 * @param elseBlocks else body 里的子块
 * @returns 新的条件块节点
 */
function ifBlock(then: readonly IEventBlockNode[], elseBlocks: readonly IEventBlockNode[]): IEventBlockNode {
  return { type: 'control.if', params: {}, bodies: { then, else: elseBlocks }, values: {} };
}

/**
 * 造一个只有一个 body 的循环块
 * @param body 循环体子块
 * @returns 新的循环块节点
 */
function loopBlock(body: readonly IEventBlockNode[]): IEventBlockNode {
  return { type: 'control.loop', params: {}, bodies: { body }, values: {} };
}

/**
 * 按「块 → 各 body 子块 → 各值槽子块」的顺序把视觉树摊平成路径数组
 * @param blocks 要摊平的块
 * @returns 前序路径数组
 */
function flattenVisualPaths(blocks: readonly IEventVisualBlock[]): string[] {
  const paths: string[] = [];

  for (const block of blocks) {
    paths.push(block.path);

    for (const body of block.bodies) paths.push(...flattenVisualPaths(body.blocks));
    for (const value of block.values) paths.push(...flattenVisualPaths(value.blocks));
  }

  return paths;
}

describe('buildEventVisualTree', () => {
  it('空 rows 产出空根数组与下标为 0 的根槽', () => {
    const tree = buildEventVisualTree([], EVENT_TEST_SCHEMAS);

    expect(tree.roots.length).toBe(0);
    expect(tree.rootSlot.index).toBe(0);
    expect(tree.rootSlot.parentPath).toBeNull();
  });

  it('三个根文本块保持顺序，根槽下标等于根块数量', () => {
    const rows = flattenEventTree([textBlock('a'), textBlock('b'), textBlock('c')]);
    const tree = buildEventVisualTree(rows, EVENT_TEST_SCHEMAS);

    expect(tree.roots.length).toBe(3);
    expect(tree.rootSlot.index).toBe(3);
    expect(tree.roots.map((block) => block.depth)).toEqual([0, 0, 0]);
    expect(tree.roots.map((block) => block.path)).toEqual(['0', '1', '2']);
  });

  it('条件块的两个 body 各带自己的插入槽，非空 body 的槽下标跟子块数量走', () => {
    const rows = flattenEventTree([ifBlock([textBlock('a')], [])]);
    const tree = buildEventVisualTree(rows, EVENT_TEST_SCHEMAS);
    const block = tree.roots[0];
    const thenBody = block.bodies[0];
    const elseBody = block.bodies[1];

    expect(block.bodies.length).toBe(2);
    expect(thenBody.bodyId).toBe('then');
    expect(thenBody.label).toBe('那么');
    expect(thenBody.blocks.length).toBe(1);
    expect(thenBody.slot.index).toBe(1);
    expect(thenBody.slot.bodyId).toBe('then');
    expect(elseBody.bodyId).toBe('else');
    expect(elseBody.label).toBe('否则');
    expect(elseBody.blocks.length).toBe(0);
    expect(elseBody.slot.index).toBe(0);
    expect(elseBody.slot.bodyId).toBe('else');
    expect(thenBody.slot).not.toEqual(elseBody.slot);
    expect(thenBody.blocks[0].parentPath).toBe(block.path);
    expect(thenBody.blocks[0].bodyId).toBe('then');
    expect(thenBody.blocks[0].indexInParent).toBe(0);
  });

  it('规范化把 body 键按字母序重排后，两个分支都非空也不会丢块', () => {
    const normalized = normalizeNeutralEvent({
      version: 1,
      trigger: 'on-enter',
      blocks: [ifBlock([textBlock('T')], [textBlock('E')])],
    });

    expect(Object.keys(normalized.blocks[0].bodies)).toEqual(['else', 'then']);

    const tree = buildEventVisualTree(flattenEventTree(normalized.blocks), EVENT_TEST_SCHEMAS);
    const thenBody = tree.roots[0].bodies.find((body) => body.bodyId === 'then');
    const elseBody = tree.roots[0].bodies.find((body) => body.bodyId === 'else');

    expect(thenBody?.blocks.length).toBe(1);
    expect(elseBody?.blocks.length).toBe(1);
    expect(thenBody?.blocks[0].node).toBe(normalized.blocks[0].bodies.then[0]);
    expect(elseBody?.blocks[0].node).toBe(normalized.blocks[0].bodies.else[0]);
    expect(thenBody?.slot.index).toBe(1);
    expect(elseBody?.slot.index).toBe(1);
  });

  it('空 body 也产出一条挂在父块路径上的插入槽', () => {
    const rows = flattenEventTree([loopBlock([])]);
    const tree = buildEventVisualTree(rows, EVENT_TEST_SCHEMAS);
    const block = tree.roots[0];

    expect(block.bodies.length).toBe(1);
    expect(block.bodies[0].slot.parentPath).toBe(block.path);
    expect(block.bodies[0].slot.index).toBe(0);
    expect(block.bodies[0].slot.depth).toBe(1);
  });

  it('两层嵌套时内层块深度为 1、内层 body 的槽深度为 2', () => {
    const rows = flattenEventTree([ifBlock([loopBlock([])], [])]);
    const tree = buildEventVisualTree(rows, EVENT_TEST_SCHEMAS);
    const inner = tree.roots[0].bodies[0].blocks[0];

    expect(inner.depth).toBe(1);
    expect(inner.path).toBe('0.0');
    expect(inner.bodies[0].slot.depth).toBe(2);
  });

  it('第二个参数带 breakBefore 时切成两行，行内顺序与 schema 一致', () => {
    const node: IEventBlockNode = { type: 'demo.params', params: { a: '1', b: '2', c: '3' }, bodies: {}, values: {} };
    const tree = buildEventVisualTree(flattenEventTree([node]), BREAK_PARAM_SCHEMAS);
    const flow = tree.roots[0].flow;

    expect(flow.length).toBe(2);
    expect(flow[0].cells.length).toBe(1);
    expect(flow[0].cells[0].param?.id).toBe('a');
    expect(flow[1].cells.map((cell) => cell.param?.id)).toEqual(['b', 'c']);
  });

  it('首个参数带 breakBefore 时不产生空行', () => {
    const node: IEventBlockNode = { type: 'demo.params', params: { a: '1', b: '2' }, bodies: {}, values: {} };
    const tree = buildEventVisualTree(flattenEventTree([node]), BREAK_FIRST_PARAM_SCHEMAS);
    const flow = tree.roots[0].flow;

    expect(flow.length).toBe(1);
    expect(flow[0].cells.map((cell) => cell.param?.id)).toEqual(['a', 'b']);
  });

  it('换 layout 只改视觉行顺序，中立树的行路径完全不变', () => {
    const node = ifBlock([textBlock('a')], [textBlock('b')]);
    const rows = flattenEventTree([node]);
    const bodyFirst = buildEventVisualTree(rows, LAYOUT_BODY_FIRST_SCHEMAS).roots[0];
    const valueFirst = buildEventVisualTree(rows, LAYOUT_VALUE_FIRST_SCHEMAS).roots[0];

    expect(bodyFirst.flow[0].body?.bodyId).toBe('then');
    expect(bodyFirst.flow[2].cells.map((cell) => cell.slotId)).toEqual(['condition']);
    expect(valueFirst.flow[0].cells.map((cell) => cell.slotId)).toEqual(['condition']);
    expect(valueFirst.flow[1].body?.bodyId).toBe('then');
    expect(valueFirst.flow[2].body?.bodyId).toBe('else');
    expect(flattenEventTree([node]).map((row) => row.path)).toEqual(rows.map((row) => row.path));
  });

  it('layout 漏列一个参数时仍追加到流水线末尾，不被静默丢弃', () => {
    const incompleteSchemas: readonly IEventBlockSchema[] = [
      {
        type: 'demo.params',
        label: '参数块',
        params: [
          { id: 'a', kind: BlockParamKind.Text, label: '甲' },
          { id: 'b', kind: BlockParamKind.Text, label: '乙' },
          { id: 'c', kind: BlockParamKind.Text, label: '丙' },
        ],
        layout: [
          { kind: EventLayoutItemKind.Param, id: 'a' },
          { kind: EventLayoutItemKind.Param, id: 'c' },
        ],
      },
    ];
    const node: IEventBlockNode = { type: 'demo.params', params: { a: '1', b: '2', c: '3' }, bodies: {}, values: {} };
    const flow = buildEventVisualTree(flattenEventTree([node]), incompleteSchemas).roots[0].flow;

    expect(flow.length).toBe(1);
    expect(flow[0].cells.map((cell) => cell.param?.id)).toEqual(['a', 'c', 'b']);
  });

  it('layout 含 null / undefined 项时不抛错，其余项照常编译', () => {
    const rawLayout: unknown[] = [null, { kind: EventLayoutItemKind.Param, id: 'a' }, undefined];
    const untrustedSchemas: readonly IEventBlockSchema[] = [
      {
        type: 'demo.params',
        label: '参数块',
        params: [{ id: 'a', kind: BlockParamKind.Text, label: '甲' }],
        layout: rawLayout as readonly IEventBlockLayoutItem[],
      },
    ];
    const node: IEventBlockNode = { type: 'demo.params', params: { a: '1' }, bodies: {}, values: {} };
    const flow = buildEventVisualTree(flattenEventTree([node]), untrustedSchemas).roots[0].flow;

    expect(flow.length).toBe(1);
    expect(flow[0].cells.map((cell) => cell.param?.id)).toEqual(['a']);
  });

  it('重复的版面项只编译一格，不重复渲染同一个参数', () => {
    const duplicateSchemas: readonly IEventBlockSchema[] = [
      {
        type: 'demo.params',
        label: '参数块',
        params: [
          { id: 'a', kind: BlockParamKind.Text, label: '甲' },
          { id: 'b', kind: BlockParamKind.Text, label: '乙' },
        ],
        layout: [
          { kind: EventLayoutItemKind.Param, id: 'a' },
          { kind: EventLayoutItemKind.Param, id: 'a' },
          { kind: EventLayoutItemKind.Param, id: 'b' },
        ],
      },
    ];
    const node: IEventBlockNode = { type: 'demo.params', params: { a: '1', b: '2' }, bodies: {}, values: {} };
    const flow = buildEventVisualTree(flattenEventTree([node]), duplicateSchemas).roots[0].flow;

    expect(flow.length).toBe(1);
    expect(flow[0].cells.map((cell) => cell.param?.id)).toEqual(['a', 'b']);
  });

  it('内置条件块的第一行是条件值槽，那么 / 否则 依次是后续行', () => {
    const rows = flattenEventTree([ifBlock([textBlock('a')], [])]);
    const block = buildEventVisualTree(rows, EVENT_TEST_SCHEMAS).roots[0];

    expect(block.flow.length).toBe(3);
    expect(block.flow[0].cells.map((cell) => cell.slotId)).toEqual(['condition']);
    expect(block.flow[0].cells.every((cell) => cell.param === undefined)).toBe(true);
    expect(block.flow[1].body?.bodyId).toBe('then');
    expect(block.flow[2].body?.bodyId).toBe('else');
  });

  it('未注册类型的块按叶子处理，且它的整段子树不会吞掉后面的兄弟块', () => {
    const unknown: IEventBlockNode = {
      type: 'nope.unknown',
      params: {},
      bodies: { body: [textBlock('x')] },
      values: {},
    };
    const rows = flattenEventTree([unknown, textBlock('y')]);
    const tree = buildEventVisualTree(rows, EVENT_TEST_SCHEMAS);
    const block = tree.roots[0];

    expect(tree.roots.length).toBe(2);
    expect(block.schema).toBeNull();
    expect(block.flow.length).toBe(0);
    expect(block.bodies.length).toBe(0);
    expect(block.values.length).toBe(0);
    expect(tree.roots[1].path).toBe('1');
  });

  it('手写 JS 值槽保留 Code 判别键且不递归出子块', () => {
    const node: IEventBlockNode = {
      type: 'control.return',
      params: {},
      bodies: {},
      values: { value: { kind: EventSlotKind.Code, code: 'hero.hp' } },
    };
    const tree = buildEventVisualTree(flattenEventTree([node]), EVENT_TEST_SCHEMAS);
    const value = tree.roots[0].values[0];

    expect(value.slot!.kind).toBe(EventSlotKind.Code);
    expect(value.blocks.length).toBe(0);
  });

  it('结构化值槽递归出子块，子块深度是父块深度加一', () => {
    const node: IEventBlockNode = {
      type: 'control.return',
      params: {},
      bodies: {},
      values: { value: { kind: EventSlotKind.Blocks, blocks: [textBlock('a'), textBlock('b')] } },
    };
    const tree = buildEventVisualTree(flattenEventTree([node]), EVENT_TEST_SCHEMAS);
    const value = tree.roots[0].values[0];

    expect(value.blocks.length).toBe(2);
    expect(value.blocks.map((block) => block.depth)).toEqual([1, 1]);
    expect(value.blocks[0].bodyId).toBeNull();
  });

  it('同时有 body 子块与值槽子块时输出顺序与 rows 顺序逐项一致', () => {
    const node: IEventBlockNode = {
      type: 'control.if',
      params: {},
      bodies: { then: [textBlock('a'), textBlock('b')], else: [textBlock('c')] },
      values: { condition: { kind: EventSlotKind.Blocks, blocks: [textBlock('d'), textBlock('e')] } },
    };
    const rows = flattenEventTree([node]);
    const tree = buildEventVisualTree(rows, EVENT_TEST_SCHEMAS);
    const expectedPaths = rows.map((row) => row.path);

    expect(expectedPaths).toEqual(['0', '0.0', '0.1', '0.2', '0#condition.0', '0#condition.1']);
    expect(flattenVisualPaths(tree.roots)).toEqual(expectedPaths);
  });
});

describe('splitEventParamRows', () => {
  it('空清单返回空数组，有效清单不被改写', () => {
    const params: IEventBlockParamSchema[] = [
      { id: 'a', kind: BlockParamKind.Text, label: '甲' },
      { id: 'b', kind: BlockParamKind.Text, label: '乙', breakBefore: true },
    ];

    expect(splitEventParamRows([]).length).toBe(0);
    expect(splitEventParamRows(params).length).toBe(2);
    expect(params.length).toBe(2);
    expect(params.map((param) => param.id)).toEqual(['a', 'b']);
  });
});
