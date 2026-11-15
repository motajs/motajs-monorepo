import { Input, InputRef } from 'antd';
import { ReactElement, useEffect, useRef } from 'react';
import { IEventCreateRowProps } from '../types';

// 新建事件的内联输入行：预填建议 id 并全选，Enter 确认、Escape / 失焦取消。
// 输入行不校验、不创建：文本写回面板，面板算 `error`，错误不关闭输入。

/**
 * 新建事件内联输入行
 * @param props 内联输入状态与写入 / 确认 / 取消回调
 * @returns 内联输入行元素
 */
export function EventCreateRow(props: IEventCreateRowProps): ReactElement {
  const inputRef = useRef<InputRef | null>(null);

  useEffect((): (() => void) => {
    const timer = setTimeout((): void => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);

    return (): void => clearTimeout(timer);
  }, []);

  return (
    <div className="eevent-create-row" data-test-id="event-create-row" style={{ padding: '4px 8px' }}>
      <Input
        ref={inputRef}
        size="small"
        aria-label="事件 id"
        placeholder="事件 id"
        data-test-id="event-create-input"
        status={props.state.error === null ? undefined : 'error'}
        value={props.state.input}
        onChange={(event): void => props.onChangeInput(event.target.value)}
        onPressEnter={(): void => props.onConfirm()}
        onKeyDown={(event): void => {
          if (event.key !== 'Escape') return;

          event.preventDefault();
          props.onCancel();
        }}
        onBlur={(): void => props.onCancel()}
      />
      {props.state.error === null ? null : (
        <div
          className="eevent-create-error"
          data-test-id="event-create-error"
          style={{ fontSize: 12, color: '#d4380d' }}
        >
          {props.state.error}
        </div>
      )}
    </div>
  );
}
