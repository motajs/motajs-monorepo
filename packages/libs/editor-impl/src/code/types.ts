import { IFileEntry, PanelCloseChoice } from '@motajs/editor-core';
import { Store } from '@tanstack/store';

// 代码面板的域类型：面板状态、模式、视图快照与各组件入参。
// 本文件只做声明，任何可变状态都留在面板实例字段里。

/**
 * Monaco 封装库模块的类型，让面板把它存成实例字段而不静态引入
 */
export type ICodeMonacoModule = typeof import('@motajs/react-monaco-editor');

export const enum CodePanelStatus {
  /** 尚未选择文件 */
  Empty,
  /** 正在读取文件 */
  Loading,
  /** 文件已就绪 */
  Ready,
  /** 文件读取失败 */
  Error,
  /** 文件已被外部删除 */
  Deleted,
}

export const enum CodePanelMode {
  /** 文件源模式：从项目文件读取并在保存时写回 */
  FileSource,
  /** 注入源模式：内容由调用方注入，保存经回调回传 */
  FragmentSource,
}

export const enum CodePanelTheme {
  /** 浅色 */
  Light,
  /** 深色 */
  Dark,
}

export interface ICodePanelTarget {
  /** 要打开的文件路径 */
  readonly path: string;
}

export interface ICodeAnchorSelection {
  /** 选区起点锚点字符串 */
  readonly startAnchor: string;
  /** 选区终点锚点字符串 */
  readonly endAnchor: string;
}

export interface ICodeCloseDialogState {
  /** 关闭三态弹窗是否打开 */
  readonly open: boolean;

  /** 是否正在保存 */
  readonly saving?: boolean;

  /** 保存失败的原因 */
  readonly error?: string;
}

export interface ICodePendingConflict {
  /** 发生外部变化的文件路径 */
  readonly path: string;
}

export interface ICodeEditorCapabilities {
  /** 可打开扩展名的完整集合；给出时整份替换内置集合 */
  readonly extensions?: readonly string[];

  /** 扩展名到 Monaco 语言 id 的覆盖表；按扩展名逐键覆盖内置映射 */
  readonly languageMap?: Readonly<Record<string, string>>;

  /** 宿主按自己的外壳主题注入；缺省为 Light，面板只在初始化时应用一次 */
  readonly theme?: CodePanelTheme;
}

export interface ICodePanelViewState {
  /** 面板数据状态 */
  readonly status: CodePanelStatus;

  /** 当前模式 */
  readonly mode: CodePanelMode;

  /** 当前文件路径；未选文件或注入源模式为 undefined */
  readonly path?: string;

  /** 标签页标题 */
  readonly title?: string;

  /** 当前 Monaco 语言 id */
  readonly languageId?: string;

  /** 是否存在未保存的改动 */
  readonly dirty: boolean;

  /** 是否正在保存 */
  readonly saving: boolean;

  /** 通知行的普通文案 */
  readonly notice?: string;

  /** 通知行是否为错误态 */
  readonly noticeError: boolean;

  /** 是否只读 */
  readonly readOnly: boolean;

  /** Monaco 模块是否已加载完成 */
  readonly monacoReady: boolean;

  /** 左栏文件浏览器的刷新令牌 */
  readonly reloadToken: number;

  /** 选区应用令牌；与 reloadToken 分开，避免每次选中都让左栏重读目录 */
  readonly revealToken: number;

  /** 编辑器字号 */
  readonly fontSize: number;

  /** 编辑器是否加粗 */
  readonly bold: boolean;

  /** 关闭三态弹窗状态 */
  readonly closeDialog: ICodeCloseDialogState;

  /** 待处理的外部变化冲突；无冲突时为 undefined */
  readonly conflict?: ICodePendingConflict;
}

export interface ICodeStatusBlockProps {
  /** 要渲染的状态块 */
  readonly status: CodePanelStatus;

  /** 状态标题 */
  readonly title?: string;

  /** 状态说明文案 */
  readonly description?: string;

  /** 读取失败后的重试回调；缺省时不渲染重试按钮 */
  onRetry?(): void;
}

export interface ICodeToolbarProps {
  /** 当前模式 */
  readonly mode: CodePanelMode;

