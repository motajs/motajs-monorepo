import { PanelCloseChoice } from '@motajs/editor-core';
import { Store } from '@tanstack/store';
import { KeyboardEvent, PointerEvent, ReactNode, Ref } from 'react';
import { IAssetPickerOpener, ICopyCapability, IPointSelectOpener } from '../react/capabilities';

// 事件编辑器的域类型：中立树、积木注册表、事件集端口、双向转译器、只读查询面、注入能力、
// 面板视图状态、撤销载荷与各组件入参。本文件只做声明，不含任何函数体或运行时逻辑。

export const enum BlockParamKind {
  /** 不变参数：一段固定文字，颜色可配，缺省跟随主题文字色；不进事件数据 */
  Text,
  /** 不变参数：本行内一条竖向分隔线，左右 margin 可配 */
  Divider,
  /** 不变参数：强制后续参数换到下一行，并在两行之间画一条横向分隔线 */
  LineBreak,
  /** 单行输入：可配宽度，内容可含换行；值 string */
  Input,
  /** 多行输入：前后强制换行、撑满一整行、默认最高 3 行可配；值 string */
  MultiLineInput,
  /** 单行代码：排版同单行输入；值 string */
  Code,
  /** 多行代码：排版同多行输入，兼收旧 Json 的文本；值 string */
  MultiLineCode,
  /** 复选框：勾选即提交；值 boolean */
  Checkbox,
  /** 调色板：允许 #RRGGBB / rgb() / rgba()，原样存；值 string */
  Color,
  /** 单选：候选项只能来自 options 函数；值 string */
  Select,
  /** 多选：块上只显示一个按钮，点击开对话框；值 string[] */
  MultiSelect,
  /** 子块参数：值是一个积木节点数组，可夹在任意其他参数之间 */
  SubBlock,
  /** 地图单点：值为坐标元组 */
  Point,
  /** 地图多点：值为坐标元组数组 */
  MultiPoint,
}

export const enum EventColorFormat {
  /** 取色器按十六进制显示与输入 */
  Hex,
  /** 取色器按 rgb 三通道显示与输入 */
  Rgb,
}

export const enum EventBlockTone {
  /** 中性底色：未声明 tone 的块与未知块 */
  Neutral,
  /** 控制与循环底色：条件 / 循环 / 否则 / 否 / 循环体 */
  Control,
  /** 文本底色：文本字面量 */
  Text,
  /** 返回值底色：返回值 */
  Return,
  /** 调用与演示底色：调用与演示积木 */
  Call,
  /** 注释底色：注释 */
  Comment,
}

export const enum RegistryDiagnosticLevel {
  /** 阻断注册：整包不落任何块 */
  Error,
  /** 不阻断注册：只提示，仍可继续 */
  Warning,
}

export const enum EventPanelStatus {
  /** 正在读取事件 / 事件列表 */
  Loading,
  /** 读取成功，可以渲染树或列表 */
  Ready,
  /** 读取失败，显示错误与重试入口 */
  Error,
}

export const enum EventViewMode {
  /** 积木树视图，默认视图 */
  Blocks,
  /** 中立结构可编辑文本视图 */
  Neutral,
  /** 真实格式只读文本视图 */
  Real,
}

export const enum EventSidebarView {
  /** 事件列表视图：打开面板时的默认视图 */
  Events,
  /** 积木调色板视图 */
  Palette,
}

export const enum EventPaletteDisplayMode {
  /** 完整显示：按块定义默认值只读预览积木与参数；默认值 */
  Full,
  /** 只显示名称：调色板项只显示块名 */
  NameOnly,
}

export const enum EventUndoType {
  /** 插入积木的撤销记录 */
  Insert,
  /** 删除积木（含子树）的撤销记录 */
  Delete,
  /** 拖动 / 键盘重排的撤销记录 */
  Move,
  /** 参数提交的撤销记录 */
  Param,
  /** 手写 JS 确定的撤销记录 */
  Code,
  /** 中立结构文本「应用到积木」的撤销记录 */
  ReplaceTree,
  /** 触发器修改的撤销记录 */
  Trigger,
  /** 不可撤销屏障：新建 / 删除 / 切换事件后登记，撤销碰到即停 */
  Barrier,
}

export const enum EventSearchAnchorKind {
  /** 插入到选中行之后、与选中行同深度；无选中时追加根末尾 */
  AfterRow,
  /** 插入到指定子块参数的末尾 */
  BodyEnd,
}

export const enum EventVisualNodeKind {
  /** 视觉树里的一个积木块 */
  Block,
  /** 视觉树里的子块参数区 */
  Body,
  /** 视觉树里的一条插入行 */
  Slot,
}

export const enum EventVisualCellKind {
  /** 一个参数控件格 */
  Param,
  /** 一段固定文字格 */
  Text,
  /** 一条竖向分隔线格 */
  Divider,
}

/**
 * 行路径字符串：从根到某个节点的纯整数下标链，段之间用 `.` 分隔。
 * 每一段都是该节点在父容器的参数数组或子块数组里的下标；根节点直接用根数组下标。
 * 示例：`0`、`0.1`、`0.1.2`。
 */
export type EventBlockPath = string;

export interface IEventBlockNode {
  /** 注册表里的块类型 id */
  readonly type: string;
  /** 按顺序存放的可变参数值；可选参数缺值就是 undefined 空位；子块参数的值是节点数组 */
  readonly params: readonly unknown[];
  /** 未注册块的原样载荷；存在时只允许移动 / 删除，不允许改参数 */
  readonly raw?: unknown;
}

export interface INeutralEvent {
  /** 中立结构版本，供将来迁移 */
  readonly version: number;
  /** 编辑器面向的触发器字符串 id；真实触发器值由事件记录原样保留 */
  readonly trigger: string;
  /** 根块数组 */
  readonly blocks: readonly IEventBlockNode[];
}

export interface IEventFlattenedRow {
  /** 该行对应的中立节点 */
  readonly node: IEventBlockNode;
  /** 该行的嵌套深度，从 0 开始 */
  readonly depth: number;
  /** 该行的路径字符串 */
  readonly path: EventBlockPath;
  /** 父行的路径；根行为 null */
  readonly parentPath: EventBlockPath | null;
  /** 在父容器（或根数组）里的下标 */
  readonly indexInParent: number;
}

export interface IEventSlotTarget {
  /** 落在哪个父行；根层为 null */
  readonly parentPath: EventBlockPath | null;
  /** 落在哪个 body；根层与值槽落点为 null */
  readonly bodyId: string | null;
  /** 该容器内的插入下标 */
  readonly index: number;
  /** 目标深度，供缩进与插入线定位 */
  readonly depth: number;
}

export interface IEventVisualSlot extends IEventSlotTarget {
  /** 节点判别键：插入行 */
  readonly kind: EventVisualNodeKind.Slot;
}

export interface IEventVisualBody {
  /** 节点判别键：子块区 */
  readonly kind: EventVisualNodeKind.Body;
  /** 子块参数标识 */
  readonly bodyId: string;
  /** 子块显示文案 */
  readonly label: string;
  /** 该子块区的嵌套深度 */
  readonly depth: number;
  /** 该子块区里的块 */
  readonly blocks: readonly IEventVisualBlock[];
  /** 该子块区末尾的插入行 */
  readonly slot: IEventVisualSlot;
}

export interface IEventVisualFlowCell {
  /** 格子种类：参数控件 / 固定文字 / 竖向分隔线 */
  readonly kind: EventVisualCellKind;
  /** 该格对应的参数实例；`Param` 格存在 */
  readonly param?: IEventBlockParam;
  /** 该格要显示的文字；`Text` 格存在 */
  readonly text?: string;
  /** 文字颜色；缺省时渲染端用主题文字色 */
  readonly textColor?: string;
  /** 分割线左外边距；`Divider` 格存在 */
  readonly marginLeft?: number;
  /** 分割线右外边距；`Divider` 格存在 */
  readonly marginRight?: number;
}

export interface IEventVisualFlowLine {
  /** 该行的横向格；子事件行是空数组 */
  readonly cells: readonly IEventVisualFlowCell[];
  /** 本行前是否画一条横向分隔线 */
  readonly separator: boolean;
  /** 子事件行携带的子块区；参数行没有 */
  readonly body?: IEventVisualBody;
}

