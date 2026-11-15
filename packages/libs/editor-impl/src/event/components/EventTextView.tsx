import { Button, Input } from 'antd';
import { KeyboardEvent, ReactElement } from 'react';
import { IEventTextViewProps } from '../types';

// 中立结构可编辑文本视图：顶部错误条与「应用到积木 / 还原文本」，下方是全高文本框。
// 文本域内 Ctrl/Cmd+Z、Shift+Z、Ctrl/Cmd+Y 只停止冒泡，交给原生撤销，避免外壳撤销整棵树。

/**
 * 判断按键是否是文本域内应走原生撤销 / 重做的快捷键
 * @param event 文本域键盘事件
 * @returns 是 Ctrl/Cmd+Z、Ctrl/Cmd+Shift+Z 或 Ctrl/Cmd+Y 时为 true
 */
function isNativeUndoShortcut(event: KeyboardEvent<HTMLTextAreaElement>): boolean {
  if (!event.ctrlKey && !event.metaKey) return false;

  const key = event.key.toLowerCase();

  return key === 'z' || key === 'y';
}

/**
 * 中立结构文本视图
 * @param props 文本草稿、解析失败原因与文本变化 / 应用 / 还原回调
 * @returns 可编辑的中立结构文本元素
 */
export function EventTextView(props: IEventTextViewProps): ReactElement {
  return (
    <div
      className="eevent-text"
      data-test-id="event-text-view"
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      <div
        className="eevent-text-bar"
        style={{ display: 'flex', alignItems: 'center', gap: 8, height: 32, flex: '0 0 32px', padding: '0 8px' }}
      >
        {props.error === null ? null : (
          <div
            className="eevent-text-error"
            data-test-id="event-text-error"
            role="alert"
            title={props.error}
            style={{
              flex: '1 1 auto',
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              fontSize: 12,
              color: '#cf1322',
            }}
          >
            {props.error}
          </div>
        )}
        <span style={{ flex: '1 1 auto' }} />
        <Button
          type="primary"
          size="small"
          autoInsertSpace={false}
          data-test-id="event-text-apply"
          onClick={props.onApply}
        >
          应用到积木
        </Button>
        <Button size="small" autoInsertSpace={false} data-test-id="event-text-revert" onClick={props.onRevert}>
          还原文本
        </Button>
      </div>
      <Input.TextArea
        className="eevent-text-editor"
        data-test-id="event-text-editor"
        value={props.text}
        onChange={(event): void => props.onChange(event.target.value)}
        onKeyDown={(event): void => {
          if (isNativeUndoShortcut(event)) event.stopPropagation();
        }}
        style={{
          flex: '1 1 auto',
          minHeight: 0,
          resize: 'none',
          fontFamily: 'monospace',
          fontSize: 13,
          lineHeight: 1.5,
          padding: 12,
        }}
      />
    </div>
  );
}
