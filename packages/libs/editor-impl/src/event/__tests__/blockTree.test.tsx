import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { ReactElement, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlockTree } from '../components/BlockTree';
import { EVENT_TREE_CONTENT_INSET } from '../constants';
import { createBuiltinEventPack } from '../registry';
import { flattenEventTree } from '../model';
import {
  CheckboxParam,
  DividerParam,
  InputParam,
  LineBreakParam,
  MultiLineInputParam,
  SubBlockParam,
  TextParam,
} from '../params';
import { IEventBlockNode, IEventBlockSchema } from '../types';
import { EVENT_TEST_SCHEMAS, createIfBlock, createLoopBlock, createTextBlock } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 积木树组件测试：按视觉流渲染参数行 / 文字 / 分割线 / 换行分隔线；子块在 BlockBody 里递归；
// 折叠只影响渲染；参数提交带完整参数下标；未知块与空树兜底。

afterEach((): void => {
  cleanup();
});

interface IControlledTreeProps {
  /** 根块 */
  readonly blocks: readonly IEventBlockNode[];
  /** 块定义 */
  readonly schemas?: readonly IEventBlockSchema[];
  /** 参数提交回调 */
  readonly onParamChange?: (path: string, paramIndex: number, value: unknown) => void;
  /** 折叠切换回调 */
  readonly onToggleCollapse?: (path: string) => void;
}

/**
 * 受控积木树：测试侧持有折叠集合，与面板的实际用法一致
 * @param props 根块、块定义与回调
 * @returns 受控积木树元素
 */
function ControlledTree(props: IControlledTreeProps): ReactElement {
  const [collapsedPaths, setCollapsedPaths] = useState<ReadonlySet<string>>(() => new Set<string>());
  const schemas = props.schemas ?? EVENT_TEST_SCHEMAS;
  const onParamChange = props.onParamChange ?? vi.fn();

  return (
    <BlockTree
      rows={flattenEventTree(props.blocks)}
      schemas={schemas}
      onParamChange={onParamChange}
      collapsedPaths={collapsedPaths}
      onToggleCollapse={(path): void => {
        props.onToggleCollapse?.(path);
        setCollapsedPaths((previous): ReadonlySet<string> => {
          const next = new Set(previous);

          if (next.has(path)) next.delete(path);
          else next.add(path);

          return next;
        });
      }}
    />
  );
}

/**
 * 渲染一棵受控积木树
 * @param blocks 根块
 * @param schemas 块定义
 * @param onParamChange 参数提交回调
 * @returns 渲染结果
 */
function renderTree(
  blocks: readonly IEventBlockNode[],
  schemas: readonly IEventBlockSchema[] = EVENT_TEST_SCHEMAS,
  onParamChange: (path: string, paramIndex: number, value: unknown) => void = vi.fn(),
): ReturnType<typeof render> {
  return render(<ControlledTree blocks={blocks} schemas={schemas} onParamChange={onParamChange} />);
}

