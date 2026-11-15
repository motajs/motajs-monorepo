import { PanelCloseChoice } from '@motajs/editor-core';
import { Button, Modal, Spin } from 'antd';
import { ReactElement } from 'react';
import { IEventSwitchDialogProps } from '../types';

// 切换事件三态弹窗：与共享关闭弹窗视觉一致，但文案是「切换前要保存吗？」。
// 弹窗不判断脏、不调保存：三个选择一律经 onResolve 交回面板，由面板结算挂起的切换。

/**
 * 切换事件三态弹窗
 * @param props 切换弹窗状态与选择回调
 * @returns 切换确认弹窗元素
 */
export function EventSwitchDialog(props: IEventSwitchDialogProps): ReactElement {
  const saving = props.state.saving;

  return (
    <Modal
      open={props.state.open}
      title="有未保存的改动"
      width={420}
      style={{ maxWidth: 'calc(100vw - 32px)' }}
      closable={false}
      maskClosable={false}
      keyboard
      onCancel={(): void => {
        if (saving) return;

        props.onResolve(PanelCloseChoice.Cancel);
      }}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button
            size="small"
            autoInsertSpace={false}
            disabled={saving}
            data-test-id="event-switch-cancel"
            onClick={(): void => props.onResolve(PanelCloseChoice.Cancel)}
          >
            取消
          </Button>
          <Button
            size="small"
            danger
            autoInsertSpace={false}
            disabled={saving}
            data-test-id="event-switch-discard"
            onClick={(): void => props.onResolve(PanelCloseChoice.Discard)}
          >
            不保存切换
          </Button>
          <Button
            size="small"
            type="primary"
            autoInsertSpace={false}
            disabled={saving}
            data-test-id="event-switch-save"
            onClick={(): void => props.onResolve(PanelCloseChoice.Save)}
          >
            {saving ? (
              <>
                <Spin size="small" />
                正在保存…
              </>
            ) : (
              '保存并切换'
            )}
          </Button>
        </div>
      }
    >
      <div data-test-id="event-switch-dialog" style={{ fontSize: 13, lineHeight: 1.5 }}>
        当前事件还有未保存的改动。切换前要保存吗？
      </div>
    </Modal>
  );
}
