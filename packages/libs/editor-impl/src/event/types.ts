import { PanelCloseChoice } from '@motajs/editor-core';
import { Store } from '@tanstack/store';
import { KeyboardEvent, PointerEvent, ReactNode, Ref } from 'react';
import { IAssetPickerOpener, ICopyCapability, IPointSelectOpener } from '../react/capabilities';

// 事件编辑器的域类型：中立树、积木注册表、事件集端口、双向转译器、只读查询面、注入能力、
// 面板视图状态、撤销载荷与各组件入参。本文件只做声明，不含任何函数体或运行时逻辑。

export const enum EventSlotKind {
  /** 值槽里是结构化子块 */
  Blocks,
  /** 值槽里是手写 JS 原文 */
  Code,
}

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
  /** 插入到指定 body 的末尾 */
  BodyEnd,
  /** 插入到指定值槽里 */
  ValueSlot,
}

export const enum EventVisualNodeKind {
  /** 视觉树里的一个积木块 */
  Block,
  /** 视觉树里的具名子块区 */
  Body,
  /** 视觉树里的一条插入行 */
  Slot,
  /** 视觉树里的一个值槽 */
  ValueSlot,
}

export const enum EventLayoutItemKind {
  /** 一个标量参数 */
  Param,
  /** 一个具名子事件区 */
  Body,
  /** 一个值槽 */
  Value,
}

/**
 * 行路径字符串：从根到某个节点的段链，段之间用 `.` 分隔。
 * 数字段表示在「合并 body 序列」（父节点的全部具名子块按 schema 顺序拼成的一条序列）或值槽数组里的下标。
 * 值槽段写成 `#<转义后的值槽 id>`，表示进入该节点的具名值槽；其后必须紧跟一个数字段表示槽内子块下标。
 * 示例：`0`、`0.1`、`0#value.0`、`0#value.0#inner.1`。
 * 值槽 id 写入路径前按 `%` → `%25`、`#` → `%23`、`.` → `%2E` 转义，因此路径可以按 `.` 与 `#` 无歧义拆分。
 * 值槽段只能作为非首段出现，且只能进入 `EventSlotKind.Blocks` 的槽。
 */
export type EventBlockPath = string;

/** 值槽的两态联合：结构化子块或手写 JS；模型层解析时先把两态并存归一为 Code */
export type IEventSlot = IEventSlotOfBlocks | IEventSlotOfCode;

export interface IEventBlockNode {
  /** 注册表里的块类型 id */
  readonly type: string;
  /** 标量参数；键是 schema 声明的参数 id */
  readonly params: Readonly<Record<string, unknown>>;
  /** 具名子块；键是 schema 声明的 body id */
  readonly bodies: Readonly<Record<string, readonly IEventBlockNode[]>>;
  /** 具名值槽；键是 schema 声明的值槽 id */
  readonly values: Readonly<Record<string, IEventSlot>>;
  /** 未注册块的原样载荷；存在时只允许移动 / 删除，不允许改参数 */
  readonly raw?: unknown;
}

export interface IEventSlotOfBlocks {
  /** 槽状态判别键：结构化子块 */
  readonly kind: EventSlotKind.Blocks;
  /** 槽里的子块数组 */
  readonly blocks: readonly IEventBlockNode[];
}

export interface IEventSlotOfCode {
  /** 槽状态判别键：手写 JS 原文 */
  readonly kind: EventSlotKind.Code;
  /** 手写 JS 原文；不透明叶子，只保留原文、绝不反向解析 */
  readonly code: string;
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
  /** 在父 body（或根数组）里的下标 */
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
  /** body id，对应 schema 声明的 body */
  readonly bodyId: string;
  /** body 显示文案 */
  readonly label: string;
  /** 该 body 的嵌套深度 */
  readonly depth: number;
  /** 该 body 里的块 */
  readonly blocks: readonly IEventVisualBlock[];
  /** 该 body 末尾的插入行 */
  readonly slot: IEventVisualSlot;
}

export interface IEventVisualValueSlot {
  /** 节点判别键：值槽 */
  readonly kind: EventVisualNodeKind.ValueSlot;
  /** 值槽 id，对应 schema 声明的值槽 */
  readonly slotId: string;
  /** 值槽显示文案 */
  readonly label: string;
  /** 该值槽的嵌套深度 */
  readonly depth: number;
  /** 当前值槽内容；未设置时为 undefined */
  readonly slot: IEventSlot | undefined;
  /** 结构化值槽里的块；代码或空槽时为空数组 */
  readonly blocks: readonly IEventVisualBlock[];
}

