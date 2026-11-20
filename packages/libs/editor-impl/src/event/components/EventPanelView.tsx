import '../event.css';
import { useStore } from '@tanstack/react-store';
import { ReactElement, useState } from 'react';
import { PanelCloseDialog } from '../../shared/panelDialogs';
import { EventDeleteDialog } from './EventDeleteDialog';
import { EventEditorView } from './EventEditorView';
import { EventSideBar } from './EventSideBar';
import { EventSwitchDialog } from './EventSwitchDialog';
import { EVENT_SIDEBAR_WIDTH } from '../constants';
import { EventSidebarView, IEventListProps, IEventPanelViewProps } from '../types';

// 专用事件面板根视图：左侧单侧栏（活动栏 + 事件列表 / 积木调色板）+ 右侧可复用编辑组件，外加删除 /
// 切换 / 关闭弹窗。工具栏、视图条与正文都归 EventEditorView；本文件只负责组合与把全部回调原样透传。

/**
 * 事件面板根视图
 * @param props 面板提供的 store 快照与全部用户动作回调
 * @returns 事件面板元素
 */
export function EventPanelView(props: IEventPanelViewProps): ReactElement {
  const state = useStore(props.store, (snapshot) => snapshot);
  const [sidebarView, setSidebarView] = useState<EventSidebarView>(EventSidebarView.Events);
  // 侧栏宽度只属于视图：不进面板快照、不进撤销、不落盘
  const [sidebarWidth, setSidebarWidth] = useState<number>(EVENT_SIDEBAR_WIDTH);
  const list: IEventListProps = {
    status: state.listStatus,
    events: state.events,
    currentEventId: state.currentEventId,
    create: state.create,
    onOpenEvent: props.onOpenEvent,
    onBeginCreate: (): void => props.onBeginCreate?.(),
    onChangeCreateInput: (text): void => props.onChangeCreateInput?.(text),
    onConfirmCreate: (): void => props.onConfirmCreate?.(),
    onCancelCreate: (): void => props.onCancelCreate?.(),
    onRequestDelete: (id): void => props.onRequestDelete?.(id),
    onRetry: (): void => props.onRetryList?.(),
  };

  return (
    <div
      className="eevent-panel"
      data-test-id="event-panel"
      role="region"
      aria-label="事件编辑器"
      tabIndex={-1}
      style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', overflow: 'hidden' }}
    >
      <div className="eevent-body" style={{ display: 'flex', flex: '1 1 auto', minHeight: 0, overflow: 'hidden' }}>
        <EventEditorView
          store={props.store}
          onSave={props.onSave}
          onParamChange={props.onParamChange}
          onSelectRow={props.onSelectRow}
          onValueChange={props.onValueChange}
          onPickPoint={props.onPickPoint}
          onPickAsset={props.onPickAsset}
          onOpenSearch={props.onOpenSearch}
          onSearchQueryChange={props.onSearchQueryChange}
          onCloseSearch={props.onCloseSearch}
          onInsertBlock={props.onInsertBlock}
          onMoveBlock={props.onMoveBlock}
          onMoveBlockTo={props.onMoveBlockTo}
          onInsertAt={props.onInsertAt}
          optionsProvider={props.optionsProvider}
          onDeleteBlock={props.onDeleteBlock}
          onSetTrigger={props.onSetTrigger}
          onResolveSwitch={props.onResolveSwitch}
          onResolveClose={props.onResolveClose}
          onTextChange={props.onTextChange}
          onApplyText={props.onApplyText}
          onRevertText={props.onRevertText}
          onCopyRealText={props.onCopyRealText}
          onRetryTranslate={props.onRetryTranslate}
          onSetViewMode={props.onSetViewMode}
          onRetryLoad={props.onRetryLoad}
          renderSidebar={(extras): ReactElement => (
            <EventSideBar
              view={sidebarView}
              onChangeView={(view): void => {
                if (view === sidebarView) return;

                // 待插入态只属于调色板视图：切走时清掉，否则看不见的类型会继续生效
                extras.onClearPending?.();
                setSidebarView(view);
              }}
              list={list}
              schemas={state.schemas}
              pendingType={extras.pendingType}
              onPick={extras.onPick}
              onDragItemPointerDown={extras.onDragItemPointerDown}
              width={sidebarWidth}
              onWidthChange={setSidebarWidth}
              onWidthCommit={setSidebarWidth}
            />
          )}
        />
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
