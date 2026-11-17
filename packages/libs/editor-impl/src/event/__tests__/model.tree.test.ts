import { EventSlotKind, IEventBlockNode, IEventSlotTarget } from '../types';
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
 * 造一个带具名值槽的返回值块
 * @param slotId 值槽 id
 * @param children 值槽里的结构化子块
 * @returns 新的返回值块节点
 */
function returnBlock(slotId: string, children: readonly IEventBlockNode[]): IEventBlockNode {
  return {
    type: 'control.return',
    params: {},
    bodies: {},
    values: { [slotId]: { kind: EventSlotKind.Blocks, blocks: children } },
  };
}

/**
 * 统计整棵树的节点总数（含各级 body 子块与结构化值槽子块），用显式栈遍历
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

    for (const slotId of Object.keys(node.values)) {
      const slot = node.values[slotId];

      if (slot.kind !== EventSlotKind.Blocks) continue;

      for (const child of slot.blocks) stack.push(child);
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

describe('值槽路径', () => {
  // 值槽子块按父路径 + #槽 id + 槽内下标组成的绝对路径命中
  it('按值槽路径查找', () => {
    const blocks = [returnBlock('value', [textBlock('a')])];

    expect(findEventBlock(blocks, '0#value.0')?.params.text).toBe('a');
  });

  // 改槽内子块参数只克隆子块与祖先，根块自身参数保持空
  it('改值槽子块参数只改子块', () => {
    const blocks = [returnBlock('value', [textBlock('a')])];
    const next = setEventParam(blocks, '0#value.0', 'text', 'b');
    const slot = next[0].values.value;

    expect(next[0].params).toEqual({});
    expect(next[0].type).toBe('control.return');
    expect(next[0]).not.toBe(blocks[0]);
    expect(slot.kind).toBe(EventSlotKind.Blocks);

    if (slot.kind === EventSlotKind.Blocks) {
      expect(slot.blocks[0].params.text).toBe('b');
      expect(blocks[0].values.value).toMatchObject({ kind: EventSlotKind.Blocks });
    }
  });

  // 嵌套值槽的写入命中内层槽，不覆盖外层槽
  it('嵌套值槽写入内层槽', () => {
    const blocks = [returnBlock('value', [returnBlock('initial', [textBlock('x')])])];
    const next = setEventValue(blocks, '0#value.0', 'initial', { kind: EventSlotKind.Code, code: 'y' });
    const outer = next[0].values.value;

    expect(outer.kind).toBe(EventSlotKind.Blocks);

    if (outer.kind === EventSlotKind.Blocks) {
      expect(outer.blocks).toHaveLength(1);
      expect(outer.blocks[0].type).toBe('control.return');
      expect(outer.blocks[0].values.initial).toEqual({ kind: EventSlotKind.Code, code: 'y' });
    }
  });

  // 删除值槽子块只把槽内数组清空，根块仍保留同一个值槽
  it('删除值槽子块', () => {
    const blocks = [returnBlock('value', [textBlock('a')])];
    const next = removeEventBlock(blocks, '0#value.0');
    const slot = next[0].values.value;

    expect(slot.kind).toBe(EventSlotKind.Blocks);

    if (slot.kind === EventSlotKind.Blocks) expect(slot.blocks).toHaveLength(0);
  });

  // 值槽 id 里的 . 与 # 先转义再拼路径，转义后的路径仍能精确命中
  it('值槽 id 转义', () => {
    const blocks = [returnBlock('a.b#c', [textBlock('z')])];

    expect(findEventBlock(blocks, '0#a%2Eb%23c.0')?.params.text).toBe('z');
  });

  // 值槽 id 里的百分号按 %25 转义，解码顺序写错时这条会落空
  it('值槽 id 含百分号转义', () => {
    const blocks = [returnBlock('100%', [textBlock('z')])];

    expect(findEventBlock(blocks, '0#100%25.0')?.params.text).toBe('z');
  });
});

describe('值槽压平', () => {
  // 值槽子块作为父行的下一行出现，深度 +1，父路径与槽内下标都正确
  it('压平包含值槽子块', () => {
    const blocks = [returnBlock('value', [textBlock('a')])];
    const rows = flattenEventTree(blocks);

    expect(rows).toHaveLength(2);
    expect(rows[1].path).toBe('0#value.0');
    expect(rows[1].depth).toBe(1);
    expect(rows[1].parentPath).toBe('0');
    expect(rows[1].indexInParent).toBe(0);
  });
});

describe('值槽移动', () => {
  // 把值槽里的子块拖到根末尾：槽清空、根数组多出一块
  it('从值槽移动到根', () => {
    const blocks = [returnBlock('value', [textBlock('a')])];
    const next = moveEventBlock(blocks, '0#value.0', 2, 0);
    const slot = next[0].values.value;

    expect(next).toHaveLength(2);
    expect(next[1].type).toBe('data.text');
    expect(slot.kind).toBe(EventSlotKind.Blocks);

    if (slot.kind === EventSlotKind.Blocks) expect(slot.blocks).toHaveLength(0);
  });

  // 落点是值槽容器时不合法，移动按原数组返回（模型层把「拖进值槽」当无操作）
  it('落点是值槽容器时不合法且移动为空操作', () => {
    const blocks = [returnBlock('value', [textBlock('a')])];

    expect(canDropEventBlock(blocks, '0', 1, 1)).toBe(false);
    expect(moveEventBlock(blocks, '0', 1, 1)).toBe(blocks);

    const slot = blocks[0].values.value;

    if (slot.kind === EventSlotKind.Blocks) expect(slot.blocks.map((node) => node.params.text)).toEqual(['a']);
  });

  // 把根块拖进「位于值槽内的子块」的 body：目标父路径含 # 段，节点总数守恒
  it('把块拖进值槽内子块的 body 不丢节点', () => {
    const blocks = [returnBlock('value', [loopBlock([])]), textBlock('a')];
    const next = moveEventBlock(blocks, '1', 2, 2);
    const slot = next[0]?.values.value;

    expect(next).toHaveLength(1);
    expect(slot?.kind).toBe(EventSlotKind.Blocks);

    if (slot !== undefined && slot.kind === EventSlotKind.Blocks) {
      expect(slot.blocks[0].type).toBe('control.loop');
      expect(slot.blocks[0].bodies.body.map((node) => node.params.text)).toEqual(['a']);
    }

    expect(countNodes(next)).toBe(3);
  });
});

/**
 * 造一个显式槽位落点
 * @param parentPath 父行路径；根层为 null
 * @param bodyId 目标 body id；根层为 null
 * @param index 该容器内的插入下标
 * @param depth 目标深度
 * @returns 槽位落点
 */
