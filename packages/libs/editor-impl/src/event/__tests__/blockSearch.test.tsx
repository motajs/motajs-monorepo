import { cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlockSearchPopover } from '../components/BlockSearchPopover';
import { EVENT_BUILTIN_CATEGORIES } from '../constants';
import {
  collectEventSearchText,
  filterEventBlockSchemas,
  groupEventSearchItems,
  highlightEventSearchLabel,
  resolveEventInsertAnchor,
} from '../model/search';
import { flattenEventTree } from '../model/tree';
import { EventSearchAnchorKind, IEventBlockNode, IEventBlockSchema } from '../types';
import { InputParam, TextParam } from '../params';
import { EVENT_TEST_SCHEMAS, createIfBlock, createTextBlock } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 积木搜索测试：过滤 / 分组 / 高亮片段 / 两类插入锚点的纯函数，以及弹层的键盘与鼠标交互。
// 纯函数部分不碰 DOM；组件用例每个跑完都卸载，避免 antd 弹层在用例之间累积。
// 真实面板的插入接线依赖组件层（Plan 04 才适配），本计划不在此覆盖。

afterEach((): void => {
  cleanup();
});

/**
 * 造一棵「条件块（then 有子块、else 为空）+ 根文本」的两层树
 * @returns 根块数组
 */
function anchorTree(): readonly IEventBlockNode[] {
  return [createIfBlock([createTextBlock('a'), createTextBlock('b')], []), createTextBlock('d')];
}

describe('积木搜索过滤', () => {
  it('空查询返回全部 schema', () => {
    expect(filterEventBlockSchemas(EVENT_TEST_SCHEMAS, '').length).toBe(EVENT_TEST_SCHEMAS.length);
    expect(filterEventBlockSchemas(EVENT_TEST_SCHEMAS, '   ').length).toBe(EVENT_TEST_SCHEMAS.length);
  });

  it('按类型 id 匹配且大小写不敏感', () => {
    const types = filterEventBlockSchemas(EVENT_TEST_SCHEMAS, 'CONTROL').map((schema) => schema.type);

    expect(types).toEqual(['control.if', 'control.loop', 'control.return']);
  });

  it('按名称匹配', () => {
    const types = filterEventBlockSchemas(EVENT_TEST_SCHEMAS, '文本').map((schema) => schema.type);

    expect(types).toEqual(['data.text']);
  });

  it('按关键字与文字参数匹配', () => {
    const schemas: readonly IEventBlockSchema[] = [
      { type: 'pack.move', label: '移动', keywords: ['位移', 'move'] },
      { type: 'pack.stop', label: '停下', params: [new TextParam('停止条件')] },
    ];

    expect(filterEventBlockSchemas(schemas, '位移').map((schema) => schema.type)).toEqual(['pack.move']);
    expect(filterEventBlockSchemas(schemas, 'MOVE').map((schema) => schema.type)).toEqual(['pack.move']);
    expect(filterEventBlockSchemas(schemas, '停止条件').map((schema) => schema.type)).toEqual(['pack.stop']);
  });

  // 搜索目标包含块名、类型 id、关键字与固定文字参数；不包含可变参数的默认值 / 当前值
  it('按固定文字参数匹配，不匹配可变参数默认值', () => {
    const schema: IEventBlockSchema = {
      type: 'pack.marker',
      label: '标记',
      params: [new TextParam('放入子块的内容可折叠'), new InputParam({ defaultValue: '我方' })],
    };

    expect(filterEventBlockSchemas([schema], '内容可折叠')).toHaveLength(1);
    expect(filterEventBlockSchemas([schema], '标记')).toHaveLength(1);
    expect(filterEventBlockSchemas([schema], 'pack.marker')).toHaveLength(1);
    expect(filterEventBlockSchemas([schema], '我方')).toHaveLength(0);
  });

  // 折叠标记块：说明文字与名称都能命中
  it('折叠标记块的说明文字与名称都能命中', () => {
    const foldMarker: IEventBlockSchema = {
      type: 'comment.foldMarker',
      label: '折叠标记',
      params: [
        new TextParam('放入子块的内容可折叠'),
        new TextParam('折叠标记名称'),
        new InputParam({ defaultValue: '' }),
      ],
    };

    expect(filterEventBlockSchemas([foldMarker], '折叠标记')).toEqual([foldMarker]);
    expect(filterEventBlockSchemas([foldMarker], '放入子块')).toEqual([foldMarker]);
  });

  // 搜索目标是纯文本：只拼接定义里的字段，不读任何事件数据
  it('收集搜索文本只包含定义里的名称与文字', () => {
    const schema: IEventBlockSchema = {
      type: 'pack.only',
      label: '只读',
      keywords: ['readonly'],
      params: [new TextParam('固定说明'), new InputParam({ defaultValue: '运行时值' })],
    };
    const text = collectEventSearchText(schema);

    expect(text).toContain('只读');
    expect(text).toContain('pack.only');
    expect(text).toContain('readonly');
    expect(text).toContain('固定说明');
    expect(text).not.toContain('运行时值');
  });
});