export interface IEventVisualFlowCell {
  /** 格子种类：参数格或值槽格 */
  readonly kind: EventLayoutItemKind.Param | EventLayoutItemKind.Value;
  /** 参数说明书；`Param` 格存在 */
  readonly param?: IEventBlockParamSchema;
  /** 值槽 id；`Value` 格存在 */
  readonly slotId?: string;
  /** 值槽显示文案；`Value` 格存在 */
  readonly label?: string;
  /** 该格是否另起一行；`Param` 格透传参数的 breakBefore */
  readonly breakBefore?: boolean;
}

export interface IEventVisualFlowLine {
  /** 该行的横向格；子事件行是空数组 */
  readonly cells: readonly IEventVisualFlowCell[];
  /** 子事件行携带的 body；参数 / 值槽行没有 */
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
  /** 该块所在 body；根块为 null */
  readonly bodyId: string | null;
  /** 在父 body 或根数组里的下标 */
  readonly indexInParent: number;
  /** 该块对应的中立节点 */
  readonly node: IEventBlockNode;
  /** 该块的 schema；未注册时为 null */
  readonly schema: IEventBlockSchema | null;
  /** 按 schema 的 layout 编译出的块内流水线 */
  readonly flow: readonly IEventVisualFlowLine[];
  /** 该块的值槽 */
  readonly values: readonly IEventVisualValueSlot[];
  /** 该块的具名子块区 */
  readonly bodies: readonly IEventVisualBody[];
}

export interface IEventVisualTree {
  /** 根层的块 */
  readonly roots: readonly IEventVisualBlock[];
  /** 事件结尾的插入行；parentPath 与 bodyId 均为 null */
  readonly rootSlot: IEventVisualSlot;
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
  /** 参数类型标签；判定类型只看它，不看 instanceof */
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

export interface IEventParamOptionsRequest {
  /** 哪个块类型的参数 */
  readonly blockType: string;
  /** 哪个参数 */
  readonly paramId: string;
  /** schema 声明的选项来源 id */
  readonly source: string;
  /** 行路径；需要按行变化时使用 */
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

export interface IEventBlockParamSchema {
  /** 参数 id，作为 `IEventBlockNode.params` 的键 */
  readonly id: string;
  /** 参数控件种类 */
  readonly kind: BlockParamKind;
  /** 参数显示文案；缺省时渲染参数 id */
  readonly label?: string;
  /** 参数默认值，新建块时使用 */
  readonly defaultValue?: unknown;
  /** 枚举参数的候选清单；仅 `Enum` 种类使用 */
  readonly options?: readonly IEventBlockParamOption[];
  /** 控件宽度（像素）；缺省时按参数种类查默认宽度表 */
  readonly width?: number;
  /** 该参数另起一行，只影响视觉、不进数据 */
  readonly breakBefore?: boolean;
  /** 异步选项来源 id，配合 `IEventParamOptionsProvider` */
  readonly optionsSource?: string;
}

export interface IEventBlockBodySchema {
  /** body id，作为 `IEventBlockNode.bodies` 的键 */
  readonly id: string;
  /** body 显示文案；缺省时渲染 body id */
  readonly label?: string;
}

export interface IEventBlockValueSchema {
  /** 值槽 id，作为 `IEventBlockNode.values` 的键 */
  readonly id: string;
  /** 值槽显示文案；缺省时渲染值槽 id */
  readonly label?: string;
}

export interface IEventBlockLayoutItem {
  /** 版面项种类：参数 / 子事件区 / 值槽 */
  readonly kind: EventLayoutItemKind;
  /** 对应 params / bodies / values 里的 id */
  readonly id: string;
  /** 该参数另起一行，只影响视觉、不进数据；仅 `Param` 有意义 */
  readonly breakBefore?: boolean;
}

export interface IEventBlockSchema {
  /** 积木类型 id，作为 `IEventBlockNode.type` 的值 */
  readonly type: string;
  /** 积木显示名称 */
  readonly label: string;
  /** 搜索分组分类；缺省时归入「数据」 */
  readonly category?: string;
  /** 搜索关键字；按名称 / 类型 id 之外额外命中 */
  readonly keywords?: readonly string[];
  /** 标量参数清单 */
  readonly params?: readonly IEventBlockParamSchema[];
  /** 具名子块槽清单 */
  readonly bodies?: readonly IEventBlockBodySchema[];
  /** 具名值槽清单 */
  readonly values?: readonly IEventBlockValueSchema[];
  /** 块内版面顺序；缺省时按参数行 → 子事件 → 值槽的旧顺序 */
  readonly layout?: readonly IEventBlockLayoutItem[];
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
  /** 显式指定的 body id；缺省时才回退到「第一个空 body」的旧启发式 */
  readonly bodyId?: string;
  /** 显式指定的值槽 id；缺省时才回退到「第一个空槽」的旧启发式 */
  readonly slotId?: string;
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
  /** 当前选中的积木行路径；未选中时为 null */
  readonly selectedPath: EventBlockPath | null;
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
   * @param paramId 参数 id
   * @param value 新参数值
   */
  onParamChange(path: EventBlockPath, paramId: string, value: unknown): void;

