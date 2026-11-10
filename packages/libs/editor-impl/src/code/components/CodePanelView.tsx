import { useStore } from '@tanstack/react-store';
import { Button, Spin } from 'antd';
import { createElement, KeyboardEvent, ReactElement } from 'react';
import { FileBrowser } from '../../shared/fileBrowser';
import { ExternalChangeDialog, PanelCloseDialog } from '../../shared/panelDialogs';
import { CodePanelMode, CodePanelStatus, ICodeMonacoModule, ICodePanelViewProps } from '../types';
import '../code.css';

// 代码面板根视图：工具栏 / 通知行 / 左栏共享文件浏览器 / 右栏编辑器或状态块。
// 本组件只按 store 渲染并把事件交回面板，不碰文件系统、不 import 面板类。

/** 面板持有的 Monaco 文本模型类型；从封装库的模型作用域推导，避免静态引入 Monaco */
type CodeEditorModel = ReturnType<InstanceType<ICodeMonacoModule['MonacoModelScope']>['get']>;

interface ICodePanelViewComponentProps extends ICodePanelViewProps {
  /** 读取当前 Monaco 模型；每次渲染时重新取，避免模型随状态切换后视图仍持旧值 */
  readonly readModel?: () => CodeEditorModel | undefined;
}

/**
 * 按状态渲染右栏的状态块
 * @param state 当前面板状态
 * @param onRetry 读取失败后的重试回调
 * @returns 居中的状态块元素
 */
function createStatusBlock(state: ICodePanelViewProps['store']['state'], onRetry: () => void): ReactElement {
  if (state.status === CodePanelStatus.Loading) {
    return (
      <div className="ecode-state" data-test-id="code-loading">
        <Spin size="small" />
        <span>正在读取文件…</span>
      </div>
    );
  }

  if (state.status === CodePanelStatus.Error) {
    return (
      <div className="ecode-state" data-test-id="code-error">
        <div className="ecode-state-title" title={state.notice ?? ''}>
          文件读取失败
        </div>
        <div>请稍后重试。</div>
        <Button size="small" autoInsertSpace={false} data-test-id="code-error-retry" onClick={onRetry}>
          重试
        </Button>
      </div>
    );
  }

  if (state.status === CodePanelStatus.Deleted) {
    return (
      <div className="ecode-state" data-test-id="code-deleted">
        <div className="ecode-state-title">文件已被删除</div>
        <div>这个文件已不在项目中，请从左侧选择其他文件。</div>
      </div>
    );
  }

  if (state.status === CodePanelStatus.Ready) {
    return (
      <div className="ecode-state" data-test-id="code-loading">
        <Spin size="small" />
        <span>正在准备编辑器…</span>
      </div>
    );
  }

  return (
    <div className="ecode-state" data-test-id="code-empty">
      <div className="ecode-state-title" data-test-id="code-empty-title">
        尚未选择文件
      </div>
      <div>在左侧文件列表中点击一个文件开始编辑。</div>
    </div>
  );
}

/**
 * 代码面板根视图
 * @param props 面板提供的全部输入
 * @returns 代码面板元素
 */
export function CodePanelView(props: ICodePanelViewComponentProps): ReactElement {
  const state = useStore(props.store);
  const model = props.readModel?.();
  const monaco = props.monaco;
  const showEditor =
    state.status === CodePanelStatus.Ready && state.monacoReady && monaco !== undefined && model !== undefined;

  let main: ReactElement;

  if (showEditor && monaco !== undefined && model !== undefined) {
    const options = {
      readOnly: state.readOnly,
      fontSize: state.fontSize,
      fontWeight: state.bold ? 'bold' : 'normal',
      automaticLayout: true,
      minimap: { enabled: false },
    };
    const editor = createElement(monaco.MonacoEditor, {
      model,
      options,
      style: { width: '100%', height: '100%' },
      onMount: (instance): void => props.onEditorMount(instance),
    });

    main = (
      <div className="ecode-main" data-test-id="code-main">
        <div className="ecode-editor-surface">{editor}</div>
      </div>
    );
  } else {
    main = (
      <div className="ecode-main" data-test-id="code-main">
        {createStatusBlock(state, props.onRetry)}
      </div>
    );
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!(event.ctrlKey || event.metaKey)) return;
    if (event.key.toLowerCase() !== 's') return;

    event.preventDefault();
    props.onSave();
  };

  return (
    <div
      className="ecode-panel"
      role="region"
      aria-label="代码编辑器"
      tabIndex={-1}
      data-test-id="code-panel"
      onKeyDown={onKeyDown}
    >
      <div className="ecode-toolbar" data-test-id="code-toolbar">
        <Button
          type="primary"
          size="small"
          autoInsertSpace={false}
          loading={state.saving}
          disabled={!state.dirty || state.saving}
          data-test-id="code-save"
          onClick={props.onSave}
        >
          {state.saving ? '保存中…' : '保存'}
        </Button>
        <span className="ecode-path" data-test-id="code-path" title={state.path ?? ''}>
          {state.path ?? ''}
        </span>
        <span className="ecode-toolbar-spacer" />
        {state.dirty ? (
          <span className="ecode-unsaved" data-test-id="code-unsaved">
            未保存
          </span>
        ) : null}
      </div>
      <div className={`ecode-notice${state.noticeError ? ' ecode-notice-error' : ''}`} data-test-id="code-notice">
        {state.notice ?? ''}
      </div>
      <div className="ecode-body" data-test-id="code-body">
        <div className="ecode-side" data-test-id="code-side">
          {state.mode === CodePanelMode.FileSource ? (
            <FileBrowser
              testIdPrefix="code-browser"
              directory=""
              loadChildren={props.loadChildren}
              filter={props.filterPath}
              onOpen={props.onOpenFile}
              reloadToken={state.reloadToken}
            />
          ) : null}
        </div>
        {main}
      </div>
      <PanelCloseDialog
        open={state.closeDialog.open}
        saving={state.closeDialog.saving}
        error={state.closeDialog.error}
        onChoose={props.onCloseChoice}
      />
      <ExternalChangeDialog
        open={state.conflict !== undefined}
        onDiscard={props.onConflictDiscard}
        onKeep={props.onConflictKeep}
      />
    </div>
  );
}