describe('积木搜索分组', () => {
  it('内置分类在前、注入分类随后、缺失分类归其他', () => {
    const schemas: readonly IEventBlockSchema[] = [
      ...EVENT_TEST_SCHEMAS,
      { type: 'pack.extra', label: '扩展块', category: '扩展' },
      { type: 'pack.orphan', label: '无分类块' },
    ];
    const groups = groupEventSearchItems(schemas, '');

    expect(groups.map((group) => group.key)).toEqual([...EVENT_BUILTIN_CATEGORIES, '扩展', '其他']);
  });

  it('结果项带类型 id、名称与分类', () => {
    const groups = groupEventSearchItems([...EVENT_TEST_SCHEMAS, { type: 'pack.orphan', label: '无分类块' }], '');

    expect(groups[0]).toMatchObject({ key: '流程', label: '流程' });
    expect(groups[0].items[0]).toEqual({ type: 'control.if', label: '条件', category: '流程' });
    expect(groups[groups.length - 1].items).toEqual([{ type: 'pack.orphan', label: '无分类块', category: null }]);
  });

  it('过滤后空分类不出现', () => {
    const groups = groupEventSearchItems(EVENT_TEST_SCHEMAS, '文本');

    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe('数据');
    expect(groups[0].items.map((item) => item.type)).toEqual(['data.text']);
  });
});

describe('积木搜索高亮', () => {
  it('中文标签切成命中与未命中片段', () => {
    expect(highlightEventSearchLabel('条件', '件')).toEqual([
      { text: '条', matched: false },
      { text: '件', matched: true },
    ]);
  });

  it('英文匹配保留原文大小写', () => {
    expect(highlightEventSearchLabel('Control If', 'control')).toEqual([
      { text: 'Control', matched: true },
      { text: ' If', matched: false },
    ]);
  });

  it('空查询返回整段未命中片段', () => {
    expect(highlightEventSearchLabel('文本', '')).toEqual([{ text: '文本', matched: false }]);
  });

  it('未命中时整段返回', () => {
    expect(highlightEventSearchLabel('文本', '循环')).toEqual([{ text: '文本', matched: false }]);
  });
});

describe('积木搜索插入锚点', () => {
  it('选中行之后同子块插入，bodyId 是参数数组下标', () => {
    const rows = flattenEventTree(anchorTree());

    expect(resolveEventInsertAnchor(rows, '0.0', EventSearchAnchorKind.AfterRow)).toMatchObject({
      parentPath: '0',
      bodyId: '1',
      index: 1,
    });
  });

  it('无选中时追加根末尾', () => {
    const rows = flattenEventTree(anchorTree());

    expect(resolveEventInsertAnchor(rows, null, EventSearchAnchorKind.AfterRow)).toMatchObject({
      parentPath: null,
      bodyId: null,
      index: 2,
    });
  });

  it('选中路径失效时追加根末尾', () => {
    const rows = flattenEventTree(anchorTree());

    expect(resolveEventInsertAnchor(rows, '9.9', EventSearchAnchorKind.AfterRow)).toMatchObject({
      parentPath: null,
      bodyId: null,
      index: 2,
    });
  });

  it('子块末尾优先选空子块', () => {
    const rows = flattenEventTree(anchorTree());

    expect(resolveEventInsertAnchor(rows, null, EventSearchAnchorKind.BodyEnd, '0')).toMatchObject({
      parentPath: '0',
      bodyId: '2',
      index: 0,
    });
  });

  it('子块都非空时追加最后一个子块', () => {
    const rows = flattenEventTree([createIfBlock([createTextBlock('a')], [createTextBlock('b')])]);

    expect(resolveEventInsertAnchor(rows, null, EventSearchAnchorKind.BodyEnd, '0')).toMatchObject({
      parentPath: '0',
      bodyId: '2',
      index: 1,
    });
  });

  it('叶子块没有子块时返回 null', () => {
    const rows = flattenEventTree(anchorTree());

    expect(resolveEventInsertAnchor(rows, null, EventSearchAnchorKind.BodyEnd, '0.0')).toBeNull();
  });
});

describe('积木搜索弹层', () => {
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

  it('下方向键移动高亮后回车插入', () => {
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

    fireEvent.keyDown(screen.getByTestId('event-block-search-input'), { key: 'ArrowDown' });
    fireEvent.keyDown(screen.getByTestId('event-block-search-input'), { key: 'Enter' });

    expect(onPick).toHaveBeenCalledWith('control.loop');
  });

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
});