  /**
   * 选中 / 取消选中一行积木
   * @param path 行路径；取消选中时为 null
   */
  onSelectRow(path: EventBlockPath | null): void;

  /**
   * 提交一个值槽
   * @param path 行路径
   * @param slotId 值槽 id
   * @param slot 新值槽内容
   */
  onValueChange?(path: EventBlockPath, slotId: string, slot: IEventSlot): void;

  /**
   * 为坐标参数打开选点
   * @param path 行路径
   * @param paramId 参数 id
   */
  onPickPoint?(path: EventBlockPath, paramId: string): void;

  /**
   * 为素材参数打开素材选择
   * @param path 行路径
   * @param paramId 参数 id
   */
  onPickAsset?(path: EventBlockPath, paramId: string): void;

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
   * @param paramId 参数 id
   * @param value 新参数值
   */
  onParamChange(path: EventBlockPath, paramId: string, value: unknown): void;

  /**
   * 选中 / 取消选中一行积木
   * @param path 行路径；取消选中时为 null
   */
  onSelectRow(path: EventBlockPath | null): void;

  /**
   * 提交一个值槽
   * @param path 行路径
   * @param slotId 值槽 id
   * @param slot 新值槽内容
   */
  onValueChange?(path: EventBlockPath, slotId: string, slot: IEventSlot): void;

  /**
   * 为坐标参数打开选点
   * @param path 行路径
   * @param paramId 参数 id
   */
  onPickPoint?(path: EventBlockPath, paramId: string): void;

  /**
   * 为素材参数打开素材选择
   * @param path 行路径
   * @param paramId 参数 id
   */
  onPickAsset?(path: EventBlockPath, paramId: string): void;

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
  /** 已折叠的行路径集合；递归下传，供更深层的子块自己判断展开态 */
  readonly collapsed?: ReadonlySet<string>;
  /** 该块是否选中 */
  readonly selected: boolean;
  /** 当前选中的行路径；未选中时为 null／undefined；递归下传，供 body 与值槽里的子块判断选中态 */
  readonly selectedPath?: EventBlockPath | null;
  /** 该块是否正在被拖动 */
  readonly dragging?: boolean;
  /** 当前被拖动的行路径；递归下传，供 body / 值槽里的子块判断自己是否正被拖动 */
  readonly draggingPath?: EventBlockPath | null;
  /** 拖动进行时该行 `aria-describedby` 指向的隐藏说明元素 id */
  readonly dragHintId?: string;
  /** 事件引用参数的候选事件列表 */
  readonly events?: readonly IEventMeta[];
  /** 宿主注入的异步选项能力，往下透传给参数控件 */
  readonly optionsProvider?: IEventParamOptionsProvider;
  /** 树里当前待插入的积木类型 */
  readonly pendingInsertType?: string | null;

  /**
   * 提交一个标量参数
   * @param path 行路径
   * @param paramId 参数 id
   * @param value 新参数值
   */
  onParamChange(path: EventBlockPath, paramId: string, value: unknown): void;

  /**
   * 选中 / 取消选中该块
   * @param path 行路径；取消选中时为 null
   */
  onSelectRow?(path: EventBlockPath | null): void;

