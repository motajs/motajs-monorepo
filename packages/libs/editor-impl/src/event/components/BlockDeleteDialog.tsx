import { Button, Modal } from 'antd';
import { ReactElement } from 'react';
import { IBlockDeleteDialogProps } from '../types';

// 删除积木确认弹窗：受控 antd Modal，含子块时在两条删除入口的汇合点弹出。
// 弹窗自己不改树：确认 / 取消都只上报编辑组件；取消路径不产生树变更与撤销项。

/**
 * 删除积木确认弹窗
 * @param props 弹窗开关、子块数量与确认 / 取消回调
 * @returns 删除积木确认弹窗元素
 */
export function BlockDeleteDialog(props: IBlockDeleteDialogProps): ReactElement {
  return (
    <Modal
      open={props.open}
      title="删除积木"
      width={420}
      style={{ maxWidth: 'calc(100vw - 32px)' }}
      closable={false}
      maskClosable={false}
      keyboard
      onCancel={props.onCancel}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button
            size="small"
            autoInsertSpace={false}
            data-test-id="event-block-delete-cancel"
            onClick={props.onCancel}
          >
            取消
          </Button>
          <Button
            size="small"
            type="primary"
            danger
            autoInsertSpace={false}
            data-test-id="event-block-delete-confirm"
            onClick={props.onConfirm}
          >
            删除
          </Button>
        </div>
      }
    >
      <div
        data-test-id="event-block-delete-dialog"
        style={{ fontSize: 13, lineHeight: 1.5, whiteSpace: 'normal', overflowWrap: 'anywhere' }}
      >
        {`该积木包含 ${props.childCount} 个子块，删除后一并移除。确定删除吗？`}
      </div>
    </Modal>
  );
}
