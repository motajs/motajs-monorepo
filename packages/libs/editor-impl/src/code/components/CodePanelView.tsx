import { useStore } from '@tanstack/react-store';
import { createElement, KeyboardEvent, ReactElement, useEffect, useRef } from 'react';
import { FileBrowser } from '../../shared/fileBrowser';
import { ExternalChangeDialog, PanelCloseDialog } from '../../shared/panelDialogs';
import { CodePanelMode, CodePanelStatus, ICodeMonacoModule, ICodePanelViewProps, ICodePanelViewState } from '../types';
import { CodeStatusBlock } from './CodeStatusBlock';
import { CodeToolbar } from './CodeToolbar';
import '../code.css';

// 代码面板根视图：工具栏 / 通知行 / 左栏共享文件浏览器 / 右栏编辑器或状态块。
// 本组件只按 store 渲染并把事件交回面板，不碰文件系统、不 import 面板类。

/** 面板持有的 Monaco 文本模型类型；从封装库的模型作用域推导，避免静态引入 Monaco */
type CodeEditorModel = ReturnType<InstanceType<ICodeMonacoModule['MonacoModelScope']>['get']>;

/** 面板持有的 Monaco 编辑器实例类型 */
type CodeEditorInstance = Parameters<ICodeMonacoModule['formatMonacoDocument']>[0];

/** 编辑器内容字体族：与旧编辑器一致，UI 字体仍继承宿主 */
const MONACO_FONT_FAMILY = '"SFMono-Regular", Consolas, monospace';

interface ICodePanelViewComponentProps extends ICodePanelViewProps {
  /** 读取当前 Monaco 模型；每次渲染时重新取，避免模型随状态切换后视图仍持旧值 */
  readonly readModel?: () => CodeEditorModel | undefined;
}

/**
 * 判断保存按钮当前是否可用
 * @param state 当前面板状态
 * @returns 可点保存时为 true
 */
function canSaveOf(state: ICodePanelViewState): boolean {
  return state.dirty && !state.saving && state.status === CodePanelStatus.Ready && !state.readOnly;
}

/**
 * 计算保存按钮禁用时的原因；禁用原因只放 title，不进入通知行
 * @param state 当前面板状态
 * @returns 禁用原因；按钮可用或正在保存时为 undefined
 */
function saveDisabledReasonOf(state: ICodePanelViewState): string | undefined {
  if (state.saving) return undefined;
  if (!state.dirty) return '没有需要保存的改动。';
  if (state.status === CodePanelStatus.Empty) return '请先选择一个文件。';
  if (state.status === CodePanelStatus.Error) return '请稍后重试。';
  if (state.status === CodePanelStatus.Deleted) return '这个文件已不在项目中，请从左侧选择其他文件。';
  if (state.readOnly) return '只读';

  return undefined;
}

/**
 * 判断格式化按钮当前是否可用
 * @param state 当前面板状态
 * @param hasEditor 右栏是否已挂载编辑器
 * @returns 可点格式化时为 true
 */
function canFormatOf(state: ICodePanelViewState, hasEditor: boolean): boolean {
  return hasEditor && state.languageId !== 'plaintext' && !state.saving && !state.readOnly;
}

/**
 * 计算格式化按钮禁用时的原因；只有纯文本需要解释
 * @param state 当前面板状态
 * @returns 禁用原因；其余禁用情形显然，返回 undefined
 */
function formatDisabledReasonOf(state: ICodePanelViewState): string | undefined {
  return state.languageId === 'plaintext' ? '纯文本无法格式化。' : undefined;
}

/**
 * 代码面板根视图
 * @param props 面板提供的全部输入
 * @returns 代码面板元素
 */