function slotTarget(
  parentPath: string | null,
  bodyId: string | null,
  index: number,
  depth: number,
): IEventSlotTarget {
  return { parentPath, bodyId, index, depth };
}

describe('moveEventBlockTo / isEventSlotTargetValid', () => {
  // 移进第二个空 body（else）：旧的按深度反推容器只会回退到 then，这里必须真的落进 else
  it('移进第二个空 body 时落在 else 下', () => {
    const blocks = [textBlock('a'), ifBlock([textBlock('b')])];
    const target = slotTarget('1', 'else', 0, 1);
    const next = moveEventBlockTo(blocks, '0', target);

    expect(isEventSlotTargetValid(blocks, '0', target)).toBe(true);
    expect(next).toHaveLength(1);
    expect(next[0].bodies.then.map((node) => node.params.text)).toEqual(['b']);
    expect(next[0].bodies.else.map((node) => node.params.text)).toEqual(['a']);
  });

  // 同一 body 内向后一位：移除源节点后目标下标要减 1，结果只往前挪一格
  it('同一 body 内向后一位时下标修正生效', () => {
    const blocks = [textBlock('a'), textBlock('b'), textBlock('c')];
    const next = moveEventBlockTo(blocks, '0', slotTarget(null, null, 2, 0));

    expect(next.map((node) => node.params.text)).toEqual(['b', 'a', 'c']);
  });

  // 落点在自身子树里：合法性判定直接拒绝，移动返回原数组引用
  it('拖进自身子树时返回原数组引用', () => {
    const blocks = [ifBlock([textBlock('a')]), textBlock('b')];
    const target = slotTarget('0', 'then', 1, 1);

    expect(isEventSlotTargetValid(blocks, '0', target)).toBe(false);
    expect(moveEventBlockTo(blocks, '0', target)).toBe(blocks);
  });

  // 目标 body 不存在：不猜第一个 body，直接判非法
  it('目标 body 不存在时返回原数组引用', () => {
    const blocks = [loopBlock([textBlock('a')])];
    const target = slotTarget('0', 'nope', 0, 1);

    expect(isEventSlotTargetValid(blocks, '0', target)).toBe(false);
    expect(moveEventBlockTo(blocks, '0', target)).toBe(blocks);
  });

  // 目标下标超过该 body 的子块数量：判非法，不靠插入时夹取掩盖
  it('目标下标越界时返回原数组引用', () => {
    const blocks = [loopBlock([textBlock('a')])];
    const target = slotTarget('0', 'body', 2, 1);

    expect(isEventSlotTargetValid(blocks, '0', target)).toBe(false);
    expect(moveEventBlockTo(blocks, '0', target)).toBe(blocks);
  });

  // 非法下标（负数 / 小数）与非负整数深度之外的深度都不接受
  it('下标或深度不是非负整数时判非法', () => {
    const blocks = [textBlock('a')];

    expect(isEventSlotTargetValid(blocks, '0', slotTarget(null, null, -1, 0))).toBe(false);
    expect(isEventSlotTargetValid(blocks, '0', slotTarget(null, null, 0.5, 0))).toBe(false);
    expect(isEventSlotTargetValid(blocks, '0', slotTarget(null, null, 0, -1))).toBe(false);
  });

  // 移动前后节点数守恒：整棵子树进入目标 body，压平行行数不变
  it('移动前后节点数守恒', () => {
    const blocks = [textBlock('a'), loopBlock([textBlock('x')])];
    const next = moveEventBlockTo(blocks, '0', slotTarget('1', 'body', 1, 1));

    expect(countNodes(next)).toBe(countNodes(blocks));
    expect(flattenEventTree(next)).toHaveLength(flattenEventTree(blocks).length);
    expect(next[0].bodies.body.map((node) => node.params.text)).toEqual(['x', 'a']);
  });
});
