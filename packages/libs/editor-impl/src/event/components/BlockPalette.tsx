import { KeyboardEvent, PointerEvent, ReactElement, useState } from 'react';
import { EVENT_PALETTE_WIDTH } from '../constants';
import { groupEventSearchItems, highlightEventSearchLabel } from '../model/search';
import { IBlockPaletteProps, IEventSearchGroup, IEventSearchItem } from '../types';

// 积木调色板：顶部搜索框、按分类分组、分组可折叠且可同时展开多个。
// 积木项既是拖拽源（按下指针交给编辑组件）也是「点一下进入待插入」的点击源；
// 分组顺序、过滤与高亮全部复用 model/search 的纯函数，本组件不读 store、不写模型。

/**
 * 把名称片段渲染成文本节点与 <mark>，保持纯 React 结构，绝不拼 HTML
 * @param label 原始标签
 * @param query 搜索查询串
 * @returns 片段元素数组
 */
function renderHighlightedLabel(label: string, query: string): readonly ReactElement[] {
  return highlightEventSearchLabel(label, query).map((fragment, index): ReactElement => {
    if (fragment.matched) {
      return (
        <mark
          key={index}
          style={{ background: 'var(--editor-accent-weak, rgba(22, 119, 255, 0.2))', color: 'inherit' }}
        >
          {fragment.text}
        </mark>
      );
    }

    return <span key={index}>{fragment.text}</span>;
  });
}

/**
 * 积木调色板
 * @param props schema 快照、待插入类型、点选与拖拽源回调
 * @returns 调色板列元素
 */
export function BlockPalette(props: IBlockPaletteProps): ReactElement {
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>((): ReadonlySet<string> => new Set<string>());
  const groups = groupEventSearchItems(props.schemas, query);

  // 折叠只影响渲染：可同时收起多个分类，集合是会话态，不持久化、不进撤销
  const toggleGroup = (key: string): void => {
    setCollapsed((previous): ReadonlySet<string> => {
      const next = new Set(previous);

      if (next.has(key)) next.delete(key);
      else next.add(key);

      return next;
    });
  };

  // 键盘等价于点击：Enter / Space 都进入或退出待插入态
  const handleItemKeyDown = (event: KeyboardEvent<HTMLElement>, item: IEventSearchItem): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;

    event.preventDefault();
    props.onPick(item.type);
  };

  const renderItem = (item: IEventSearchItem): ReactElement => {
    const pending = props.pendingType === item.type;
    const className = pending ? 'eevent-palette-item eevent-palette-item-pending' : 'eevent-palette-item';

    return (
      <div
        key={item.type}
        className={className}
        data-test-id={`event-palette-item-${item.type}`}
        role="button"
        tabIndex={0}
        aria-pressed={pending ? true : undefined}
        onClick={(): void => props.onPick(item.type)}
        onPointerDown={(event): void => props.onDragItemPointerDown?.(event, item.type)}
        onKeyDown={(event): void => handleItemKeyDown(event, item)}
      >
        {renderHighlightedLabel(item.label, query)}
      </div>
    );
  };

  const renderGroup = (group: IEventSearchGroup): ReactElement => {
    const folded = collapsed.has(group.key);

    return (
      <div key={group.key} className="eevent-palette-group" data-test-id={`event-palette-group-${group.key}`}>
        <button
          type="button"
          className="eevent-palette-group-label"
          data-test-id={`event-palette-toggle-${group.key}`}
          aria-expanded={!folded}
          onClick={(): void => toggleGroup(group.key)}
        >
          {folded ? '▸ ' : '▾ '}
          {group.label}
        </button>
        {folded ? null : group.items.map(renderItem)}
      </div>
    );
  };

  const empty = groups.every((group): boolean => group.items.length === 0);

  return (
    <div className="eevent-palette" data-test-id="event-palette" style={{ width: EVENT_PALETTE_WIDTH }}>
      <input
        type="text"
        className="eevent-palette-search"
        data-test-id="event-palette-search"
        placeholder="搜索积木名称…"
        value={query}
        onChange={(event): void => setQuery(event.target.value)}
      />
      <div className="eevent-palette-groups" data-test-id="event-palette-groups">
        {empty ? (
          <div className="eevent-palette-empty" data-test-id="event-palette-empty">
            没有匹配的积木。
          </div>
        ) : (
          groups.map(renderGroup)
        )}
      </div>
    </div>
  );
}
