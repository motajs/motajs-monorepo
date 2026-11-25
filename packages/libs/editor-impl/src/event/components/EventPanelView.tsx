import '../event.css';
import { useStore } from '@tanstack/react-store';
import { ReactElement, useRef, useState } from 'react';
import { PanelCloseDialog } from '../../shared/panelDialogs';
import { EventDeleteDialog } from './EventDeleteDialog';
import { EventEditorView } from './EventEditorView';
import { EventSideBar } from './EventSideBar';
import { EventSwitchDialog } from './EventSwitchDialog';
import { EVENT_SIDEBAR_WIDTH } from '../constants';
import { EventSidebarView, IEventDeleteZoneBounds, IEventListProps, IEventPanelViewProps } from '../types';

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
  // 视图区引用：删除区左右边界以它为准，因此活动栏不会被算进可删范围
  const viewAreaRef = useRef<HTMLDivElement | null>(null);

  // 把「侧栏现在是不是积木调色板」连同量到的视图区左右边界一起交给编辑组件；
  // 不是调色板视图时返回 null，整条删除区停用（拖到左侧一律取消）
  const resolveDeleteZoneBounds = (): IEventDeleteZoneBounds | null => {
    if (sidebarView !== EventSidebarView.Palette) return null;

    const area = viewAreaRef.current;

    if (area === null) return null;

    const rect = area.getBoundingClientRect();

    return { left: rect.left, right: rect.right };
  };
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
          onSelectSiblings={props.onSelectSiblings}
          onSelectToLayerEnd={props.onSelectToLayerEnd}
          onClearSelection={props.onClearSelection}
          onDeleteSelection={props.onDeleteSelection}
          onCopySelection={props.onCopySelection}
          onPaste={props.onPaste}
          onToggleCollapse={props.onToggleCollapse}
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
          onSetPaletteDisplay={props.onSetPaletteDisplay}
          onRetryLoad={props.onRetryLoad}
          paletteViewActive={sidebarView === EventSidebarView.Palette}
          getDeleteZoneBounds={resolveDeleteZoneBounds}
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
              paletteDisplay={state.paletteDisplay}
              onPaletteDisplayChange={props.onSetPaletteDisplay}
              onPick={extras.onPick}
              onDragItemPointerDown={extras.onDragItemPointerDown}
              width={sidebarWidth}
              onWidthChange={setSidebarWidth}
              onWidthCommit={setSidebarWidth}
              viewAreaRef={viewAreaRef}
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
