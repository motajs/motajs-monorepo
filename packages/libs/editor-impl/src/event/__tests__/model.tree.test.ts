import { EventSlotKind, IEventBlockNode } from '../types';
import { describe, expect, it } from 'vitest';
import {
  canDropEventBlock,
  findEventBlock,
  findEventSubtree,
  flattenEventTree,
  insertEventBlock,
  moveEventBlock,
  removeEventBlock,
  setEventParam,
  setEventValue,
} from '../model/tree';
import { createLargeEventTree } from './fixtures';

/**
 * 造一个只有文本参数的叶子块
 * @param text 文本参数的值
 * @returns 新的文本块节点
 */
function textBlock(text: string): IEventBlockNode {
  return { type: 'data.text', params: { text }, bodies: {}, values: {} };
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
 * 造一个带 then body 的条件块
 * @param then then body 里的子块
 * @returns 新的条件块节点
 */
function ifBlock(then: readonly IEventBlockNode[]): IEventBlockNode {
  return { type: 'control.if', params: {}, bodies: { then, else: [] }, values: {} };
}

/**
 * 统计整棵树的节点总数（含各级 body 子块），用显式栈遍历
 * @param blocks 根块数组
 * @returns 节点总数
 */
function countNodes(blocks: readonly IEventBlockNode[]): number {
  let count = 0;
  const stack: IEventBlockNode[] = [...blocks];

  while (stack.length > 0) {
    const node = stack.pop()!;
    count += 1;

    for (const bodyId of Object.keys(node.bodies)) {
      for (const child of node.bodies[bodyId]) stack.push(child);
    }
  }

  return count;
}

describe('flattenEventTree', () => {
  it('压平两层树时深度、路径、父路径与下标都正确', () => {
    const blocks = [ifBlock([textBlock('a'), textBlock('b')]), textBlock('c')];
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
    const blocks = [ifBlock([textBlock('a')]), textBlock('b')];
    const node = findEventBlock(blocks, '0.0');
    const subtree = findEventSubtree(blocks, '0');

    expect(node?.params.text).toBe('a');
    expect(subtree?.map((item) => item.type)).toEqual(['control.if', 'data.text']);
  });

  it('路径不存在时返回 null', () => {
    const blocks = [textBlock('a')];

    expect(findEventBlock(blocks, '9')).toBeNull();
    expect(findEventSubtree(blocks, '9')).toBeNull();
  });
});

describe('insertEventBlock', () => {
  it('在根末尾插入一块时返回新数组且旧数组不变', () => {
    const blocks = [textBlock('a')];
    const next = insertEventBlock(blocks, textBlock('b'), null, null, 1);

    expect(next).toHaveLength(2);
    expect(blocks).toHaveLength(1);
    expect(next[1].params.text).toBe('b');
  });

  it('在指定行之后插入到同一 body', () => {
    const blocks = [ifBlock([textBlock('a'), textBlock('b')])];
    const next = insertEventBlock(blocks, textBlock('c'), '0', 'then', 1);
    const then = next[0].bodies.then;

    expect(then.map((item) => item.params.text)).toEqual(['a', 'c', 'b']);
  });

  it('下标越界时追加到 body 末尾', () => {
    const blocks = [ifBlock([textBlock('a')])];
    const next = insertEventBlock(blocks, textBlock('z'), '0', 'then', 99);

    expect(next[0].bodies.then.map((item) => item.params.text)).toEqual(['a', 'z']);
  });
});

describe('removeEventBlock', () => {
  it('删除含子树的节点时子树一起消失', () => {
    const blocks = [ifBlock([textBlock('a'), textBlock('b')]), textBlock('c')];
    const next = removeEventBlock(blocks, '0');

    expect(next).toHaveLength(1);
    expect(next[0].params.text).toBe('c');
  });

  it('删除不存在的路径返回原数组', () => {
    const blocks = [textBlock('a')];

    expect(removeEventBlock(blocks, '9')).toBe(blocks);
  });
});

describe('moveEventBlock', () => {
  it('移动子树时节点与子树整体移动', () => {
    const blocks = [textBlock('a'), loopBlock([textBlock('x')]), textBlock('b')];
    const next = moveEventBlock(blocks, '1', 0, 0);

    expect(next.map((item) => item.type)).toEqual(['control.loop', 'data.text', 'data.text']);
    expect(next[0].bodies.body[0].params.text).toBe('x');
  });

  it('原地不动不产生新树', () => {
    const blocks = [textBlock('a'), textBlock('b'), textBlock('c')];

    expect(moveEventBlock(blocks, '0', 1, 0)).toBe(blocks);
  });

  it('非法落点不产生新树', () => {
    const blocks = [ifBlock([textBlock('a')]), textBlock('b')];

    expect(moveEventBlock(blocks, '0', 2, 1)).toBe(blocks);
  });

  // 向下缩进到后一个块的 body 开头：被拖子树整棵进入，节点总数不变（CR-01 回归）
  it('向下缩进到后一个块时不丢子树', () => {
    const blocks = [textBlock('a'), loopBlock([textBlock('x')])];
    const next = moveEventBlock(blocks, '0', 2, 1);

    expect(next).toHaveLength(1);
    expect(next[0].type).toBe('control.loop');
    expect(next[0].bodies.body.map((item) => item.params.text)).toEqual(['a', 'x']);
    expect(countNodes(next)).toBe(countNodes(blocks));
  });

  // 向下缩进到后一个块的 body 末尾：被拖子树追加在原有子块之后
  it('向下缩进到后一个块末尾时追加在原有子块之后', () => {
    const blocks = [textBlock('a'), loopBlock([textBlock('x')])];
    const next = moveEventBlock(blocks, '0', 3, 1);

    expect(next).toHaveLength(1);
    expect(next[0].bodies.body.map((item) => item.params.text)).toEqual(['x', 'a']);
    expect(countNodes(next)).toBe(countNodes(blocks));
  });

  // 向下缩进到后两个块的 body：根只剩后两个块中的 loop，节点总数不变
  it('向下缩进到后两个块时同样不丢子树', () => {
    const blocks = [textBlock('a'), textBlock('b'), loopBlock([])];
    const next = moveEventBlock(blocks, '0', 3, 1);

    expect(next).toHaveLength(2);
    expect(next[1].type).toBe('control.loop');
    expect(next[1].bodies.body.map((item) => item.params.text)).toEqual(['a']);
    expect(countNodes(next)).toBe(countNodes(blocks));
  });

  // 向下重排子块时目标父正好是祖先：移除源会克隆祖先，必须兜底定位而不是静默不动
  it('向下重排子块时目标父是祖先也不丢节点', () => {
    const blocks = [loopBlock([textBlock('a'), textBlock('b')])];
    const next = moveEventBlock(blocks, '0.0', 3, 1);

    expect(next).toHaveLength(1);
    expect(next[0].bodies.body.map((item) => item.params.text)).toEqual(['b', 'a']);
    expect(countNodes(next)).toBe(countNodes(blocks));
  });
});

describe('canDropEventBlock', () => {
  it('拒绝把父块拖进自己的子树', () => {
    const blocks = [ifBlock([textBlock('a')]), textBlock('b')];

    expect(canDropEventBlock(blocks, '0', 2, 1)).toBe(false);
  });

  it('拒绝隔层悬挂', () => {
    const blocks = [ifBlock([textBlock('a')]), textBlock('b')];

    expect(canDropEventBlock(blocks, '1', 1, 2)).toBe(false);
  });

  it('拒绝越界下标', () => {
    const blocks = [textBlock('a'), textBlock('b')];

    expect(canDropEventBlock(blocks, '0', -1, 0)).toBe(false);
    expect(canDropEventBlock(blocks, '0', 99, 0)).toBe(false);
  });

  // 源在前、目标父在后：落点合法，且与 moveEventBlock 的成功结论一致
  it('源在前、目标父在后时落点合法', () => {
    const blocks = [textBlock('a'), loopBlock([textBlock('x')])];

    expect(canDropEventBlock(blocks, '0', 2, 1)).toBe(true);
  });
});

describe('setEventParam / setEventValue', () => {
  it('改参数只克隆路径上的节点', () => {
    const blocks = [textBlock('a'), loopBlock([textBlock('b')])];
    const next = setEventParam(blocks, '1.0', 'text', 'changed');

    expect(next[0]).toBe(blocks[0]);
    expect(next[1]).not.toBe(blocks[1]);
    expect(next[1].bodies.body[0].params.text).toBe('changed');
    expect(blocks[1].bodies.body[0].params.text).toBe('b');
  });

  it('数字参数非有限值时拒绝写模型', () => {
    const blocks = [textBlock('a')];

    expect(setEventParam(blocks, '0', 'text', Number.NaN)).toBe(blocks);
  });

  it('改值槽只替换目标槽', () => {
    const blocks = [loopBlock([textBlock('a')])];
    const next = setEventValue(blocks, '0', 'condition', { kind: EventSlotKind.Code, code: 'true' });

    expect(next[0].values.condition).toEqual({ kind: EventSlotKind.Code, code: 'true' });
    expect(next[0].bodies.body[0]).toBe(blocks[0].bodies.body[0]);
  });
});