export interface IEventVisualBlock {
  /** 节点判别键：积木块 */
  readonly kind: EventVisualNodeKind.Block;
  /** 该块的行路径 */
  readonly path: EventBlockPath;
  /** 该块的嵌套深度 */
  readonly depth: number;
  /** 父块路径；根块为 null */
  readonly parentPath: EventBlockPath | null;
  /** 该块所在子块参数；根块为 null */
  readonly bodyId: string | null;
  /** 在父容器或根数组里的下标 */
  readonly indexInParent: number;
  /** 该块对应的中立节点 */
  readonly node: IEventBlockNode;
  /** 该块的 schema；未注册时为 null */
  readonly schema: IEventBlockSchema | null;
  /** 按参数定义顺序编译出的块内流水线 */
  readonly flow: readonly IEventVisualFlowLine[];
  /** 该块的子块参数区 */
  readonly bodies: readonly IEventVisualBody[];
}

export interface IEventVisualTree {
  /** 根层的块 */
  readonly roots: readonly IEventVisualBlock[];
  /** 事件结尾的插入行；parentPath 与 bodyId 均为 null */
  readonly rootSlot: IEventVisualSlot;
}

/** 路径到行下标的查找表：行号列、范围选择与插入锚点靠它查表，避免每次渲染 O(N²) 扫描 */
export type IEventRowIndexMap = ReadonlyMap<EventBlockPath, number>;

/** 路径到子孙数的查找表：折叠提示「已折叠 N 个子块」直接查表，不递归统计 */
export type IEventDescendantCountMap = ReadonlyMap<EventBlockPath, number>;

export interface IEventTreeModel {
  /** 缓存的视觉树 */
  readonly visual: IEventVisualTree;
  /** 路径到行下标 */
  readonly rowIndexByPath: IEventRowIndexMap;
  /** 路径到子孙数 */
  readonly descendantCountByPath: IEventDescendantCountMap;
}

/**
 * 折叠状态：事件 id → 被折叠行的路径数组；只记被折叠的条目，空数组不写
 */
export interface IEventFoldState {
  readonly [eventId: string]: readonly EventBlockPath[];
}

export interface IEventPalettePreferences {
  /** 调色板显示模式 */
  readonly display: EventPaletteDisplayMode;
}

export interface IEventExternalInsertState {
  /** 外部插入线相对树内容顶部的像素位置 */
  readonly top: number;
  /** 插入后的块深度 */
  readonly depth: number;
}

export interface IEventPaletteDragState {
  /** 被拖的积木类型 id */
  readonly type: string;
  /** 当前落点；未命中为 null */
  readonly target: IEventSlotTarget | null;
  /** 本次拖拽是否已被 Escape / pointercancel 取消 */
  readonly cancelled: boolean;
}

export interface IEventSlotRect {
  /** 该落点 */
  readonly target: IEventSlotTarget;
  /** 落点相对树滚动容器内容坐标的上沿 */
  readonly top: number;
  /** 落点相对树滚动容器内容坐标的下沿 */
  readonly bottom: number;
}

/**
 * 槽位矩形采集选项
 */
export interface IEventSlotRectOptions {
  /** 是否采集插入行落点；多选时为 false，几何采集不再产插入落点 */
  readonly includeInsertRows: boolean;
}

export interface IEventPointerPosition {
  /** 指针横坐标（视口坐标） */
  readonly x: number;
  /** 指针纵坐标（视口坐标） */
  readonly y: number;
}

export interface IEventDeleteZoneBounds {
  /** 删除区左边界（视口坐标，未扣安全留白）；只关心横向，纵向覆盖整列 */
  readonly left: number;
  /** 删除区右边界（视口坐标，未扣安全留白）；只关心横向，纵向覆盖整列 */
  readonly right: number;
}

export interface IEventBlockParamOption {
  /** 候选值；写回参数的就是它 */
  readonly value: string;
  /** 候选项显示文案 */
  readonly label: string;
}

export interface IEventBlockParam {
  /** 参数类型标签；判定类型只看它，不看类身份 */
  readonly kind: BlockParamKind;
  /** 可变参数占事件数据下标；不变参数不占 */
  readonly mutable: boolean;
  /** 可变参数的默认值；不写 = 可选参数（数据数组留 undefined 空位） */
  readonly defaultValue?: unknown;
}

export interface ITextParam extends IEventBlockParam {
  /** 参数类型标签：固定文字 */
  readonly kind: BlockParamKind.Text;
  /** 固定文字不占事件数据下标 */
  readonly mutable: false;
  /** 固定文字内容 */
  readonly text: string;
  /** 文字颜色；缺省跟随主题文字色 */
  readonly textColor?: string;
}

export interface IDividerParam extends IEventBlockParam {
  /** 参数类型标签：竖向分隔线 */
  readonly kind: BlockParamKind.Divider;
  /** 竖向分隔线不占事件数据下标 */
  readonly mutable: false;
  /** 左外边距 */
  readonly marginLeft?: number;
  /** 右外边距 */
  readonly marginRight?: number;
}

export interface ILineBreakParam extends IEventBlockParam {
  /** 参数类型标签：强制后续参数换行 */
  readonly kind: BlockParamKind.LineBreak;
  /** 换行不占事件数据下标 */
  readonly mutable: false;
}

export interface IInputParam extends IEventBlockParam {
  /** 参数类型标签：单行输入 */
  readonly kind: BlockParamKind.Input;
  /** 单行输入占事件数据下标 */
  readonly mutable: true;
  /** 控件宽度（像素） */
  readonly width?: number;
  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: string;
}

export interface IMultiLineInputParam extends IEventBlockParam {
  /** 参数类型标签：多行输入 */
  readonly kind: BlockParamKind.MultiLineInput;
  /** 多行输入占事件数据下标 */
  readonly mutable: true;
  /** 控件宽度（像素） */
  readonly width?: number;
  /** 最高显示行数 */
  readonly maxLines?: number;
  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: string;
}

export interface ICodeParam extends IEventBlockParam {
  /** 参数类型标签：单行代码 */
  readonly kind: BlockParamKind.Code;
  /** 单行代码占事件数据下标 */
  readonly mutable: true;
  /** 控件宽度（像素） */
  readonly width?: number;
  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: string;
}

export interface IMultiLineCodeParam extends IEventBlockParam {
  /** 参数类型标签：多行代码 */
  readonly kind: BlockParamKind.MultiLineCode;
  /** 多行代码占事件数据下标 */
  readonly mutable: true;
  /** 控件宽度（像素） */
  readonly width?: number;
  /** 最高显示行数 */
  readonly maxLines?: number;
  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: string;
}

export interface ICheckboxParam extends IEventBlockParam {
  /** 参数类型标签：复选框 */
  readonly kind: BlockParamKind.Checkbox;
  /** 复选框占事件数据下标 */
  readonly mutable: true;
  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: boolean;
}

export interface IColorParam extends IEventBlockParam {
  /** 参数类型标签：调色板 */
  readonly kind: BlockParamKind.Color;
  /** 调色板占事件数据下标 */
  readonly mutable: true;
  /** 控件宽度（像素） */
  readonly width?: number;
  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: string;
}

export interface ISelectParam extends IEventBlockParam {
  /** 参数类型标签：单选 */
  readonly kind: BlockParamKind.Select;
  /** 单选占事件数据下标 */
  readonly mutable: true;
  /** 候选清单函数 */
  readonly options: EventParamOptionsFunction;
  /** 控件宽度（像素） */
  readonly width?: number;
  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: string;
}

export interface IMultiSelectParam extends IEventBlockParam {
  /** 参数类型标签：多选 */
  readonly kind: BlockParamKind.MultiSelect;
  /** 多选占事件数据下标 */
  readonly mutable: true;
  /** 候选清单函数 */
  readonly options: EventParamOptionsFunction;
  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: string[];
}

export interface ISubBlockParam extends IEventBlockParam {
  /** 参数类型标签：子块 */
  readonly kind: BlockParamKind.SubBlock;
  /** 子块占事件数据下标 */
  readonly mutable: true;
  /** 子块提示词，如「那么 / 否则 / 循环体」 */
  readonly label?: string;
}

/**
 * 地图点元组：横坐标、纵坐标，按定义可带第三项楼层 id
 */
export type EventMapPointValue = readonly [x: number, y: number, floorId?: string];

/**
 * 地图多点值：地图点元组的数组
 */
export type EventMapPointListValue = readonly EventMapPointValue[];

export interface IPointParam extends IEventBlockParam {
  /** 参数类型标签：地图单点 */
  readonly kind: BlockParamKind.Point;
  /** 地图单点占事件数据下标 */
  readonly mutable: true;
  /** 是否需要楼层 id */
  readonly requiresFloorId?: boolean;
  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: EventMapPointValue;
}

