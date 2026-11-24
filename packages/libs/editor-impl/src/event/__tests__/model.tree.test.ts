import { IEventBlockNode, IEventSlotTarget } from '../types';
import { describe, expect, it } from 'vitest';
import {
  canDropEventBlock,
  findEventBlock,
  findEventSubtree,
  flattenEventTree,
  insertEventBlock,
  isEventSlotTargetValid,
  moveEventBlock,
  moveEventBlockTo,
  removeEventBlock,
  setEventParam,
} from '../model/tree';
import {
  createAllParamsBlock,
  createIfBlock,
  createLargeEventTree,
  createLoopBlock,
  createTextBlock,
} from './fixtures';

/**
 * 统计整棵树的节点总数（含各级子块），用显式栈遍历
 * @param blocks 根块数组
 * @returns 节点总数
 */
function countNodes(blocks: readonly IEventBlockNode[]): number {
  let count = 0;
  const stack: IEventBlockNode[] = [...blocks];

  while (stack.length > 0) {
    const node = stack.pop()!;
    count += 1;

    for (const value of node.params) {
      if (Array.isArray(value) && value.every((item) => typeof item === 'object' && item !== null)) {
        for (const child of value as readonly IEventBlockNode[]) stack.push(child);
      }
    }
  }

  return count;
}

/**
 * 造一个显式落点
 * @param parentPath 父行路径；根层为 null
 * @param bodyId 目标子块参数的参数数组下标（字符串）；根层为 null
 * @param index 该子块数组内的插入下标
 * @param depth 目标深度
 * @returns 落点
 */
function slotTarget(parentPath: string | null, bodyId: string | null, index: number, depth: number): IEventSlotTarget {
  return { parentPath, bodyId, index, depth };
}

describe('flattenEventTree', () => {
  it('压平两层树时深度、路径、父路径与下标都正确', () => {
    const blocks = [createIfBlock([createTextBlock('a'), createTextBlock('b')]), createTextBlock('c')];
    const rows = flattenEventTree(blocks);

    expect(rows).toHaveLength(4);
    expect(rows[0].path).toBe('0');
    expect(rows[0].depth).toBe(0);
    expect(rows[0].parentPath).toBeNull();
    expect(rows[0].indexInParent).toBe(0);
    expect(rows[1].path).toBe('0.0');
    expect(rows[1].depth).toBe(1);
    expect(rows[1].parentPath).toBe('0');
    expect(rows[1].indexInParent).toBe(0);
    expect(rows[2].path).toBe('0.1');
    expect(rows[2].indexInParent).toBe(1);
    expect(rows[3].path).toBe('1');
    expect(rows[3].parentPath).toBeNull();
    expect(rows[3].indexInParent).toBe(1);
  });

  it('两个子块参数合并成一条子序列，路径是纯整数链', () => {
    const blocks = [createIfBlock([createTextBlock('a')], [createTextBlock('b')], 'true')];
    const rows = flattenEventTree(blocks);

    expect(rows.map((row) => row.path)).toEqual(['0', '0.0', '0.1']);
    expect(rows[1].node).toBe((blocks[0].params[1] as readonly IEventBlockNode[])[0]);
    expect(rows[2].node).toBe((blocks[0].params[2] as readonly IEventBlockNode[])[0]);
  });

  it('压平 500 块不爆栈', () => {
    const rows = flattenEventTree(createLargeEventTree(500));

    expect(rows).toHaveLength(500);
    expect(rows[0].node.type).toBe('control.loop');
    expect(rows[0].depth).toBe(0);
    expect(rows[1].depth).toBe(1);
  });
});

describe('findEventBlock / findEventSubtree', () => {
  it('按路径取节点与整棵子树', () => {
    const blocks = [createIfBlock([createTextBlock('a')], [createTextBlock('b')])];
    const first = findEventBlock(blocks, '0.0');
    const second = findEventBlock(blocks, '0.1');
    const subtree = findEventSubtree(blocks, '0');

    expect(first?.params[0]).toBe('a');
    expect(second?.params[0]).toBe('b');
    expect(subtree?.map((item) => item.type)).toEqual(['control.if', 'data.text', 'data.text']);
  });

  it('路径不存在时返回 null', () => {
    const blocks = [createTextBlock('a')];

    expect(findEventBlock(blocks, '9')).toBeNull();
    expect(findEventBlock(blocks, '0.9')).toBeNull();
    expect(findEventSubtree(blocks, '9')).toBeNull();
  });
});