  /**
   * 切换该块折叠状态
   * @param path 行路径
   */
  onToggleCollapse?(path: EventBlockPath): void;

  /**
   * 提交一个值槽
   * @param path 行路径
   * @param slotId 值槽 id
   * @param slot 新值槽内容
   */
  onValueChange?(path: EventBlockPath, slotId: string, slot: IEventSlot): void;

  /**
   * 为坐标参数打开选点
   * @param path 行路径
   * @param paramId 参数 id
   */
  onPickPoint?(path: EventBlockPath, paramId: string): void;

  /**
   * 为素材参数打开素材选择
   * @param path 行路径
   * @param paramId 参数 id
   */
  onPickAsset?(path: EventBlockPath, paramId: string): void;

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
  /** 当前选中的行路径；未选中时为 null */
  readonly selectedPath?: EventBlockPath | null;
  /** 树里当前待插入的积木类型 */
  readonly pendingInsertType?: string | null;
  /** 递归渲染好的子块；由外层块组件传入，子块区本身不引用块组件 */
  readonly children?: ReactNode;

  /**
   * 提交一个标量参数
   * @param path 行路径
   * @param paramId 参数 id
   * @param value 新参数值
   */
  onParamChange(path: EventBlockPath, paramId: string, value: unknown): void;

  /**
   * 选中 / 取消选中一行
   * @param path 行路径；取消选中时为 null
   */
  onSelectRow?(path: EventBlockPath | null): void;

  /**
   * 提交一个值槽
   * @param path 行路径
   * @param slotId 值槽 id
   * @param slot 新值槽内容
   */
  onValueChange?(path: EventBlockPath, slotId: string, slot: IEventSlot): void;

  /**
   * 为坐标参数打开选点
   * @param path 行路径
   * @param paramId 参数 id
   */
  onPickPoint?(path: EventBlockPath, paramId: string): void;

  /**
   * 为素材参数打开素材选择
   * @param path 行路径
   * @param paramId 参数 id
   */
  onPickAsset?(path: EventBlockPath, paramId: string): void;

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
}

export interface IBlockTreeProps {
  /** 当前中立树压平后的可见行 */
  readonly rows: readonly IEventFlattenedRow[];
  /** 注册表 schema 快照 */
  readonly schemas: readonly IEventBlockSchema[];
  /** 事件引用参数的候选事件列表 */
  readonly events?: readonly IEventMeta[];

  /**
   * 提交一个标量参数
   * @param path 行路径
   * @param paramId 参数 id
   * @param value 新参数值
   */
  onParamChange(path: EventBlockPath, paramId: string, value: unknown): void;

  /** 当前选中的行路径；未选中时为 null */
  readonly selectedPath?: EventBlockPath | null;

  /**
   * 选中 / 取消选中一行
   * @param path 行路径；取消选中时为 null
   */
  onSelectRow?(path: EventBlockPath | null): void;

  /**
   * 提交一个值槽
   * @param path 行路径
   * @param slotId 值槽 id
   * @param slot 新值槽内容
   */
  onValueChange?(path: EventBlockPath, slotId: string, slot: IEventSlot): void;

  /**
   * 为坐标参数打开选点
   * @param path 行路径
   * @param paramId 参数 id
   */
  onPickPoint?(path: EventBlockPath, paramId: string): void;

  /**
   * 为素材参数打开素材选择
   * @param path 行路径
   * @param paramId 参数 id
   */
  onPickAsset?(path: EventBlockPath, paramId: string): void;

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

  /** 树里当前待插入的积木类型；非空时所有插入行进入可点击激活态 */
  readonly pendingInsertType?: string | null;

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
  /** 参数说明书 */
  readonly param: IEventBlockParamSchema;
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
   * @param paramId 参数 id
   */
  onPickPoint?(path: EventBlockPath, paramId: string): void;

  /**
   * 为素材参数打开素材选择
   * @param path 行路径
   * @param paramId 参数 id
   */
  onPickAsset?(path: EventBlockPath, paramId: string): void;

  /** 事件引用参数的候选事件列表 */
  readonly events?: readonly IEventMeta[];

  /** 参数所属积木类型；异步选项请求需要它区分「哪个块的参数」 */
  readonly blockType?: string;

  /** 宿主注入的异步选项能力；缺省时多选参数禁用 */
  readonly optionsProvider?: IEventParamOptionsProvider;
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
