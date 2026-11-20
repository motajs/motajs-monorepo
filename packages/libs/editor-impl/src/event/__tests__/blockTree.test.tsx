import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { ReactElement, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlockTree } from '../components/BlockTree';
import { flattenEventTree, removeEventBlock } from '../model';
import { BlockParamKind, EventLayoutItemKind, EventSlotKind, IEventBlockNode, IEventBlockSchema } from '../types';
import { EVENT_TEST_SCHEMAS } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 积木树组件测试：行 / 缩进、折叠、参数芯片、未知块兜底、空树与两类提交守卫。
// 只挂 BlockTree，不碰面板 store；每个用例后卸载，避免 DOM 在用例之间累积。

/**
 * 造一个叶子文本块
 * @param text 文本参数
 * @returns 文本块节点
 */
function textBlock(text: string): IEventBlockNode {
  return { type: 'data.text', params: { text }, bodies: {}, values: {} };
}

/**
 * 造一个带 then / else 两个 body 的条件块
 * @param thenBlocks then 分支里的子块
 * @param elseBlocks else 分支里的子块
 * @returns 条件块节点
 */
function ifBlock(thenBlocks: readonly IEventBlockNode[], elseBlocks: readonly IEventBlockNode[] = []): IEventBlockNode {
  return { type: 'control.if', params: {}, bodies: { then: thenBlocks, else: elseBlocks }, values: {} };
}

/**
 * 造一个带结构化值槽子块的返回值块
 * @param text 槽内子块的文本参数
 * @returns 返回值块节点
 */
function returnBlock(text: string): IEventBlockNode {
  return {
    type: 'control.return',
    params: {},
    bodies: {},
    values: { value: { kind: EventSlotKind.Blocks, blocks: [textBlock(text)] } },
  };
}

/**
 * 受控积木树：删除子块后由测试自身重算压平行
 * @param props 初始根块
 * @returns 可删除值槽子块的积木树
 */
function DeletableTree(props: { readonly initial: readonly IEventBlockNode[] }): ReactElement {
  const [blocks, setBlocks] = useState(props.initial);

  return (
    <BlockTree
      rows={flattenEventTree(blocks)}
      schemas={EVENT_TEST_SCHEMAS}
      onParamChange={vi.fn()}
      onDeleteBlock={(path): void => setBlocks(removeEventBlock(blocks, path))}
    />
  );
}

afterEach((): void => {
  cleanup();
});