export interface IMultiPointParam extends IEventBlockParam {
  /** 参数类型标签：地图多点 */
  readonly kind: BlockParamKind.MultiPoint;
  /** 地图多点占事件数据下标 */
  readonly mutable: true;
  /** 是否需要楼层 id */
  readonly requiresFloorId?: boolean;
  /** 默认值；不写 = 可选参数 */
  readonly defaultValue?: EventMapPointListValue;
}

export interface IEventParamOptionsRequest {
  /** 当前块类型 id */
  readonly blockType: string;
  /** 参数在块定义 params 数组中的下标（含不变参数，不是数据数组下标） */
  readonly paramIndex: number;
  /** 当前块节点的行路径 */
  readonly path: EventBlockPath;
}

export interface IEventParamOptionsProvider {
  /**
   * 异步取候选清单；允许 reject，调用方按「无选项」降级
   * @param request 一次选项请求
   * @returns 候选清单
   */
  load(request: IEventParamOptionsRequest): Promise<readonly IEventBlockParamOption[]>;
}

/**
 * 参数选项函数：按本次请求与宿主注入的 provider 取候选清单，同步或异步均可
 */
export type EventParamOptionsFunction = (
  request: IEventParamOptionsRequest,
  provider: IEventParamOptionsProvider,
) => readonly IEventBlockParamOption[] | Promise<readonly IEventBlockParamOption[]>;

export interface IEventBlockSchema {
  /** 积木类型 id，作为 `IEventBlockNode.type` 的值 */
  readonly type: string;
  /** 积木显示名称 */
  readonly label: string;
  /** 搜索分组分类；缺省时归入「数据」 */
  readonly category?: string;
  /** 搜索关键字；按名称 / 类型 id 之外额外命中 */
  readonly keywords?: readonly string[];
  /** 参数定义有序列表；列表顺序即渲染顺序，可混合不变与可变参数 */
  readonly params?: readonly IEventBlockParam[];
  /** 块底色色板；缺省按 Neutral */
  readonly tone?: EventBlockTone;
  /** 自定义底色；宿主或 pack 给的颜色字面量，落地时按白名单校验 */
  readonly color?: string;
}

export interface IEventBlockPack {
  /** pack 唯一 id */
  readonly id: string;
  /** pack 版本号 */
  readonly version: number;
  /** pack 内的全部积木 */
  readonly blocks: readonly IEventBlockSchema[];
}

export interface IEventRegistryDiagnostic {
  /** 诊断级别：error 阻断注册，warning 只提示 */
  readonly level: RegistryDiagnosticLevel;
  /** 稳定诊断码，供测试与宿主判断 */
  readonly code: string;
  /** 人读诊断文案 */
  readonly message: string;
  /** 关联的 pack id */
  readonly packId?: string;
  /** 关联的积木类型 id */
  readonly blockType?: string;
  /** 关联的参数 / body / value 槽 id */
  readonly input?: string;
}

export interface IRegisterPackResult {
  /** 注册是否成功；调用方只读它，不靠异常判断 */
  readonly ok: boolean;
  /** 本次注册产生的诊断 */
  readonly diagnostics: readonly IEventRegistryDiagnostic[];
  /** 本次成功注册的积木类型 id */
  readonly registeredBlockTypes: readonly string[];
}

export interface IBlockRegistry {
  /**
   * 注册单块，内部转成单块 pack 再走整包注册
   * @param schema 要注册的积木说明书
   * @returns 注册结果
   */
  registerBlock(schema: IEventBlockSchema): IRegisterPackResult;

  /**
   * 整包注册：先校验后提交，任何 error 都不写入任何块
   * @param pack 要注册的积木包
   * @returns 注册结果
   */
  registerPack(pack: IEventBlockPack): IRegisterPackResult;

  /**
   * 替换同 id 的旧 pack；替换失败时恢复旧 pack
   * @param pack 新的积木包
   * @returns 替换结果
   */
  replacePack(pack: IEventBlockPack): IRegisterPackResult;

  /**
   * 返回当前全部 schema 快照，供渲染与搜索使用
   * @returns 全部积木说明书
   */
  listSchemas(): readonly IEventBlockSchema[];

  /**
   * 按积木类型 id 查 schema
   * @param type 积木类型 id
   * @returns 对应 schema；未注册时为 undefined
   */
  getSchema(type: string): IEventBlockSchema | undefined;
}

export interface IEventSetRecord {
  /** 事件 id；规则由发起方决定 */
  readonly id: string;
  /** 编辑器面向的触发器字符串 id */
  readonly trigger: string;
  /** 宿主真实格式，对编辑器不透明 */
  readonly data: unknown;
}

export interface IEventSetPort {
  /**
   * 列出事件集里的全部事件记录
   * @returns 事件记录列表
   */
  list(): Promise<readonly IEventSetRecord[]>;

  /**
   * 读一条事件
   * @param id 事件 id
   * @returns 事件记录；不存在时为 null，读失败才 reject
   */
  read(id: string): Promise<IEventSetRecord | null>;

  /**
   * 覆盖写一条已有事件
   * @param record 事件记录；id 已在 record 上
   */
  write(record: IEventSetRecord): Promise<void>;

  /**
   * 新建一条事件
   * @param record 事件记录；id 已在 record 上
   */
  create(record: IEventSetRecord): Promise<void>;

  /**
   * 删除一条事件
   * @param id 事件 id
   */
  remove(id: string): Promise<void>;
}

export interface IEventMeta {
  /** 事件 id */
  readonly id: string;
  /** 编辑器面向的触发器字符串 id */
  readonly trigger: string;
  /** 是否内部事件：由 id 前缀派生，不存进宿主数据 */
  readonly isInternal: boolean;
}

export interface IEventCatalog {
  /**
   * 列出全部事件元信息
   * @returns 事件元信息列表
   */
  list(): Promise<readonly IEventMeta[]>;

  /**
   * 取单条事件元信息
   * @param id 事件 id
   * @returns 事件元信息；不存在时为 null
   */
  getMeta(id: string): Promise<IEventMeta | null>;
}

export interface IEventTranslateDiagnostic {
  /** 稳定诊断码，供测试与宿主判断 */
  readonly code: string;
  /** 人读诊断文案 */
  readonly message: string;
  /** 关联的中立树路径 */
  readonly path?: string;
}

export interface IEventTranslateResult<T> {
  /** 转译是否成功；失败不抛异常 */
  readonly ok: boolean;
  /** 本次转译产生的诊断 */
  readonly diagnostics: readonly IEventTranslateDiagnostic[];
  /** 成功时的转译结果 */
  readonly value?: T;
}

export interface IEventTranslator {
  /**
   * 把真实记录变成中立树；打开事件时执行一次
   * @param record 宿主真实事件记录
   * @returns 转译结果；失败时 ok 为 false
   */
  toNeutral(record: IEventSetRecord): IEventTranslateResult<INeutralEvent>;

  /**
   * 把中立树变成真实格式；保存与只读预览时使用，同一棵树两次调用必须逐字相同
   * @param neutral 中立事件
   * @returns 转译结果；失败时 ok 为 false
   */
  toReal(neutral: INeutralEvent): IEventTranslateResult<unknown>;
}

export interface IEventTriggerOption {
  /** 写回事件的触发器字符串 id */
  readonly id: string;
  /** 下拉显示文案 */
  readonly label: string;
  /** 下拉补充说明 */
  readonly description?: string;
}

export interface IEventEditorCapabilities {
  /** 积木注册表；由组合根创建并注入 */
  readonly registry: IBlockRegistry;
  /** 宿主持有的事件集读写端口 */
  readonly eventSet: IEventSetPort;
  /** 宿主注入的双向转译器 */
  readonly translator: IEventTranslator;
  /** 触发器候选清单；缺省时触发器降级为只读 */
  readonly triggers?: readonly IEventTriggerOption[];
  /** 剪贴板复制能力；缺省时复制动作不可用 */
  readonly copy?: ICopyCapability;
  /** 坐标选择能力；缺省时坐标参数不可选点 */
  readonly pointSelect?: IPointSelectOpener;
  /** 素材选择能力；缺省时素材参数不可选择 */
  readonly assetPicker?: IAssetPickerOpener;
  /** 异步选项能力；缺省时多选参数禁用 */
  readonly paramOptions?: IEventParamOptionsProvider;
}

export interface IEventPanelTarget {
  /** 面板初始化后要打开的事件 id */
  readonly eventId: string;
}

export interface IEventUndoData {
  /** 撤销记录归属的事件 id */
  readonly eventId: string;
  /** 编辑前的整棵中立树 */
  readonly before: INeutralEvent;
  /** 编辑后的整棵中立树 */
  readonly after: INeutralEvent;
}

