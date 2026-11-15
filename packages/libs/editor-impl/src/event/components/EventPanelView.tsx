import { useStore } from '@tanstack/react-store';
import { Button, Spin } from 'antd';
import { ReactElement } from 'react';
import { BlockSearchPopover } from './BlockSearchPopover';
import { BlockTree } from './BlockTree';
import { EventToolbar } from './EventToolbar';
import { EventPanelStatus, EventSearchAnchorKind, IEventPanelViewProps, IEventPanelViewState } from '../types';

// 事件面板根视图：工具栏 + 左侧事件列表 + 右侧正文（状态块或积木树）。
// 视图只按面板发布的 store 快照渲染，并把用户动作交回面板；根与工具栏 overflow:hidden，正文是唯一滚动容器。

/**
 * 渲染左侧事件列表：独立按 `listStatus` 显示加载 / 读取失败 / 空列表 / 就绪四态
 * @param state 面板视图快照
 * @param props 面板提供的打开事件回调
 * @returns 事件列表元素
 */
function renderEventList(state: IEventPanelViewState, props: IEventPanelViewProps): ReactElement {
  if (state.listStatus === EventPanelStatus.Loading) {
    return (
      <div className="eevent-list-state" data-test-id="event-list-loading" aria-busy="true">
        <Spin size="small" />
        <span>正在加载事件…</span>
      </div>
    );
  }

  if (state.listStatus === EventPanelStatus.Error) {
    return (
      <div className="eevent-list-state" data-test-id="event-list-error">
        事件列表读取失败
      </div>
    );
  }

  if (state.events.length === 0) {
    return (
      <div className="eevent-list-state" data-test-id="event-list-empty">
        <div className="eevent-state-title">还没有任何事件</div>
        <div className="eevent-state-label">点击上方的 + 新建第一个事件。</div>
      </div>
    );
  }

  return (
    <div className="eevent-list" data-test-id="event-list" style={{ flex: '1 1 auto', minHeight: 0, overflow: 'auto' }}>
      {state.events.map((event): ReactElement => (
        <div
          key={event.id}
          className="eevent-list-row"
          data-test-id={`event-list-item-${event.id}`}
          role="button"
          tabIndex={0}
          aria-current={state.currentEventId === event.id ? 'true' : undefined}
          onClick={(): void => {
            props.onOpenEvent(event.id);
          }}
        >
          <span className="eevent-list-id" title={event.id}>
            {event.id}
          </span>
          <span className="eevent-list-trigger">{event.trigger}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * 渲染右侧正文：按正文 `status` 显示读取中 / 读取失败 / 未选择事件 / 积木树
 * @param state 面板视图快照
 * @param props 面板提供的参数提交、行选中与重试回调
 * @returns 正文元素
 */
function renderEventMain(state: IEventPanelViewState, props: IEventPanelViewProps): ReactElement {
  if (state.status === EventPanelStatus.Loading) {
    return (
      <div className="eevent-state" data-test-id="event-loading" aria-busy="true">
        <Spin size="small" />
        <div className="eevent-state-label">正在读取事件…</div>
      </div>
    );
  }

  if (state.status === EventPanelStatus.Error) {
    return (
      <div className="eevent-state" data-test-id="event-error">
        <div className="eevent-state-title">事件读取失败</div>
        <div className="eevent-state-label">{state.notice ?? '请稍后重试，或选择其他事件。'}</div>
        <Button
          size="small"
          autoInsertSpace={false}
          data-test-id="event-retry"
          onClick={(): void => props.onRetryLoad?.()}
        >
          重试
        </Button>
      </div>
    );
  }

  if (state.currentEventId === null) {
    return (
      <div className="eevent-state" data-test-id="event-empty">
        <div className="eevent-state-title">尚未选择事件</div>
        <div className="eevent-state-label">从左侧选择一个事件开始编辑。</div>
      </div>
    );
  }

  return (
    <BlockTree
      rows={state.rows}
      schemas={state.schemas}
      events={state.events}
      selectedPath={state.selectedPath}
      onParamChange={props.onParamChange}
      onSelectRow={props.onSelectRow}
      onValueChange={props.onValueChange}
      onPickPoint={props.onPickPoint}
      onPickAsset={props.onPickAsset}
      onOpenSearch={props.onOpenSearch}
      onMoveBlock={props.onMoveBlock}
    />
  );
}

/**
 * 事件面板根视图
 * @param props 面板提供的 store 快照与全部用户动作回调
 * @returns 事件面板元素
 */
export function EventPanelView(props: IEventPanelViewProps): ReactElement {
  const state = useStore(props.store, (snapshot) => snapshot);

  return (
    <div
      className="eevent-panel"
      data-test-id="event-panel"
      role="region"
      aria-label="事件编辑器"
      tabIndex={-1}
      style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', overflow: 'hidden' }}
    >
      <div
        className="eevent-toolbar-row"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          height: 32,
          flex: '0 0 32px',
          padding: '0 8px',
          overflow: 'hidden',
          borderBottom: '1px solid var(--editor-border, #d0d7de)',
        }}
      >
        <EventToolbar
          id={state.currentEventId}
          trigger={state.trigger}
          triggerOptions={state.triggerOptions}
          triggerCatalogAvailable={state.triggerCatalogAvailable}
          readonly={state.readonly}
          dirty={state.dirty}
          saving={state.saving}
          onSetTrigger={(trigger): void => props.onSetTrigger?.(trigger)}
          onSave={props.onSave}
        />
        <Button
          size="small"
          autoInsertSpace={false}
          data-test-id="event-block-search"
          disabled={props.onOpenSearch === undefined}
          title={props.onOpenSearch === undefined ? '搜索能力尚未接入。' : undefined}
          onClick={(): void =>
            props.onOpenSearch?.({
              kind: EventSearchAnchorKind.AfterRow,
              targetPath: state.selectedPath,
            })
          }
        >
          搜索积木
        </Button>
        {state.search.open ? (
          <BlockSearchPopover
            open
            query={state.search.query}
            groups={state.search.groups}
            anchor={state.search.anchor}
            onQueryChange={(text): void => props.onSearchQueryChange?.(text)}
            onPick={(type): void => props.onInsertBlock?.(type)}
            onClose={(): void => props.onCloseSearch?.()}
          />
        ) : null}
      </div>
      <div className="eevent-notice" data-test-id="event-notice" style={{ minHeight: 24, overflow: 'hidden' }}>
        {state.notice ?? ''}
      </div>
      <div className="eevent-body" style={{ display: 'flex', flex: '1 1 auto', minHeight: 0, overflow: 'hidden' }}>
        <div
          className="eevent-side"
          data-test-id="event-side"
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: '0 0 220px',
            minWidth: 0,
            overflow: 'hidden',
            borderRight: '1px solid var(--editor-border, #d0d7de)',
          }}
        >
          {renderEventList(state, props)}
        </div>
        <div
          className="eevent-main"
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: '1 1 auto',
            minWidth: 0,
            minHeight: 0,
            overflow: 'hidden',
          }}
        >
          {renderEventMain(state, props)}
        </div>
      </div>
    </div>
  );
}