describe('积木树渲染', () => {
  // 子块渲染在父块 body 里，缩进由嵌套结构表达，depth 仍按 data-depth 可读
  it('积木按嵌套结构渲染（子块在父块 body 内）', () => {
    const blocks: readonly IEventBlockNode[] = [
      {
        type: 'control.if',
        params: {},
        bodies: { then: [textBlock('你好')], else: [] },
        values: {},
      },
      textBlock('根'),
      { type: 'comment.note', params: { text: '// 注释' }, bodies: {}, values: {} },
      { type: 'demo.unknown', params: {}, bodies: {}, values: {} },
    ];
    const rows = flattenEventTree(blocks);

    render(<BlockTree rows={rows} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />);

    expect(screen.getByTestId('event-block-row-0').getAttribute('data-depth')).toBe('0');
    expect(within(screen.getByTestId('event-block-body-0-then')).getByTestId('event-block-row-0.0')).not.toBeNull();
    expect(screen.getByTestId('event-block-row-0.0').getAttribute('data-depth')).toBe('1');
    expect(screen.getByTestId('event-block-row-1')).not.toBeNull();
    expect(screen.getByTestId('event-block-row-2')).not.toBeNull();
  });

  // 表头按 grid 契约渲染：DOM 里没有内联布局覆盖，子元素顺序为 手柄 / 类型格 / 参数格 / 尾部
  it('表头没有内联布局覆盖且子元素顺序固定', () => {
    render(
      <BlockTree rows={flattenEventTree([textBlock('你好')])} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />,
    );

    const head = screen.getByTestId('event-block-row-0').querySelector<HTMLElement>('.eevent-block-head');

    expect(head).not.toBeNull();
    expect(head!.style.display).toBe('');
    expect(Array.from(head!.children).map((child): string => child.className)).toEqual([
      'eevent-block-leading',
      'eevent-block-type',
      'eevent-block-params',
      'eevent-block-tail',
    ]);
    expect(head!.querySelector('.eevent-block-type')).toBe(screen.getByTestId('event-block-type-0'));
    expect(head!.querySelector('.eevent-block-params')).toBe(screen.getByTestId('event-block-params-0'));
  });

  // 树容器横向内边距 8px，内联样式与插入线的深度偏移使用同一个内容原点
  it('树容器横向内边距与插入线基准一致', () => {
    render(
      <BlockTree rows={flattenEventTree([textBlock('你好')])} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />,
    );

    expect(screen.getByTestId('event-block-tree').style.padding).toBe('8px');
  });

  // 折叠有子块的容器后子行离开 DOM，并显示已折叠数量；再次点击恢复
  it('折叠与展开切换子行并显示折叠数量', () => {
    const blocks: readonly IEventBlockNode[] = [
      { type: 'control.loop', params: {}, bodies: { body: [textBlock('循环体')] }, values: {} },
    ];
    const rows = flattenEventTree(blocks);

    render(<BlockTree rows={rows} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />);

    expect(screen.getByTestId('event-block-row-0.0')).not.toBeNull();

    fireEvent.click(screen.getByTestId('event-block-toggle-0'));

    expect(screen.queryByTestId('event-block-row-0.0')).toBeNull();
    expect(screen.getByText('已折叠 1 个子块')).not.toBeNull();

    fireEvent.click(screen.getByTestId('event-block-toggle-0'));

    expect(screen.getByTestId('event-block-row-0.0')).not.toBeNull();
  });

  // 短文本参数渲染为常显输入框，当前值直接填在输入框里
  it('渲染短文本参数输入框', () => {
    const rows = flattenEventTree([textBlock('你好')]);

    render(<BlockTree rows={rows} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />);

    const param = screen.getByTestId('event-block-param-0-text');
    const input = within(param).getByRole('textbox') as HTMLInputElement;

    expect(param.textContent).toContain('文本');
    expect(input.value).toBe('你好');
  });

  // 未注册块显示未知积木文案、JSON 摘要与 title，且不提供参数控件
  it('未知块按原文只读兜底', () => {
    const blocks: readonly IEventBlockNode[] = [{ type: 'demo.missing', params: { a: 1 }, bodies: {}, values: {} }];
    const rows = flattenEventTree(blocks);
    const { container } = render(<BlockTree rows={rows} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />);

    expect(screen.getByText('未知积木：demo.missing')).not.toBeNull();
    expect(screen.getByText('未注册，内容按原文保留。')).not.toBeNull();
    expect(screen.getByTestId('event-block-row-0').className).toContain('eevent-block-unknown');
    expect(screen.getByTestId('event-block-unknown-0')).not.toBeNull();
    expect(screen.getByTitle('{"a":1}')).not.toBeNull();
    expect(container.querySelector('[data-test-id^="event-block-param-"]')).toBeNull();
  });

  // 空树显示标题、引导语与禁用的「添加积木」按钮
  it('空树显示引导与禁用按钮', () => {
    render(<BlockTree rows={[]} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />);

    expect(screen.getByTestId('event-block-tree-empty')).not.toBeNull();
    expect(screen.getByText('这个事件还没有积木')).not.toBeNull();
    expect(screen.getByText('点击「添加积木」插入第一块。')).not.toBeNull();
    expect(screen.getByTestId('event-block-add').hasAttribute('disabled')).toBe(true);
  });
});

