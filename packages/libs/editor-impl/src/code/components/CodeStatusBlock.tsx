import { Button, Spin } from 'antd';
import { ReactElement } from 'react';
import { CodePanelStatus, ICodeStatusBlockProps } from '../types';

// 代码面板右栏的四态状态块：未选文件 / 读取中 / 读取失败 / 已删除。
// 组件只按状态渲染固定文案，不推导状态、不读资源；重试按钮是否出现由调用方是否给 onRetry 决定。

/** 未选文件状态的默认说明 */
const EMPTY_DESCRIPTION = '在左侧文件列表中点击一个文件开始编辑。';

/** 读取中状态的文案 */
const LOADING_TEXT = '正在读取文件…';

/** 读取失败状态的默认说明 */
const ERROR_DESCRIPTION = '请稍后重试。';

/** 已删除状态的默认说明 */
const DELETED_DESCRIPTION = '这个文件已不在项目中，请从左侧选择其他文件。';

/**
 * 右栏状态块：未选文件 / 读取中 / 读取失败 / 已删除
 * @param props 要渲染的状态、标题补充、说明文案与重试回调
 * @returns 居中的状态块；就绪状态由编辑器承担，本组件不渲染
 */
export function CodeStatusBlock(props: ICodeStatusBlockProps): ReactElement | null {
  if (props.status === CodePanelStatus.Loading) {
    return (
      <div className="ecode-state" data-test-id="code-loading" aria-busy="true">
        <Spin size="small" />
        <div className="ecode-state-label">{props.description ?? LOADING_TEXT}</div>
      </div>
    );
  }

  if (props.status === CodePanelStatus.Error) {
    return (
      <div className="ecode-state" data-test-id="code-error">
        <div className="ecode-state-title" title={props.title}>
          文件读取失败
        </div>
        <div className="ecode-state-label">{props.description ?? ERROR_DESCRIPTION}</div>
        {props.onRetry === undefined ? null : (
          <Button size="small" autoInsertSpace={false} data-test-id="code-error-retry" onClick={props.onRetry}>
            重试
          </Button>
        )}
      </div>
    );
  }

  if (props.status === CodePanelStatus.Deleted) {
    return (
      <div className="ecode-state" data-test-id="code-deleted">
        <div className="ecode-state-title" title={props.title}>
          文件已被删除
        </div>
        <div className="ecode-state-label">{props.description ?? DELETED_DESCRIPTION}</div>
      </div>
    );
  }

  if (props.status === CodePanelStatus.Empty) {
    return (
      <div className="ecode-state" data-test-id="code-empty">
        <div className="ecode-state-title" data-test-id="code-empty-title" title={props.title}>
          尚未选择文件
        </div>
        <div className="ecode-state-label">{props.description ?? EMPTY_DESCRIPTION}</div>
      </div>
    );
  }

  return null;
}