describe('insertEventBlock', () => {
  it('在根末尾插入一块时返回新数组且旧数组不变', () => {
    const blocks = [createTextBlock('a')];
    const next = insertEventBlock(blocks, createTextBlock('b'), null, null, 1);

    expect(next).toHaveLength(2);
    expect(blocks).toHaveLength(1);
    expect(next[1].params[0]).toBe('b');
  });

  it('按子块参数下标插入到 then 中间', () => {
    const blocks = [createIfBlock([createTextBlock('a'), createTextBlock('b')])];
    const next = insertEventBlock(blocks, createTextBlock('c'), '0', '1', 1);
    const then = next[0].params[1] as readonly IEventBlockNode[];

    expect(then.map((item) => item.params[0])).toEqual(['a', 'c', 'b']);
  });

  it('按子块参数下标插入到 else 末尾', () => {
    const blocks = [createIfBlock([], [createTextBlock('x')])];
    const next = insertEventBlock(blocks, createTextBlock('y'), '0', '2', 99);
    const elseBlocks = next[0].params[2] as readonly IEventBlockNode[];

    expect(elseBlocks.map((item) => item.params[0])).toEqual(['x', 'y']);
  });

  it('子块下标不存在时返回原数组', () => {
    const blocks = [createIfBlock([])];

    expect(insertEventBlock(blocks, createTextBlock('z'), '0', '9', 0)).toBe(blocks);
  });
});

describe('removeEventBlock', () => {
  it('删除含子树的节点时子树一起消失', () => {
    const blocks = [createIfBlock([createTextBlock('a')]), createTextBlock('c')];
    const next = removeEventBlock(blocks, '0');

    expect(next).toHaveLength(1);
    expect(next[0].params[0]).toBe('c');
  });

  it('删除子块子节点只动该子块数组', () => {
    const blocks = [createIfBlock([createTextBlock('a'), createTextBlock('b')])];
    const next = removeEventBlock(blocks, '0.0');
    const then = next[0].params[1] as readonly IEventBlockNode[];

    expect(then.map((item) => item.params[0])).toEqual(['b']);
  });

  it('删除不存在的路径返回原数组', () => {
    const blocks = [createTextBlock('a')];

    expect(removeEventBlock(blocks, '9')).toBe(blocks);
  });
});

describe('moveEventBlock', () => {
  it('移动子树时节点与子树整体移动', () => {
    const blocks = [createTextBlock('a'), createLoopBlock([createTextBlock('x')]), createTextBlock('b')];
    const next = moveEventBlock(blocks, '1', 0, 0);

    expect(next.map((item) => item.type)).toEqual(['control.loop', 'data.text', 'data.text']);
    expect((next[0].params[1] as readonly IEventBlockNode[])[0].params[0]).toBe('x');
  });

  it('原地不动不产生新树', () => {
    const blocks = [createTextBlock('a'), createTextBlock('b'), createTextBlock('c')];

    expect(moveEventBlock(blocks, '0', 1, 0)).toBe(blocks);
  });

  it('非法落点不产生新树', () => {
    const blocks = [createIfBlock([createTextBlock('a')]), createTextBlock('b')];

    expect(moveEventBlock(blocks, '0', 2, 1)).toBe(blocks);
  });

  it('向下缩进到后一个块的子块开头时不丢子树', () => {
    const blocks = [createTextBlock('a'), createLoopBlock([createTextBlock('x')])];
    const next = moveEventBlock(blocks, '0', 2, 1);

    expect(next).toHaveLength(1);
    expect(next[0].type).toBe('control.loop');
    expect((next[0].params[1] as readonly IEventBlockNode[]).map((item) => item.params[0])).toEqual(['a', 'x']);
    expect(countNodes(next)).toBe(countNodes(blocks));
  });

  it('向下缩进到后一个块末尾时追加在原有子块之后', () => {
    const blocks = [createTextBlock('a'), createLoopBlock([createTextBlock('x')])];
    const next = moveEventBlock(blocks, '0', 3, 1);

    expect(next).toHaveLength(1);
    expect((next[0].params[1] as readonly IEventBlockNode[]).map((item) => item.params[0])).toEqual(['x', 'a']);
    expect(countNodes(next)).toBe(countNodes(blocks));
  });
});