describe('值槽子块渲染', () => {
  // 值槽子块由主树按绝对路径渲染，根行 test id 只出现一次
  it('值槽子块按绝对路径渲染且 test id 唯一', () => {
    render(
      <BlockTree rows={flattenEventTree([returnBlock('a')])} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />,
    );

    expect(screen.getByTestId('event-block-row-0#value.0')).not.toBeNull();
    expect(screen.getAllByTestId('event-block-row-0')).toHaveLength(1);
    expect(screen.getByTestId('event-block-row-0#value.0').getAttribute('aria-level')).toBe('2');
  });

  // 值槽子块有行尾删除按钮，删除后该行离开 DOM
  it('删除值槽子块', () => {
    render(<DeletableTree initial={[returnBlock('a')]} />);

    expect(screen.getByTestId('event-block-delete-0#value.0')).not.toBeNull();

    fireEvent.click(screen.getByTestId('event-block-delete-0#value.0'));

    expect(screen.queryByTestId('event-block-row-0#value.0')).toBeNull();
  });

  // 折叠父行时值槽子行一起隐藏，折叠数量把槽内子块算进去
  it('折叠含值槽子块的父行时槽内子行一起隐藏并计入数量', () => {
    render(
      <BlockTree rows={flattenEventTree([returnBlock('a')])} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />,
    );

    expect(screen.getByTestId('event-block-row-0#value.0')).not.toBeNull();

    fireEvent.click(screen.getByTestId('event-block-toggle-0'));

    expect(screen.queryByTestId('event-block-row-0#value.0')).toBeNull();
    expect(screen.getByText('已折叠 1 个子块')).not.toBeNull();

    fireEvent.click(screen.getByTestId('event-block-toggle-0'));

    expect(screen.getByTestId('event-block-row-0#value.0')).not.toBeNull();
  });

  // 值槽里的手写代码双击打开弹层，确认后写回同一槽
  it('值槽手写代码双击打开弹层并写回', () => {
    const onValueChange = vi.fn();
    const blocks: readonly IEventBlockNode[] = [
      { type: 'control.return', params: {}, bodies: {}, values: { value: { kind: EventSlotKind.Code, code: 'a' } } },
    ];

    render(
      <BlockTree
        rows={flattenEventTree(blocks)}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onValueChange={onValueChange}
      />,
    );

    const slot = screen.getByTestId('event-block-value-0-value');

    fireEvent.doubleClick(within(slot).getByRole('textbox'));
    fireEvent.change(screen.getByTestId('event-code-input'), { target: { value: 'result' } });
    fireEvent.click(screen.getByTestId('event-code-confirm'));

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith('0', 'value', { kind: EventSlotKind.Code, code: 'result' });
  });

  // 值槽里的手写代码单击不再打开弹层，与参数区的双击习惯一致
  it('值槽手写代码单击不打开弹层', () => {
    const blocks: readonly IEventBlockNode[] = [
      { type: 'control.return', params: {}, bodies: {}, values: { value: { kind: EventSlotKind.Code, code: 'a' } } },
    ];

    render(<BlockTree rows={flattenEventTree(blocks)} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />);

    fireEvent.click(within(screen.getByTestId('event-block-value-0-value')).getByRole('textbox'));

    expect(screen.queryByTestId('event-code-input')).toBeNull();
  });
});

describe('JSON 参数', () => {
  // JSON 对象参数的弹层初值是格式化 JSON，确认后仍写回对象
  it('JSON 对象参数按格式化文本往返', () => {
    const blocks: readonly IEventBlockNode[] = [
      { type: 'demo.jsonPayload', params: { payload: { a: 1 } }, bodies: {}, values: {} },
    ];
    const onParamChange = vi.fn();

    render(<BlockTree rows={flattenEventTree(blocks)} schemas={EVENT_TEST_SCHEMAS} onParamChange={onParamChange} />);

    fireEvent.doubleClick(within(screen.getByTestId('event-block-param-0-payload')).getByRole('textbox'));

    const input = screen.getByTestId('event-code-input') as HTMLTextAreaElement;

    expect(input.value).toBe(JSON.stringify({ a: 1 }, null, 2));

    fireEvent.click(screen.getByTestId('event-code-confirm'));

    expect(onParamChange).toHaveBeenCalledTimes(1);
    expect(onParamChange).toHaveBeenCalledWith('0', 'payload', { a: 1 });
  });

  // JSON 文本解析失败时不写模型，显示可读错误并保持弹层打开
  it('JSON 参数解析失败不写模型且弹层保持打开', () => {
    const blocks: readonly IEventBlockNode[] = [
      { type: 'demo.jsonPayload', params: { payload: { a: 1 } }, bodies: {}, values: {} },
    ];
    const onParamChange = vi.fn();

    render(<BlockTree rows={flattenEventTree(blocks)} schemas={EVENT_TEST_SCHEMAS} onParamChange={onParamChange} />);

    fireEvent.doubleClick(within(screen.getByTestId('event-block-param-0-payload')).getByRole('textbox'));
    fireEvent.change(screen.getByTestId('event-code-input'), { target: { value: '{oops' } });
    fireEvent.click(screen.getByTestId('event-code-confirm'));

    const error = screen.getByTestId('event-json-param-error');

    expect(onParamChange).not.toHaveBeenCalled();
    expect(error.textContent?.startsWith('JSON 解析失败：')).toBe(true);
    expect(error.textContent?.endsWith('。未写入参数。')).toBe(true);
    expect(screen.getByTestId('event-code-input')).not.toBeNull();
  });
});

