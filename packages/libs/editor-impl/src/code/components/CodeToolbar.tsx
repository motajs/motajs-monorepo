import { Button } from 'antd';
import { ReactElement } from 'react';
import { ICodeToolbarProps } from '../types';

// 代码面板工具栏（最小版）：保存 / 路径 / 未保存。
// 格式化、常用命令下拉与外观浮层在后续任务补齐，本组件只接 props、不推导业务状态。

/**
 * 代码面板工具栏
 * @param props 工具栏的全部输入与回调
 * @returns 工具栏元素
 */
export function CodeToolbar(props: ICodeToolbarProps): ReactElement {
  return (
    <div className="ecode-toolbar" data-test-id="code-toolbar">
      <Button
        type="primary"
        size="small"
        autoInsertSpace={false}
        loading={props.saving}
        disabled={!props.canSave}
        title={props.canSave ? undefined : props.saveDisabledReason}
        data-test-id="code-save"
        onClick={props.onSave}
      >
        {props.saving ? '保存中…' : '保存'}
      </Button>
      {props.path === undefined ? null : (
        <span className="ecode-path" data-test-id="code-path" title={props.path}>
          {props.path}
        </span>
      )}
      <span className="ecode-toolbar-spacer" />
      {props.dirty ? (
        <span className="ecode-unsaved" data-test-id="code-unsaved">
          未保存
        </span>
      ) : null}
    </div>
  );
}
