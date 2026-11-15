import { useStore } from '@tanstack/react-store';
import { Button, Spin } from 'antd';
import { ReactElement } from 'react';
import { PanelCloseDialog } from '../../shared/panelDialogs';
import { BlockSearchPopover } from './BlockSearchPopover';
import { BlockTree } from './BlockTree';
import { EventDeleteDialog } from './EventDeleteDialog';
import { EventList } from './EventList';
import { EventRealTextView } from './EventRealTextView';
import { EventSwitchDialog } from './EventSwitchDialog';
import { EventTextView } from './EventTextView';
import { EventToolbar } from './EventToolbar';
import {
  EventPanelStatus,
  EventSearchAnchorKind,
  EventViewMode,
  IEventPanelViewProps,
  IEventPanelViewState,
} from '../types';

// 事件面板根视图：工具栏 + 左侧事件列表 + 右侧正文（状态块或积木树）。
// 视图只按面板发布的 store 快照渲染，并把用户动作交回面板；根与工具栏 overflow:hidden，正文是唯一滚动容器。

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

  if (state.viewMode === EventViewMode.Neutral) {
    return (
      <EventTextView
        text={state.textDraft}
        error={state.textError}
        onChange={(text): void => props.onTextChange?.(text)}
        onApply={(): void => props.onApplyText?.()}
        onRevert={(): void => props.onRevertText?.()}
      />
    );
  }

  if (state.viewMode === EventViewMode.Real) {
    return (
      <EventRealTextView
        text={state.realText}
        error={state.realTextError}
        copyAvailable={props.onCopyRealText !== undefined}
        onCopy={(): Promise<boolean> => props.onCopyRealText?.() ?? Promise.resolve(false)}
        onRetry={(): void => props.onRetryTranslate?.()}
      />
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
        <EventList
          status={state.listStatus}
          events={state.events}
          currentEventId={state.currentEventId}
          create={state.create}
          onOpenEvent={props.onOpenEvent}
          onBeginCreate={(): void => props.onBeginCreate?.()}
          onChangeCreateInput={(text): void => props.onChangeCreateInput?.(text)}
          onConfirmCreate={(): void => props.onConfirmCreate?.()}
          onCancelCreate={(): void => props.onCancelCreate?.()}
          onRequestDelete={(id): void => props.onRequestDelete?.(id)}
          onRetry={(): void => props.onRetryList?.()}
        />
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
      {state.deleteDialog.open ? (
        <EventDeleteDialog
          state={state.deleteDialog}
          onConfirm={(): void => props.onConfirmDelete?.()}
          onCancel={(): void => props.onCancelDelete?.()}
        />
      ) : null}
      {state.switchDialog.open ? (
        <EventSwitchDialog state={state.switchDialog} onResolve={(choice): void => props.onResolveSwitch?.(choice)} />
      ) : null}
      {state.closeDialog.open ? (
        <PanelCloseDialog
          open
          saving={state.closeDialog.saving}
          onChoose={(choice): void => props.onResolveClose?.(choice)}
        />
      ) : null}
    </div>
  );
}