describe('积木树渲染', () => {
  // 子块渲染在父块 body 里，缩进由嵌套结构表达
  it('子块按嵌套结构渲染', () => {
    renderTree([createIfBlock([createTextBlock('你好')]), createTextBlock('根'), { type: 'demo.unknown', params: [] }]);

    expect(screen.getByTestId('event-block-row-0').getAttribute('data-depth')).toBe('0');
    expect(within(screen.getByTestId('event-block-body-0-1')).getByTestId('event-block-row-0.0')).not.toBeNull();
    expect(screen.getByTestId('event-block-row-0.0').getAttribute('data-depth')).toBe('1');
    expect(screen.getByTestId('event-block-row-1')).not.toBeNull();
    expect(screen.getByTestId('event-block-row-2')).not.toBeNull();
  });

  // 表头按 grid 契约渲染：子元素顺序为 手柄 / 类型格 / 参数格 / 尾部
  it('表头子元素顺序固定', () => {
    renderTree([createTextBlock('你好')]);

    const head = screen.getByTestId('event-block-row-0').querySelector<HTMLElement>('.eevent-block-head');

    expect(head).not.toBeNull();
    expect(Array.from(head!.children).map((child): string => child.className)).toEqual([
      'eevent-block-leading',
      'eevent-block-type',
      'eevent-block-params',
      'eevent-block-tail',
    ]);
  });

  // 树容器左侧留出行号列，其余边距仍是 8px
  it('树容器左侧留出行号列', () => {
    renderTree([createTextBlock('你好')]);

    expect(screen.getByTestId('event-block-tree').style.padding).toBe(`8px 8px 8px ${EVENT_TREE_CONTENT_INSET}px`);
  });

  // 折叠有子块的容器后子行离开 DOM，并显示已折叠数量；再次点击恢复
  it('折叠与展开切换子行并显示折叠数量', () => {
    renderTree([createLoopBlock([createTextBlock('循环体')])]);

    expect(screen.getByTestId('event-block-row-0.0')).not.toBeNull();

    fireEvent.click(screen.getByTestId('event-collapse-toggle-0'));

    expect(screen.queryByTestId('event-block-row-0.0')).toBeNull();
    expect(screen.getByText('已折叠 1 个子块')).not.toBeNull();

    fireEvent.click(screen.getByTestId('event-collapse-toggle-0'));

    expect(screen.getByTestId('event-block-row-0.0')).not.toBeNull();
  });

  // 无子块的块不显示折叠控件
  it('无子块的块没有折叠控件', () => {
    renderTree([createTextBlock('你好')]);

    expect(screen.queryByTestId('event-collapse-toggle-0')).toBeNull();
  });

  // 折叠控件把切换意图上报给面板，而不是自己改数据
  it('折叠切换上报给面板', () => {
    const onToggleCollapse = vi.fn();

    render(<ControlledTree blocks={[createLoopBlock([createTextBlock('a')])]} onToggleCollapse={onToggleCollapse} />);

    fireEvent.click(screen.getByTestId('event-collapse-toggle-0'));

    expect(onToggleCollapse).toHaveBeenCalledWith('0');
  });

  // 折叠标记块走普通块路径：正常渲染、有子块时可折叠、提示数字正确
  it('折叠标记块按普通块折叠', () => {
    const foldSchema = createBuiltinEventPack().blocks.find((schema): boolean => schema.type === 'comment.foldMarker');

    expect(foldSchema).toBeDefined();

    renderTree([{ type: 'comment.foldMarker', params: ['', [createTextBlock('内容')]] }], [foldSchema!]);

    expect(screen.getByText('折叠标记')).not.toBeNull();
    expect(screen.getByText('放入子块的内容可折叠')).not.toBeNull();
    expect(screen.getByTestId('event-block-row-0.0')).not.toBeNull();

    fireEvent.click(screen.getByTestId('event-collapse-toggle-0'));

    expect(screen.queryByTestId('event-block-row-0.0')).toBeNull();
    expect(screen.getByTestId('event-collapse-hint-0').textContent).toContain('已折叠 1 个子块');
  });

  // 单行输入参数渲染当前值，回车提交带上完整参数下标
  it('单行输入渲染并按下标提交', () => {
    const onParamChange = vi.fn();

    renderTree([createTextBlock('你好')], EVENT_TEST_SCHEMAS, onParamChange);

    const param = screen.getByTestId('event-block-param-0-0');
    const input = within(param).getByRole<HTMLInputElement>('textbox');

    expect(input.value).toBe('你好');

    fireEvent.change(input, { target: { value: '改后' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onParamChange).toHaveBeenCalledWith('0', 0, '改后');
  });

  // 未注册块显示未知积木文案、JSON 摘要与 title，且不提供参数控件
  it('未知块按原文只读兜底', () => {
    const { container } = renderTree([{ type: 'demo.missing', params: [1] }]);

    expect(screen.getByText('未知积木：demo.missing')).not.toBeNull();
    expect(screen.getByText('未注册，内容按原文保留。')).not.toBeNull();
    expect(screen.getByTestId('event-block-row-0').className).toContain('eevent-block-unknown');
    expect(screen.getByTestId('event-block-unknown-0')).not.toBeNull();
    expect(screen.getByTitle('[1]')).not.toBeNull();
    expect(container.querySelector('[data-test-id^="event-block-param-"]')).toBeNull();
  });

  // 空树显示引导与禁用的「添加积木」按钮
  it('空树显示引导与禁用按钮', () => {
    render(<ControlledTree blocks={[]} schemas={EVENT_TEST_SCHEMAS} onParamChange={vi.fn()} />);

    expect(screen.getByTestId('event-block-tree-empty')).not.toBeNull();
    expect(screen.getByText('这个事件还没有积木')).not.toBeNull();
    expect(screen.getByTestId('event-block-add').hasAttribute('disabled')).toBe(true);
  });

  // 每个块的 row test id 唯一
  it('每个块的行 test id 唯一', () => {
    renderTree([createIfBlock([createTextBlock('你好')])]);

    expect(screen.getAllByTestId('event-block-row-0')).toHaveLength(1);
    expect(screen.getAllByTestId('event-block-row-0.0')).toHaveLength(1);
  });

  // 多选禁用插入：插入行不再导出 data-insert-* 几何落点，只保留禁用视觉
  it('多选禁用插入行的几何落点', () => {
    render(
      <BlockTree
        rows={flattenEventTree([createLoopBlock([createTextBlock('你好')])])}
        schemas={EVENT_TEST_SCHEMAS}
        onParamChange={vi.fn()}
        onOpenSearch={vi.fn()}
        insertDisabled
      />,
    );

    const root = screen.getByTestId('event-block-slot-root');
    const child = screen.getByTestId('event-block-add-child-0-1');

    expect(root.hasAttribute('data-insert-parent')).toBe(false);
    expect(child.hasAttribute('data-insert-parent')).toBe(false);
    expect(root.getAttribute('aria-disabled')).toBe('true');
  });
});

describe('参数视觉流', () => {
  // 文字参数作为 React 文本节点渲染，不出现 HTML 注入
  it('文字参数渲染成文本节点', () => {
    const { container } = renderTree([createIfBlock([])]);

    const labels = container.querySelectorAll('.eevent-param-label');

    expect(Array.from(labels).some((label): boolean => label.textContent === '那么')).toBe(true);
    expect(Array.from(labels).some((label): boolean => label.textContent === '否则')).toBe(true);
  });

  // 分割线是行内竖向元素，不带参数控件
  it('分割线渲染成行内元素', () => {
    const schema: IEventBlockSchema = {
      type: 'demo.decor',
      label: '装饰',
      params: [new TextParam('名称'), new DividerParam({ marginLeft: 4, marginRight: 6 })],
    };
    const { container } = renderTree([{ type: 'demo.decor', params: [] }], [schema]);

    const divider = container.querySelector<HTMLElement>('.eevent-param-divider');

    expect(divider).not.toBeNull();
    expect(divider!.style.marginLeft).toBe('4px');
    expect(divider!.style.marginRight).toBe('6px');
    expect(container.querySelector('.eevent-block-param')).toBeNull();
  });

  // 换行把后续参数推到下一行，并在两行之间画横向分隔线
  it('换行产生新行与横向分隔线', () => {
    const schema: IEventBlockSchema = {
      type: 'demo.break',
      label: '换行',
      params: [new InputParam({ defaultValue: '' }), new LineBreakParam(), new InputParam({ defaultValue: '' })],
    };

    renderTree([{ type: 'demo.break', params: ['a', 'b'] }], [schema]);

    expect(screen.getAllByRole('textbox')).toHaveLength(2);
    expect(screen.getByTestId('event-param-row-break-0-1')).not.toBeNull();
  });

  // 末尾换行不生效、不画线
  it('末尾换行不画线', () => {
    const schema: IEventBlockSchema = {
      type: 'demo.trailing',
      label: '末尾换行',
      params: [new InputParam({ defaultValue: '' }), new LineBreakParam()],
    };

    const { container } = renderTree([{ type: 'demo.trailing', params: ['a'] }], [schema]);

    expect(container.querySelector('.eevent-param-row-break')).toBeNull();
  });

  // 多行参数独占一行并撑满整行
  it('多行参数独占一行且撑满', () => {
    const schema: IEventBlockSchema = {
      type: 'demo.multiline',
      label: '多行',
      params: [
        new InputParam({ defaultValue: '' }),
        new MultiLineInputParam({ defaultValue: '' }),
        new InputParam({ defaultValue: '' }),
      ],
    };

    renderTree([{ type: 'demo.multiline', params: ['a', 'b', 'c'] }], [schema]);

    expect(screen.getByTestId('event-block-row-0').querySelectorAll('.eevent-block-param-row')).toHaveLength(3);
    expect(screen.getByTestId('event-block-row-0').querySelector('.eevent-param-fill')).not.toBeNull();
    expect(screen.getByTestId('event-block-row-0').querySelector('.eevent-param-input-multi')).not.toBeNull();
  });

  // 复选框按下标提交布尔值
  it('复选框按下标提交布尔值', () => {
    const schema: IEventBlockSchema = {
      type: 'demo.bool',
      label: '开关',
      params: [new CheckboxParam({ defaultValue: false })],
    };
    const onParamChange = vi.fn();

    renderTree([{ type: 'demo.bool', params: [false] }], [schema], onParamChange);

    fireEvent.click(screen.getByRole('checkbox'));

    expect(onParamChange).toHaveBeenCalledWith('0', 0, true);
  });
});

describe('子块结构', () => {
  // 多个子块参数按定义顺序渲染
  it('多个子块按定义顺序渲染', () => {
    renderTree([createIfBlock([createTextBlock('then')], [createTextBlock('else')])]);

    const subblocks = screen.getAllByTestId(/^event-param-subblock-/);

    expect(subblocks.map((element): string => element.getAttribute('data-test-id') ?? '')).toEqual([
      'event-param-subblock-1',
      'event-param-subblock-2',
    ]);
  });

  // 子块可夹在任意参数之间：输入 → 子块 → 输入 → 子块
  it('子块可夹在参数之间', () => {
    const schema: IEventBlockSchema = {
      type: 'demo.interleaved',
      label: '夹在中间',
      params: [
        new InputParam({ defaultValue: '' }),
        new SubBlockParam({ label: '甲' }),
        new InputParam({ defaultValue: '' }),
        new SubBlockParam({ label: '乙' }),
        new TextParam('尾'),
      ],
    };
    const blocks: readonly IEventBlockNode[] = [
      { type: 'demo.interleaved', params: ['a', [createTextBlock('子甲')], 'b', [createTextBlock('子乙')]] },
    ];

    renderTree(blocks, [schema]);

    const row = screen.getByTestId('event-block-row-0');
    const ids = Array.from(row.querySelectorAll<HTMLElement>('[data-test-id]')).map(
      (element): string => element.getAttribute('data-test-id') ?? '',
    );
    const positions = [
      'event-param-input-0-0',
      'event-param-subblock-1',
      'event-param-input-0-2',
      'event-param-subblock-3',
    ].map((id): number => ids.indexOf(id));

    expect(new Set(positions).size).toBe(4);
    expect(positions).toEqual([...positions].sort((left, right): number => left - right));
  });

  // 子块区有竖线与提示词，提示词随子块一起缩进（结构上归属子块区内部）
  it('子块区有竖线与提示词', () => {
    renderTree([createLoopBlock([])]);

    const body = screen.getByTestId('event-param-subblock-1');

    expect(body.querySelector('.eevent-subblock-rail')).not.toBeNull();
    expect(body.querySelector('.eevent-subblock-label')?.textContent).toBe('循环体');
    expect(screen.getByTestId('event-block-body-0-1').contains(body)).toBe(true);
  });

  // body 容器与标签按子块参数的数据下标渲染
  it('body 容器与标签按下标渲染', () => {
    renderTree([createIfBlock([createTextBlock('你好')])]);

    expect(screen.getByTestId('event-block-body-0-1').textContent).toContain('那么');
    expect(screen.getByTestId('event-block-body-0-2').textContent).toContain('否则');
  });

  // 空 body 也有插入行
  it('空 body 有插入行', () => {
    renderTree([createIfBlock([createTextBlock('你好')])]);

    expect(screen.getByTestId('event-block-add-child-0-2').textContent).toContain('＋ 拖入积木');
  });

  // 子块只出现在流水线容器里，参数容器不含子块
  it('子块只出现在流水线容器里', () => {
    renderTree([createIfBlock([createTextBlock('你好')])]);

    const params = screen.getByTestId('event-block-params-0');
    const body = screen.getByTestId('event-block-body-0-1');

    expect(params.querySelectorAll('[data-test-id^="event-block-body-"]')).toHaveLength(0);
    expect(body.parentElement?.className).toContain('eevent-block-flow');
  });

  // 折叠后 body 与插入行都不渲染
  it('折叠后 body 与插入行都不渲染', () => {
    renderTree([createIfBlock([createTextBlock('你好')])]);

    fireEvent.click(screen.getByTestId('event-collapse-toggle-0'));

    expect(screen.queryByTestId('event-block-body-0-1')).toBeNull();
    expect(screen.queryByTestId('event-block-add-child-0-1')).toBeNull();
  });

  // 事件结尾插入行落在根层末尾
  it('事件结尾插入行落在根层末尾', () => {
    renderTree([createIfBlock([createTextBlock('你好')]), createTextBlock('尾')]);

    const slot = screen.getByTestId('event-block-slot-root');

    expect(slot.getAttribute('data-insert-parent')).toBe('');
    expect(slot.getAttribute('data-insert-index')).toBe('2');
  });
});

describe('视觉模型缓存与路径表', () => {
  // 多个根块时行下标与子孙数按表查询：折叠根块 0 的提示数量含它下面的全部后代行
  it('多个根块时行下标与子孙数正确', () => {
    renderTree([
      createLoopBlock([createIfBlock([createTextBlock('深')])]),
      createTextBlock('次'),
      createTextBlock('尾'),
    ]);

    expect(screen.getByTestId('event-block-slot-root').getAttribute('data-insert-index')).toBe('3');

    fireEvent.click(screen.getByTestId('event-collapse-toggle-0'));

    // 循环体里是一个条件块 + 它自己的文本子块，共 2 行后代
    expect(screen.getByText('已折叠 2 个子块')).not.toBeNull();
  });

  // 参数草稿变化（尚未提交）不重建视觉模型：输入框与其它行的 DOM 身份保持不变
  it('参数草稿变化不重建视觉模型', () => {
    renderTree([createTextBlock('A'), createTextBlock('B')]);

    const input = screen.getByTestId('event-param-input-0-0');
    const siblingRow = screen.getByTestId('event-block-row-1');

    fireEvent.change(input, { target: { value: 'A2' } });

    expect(screen.getByTestId('event-param-input-0-0')).toBe(input);
    expect(screen.getByTestId('event-block-row-1')).toBe(siblingRow);
  });
});
