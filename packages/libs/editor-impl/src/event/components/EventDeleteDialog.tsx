import { Button, Modal } from 'antd';
import { ReactElement } from 'react';
import { EVENT_INTERNAL_ID_PREFIX } from '../constants';
import { IEventDeleteDialogProps } from '../types';

// 删除事件确认弹窗：受控 antd Modal，420px，危险主按钮，默认焦点不在删除上。
// 弹窗自己不改事件集：确认 / 取消都只上报面板；内部事件的删除按钮禁用并给出原因。

/**
 * 删除事件确认弹窗
 * @param props 删除弹窗状态与确认 / 取消回调
 * @returns 删除确认弹窗元素
 */
export function EventDeleteDialog(props: IEventDeleteDialogProps): ReactElement {
  const id = props.state.eventId;
  const internal = id !== null && id.startsWith(EVENT_INTERNAL_ID_PREFIX);

  return (
    <Modal
      open={props.state.open}
      title="删除事件"
      width={420}
      style={{ maxWidth: 'calc(100vw - 32px)' }}
      closable={false}
      maskClosable={false}
      keyboard
      onCancel={props.onCancel}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button size="small" autoInsertSpace={false} data-test-id="event-delete-cancel" onClick={props.onCancel}>
            取消
          </Button>
          <Button
            size="small"
            type="primary"
            danger
            autoInsertSpace={false}
            disabled={internal}
            title={internal ? '内部事件不能删除。' : undefined}
            data-test-id="event-delete-confirm"
            onClick={props.onConfirm}
          >
            删除
          </Button>
        </div>
      }
    >
      <div
        data-test-id="event-delete-dialog"
        style={{ fontSize: 13, lineHeight: 1.5, whiteSpace: 'normal', overflowWrap: 'anywhere' }}
      >
        {id === null ? null : `确定要删除事件「${id}」吗？删除后无法恢复。`}
      </div>
    </Modal>
  );
}
