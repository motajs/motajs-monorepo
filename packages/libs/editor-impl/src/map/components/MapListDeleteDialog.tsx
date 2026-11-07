import { Button, Modal } from 'antd';
import { ReactElement, useEffect, useRef } from 'react';
import { IMapSummary } from '../types';

// 删除地图确认弹窗：受控 Modal，420px、危险按钮、默认焦点在「取消」。
// 弹窗自己不执行删除，只把确认 / 取消上报给面板；删除中两个按钮同时禁用并保持打开。

export interface IMapListDeleteDialogProps {
  /** 弹窗是否打开；由 MapDialogKind.Delete 与 deleteTargetId 共同决定 */
  readonly open: boolean;
  /** 待删除的地图；缺省时不渲染正文 */
  readonly target?: IMapSummary;
  /** 目标是否是当前打开且有未保存改动的地图 */
  readonly dirty: boolean;
  /** 删除是否进行中；为真时两个按钮禁用、主按钮文字变「删除中…」 */
  readonly deleting: boolean;
  /** 删除失败原因；非空时正文下方显示「删除失败：{原因}」 */
  readonly error?: string;
  /** 点「删除」：请求面板执行删除 */
  onConfirm(): void;
  /** 点「取消」或 Esc：关闭弹窗、不改任何数据 */
  onCancel(): void;
}

/**
 * 删除地图确认弹窗
 * @param props 弹窗 props
 * @returns 删除确认弹窗元素
 */
export function MapListDeleteDialog(props: IMapListDeleteDialogProps): ReactElement {
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect((): void => {
    if (!props.open) return;

    cancelRef.current?.focus();
  }, [props.open]);

  return (
    <Modal
      open={props.open}
      title="删除地图"
      width={420}
      closable={false}
      maskClosable={false}
      keyboard
      onCancel={props.onCancel}
      afterOpenChange={(visible: boolean): void => {
        if (visible) cancelRef.current?.focus();
      }}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button
            ref={cancelRef}
            size="small"
            autoInsertSpace={false}
            disabled={props.deleting}
            data-test-id="map-list-delete-cancel"
            onClick={props.onCancel}
          >
            取消
          </Button>
          <Button
            size="small"
            type="primary"
            danger
            autoInsertSpace={false}
            disabled={props.deleting}
            data-test-id="map-list-delete-confirm"
            onClick={props.onConfirm}
          >
            {props.deleting ? '删除中…' : '删除'}
          </Button>
        </div>
      }
    >
      <div
        data-test-id="map-list-delete-dialog"
        style={{ fontSize: 13, lineHeight: 1.5, whiteSpace: 'normal', overflowWrap: 'anywhere' }}
      >
        {props.target === undefined ? null : (
          <>
            <div>
              将删除地图「{props.target.title}」（{props.target.id}）及其全部图层数据，且无法撤销。是否继续？
            </div>
            {props.dirty ? <div>当前地图还有未保存的改动，会一并丢弃。</div> : null}
            {props.error === undefined ? null : (
              <div className="emap-map-list-delete-error" data-test-id="map-list-delete-error">
                删除失败：{props.error}
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
