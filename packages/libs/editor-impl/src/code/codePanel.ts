import {
  EditorFileChangeKind,
  IEditorPanel,
  IEditorPanelContext,
  IEditorPanelFactoryParam,
  IFileEntry,
  IResourceIdentifier,
  PanelCloseChoice,
  ResourceContent,
} from '@motajs/editor-core';
import { Store } from '@tanstack/store';
import { createElement, FC } from 'react';
import { CodePanelView } from './components';
import {
  CODE_DEFAULT_FONT_SIZE,
  CODE_FONT_SIZE_MAX,
  CODE_FONT_SIZE_MIN,
  CODE_MARKER_OWNER,
  CODE_PANEL_NAME,
  DEFAULT_CODE_EXTENSIONS,
} from './constants';
import { ICodeFragmentOpenRequest } from '../react/types';
import { locateAnchorRange } from './monaco/anchor';
import { publishSyntaxDiagnostics } from './monaco/diagnostics';
import { composeFragmentText } from './monaco/fragment';
import { parseCodeJson } from './monaco/json';
import { codeExtensionOf, codeLanguageOf, codeModelUriOf } from './monaco/language';
import { readCodeRangeOpenParam } from './openParam';
import {
  CodePanelMode,
  CodePanelStatus,
  CodePanelTheme,
  ICodeAnchorSelection,
  ICodeCloseDialogState,
  ICodeEditorCapabilities,
  ICodeMonacoModule,
  ICodePanelTarget,
  ICodePanelViewState,
} from './types';

// 代码面板的数据层：文件源模式下读文件、建模型、保存时写回并立刻落盘。
// 全部可变状态放在实例字段；模块级只有 import 与纯函数，Monaco 只在 initialize 里懒加载。

/** 面板持有的 Monaco 文本模型类型；从封装库的模型作用域推导，避免静态引入 Monaco */
type CodeEditorModel = ReturnType<InstanceType<ICodeMonacoModule['MonacoModelScope']>['get']>;

/** 面板持有的 Monaco 编辑器实例类型 */
type CodeEditorInstance = Parameters<ICodeMonacoModule['formatMonacoDocument']>[0];

/** 编辑器内容变化订阅的句柄类型 */
type CodeEditorSubscription = ReturnType<CodeEditorInstance['onDidChangeModelContent']>;

/** 语法诊断的防抖时长（毫秒） */
const CODE_DIAGNOSTICS_DEBOUNCE_MS = 300;

/**
 * 取路径的最后一段名
 * @param path 完整路径
 * @returns 末段名；路径为空时为空串
 */
function baseName(path: string): string {
  const index = path.lastIndexOf('/');

  return index === -1 ? path : path.slice(index + 1);
}

/**
 * 把未知错误折叠成可显示的纯文本
 * @param error 抛出的错误
 * @returns 错误文案
 */