export function CodePanelView(props: ICodePanelViewComponentProps): ReactElement {
  const state = useStore(props.store);
  const monaco = props.monaco;
  const model = props.readModel?.();
  const panelRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<CodeEditorInstance | undefined>(undefined);
  const hasEditor =
    state.status === CodePanelStatus.Ready && state.monacoReady && monaco !== undefined && model !== undefined;

  // 焦点规则：就绪且未在保存时回到 Monaco；其余状态落在面板根。
  // 被拒切换只改通知行、不改 path / status / saving，依赖不变，因此不会抢走左栏焦点。
  useEffect((): void => {
    if (state.status === CodePanelStatus.Ready && editorRef.current !== undefined) {
      if (!state.saving) editorRef.current.focus();
      return;
    }

    panelRef.current?.focus();
  }, [state.path, state.status, state.saving]);

  // 选区应用：只在令牌或状态变化时回调面板。与焦点 effect 分开，避免 path / saving 变化时重放选区。
  useEffect((): void => {
    if (state.status === CodePanelStatus.Ready && state.revealToken > 0) props.onRevealSelection();
  }, [state.revealToken, state.status]);

  const handleEditorInstance = (editor?: CodeEditorInstance): void => {
    editorRef.current = editor;
  };

  const handleEditorMount = (editor: CodeEditorInstance): void => {
    editorRef.current = editor;
    props.onEditorMount(editor);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!(event.ctrlKey || event.metaKey)) return;
    if (event.key.toLowerCase() !== 's') return;

    event.preventDefault();
    props.onSave();
  };

  const notice = state.notice ?? '';
  const noticeRole = notice === '' ? undefined : state.noticeError ? 'alert' : 'status';
  const noticeLive = notice === '' ? undefined : state.noticeError ? 'assertive' : 'polite';

  let main: ReactElement;

  if (hasEditor && monaco !== undefined && model !== undefined) {
    const options = {
      fontFamily: MONACO_FONT_FAMILY,
      fontSize: state.fontSize,
      fontWeight: state.bold ? 'bold' : 'normal',
      lineNumbers: 'on',
      minimap: { enabled: false },
      wordWrap: 'on',
      scrollBeyondLastLine: false,
      semanticHighlighting: { enabled: true },
      readOnly: state.readOnly,
      automaticLayout: true,
    } as const;
    const editor = createElement(monaco.MonacoEditor, {
      model,
      options,
      style: { width: '100%', height: '100%' },
      onMount: handleEditorMount,
      getEditorInstance: handleEditorInstance,
    });

    main = (
      <div className="ecode-main">
        <div className="ecode-editor-surface">{editor}</div>
      </div>
    );
  } else {
    main = (
      <div className="ecode-main">
        <CodeStatusBlock
          status={state.status === CodePanelStatus.Ready ? CodePanelStatus.Loading : state.status}
          title={state.notice}
          onRetry={props.onRetry}
        />
      </div>
    );
  }

  return (
    <div
      className="ecode-panel"
      role="region"
      aria-label="代码编辑器"
      tabIndex={-1}
      data-test-id="code-panel"
      ref={panelRef}
      onKeyDown={onKeyDown}
    >
      <CodeToolbar
        mode={state.mode}
        path={state.path}
        dirty={state.dirty}
        saving={state.saving}
        canSave={canSaveOf(state)}
        saveDisabledReason={saveDisabledReasonOf(state)}
        canFormat={canFormatOf(state, hasEditor)}
        formatDisabledReason={formatDisabledReasonOf(state)}
        canRunAction={hasEditor && !state.readOnly}
        readOnly={state.readOnly}
        fontSize={state.fontSize}
        bold={state.bold}
        onSave={props.onSave}
        onFormat={props.onFormat}
        onRunAction={props.onRunAction}
        onChangeFontSize={props.onChangeFontSize}
        onChangeBold={props.onChangeBold}
      />
      <div
        className={`ecode-notice${state.noticeError ? ' ecode-notice-error' : ''}`}
        data-test-id="code-notice"
        data-state={state.noticeError ? 'error' : undefined}
        role={noticeRole}
        aria-live={noticeLive}
        title={notice === '' ? undefined : notice}
      >
        {notice}
      </div>
      <div className="ecode-body" data-test-id="code-body">
        {state.mode === CodePanelMode.FileSource ? (
          <div className="ecode-side" data-test-id="code-side">
            <FileBrowser
              testIdPrefix="code-browser"
              directory=""
              loadChildren={props.loadChildren}
              filter={props.filterPath}
              onOpen={props.onOpenFile}
              reloadToken={state.reloadToken}
            />
          </div>
        ) : null}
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
