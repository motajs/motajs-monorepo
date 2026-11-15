import { Button } from 'antd';
import { ReactElement, useEffect, useRef, useState } from 'react';
import { IEventRealTextViewProps } from '../types';
import { EventStatusBlock } from './EventStatusBlock';

// 真实格式只读视图：顶部复制按钮 + 只读 `<pre>`；转译失败时换成状态块与重试。
// 真实格式只展示转译结果、不反向解析；复制只经注入能力，反馈文案 2 秒后自动恢复。

/** 复制反馈文案的保留时长（毫秒） */
const COPY_FEEDBACK_MS = 2000;

/**
 * 真实格式只读文本视图
 * @param props 真实文本、转译失败原因、复制能力可用性与复制 / 重试回调
 * @returns 只读真实格式文本元素
 */
export function EventRealTextView(props: IEventRealTextViewProps): ReactElement {
  const [feedback, setFeedback] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 卸载时清掉未触发的反馈计时器，避免向已卸载组件写状态
  useEffect((): (() => void) => {
    return (): void => {
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);

  const handleCopy = (): void => {
    void props.onCopy().then((ok): void => {
      setFeedback(ok ? 'copied' : 'failed');

      if (timer.current !== null) clearTimeout(timer.current);

      timer.current = setTimeout((): void => setFeedback('idle'), COPY_FEEDBACK_MS);
    });
  };

  const copyLabel = feedback === 'copied' ? '已复制' : feedback === 'failed' ? '复制失败' : '复制';
  const copyDisabled = !props.copyAvailable || props.error !== null;

  return (
    <div
      className="eevent-real-view"
      data-test-id="event-real-view"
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
        className="eevent-real-bar"
        style={{ display: 'flex', alignItems: 'center', gap: 8, height: 32, flex: '0 0 32px', padding: '0 8px' }}
      >
        <span style={{ flex: '1 1 auto' }} />
        <Button
          size="small"
          autoInsertSpace={false}
          data-test-id="event-copy"
          disabled={copyDisabled}
          title={props.copyAvailable ? undefined : '宿主未提供复制能力。'}
          onClick={handleCopy}
        >
          {copyLabel}
        </Button>
      </div>
      {props.error === null ? (
        <pre
          className="eevent-text eevent-text-readonly"
          data-test-id="event-real-text"
          style={{
            flex: '1 1 auto',
            minHeight: 0,
            margin: 0,
            overflow: 'auto',
            padding: 12,
            fontFamily: 'monospace',
            fontSize: 13,
            lineHeight: 1.5,
            whiteSpace: 'pre',
            tabSize: 2,
          }}
        >
          {props.text}
        </pre>
      ) : (
        <EventStatusBlock
          testId="event-translate-error"
          heading="无法生成真实格式文本"
          reason={props.error}
          onRetry={props.onRetry}
        />
      )}
    </div>
  );
}
