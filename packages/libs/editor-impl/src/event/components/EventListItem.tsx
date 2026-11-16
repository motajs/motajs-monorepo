import { ReactElement } from 'react';
import { EVENT_INTERNAL_ID_PREFIX } from '../constants';
import { IEventListItemProps } from '../types';

// 事件列表行：内部锁 / 事件 id / 触发器标签 / 行尾删除按钮。
// 行自己不改模型、不判断脏：点击只上报打开，垃圾桶只上报「请求删除」。

/**
 * 渲染垃圾桶图标
 * @returns 16px 内联 SVG
 */
function createDeleteIcon(): ReactElement {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M3 4h10M6 4V2.5h4V4M4.5 4l.5 9h6l.5-9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.5 6.5v4M9.5 6.5v4" strokeLinecap="round" />
    </svg>
  );
}

/**
 * 渲染锁图标：标记内部事件
 * @returns 16px 内联 SVG
 */
function createLockIcon(): ReactElement {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <rect x="3.5" y="7" width="9" height="6" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * 事件列表行
 * @param props 该行的元信息与打开 / 删除回调
 * @returns 列表行元素
 */
export function EventListItem(props: IEventListItemProps): ReactElement {
  const internal = props.meta.id.startsWith(EVENT_INTERNAL_ID_PREFIX);
  const deleteTitle = internal ? '内部事件不能删除。' : `删除事件「${props.meta.id}」`;

  return (
    <div
      className="eevent-list-row"
      id={`event-list-item-${props.meta.id}`}
      data-test-id={`event-list-item-${props.meta.id}`}
      role="button"
      tabIndex={0}
      aria-current={props.selected ? 'true' : undefined}
      title={props.meta.id}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        minHeight: 28,
        padding: '0 8px',
        background: props.selected ? 'var(--editor-selected, rgba(22, 119, 255, 0.12))' : undefined,
        overflow: 'hidden',
      }}
      onClick={(): void => props.onOpen(props.meta.id)}
      onKeyDown={(event): void => {
        if (event.key !== 'Enter') return;

        event.preventDefault();
        props.onOpen(props.meta.id);
      }}
    >
      {internal ? <span className="eevent-list-lock">{createLockIcon()}</span> : null}
      <span
        className="eevent-list-id"
        title={props.meta.id}
        style={{
          fontFamily: 'monospace',
          fontSize: 13,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {props.meta.id}
      </span>
      {internal ? (
        <span className="eevent-tag" data-test-id={`event-tag-${props.meta.id}`}>
          内部
        </span>
      ) : null}
      <span
        className="eevent-list-trigger"
        title={props.meta.trigger}
        style={{
          marginLeft: 'auto',
          fontSize: 12,
          color: '#8c8c8c',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {props.meta.trigger}
      </span>
      <button
        type="button"
        className="eevent-list-delete"
        data-test-id={`event-delete-${props.meta.id}`}
        aria-label="删除事件"
        title={deleteTitle}
        disabled={internal}
        style={{ display: 'inline-flex', alignItems: 'center', border: 'none', background: 'transparent', padding: 0 }}
        onClick={(event): void => {
          event.stopPropagation();
          props.onRequestDelete(props.meta.id);
        }}
      >
        {createDeleteIcon()}
      </button>
    </div>
  );
}