export interface IEventTriggerUndoData {
  /** 撤销记录归属的事件 id */
  readonly eventId: string;
  /** 编辑前的触发器字符串 id */
  readonly before: string;
  /** 编辑后的触发器字符串 id */
  readonly after: string;
}

export interface IEventBarrierData {
  /** 屏障归属的事件 id；缺省表示全局屏障 */
  readonly eventId?: string;
}

export interface IEventCloseDialogState {
  /** 关闭三态弹窗是否打开 */
  readonly open: boolean;
  /** 是否正在保存 */
  readonly saving: boolean;
}

export interface IEventSwitchDialogState {
  /** 切换事件三态弹窗是否打开 */
  readonly open: boolean;
  /** 是否正在保存 */
  readonly saving: boolean;
}

export interface IEventDeleteDialogState {
  /** 删除确认弹窗是否打开 */
  readonly open: boolean;
  /** 被删除的事件 id；未请求删除时为 null */
  readonly eventId: string | null;
}

export interface IEventCreateState {
  /** 新建事件的内联输入是否打开 */
  readonly open: boolean;
  /** 新建输入框文本 */
  readonly input: string;
  /** 输入校验错误；合法时为 null */
  readonly error: string | null;
}

export interface IEventSearchAnchor {
  /** 插入锚点类型 */
  readonly kind: EventSearchAnchorKind;
  /** 锚点关联的行路径；无关联时为 null */
  readonly targetPath: EventBlockPath | null;
  /** 显式指定的子块参数标识；缺省时才回退到「第一个空子块」的启发式 */
  readonly bodyId?: string;
}

export interface IEventSearchItem {
  /** 插入时使用的积木类型 id */
  readonly type: string;
  /** 结果显示文案 */
  readonly label: string;
  /** 结果所属分类；无分类时为 null */
  readonly category: string | null;
}

export interface IEventSearchGroup {
  /** 分组键 */
  readonly key: string;
  /** 分组显示文案 */
  readonly label: string;
  /** 分组内的搜索结果 */
  readonly items: readonly IEventSearchItem[];
}

export interface IEventSearchState {
  /** 搜索弹层是否打开 */
  readonly open: boolean;
  /** 当前搜索查询串 */
  readonly query: string;
  /** 当前分组结果 */
  readonly groups: readonly IEventSearchGroup[];
  /** 当前插入锚点；未打开搜索时为 null */
  readonly anchor: IEventSearchAnchor | null;
}

export interface IEventPanelViewState {
  /** 右侧正文（当前事件）的读取态 */
  readonly status: EventPanelStatus;
  /** 左侧事件列表的独立读取态；打开事件时保持 Ready */
  readonly listStatus: EventPanelStatus;
  /** 当前事件列表快照 */
  readonly events: readonly IEventMeta[];
  /** 当前打开的事件 id；未选择时为 null */
  readonly currentEventId: string | null;
  /** 注册表 schema 快照 */
  readonly schemas: readonly IEventBlockSchema[];
  /** 当前中立树压平后的可见行快照 */
  readonly rows: readonly IEventFlattenedRow[];
  /** 当前事件的触发器字符串 id */
  readonly trigger: string;
  /** 宿主注入的触发器候选清单 */
  readonly triggerOptions: readonly IEventTriggerOption[];
  /** 宿主是否提供触发器清单；false 时工具栏触发器只读 */
  readonly triggerCatalogAvailable: boolean;
  /** 当前树或触发器相对基线是否有未保存改动 */
  readonly dirty: boolean;
  /** 是否正在保存 */
  readonly saving: boolean;
  /** 选择集：被选中块的路径；选中父块即包含其整棵子树；不进事件数据、撤销与脏判定 */
  readonly selectedPaths: ReadonlySet<EventBlockPath>;
  /** 锚点 = 最后点中的块；Shift 点击 / Shift+End 从这里扩展范围 */
  readonly selectionAnchor: EventBlockPath | null;
  /** 当前事件被折叠的行路径集合；只影响画面，不进数据、撤销与脏判定 */
  readonly collapsedPaths: ReadonlySet<EventBlockPath>;
  /** 积木调色板显示模式；只影响画面，不进事件数据、撤销与脏判定 */
  readonly paletteDisplay: EventPaletteDisplayMode;
  /** 当前视图 */
  readonly viewMode: EventViewMode;
  /** 积木搜索弹层状态 */
  readonly search: IEventSearchState;
  /** 关闭标签三态弹窗状态 */
  readonly closeDialog: IEventCloseDialogState;
  /** 切换事件三态弹窗状态 */
  readonly switchDialog: IEventSwitchDialogState;
  /** 删除事件确认弹窗状态 */
  readonly deleteDialog: IEventDeleteDialogState;
  /** 新建事件的内联输入状态 */
  readonly create: IEventCreateState;
  /** 面板底部通知行文案；错误文案也走这里 */
  readonly notice: string | null;
  /** 中立结构文本视图的草稿文本 */
  readonly textDraft: string;
  /** 中立结构文本解析失败的原因 */
  readonly textError: string | null;
  /** 真实格式只读文本 */
  readonly realText: string;
  /** 真实格式转译失败的原因 */
  readonly realTextError: string | null;
}

export interface IEventPanelViewProps {
  /** 面板发布的视图快照；视图用 `useStore` 订阅 */
  readonly store: Store<IEventPanelViewState>;

  /** 点击保存 */
  onSave(): void;

  /**
   * 打开一个事件
   * @param id 事件 id
   */
  onOpenEvent(id: string): void;

  /**
   * 提交一个标量参数
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   * @param value 新参数值
   */
  onParamChange(path: EventBlockPath, paramIndex: number, value: unknown): void;

  /**
   * 点击一行积木：普通点击替换为单选，Ctrl 加选 / 减选，Shift 扩展为连续范围
   * @param path 行路径；取消选中时为 null
   * @param additive Ctrl 点击：加选 / 取消选
   * @param range Shift 点击：从锚点扩展到该行
   */
  onSelectRow(path: EventBlockPath | null, additive?: boolean, range?: boolean): void;

  /** Ctrl+A：选中锚点所在层的全部兄弟；无选中时选顶层全部 */
  onSelectSiblings?(): void;

  /** Shift+End：从当前块选到本层最后一个兄弟 */
  onSelectToLayerEnd?(): void;

  /** Esc：清空选择 */
  onClearSelection?(): void;

  /** Delete / Backspace：删除全部选中块，只记一条撤销 */
  onDeleteSelection?(): void;

  /** Ctrl+C：复制当前选择到内存剪贴板 */
  onCopySelection?(): void;

  /**
   * Ctrl+V：把剪贴板内容粘贴到给定落点；落点为 null 时为空操作
   * @param target 最近合法落点
   */
  onPaste?(target: IEventSlotTarget | null): void;

  /**
   * 切换一行的折叠状态
   * @param path 行路径
   */
  onToggleCollapse?(path: EventBlockPath): void;

  /**
   * 为坐标参数打开选点
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   */
  onPickPoint?(path: EventBlockPath, paramIndex: number): void;

  /**
   * 为素材参数打开素材选择
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   */
  onPickAsset?(path: EventBlockPath, paramIndex: number): void;

  /**
   * 打开积木搜索并设置插入锚点
   * @param anchor 插入锚点
   */
  onOpenSearch?(anchor: IEventSearchAnchor): void;

  /**
   * 更新搜索查询
   * @param query 新查询串
   */
  onSearchQueryChange?(query: string): void;

  /** 关闭积木搜索 */
  onCloseSearch?(): void;

  /**
   * 按类型插入一个积木
   * @param type 积木类型 id
   */
  onInsertBlock?(type: string): void;

  /**
   * 移动一个积木子树
   * @param fromPath 被移动子树的路径
   * @param index 目标下标
   * @param depth 目标深度
   */
  onMoveBlock?(fromPath: EventBlockPath, index: number, depth: number): void;

  /**
   * 删除一个积木（含子树）
   * @param path 要删除的行路径
   */
  onDeleteBlock?(path: EventBlockPath): void;

  /**
   * 写回当前事件的触发器
   * @param trigger 触发器字符串 id
   */
  onSetTrigger?(trigger: string): void;

  /** 打开新建事件的内联输入 */
  onBeginCreate?(): void;

  /**
   * 写入新建输入文本
   * @param text 输入框文本
   */
  onChangeCreateInput?(text: string): void;

  /** 确认新建事件 */
  onConfirmCreate?(): void;

