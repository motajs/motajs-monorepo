import { Button, Spin } from 'antd';
import { KeyboardEvent, ReactElement } from 'react';
import { EVENT_INTERNAL_ID_PREFIX } from '../constants';
import { EventPanelStatus, IEventListProps, IEventMeta } from '../types';
import { EventCreateRow } from './EventCreateRow';
import { EventListItem } from './EventListItem';

// 事件列表侧栏：32px 页头（「事件」+ 新建按钮）+ 新建内联输入 + 四态主体。
// 列表只按 `props.status`（来自 `listStatus`）渲染，自己不读端口、不算分组规则之外的任何东西。

/**
 * 按渲染顺序收集事件 id：自定义在前、内部在后
 * @param events 事件快照
 * @returns 有序事件 id
 */
function collectEventIds(events: readonly IEventMeta[]): string[] {
  const custom = events.filter((event) => !event.isInternal);
  const internal = events.filter((event) => event.isInternal);

  return [...custom, ...internal].map((event) => event.id);
}

/**
 * 取当前事件的前一个 / 后一个事件 id
 * @param ids 有序事件 id
 * @param currentId 当前事件 id
 * @param delta -1 取前一个，1 取后一个
 * @returns 相邻事件 id；越界或当前 id 不在列表时为 null
 */
function resolveAdjacentEventId(ids: readonly string[], currentId: string | null, delta: number): string | null {
  if (currentId === null) return null;

  const index = ids.indexOf(currentId);

  if (index < 0) return null;

  const next = index + delta;

  if (next < 0 || next >= ids.length) return null;

  return ids[next];
}

/**
 * 渲染列表加载态
 * @returns 加载态元素
 */
function renderLoading(): ReactElement {
  return (
    <div className="eevent-state" data-test-id="event-list-loading" aria-busy="true">
      <Spin size="small" />
      <span>正在加载事件…</span>
    </div>
  );
}

/**
 * 渲染列表读取失败态
 * @param onRetry 列表重试；未提供时不渲染重试按钮
 * @returns 失败态元素
 */
function renderError(onRetry: (() => void) | undefined): ReactElement {
  return (
    <div className="eevent-state" data-test-id="event-list-error">
      <div className="eevent-state-title">事件列表读取失败</div>
      {onRetry === undefined ? null : (
        <Button size="small" autoInsertSpace={false} data-test-id="event-list-retry" onClick={onRetry}>
          重试
        </Button>
      )}
    </div>
  );
}

/**
 * 渲染空列表态
 * @returns 空态元素
 */
function renderEmpty(): ReactElement {
  return (
    <div className="eevent-state" data-test-id="event-list-empty">
      <div className="eevent-state-title">还没有任何事件</div>
      <div className="eevent-state-label">点击上方的 + 新建第一个事件。</div>
    </div>
  );
}

/**
 * 渲染一个分组：空分组不渲染标题
 * @param key 分组键，用于 test id 与 React key
 * @param label 分组标题
 * @param events 分组内的事件
 * @param props 列表 props
 * @returns 分组元素；分组为空时为 null
 */
function renderGroup(
  key: 'custom' | 'internal',
  label: string,
  events: readonly IEventMeta[],
  props: IEventListProps,
): ReactElement | null {
  if (events.length === 0) return null;

  return (
    <div key={key} className={`eevent-list-group eevent-list-group-${key}`} data-test-id={`event-list-group-${key}`}>
      <div className="eevent-list-group-title" style={{ fontSize: 12, color: '#8c8c8c', padding: '4px 8px' }}>
        {label}
      </div>
      {events.map((event): ReactElement => (
        <EventListItem
          key={event.id}
          meta={event}
          selected={props.currentEventId === event.id}
          onOpen={props.onOpenEvent}
          onRequestDelete={props.onRequestDelete}
        />
      ))}
    </div>
  );
}

/**
 * 事件列表侧栏
 * @param props 列表读取态、事件快照与全部用户动作回调
 * @returns 事件列表元素
 */
export function EventList(props: IEventListProps): ReactElement {
  const events = props.events;
  const ids = collectEventIds(events);
  const custom = events.filter((event) => !event.isInternal);
  const internal = events.filter((event) => event.isInternal);
  const loading = props.status === EventPanelStatus.Loading;
  const failed = props.status === EventPanelStatus.Error;

  const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Enter') {
      const current = props.currentEventId;

      if (event.target !== event.currentTarget || current === null) return;

      event.preventDefault();
      props.onOpenEvent(current);

      return;
    }

    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown' && event.key !== 'Delete') return;

    event.preventDefault();

    if (event.key === 'Delete') {
      const current = props.currentEventId;

      if (current === null || current.startsWith(EVENT_INTERNAL_ID_PREFIX)) return;

      props.onRequestDelete(current);

      return;
    }

    const adjacent = resolveAdjacentEventId(ids, props.currentEventId, event.key === 'ArrowUp' ? -1 : 1);

    if (adjacent === null) return;

    props.onOpenEvent(adjacent);
  };

  return (
    <div
      className="eevent-side"
      data-test-id="event-side"
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: '0 0 220px',
        overflow: 'hidden',
        borderRight: '1px solid var(--editor-border, #d0d7de)',
      }}
    >
      <div
        className="eevent-side-header"
        style={{ display: 'flex', alignItems: 'center', gap: 8, height: 32, flex: '0 0 32px', padding: '0 8px' }}
      >
        <span className="eevent-side-title" style={{ fontSize: 14, fontWeight: 600 }}>
          事件
        </span>
        <span style={{ flex: '1 1 auto' }} />
        <Button
          size="small"
          autoInsertSpace={false}
          aria-label="新建事件"
          title="新建事件"
          data-test-id="event-create"
          style={{ width: 24, height: 24, padding: 0 }}
          onClick={props.onBeginCreate}
        >
          +
        </Button>
      </div>
      {props.create.open ? (
        <EventCreateRow
          state={props.create}
          onChangeInput={props.onChangeCreateInput}
          onConfirm={props.onConfirmCreate}
          onCancel={props.onCancelCreate}
        />
      ) : null}
      {loading ? renderLoading() : null}
      {failed ? renderError(props.onRetry) : null}
      {!loading && !failed && props.events.length === 0 ? renderEmpty() : null}
      {!loading && !failed && props.events.length > 0 ? (
        <div
          className="eevent-list"
          data-test-id="event-list"
          tabIndex={0}
          aria-label="事件列表"
          aria-activedescendant={
            props.currentEventId === null ? undefined : `event-list-item-${props.currentEventId}`
          }
          onKeyDown={handleListKeyDown}
          style={{ flex: '1 1 auto', minHeight: 0, overflow: 'auto' }}
        >
          {renderGroup('custom', '自定义', custom, props)}
          {renderGroup('internal', '内部', internal, props)}
        </div>
      ) : null}
    </div>
  );
}