function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export class CodePanel implements IEditorPanel {
  /** 面板实例标识符，取自 core 生成的实例 id */
  readonly id: string;

  /** 面板侧上下文，提供资源读写与待写订阅 */
  private readonly context: IEditorPanelContext;

  /** 宿主注入的代码面板配置 */
  private readonly capabilities: ICodeEditorCapabilities;

  /** 面板视图状态的订阅源 */
  private readonly store: Store<ICodePanelViewState>;

  /** 缓存的渲染根组件，构造期创建一次 */
  private readonly component: FC;

  /** 是否已完成初始化 */
  private initialized: boolean = false;

  /** 懒加载得到的 Monaco 封装库模块 */
  private monacoModule?: ICodeMonacoModule;

  /** 模型作用域；初始化后创建，释放时销毁 */
  private modelScope?: InstanceType<ICodeMonacoModule['MonacoModelScope']>;

  /** 当前 Monaco 模型 */
  private currentModel?: CodeEditorModel;

  /** 当前编辑器实例，由视图挂载回调写入 */
  private editorRef?: CodeEditorInstance;

  /** 当前编辑器内容变化订阅 */
  private modelListenerDispose?: CodeEditorSubscription;

  /** 待写路径订阅的退订函数 */
  private pendingUnwatch?: () => void;

  /** 编辑器当前文本 */
  private currentText: string = '';

  /** 最近一次读取或保存成功的基线文本 */
  private baselineText: string = '';

  /** 当前已成功读取的文件路径 */
  private currentPath?: string;

  /** 打开参数瞄准的文件路径，供重试使用 */
  private targetPath?: string;

  /** 是否正在保存 */
  private saving: boolean = false;

  /** 资源层当前仍在写缓冲里的路径集合 */
  private pendingPaths: ReadonlySet<string> = new Set();

  /** 待处理冲突对应的外部变化种类；没有冲突时 undefined */
  private conflictKind?: EditorFileChangeKind;

  /** 待处理冲突对应的外部原文；删除冲突或没有冲突时为 undefined */
  private conflictText?: string;

  /** 关闭三态弹窗的结算函数；弹窗未打开时 undefined */
  private closeDialogResolve?: (choice: PanelCloseChoice) => void;

  /** 当前编辑器字号 */
  private fontSize: number = CODE_DEFAULT_FONT_SIZE;

  /** 当前编辑器是否加粗 */
  private bold: boolean = false;

  /** 是否已关闭 Monaco 全局 TypeScript 诊断适配器 */
  private tsDiagnosticsConfigured: boolean = false;

  /** 是否已配置 JSON / JSONC 诊断选项 */
  private jsonDiagnosticsConfigured: boolean = false;

  /** 语法诊断防抖定时器句柄；没有待发请求时 undefined */
  private diagnosticsTimer?: number;

  /** 语法诊断请求序号，用于丢弃晚到的旧结果 */
  private diagnosticsToken: number = 0;

  /** 注入源打开请求；文件源模式下为 undefined */
  private fragmentRequest?: ICodeFragmentOpenRequest;

  /** 注入源可见模型的扩展名；决定模型地址与语法检查语言 */
  private fragmentExtension: string = 'txt';

  /** 注入源诊断用的隐藏检查模型；没有包裹模板或尚未初始化时为 undefined */
  private checkModel?: CodeEditorModel;

  /** 待应用选区：记录下次要选中的锚点区间；应用后清空 */
  private pendingSelection?: ICodeAnchorSelection;

  constructor(param: IEditorPanelFactoryParam, capabilities: ICodeEditorCapabilities) {
    this.id = param.instanceId;
    this.context = param.context;
    this.capabilities = capabilities;
    this.store = new Store<ICodePanelViewState>({
      status: CodePanelStatus.Empty,
      mode: CodePanelMode.FileSource,
      path: undefined,
      title: undefined,
      languageId: undefined,
      dirty: false,
      saving: false,
      notice: undefined,
      noticeError: false,
      readOnly: false,
      monacoReady: false,
      reloadToken: 0,
      revealToken: 0,
      fontSize: CODE_DEFAULT_FONT_SIZE,
      bold: false,
      closeDialog: { open: false },
      conflict: undefined,
    });
    this.component = () =>
      createElement(CodePanelView, {
        store: this.store,
        monaco: this.monacoModule,
        readModel: (): CodeEditorModel | undefined => this.currentModel,
        loadChildren: (path: string): Promise<readonly IFileEntry[]> => this.loadChildren(path),
        filterPath: (path: string): boolean => this.filterPath(path),
        onOpenFile: (path: string): void => this.handleFileOpen(path),
        onChangeText: (text: string): void => this.onChangeText(text),
        onEditorMount: (editor: CodeEditorInstance): void => this.handleEditorMount(editor),
        onSave: (): void => {
          void this.save();
        },
        onFormat: (): void => {
          void this.formatDocument();
        },
        onRunAction: (actionId: string): void => this.runCommand(actionId),
        onChangeFontSize: (size: number): void => this.setFontSize(size),
        onChangeBold: (bold: boolean): void => this.setFontBold(bold),
        onRetry: (): void => this.retry(),
        onCloseChoice: (choice): void => {
          void this.handleCloseChoice(choice);
        },
        onConflictDiscard: (): void => this.discardConflict(),
        onConflictKeep: (): void => this.keepConflict(),
        onRevealSelection: (): void => this.applyPendingSelection(),
      });
  }

  /**
   * 把一组视图状态改动合并进当前状态并通知订阅者
   * @param changes 要覆盖的字段
   */
  private publish(changes: Partial<ICodePanelViewState>): void {
    this.store.setState({ ...this.store.state, ...changes });
  }

  /**
   * 判断当前是否有未保存的改动：内容与基线不同，或该路径仍在写缓冲里
   * @returns 有未保存改动时为 true
   */
  isDirty(): boolean {
    if (this.store.state.mode === CodePanelMode.FragmentSource) return this.currentText !== this.baselineText;

    const path = this.currentPath;

    if (path === undefined) return false;

    return this.currentText !== this.baselineText || this.pendingPaths.has(path);
  }

  /**
   * 按当前内容与缓冲状态重算「未保存」并发布
   */
  private refreshDirty(): void {
    this.publish({ dirty: this.isDirty() });
  }

  /**
   * 接收待写路径集合：该路径是否仍在写缓冲里是「未保存」的第二来源
   * @param paths 资源层当前全部待写路径
   */
  refreshPendingWrites(paths: readonly string[]): void {
    this.pendingPaths = new Set(paths);

    const dirty = this.isDirty();

    if (dirty !== this.store.state.dirty) this.publish({ dirty });
  }

  /**
   * 读取某目录的直接子条目，并剔除名字以 `.` 开头的条目
   * @param path 目录路径；根目录为空串
   * @returns 该目录的直接子条目
   */
  private async loadChildren(path: string): Promise<readonly IFileEntry[]> {
    const entries = await this.context.listDirectory(path);

    return entries.filter((entry) => !entry.name.startsWith('.'));
  }

  /**
   * 判断一个文件能否作为代码文件打开：按宿主注入或内置的扩展名集合判定
   * @param path 文件的规范化相对路径
   * @returns 可打开时为 true
   */
  private filterPath(path: string): boolean {
    const extensions = this.capabilities.extensions ?? DEFAULT_CODE_EXTENSIONS;
    const extension = codeExtensionOf(path);

    return extensions.some((candidate) => candidate.toLowerCase() === extension);
  }

  /**
   * 编辑器内容变化：更新当前文本并重算未保存标记
   */
  private handleContentChange(): void {
    const model = this.currentModel;

    if (model === undefined) return;

    this.currentText = model.getValue();
    this.refreshDirty();
    this.syncCheckModel();
    this.scheduleDiagnostics();
  }

  /**
   * 同步注入源隐藏检查模型的内容：没有包裹模板时不建检查模型
   */
  private syncCheckModel(): void {
    const wrapper = this.fragmentRequest?.wrapper;
    const checkModel = this.checkModel;

    if (wrapper === undefined || checkModel === undefined) return;

    const next = composeFragmentText(this.currentText, wrapper);

    if (checkModel.getValue() !== next) checkModel.setValue(next);
  }

  /**
   * 编辑器挂载完成：持有实例、写两个 test id，并订阅内容变化
   * @param editor 挂载完成的编辑器实例
   */
  private handleEditorMount(editor: CodeEditorInstance): void {
    this.editorRef = editor;

    const domNode = editor.getDomNode();

    domNode?.setAttribute('data-test-id', 'code-editor');
    domNode?.querySelector('textarea')?.setAttribute('data-test-id', 'code-editor-input');

    this.modelListenerDispose?.dispose();
    this.modelListenerDispose = editor.onDidChangeModelContent((): void => this.handleContentChange());

    // 首次打开时编辑器挂载晚于选区记录：这里兜底一次，避免视图令牌还没变化就丢掉待选区
    this.applyPendingSelection();
  }

  /**
   * 视图把编辑器文本变化交回面板（供不直接走编辑器监听的渲染实现）
   * @param text 变化后的整份文本
   */
  onChangeText(text: string): void {
    this.currentText = text;
    this.refreshDirty();
    this.syncCheckModel();
    this.scheduleDiagnostics();
  }

  /**
   * 视图点文件行：转调打开流程
   * @param path 被点击的文件路径
   */
  handleFileOpen(path: string): void {
    void this.openFile(path);
  }

  /**
   * 记录文件源目标路径，不读文件（读文件统一在初始化之后）
   * @param target 打开参数里的目标
   */
  setTarget(target: ICodePanelTarget): void {
    this.targetPath = target.path;
  }

  /**
   * 记下「下次要选中的锚点区间」：只改实例字段，不清令牌、不读文件、不碰编辑器
   * @param selection 两个锚点字符串
   */
  setSelectionRange(selection: ICodeAnchorSelection): void {
    this.pendingSelection = selection;
  }

  /**
   * 把待应用选区换算成 Monaco 区间，选中、滚动到可见并把焦点交给编辑器
   *
   * 编辑器还没挂载或模型还没建立时直接返回并保留待选区，等视图令牌变化或编辑器挂载时再兜底；
   * 锚点找不到时只发一条中性提示，不清空编辑器内容、不抛错。偏移一律基于 `model.getValue()`，
   * 不用面板缓存的读盘文本，因为模型可能已按自己的规则归一化换行。
   */
  applyPendingSelection(): void {
    const selection = this.pendingSelection;
    const model = this.currentModel;
    const editor = this.editorRef;

    if (selection === undefined || model === undefined || editor === undefined || this.monacoModule === undefined)
      return;

    const range = locateAnchorRange(model.getValue(), selection.startAnchor, selection.endAnchor);

    this.pendingSelection = undefined;

    if (range === undefined) {
      this.publish({ notice: '未找到片段位置（可能已被改名或删除）', noticeError: false });
      return;
    }

    const start = model.getPositionAt(range.startOffset);
    const end = model.getPositionAt(range.endOffset);
    const target = {
      startLineNumber: start.lineNumber,
      startColumn: start.column,
      endLineNumber: end.lineNumber,
      endColumn: end.column,
    };

    editor.setSelection(target);
    editor.revealRangeInCenter(target);
    editor.focus();
  }

  /**
   * 接收注入源请求并切到注入源模式；真正建模型在 `CodePanel.initialize` 里
   * @param request 注入源打开请求
   */
  setFragment(request: ICodeFragmentOpenRequest): void {
    this.fragmentRequest = request;
    this.fragmentExtension = this.resolveFragmentExtension(request);
    this.publish({
      mode: CodePanelMode.FragmentSource,
      status: CodePanelStatus.Loading,
      path: undefined,
      title: this.fragmentTitleOf(),
      languageId: this.resolveFragmentLanguage(request),
      readOnly: request.onSave === undefined,
      dirty: false,
      notice: undefined,
      noticeError: false,
    });
  }

  /**
   * 取注入源的标签页名；调用方给了 title 就用它，否则回退面板显示名
   * @returns 标签页标题
   */
  private fragmentTitleOf(): string {
    const request = this.fragmentRequest;

    if (request === undefined || request.title.length === 0) return CODE_PANEL_NAME;

    return request.title;
  }

  /**
   * 按请求推导注入源的语言 id：显式语言优先，其次按扩展名 / 标题查映射，最后回退纯文本
   * @param request 注入源打开请求
   * @returns Monaco 语言 id
   */
  private resolveFragmentLanguage(request: ICodeFragmentOpenRequest): string {
    if (request.language !== undefined) return request.language;

    const identifier =
      request.extension === undefined
        ? request.title
        : `${request.title}.${this.normalizeExtension(request.extension)}`;

    return codeLanguageOf(identifier, this.capabilities.languageMap);
  }

  /**
   * 按请求推导注入源模型扩展名：显式扩展名优先，其次按语言给默认值
   * @param request 注入源打开请求
   * @returns 不带前导点的扩展名
   */
  private resolveFragmentExtension(request: ICodeFragmentOpenRequest): string {
    if (request.extension !== undefined) return this.normalizeExtension(request.extension);

    const language = request.language ?? 'plaintext';

    if (language === 'typescript') return 'ts';
    if (language === 'javascript') return 'js';
    if (language === 'json') return 'json';

    return 'txt';
  }

  /**
   * 去掉扩展名前导点
   * @param extension 调用方给的扩展名
   * @returns 不带前导点的扩展名
   */
  private normalizeExtension(extension: string): string {
    return extension.startsWith('.') ? extension.slice(1) : extension;
  }

  /**
   * 读取失败后重试当前目标文件
   */
  private retry(): void {
    const path = this.targetPath;

    if (path === undefined) return;

    void this.openFile(path);
  }

  /**
   * 一次性压掉 Monaco 全局 TypeScript 诊断适配器，并放行 JSON / JSONC 的注释与尾逗号
   *
   * 0.56 的 `typescriptDefaults` 出厂三项诊断全开，不关掉的话 `.ts` / `.tsx` 模型会被内置适配器
   * 画出语义 / 类型错误；关掉之后语法波浪线只由本面板的 `publishSyntaxDiagnostics` 补回。
   * 旧编辑器的 JavaScript 诊断默认值与封装库的 `setup.ts` 完全不动：旧编辑器只用 javascript / json / plaintext 模型。
   * @param monacoModule 懒加载得到的 Monaco 封装库模块
   */
  private configureDiagnostics(monacoModule: ICodeMonacoModule): void {
    if (!this.tsDiagnosticsConfigured) {
      this.tsDiagnosticsConfigured = true;
      monacoModule.monaco.typescript.typescriptDefaults.setDiagnosticsOptions({
        noSyntaxValidation: true,
        noSemanticValidation: true,
        noSuggestionDiagnostics: true,
      });
    }

    if (!this.jsonDiagnosticsConfigured) {
      this.jsonDiagnosticsConfigured = true;
      monacoModule.jsonDefaults.setDiagnosticsOptions({
        ...monacoModule.jsonDefaults.diagnosticsOptions,
        validate: true,
        allowComments: true,
        comments: 'ignore',
        trailingCommas: 'ignore',
        schemas: [],
        enableSchemaRequest: false,
        schemaRequest: 'ignore',
        schemaValidation: 'ignore',
      });
    }
  }

  /**
   * 按宿主注入的主题切换 Monaco 全局主题；缺省浅色，只在 `CodePanel.initialize` 里调用一次
   *
   * 主题是宿主才知道的事实：面板不读 `document`、不缓存全局主题状态，只把能力里的两档值映射成
   * 封装库的主题切换调用。封装库自己的默认主题（`setup.ts` 的 `dark-plus`）不在这里改。
   * @param monacoModule 懒加载得到的 Monaco 封装库模块
   */
  private applyTheme(monacoModule: ICodeMonacoModule): void {
    const theme = this.capabilities.theme ?? CodePanelTheme.Light;

    if (theme === CodePanelTheme.Dark) monacoModule.setMonacoTheme('dark');
    else monacoModule.setMonacoTheme('light');
  }

  /**
   * 清掉待发的语法诊断定时器
   */
  private cancelDiagnosticsTimer(): void {
    if (this.diagnosticsTimer === undefined) return;

    window.clearTimeout(this.diagnosticsTimer);
    this.diagnosticsTimer = undefined;
  }

  /**
   * 清空本面板 owner 在指定模型上的 marker
   * @param model 要清理的模型
   */
  private clearDiagnostics(model?: CodeEditorModel): void {
    const monacoModule = this.monacoModule;

    if (monacoModule === undefined || model === undefined) return;

    monacoModule.monaco.editor.setModelMarkers(model, CODE_MARKER_OWNER, []);
  }

  /**
   * 切换模型 / 释放面板前复位诊断：取消定时器、作废旧请求序号并清空当前模型的 marker
   */
  private resetDiagnostics(): void {
    this.cancelDiagnosticsTimer();
    this.diagnosticsToken += 1;
    this.clearDiagnostics(this.currentModel);
  }

  /**
   * 安排一次语法诊断：取消上一个定时器并把本次请求序号加一
   */
  private scheduleDiagnostics(): void {
    const model = this.currentModel;
    const monacoModule = this.monacoModule;

    if (model === undefined || monacoModule === undefined) return;

    // 注入源没有包裹模板时只做高亮，不请求 worker、不发 marker
    if (this.store.state.mode === CodePanelMode.FragmentSource && this.fragmentRequest?.wrapper === undefined) return;

    this.cancelDiagnosticsTimer();

    const token = ++this.diagnosticsToken;

    this.diagnosticsTimer = window.setTimeout((): void => {
      this.diagnosticsTimer = undefined;
      void this.runDiagnostics(monacoModule, model, token);
    }, CODE_DIAGNOSTICS_DEBOUNCE_MS);
  }

  /**
   * 向 worker 要一次语法诊断并发布 marker
   * @param monacoModule 懒加载得到的 Monaco 封装库模块
   * @param model 本次要检查的模型
   * @param token 本次请求序号
   */
  private async runDiagnostics(monacoModule: ICodeMonacoModule, model: CodeEditorModel, token: number): Promise<void> {
    const fragment = this.store.state.mode === CodePanelMode.FragmentSource;
    const wrapper = fragment ? this.fragmentRequest?.wrapper : undefined;
    const checkModel = fragment ? (this.checkModel ?? model) : model;

    await publishSyntaxDiagnostics({
      monaco: monacoModule,
      checkModel,
      languageId: this.store.state.languageId ?? model.getLanguageId(),
      markerModel: model,
      fragmentWrapper: wrapper,
      isCurrent: (): boolean =>
        token === this.diagnosticsToken && this.currentModel === model && (!fragment || this.checkModel === checkModel),
    });
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    this.initialized = true;

    const monacoModule = await import('@motajs/react-monaco-editor');

    this.monacoModule = monacoModule;
    this.applyTheme(monacoModule);
    this.configureDiagnostics(monacoModule);
    this.modelScope = new monacoModule.MonacoModelScope();
    this.pendingUnwatch = this.context.watchPendingChange((paths): void => this.refreshPendingWrites(paths));
    this.publish({ monacoReady: true });

    const fragment = this.fragmentRequest;

    if (fragment !== undefined) {
      this.initializeFragment(fragment);
      return;
    }

    const targetPath = this.targetPath;

    if (targetPath === undefined) {
      this.context.reportResourcePaths([]);
      return;
    }

    void this.openFile(targetPath);
  }

  /**
   * 建立注入源的可见模型与隐藏检查模型，并进入就绪态；不读任何文件
   * @param request 注入源打开请求
   */
  private initializeFragment(request: ICodeFragmentOpenRequest): void {
    const title = this.fragmentTitleOf();
    const language = this.store.state.languageId ?? 'plaintext';
    const extension = this.fragmentExtension;
    const modelScope = this.modelScope!;
    const visible = modelScope.get({
      id: `${this.id}:fragment`,
      value: request.content,
      language,
      uri: codeModelUriOf(this.id, title, extension),
    });

    this.currentModel = visible;
    this.currentText = request.content;
    this.baselineText = request.content;

    const wrapper = request.wrapper;

    this.checkModel =
      wrapper === undefined
        ? undefined
        : modelScope.get({
            id: `${this.id}:check`,
            value: composeFragmentText(request.content, wrapper),
            language,
            uri: codeModelUriOf(`${this.id}:check`, title, extension),
          });

    this.context.reportResourcePaths([]);
    this.publish({
      status: CodePanelStatus.Ready,
      mode: CodePanelMode.FragmentSource,
      title,
      languageId: language,
      dirty: false,
      readOnly: request.onSave === undefined,
      notice: undefined,
      noticeError: false,
    });
    this.scheduleDiagnostics();
  }

  /**
   * 打开一个文件：先问是否已在别的标签打开、再拦脏、最后经资源层读取并建模型
   * @param path 要打开的文件路径
   */
  async openFile(path: string): Promise<void> {
    if (path === this.currentPath && this.store.state.status !== CodePanelStatus.Error) return;
    if (this.context.focusResourceTab(path)) return;
    if (this.isDirty()) {
      this.publish({ notice: '当前文件有未保存的改动，请先保存后再切换文件。', noticeError: true });
      return;
    }

    this.currentPath = path;
    this.targetPath = path;
    this.resetDiagnostics();
    this.publish({
      status: CodePanelStatus.Loading,
      path,
      title: baseName(path),
      notice: undefined,
      noticeError: false,
    });

    try {
      const resource = await this.context.requestResource(path);

      if (resource === null) {
        this.publish({ status: CodePanelStatus.Error, notice: '资源不存在', noticeError: true });
        return;
      }

      const content = await resource.request();

      if (content === undefined) {
        this.publish({ status: CodePanelStatus.Error, notice: '资源不存在', noticeError: true });
        return;
      }

      const text = typeof content === 'string' ? content : new TextDecoder().decode(content);
      const extension = codeExtensionOf(path);
      const language = codeLanguageOf(path, this.capabilities.languageMap);
      const model = this.modelScope!.get({
        id: path,
        value: text,
        language,
        uri: codeModelUriOf(this.id, path, extension),
      });

      this.currentModel = model;
      this.currentText = text;
      this.baselineText = text;
      this.context.reportResourcePaths([path]);
      this.publish({
        status: CodePanelStatus.Ready,
        path,
        title: baseName(path),
        languageId: language,
        dirty: false,
        notice: undefined,
        noticeError: false,
      });
      this.scheduleDiagnostics();
    } catch (error) {
      this.publish({
        status: CodePanelStatus.Error,
        path,
        title: baseName(path),
        notice: toErrorMessage(error),
        noticeError: true,
      });
    }
  }

  /**
   * 唯一保存入口：未改动短路、JSON 门禁、存在性探测、写资源缓冲并立刻落盘
   *
   * 存在性只能由 `IResource.request()` 判定：`IEditorPanelContext.requestResource` 永远返回句柄，
   * 只有真正请求内容时缺失文件才会抛错。文件已被外部删除时改走 `IEditorPanelContext.createResource`
   * 按原路径重建（D-26），这是唯一绕过 5 秒写缓冲的例外——不建索引左栏就看不到该行。
   * @returns 保存失败的原因；成功、未改动或本来无需写盘时为 undefined
   */
  async save(): Promise<string | undefined> {
    if (this.saving) return '保存尚未结束';

    if (this.store.state.mode === CodePanelMode.FragmentSource) return this.saveFragment();

    const path = this.currentPath;

    if (path === undefined) return '没有可保存的文件';

    // 未改动短路：内容等于基线且没有待写时静默返回，不写盘、不改基线、不动通知行
    if (!this.isDirty()) return undefined;

    // 保存期间不再补发诊断：作废待发与在途请求，避免落盘动作与 worker 计算互相拖慢
    this.cancelDiagnosticsTimer();
    this.diagnosticsToken += 1;

    const parsed = parseCodeJson(this.currentText);

    if (this.store.state.languageId === 'json' && !parsed.ok) {
      const message = `JSON 解析失败，无法保存：${parsed.error ?? '未知解析错误'}`;

      this.publish({ notice: message, noticeError: true });
      return message;
    }

    this.saving = true;
    const snapshot = this.currentText;

    this.publish({ saving: true, notice: undefined, noticeError: false });

    try {
      const resource = await this.context.requestResource(path);

      if (resource === null) throw new Error('无法打开资源');

      let existing: ResourceContent | undefined;

      try {
        existing = await resource.request();
      } catch {
        existing = undefined;
      }

      if (existing === undefined) {
        const created = await this.context.createResource(path, snapshot);

        if (created === null) throw new Error('无法重建已删除的文件');
      } else {
        await resource.write(snapshot);
      }

      await this.context.flushResource(path);

      // 基线只抬到「保存时的快照」：保存期间继续输入的内容仍然算脏（与 MapPanel.save 同口径）
      this.baselineText = snapshot;
      this.publish({
        saving: false,
        dirty: this.isDirty(),
        reloadToken: this.store.state.reloadToken + 1,
        notice: '已保存',
        noticeError: false,
      });
      return undefined;
    } catch (error) {
      const message = toErrorMessage(error);

      this.publish({ saving: false, notice: `保存失败：${message}`, noticeError: true });
      return message;
    } finally {
      this.saving = false;
    }
  }

  /**
   * 注入源保存：先过 JSON 门禁，再把可见片段交给调用方的 `onSave`；失败保留内容与脏标记
   * @returns 保存失败的原因；成功、没有保存回调或无需保存时为 undefined
   */
  private async saveFragment(): Promise<string | undefined> {
    const request = this.fragmentRequest;
    const onSave = request?.onSave;

    if (request === undefined || onSave === undefined) return undefined;

    // 保存期间不再补发诊断：作废待发与在途请求
    this.cancelDiagnosticsTimer();
    this.diagnosticsToken += 1;

    const parsed = parseCodeJson(this.currentText);

    if (this.store.state.languageId === 'json' && !parsed.ok) {
      const message = `JSON 解析失败，无法保存：${parsed.error ?? '未知解析错误'}`;

      this.publish({ notice: message, noticeError: true });
      return message;
    }

    this.saving = true;
    const snapshot = this.currentText;

    this.publish({ saving: true, notice: '正在保存…', noticeError: false });

    try {
      await onSave(snapshot);

      // 基线只抬到「保存时的快照」：保存期间继续输入的内容仍然算脏
      this.baselineText = snapshot;
      this.publish({ saving: false, dirty: this.isDirty(), notice: '已保存', noticeError: false });
      return undefined;
    } catch (error) {
      const message = toErrorMessage(error);

      this.publish({ saving: false, notice: `保存失败：${message}`, noticeError: true });
      return message;
    } finally {
      this.saving = false;
    }
  }

  /**
   * 把编辑器内容清回基线：草稿与脏标记一起消失，模型内容也退回基线
   */
  private discardDraft(): void {
    const baseline = this.baselineText;

    this.currentText = baseline;

    const model = this.currentModel;

    if (model !== undefined && model.getValue() !== baseline) model.setValue(baseline);

    this.refreshDirty();
  }

  /**
   * 结算一次关闭询问：三支都收起弹窗（保存失败时留在屏上显示原因），并唤醒等待中的 `CodePanel.onRequestClose`
   *
   * 结算函数只取一次并立刻清空，因此重复点按不会二次结算。
   * @param choice 用户的选择
   * @param error 保存失败的原因；有值时弹窗留在屏幕上并把原因显示出来
   */
  private settleCloseDialog(choice: PanelCloseChoice, error?: string): void {
    const resolve = this.closeDialogResolve;

    this.closeDialogResolve = undefined;
    this.publishCloseDialog(error === undefined ? { open: false } : { open: true, error });

    if (resolve !== undefined) resolve(choice);
  }

  /**
   * 响应关闭弹窗上的一个选择：保存分支先落盘，失败时留在弹窗里并结算为取消
   * @param choice 用户的选择
   */
  private async handleCloseChoice(choice: PanelCloseChoice): Promise<void> {
    if (choice === PanelCloseChoice.Discard) {
      // 弹窗上点「不保存关闭」当场就清掉待写与草稿；外壳随后投递的 `CodePanel.onDiscard` 因此是空操作
      this.discardCurrentDraft();
      this.settleCloseDialog(PanelCloseChoice.Discard);
      return;
    }

    if (choice !== PanelCloseChoice.Save) {
      this.settleCloseDialog(choice);
      return;
    }

    this.publishCloseDialog({ open: true, saving: true });

    const error = await this.save();

    if (error === undefined) {
      this.settleCloseDialog(PanelCloseChoice.Save);
      return;
    }

    // 失败仍结算为取消：外壳据此保留标签，不会因为等一个永不结算的 Promise 而卡住
    this.settleCloseDialog(PanelCloseChoice.Cancel, error);
  }

  /**
   * 把关闭弹窗状态写进面板级订阅源（全仓唯一写入口，保证只有一份状态）
   * @param state 新的弹窗状态
   */
  private publishCloseDialog(state: ICodeCloseDialogState): void {
    this.publish({ closeDialog: state });
  }

  /**
   * 经资源层读取一个路径的当前文本
   *
   * 必须走 `IResource.request()`：`IEditorPanelContext.requestResource` 永远返回句柄，
   * 只有真正请求内容时缺失文件才会抛错，读取失败与文件不存在都归成 undefined。
   * @param path 要读取的路径
   * @returns 文本内容；资源不存在或读取失败时为 undefined
   */
  private async readExternalText(path: string): Promise<string | undefined> {
    try {
      const resource = await this.context.requestResource(path);

      if (resource === null) return undefined;

      const content = await resource.request();

      if (content === undefined) return undefined;

      return typeof content === 'string' ? content : new TextDecoder().decode(content);
    } catch {
      return undefined;
    }
  }

  /**
   * 用外部文本替换当前内容与基线；编辑器不重挂，Monaco 的视图状态（光标 / 滚动位置）保持不变
   * @param path 当前文件路径
   * @param text 外部文本
   */
  private applyExternalText(path: string, text: string): void {
    this.currentText = text;
    this.baselineText = text;

    const model = this.currentModel;

    if (model === undefined) {
      // 编辑器已被卸载（此前进入过「文件已被删除」态）：按新内容重新打开，避免停在「就绪但没有模型」
      this.currentPath = undefined;
      void this.openFile(path);
      return;
    }

    if (model.getValue() !== text) model.setValue(text);

    // 外部内容不在视图状态里，视图用的浅比较不会因它重画；递增左栏令牌既让文件浏览器重读目录，
    // 也保证这一帧真的重渲（编辑器实例不重建，Monaco 视图状态因此保留）
    this.publish({
      status: CodePanelStatus.Ready,
      dirty: this.isDirty(),
      notice: undefined,
      noticeError: false,
      reloadToken: this.store.state.reloadToken + 1,
    });
  }

  /**
   * 记录一条待决的外部冲突并让共享冲突弹窗打开（同一个槽位同时服务「改」与「删」）
   * @param path 发生外部变化的当前文件路径
   * @param kind 变化种类
   * @param text 冲突时读到的外部原文；删除冲突为 undefined
   */
  private openConflict(path: string, kind: EditorFileChangeKind, text: string | undefined): void {
    this.conflictKind = kind;
    this.conflictText = text;
    this.publish({ conflict: { path } });
  }

  /**
   * 清掉待决冲突与弹窗；不清草稿、不改基线
   */
  private clearConflict(): void {
    this.conflictKind = undefined;
    this.conflictText = undefined;
    this.publish({ conflict: undefined });
  }

  /**
   * 冲突弹窗选「放弃我的改动并刷新」：先丢弃该路径还没落盘的内容，再换外部那一份
   *
   * 丢弃必须发生在换内容之前：待写条目留着的话，5 秒后会把被放弃的草稿写回磁盘，等于用旧草稿
   * 覆盖用户刚接受的外部内容。删除冲突改走「已删除」态。
   */
  private discardConflict(): void {
    const path = this.currentPath;
    const kind = this.conflictKind;
    const text = this.conflictText;

    this.clearConflict();

    if (path === undefined) return;

    this.context.discardPendingResource(path);

    if (kind === EditorFileChangeKind.Delete) {
      this.enterDeletedState();
      return;
    }

    if (text === undefined) {
      this.publish({ notice: '读取外部改动失败，已保留你的改动', noticeError: true });
      return;
    }

    this.applyExternalText(path, text);
  }

  /**
   * 冲突弹窗选「保留我的改动，下次保存覆盖」：草稿留着，只把基线换成外部内容
   *
   * 换基线之后当前草稿仍与基线不同，因此「未保存」保留；下一次保存写入草稿、覆盖外部修改。
   * 删除冲突没有可换的外部内容，基线与草稿都不动，保存时按原路径重建文件（D-26）。
   */
  private keepConflict(): void {
    const kind = this.conflictKind;
    const text = this.conflictText;

    this.clearConflict();

    if (kind === EditorFileChangeKind.Change && text !== undefined) this.baselineText = text;

    this.publish({ dirty: this.isDirty() });
  }

  /**
   * 当前文件被外部删除：干净就进「文件已被删除」态，有草稿则先弹冲突弹窗
   * @param path 被删除的当前文件路径
   */
  private handleExternalDelete(path: string): void {
    if (this.isDirty()) {
      this.openConflict(path, EditorFileChangeKind.Delete, undefined);
      return;
    }

    this.enterDeletedState();
  }

  /**
   * 切到「文件已被删除」态：卸载编辑器、让左栏重读，并释放本标签对该路径的占用
   */
  private enterDeletedState(): void {
    this.resetDiagnostics();
    this.currentModel = undefined;
    this.context.reportResourcePaths([]);
    this.publish({
      status: CodePanelStatus.Deleted,
      dirty: false,
      saving: false,
      notice: undefined,
      noticeError: false,
      reloadToken: this.store.state.reloadToken + 1,
    });
  }

  /**
   * 调封装库的格式化能力处理当前文档
   */
  async formatDocument(): Promise<void> {
    const editor = this.editorRef;
    const module = this.monacoModule;

    if (editor === undefined || module === undefined) return;

    try {
      const formatted = await module.formatMonacoDocument(editor);

      if (!formatted) this.publish({ notice: '格式化失败：格式化的结果为空。', noticeError: true });
    } catch (error) {
      this.publish({ notice: `格式化失败：${toErrorMessage(error)}`, noticeError: true });
    }
  }

  /**
   * 按 Monaco 动作标识执行编辑器自带动作
   * @param actionId Monaco 动作标识
   */
  runCommand(actionId: string): void {
    this.editorRef?.getAction(actionId)?.run();
  }

  /**
   * 更新编辑器字号；越界或非法值回退到上一个合法值
   * @param size 新字号
   */
  setFontSize(size: number): void {
    const next = Math.round(size);

    if (!Number.isFinite(next) || next < CODE_FONT_SIZE_MIN || next > CODE_FONT_SIZE_MAX) return;

    this.fontSize = next;
    this.editorRef?.updateOptions({ fontSize: next });
    this.publish({ fontSize: next });
  }

  /**
   * 切换编辑器加粗
   * @param bold 是否加粗
   */
  setFontBold(bold: boolean): void {
    this.bold = bold;
    this.editorRef?.updateOptions({ fontWeight: bold ? 'bold' : 'normal' });
    this.publish({ bold });
  }

  render(): FC {
    return this.component;
  }

  getTitle(): string {
    if (this.store.state.mode === CodePanelMode.FragmentSource) return this.fragmentTitleOf();

    const path = this.currentPath;

    return path === undefined ? CODE_PANEL_NAME : baseName(path);
  }

  async dispose(): Promise<void> {
    this.resetDiagnostics();
    this.modelListenerDispose?.dispose();
    this.pendingUnwatch?.();
    this.modelScope?.dispose();

    this.modelListenerDispose = undefined;
    this.pendingUnwatch = undefined;
    this.modelScope = undefined;
    this.currentModel = undefined;
    this.checkModel = undefined;
    this.editorRef = undefined;
  }

  async onFocus(): Promise<void> {}

  async onBlur(): Promise<void> {}

  /**
   * 切入本面板：外壳可能投递一次「打开参数」，其中带锚点选区时按「跳文件 + 选中」处理
   *
   * 参数里没有可识别的锚点选区时与今天完全一样（空实现）。目标文件不是当前文件时先走
   * `CodePanel.openFile`（自带脏拦截与去重短路）；只有确实切到了目标文件才记录选区并递增
   * `revealToken`。本方法不新建标签、不写盘、不改保存基线。
   * @param param 外壳投递的打开参数
   */
  async onSwitchIn(param?: Record<string, unknown>): Promise<void> {
    const range = readCodeRangeOpenParam(param);

    if (range === undefined) return;

    if (this.currentPath !== range.path) await this.openFile(range.path);

    if (this.currentPath !== range.path) return;

    this.setSelectionRange(range.selection);
    this.publish({ revealToken: this.store.state.revealToken + 1 });
  }

  /**
   * 切走标签时的落点：只把当前草稿写进资源写缓冲，不立刻落盘、不弹框，也不把错误抛给外壳
   *
   * 外壳会 await 本方法后才让下一个面板切入，所以这里必须确定性返回；写盘失败只在通知行提示。
   */
  async onSwitchOut(): Promise<void> {
    if (this.store.state.mode !== CodePanelMode.FileSource) return;

    const path = this.currentPath;

    if (path === undefined || !this.isDirty()) return;

    try {
      const resource = await this.context.requestResource(path);

      if (resource === null) throw new Error('无法打开资源');

      await resource.write(this.currentText);
    } catch (error) {
      this.publish({ notice: `保存失败：${toErrorMessage(error)}`, noticeError: true });
    }
  }

  /**
   * 用户点标签上的关闭：没有未保存改动就直接放行；有脏改动才在面板根上弹三态框等选择
   * @returns 保存并关闭 / 不保存关闭 / 取消关闭
   */
  async onRequestClose(): Promise<PanelCloseChoice> {
    if (!this.isDirty()) {
      // 注入源干净关闭必须返回 Discard：只有 Discard 会让外壳投递 onDiscard，
      // 从而回调调用方的 onCancel；返回 Save 会让调用方的 Promise 永远悬着
      return this.store.state.mode === CodePanelMode.FragmentSource ? PanelCloseChoice.Discard : PanelCloseChoice.Save;
    }

    this.publishCloseDialog({ open: true, saving: false });

    return new Promise<PanelCloseChoice>((resolve) => {
      this.closeDialogResolve = resolve;
    });
  }

  /**
   * 用户选择「不保存关闭」时由外壳投递：文件源清掉待写与草稿；注入源清掉草稿并回调调用方取消
   *
   * 先丢弃该路径还没落盘的内容，否则 5 秒后定时器会把刚被丢弃的改动写回磁盘。
   */
  onDiscard(): void {
    this.closeDialogResolve = undefined;
    this.publishCloseDialog({ open: false });

    if (this.store.state.mode === CodePanelMode.FragmentSource) {
      this.discardDraft();
      this.fragmentRequest?.onCancel?.();
      return;
    }

    this.discardCurrentDraft();
  }

  /**
   * 丢弃当前文件的待写与草稿：先丢资源写缓冲里的待写，再清内存草稿；不碰关闭弹窗
   *
   * 顺序不能反：待写条目留着的话，5 秒后定时器会把刚被丢弃的改动写回磁盘。
   */
  private discardCurrentDraft(): void {
    const path = this.currentPath;

    if (path !== undefined) this.context.discardPendingResource(path);

    this.discardDraft();
  }

  async onUpdateResource(): Promise<void> {}

  /**
   * 外壳复用标签前询问：本面板是否正卡在一个还没表态的外部冲突里
   * @returns 冲突弹窗开着时为 true
   */
  hasPendingConflict(): boolean {
    return this.store.state.conflict !== undefined;
  }

  /**
   * 资源层报告某个路径发生变化：当前文件按变化种类处理，其它路径只让左栏重读
   *
   * 只有非当前路径、或当前内容与外部内容相同时才是安全的：前者不碰编辑器，后者是编辑器自己写盘的
   * 回声（外部内容 === 当前文本），两者都不重读、不弹冲突框。当前文件真有外部改动时，干净则静默重读，
   * 脏则交给冲突弹窗，删除则进入删除两态；冲突弹窗开着期间同一路径的重复通知直接丢弃，一次变化只处理一次。
   * @param identifier 资源统一标识符
   * @param kind 变化种类
   */
  async onResourceChange(identifier: IResourceIdentifier, kind: EditorFileChangeKind): Promise<void> {
    if (this.store.state.mode === CodePanelMode.FragmentSource) return;

    const path = this.currentPath;

    if (path === undefined || identifier !== path) {
      this.publish({ reloadToken: this.store.state.reloadToken + 1 });
      return;
    }

    if (this.store.state.conflict !== undefined) return;

    if (kind === EditorFileChangeKind.Delete) {
      this.handleExternalDelete(path);
      return;
    }

    const text = await this.readExternalText(path);

    if (text === undefined) {
      this.publish({ notice: '读取外部改动失败，已保留你的改动', noticeError: true });
      return;
    }

    if (text === this.currentText) return;

    if (this.isDirty()) {
      this.openConflict(path, kind, text);
      return;
    }

    this.applyExternalText(path, text);
  }

  async undo(): Promise<void> {}

  async redo(): Promise<void> {}
}
