import { Input, Popover } from 'antd';
import { KeyboardEvent, ReactElement, useEffect, useState } from 'react';
import { highlightEventSearchLabel } from '../model/search';
import { IBlockSearchPopoverProps, IEventSearchGroup, IEventSearchItem } from '../types';

// 积木搜索弹层：顶部查询输入、按分类分组的结果、↑/↓ 选择、Enter 插入、Escape 关闭与空结果提示。
// 结果只由 props.groups 决定，命中关键字用 React 文本节点包 <mark>，从不拼 HTML。

/**
 * 把所有分组的条目按显示顺序压平，供方向键在跨分组范围内移动
 * @param groups 分组结果
 * @returns 压平后的结果项
 */
function flattenSearchItems(groups: readonly IEventSearchGroup[]): readonly IEventSearchItem[] {
  const items: IEventSearchItem[] = [];

  for (const group of groups) {
    for (const item of group.items) items.push(item);
  }

  return items;
}

/**
 * 把名称片段渲染成文本节点与 <mark>，保持纯 React 结构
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
 * 积木搜索弹层
 * @param props 弹层开关、查询、分组结果、插入锚点与变更回调
 * @returns 搜索弹层元素
 */
export function BlockSearchPopover(props: IBlockSearchPopoverProps): ReactElement {
  const [activeIndex, setActiveIndex] = useState(0);
  const items = flattenSearchItems(props.groups);
  const indexOfItem = new Map<IEventSearchItem, number>();

  items.forEach((item, index): void => {
    indexOfItem.set(item, index);
  });

  // 查询或结果变化后把高亮移回第一条，避免索引落在已消失的项上
  useEffect((): void => {
    setActiveIndex(0);
  }, [props.query, props.groups]);

  // 方向键移动高亮、Enter 插入当前项、Escape 关闭
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();

      if (items.length > 0) setActiveIndex((current) => (current + 1) % items.length);

      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();

      if (items.length > 0) setActiveIndex((current) => (current - 1 + items.length) % items.length);

      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();

      const item = items[activeIndex] ?? items[0];

      if (item !== undefined) props.onPick(item.type);

      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      props.onClose();
    }
  };

  const content = (
    <div className="eevent-search" data-test-id="event-block-search-popover" style={{ width: 320, padding: 8 }}>
      <Input
        size="small"
        autoFocus
        placeholder="搜索积木…"
        data-test-id="event-block-search-input"
        value={props.query}
        onChange={(event): void => props.onQueryChange(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <div className="eevent-search-results" style={{ marginTop: 8, maxHeight: 312, overflow: 'auto' }}>
        {items.length === 0 ? (
          <div
            className="eevent-search-empty"
            data-test-id="event-block-search-empty"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 96,
              fontSize: 12,
              opacity: 0.65,
            }}
          >
            没有匹配的积木。
          </div>
        ) : (
          props.groups.map((group): ReactElement => (
            <div key={group.key} className="eevent-search-group">
              <div className="eevent-search-group-label" style={{ padding: '4px 0', fontSize: 12, opacity: 0.65 }}>
                {group.label}
              </div>
              {group.items.map((item): ReactElement => {
                const index = indexOfItem.get(item) ?? 0;
                const active = index === activeIndex;

                return (
                  <div
                    key={item.type}
                    className="eevent-search-item"
                    data-test-id={`event-block-search-item-${item.type}`}
                    role="option"
                    aria-selected={active}
                    onMouseEnter={(): void => setActiveIndex(index)}
                    onClick={(): void => props.onPick(item.type)}
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: 6,
                      padding: '4px 6px',
                      borderRadius: 4,
                      cursor: 'pointer',
                      background: active ? 'var(--editor-selected, rgba(22, 119, 255, 0.12))' : undefined,
                    }}
                  >
                    <span className="eevent-search-name" style={{ fontSize: 13 }}>
                      {renderHighlightedLabel(item.label, props.query)}
                    </span>
                    <span
                      className="eevent-search-type"
                      style={{ fontFamily: 'monospace', fontSize: 12, opacity: 0.65 }}
                    >
                      {renderHighlightedLabel(item.type, props.query)}
                    </span>
                    {item.category === null ? null : (
                      <span className="eevent-search-category" style={{ fontSize: 12, opacity: 0.65 }}>
                        {item.category}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <Popover
      open={props.open}
      trigger="click"
      placement="bottomLeft"
      content={content}
      onOpenChange={(nextOpen): void => {
        if (!nextOpen) props.onClose();
      }}
    >
      <span
        className="eevent-search-anchor"
        data-test-id="event-block-search-anchor"
        aria-hidden="true"
        style={{ display: 'inline-block', width: 0, height: 0 }}
      />
    </Popover>
  );
}
