import {
  EventVisualCellKind,
  EventVisualNodeKind,
  IEventBlockNode,
  IEventBlockSchema,
  IEventVisualBlock,
} from '../types';
import { describe, expect, it } from 'vitest';
import { DividerParam, InputParam, LineBreakParam, MultiLineInputParam, TextParam } from '../params';
import { flattenEventTree } from '../model/tree';
import { buildEventVisualTree } from '../model/visual';
import { EVENT_TEST_SCHEMAS, createIfBlock, createLoopBlock, createTextBlock } from './fixtures';

// 视觉行模型的纯函数测试：覆盖空树、根顺序、子块区、换行断点、多行独占行、文字 / 分割线格、
// 参数格持有参数实例与未注册块；全部只做结构断言，不引入 DOM。

/**
 * 按「块 → 各子块区」的顺序把视觉树摊平成路径数组
 * @param blocks 要摊平的块
 * @returns 前序路径数组
 */
function flattenVisualPaths(blocks: readonly IEventVisualBlock[]): string[] {
  const paths: string[] = [];

  for (const block of blocks) {
    paths.push(block.path);

    for (const body of block.bodies) paths.push(...flattenVisualPaths(body.blocks));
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
    const rows = flattenEventTree([createTextBlock('a'), createTextBlock('b'), createTextBlock('c')]);
    const tree = buildEventVisualTree(rows, EVENT_TEST_SCHEMAS);

    expect(tree.roots.length).toBe(3);
    expect(tree.rootSlot.index).toBe(3);
    expect(tree.roots.map((block) => block.path)).toEqual(['0', '1', '2']);
    expect(tree.roots.map((block) => block.depth)).toEqual([0, 0, 0]);
  });

  it('参数格持有参数实例，文字参数进文字格', () => {
    const rows = flattenEventTree([createIfBlock([], [], 'true')]);
    const block = buildEventVisualTree(rows, EVENT_TEST_SCHEMAS).roots[0];
    const schema = EVENT_TEST_SCHEMAS.find((item) => item.type === 'control.if')!;

    expect(block.flow.length).toBeGreaterThan(0);
    expect(block.flow[0].cells[0].kind).toBe(EventVisualCellKind.Param);
    expect(block.flow[0].cells[0].param).toBe(schema.params![0]);
    expect(block.flow[0].cells[1].kind).toBe(EventVisualCellKind.Text);
    expect(block.flow[0].cells[1].text).toBe('那么');
  });

  it('两个子块参数各生成一个子块区，bodyId 是参数数组下标', () => {
    const rows = flattenEventTree([createIfBlock([createTextBlock('a')], [createTextBlock('b')])]);
    const block = buildEventVisualTree(rows, EVENT_TEST_SCHEMAS).roots[0];

    expect(block.bodies.length).toBe(2);
    expect(block.bodies[0].bodyId).toBe('1');
    expect(block.bodies[0].label).toBe('那么');
    expect(block.bodies[1].bodyId).toBe('2');
    expect(block.bodies[1].label).toBe('否则');
    expect(block.bodies[0].blocks[0].path).toBe('0.0');
    expect(block.bodies[0].blocks[0].depth).toBe(1);
    expect(block.bodies[0].blocks[0].bodyId).toBe('1');
    expect(block.bodies[0].slot.index).toBe(1);
    expect(block.bodies[1].slot.index).toBe(1);
  });

  it('两层嵌套时内层块深度为 1、内层子块的槽深度为 2', () => {
    const rows = flattenEventTree([createIfBlock([createLoopBlock([])])]);
    const inner = buildEventVisualTree(rows, EVENT_TEST_SCHEMAS).roots[0].bodies[0].blocks[0];

    expect(inner.depth).toBe(1);
    expect(inner.path).toBe('0.0');
    expect(inner.bodies[0].slot.depth).toBe(2);
  });

  it('换行参数把后续参数切到下一行并标记分隔线', () => {
    const schema: IEventBlockSchema = {
      type: 'demo.break',
      label: '换行',
      params: [new InputParam({ defaultValue: '' }), new LineBreakParam(), new InputParam({ defaultValue: '' })],
    };
    const node: IEventBlockNode = { type: 'demo.break', params: ['a', 'b'] };
    const flow = buildEventVisualTree(flattenEventTree([node]), [schema]).roots[0].flow;

    expect(flow.length).toBe(2);
    expect(flow[0].cells.length).toBe(1);
    expect(flow[0].separator).toBe(false);
    expect(flow[1].cells.length).toBe(1);
    expect(flow[1].separator).toBe(true);
  });

  it('末尾换行不产生额外行、不画分隔线', () => {
    const schema: IEventBlockSchema = {
      type: 'demo.trailing',
      label: '末尾换行',
      params: [new InputParam({ defaultValue: '' }), new LineBreakParam()],
    };
    const node: IEventBlockNode = { type: 'demo.trailing', params: ['a'] };
    const flow = buildEventVisualTree(flattenEventTree([node]), [schema]).roots[0].flow;

    expect(flow.length).toBe(1);
    expect(flow[0].separator).toBe(false);
  });

  it('多行参数前后强制换行、独占一行', () => {
    const schema: IEventBlockSchema = {
      type: 'demo.multiline',
      label: '多行',
      params: [
        new InputParam({ defaultValue: '' }),
        new MultiLineInputParam({ defaultValue: '' }),
        new InputParam({ defaultValue: '' }),
      ],
    };
    const node: IEventBlockNode = { type: 'demo.multiline', params: ['a', 'b', 'c'] };
    const flow = buildEventVisualTree(flattenEventTree([node]), [schema]).roots[0].flow;

    expect(flow.length).toBe(3);
    expect(flow[1].cells.length).toBe(1);
    expect(flow[1].cells[0].param).toBe(schema.params![1]);
  });

  it('文字与分割线作为不变参数进入流，不占数据下标', () => {
    const schema: IEventBlockSchema = {
      type: 'demo.decor',
      label: '装饰',
      params: [new TextParam('名称'), new DividerParam({ marginLeft: 4, marginRight: 6 })],
    };
    const node: IEventBlockNode = { type: 'demo.decor', params: [] };
    const flow = buildEventVisualTree(flattenEventTree([node]), [schema]).roots[0].flow;

    expect(flow.length).toBe(1);
    expect(flow[0].cells.map((cell) => cell.kind)).toEqual([EventVisualCellKind.Text, EventVisualCellKind.Divider]);
    expect(flow[0].cells[0].text).toBe('名称');
    expect(flow[0].cells[1].marginLeft).toBe(4);
    expect(flow[0].cells[1].marginRight).toBe(6);
  });

  it('未注册类型的块按叶子处理，且不吞掉后面的兄弟块', () => {
    const unknown: IEventBlockNode = { type: 'nope.unknown', params: [] };
    const rows = flattenEventTree([unknown, createTextBlock('y')]);
    const tree = buildEventVisualTree(rows, EVENT_TEST_SCHEMAS);

    expect(tree.roots.length).toBe(2);
    expect(tree.roots[0].schema).toBeNull();
    expect(tree.roots[0].flow.length).toBe(0);
    expect(tree.roots[0].bodies.length).toBe(0);
    expect(tree.roots[1].path).toBe('1');
  });

  it('视觉子块路径与压平行路径逐项一致', () => {
    const node = createIfBlock([createTextBlock('a'), createTextBlock('b')], [createTextBlock('c')]);
    const rows = flattenEventTree([node]);
    const tree = buildEventVisualTree(rows, EVENT_TEST_SCHEMAS);

    expect(flattenVisualPaths(tree.roots)).toEqual(rows.map((row) => row.path));
  });

  it('子块区 kind 为 Body，子块块 kind 为 Block', () => {
    const rows = flattenEventTree([createLoopBlock([createTextBlock('x')])]);
    const block = buildEventVisualTree(rows, EVENT_TEST_SCHEMAS).roots[0];

    expect(block.kind).toBe(EventVisualNodeKind.Block);
    expect(block.bodies[0].kind).toBe(EventVisualNodeKind.Body);
    expect(block.bodies[0].blocks[0].kind).toBe(EventVisualNodeKind.Block);
  });
});