describe('参数提交守卫', () => {
  // Escape 取消后再次编辑按 Enter 能提交新值，且只提交一次
  it('文本参数 Escape 取消后下一次 Enter 仍提交', () => {
    const onParamChange = vi.fn();

    render(
      <BlockTree
        rows={flattenEventTree([textBlock('旧值')])}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={onParamChange}
      />,
    );

    const input = within(screen.getByTestId('event-block-param-0-text')).getByRole('textbox');

    fireEvent.change(input, { target: { value: '第一次' } });
    fireEvent.keyDown(input, { key: 'Escape' });

    expect(onParamChange).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: '新值' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onParamChange).toHaveBeenCalledTimes(1);
    expect(onParamChange).toHaveBeenCalledWith('0', 'text', '新值');
  });

  // 布尔参数勾选一次只提交一次，值为 true
  it('布尔参数提交一次', () => {
    const schemas: readonly IEventBlockSchema[] = [
      {
        type: 'demo.bool',
        label: '开关',
        params: [{ id: 'enabled', kind: BlockParamKind.Bool, label: '启用' }],
      },
    ];
    const blocks: readonly IEventBlockNode[] = [
      { type: 'demo.bool', params: { enabled: false }, bodies: {}, values: {} },
    ];
    const onParamChange = vi.fn();

    render(<BlockTree rows={flattenEventTree(blocks)} schemas={schemas} onParamChange={onParamChange} />);

    fireEvent.click(screen.getByRole('checkbox'));

    expect(onParamChange).toHaveBeenCalledTimes(1);
    expect(onParamChange).toHaveBeenCalledWith('0', 'enabled', true);
  });

  // 非有限数字失焦后保持标红，不调用提交回调
  it('非有限数字不写入模型', () => {
    const schemas: readonly IEventBlockSchema[] = [
      {
        type: 'demo.number',
        label: '数字',
        params: [{ id: 'count', kind: BlockParamKind.Number, label: '数量' }],
      },
    ];
    const blocks: readonly IEventBlockNode[] = [
      { type: 'demo.number', params: { count: Infinity }, bodies: {}, values: {} },
    ];
    const onParamChange = vi.fn();
    const { container } = render(
      <BlockTree rows={flattenEventTree(blocks)} schemas={schemas} onParamChange={onParamChange} />,
    );
    const input = container.querySelector('input');

    expect(input).not.toBeNull();

    if (input !== null) fireEvent.blur(input);

    expect(onParamChange).not.toHaveBeenCalled();
  });
});