  /** 取消新建事件 */
  onCancelCreate?(): void;

  /**
   * 请求删除一个事件
   * @param id 事件 id
   */
  onRequestDelete?(id: string): void;

  /** 确认删除事件 */
  onConfirmDelete?(): void;

  /** 取消删除事件 */
  onCancelDelete?(): void;

  /**
   * 结算切换事件三态弹窗
   * @param choice 保存并关闭 / 不保存关闭 / 取消
   */
  onResolveSwitch?(choice: PanelCloseChoice): void;

  /**
   * 结算关闭标签三态弹窗
   * @param choice 保存并关闭 / 不保存关闭 / 取消
   */
  onResolveClose?(choice: PanelCloseChoice): void;

  /**
   * 写入中立结构文本草稿
   * @param text 文本域变化后的整份文本
   */
  onTextChange?(text: string): void;

  /** 应用中立结构文本草稿 */
  onApplyText?(): void;

  /** 还原中立结构文本草稿 */
  onRevertText?(): void;

  /** 复制真实格式文本；返回是否复制成功 */
  onCopyRealText?(): Promise<boolean>;

  /** 重新执行真实格式转译 */
  onRetryTranslate?(): void;

  /**
   * 切换视图
   * @param mode 目标视图
   */
  onSetViewMode?(mode: EventViewMode): void;

  /**
   * 切换积木调色板显示模式
   * @param mode 完整显示 / 只显示名称
   */
  onSetPaletteDisplay?(mode: EventPaletteDisplayMode): void;

  /** 正文读取失败后重试 */
  onRetryLoad?(): void;

  /** 事件列表读取失败后重试 */
  onRetryList?(): void;

  /**
   * 在指定落点插入一个新积木
   * @param type 积木类型 id
   * @param target 插入落点
   */
  onInsertAt?(type: string, target: IEventSlotTarget): void;

  /**
   * 把已有积木搬到指定落点
   * @param fromPath 被移动子树的路径
   * @param target 目标落点
   */
  onMoveBlockTo?(fromPath: EventBlockPath, target: IEventSlotTarget): void;

  /** 宿主注入的异步选项能力；只做原样转发 */
  readonly optionsProvider?: IEventParamOptionsProvider;
}

export interface IEventEditorViewProps {
  /** 面板发布的视图快照；视图用 `useStore` 订阅 */
  readonly store: Store<IEventPanelViewState>;

  /** 点击保存 */
  onSave(): void;

  /**
   * 提交一个标量参数
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   * @param value 新参数值
   */
  onParamChange(path: EventBlockPath, paramIndex: number, value: unknown): void;

  /**
   * 点击一行积木：普通点击替换为单选，Ctrl 加选 / 减选，Shift 扩展为连续范围
   * @param path 行路径；取消选中时为 null
   * @param additive Ctrl 点击：加选 / 取消选
   * @param range Shift 点击：从锚点扩展到该行
   */
  onSelectRow(path: EventBlockPath | null, additive?: boolean, range?: boolean): void;

  /** Ctrl+A：选中锚点所在层的全部兄弟；无选中时选顶层全部 */
  onSelectSiblings?(): void;

  /** Shift+End：从当前块选到本层最后一个兄弟 */
  onSelectToLayerEnd?(): void;

  /** Esc：清空选择 */
  onClearSelection?(): void;

  /** Delete / Backspace：删除全部选中块，只记一条撤销 */
  onDeleteSelection?(): void;

  /** Ctrl+C：复制当前选择到内存剪贴板 */
  onCopySelection?(): void;

  /**
   * Ctrl+V：把剪贴板内容粘贴到给定落点；落点为 null 时为空操作
   * @param target 最近合法落点
   */
  onPaste?(target: IEventSlotTarget | null): void;

  /**
   * 切换一行的折叠状态
   * @param path 行路径
   */
  onToggleCollapse?(path: EventBlockPath): void;

  /**
   * 为坐标参数打开选点
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   */
  onPickPoint?(path: EventBlockPath, paramIndex: number): void;

  /**
   * 为素材参数打开素材选择
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   */
  onPickAsset?(path: EventBlockPath, paramIndex: number): void;

  /**
   * 打开积木搜索并设置插入锚点
   * @param anchor 插入锚点
   */
  onOpenSearch?(anchor: IEventSearchAnchor): void;

  /**
   * 更新搜索查询
   * @param query 新查询串
   */
  onSearchQueryChange?(query: string): void;

  /** 关闭积木搜索 */
  onCloseSearch?(): void;

  /**
   * 按类型插入一个积木
   * @param type 积木类型 id
   */
  onInsertBlock?(type: string): void;

  /**
   * 移动一个积木子树
   * @param fromPath 被移动子树的路径
   * @param index 目标下标
   * @param depth 目标深度
   */
  onMoveBlock?(fromPath: EventBlockPath, index: number, depth: number): void;

  /**
   * 删除一个积木（含子树）
   * @param path 要删除的行路径
   */
  onDeleteBlock?(path: EventBlockPath): void;

  /**
   * 写回当前事件的触发器
   * @param trigger 触发器字符串 id
   */
  onSetTrigger?(trigger: string): void;

  /**
   * 结算切换事件三态弹窗
   * @param choice 保存并关闭 / 不保存关闭 / 取消
   */
  onResolveSwitch?(choice: PanelCloseChoice): void;

  /**
   * 结算关闭标签三态弹窗
   * @param choice 保存并关闭 / 不保存关闭 / 取消
   */
  onResolveClose?(choice: PanelCloseChoice): void;

  /**
   * 写入中立结构文本草稿
   * @param text 文本域变化后的整份文本
   */
  onTextChange?(text: string): void;

  /** 应用中立结构文本草稿 */
  onApplyText?(): void;

  /** 还原中立结构文本草稿 */
  onRevertText?(): void;

  /** 复制真实格式文本；返回是否复制成功 */
  onCopyRealText?(): Promise<boolean>;

  /** 重新执行真实格式转译 */
  onRetryTranslate?(): void;

  /**
   * 切换视图
   * @param mode 目标视图
   */
  onSetViewMode?(mode: EventViewMode): void;

  /**
   * 切换积木调色板显示模式
   * @param mode 完整显示 / 只显示名称
   */
  onSetPaletteDisplay?(mode: EventPaletteDisplayMode): void;

  /** 正文读取失败后重试 */
  onRetryLoad?(): void;

  /** 外部传入的中立事件；未传时回落到 store 快照 */
  readonly value?: INeutralEvent | null;

  /** 外部传入的可见行；未传时回落到 store 快照 */
  readonly rows?: readonly IEventFlattenedRow[];

  /** 外部传入的 schema 快照；未传时回落到 store 快照 */
  readonly schemas?: readonly IEventBlockSchema[];

  /**
   * 在指定落点插入一个新积木
   * @param type 积木类型 id
   * @param target 插入落点
   */
  onInsertAt?(type: string, target: IEventSlotTarget): void;

  /**
   * 把已有积木搬到指定落点
   * @param fromPath 被移动子树的路径
   * @param target 目标落点
   */
  onMoveBlockTo?(fromPath: EventBlockPath, target: IEventSlotTarget): void;

  /** 宿主注入的异步选项能力；只做原样转发 */
  readonly optionsProvider?: IEventParamOptionsProvider;

  /**
   * 侧栏渲染插槽：给了就用外部侧栏，没给就沿用内置积木调色板
   * @param extras 侧栏需要的待插入类型、点选与拖拽源回调
   * @returns 侧栏元素
   */
  renderSidebar?(extras: IEventSidebarRenderExtras): ReactNode;

  /**
   * 侧栏此刻是否显示积木调色板；缺省 true（单独内嵌时没有侧栏，删除区按内置调色板算）。
   * 为 false 时整条删除区停用：拖到左侧一律取消，不画叠加层、不删除
   */
  readonly paletteViewActive?: boolean;

  /**
   * 面板注入的删除区左右边界（视口坐标，未扣安全留白）；缺省时编辑组件按侧栏宿主的左右边界判定
   * （左侧以宿主左沿为界，比旧的半平面更窄，面板之外一律取消）
   * @returns 删除区边界；null 表示本次没有删除区
   */
  getDeleteZoneBounds?: () => IEventDeleteZoneBounds | null;
}

export interface IEventEditorRenderExtras {
  /** 树滚动容器的外部引用：调色板拖拽据此测量落点，与树内拖拽同一原点 */
  readonly containerRef: Ref<HTMLDivElement>;
  /** 从调色板点选、等待落到插入行的积木类型；未选中时为 null */
  readonly pendingType: string | null;
  /** 调色板拖拽的插入线状态；未拖动、已取消或未命中时均为 null */
  readonly externalInsert: IEventExternalInsertState | null;

