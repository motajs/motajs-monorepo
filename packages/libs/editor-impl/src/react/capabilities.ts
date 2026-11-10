import { ReactNode } from 'react';
import {
  IAssetCategory,
  IAssetPickerOpenRequest,
  IAssetPickerResult,
  ICodeEditorOpenRequest,
  ICodeFragmentOpenRequest,
  IEventEditorOpenRequest,
  IMultiSelectOpenRequest,
  IMultiSelectResult,
  IPointSelectOpenRequest,
  IPointSelectResult,
  ITablePreset,
} from './types';

// 注入式能力接缝：表格经此触达外部编辑器与宿主能力，而不导入宿主或引擎代码。
// 每个能力都可缺省，缺省时表格优雅降级；本文件只声明契约，不实现任何组件。

export interface ICodeEditorOpener {
  /**
   * 在代码编辑器中打开一份内容并返回编辑结果
   * @param request 打开请求，携带标题与待编辑的整份内容
   * @returns 用户确认后的内容；用户取消时为 null
   */
  open(request: ICodeEditorOpenRequest): Promise<string | null>;
}

export interface ICodePanelOpener {
  /**
   * 在代码面板里打开一个注入源标签
   *
   * 每次调用都新开一个标签，不参与路径去重；编辑结果经请求里的 `onSave` / `onCancel` 回传，
   * 本方法返回时标签已经创建，但不等用户编辑完成。
   * @param request 注入源打开请求，携带标题、内容与可选的保存 / 取消回调
   */
  open(request: ICodeFragmentOpenRequest): void;
}

export interface IEventEditorOpener {
  /**
   * 在事件编辑器中打开一份内容并返回编辑结果
   * @param request 打开请求，携带标题与待编辑的整份内容
   * @returns 用户确认后的内容；用户取消时为 null
   */
  open(request: IEventEditorOpenRequest): Promise<string | null>;
}

export interface IMultiSelectOpener {
  /**
   * 打开通用多选弹窗并返回选中结果
   * @param request 打开请求，携带候选项与初始选中项
   * @returns 用户确认后的选中结果；用户取消时为 null
   */
  open(request: IMultiSelectOpenRequest): Promise<IMultiSelectResult | null>;
}

export interface IPointSelectOpener {
  /**
   * 打开坐标选择弹窗并返回选中坐标
   * @param request 打开请求，携带标题与可选初始坐标
   * @returns 用户确认后的坐标；用户取消时为 null
   */
  open(request: IPointSelectOpenRequest): Promise<IPointSelectResult | null>;
}

export interface ITablePanelOpener {
  /**
   * 打开一个已经设好目标的表格面板
   *
   * 路径**只用于去重**：宿主必须把它原样交给外壳的打开入口，让外壳认出「这份内容已经开在某个标签里」；
   * 宿主不得用它决定打开什么（打开什么仍由 `param` 决定），也不得据此写盘。
   * @param param 打开参数，具体形状由表格面板声明、组合根收窄
   * @param path 要打开的那份内容对应的文件路径，原样交给外壳做去重键
   */
  open(param: Record<string, unknown>, path: string): Promise<void>;
}

export interface ICopyCapability {
  /**
   * 把文本写入剪贴板
   * @param text 要复制的文本
   */
  copyText(text: string): Promise<void>;
}

export interface IAssetPickerOpener {
  /**
   * 打开素材选择器并返回选中结果
   * @param request 打开请求，携带标题与可选分类、是否多选、初始选中
   * @returns 用户确认后的选中结果；用户取消时为 null
   */
  open(request: IAssetPickerOpenRequest): Promise<IAssetPickerResult | null>;
}

export interface IAssetEditorCapabilities {
  /** 分类清单（含各分类的回退 schema）；缺省时素材能力不可用 */
  readonly categories?: readonly IAssetCategory[];
  /** 默认素材选择器；缺省时无法经接缝选素材 */
  readonly picker?: IAssetPickerOpener;
}

export interface ITableEditorCapabilities {
  /** 代码编辑器打开器；缺省时代码编辑能力不可用 */
  readonly codeEditor?: ICodeEditorOpener;
  /** 代码面板打开器；缺省时代码编辑能力不可用 */
  readonly codePanel?: ICodePanelOpener;
  /** 事件编辑器打开器；缺省时事件编辑能力不可用 */
  readonly eventEditor?: IEventEditorOpener;
  /** 通用多选打开器；缺省时多选能力不可用 */
  readonly multiSelect?: IMultiSelectOpener;
  /** 坐标选择打开器；缺省时坐标选择能力不可用 */
  readonly pointSelect?: IPointSelectOpener;
  /** 表格面板打开器（「编辑 Schema」使用）；缺省时无法新开表格面板 */
  readonly tablePanel?: ITablePanelOpener;
  /** 组合根注入的预设表清单，「打开表格」列表上半区渲染；缺省时列表只显示目录树 */
  readonly tablePresets?: readonly ITablePreset[];
  /** 剪贴板复制能力；缺省时复制动作降级为不可用 */
  readonly copy?: ICopyCapability;
  /** 素材能力（分类清单 + 默认选择器）；缺省时素材选择不可用 */
  readonly asset?: IAssetEditorCapabilities;
}

export interface ITableCapabilitiesProviderProps {
  /** 注入给表格的外部编辑器能力包；未提供任何能力时为 undefined */
  readonly capabilities?: ITableEditorCapabilities;
  /** Provider 包裹的子树 */
  readonly children: ReactNode;
}