describe('嵌套块结构断言', () => {
  // 类型格显示 schema 的 label，而不是积木类型 id
  it('类型格显示块名', () => {
    render(
      <BlockTree rows={flattenEventTree([textBlock('你好')])} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />,
    );

    expect(screen.getByTestId('event-block-type-0').textContent).toBe('文本');
  });

  // 参数格是参数控件的直接祖先
  it('参数区包含参数控件', () => {
    render(
      <BlockTree rows={flattenEventTree([textBlock('你好')])} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />,
    );

    expect(within(screen.getByTestId('event-block-params-0')).getByTestId('event-block-param-0-text')).not.toBeNull();
  });

  // 每个具名 body 各有独立容器与标签文案
  it('body 容器与标签按 id 渲染', () => {
    render(
      <BlockTree
        rows={flattenEventTree([ifBlock([textBlock('你好')])])}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
      />,
    );

    expect(screen.getByTestId('event-block-body-0-then').textContent).toContain('那么');
    expect(screen.getByTestId('event-block-body-0-else').textContent).toContain('否则');
  });

  // 空 body 也有插入行，文案是约定的占位提示
  it('空 body 有插入行', () => {
    render(
      <BlockTree
        rows={flattenEventTree([ifBlock([textBlock('你好')])])}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
      />,
    );

    expect(screen.getByTestId('event-block-add-child-0-else').textContent).toContain('＋ 拖入积木，或点击这里选择');
  });

  // 非空 body 末尾仍保留一条插入行
  it('非空 body 末尾仍有插入行', () => {
    render(
      <BlockTree
        rows={flattenEventTree([ifBlock([textBlock('你好')])])}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
      />,
    );

    expect(
      within(screen.getByTestId('event-block-body-0-then')).getByTestId('event-block-add-child-0-then'),
    ).not.toBeNull();
  });

  // 事件结尾的插入行落在根层末尾，下标等于根块数量
  it('事件结尾插入行落在根层末尾', () => {
    render(
      <BlockTree
        rows={flattenEventTree([ifBlock([textBlock('你好')]), textBlock('尾')])}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
      />,
    );

    const slot = screen.getByTestId('event-block-slot-root');

    expect(slot.getAttribute('data-insert-parent')).toBe('');
    expect(slot.getAttribute('data-insert-index')).toBe('2');
  });

  // 插入行把落点四字段原样写到 DOM 上
  it('插入行携带落点四字段', () => {
    render(
      <BlockTree
        rows={flattenEventTree([ifBlock([textBlock('你好')])])}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
      />,
    );

    const slot = screen.getByTestId('event-block-add-child-0-then');

    expect(slot.getAttribute('data-insert-parent')).toBe('0');
    expect(slot.getAttribute('data-insert-body')).toBe('then');
    expect(slot.getAttribute('data-insert-index')).toMatch(/^\d+$/);
    expect(slot.getAttribute('data-insert-depth')).toBe('1');
  });

  // 嵌套结构下每个块的 row test id 仍然只出现一次
  it('每个块的行 test id 唯一', () => {
    render(
      <BlockTree
        rows={flattenEventTree([ifBlock([textBlock('你好')])])}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
      />,
    );

    expect(screen.getAllByTestId('event-block-row-0')).toHaveLength(1);
    expect(screen.getAllByTestId('event-block-row-0.0')).toHaveLength(1);
  });

  // 折叠后 body 容器与 body 内插入行一起离开 DOM
  it('折叠后 body 与插入行都不渲染', () => {
    render(
      <BlockTree
        rows={flattenEventTree([ifBlock([textBlock('你好')])])}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByTestId('event-block-toggle-0'));

    expect(screen.queryByTestId('event-block-body-0-then')).toBeNull();
    expect(screen.queryByTestId('event-block-add-child-0-then')).toBeNull();
    expect(screen.getByText('已折叠 1 个子块')).not.toBeNull();
  });

  // 未知块的类型格保留「未知积木：」前缀与类型 id
  it('未知块的类型格带未知积木前缀', () => {
    const blocks: readonly IEventBlockNode[] = [{ type: 'demo.missing', params: {}, bodies: {}, values: {} }];

    render(<BlockTree rows={flattenEventTree(blocks)} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />);

    expect(screen.getByTestId('event-block-type-0').textContent?.startsWith('未知积木：')).toBe(true);
  });
});