  /**
   * 把积木落到显式槽位：点插入行与调色板拖拽松手共用这一条
   * @param type 积木类型 id
   * @param target 插入落点
   */
  onInsertAt(type: string, target: IEventSlotTarget): void;

  /**
   * 删除叠加层该不该显示：拖拽一开始报 true，松手 / 取消 / 卸载报 false；只驱动叠加层，不参与命中判定
   * @param visible 叠加层是否应当显示
   */
  onDeleteOverlayChange?(visible: boolean): void;

  /**
   * 拖拽开始时量一次删除区；不传＝沿用旧的树左边界几何，传了但返回 null＝本次没有删除区
   * @returns 删除区左右边界；null 表示本次没有删除区
   */
  getDeleteZoneBounds?: () => IEventDeleteZoneBounds | null;

  /**
   * 「先问后删」的唯一入口：按钮删除与树内拖拽删除都在这里汇合
   * @param path 要删除的行路径
   */
  onRequestDeleteBlock?(path: EventBlockPath): void;
}

export interface IEventSidebarRenderExtras {
  /** 从调色板点选、等待落到插入行的积木类型；未选中时为 null */
  readonly pendingType: string | null;

  /**
   * 选中一个积木类型
   * @param type 积木类型 id
   */
  onPick(type: string): void;

  /**
   * 清空待插入态：侧栏切走调色板视图时调用，避免看不见的待插入类型继续生效
   */
  onClearPending?(): void;

  /**
   * 从积木项按下指针开始拖拽；指针处理仍挂在编辑组件的共同祖先上
   * @param event 指针按下事件
   * @param type 积木类型 id
   */
  onDragItemPointerDown?(event: PointerEvent<HTMLElement>, type: string): void;
}

export interface IEventToolbarProps {
  /** 当前事件 id；未打开事件时为 null */
  readonly id: string | null;
  /** 当前事件的触发器字符串 id */
  readonly trigger: string;
  /** 触发器候选清单 */
  readonly triggerOptions: readonly IEventTriggerOption[];
  /** 宿主是否提供触发器清单 */
  readonly triggerCatalogAvailable: boolean;
  /** 中立结构文本当前的解析错误；非空即表示存在未应用且非法的结构文本，参与保存禁用判断 */
  readonly textError?: string | null;
  /** 是否有未保存改动 */
  readonly dirty: boolean;
  /** 是否正在保存 */
  readonly saving: boolean;

  /**
   * 写回触发器
   * @param trigger 触发器字符串 id
   */
  onSetTrigger(trigger: string): void;

  /** 点击保存 */
  onSave(): void;

  /** 工具栏级重试 */
  onRetry?(): void;
}

export interface IEventListProps {
  /** 左侧事件列表的读取态；由 `IEventPanelViewState.listStatus` 提供 */
  readonly status: EventPanelStatus;
  /** 事件列表快照 */
  readonly events: readonly IEventMeta[];
  /** 当前打开的事件 id；未选择时为 null */
  readonly currentEventId: string | null;
  /** 新建事件的内联输入状态 */
  readonly create: IEventCreateState;

  /**
   * 打开一个事件
   * @param id 事件 id
   */
  onOpenEvent(id: string): void;

  /** 打开新建事件的内联输入 */
  onBeginCreate(): void;

  /**
   * 写入新建输入文本
   * @param text 输入框文本
   */
  onChangeCreateInput(text: string): void;

  /** 确认新建事件 */
  onConfirmCreate(): void;

  /** 取消新建事件 */
  onCancelCreate(): void;

  /**
   * 请求删除一个事件
   * @param id 事件 id
   */
  onRequestDelete(id: string): void;

  /** 列表读取失败后重试；未提供时不渲染重试按钮 */
  onRetry?(): void;
}

export interface IEventActivityBarProps {
  /** 侧栏当前显示的视图 */
  readonly view: EventSidebarView;

  /**
   * 切换侧栏视图
   * @param view 目标视图
   */
  onChange(view: EventSidebarView): void;
}

export interface IEventSideBarProps {
  /** 侧栏当前显示的视图 */
  readonly view: EventSidebarView;
  /** 事件列表的全部入参，原样转交 */
  readonly list: IEventListProps;
  /** schema 快照，转交积木调色板 */
  readonly schemas: readonly IEventBlockSchema[];
  /** 待插入的积木类型；非空时对应积木项高亮 */
  readonly pendingType: string | null;
  /** 调色板显示模式；缺省时按完整显示 */
  readonly paletteDisplay?: EventPaletteDisplayMode;

  /**
   * 切换调色板显示模式
   * @param mode 完整显示 / 只显示名称
   */
  onPaletteDisplayChange?(mode: EventPaletteDisplayMode): void;

  /**
   * 切换侧栏视图
   * @param view 目标视图
   */
  onChangeView(view: EventSidebarView): void;

  /**
   * 选中一个积木类型
   * @param type 积木类型 id
   */
  onPick(type: string): void;

  /**
   * 从积木项按下指针开始拖拽
   * @param event 指针按下事件
   * @param type 积木类型 id
   */
  onDragItemPointerDown?(event: PointerEvent<HTMLElement>, type: string): void;

  /** 当前视图区宽度（像素）；缺省时回落 EVENT_SIDEBAR_WIDTH */
  readonly width?: number;

  /**
   * 拖动缩放手柄过程中的实时预览
   * @param width 目标宽度（像素）
   */
  onWidthChange?(width: number): void;

  /**
   * 拖动松手（含手势丢失的兜底提交）时提交一次最终宽度
   * @param width 最终宽度（像素）
   */
  onWidthCommit?(width: number): void;

  /** 视图区（活动栏右侧那一列，也就是调色板所在的那一列）的 DOM 引用；面板据此量删除区左右边界，不传也能渲染 */
  readonly viewAreaRef?: Ref<HTMLDivElement>;
}

export interface IEventListItemProps {
  /** 该行的事件元信息 */
  readonly meta: IEventMeta;
  /** 该行是否选中 */
  readonly selected: boolean;

  /**
   * 打开该事件
   * @param id 事件 id
   */
  onOpen(id: string): void;

  /**
   * 请求删除该事件
   * @param id 事件 id
   */
  onRequestDelete(id: string): void;
}

export interface IEventCreateRowProps {
  /** 新建事件的内联输入状态 */
  readonly state: IEventCreateState;

  /**
   * 写入输入文本
   * @param text 输入框文本
   */
  onChangeInput(text: string): void;

  /** 确认新建 */
  onConfirm(): void;

  /** 取消新建 */
  onCancel(): void;
}

export interface IBlockNodeProps {
  /** 该块的视觉行数据 */
  readonly visual: IEventVisualBlock;
  /** 该块是否展开 */
  readonly expanded: boolean;
  /** 折叠时被隐藏的子块数量 */
  readonly collapsedCount: number;
  /** 路径到子孙数的缓存表；递归下传，子块据此查表而不再递归统计 */
  readonly subtreeCounts?: IEventDescendantCountMap;
  /** 已折叠的行路径集合；递归下传，供更深层的子块自己判断展开态 */
  readonly collapsed?: ReadonlySet<string>;
  /** 高亮选择集：包含被选中块及其整棵子树的行路径；递归下传，供深层子块判断选中态 */
  readonly selectedPaths?: ReadonlySet<EventBlockPath>;
  /** 路径到绝对行下标的查找表；行号格据此显示行号，不再逐块扫描 */
  readonly rowIndexByPath?: IEventRowIndexMap;
  /** 该行的行号格是否处于范围拖动高亮态 */
  readonly gutterActivePath?: EventBlockPath | null;

  /**
   * 从行号格按下指针：开始行号拖动范围选择
   * @param event 指针按下事件
   * @param path 该行路径
   */
  onGutterPointerDown?(event: PointerEvent<HTMLElement>, path: EventBlockPath): void;
  /** 该块是否正在被拖动 */
  readonly dragging?: boolean;
  /** 当前被拖动的行路径；递归下传，供 body / 值槽里的子块判断自己是否正被拖动 */
  readonly draggingPath?: EventBlockPath | null;
  /** 整组拖动时被拖动的全部行路径；递归下传，组内每个块都按 40% 透明显示 */
  readonly draggingPaths?: ReadonlySet<EventBlockPath>;
  /** 拖动进行时该行 `aria-describedby` 指向的隐藏说明元素 id */
  readonly dragHintId?: string;
  /** 事件引用参数的候选事件列表 */
  readonly events?: readonly IEventMeta[];
  /** 宿主注入的异步选项能力，往下透传给参数控件 */
  readonly optionsProvider?: IEventParamOptionsProvider;
  /** 树里当前待插入的积木类型 */
  readonly pendingInsertType?: string | null;
  /** 多选时整棵树禁用插入入口；递归下传，子块区一并失效 */
  readonly insertDisabled?: boolean;

