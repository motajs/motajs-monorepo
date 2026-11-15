import { Button, Input, Popover } from 'antd';
import { ReactElement, useEffect, useState } from 'react';
import { IBlockCodePopoverProps } from '../types';

// 手写 JS / 注释弹层：多行文本只保存原文，不求值、不语法高亮、不反向解析。
// 只有「确定」才提交；关闭、取消、Escape 都不写模型，空文本合法。

/**
 * 手写 JS / 注释弹层
 * @param props 打开状态、初始文本与确认 / 取消回调
 * @returns 带文本域与两枚按钮的受控弹层
 */
export function BlockCodePopover(props: IBlockCodePopoverProps): ReactElement {
  const [text, setText] = useState(props.initialText);

  useEffect((): void => {
    if (props.open) setText(props.initialText);
  }, [props.open, props.initialText]);

  // 提交当前文本：只有点「确定」或 Ctrl/Cmd+Enter 才走到这里
  const handleConfirm = (): void => {
    props.onConfirm(text);
  };

  // 文本域键盘：Ctrl/Cmd+Enter 确定，Escape 取消；普通输入照常进入文本
  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      handleConfirm();
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      props.onCancel();
    }
  };

  const content = (
    <div className="eevent-code-popover" data-test-id="event-code-popover" style={{ width: 420, padding: 8 }}>
      <div className="eevent-code-title" style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>
        编辑代码
      </div>
      <Input.TextArea
        data-test-id="event-code-input"
        autoSize={{ minRows: 8, maxRows: 16 }}
        value={text}
        placeholder="// 直接输入 JavaScript 代码"
        style={{ fontFamily: 'monospace', fontSize: 13, lineHeight: 1.5 }}
        onChange={(event): void => setText(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <div className="eevent-code-hint" style={{ fontSize: 12, marginTop: 8, opacity: 0.65 }}>
        Ctrl+Enter 确定，Escape 取消
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
        <Button size="small" autoInsertSpace={false} data-test-id="event-code-cancel" onClick={props.onCancel}>
          取消
        </Button>
        <Button
          size="small"
          autoInsertSpace={false}
          type="primary"
          data-test-id="event-code-confirm"
          onClick={handleConfirm}
        >
          确定
        </Button>
      </div>
    </div>
  );

  return (
    <Popover
      open={props.open}
      trigger="click"
      placement="bottomLeft"
      content={content}
      onOpenChange={(open): void => {
        if (!open) props.onCancel();
      }}
    >
      <span className="eevent-code-anchor" />
    </Popover>
  );
}