describe('有序流水线渲染', () => {
  // 条件的值槽与类型格同处一个表头，并落在第一条参数行里
  it('条件值槽与类型格同行', () => {
    render(
      <BlockTree
        rows={flattenEventTree([ifBlock([textBlock('你好')])])}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
      />,
    );

    const header = screen.getByTestId('event-block-row-0').querySelector<HTMLElement>('.eevent-block-head');
    const params = screen.getByTestId('event-block-params-0');
    const value = screen.getByTestId('event-block-value-0-condition');
    const type = screen.getByTestId('event-block-type-0');
    const row = params.querySelector<HTMLElement>('.eevent-block-param-row');

    expect(header).not.toBeNull();
    expect(params.contains(value)).toBe(true);
    expect(value.closest('.eevent-block-head')).toBe(header);
    expect(type.closest('.eevent-block-head')).toBe(header);
    expect(row).not.toBeNull();
    expect(row!.contains(value)).toBe(true);
  });

  // 子事件按 layout 的声明顺序独占整行，且都在 .eevent-block-flow 里
  it('子事件顺序跟随 layout', () => {
    render(
      <BlockTree
        rows={flattenEventTree([ifBlock([textBlock('甲')], [textBlock('乙')])])}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
      />,
    );

    const flow = screen.getByTestId('event-block-row-0').querySelector<HTMLElement>('.eevent-block-flow');
    const thenBody = screen.getByTestId('event-block-body-0-then');
    const elseBody = screen.getByTestId('event-block-body-0-else');

    expect(flow).not.toBeNull();
    expect(flow!.contains(thenBody)).toBe(true);
    expect(flow!.contains(elseBody)).toBe(true);
    expect(screen.getByTestId('event-block-params-0').contains(thenBody)).toBe(false);

    const bodies = Array.from(flow!.querySelectorAll('[data-test-id^="event-block-body-"]'));

    expect(bodies.indexOf(thenBody)).toBeLessThan(bodies.indexOf(elseBody));
  });

  // D-02 回归锁：参数容器里没有任何子块，子事件只可能挂在流水线容器下
  it('子事件不进参数容器、类型格不覆盖子块', () => {
    render(
      <BlockTree
        rows={flattenEventTree([ifBlock([textBlock('你好')])])}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
      />,
    );

    const params = screen.getByTestId('event-block-params-0');
    const thenBody = screen.getByTestId('event-block-body-0-then');

    expect(params.querySelectorAll('[data-test-id^="event-block-body-"]')).toHaveLength(0);
    expect(thenBody.parentElement?.className).toContain('eevent-block-flow');
  });

  // 首个 Body 之后的参数另起续接容器，与子事件一起排在表头之后；顺序是 a → then → b
  it('续接参数行与子事件一起排在表头之后', () => {
    const schema: IEventBlockSchema = {
      type: 'demo.flow',
      label: '流水',
      params: [
        { id: 'a', kind: BlockParamKind.Text, label: '甲', defaultValue: '' },
        { id: 'b', kind: BlockParamKind.Text, label: '乙', defaultValue: '' },
      ],
      bodies: [{ id: 'then', label: '那么' }],
      layout: [
        { kind: EventLayoutItemKind.Param, id: 'a' },
        { kind: EventLayoutItemKind.Body, id: 'then' },
        { kind: EventLayoutItemKind.Param, id: 'b' },
      ],
    };
    const block: IEventBlockNode = {
      type: 'demo.flow',
      params: { a: '甲值', b: '乙值' },
      bodies: { then: [] },
      values: {},
    };

    render(<BlockTree rows={flattenEventTree([block])} schemas={[schema]} onParamChange={vi.fn()} />);

    const header = screen.getByTestId('event-block-params-0');
    const after = screen.getByTestId('event-block-params-after-0');
    const flow = screen.getByTestId('event-block-row-0').querySelector<HTMLElement>('.eevent-block-flow');
    const body = screen.getByTestId('event-block-body-0-then');

    expect(within(header).getByTestId('event-block-param-0-a')).not.toBeNull();
    expect(within(header).queryByTestId('event-block-param-0-b')).toBeNull();
    expect(within(after).getByTestId('event-block-param-0-b')).not.toBeNull();
    expect(flow).not.toBeNull();
    expect(flow!.contains(after)).toBe(true);
    expect(flow!.contains(body)).toBe(true);

    const children = Array.from(flow!.children);

    expect(children.indexOf(body)).toBeLessThan(children.indexOf(after));
  });

  // 同一个值槽只渲染一次：进了参数行的值槽不再在值槽区重复出现
  it('值槽不进参数行时不重复', () => {
    render(
      <BlockTree rows={flattenEventTree([returnBlock('你好')])} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />,
    );

    expect(screen.getAllByTestId('event-block-value-0-value')).toHaveLength(1);
  });

  // 值槽只显示标签本身：槽内文本恰好是「条件」「返回值」，没有花括号、也没有冒号；
  // 只读输入框与双击弹层仍在。根块的路径就是它在数组里的下标，所以第二个块是 -1-。
  it('值槽文本不带花括号与冒号且双击仍开弹层', () => {
    const blocks: readonly IEventBlockNode[] = [
      { type: 'control.if', params: {}, bodies: {}, values: { condition: { kind: EventSlotKind.Code, code: 'a' } } },
      { type: 'control.return', params: {}, bodies: {}, values: { value: { kind: EventSlotKind.Code, code: 'a' } } },
    ];

    render(<BlockTree rows={flattenEventTree(blocks)} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />);

    const condition = screen.getByTestId('event-block-value-0-condition');
    const value = screen.getByTestId('event-block-value-1-value');

    expect(condition.textContent?.trim()).toBe('条件');
    expect(value.textContent?.trim()).toBe('返回值');
    expect(condition.querySelector('.eevent-value-brace')).toBeNull();
    expect(value.querySelector('.eevent-value-brace')).toBeNull();
    expect(within(condition).getByRole('textbox')).not.toBeNull();
    expect(within(value).getByRole('textbox')).not.toBeNull();

    fireEvent.doubleClick(within(value).getByRole('textbox'));

    expect(screen.getByTestId('event-code-input')).not.toBeNull();
  });
});