  /**
   * 提交一个标量参数
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   * @param value 新参数值
   */
  onParamChange(path: EventBlockPath, paramIndex: number, value: unknown): void;

  /**
   * 选中 / 取消选中该块
   * @param path 行路径；取消选中时为 null
   */
  onSelectRow?(path: EventBlockPath | null, additive?: boolean, range?: boolean): void;

  /**
   * 切换该块折叠状态
   * @param path 行路径
   */
  onToggleCollapse?(path: EventBlockPath): void;

  /**
   * 为坐标参数打开选点
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   */
  onPickPoint?(path: EventBlockPath, paramIndex: number): void;

  /**
   * 为素材参数打开素材选择
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   */
  onPickAsset?(path: EventBlockPath, paramIndex: number): void;

  /**
   * 打开积木搜索并设置插入锚点
   * @param anchor 插入锚点
   */
  onOpenSearch?(anchor: IEventSearchAnchor): void;

  /**
   * 在指定落点插入一个新积木
   * @param type 积木类型 id
   * @param target 插入落点
   */
  onInsertAt?(type: string, target: IEventSlotTarget): void;

  /**
   * 删除该块积木（含子树）
   * @param path 要删除的行路径
   */
  onDeleteBlock?(path: EventBlockPath): void;

  /**
   * 从拖拽手柄按下指针开始拖动
   * @param event 指针按下事件
   * @param path 该块路径
   */
  onDragHandlePointerDown?(event: PointerEvent<HTMLElement>, path: EventBlockPath): void;

  /**
   * 在拖拽手柄上按键做键盘重排
   * @param event 键盘事件
   * @param path 该块路径
   */
  onDragHandleKeyDown?(event: KeyboardEvent<HTMLElement>, path: EventBlockPath): void;
}

export interface IBlockBodyProps {
  /** 该 body 的视觉行数据 */
  readonly body: IEventVisualBody;
  /** 事件引用参数的候选事件列表 */
  readonly events?: readonly IEventMeta[];
  /** 宿主注入的异步选项能力，往下透传给参数控件 */
  readonly optionsProvider?: IEventParamOptionsProvider;
  /** 树里当前待插入的积木类型 */
  readonly pendingInsertType?: string | null;
  /** 多选时该子块区的插入行一并禁用 */
  readonly insertDisabled?: boolean;
  /** 递归渲染好的子块；由外层块组件传入，子块区本身不引用块组件 */
  readonly children?: ReactNode;

  /**
   * 提交一个标量参数
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   * @param value 新参数值
   */
  onParamChange(path: EventBlockPath, paramIndex: number, value: unknown): void;

  /**
   * 选中 / 取消选中一行
   * @param path 行路径；取消选中时为 null
   */
  onSelectRow?(path: EventBlockPath | null, additive?: boolean, range?: boolean): void;

  /**
   * 为坐标参数打开选点
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   */
  onPickPoint?(path: EventBlockPath, paramIndex: number): void;

  /**
   * 为素材参数打开素材选择
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   */
  onPickAsset?(path: EventBlockPath, paramIndex: number): void;

  /**
   * 打开积木搜索并设置插入锚点
   * @param anchor 插入锚点
   */
  onOpenSearch?(anchor: IEventSearchAnchor): void;

  /**
   * 在指定落点插入一个新积木
   * @param type 积木类型 id
   * @param target 插入落点
   */
  onInsertAt?(type: string, target: IEventSlotTarget): void;

  /**
   * 删除一个积木（含子树）
   * @param path 要删除的行路径
   */
  onDeleteBlock?(path: EventBlockPath): void;

  /**
   * 从拖拽手柄按下指针开始拖动
   * @param event 指针按下事件
   * @param path 该块路径
   */
  onDragHandlePointerDown?(event: PointerEvent<HTMLElement>, path: EventBlockPath): void;

  /**
   * 在拖拽手柄上按键做键盘重排
   * @param event 键盘事件
   * @param path 该块路径
   */
  onDragHandleKeyDown?(event: KeyboardEvent<HTMLElement>, path: EventBlockPath): void;
}

export interface IBlockInsertRowProps {
  /** 该插入行的落点 */
  readonly slot: IEventVisualSlot;
  /** 待插入的积木类型；非空时进入可点击激活态 */
  readonly pendingType: string | null;
  /** 多选时禁用：不可点击、不导出 data-insert-* 几何落点 */
  readonly disabled?: boolean;

  /**
   * 打开积木搜索
   * @param anchor 插入锚点
   */
  onOpenSearch?(anchor: IEventSearchAnchor): void;

  /**
   * 把待插入类型落到该槽位
   * @param slot 目标槽位
   */
  onInsertPending?(slot: IEventVisualSlot): void;
}

export interface IBlockPaletteProps {
  /** schema 快照 */
  readonly schemas: readonly IEventBlockSchema[];
  /** 待插入的积木类型；非空时对应积木项高亮 */
  readonly pendingType: string | null;
  /** 显示模式；缺省时按完整显示 */
  readonly display?: EventPaletteDisplayMode;
  /** 侧栏当前宽度（像素）；预览据此排版，缺省时用默认侧栏宽度 */
  readonly width?: number;

  /**
   * 选中一个积木类型
   * @param type 积木类型 id
   */
  onPick(type: string): void;

  /**
   * 从积木项按下指针开始拖拽
   * @param event 指针按下事件
   * @param type 积木类型 id
   */
  onDragItemPointerDown?(event: PointerEvent<HTMLElement>, type: string): void;

  /**
   * 切换显示模式
   * @param mode 完整显示 / 只显示名称
   */
  onDisplayChange?(mode: EventPaletteDisplayMode): void;
}

export interface IBlockPalettePreviewProps {
  /** 要预览的块定义 */
  readonly schema: IEventBlockSchema;
  /** 侧栏当前宽度（像素）；显式传入，不用 ResizeObserver 测宽 */
  readonly width: number;
}

export interface IBlockTreeProps {
  /** 当前中立树压平后的可见行 */
  readonly rows: readonly IEventFlattenedRow[];
  /** 注册表 schema 快照 */
  readonly schemas: readonly IEventBlockSchema[];
  /** 外部注入的已缓存视觉模型；不传时组件按 rows 与 schemas 自建 */
  readonly treeModel?: IEventTreeModel;
  /** 已折叠的行路径集合；由面板持有，组件不再自己保存 */
  readonly collapsedPaths?: ReadonlySet<EventBlockPath>;
  /** 事件引用参数的候选事件列表 */
  readonly events?: readonly IEventMeta[];

  /**
   * 提交一个标量参数
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   * @param value 新参数值
   */
  onParamChange(path: EventBlockPath, paramIndex: number, value: unknown): void;

  /** 选择集：被选中块的路径；选中父块即包含整棵子树 */
  readonly selectedPaths?: ReadonlySet<EventBlockPath>;

  /** 锚点 = 最后点中的块；Shift 点击 / Shift+End 从这里扩展范围 */
  readonly selectionAnchor?: EventBlockPath | null;

  /**
   * 点击一行积木：普通点击替换为单选，Ctrl 加选 / 减选，Shift 扩展为连续范围
   * @param path 行路径；取消选中时为 null
   * @param additive Ctrl 点击：加选 / 取消选
   * @param range Shift 点击：从锚点扩展到该行
   */
  onSelectRow?(path: EventBlockPath | null, additive?: boolean, range?: boolean): void;

  /**
   * 为坐标参数打开选点
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   */
  onPickPoint?(path: EventBlockPath, paramIndex: number): void;

  /**
   * 为素材参数打开素材选择
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   */
  onPickAsset?(path: EventBlockPath, paramIndex: number): void;

  /**
   * 打开积木搜索并设置插入锚点
   * @param anchor 插入锚点
   */
  onOpenSearch?(anchor: IEventSearchAnchor): void;

  /**
   * 移动一个积木子树
   * @param fromPath 被移动子树的路径
   * @param index 目标下标
   * @param depth 目标深度
   */
  onMoveBlock?(fromPath: EventBlockPath, index: number, depth: number): void;

  /**
   * 删除一个积木（含子树）
   * @param path 要删除的行路径
   */
  onDeleteBlock?(path: EventBlockPath): void;

