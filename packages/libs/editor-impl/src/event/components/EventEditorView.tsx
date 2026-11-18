import { useStore } from '@tanstack/react-store';
import { Button, Segmented, Spin } from 'antd';
import { ReactElement } from 'react';
import { BlockSearchPopover } from './BlockSearchPopover';
import { BlockTree } from './BlockTree';
import { EventRealTextView } from './EventRealTextView';
import { EventStatusBlock } from './EventStatusBlock';
import { EventTextView } from './EventTextView';
import { EventToolbar } from './EventToolbar';
import {
  EventPanelStatus,
  EventSearchAnchorKind,
  EventViewMode,
  IEventEditorViewProps,
  IEventPanelViewState,
} from '../types';

// 可复用的事件编辑组件：工具栏 + 视图条 + 内容区，不含左侧事件列表。
// 事件集读写、列表与弹窗都归专用面板；这里只按 store 快照渲染并把用户动作交回面板。

/**
 * 不提供回调时的空实现
 */
function noop(): void {}

/** 正文读取失败通知的标题前缀；状态块已有同名标题，原因里要去掉它避免重复 */
const EVENT_LOAD_ERROR_PREFIX = '事件读取失败：';

/** 正文读取失败原因的兜底文案 */
const EVENT_LOAD_ERROR_FALLBACK = '请稍后重试，或选择其他事件。';

/**
 * 去掉正文读取失败通知开头的标题前缀，保留后面的原因与重试后缀
 * @param text 通知行里的完整错误文案
 * @returns 去掉标题前缀后的原因
 */
function stripEventLoadErrorPrefix(text: string): string {
  if (!text.startsWith(EVENT_LOAD_ERROR_PREFIX)) return text;

  return text.slice(EVENT_LOAD_ERROR_PREFIX.length);
}

/**
 * 把 Segmented 的数值 / 字符串值收窄回三态视图枚举
 * @param value Segmented 回调值
 * @returns 对应的视图模式；未知值回落到积木视图
 */
function toViewMode(value: string | number): EventViewMode {
  if (value === EventViewMode.Neutral) return EventViewMode.Neutral;
  if (value === EventViewMode.Real) return EventViewMode.Real;

  return EventViewMode.Blocks;
}

/**
 * 渲染右侧正文：按正文 `status` 与当前视图显示读取中 / 读取失败 / 未选择 / 文本 / 积木树
 * @param state 面板视图快照
 * @param props 编辑组件提供的全部回调与外部快照
 * @returns 正文元素
 */
function renderContent(state: IEventPanelViewState, props: IEventEditorViewProps): ReactElement {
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
      <EventStatusBlock
        testId="event-error"
        heading="事件读取失败"
        reason={stripEventLoadErrorPrefix(state.notice ?? '') || EVENT_LOAD_ERROR_FALLBACK}
        onRetry={props.onRetryLoad}
      />
    );
  }

  if (state.currentEventId === null) {
    return (
      <div className="eevent-state" data-test-id="event-empty">
        <div className="eevent-state-title">尚未选择事件</div>
        <div className="eevent-state-label">在左侧选择一个事件，或点击上方的 + 创建。</div>
      </div>
    );
  }

  if (state.viewMode === EventViewMode.Neutral) {
    return (
      <EventTextView
        text={state.textDraft}
        error={state.textError}
        onChange={props.onTextChange ?? noop}
        onApply={props.onApplyText ?? noop}
        onRevert={props.onRevertText ?? noop}
      />
    );
  }

  if (state.viewMode === EventViewMode.Real) {
    return (
      <EventRealTextView
        text={state.realText}
        error={state.realTextError}
        copyAvailable={props.onCopyRealText !== undefined}
        onCopy={props.onCopyRealText ?? ((): Promise<boolean> => Promise.resolve(false))}
        onRetry={props.onRetryTranslate ?? noop}
      />
    );
  }

  return (
    <BlockTree
      rows={props.rows ?? state.rows}
      schemas={props.schemas ?? state.schemas}
      events={state.events}
      selectedPath={state.selectedPath}
      onParamChange={props.onParamChange}
      onSelectRow={props.onSelectRow}
      onValueChange={props.onValueChange}
      onPickPoint={props.onPickPoint}
      onPickAsset={props.onPickAsset}
      onOpenSearch={props.onOpenSearch}
      onMoveBlock={props.onMoveBlock}
      onMoveBlockTo={props.onMoveBlockTo}
      onInsertAt={props.onInsertAt}
      optionsProvider={props.optionsProvider}
      onDeleteBlock={props.onDeleteBlock}
    />
  );
}

/**
 * 可复用的事件编辑组件
 * @param props 面板 store 快照、外部快照与全部用户动作回调
 * @returns 工具栏 + 视图条 + 内容区
 */
export function EventEditorView(props: IEventEditorViewProps): ReactElement {
  const state = useStore(props.store, (snapshot) => snapshot);

  return (
    <div
      className="eevent-main"
      data-test-id="event-main"
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: '1 1 auto',
        minWidth: 0,
        minHeight: 0,
        overflow: 'hidden',
      }}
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
          textError={state.textError}
          dirty={state.dirty}
          saving={state.saving}
          onSetTrigger={props.onSetTrigger ?? noop}
          onSave={props.onSave}
        />
      </div>
      <div className="eevent-notice" data-test-id="event-notice" style={{ minHeight: 24, overflow: 'hidden' }}>
        {state.notice ?? ''}
      </div>
      <div
        className="eevent-viewbar"
        data-test-id="event-viewbar"
        style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px' }}
      >
        <span className="eevent-view-toggle" data-test-id="event-view-toggle" style={{ display: 'inline-flex' }}>
          <Segmented
            size="small"
            value={state.viewMode}
            options={[
              { label: '积木', value: EventViewMode.Blocks },
              { label: '中立结构', value: EventViewMode.Neutral },
              { label: '真实格式', value: EventViewMode.Real },
            ]}
            onChange={(value): void => props.onSetViewMode?.(toViewMode(value))}
          />
        </span>
        <span style={{ flex: '1 1 auto' }} />
        {state.viewMode === EventViewMode.Blocks ? (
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
        ) : null}
        {state.viewMode === EventViewMode.Blocks && state.search.open ? (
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
      <div
        className="eevent-content"
        style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0, overflow: 'hidden' }}
      >
        {renderContent(state, props)}
      </div>
    </div>
  );
}
