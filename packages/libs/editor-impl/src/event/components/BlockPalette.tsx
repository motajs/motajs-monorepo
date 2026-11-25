import { Segmented } from 'antd';
import { KeyboardEvent, ReactElement, useState } from 'react';
import { EVENT_PALETTE_DISPLAY_DEFAULT, EVENT_PALETTE_GROUP_CLASS, EVENT_SIDEBAR_WIDTH } from '../constants';
import { groupEventSearchItems, highlightEventSearchLabel } from '../model/search';
import { EventPaletteDisplayMode, IBlockPaletteProps, IEventSearchGroup, IEventSearchItem } from '../types';
import { BlockPalettePreview } from './BlockPalettePreview';

// 积木调色板：顶部搜索框、按分类分组、分组可折叠且可同时展开多个。
// 积木项既是拖拽源（按下指针交给编辑组件）也是「点一下进入待插入」的点击源；
// 分组顺序、过滤与高亮全部复用 model/search 的纯函数，本组件不读 store、不写模型。
// 分类底色只作用于调色板，与块 tone 无关；未登记分类一律落到兜底类。

/**
 * 把分类原字符串映射成分组底色类名；只做白名单自有属性查表，宿主串绝不进入选择器。
 * 必须用 `Object.hasOwn`：`constructor` / `__proto__` / `toString` 会沿原型链查到函数或对象，
 * 只写 `表[key] ?? 兜底` 会让它们绕过白名单并拼进 className。
 * @param key 分类原字符串（宿主注入的 `category`）
 * @returns 命中的底类名，未登记时返回兜底类名
 */
function resolvePaletteGroupClassName(key: string): string {
  return Object.hasOwn(EVENT_PALETTE_GROUP_CLASS, key)
    ? EVENT_PALETTE_GROUP_CLASS[key]
    : 'eevent-palette-group-default';
}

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
 * 把 Segmented 的数值 / 字符串值收窄回调色板显示模式
 * @param value Segmented 回调值
 * @returns 对应的显示模式；未知值回落到完整显示
 */
function toDisplayMode(value: string | number): EventPaletteDisplayMode {
  return value === EventPaletteDisplayMode.NameOnly ? EventPaletteDisplayMode.NameOnly : EventPaletteDisplayMode.Full;
}

/**
 * 积木调色板
 * @param props schema 快照、待插入类型、点选与拖拽源回调
 * @returns 调色板列元素
 */
export function BlockPalette(props: IBlockPaletteProps): ReactElement {
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>((): ReadonlySet<string> => new Set<string>());
  const display = props.display ?? EVENT_PALETTE_DISPLAY_DEFAULT;
  const previewWidth = props.width ?? EVENT_SIDEBAR_WIDTH;
  const schemaByType = new Map(props.schemas.map((schema) => [schema.type, schema]));
  const groups = groupEventSearchItems(props.schemas, query);

  // 显示模式由面板受控：切换只上报意图，偏好落盘由面板负责，本组件不读文件
  const handleDisplayChange = (mode: EventPaletteDisplayMode): void => {
    props.onDisplayChange?.(mode);
  };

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
    const schema = schemaByType.get(item.type);
    const fullDisplay = display === EventPaletteDisplayMode.Full;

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
        {fullDisplay && schema !== undefined ? (
          <BlockPalettePreview schema={schema} width={previewWidth} />
        ) : (
          renderHighlightedLabel(item.label, query)
        )}
      </div>
    );
  };

  const renderGroup = (group: IEventSearchGroup): ReactElement => {
    const folded = collapsed.has(group.key);

    return (
      <div
        key={group.key}
        className={`eevent-palette-group ${resolvePaletteGroupClassName(group.key)}`}
        data-test-id={`event-palette-group-${group.key}`}
      >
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
    <div className="eevent-palette" data-test-id="event-palette">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 8 }}>
        <input
          type="text"
          className="eevent-palette-search"
          data-test-id="event-palette-search"
          placeholder="搜索积木名称…"
          value={query}
          onChange={(event): void => setQuery(event.target.value)}
          style={{ margin: 0, flex: '1 1 auto', minWidth: 0 }}
        />
        <Segmented
          size="small"
          className="eevent-palette-display-toggle"
          data-test-id="event-palette-display-toggle"
          value={display}
          options={[
            { label: '完整显示', value: EventPaletteDisplayMode.Full },
            { label: '只显示名称', value: EventPaletteDisplayMode.NameOnly },
          ]}
          onChange={(value): void => handleDisplayChange(toDisplayMode(value))}
        />
      </div>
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