  /** 删除整个选择集（整组拖到删除区时使用），只记一条撤销 */
  onDeleteSelection?(): void;

  /** 树里当前待插入的积木类型；非空时所有插入行进入可点击激活态 */
  readonly pendingInsertType?: string | null;

  /** 多选时禁用整棵树的插入入口：视觉与几何采集同时失效 */
  readonly insertDisabled?: boolean;

  /**
   * 切换一行的折叠状态
   * @param path 行路径
   */
  onToggleCollapse?(path: EventBlockPath): void;

  /**
   * 在指定落点插入一个新积木
   * @param type 积木类型 id
   * @param target 插入落点
   */
  onInsertAt?(type: string, target: IEventSlotTarget): void;

  /**
   * 把已有积木搬到指定落点
   * @param fromPath 被移动子树的路径
   * @param target 目标落点
   */
  onMoveBlockTo?(fromPath: EventBlockPath, target: IEventSlotTarget): void;

  /** 树容器的引用，供跨组件拖拽测量树的矩形 */
  readonly containerRef?: Ref<HTMLDivElement>;

  /** 外部（调色板）拖拽的进行中状态；非空时树渲染外部插入线 */
  readonly externalInsert?: IEventExternalInsertState | null;

  /** 宿主注入的异步选项能力，原样转发给块与 body */
  readonly optionsProvider?: IEventParamOptionsProvider;

  /**
   * 删除叠加层该不该显示：拖拽一开始报 true，松手 / 取消 / 卸载报 false；只驱动叠加层，不参与命中判定
   * @param visible 叠加层是否应当显示
   */
  onDeleteOverlayChange?(visible: boolean): void;

  /**
   * 拖拽开始时量一次删除区；不传＝沿用旧的「树容器左边界减留白」几何（单独内嵌与第三方保持原行为），
   * 传了但返回 null＝本次没有删除区
   * @returns 删除区左右边界；null 表示本次没有删除区
   */
  getDeleteZoneBounds?: () => IEventDeleteZoneBounds | null;
}

export interface IBlockParamProps {
  /** 该参数所在的行路径 */
  readonly path: EventBlockPath;
  /** 参数实例 */
  readonly param: IEventBlockParam;
  /** 参数在块定义 params 数组中的下标（含不变参数） */
  readonly paramIndex: number;
  /** 当前参数值 */
  readonly value: unknown;

  /**
   * 提交参数值
   * @param value 新参数值
   */
  onChange(value: unknown): void;

  /**
   * 为坐标参数打开选点
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   */
  onPickPoint?(path: EventBlockPath, paramIndex: number): void;

  /**
   * 为素材参数打开素材选择
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   */
  onPickAsset?(path: EventBlockPath, paramIndex: number): void;

  /** 事件引用参数的候选事件列表 */
  readonly events?: readonly IEventMeta[];

  /** 参数所属积木类型；异步选项请求需要它区分「哪个块的参数」 */
  readonly blockType?: string;

  /** 宿主注入的异步选项能力；缺省时多选参数禁用 */
  readonly optionsProvider?: IEventParamOptionsProvider;
}

export interface IEventOptionLabelProps {
  /** 选项显示文本 */
  readonly label: string;
  /** 选项提交值 */
  readonly value: string;
}

export interface IEventSelectDialogState {
  /** 过滤输入框文本 */
  readonly filter: string;
  /** 当前草稿值；未选择时为 undefined */
  readonly draftValue: string | undefined;
}

export interface IEventSelectDialogProps {
  /** 弹窗是否打开 */
  readonly open: boolean;
  /** 弹窗标题 */
  readonly title: string;
  /** 已解析好的候选清单 */
  readonly options: readonly IEventBlockParamOption[];
  /** 当前值 */
  readonly value: string | undefined;

  /**
   * 确认选择；只有点「确定」才调用
   * @param value 选中的值；未选时为 undefined
   */
  onConfirm(value: string | undefined): void;

  /** 取消选择；不写回 */
  onCancel(): void;
}

export interface IEventMultiSelectDialogState {
  /** 过滤输入框文本 */
  readonly filter: string;
  /** 当前草稿选择集合 */
  readonly selected: ReadonlySet<string>;
}

export interface IEventMultiSelectDialogProps {
  /** 弹窗是否打开 */
  readonly open: boolean;
  /** 弹窗标题 */
  readonly title: string;
  /** 已解析好的候选清单 */
  readonly options: readonly IEventBlockParamOption[];
  /** 当前值数组 */
  readonly value: readonly string[];

  /**
   * 确认选择；只有点「确定」才调用
   * @param value 选中的值数组，按候选清单顺序
   */
  onConfirm(value: readonly string[]): void;

  /** 取消选择；不写回 */
  onCancel(): void;
}

export interface IEventMapPointDialogResult {
  /** 确认后的点集；取消时为 null，表示不写 */
  readonly points: EventMapPointListValue | null;
}

export interface IEventMapPointDialogRequest {
  /** 对话框标题 */
  readonly title: string;
  /** 是否多点：单点只保留最新一个，多点可继续加、逐条移除 */
  readonly multiple: boolean;
  /** 打开时回显的已有点集；本期只含前两项坐标，不写 floorId */
  readonly points: EventMapPointListValue;
}

export interface IEventMapPointDialogProps extends IEventMapPointDialogRequest {
  /** 弹窗是否打开 */
  readonly open: boolean;

  /**
   * 确认选择；只有点「确定」才调用
   * @param result 本次确认的点集
   */
  onConfirm(result: IEventMapPointDialogResult): void;

  /** 取消选择；不写回 */
  onCancel(): void;
}

export interface IBlockSearchPopoverProps {
  /** 弹层是否打开 */
  readonly open: boolean;
  /** 当前查询串 */
  readonly query: string;
  /** 当前分组结果 */
  readonly groups: readonly IEventSearchGroup[];
  /** 当前插入锚点；未打开时为 null */
  readonly anchor: IEventSearchAnchor | null;

  /**
   * 更新查询串
   * @param text 新查询串
   */
  onQueryChange(text: string): void;

  /**
   * 选中一条搜索结果
   * @param type 积木类型 id
   */
  onPick(type: string): void;

  /** 关闭弹层 */
  onClose(): void;
}

export interface IBlockCodePopoverProps {
  /** 弹层是否打开 */
  readonly open: boolean;
  /** 弹层初始文本 */
  readonly initialText: string;

  /**
   * 确认手写 JS
   * @param text 文本域内容
   */
  onConfirm(text: string): void;

  /** 取消手写 JS */
  onCancel(): void;
}

export interface IEventTextViewProps {
  /** 中立结构文本草稿 */
  readonly text: string;
  /** 解析失败原因；合法时为 null */
  readonly error: string | null;

  /**
   * 文本变化
   * @param text 变化后的整份文本
   */
  onChange(text: string): void;

  /** 应用到积木 */
  onApply(): void;

  /** 还原文本 */
  onRevert(): void;
}

export interface IEventRealTextViewProps {
  /** 真实格式文本 */
  readonly text: string;
  /** 转译失败原因；成功时为 null */
  readonly error: string | null;
  /** 复制能力是否可用 */
  readonly copyAvailable: boolean;

  /** 复制真实格式文本；返回是否复制成功 */
  onCopy(): Promise<boolean>;

  /** 转译失败后重试 */
  onRetry(): void;
}

export interface IEventSwitchDialogProps {
  /** 切换事件三态弹窗状态 */
  readonly state: IEventSwitchDialogState;

  /**
   * 弹窗上的选择
   * @param choice 保存并关闭 / 不保存关闭 / 取消
   */
  onResolve(choice: PanelCloseChoice): void;
}

export interface IEventDeleteDialogProps {
  /** 删除确认弹窗状态 */
  readonly state: IEventDeleteDialogState;

  /** 确认删除 */
  onConfirm(): void;

  /** 取消删除 */
  onCancel(): void;
}

export interface IBlockDeleteDialogProps {
  /** 弹窗是否打开 */
  readonly open: boolean;

  /** 将被一并删除的子块数量 */
  readonly childCount: number;

  /** 确认删除 */
  onConfirm(): void;

  /** 取消删除 */
  onCancel(): void;
}

export interface IEventStatusBlockProps {
  /** 状态块的测试 id */
  readonly testId: string;
  /** 状态块标题 */
  readonly heading: string;

  /** 状态原因文案；缺省时不显示 */
  readonly reason?: string | null;

  /** 重试回调；缺省时不渲染重试按钮 */
  onRetry?(): void;
}
