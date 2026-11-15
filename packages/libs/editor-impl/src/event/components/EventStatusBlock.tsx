import { Button } from 'antd';
import { ReactElement } from 'react';
import { IEventStatusBlockProps } from '../types';

// 可复用的状态块：标题 + 原因 + 可选重试。真实格式转译失败与面板级读取失败共用。
// 重试按钮的 test id 由状态块 test id 推导：`...-error` 换成 `...-retry`，其余追加 `-retry`。

/** 状态块 test id 里表示错误态的固定后缀 */
const ERROR_SUFFIX = '-error';

/**
 * 由状态块 test id 推导重试按钮 test id
 * @param testId 状态块自身的 test id
 * @returns 重试按钮的 test id
 */
function resolveRetryTestId(testId: string): string {
  if (!testId.endsWith(ERROR_SUFFIX)) return `${testId}-retry`;

  return `${testId.slice(0, -ERROR_SUFFIX.length)}-retry`;
}

/**
 * 可复用状态块
 * @param props 状态块测试 id、标题、原因与可选重试回调
 * @returns 居中的标题 + 原因 + 重试按钮
 */
export function EventStatusBlock(props: IEventStatusBlockProps): ReactElement {
  return (
    <div
      className="eevent-state"
      data-test-id={props.testId}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: '100%',
        minHeight: 0,
        padding: 16,
        textAlign: 'center',
      }}
    >
      <div className="eevent-state-title" style={{ fontSize: 16, fontWeight: 600 }}>
        {props.heading}
      </div>
      {props.reason === undefined || props.reason === null ? null : (
        <div className="eevent-state-label" style={{ fontSize: 12, opacity: 0.65 }}>
          {props.reason}
        </div>
      )}
      {props.onRetry === undefined ? null : (
        <Button
          size="small"
          autoInsertSpace={false}
          data-test-id={resolveRetryTestId(props.testId)}
          onClick={props.onRetry}
        >
          重试
        </Button>
      )}
    </div>
  );
}