  /** 文件源模式的当前文件路径；注入源模式为 undefined */
  readonly path?: string;

  /** 是否显示「未保存」标记 */
  readonly dirty: boolean;

  /** 是否正在保存 */
  readonly saving: boolean;

  /** 保存按钮是否可用 */
  readonly canSave: boolean;

  /** 保存按钮禁用时的原因提示 */
  readonly saveDisabledReason?: string;

  /** 格式化按钮是否可用 */
  readonly canFormat: boolean;

  /** 格式化按钮禁用时的原因提示 */
  readonly formatDisabledReason?: string;

  /** 常用命令按钮是否可用 */
  readonly canRunAction: boolean;

  /** 注入源是否为只读；文件源模式恒为 false */
  readonly readOnly: boolean;

  /** 当前编辑器字号 */
  readonly fontSize: number;

  /** 当前编辑器是否加粗 */
  readonly bold: boolean;

  /** 点击保存 */
  onSave(): void;

  /** 点击格式化 */
  onFormat(): void;

  /**
   * 执行一个 Monaco 编辑动作
   * @param actionId Monaco 动作标识，如 `editor.action.commentLine`
   */
  onRunAction(actionId: string): void;

  /**
   * 修改编辑器字号
   * @param fontSize 新字号
   */
  onChangeFontSize(fontSize: number): void;

  /**
   * 切换编辑器加粗
   * @param bold 是否加粗
   */
  onChangeBold(bold: boolean): void;
}

export interface ICodeAppearancePopoverProps {
  /** 当前字号 */
  readonly fontSize: number;

  /** 当前是否加粗 */
  readonly bold: boolean;

  /**
   * 字号变更回调
   * @param fontSize 新字号
   */
  onChangeFontSize(fontSize: number): void;

  /**
   * 加粗切换回调
   * @param bold 是否加粗
   */
  onChangeBold(bold: boolean): void;
}

export interface ICodePanelViewProps {
  /** 面板发布的视图快照；视图用 `useStore` 订阅 */
  readonly store: Store<ICodePanelViewState>;

  /** 懒加载得到的 Monaco 封装库模块；尚未加载完成时为 undefined */
  readonly monaco?: ICodeMonacoModule;

  /**
   * 读取某目录的直接子条目，供文件源模式左栏使用
   * @param path 目录路径；根目录为空串
   * @returns 该目录的直接子条目
   */
  loadChildren(path: string): Promise<readonly IFileEntry[]>;

  /**
   * 文件行过滤：按可打开扩展名集合判断
   * @param path 文件路径
   * @returns 该文件是否可作为代码文件打开
   */
  filterPath(path: string): boolean;

  /**
   * 点击左栏文件行
   * @param path 被点击的文件路径
   */
  onOpenFile(path: string): void;

  /**
   * 编辑器内容变化
   * @param text 变化后的整份文本
   */
  onChangeText(text: string): void;

  /**
   * 编辑器挂载完成，面板借此持有编辑器实例
   * @param editor 挂载完成的 Monaco 编辑器实例
   */
  onEditorMount(editor: Parameters<ICodeMonacoModule['formatMonacoDocument']>[0]): void;

  /** 点击保存 */
  onSave(): void;

  /** 点击格式化 */
  onFormat(): void;

  /**
   * 执行一个 Monaco 编辑动作
   * @param actionId Monaco 动作标识
   */
  onRunAction(actionId: string): void;

  /**
   * 修改编辑器字号
   * @param fontSize 新字号
   */
  onChangeFontSize(fontSize: number): void;

  /**
   * 切换编辑器加粗
   * @param bold 是否加粗
   */
  onChangeBold(bold: boolean): void;

  /** 读取失败后点击「重试」 */
  onRetry(): void;

  /**
   * 关闭三态弹窗上的选择
   * @param choice 保存并关闭 / 不保存关闭 / 取消
   */
  onCloseChoice(choice: PanelCloseChoice): void;

  /** 冲突弹窗选择「放弃我的改动并刷新」 */
  onConflictDiscard(): void;

  /** 冲突弹窗选择「保留我的改动，下次保存覆盖」 */
  onConflictKeep(): void;

  /**
   * 视图在令牌变化时回调面板应用选区
   */
  onRevealSelection(): void;
}