describe('canDropEventBlock', () => {
  it('拒绝把父块拖进自己的子树', () => {
    const blocks = [createIfBlock([createTextBlock('a')]), createTextBlock('b')];

    expect(canDropEventBlock(blocks, '0', 2, 1)).toBe(false);
  });

  it('拒绝越界下标', () => {
    const blocks = [createTextBlock('a'), createTextBlock('b')];

    expect(canDropEventBlock(blocks, '0', -1, 0)).toBe(false);
    expect(canDropEventBlock(blocks, '0', 99, 0)).toBe(false);
  });

  it('源在前、目标父在后时落点合法', () => {
    const blocks = [createTextBlock('a'), createLoopBlock([createTextBlock('x')])];

    expect(canDropEventBlock(blocks, '0', 2, 1)).toBe(true);
  });
});

describe('setEventParam', () => {
  it('改参数只克隆路径上的节点', () => {
    const blocks = [createTextBlock('a'), createLoopBlock([createTextBlock('b')])];
    const next = setEventParam(blocks, '1.0', 0, 'changed');

    expect(next[0]).toBe(blocks[0]);
    expect(next[1]).not.toBe(blocks[1]);
    expect((next[1].params[1] as readonly IEventBlockNode[])[0].params[0]).toBe('changed');
    expect((blocks[1].params[1] as readonly IEventBlockNode[])[0].params[0]).toBe('b');
  });

  it('数字参数非有限值时拒绝写模型', () => {
    const blocks = [createTextBlock('a')];

    expect(setEventParam(blocks, '0', 0, Number.NaN)).toBe(blocks);
  });

  it('按数据下标写入子块子节点参数', () => {
    const blocks = [createIfBlock([createTextBlock('a')])];
    const next = setEventParam(blocks, '0.0', 0, 'Z');

    expect((next[0].params[1] as readonly IEventBlockNode[])[0].params[0]).toBe('Z');
  });

  it('全参数块的各类型值都能按下标写入', () => {
    const blocks = [createAllParamsBlock()];
    const next = setEventParam(blocks, '0', 4, false);
    const nextNext = setEventParam(next, '0', 9, [[7, 8]]);

    expect(next[0].params[4]).toBe(false);
    expect(nextNext[0].params[9]).toEqual([[7, 8]]);
  });
});

describe('moveEventBlockTo / isEventSlotTargetValid', () => {
  it('移进指定子块并落在目标下标', () => {
    const blocks = [createTextBlock('a'), createLoopBlock([createTextBlock('x')])];
    const target = slotTarget('1', '1', 1, 1);
    const next = moveEventBlockTo(blocks, '0', target);

    expect(isEventSlotTargetValid(blocks, '0', target)).toBe(true);
    expect(next).toHaveLength(1);
    expect((next[0].params[1] as readonly IEventBlockNode[]).map((item) => item.params[0])).toEqual(['x', 'a']);
  });

  it('同一子块内向后一位时下标修正生效', () => {
    const blocks = [createTextBlock('a'), createTextBlock('b'), createTextBlock('c')];
    const next = moveEventBlockTo(blocks, '0', slotTarget(null, null, 2, 0));

    expect(next.map((node) => node.params[0])).toEqual(['b', 'a', 'c']);
  });

  it('拖进自身子树时返回原数组引用', () => {
    const blocks = [createIfBlock([createTextBlock('a')]), createTextBlock('b')];
    const target = slotTarget('0', '1', 1, 1);

    expect(isEventSlotTargetValid(blocks, '0', target)).toBe(false);
    expect(moveEventBlockTo(blocks, '0', target)).toBe(blocks);
  });

  it('目标子块不存在时返回原数组引用', () => {
    const blocks = [createLoopBlock([createTextBlock('a')])];
    const target = slotTarget('0', '9', 0, 1);

    expect(isEventSlotTargetValid(blocks, '0', target)).toBe(false);
    expect(moveEventBlockTo(blocks, '0', target)).toBe(blocks);
  });

  it('目标下标越界时返回原数组引用', () => {
    const blocks = [createLoopBlock([createTextBlock('a')])];
    const target = slotTarget('0', '1', 2, 1);

    expect(isEventSlotTargetValid(blocks, '0', target)).toBe(false);
    expect(moveEventBlockTo(blocks, '0', target)).toBe(blocks);
  });

  it('下标或深度不是非负整数时判非法', () => {
    const blocks = [createTextBlock('a')];

    expect(isEventSlotTargetValid(blocks, '0', slotTarget(null, null, -1, 0))).toBe(false);
    expect(isEventSlotTargetValid(blocks, '0', slotTarget(null, null, 0.5, 0))).toBe(false);
    expect(isEventSlotTargetValid(blocks, '0', slotTarget(null, null, 0, -1))).toBe(false);
  });
});
