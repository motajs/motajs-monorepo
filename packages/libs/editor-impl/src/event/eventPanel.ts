import {
  EditorEntryKind,
  IEditorPanel,
  IEditorPanelContext,
  IEditorPanelFactoryParam,
  IUndoContext,
  PanelCloseChoice,
} from '@motajs/editor-core';
import { Store } from '@tanstack/store';
import { createElement, FC } from 'react';
import { EventPanelView } from './components';
import {
  EVENT_FOLD_STATE_PATH,
  EVENT_INTERNAL_ID_PREFIX,
  EVENT_NEUTRAL_VERSION,
  EVENT_PALETTE_DISPLAY_DEFAULT,
  EVENT_PALETTE_PREFS_PATH,
  EVENT_PANEL_NAME,
} from './constants';
import { createEventCatalog } from './eventSet';
import {
  createBlockNode,
  findEventBlock,
  flattenEventTree,
  groupEventSearchItems,
  hasSameParentSelection,
  insertEventBlock,
  moveEventBlock,
  moveEventBlocks,
  moveEventBlockTo,
  normalizeClipboardBlocks,
  normalizeEventFoldState,
  normalizeNeutralEvent,
  parseNeutralEvent,
  removeEventBlock,
  remapEventFoldPaths,
  resolveEventInsertAnchor,
  serializeEventFoldState,
  serializeNeutralEvent,
  setEventParam,
  validateEventId,
} from './model';
import { EventClipboard, IEventClipboard } from './eventClipboard';
import { parseTableText } from '../shared/jsonc/tableText';
import { resolveEventParamStorageIndex } from './params';
import {
  EventBlockPath,
  EventPaletteDisplayMode,
  EventPanelStatus,
  EventUndoType,
  EventViewMode,
  IEventBarrierData,
  IEventBlockNode,
  IEventCatalog,
  IEventEditorCapabilities,
  IEventFlattenedRow,
  IEventFoldState,
  IEventMeta,
  IEventPalettePreferences,
  IEventPanelTarget,
  IEventPanelViewState,
  IEventSearchAnchor,
  IEventSearchGroup,
  IEventSlotTarget,
  IEventTranslateDiagnostic,
  IEventTriggerUndoData,
  IEventUndoData,
  INeutralEvent,
} from './types';

// 事件面板的数据层：全部事件集读写只经 IEventSetPort / IEventTranslator / IBlockRegistry 三个注入面。
// 可变状态只放实例字段；模块级只有 import 与纯函数，不 import 其它能力目录，也不读取文件或宿主类型。

/** 内部事件触发器被文本应用拦下时的提示文案 */
const INTERNAL_TRIGGER_APPLY_NOTICE = '内部事件触发器不可修改，已按原触发器应用。';

/** 内部事件触发器被保存拦下时的提示文案 */
const INTERNAL_TRIGGER_SAVE_NOTICE = '内部事件触发器不可修改，已拒绝保存。';

/** 整树无法序列化（含 NaN / Infinity 等）时的提示文案 */
const SERIALIZE_FAILURE_NOTICE = '事件内容无法序列化，已保留上一份结构文本。';

/** 选点能力返回无效坐标时的提示文案 */
const POINT_INVALID_NOTICE = '选点返回的坐标无效，已忽略。';

/** 素材能力返回无效数据时的提示文案 */
const ASSET_INVALID_NOTICE = '素材选择返回的数据无效，已忽略。';

interface ITextApplyResult {
  /** 是否成功把文本替换进积木树 */
  readonly ok: boolean;
  /** 内部事件的触发器是否被守卫拦下 */
  readonly triggerRejected: boolean;
}

/**
 * 把未知错误折叠成可显示的纯文本
 * @param error 抛出的错误
 * @returns 错误文案
 */
function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * 判断路径能否交给资源层：拒绝空路径、绝对路径与含 `..` 段的路径
 * @param path 项目内相对路径
 * @returns 路径合法时为 true
 */
function isSafeProjectPath(path: string): boolean {
  if (path.length === 0) return false;
  if (path.startsWith('/') || path.startsWith('\\')) return false;

  return !path.split(/[\\/]/).includes('..');
}

/**
 * 判断一个值是否为普通对象（非 null、非数组）
 * @param value 待判断的值
 * @returns 是普通对象时为 true
 */
function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 把读到的调色板偏好按不可信输入归一化：只接受两个显示模式枚举值，其他一律回默认完整显示
 * @param raw 任意原始输入（通常是 `parseTableText` 解析出来的对象）
 * @returns 归一化后的调色板偏好
 */
function normalizeEventPalettePreferences(raw: unknown): IEventPalettePreferences {
  const fallback: IEventPalettePreferences = { display: EVENT_PALETTE_DISPLAY_DEFAULT };

  if (!isPlainRecord(raw)) return fallback;

  const display = raw.display;

  if (display === EventPaletteDisplayMode.Full || display === EventPaletteDisplayMode.NameOnly) return { display };

  return fallback;
}

/**
 * 把调色板偏好序列化为文件文本
 * @param preferences 调色板偏好
 * @returns 可直接写入 `.editor/event-palette.json` 的 JSON 文本
 */
function serializeEventPalettePreferences(preferences: IEventPalettePreferences): string {
  return JSON.stringify({ display: preferences.display }, null, 2);
}

/**
 * 把转译诊断折叠成一句可读原因
 * @param diagnostics 转译器返回的诊断
 * @returns 人读原因；没有诊断时给出兜底文案
 */
function describeTranslateDiagnostics(diagnostics: readonly IEventTranslateDiagnostic[]): string {
  if (diagnostics.length === 0) return '未知转译错误';

  return diagnostics.map((item) => item.message).join('；');
}

/**
 * 把转译器返回的真实格式值折叠成只读文本
 * @param value 转译器返回的真实格式值
 * @returns 可直接放进 `<pre>` 的文本
 */
function toRealText(value: unknown): string {
  if (typeof value === 'string') return value;

  const text = JSON.stringify(value, null, 2);

  return text ?? String(value);
}

/**
 * 尝试把中立事件序列化为稳定文本；树里含不可序列化值时不抛异常
 * @param event 要序列化的中立事件
 * @returns 序列化文本；无法序列化时为 null
 */
function trySerializeNeutralEvent(event: INeutralEvent): string | null {
  try {
    return serializeNeutralEvent(event);
  } catch {
    return null;
  }
}

/**
 * 把未知值收窄成有限数字
 * @param value 待判断的值
 * @returns 有限数字；否则为 undefined
 */
function toFiniteCoordinate(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/**
 * 从一个坐标参数值里读出 `{ x, y }`，供选点能力回填初始坐标
 * @param raw 参数当前值（地图点元组）
 * @returns `{ x, y }`；不是元组或两个分量都不是有限数时为 undefined
 */
function readCurrentPoint(raw: unknown): { x: number; y: number } | undefined {
  if (!Array.isArray(raw) || raw.length < 2) return undefined;

  const x = toFiniteCoordinate(raw[0]);
  const y = toFiniteCoordinate(raw[1]);

  if (x === undefined || y === undefined) return undefined;

  return { x, y };
}

/**
 * 从一个素材参数值里读出素材名清单，供素材能力回填已选项
 * @param raw 参数当前值
 * @returns 素材名清单；值不是数组 / 字符串时为空数组
 */
function readCurrentAssetIds(raw: unknown): readonly string[] {
  if (Array.isArray(raw)) return raw.filter((item): item is string => typeof item === 'string');
  if (typeof raw !== 'string') return [];

  return raw
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

/**
 * 判断一个未知值是否是中立事件快照
 * @param value 待判断的值
 * @returns 形状符合中立事件时为 true
 */
function isNeutralEventSnapshot(value: unknown): value is INeutralEvent {
  if (typeof value !== 'object' || value === null) return false;
  if (!('version' in value) || typeof value.version !== 'number') return false;
  if (!('trigger' in value) || typeof value.trigger !== 'string') return false;

  return 'blocks' in value && Array.isArray(value.blocks);
}

/**
 * 判断一个未知值是否是积木类编辑的撤销载荷
 * @param value 待判断的值
 * @returns 形状符合整树快照载荷时为 true
 */
function isEventUndoSnapshotData(value: unknown): value is IEventUndoData {
  if (typeof value !== 'object' || value === null) return false;
  if (!('eventId' in value) || typeof value.eventId !== 'string') return false;
  if (!('before' in value) || !isNeutralEventSnapshot(value.before)) return false;

  return 'after' in value && isNeutralEventSnapshot(value.after);
}

/**
 * 判断一个未知值是否是触发器修改的撤销载荷
 * @param value 待判断的值
 * @returns 形状符合触发器前后字符串载荷时为 true
 */
function isEventTriggerUndoSnapshotData(value: unknown): value is IEventTriggerUndoData {
  if (typeof value !== 'object' || value === null) return false;
  if (!('eventId' in value) || typeof value.eventId !== 'string') return false;
  if (!('before' in value) || typeof value.before !== 'string') return false;

  return 'after' in value && typeof value.after === 'string';
}

export class EventPanel implements IEditorPanel {
  /** 面板实例标识符，取自 core 生成的实例 id */
  readonly id: string;

  /** 面板侧上下文；本计划的事件集不是路径资源，暂不消费它的资源方法 */
  private readonly context: IEditorPanelContext;

  /** 宿主注入的事件编辑能力包 */
  private readonly capabilities: IEventEditorCapabilities;

  /** 同类型面板共享的内存剪贴板；由面板类型工厂闭包注入 */
  private readonly clipboard: IEventClipboard;

  /** 面板视图状态的订阅源 */
  private readonly store: Store<IEventPanelViewState>;

  /** 缓存的渲染根组件，构造期创建一次 */
  private readonly component: FC;

  /** 只用端口组装的只读事件查询面 */
  private readonly catalog: IEventCatalog;

  /** 是否已完成初始化；保证 initialize 幂等 */
  private initialized: boolean = false;

  /** 当前打开的事件 id；未选择时为 undefined */
  private currentEventId?: string;

  /** 打开参数里指定的目标事件 id，initialize 时优先打开它 */
  private targetEventId?: string;

  /** 当前中立树；未打开事件时为 undefined */
  private neutral?: INeutralEvent;

  /** 最近一次读取或保存成功的中立树基线 */
  private baseline?: INeutralEvent;

  /** 中立文本草稿最近一次同步到树时的序列化文本；用于判断草稿是否有未应用修改 */
  private textBaseline: string = '';

  /** 是否正在保存 */
  private saving: boolean = false;

  /** 布尔脏标记：编辑提交只置位，精确比对只在保存 / 切换 / 关闭询问 / 撤销 / 进入中立视图时执行 */
  private dirtyMarked: boolean = false;

  /** 全部事件的折叠状态快照；键是事件 id，值是该事件被折叠的行路径 */
  private foldState: IEventFoldState = {};

  /** 调色板偏好；只影响调色板画面，不进事件数据、撤销与脏判定 */
  private palettePreferences: IEventPalettePreferences = { display: EVENT_PALETTE_DISPLAY_DEFAULT };

  /** 关闭三态弹窗的结算函数；弹窗未打开时 undefined */
  private closeDialogResolve?: (choice: PanelCloseChoice) => void;

  /** 切换事件三态弹窗的结算函数；弹窗未打开时 undefined */
  private switchDialogResolve?: (choice: PanelCloseChoice) => void;

  constructor(
    param: IEditorPanelFactoryParam,
    capabilities: IEventEditorCapabilities,
    clipboard: IEventClipboard = new EventClipboard(),
  ) {
    this.id = param.instanceId;
    this.context = param.context;
    this.capabilities = capabilities;
    this.clipboard = clipboard;
    this.catalog = createEventCatalog(capabilities.eventSet);
    this.store = new Store<IEventPanelViewState>({
      status: EventPanelStatus.Loading,
      listStatus: EventPanelStatus.Loading,
      events: [],
      currentEventId: null,
      schemas: [],
      rows: [],
      trigger: '',
      triggerOptions: [],
      triggerCatalogAvailable: false,
      dirty: false,
      saving: false,
      selectedPaths: new Set<EventBlockPath>(),
      selectionAnchor: null,
      collapsedPaths: new Set<EventBlockPath>(),
      paletteDisplay: EVENT_PALETTE_DISPLAY_DEFAULT,
      viewMode: EventViewMode.Blocks,
      search: { open: false, query: '', groups: [], anchor: null },
      closeDialog: { open: false, saving: false },
      switchDialog: { open: false, saving: false },
      deleteDialog: { open: false, eventId: null },
      create: { open: false, input: '', error: null },
      notice: null,
      textDraft: '',
      textError: null,
      realText: '',
      realTextError: null,
    });
    this.component = () =>
      createElement(EventPanelView, {
        store: this.store,
        onSave: (): void => {
          void this.save();
        },
        onOpenEvent: (id: string): void => {
          void this.openEvent(id);
        },
        onParamChange: (path: EventBlockPath, paramIndex: number, value: unknown): void => {
          this.setParam(path, paramIndex, value);
        },
        onSelectRow: (path: EventBlockPath | null, additive?: boolean, range?: boolean): void => {
          this.selectRow(path, additive, range);
        },
        onSelectSiblings: (): void => {
          this.selectSiblings();
        },
        onSelectToLayerEnd: (): void => {
          this.selectToLayerEnd();
        },
        onClearSelection: (): void => {
          this.clearSelection();
        },
        onDeleteSelection: (): void => {
          this.deleteSelection();
        },
        onCopySelection: (): void => {
          this.copySelection();
        },
        onPaste: (target: IEventSlotTarget | null): void => {
          this.pasteFromClipboard(target);
        },
        onToggleCollapse: (path: EventBlockPath): void => {
          this.toggleFold(path);
        },
        onPickPoint: (path: EventBlockPath, paramIndex: number): void => {
          this.pickPoint(path, paramIndex);
        },
        onPickAsset: (path: EventBlockPath, paramIndex: number): void => {
          this.pickAsset(path, paramIndex);
        },
        onOpenSearch: (anchor: IEventSearchAnchor): void => {
          this.openSearch(anchor);
        },
        onSearchQueryChange: (query: string): void => {
          this.setSearchQuery(query);
        },
        onCloseSearch: (): void => {
          this.closeSearch();
        },
        onInsertBlock: (type: string): void => {
          this.insertBlock(type);
        },
        onMoveBlock: (fromPath: EventBlockPath, index: number, depth: number): void => {
          this.moveBlock(fromPath, index, depth);
        },
        onMoveBlockTo: (fromPath: EventBlockPath, target: IEventSlotTarget): void => {
          this.moveBlockTo(fromPath, target);
        },
        onInsertAt: (type: string, target: IEventSlotTarget): void => {
          this.insertBlockAt(type, target);
        },
        optionsProvider: this.capabilities.paramOptions,
        onDeleteBlock: (path: EventBlockPath): void => {
          this.deleteBlock(path);
        },
        onSetTrigger: (trigger: string): void => {
          this.setTrigger(trigger);
        },
        onRetryLoad: (): void => {
          void this.retryLoad();
        },
        onBeginCreate: (): void => {
          this.beginCreate();
        },
        onChangeCreateInput: (text: string): void => {
          this.setCreateInput(text);
        },
        onConfirmCreate: (): void => {
          void this.confirmCreate(this.store.state.create.input);
        },
        onCancelCreate: (): void => {
          this.cancelCreate();
        },
        onRequestDelete: (id: string): void => {
          this.requestDelete(id);
        },
        onConfirmDelete: (): void => {
          void this.confirmDelete();
        },
        onCancelDelete: (): void => {
          this.cancelDelete();
        },
        onRetryList: (): void => {
          void this.refreshEventList();
        },
        onResolveSwitch: (choice: PanelCloseChoice): void => {
          void this.resolveSwitch(choice);
        },
        onResolveClose: (choice: PanelCloseChoice): void => {
          void this.resolveClose(choice);
        },
        onTextChange: (text: string): void => {
          this.updateTextDraft(text);
        },
        onApplyText: (): void => {
          this.applyTextDraft();
        },
        onRevertText: (): void => {
          this.revertTextDraft();
        },
        onSetViewMode: (mode: EventViewMode): void => {
          this.setViewMode(mode);
        },
        onSetPaletteDisplay: (mode: EventPaletteDisplayMode): void => {
          this.setPaletteDisplay(mode);
        },
        onCopyRealText:
          this.capabilities.copy === undefined
            ? undefined
            : (): Promise<boolean> => {
                return this.copyRealText();
              },
        onRetryTranslate: (): void => {
          this.retryTranslate();
        },
      });
  }

  /**
   * 把一组视图状态改动合并进当前状态并通知订阅者
   * @param changes 要覆盖的字段
   */
  private publish(changes: Partial<IEventPanelViewState>): void {
    if (changes.dirty !== undefined) this.dirtyMarked = changes.dirty;

    this.store.setState({ ...this.store.state, ...changes });
  }

  /**
   * 置布尔脏标记：不摊平整树、不序列化、不调用 `EventPanel.isDirty`
   *
   * 提交路径只调它，把「可能不脏」的判断推迟到保存 / 切换 / 关闭询问 / 撤销 / 进入中立视图时的精确比对。
   */
  private markDirty(): void {
    this.dirtyMarked = true;
  }

  /**
   * 只在行数组里替换命中那一行的节点，其余行对象原样复用（只用于参数提交这种非结构变化）
   * @param rows 当前可见行
   * @param path 被修改的行路径
   * @param node 该行更新后的中立节点
   * @returns 新的行数组；路径不在行数组里时返回原数组
   */
  private patchRowNode(
    rows: readonly IEventFlattenedRow[],
    path: EventBlockPath,
    node: IEventBlockNode,
  ): readonly IEventFlattenedRow[] {
    const index = rows.findIndex((row) => row.path === path);

    if (index < 0) return rows;

    const next = rows.slice();

    next[index] = { ...rows[index], node };

    return next;
  }

  /**
   * 登记一条积木类编辑的撤销记录：整棵中立树的 before / after 快照
   * @param type 撤销记录类型
   * @param before 编辑前的整棵中立树
   * @param after 编辑后的整棵中立树
   */
  private recordEdit(type: EventUndoType, before: INeutralEvent, after: INeutralEvent): void {
    const eventId = this.currentEventId;

    if (eventId === undefined) return;

    const data: IEventUndoData = { eventId, before, after };

    this.context.addUndoContext(this, { type, data });
  }

  /**
   * 登记一条不可撤销的屏障：撤销碰到即停，不跳过它
   * @param eventId 屏障归属的事件 id；缺省表示全局屏障
   */
  private registerBarrier(eventId?: string): void {
    const data: IEventBarrierData = eventId === undefined ? {} : { eventId };

    this.context.addUndoContext(this, { type: EventUndoType.Barrier, data, barrier: true });
  }

  /**
   * 把整棵中立树设回某个快照，并重算行、脏状态与选中行
   * @param next 要恢复的中立树快照
   */
  private applySnapshot(next: INeutralEvent): void {
    const serialized = trySerializeNeutralEvent(next);
    const rows = flattenEventTree(next.blocks);
    const beforeRows = this.store.state.rows;

    this.remapFoldState(beforeRows, rows);
    this.remapSelection(beforeRows, rows);

    this.neutral = next;

    if (serialized === null) {
      this.publish({ rows, trigger: next.trigger, dirty: true, notice: SERIALIZE_FAILURE_NOTICE });
    } else {
      this.textBaseline = serialized;
      this.publish({
        rows,
        trigger: next.trigger,
        dirty: this.computeDirty(serialized),
        textDraft: serialized,
        textError: null,
      });
    }

    this.refreshRealTextIfVisible();
  }

  /**
   * 把当前事件的触发器设回某个值，并重算脏状态与文本草稿
   * @param trigger 要恢复的触发器字符串 id
   */
  private applyTrigger(trigger: string): void {
    const neutral = this.neutral;

    if (neutral === undefined) return;

    const next: INeutralEvent = { version: neutral.version, trigger, blocks: neutral.blocks };
    const serialized = trySerializeNeutralEvent(next);

    this.neutral = next;

    if (serialized === null) {
      this.publish({ trigger, dirty: true, notice: SERIALIZE_FAILURE_NOTICE });
    } else {
      this.textBaseline = serialized;
      this.publish({ trigger, dirty: this.computeDirty(serialized), textDraft: serialized, textError: null });
    }

    this.refreshRealTextIfVisible();
  }

  /**
   * 按撤销记录类型分派：整树快照类恢复中立树，触发器类恢复触发器，屏障不套用
   * @param context 撤销 / 重做上下文
   * @param useBefore 真表示撤销（取 before），假表示重做（取 after）
   */
  private applyUndoContext(context: IUndoContext<unknown>, useBefore: boolean): void {
    switch (context.type) {
      case EventUndoType.Insert:
      case EventUndoType.Delete:
      case EventUndoType.Move:
      case EventUndoType.Param:
      case EventUndoType.Code:
      case EventUndoType.ReplaceTree: {
        if (!isEventUndoSnapshotData(context.data)) return;
        if (context.data.eventId !== this.currentEventId) return;

        this.applySnapshot(useBefore ? context.data.before : context.data.after);

        return;
      }
      case EventUndoType.Trigger: {
        if (!isEventTriggerUndoSnapshotData(context.data)) return;
        if (context.data.eventId !== this.currentEventId) return;

        this.applyTrigger(useBefore ? context.data.before : context.data.after);

        return;
      }
      default:
        return;
    }
  }

  /**
   * 记录打开参数里的目标事件 id，initialize 时优先打开它
   * @param target 打开参数里的目标
   */
  setTarget(target: IEventPanelTarget): void {
    this.targetEventId = target.eventId;
  }

  /**
   * `status` 的唯一写入点：只写正文读取态，不碰列表读取态
   * @param status 新的正文读取态
   */
  setStatus(status: EventPanelStatus): void {
    this.publish({ status });
  }

  /**
   * `listStatus` 的唯一写入点：只写左侧列表读取态，不碰正文读取态
   * @param status 新的列表读取态
   */
  setListStatus(status: EventPanelStatus): void {
    this.publish({ listStatus: status });
  }

  /**
   * `schemas` 的唯一写入点：发布注册表当前 schema 快照
   */
  publishSchemas(): void {
    this.publish({ schemas: [...this.capabilities.registry.listSchemas()] });
  }

  /**
   * `triggerOptions` / `triggerCatalogAvailable` 的唯一写入点：从注入能力发布触发器清单
   *
   * 宿主未注入 `triggers` 时发布空清单并标为不可用，工具栏因此降级为只读。
   */
  publishTriggerCatalog(): void {
    const triggers = this.capabilities.triggers ?? [];

    this.publish({ triggerOptions: [...triggers], triggerCatalogAvailable: triggers.length > 0 });
  }

  /**
   * 点击一行积木的统一入口：普通点击替换单选，Ctrl 加选 / 减选，Shift 从锚点扩展范围
   * @param path 行路径；取消选中时为 null
   * @param additive Ctrl 点击：加选 / 取消选
   * @param range Shift 点击：从锚点扩展到该行
   */
  selectRow(path: EventBlockPath | null, additive: boolean = false, range: boolean = false): void {
    if (path === null) {
      this.clearSelection();

      return;
    }

    if (range) {
      this.selectRangeTo(path);

      return;
    }

    if (additive) {
      if (this.store.state.selectedPaths.has(path)) this.removeFromSelection(path);
      else this.addToSelection(path);

      return;
    }

    this.selectBlock(path);
  }

  /**
   * 单选一块：选择集替换为「该块及整棵子树」的根，锚点更新为该块
   * @param path 要选中的块路径
   */
  selectBlock(path: EventBlockPath): void {
    this.publish({ selectedPaths: new Set<EventBlockPath>([path]), selectionAnchor: path });
  }

  /**
   * 加选一块：父块即代表整棵子树；同层已被祖先覆盖的条目在归一化时去重
   * @param path 要加选的块路径
   */
  addToSelection(path: EventBlockPath): void {
    const next = new Set(this.store.state.selectedPaths);

    next.add(path);
    this.publish({ selectedPaths: this.normalizeSelection(next), selectionAnchor: path });
  }

  /**
   * 减选一块：只移除该块自身，不连带子树里的其他独立选中项
   * @param path 要减选的块路径
   */
  removeFromSelection(path: EventBlockPath): void {
    const next = new Set(this.store.state.selectedPaths);

    next.delete(path);

    const anchor = this.store.state.selectionAnchor === path ? null : this.store.state.selectionAnchor;

    this.publish({ selectedPaths: next, selectionAnchor: anchor });
  }

  /**
   * 从锚点到目标扩展为连续范围：按压平顺序取区间，父块覆盖子树后多余条目会被去重
   * @param path 范围终点
   */
  selectRangeTo(path: EventBlockPath): void {
    const anchor = this.store.state.selectionAnchor;
    const rows = this.store.state.rows;

    if (anchor === null) {
      this.selectBlock(path);

      return;
    }

    const start = rows.findIndex((row): boolean => row.path === anchor);
    const end = rows.findIndex((row): boolean => row.path === path);

    if (start < 0 || end < 0) {
      this.selectBlock(path);

      return;
    }

    const candidates = new Set<EventBlockPath>();
    const low = Math.min(start, end);
    const high = Math.max(start, end);

    for (let index = low; index <= high; index++) candidates.add(rows[index].path);

    this.publish({ selectedPaths: this.normalizeSelection(candidates) });
  }

  /**
   * Ctrl+A：选中锚点所在层的全部兄弟；无锚点时选中顶层全部
   */
  selectSiblings(): void {
    const rows = this.store.state.rows;
    const anchor = this.store.state.selectionAnchor;
    const candidates = new Set<EventBlockPath>();

    if (anchor === null) {
      for (const row of rows) {
        if (row.depth === 0) candidates.add(row.path);
      }
    } else {
      const anchorRow = rows.find((row): boolean => row.path === anchor);

      if (anchorRow === undefined) {
        this.clearSelection();

        return;
      }

      for (const row of rows) {
        if (row.depth === anchorRow.depth && row.parentPath === anchorRow.parentPath) candidates.add(row.path);
      }
    }

    this.publish({ selectedPaths: this.normalizeSelection(candidates) });
  }

  /**
   * Shift+End：从当前块选到本层最后一个兄弟
   */
  selectToLayerEnd(): void {
    const rows = this.store.state.rows;
    const anchor = this.store.state.selectionAnchor;

    if (anchor === null) return;

    const anchorIndex = rows.findIndex((row): boolean => row.path === anchor);

    if (anchorIndex < 0) return;

    const anchorRow = rows[anchorIndex];
    const candidates = new Set<EventBlockPath>();

    for (let index = anchorIndex; index < rows.length; index++) {
      const row = rows[index];

      if (row.depth < anchorRow.depth) break;
      if (row.depth === anchorRow.depth && row.parentPath === anchorRow.parentPath) candidates.add(row.path);
    }

    this.publish({ selectedPaths: this.normalizeSelection(candidates) });
  }

  /**
   * Esc：清空选择与锚点；只改视图状态，不碰事件数据、撤销与脏判定
   */
  clearSelection(): void {
    this.publish({ selectedPaths: new Set<EventBlockPath>(), selectionAnchor: null });
  }

  /**
   * Delete / Backspace：删除全部选中块（含子树），先算出最终树，只登记一条撤销
   */
  deleteSelection(): void {
    const neutral = this.neutral;
    const selected = this.store.state.selectedPaths;

    if (neutral === undefined || selected.size === 0) return;

    const rows = this.store.state.rows;
    const roots = this.normalizeSelection(selected);
    const ordered = [...roots]
      .map((path): { readonly path: EventBlockPath; readonly index: number } => ({
        path,
        index: rows.findIndex((row): boolean => row.path === path),
      }))
      .filter((item): boolean => item.index >= 0)
      .sort((left, right): number => right.index - left.index);

    if (ordered.length === 0) return;

    let blocks = neutral.blocks;

    for (const item of ordered) blocks = removeEventBlock(blocks, item.path);

    if (blocks === neutral.blocks) return;

    const next: INeutralEvent = { version: neutral.version, trigger: neutral.trigger, blocks };
    const nextRows = flattenEventTree(next.blocks);

    this.remapFoldState(rows, nextRows);

    this.neutral = next;
    this.markDirty();
    this.publish({
      rows: nextRows,
      trigger: next.trigger,
      dirty: true,
      selectedPaths: new Set(),
      selectionAnchor: null,
    });
    this.recordEdit(EventUndoType.Delete, neutral, next);
  }

  /**
   * 把选择集归一成互不嵌套的根集合：父块已覆盖的子树条目直接丢弃
   * @param candidates 候选路径集合
   * @returns 去重后的选择根集合
   */
  private normalizeSelection(candidates: ReadonlySet<EventBlockPath>): Set<EventBlockPath> {
    const rows = this.store.state.rows;
    const parentByPath = new Map<EventBlockPath, EventBlockPath | null>();
    const result = new Set<EventBlockPath>();

    for (const row of rows) parentByPath.set(row.path, row.parentPath);

    for (const row of rows) {
      if (!candidates.has(row.path)) continue;

      let parent = row.parentPath;
      let covered = false;

      while (parent !== null) {
        if (result.has(parent)) {
          covered = true;

          break;
        }

        parent = parentByPath.get(parent) ?? null;
      }

      if (!covered) result.add(row.path);
    }

    return result;
  }

  /**
   * 按节点对象身份把选择集与锚点迁到新路径；节点已不存在的条目丢弃
   * @param beforeRows 变更前的压平行
   * @param afterRows 变更后的压平行
   */
  private remapSelection(beforeRows: readonly IEventFlattenedRow[], afterRows: readonly IEventFlattenedRow[]): void {
    const selected = this.store.state.selectedPaths;
    const anchor = this.store.state.selectionAnchor;

    if (selected.size === 0 && anchor === null) return;

    const nodeByPath = new Map<EventBlockPath, object>();

    for (const row of beforeRows) nodeByPath.set(row.path, row.node);

    const pathByNode = new Map<object, EventBlockPath>();

    for (const row of afterRows) {
      if (!pathByNode.has(row.node)) pathByNode.set(row.node, row.path);
    }

    const next = new Set<EventBlockPath>();

    for (const path of selected) {
      const node = nodeByPath.get(path);
      const mapped = node === undefined ? undefined : pathByNode.get(node);

      if (mapped !== undefined) next.add(mapped);
    }

    const anchorNode = anchor === null ? undefined : nodeByPath.get(anchor);
    const mappedAnchor = anchorNode === undefined ? null : (pathByNode.get(anchorNode) ?? null);

    this.publish({ selectedPaths: next, selectionAnchor: mappedAnchor });
  }

  /**
   * 切换一行的折叠状态：只影响画面，不进事件数据、撤销与脏判定
   * @param path 要切换的行路径
   */
  toggleFold(path: EventBlockPath): void {
    const next = new Set(this.store.state.collapsedPaths);

    if (next.has(path)) next.delete(path);
    else next.add(path);

    this.publish({ collapsedPaths: next });
  }

  /**
   * 打开事件时读取折叠文件：路径先过安全校验，缺失 / 损坏 / 路径对不上一律回「全展开」
   *
   * 文件里其它事件的折叠记录会一并保留在内存里，写回时按整份状态输出；
   * 当前事件里对不上任何现有行的路径会被丢弃，并且不发布错误态。
   * @param eventId 当前事件 id
   * @param rows 当前事件压平后的行
   * @returns 当前事件可用的折叠路径集合
   */
  async loadFoldState(eventId: string, rows: readonly IEventFlattenedRow[]): Promise<ReadonlySet<EventBlockPath>> {
    const path = EVENT_FOLD_STATE_PATH;

    try {
      if (!isSafeProjectPath(path)) throw new Error('折叠状态文件路径非法。');

      if (await this.hasProjectFile(path)) {
        const resource = await this.context.requestResource(path);

        if (resource === null) throw new Error('折叠状态文件不可用。');

        const content = await resource.request();

        if (typeof content !== 'string') throw new Error('折叠状态文件不是文本。');

        this.foldState = normalizeEventFoldState(parseTableText(content).value);
      } else {
        this.foldState = normalizeEventFoldState(undefined);
      }
    } catch {
      this.foldState = normalizeEventFoldState(undefined);
    }

    const existingPaths = new Set(rows.map((row) => row.path));
    const storedPaths = this.foldState[eventId] ?? [];
    const validPaths = storedPaths.filter((storedPath) => existingPaths.has(storedPath));

    this.setFoldEventPaths(eventId, validPaths);

    return new Set(validPaths);
  }

  /**
   * 把当前事件的折叠集合写回折叠文件，并在写后立刻 flush 保证切走即落盘
   *
   * 写入沿用「存在则 write、不存在则 createResource」的资源通道；任何失败都静默忽略，不影响事件保存。
   */
  async saveFoldState(): Promise<void> {
    const path = EVENT_FOLD_STATE_PATH;

    if (!isSafeProjectPath(path)) return;

    this.syncFoldState();

    const text = serializeEventFoldState(this.foldState);

    try {
      if (await this.hasProjectFile(path)) {
        const resource = await this.context.requestResource(path);

        if (resource !== null) await resource.write(text);
      } else {
        await this.context.createResource(path, text);
      }

      await this.context.flushResource(path);
    } catch {
      return;
    }
  }

  /**
   * 打开面板时读取调色板偏好：路径先过安全校验，缺失 / 损坏 / 未知值一律回默认完整显示，不发布错误态
   * @returns 当前生效的显示模式
   */
  async loadPalettePreferences(): Promise<EventPaletteDisplayMode> {
    const path = EVENT_PALETTE_PREFS_PATH;
    let preferences: IEventPalettePreferences = { display: EVENT_PALETTE_DISPLAY_DEFAULT };

    try {
      if (!isSafeProjectPath(path)) throw new Error('调色板偏好文件路径非法。');

      if (await this.hasProjectFile(path)) {
        const resource = await this.context.requestResource(path);

        if (resource === null) throw new Error('调色板偏好文件不可用。');

        const content = await resource.request();

        if (typeof content !== 'string') throw new Error('调色板偏好文件不是文本。');

        preferences = normalizeEventPalettePreferences(parseTableText(content).value);
      }
    } catch {
      preferences = { display: EVENT_PALETTE_DISPLAY_DEFAULT };
    }

    this.palettePreferences = preferences;
    this.publish({ paletteDisplay: preferences.display });

    return preferences.display;
  }

  /**
   * 把当前调色板偏好写回独立文件，并立刻 flush 保证切走即落盘
   *
   * 写入沿用「存在则 write、不存在则 createResource」的资源通道；任何失败都静默忽略，不影响事件保存。
   * @returns 写入完成的 Promise
   */
  async savePalettePreferences(): Promise<void> {
    const path = EVENT_PALETTE_PREFS_PATH;

    if (!isSafeProjectPath(path)) return;

    const text = serializeEventPalettePreferences(this.palettePreferences);

    try {
      if (await this.hasProjectFile(path)) {
        const resource = await this.context.requestResource(path);

        if (resource !== null) await resource.write(text);
      } else {
        await this.context.createResource(path, text);
      }

      await this.context.flushResource(path);
    } catch {
      return;
    }
  }

  /**
   * 切换调色板显示模式：只改视图状态与偏好文件，不进事件数据、撤销与脏判定
   * @param mode 完整显示 / 只显示名称
   */
  setPaletteDisplay(mode: EventPaletteDisplayMode): void {
    if (this.palettePreferences.display === mode) return;

    this.palettePreferences = { display: mode };
    this.publish({ paletteDisplay: mode });
    void this.savePalettePreferences();
  }

  /**
   * 按节点对象身份把当前事件的折叠记录迁到新路径；节点已不存在的条目丢弃
   * @param beforeRows 变更前的压平行
   * @param afterRows 变更后的压平行
   */
  remapFoldState(beforeRows: readonly IEventFlattenedRow[], afterRows: readonly IEventFlattenedRow[]): void {
    const current = this.store.state.collapsedPaths;

    if (current.size === 0) return;

    const next = new Set(remapEventFoldPaths(beforeRows, afterRows, [...current]));

    this.publish({ collapsedPaths: next });
  }

  /**
   * 把当前事件的折叠集合同步进整份折叠状态
   */
  private syncFoldState(): void {
    const eventId = this.currentEventId;

    if (eventId === undefined) return;

    this.setFoldEventPaths(eventId, [...this.store.state.collapsedPaths]);
  }

  /**
   * 替换整份折叠状态里某个事件的条目；空数组表示从文件里去掉该事件
   * @param eventId 事件 id
   * @param paths 该事件的折叠路径
   */
  private setFoldEventPaths(eventId: string, paths: readonly EventBlockPath[]): void {
    const next: Record<string, readonly EventBlockPath[]> = Object.create(null);

    for (const key of Object.keys(this.foldState)) {
      if (key === eventId) continue;

      const existing = this.foldState[key];

      if (existing.length > 0) next[key] = existing;
    }

    if (paths.length > 0) next[eventId] = paths;

    this.foldState = next;
  }

  /**
   * 判断项目内某个文件是否存在：按父目录列出直接子条目，不读取内容
   * @param path 文件的项目内相对路径
   * @returns 文件存在时为 true
   */
  private async hasProjectFile(path: string): Promise<boolean> {
    const index = path.lastIndexOf('/');
    const directory = index < 0 ? '' : path.slice(0, index);
    const name = index < 0 ? path : path.slice(index + 1);
    const entries = await this.context.listDirectory(directory);

    return entries.some((entry) => entry.name === name && entry.kind === EditorEntryKind.File);
  }

  /**
   * 幂等初始化：发布 schema、读事件列表，并按目标事件或第一条事件打开正文
   * @returns 初始化完成的 Promise
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    this.initialized = true;
    this.setStatus(EventPanelStatus.Loading);
    this.setListStatus(EventPanelStatus.Loading);
    this.publishSchemas();
    this.publishTriggerCatalog();
    await this.loadPalettePreferences();

    let events: readonly IEventMeta[];

    try {
      events = await this.catalog.list();
    } catch (error) {
      this.publish({ notice: `事件列表读取失败：${toErrorMessage(error)}` });
      this.setStatus(EventPanelStatus.Error);
      this.setListStatus(EventPanelStatus.Error);
      return;
    }

    this.publish({ events });
    this.setListStatus(EventPanelStatus.Ready);

    const targetId =
      this.targetEventId !== undefined ? this.targetEventId : events.length > 0 ? events[0].id : undefined;

    if (targetId === undefined) {
      this.setStatus(EventPanelStatus.Ready);
      return;
    }

    await this.openEvent(targetId);
  }

  /**
   * 重新读取事件列表，只改列表读取态；用于切入、刷新与列表重试
   * @returns 列表刷新完成的 Promise
   */
  async refreshEventList(): Promise<void> {
    this.setListStatus(EventPanelStatus.Loading);

    try {
      const events = await this.catalog.list();

      this.publish({ events });
      this.setListStatus(EventPanelStatus.Ready);
    } catch (error) {
      this.publish({ notice: `事件列表读取失败：${toErrorMessage(error)}` });
      this.setListStatus(EventPanelStatus.Error);
    }
  }

  /**
   * 只改新建输入行的开合与错误，文本保持不动
   *
   * `create.input` 的文本只有 `EventPanel.setCreateInput` 会改写，这里只搬运已有文本。
   * @param open 输入行是否打开
   * @param error 输入校验错误；合法时为 null
   */
  private publishCreate(open: boolean, error: string | null): void {
    this.publish({ create: { open, input: this.store.state.create.input, error } });
  }

  /**
   * 打开新建事件的内联输入：打开行后把第一个未占用的 `event-{n}` 写进输入并全选
   */
  beginCreate(): void {
    this.publishCreate(true, null);
    this.setCreateInput(this.suggestEventId());
  }

  /**
   * `create.input` 的唯一写入点：写入文本并按现有事件 id 重算校验错误
   * @param text 输入框文本
   */
  setCreateInput(text: string): void {
    const create = this.store.state.create;
    const error = validateEventId(text, this.eventIds()).reason;

    this.publish({ create: { open: create.open, input: text, error } });
  }

  /**
   * 取消新建：关闭内联输入并清掉错误，不改事件集
   */
  cancelCreate(): void {
    this.publishCreate(false, null);
  }

  /**
   * 确认新建：校验 id → 造空事件写端口 → 刷新列表 → 打开新事件
   * @param id 用户输入的事件 id
   * @returns 新建完成的 Promise
   */
  async confirmCreate(id: string): Promise<void> {
    const validation = validateEventId(id, this.eventIds());

    if (!validation.ok) {
      this.setCreateInput(id);

      return;
    }

    const empty: INeutralEvent = {
      version: EVENT_NEUTRAL_VERSION,
      trigger: this.store.state.triggerOptions[0]?.id ?? '',
      blocks: [],
    };
    const translated = this.capabilities.translator.toReal(empty);

    if (!translated.ok || translated.value === undefined) {
      this.publish({ notice: `无法生成真实格式：${describeTranslateDiagnostics(translated.diagnostics)}` });

      return;
    }

    try {
      await this.capabilities.eventSet.create({ id, trigger: empty.trigger, data: translated.value });
    } catch (error) {
      this.publish({ notice: `新建事件失败：${toErrorMessage(error)}` });

      return;
    }

    this.registerBarrier(id);
    this.cancelCreate();
    await this.refreshEventList();
    await this.openEvent(id);
  }

  /**
   * 请求删除一个事件：内部事件直接拒绝，其余打开二次确认
   * @param id 要删除的事件 id
   */
  requestDelete(id: string): void {
    if (id.startsWith(EVENT_INTERNAL_ID_PREFIX)) return;

    this.publish({ deleteDialog: { open: true, eventId: id } });
  }

  /**
   * 关闭删除确认框，不改任何数据
   */
  cancelDelete(): void {
    this.publish({ deleteDialog: { open: false, eventId: null } });
  }

  /**
   * 确认删除：删端口记录 → 刷新列表；若删的是当前事件则选中下一项，没有下一项进入未选择空态
   * @returns 删除完成的 Promise
   */
  async confirmDelete(): Promise<void> {
    const target = this.store.state.deleteDialog.eventId;

    if (target === null) return;
    if (target.startsWith(EVENT_INTERNAL_ID_PREFIX)) {
      this.cancelDelete();

      return;
    }

    const index = this.store.state.events.findIndex((event) => event.id === target);

    try {
      await this.capabilities.eventSet.remove(target);
    } catch (error) {
      this.publish({ notice: `删除事件失败：${toErrorMessage(error)}` });

      return;
    }

    this.registerBarrier(target);
    this.cancelDelete();

    const wasCurrent = this.currentEventId === target;

    if (wasCurrent) this.clearDraft();

    await this.refreshEventList();

    if (!wasCurrent) return;

    const next = this.store.state.events[index];

    if (next === undefined) {
      this.discardTextDraft();
      this.publish({
        currentEventId: null,
        rows: [],
        collapsedPaths: new Set<EventBlockPath>(),
        trigger: '',
        dirty: false,
      });
      this.setStatus(EventPanelStatus.Ready);
      this.selectRow(null);

      return;
    }

    await this.openEvent(next.id);
  }

  /**
   * 列出当前列表里的事件 id，供新建校验判重
   * @returns 现有事件 id
   */
  private eventIds(): readonly string[] {
    return this.store.state.events.map((event) => event.id);
  }

  /**
   * 给出第一个未占用的建议事件 id
   * @returns `event-{n}` 形式的 id
   */
  private suggestEventId(): string {
    const taken = new Set(this.eventIds());
    let index = 1;

    while (taken.has(`event-${index}`)) index += 1;

    return `event-${index}`;
  }

  /**
   * 丢弃当前事件的内存草稿，使随后打开的新事件不会被当成「有未保存改动的切换」
   */
  private clearDraft(): void {
    this.currentEventId = undefined;
    this.neutral = undefined;
    this.baseline = undefined;
  }

  /**
   * 打开一个事件：同 id 的普通点击直接返回，不弹三态；不同 id 或强制重读时先看脏状态走切换三态；随后读端口、转译、规范化成功后发布树与基线，任一失败只进通知行，不写模型
   * @param id 要打开的事件 id
   * @param force 是否绕过「同 id 就不重读」的短路；只有正文读取失败后的重试传 true
   * @returns 打开完成的 Promise
   */
  private async loadEvent(id: string, force: boolean): Promise<void> {
    // 同 id 判定
    const reopening = id === this.currentEventId;
    // 错误态下 currentEventId 仍是上次成功读到的 id：此时同 id 点击是「重试」，不能被短路吞掉
    const failed = this.store.state.status === EventPanelStatus.Error;

    // 同 id 的普通点击是彻底空操作：不弹窗、不重读、脏状态原样保留（R-12）
    if (reopening && !force && !failed) return;

    if (this.isDirty()) {
      const choice = await this.requestSwitchChoice();

      if (choice === PanelCloseChoice.Cancel) return;

      if (choice === PanelCloseChoice.Discard) {
        this.baseline = this.neutral;
        this.discardTextDraft();
        this.publish({ dirty: false });
      }
    }

    if (this.currentEventId !== undefined) await this.saveFoldState();

    this.setStatus(EventPanelStatus.Loading);

    try {
      const record = await this.capabilities.eventSet.read(id);

      if (record === null) throw new Error('事件不存在');

      const result = this.capabilities.translator.toNeutral(record);

      if (!result.ok || result.value === undefined) throw new Error(describeTranslateDiagnostics(result.diagnostics));

      const neutral = normalizeNeutralEvent(result.value);
      const rows = flattenEventTree(neutral.blocks);
      const collapsedPaths = await this.loadFoldState(id, rows);

      if (this.currentEventId !== undefined) this.registerBarrier(id);

      this.currentEventId = id;
      this.neutral = neutral;
      this.baseline = neutral;
      this.textBaseline = '';
      this.publish({
        currentEventId: id,
        rows,
        collapsedPaths,
        trigger: neutral.trigger,
        dirty: false,
        notice: null,
        textDraft: '',
        textError: null,
        realText: '',
        realTextError: null,
        viewMode: EventViewMode.Blocks,
      });
      this.selectRow(null);
      this.setStatus(EventPanelStatus.Ready);
    } catch (error) {
      this.publish({ notice: `事件读取失败：${toErrorMessage(error)}。请稍后重试，或选择其他事件。` });
      this.setStatus(EventPanelStatus.Error);
    }
  }

  /**
   * 打开一个事件；再次点击当前事件是空操作，这里只是不强制的那条入口
   * @param id 要打开的事件 id
   * @returns 打开完成的 Promise
   */
  async openEvent(id: string): Promise<void> {
    return this.loadEvent(id, false);
  }

  /**
   * 判断当前打开的事件是否是内部事件
   * @returns 当前事件 id 以内部前缀开头时为 true
   */
  private isInternalEvent(): boolean {
    const eventId = this.currentEventId;

    return eventId !== undefined && eventId.startsWith(EVENT_INTERNAL_ID_PREFIX);
  }

  /**
   * 显式保存：无脏短路；转译失败拒绝保存；成功把当前树设为基线
   * @returns 保存成功（或本来就没有改动）时为 true
   */
  async save(): Promise<boolean> {
    if (this.saving) return false;

    const id = this.currentEventId;

    if (this.neutral === undefined || id === undefined) return false;

    if (this.store.state.viewMode === EventViewMode.Neutral && this.store.state.textDraft !== this.textBaseline) {
      if (!this.applyTextDraftCore().ok) return false;
    }

    const neutral = this.neutral;

    if (neutral === undefined) return false;

    await this.saveFoldState();

    const baseline = this.baseline;

    if (this.isInternalEvent() && baseline !== undefined && neutral.trigger !== baseline.trigger) {
      this.publish({ notice: INTERNAL_TRIGGER_SAVE_NOTICE });

      return false;
    }

    if (!this.isDirty()) {
      this.publish({ dirty: false });

      return true;
    }

    const result = this.capabilities.translator.toReal(neutral);

    if (!result.ok || result.value === undefined) {
      this.publish({ notice: `无法生成真实格式：${describeTranslateDiagnostics(result.diagnostics)}` });
      return false;
    }

    this.saving = true;
    this.publish({ saving: true, notice: null });

    try {
      await this.capabilities.eventSet.write({ id, trigger: neutral.trigger, data: result.value });
      this.baseline = neutral;
      this.publish({ saving: false, dirty: this.isDirty(), notice: '已保存' });

      return true;
    } catch (error) {
      this.publish({ saving: false, notice: `保存失败：${toErrorMessage(error)}。修改仍保留在面板中。` });

      return false;
    } finally {
      this.saving = false;
    }
  }

  /**
   * 写回当前事件的触发器：内部事件拒绝；相同值不改模型
   * @param trigger 触发器字符串 id
   */
  setTrigger(trigger: string): void {
    const neutral = this.neutral;
    const eventId = this.currentEventId;

    if (neutral === undefined) return;
    if (eventId === undefined) return;
    if (eventId.startsWith(EVENT_INTERNAL_ID_PREFIX)) return;
    if (neutral.trigger === trigger) return;

    const next: INeutralEvent = { version: neutral.version, trigger, blocks: neutral.blocks };

    this.neutral = next;
    this.markDirty();

    // 积木视图只置脏标记；只有停在中立文本视图时才需要把草稿同步成新触发器（低频文本视图路径）
    if (this.store.state.viewMode === EventViewMode.Neutral) {
      const serialized = trySerializeNeutralEvent(next);

      if (serialized === null) {
        this.publish({ trigger, dirty: true, notice: SERIALIZE_FAILURE_NOTICE });
      } else {
        this.textBaseline = serialized;
        this.publish({ trigger, dirty: true, textDraft: serialized, textError: null });
      }
    } else {
      this.publish({ trigger, dirty: true });
    }

    const data: IEventTriggerUndoData = { eventId, before: neutral.trigger, after: trigger };

    this.context.addUndoContext(this, { type: EventUndoType.Trigger, data });

    this.refreshRealTextIfVisible();
  }

  /**
   * 正文读取失败后重试：强制重读，必须绕过「同 id 短路」，否则错误态点重试不会有任何反应；没有当前事件时重开列表第一条，仍无事件则保持空态
   * @returns 重试完成的 Promise
   */
  async retryLoad(): Promise<void> {
    const id = this.currentEventId ?? this.store.state.events[0]?.id;

    if (id === undefined) {
      this.publish({ notice: null });
      this.setStatus(EventPanelStatus.Ready);

      return;
    }

    await this.loadEvent(id, true);
  }

  /**
   * 判断当前树相对基线（并计入未应用的中立文本草稿）是否有未保存改动
   * @param textDraft 当前中立文本草稿
   * @returns 有未保存改动时为 true
   */
  private computeDirty(textDraft: string): boolean {
    const neutral = this.neutral;
    const baseline = this.baseline;

    if (neutral !== undefined && baseline !== undefined && neutral !== baseline) {
      const current = trySerializeNeutralEvent(neutral);
      const saved = trySerializeNeutralEvent(baseline);

      if (current === null || saved === null) return true;
      if (current !== saved) return true;
    }

    return this.store.state.viewMode === EventViewMode.Neutral && textDraft !== this.textBaseline;
  }

  /**
   * 判断当前树相对基线是否有未保存改动：按规范化序列化结果比较，而非只比引用
   * @returns 有未保存改动时为 true
   */
  isDirty(): boolean {
    return this.computeDirty(this.store.state.textDraft);
  }

  /**
   * `textDraft` 的唯一写入点：写入草稿、清掉解析错误并重算脏状态
   * @param text 文本域变化后的整份文本
   */
  private updateTextDraft(text: string): void {
    this.publish({ textDraft: text, textError: null, dirty: this.computeDirty(text) });
  }

  /**
   * 丢弃未应用的中立文本草稿：按当前树重新序列化并清掉解析错误
   */
  private discardTextDraft(): void {
    const neutral = this.neutral;
    const serialized = neutral === undefined ? '' : serializeNeutralEvent(neutral);

    this.textBaseline = serialized;
    this.publish({ textDraft: serialized, textError: null });
  }

  /**
   * 把当前文本草稿解析并替换进积木树；内部事件保留原触发器；失败只写错误、保留文本与树
   * @returns 是否替换成功，以及触发器是否被内部事件守卫拦下
   */
  private applyTextDraftCore(): ITextApplyResult {
    const neutral = this.neutral;

    if (neutral === undefined) return { ok: false, triggerRejected: false };

    const result = parseNeutralEvent(this.store.state.textDraft);

    if (!result.ok || result.value === undefined) {
      this.publish({ textError: `结构文本无法解析：${result.error ?? '未知原因'}。修正后才能应用到积木。` });

      return { ok: false, triggerRejected: false };
    }

    const parsed = result.value;
    const triggerRejected = this.isInternalEvent() && parsed.trigger !== neutral.trigger;
    const next = triggerRejected ? { ...parsed, trigger: neutral.trigger } : parsed;
    const serialized = serializeNeutralEvent(next);

    this.neutral = next;
    this.textBaseline = serialized;
    this.publish({
      textDraft: serialized,
      textError: null,
      rows: flattenEventTree(next.blocks),
      trigger: next.trigger,
      dirty: this.computeDirty(serialized),
      notice: triggerRejected ? INTERNAL_TRIGGER_APPLY_NOTICE : null,
    });

    return { ok: true, triggerRejected };
  }

  /**
   * 「应用到积木」：解析成功替换树并切回积木视图；失败保留文本、停在文本视图
   * @returns 应用成功时为 true
   */
  applyTextDraft(): boolean {
    const before = this.neutral;
    const applied = this.applyTextDraftCore();

    if (!applied.ok) return false;

    const after = this.neutral;

    if (before !== undefined && after !== undefined) this.recordEdit(EventUndoType.ReplaceTree, before, after);

    this.publish({
      viewMode: EventViewMode.Blocks,
      notice: applied.triggerRejected ? INTERNAL_TRIGGER_APPLY_NOTICE : '已应用到积木',
    });

    return true;
  }

  /**
   * 「还原文本」：丢弃草稿，按当前树重新序列化并清掉解析错误
   */
  revertTextDraft(): void {
    const neutral = this.neutral;

    if (neutral === undefined) return;

    const serialized = serializeNeutralEvent(neutral);

    this.textBaseline = serialized;
    this.publish({ textDraft: serialized, textError: null, dirty: this.computeDirty(serialized) });
  }

  /**
   * 只有停在真实格式视图时才按当前树重译只读文本；其它视图不产生副作用
   */
  private refreshRealTextIfVisible(): void {
    if (this.store.state.viewMode !== EventViewMode.Real) return;

    this.translateRealText();
  }

  /**
   * 按当前中立树重新生成真实格式只读文本；失败只写错误，不碰树
   */
  private translateRealText(): void {
    const neutral = this.neutral;

    if (neutral === undefined) return;

    const result = this.capabilities.translator.toReal(neutral);

    if (!result.ok || result.value === undefined) {
      this.publish({ realText: '', realTextError: `${describeTranslateDiagnostics(result.diagnostics)}。` });

      return;
    }

    this.publish({ realText: toRealText(result.value), realTextError: null });
  }

  /**
   * 重新执行真实格式转译：成功清错误并写文本，失败重写错误
   */
  retryTranslate(): void {
    this.translateRealText();
  }

  /**
   * 复制真实格式文本：只经注入的复制能力；成功与失败都进通知行
   * @returns 复制成功时为 true；宿主未提供复制能力时为 false
   */
  async copyRealText(): Promise<boolean> {
    const copy = this.capabilities.copy;

    if (copy === undefined) return false;

    try {
      await copy.copyText(this.store.state.realText);
      this.publish({ notice: '已复制' });

      return true;
    } catch (error) {
      this.publish({ notice: `复制失败：${toErrorMessage(error)}` });

      return false;
    }
  }

  /**
   * 切换视图：进入中立视图时按当前树序列化；离开中立视图前先应用未应用草稿
   * @param mode 目标视图
   */
  setViewMode(mode: EventViewMode): void {
    const current = this.store.state.viewMode;

    if (mode === current) return;

    if (current === EventViewMode.Neutral) {
      if (this.store.state.textDraft !== this.textBaseline && !this.applyTextDraftCore().ok) return;
    }

    if (mode === EventViewMode.Neutral) {
      const neutral = this.neutral;

      if (neutral === undefined) return;

      const serialized = serializeNeutralEvent(neutral);

      this.textBaseline = serialized;
      this.publish({ viewMode: mode, textDraft: serialized, textError: null, dirty: this.computeDirty(serialized) });

      return;
    }

    this.publish({ viewMode: mode });

    if (mode === EventViewMode.Real) this.translateRealText();
  }

  /**
   * 提交一个参数：完整参数下标先换算成数据下标，只改内存树并置脏标记，不摊平整树、不序列化
   *
   * 参数提交不是结构变化，行数组只在命中行上替换节点、其余行对象原样复用；
   * 精确比对推迟到保存 / 切换 / 关闭询问 / 撤销 / 进入中立视图。
   * @param path 行路径
   * @param paramIndex 参数在块定义 params 数组中的下标（含不变参数）
   * @param value 新参数值
   */
  setParam(path: EventBlockPath, paramIndex: number, value: unknown): void {
    const neutral = this.neutral;

    if (neutral === undefined) return;

    const node = findEventBlock(neutral.blocks, path);
    if (node === null) return;

    const schema = this.capabilities.registry.getSchema(node.type);
    if (schema === undefined) return;

    const storageIndex = resolveEventParamStorageIndex(schema.params ?? [], paramIndex);
    if (storageIndex === undefined) return;

    const blocks = setEventParam(neutral.blocks, path, storageIndex, value);

    if (blocks === neutral.blocks) return;

    const next: INeutralEvent = { version: neutral.version, trigger: neutral.trigger, blocks };
    const nextNode = findEventBlock(blocks, path);
    const rows = nextNode === null ? this.store.state.rows : this.patchRowNode(this.store.state.rows, path, nextNode);

    this.neutral = next;
    this.markDirty();
    this.publish({ rows, trigger: next.trigger, dirty: true });
    this.recordEdit(EventUndoType.Param, neutral, next);
  }

  /**
   * 移动一个积木子树到目标下标 / 深度：产出新树并重算行与脏状态，非法落点与原地不动都不改模型
   * @param fromPath 被移动子树的路径
   * @param toIndex 目标下标
   * @param toDepth 目标深度
   */
  moveBlock(fromPath: EventBlockPath, toIndex: number, toDepth: number): void {
    const neutral = this.neutral;

    if (neutral === undefined) return;

    const blocks = moveEventBlock(neutral.blocks, fromPath, toIndex, toDepth);

    if (blocks === neutral.blocks) return;

    const next: INeutralEvent = { version: neutral.version, trigger: neutral.trigger, blocks };
    const nextRows = flattenEventTree(next.blocks);

    this.remapFoldState(this.store.state.rows, nextRows);
    this.remapSelection(this.store.state.rows, nextRows);

    this.neutral = next;
    this.markDirty();
    this.publish({ rows: nextRows, trigger: next.trigger, dirty: true });

    this.recordEdit(EventUndoType.Move, neutral, next);
  }

  /**
   * 由当前选择集决定本次移动的来源：同父级多选时整组一起移动，跨父级多选时不响应
   * @param fromPath 被按下拖柄的行路径
   * @returns 来源根路径；跨父级多选时返回 null
   */
  private resolveMoveSources(fromPath: EventBlockPath): readonly EventBlockPath[] | null {
    const selected = this.store.state.selectedPaths;

    if (selected.size <= 1 || !selected.has(fromPath)) return [fromPath];
    if (!hasSameParentSelection(this.store.state.rows, selected)) return null;

    return [...selected];
  }

  /**
   * 把已有积木搬到显式槽位落点：同父级多选时整组一起移动，产出新树并只记一条 Move 撤销
   * @param fromPath 被移动子树的路径（整组时取组内任一根路径）
   * @param target 目标槽位
   */
  moveBlockTo(fromPath: EventBlockPath, target: IEventSlotTarget): void {
    const neutral = this.neutral;

    if (neutral === undefined) return;

    const sources = this.resolveMoveSources(fromPath);

    if (sources === null) return;

    const blocks =
      sources.length > 1
        ? moveEventBlocks(neutral.blocks, sources, target)
        : moveEventBlockTo(neutral.blocks, fromPath, target);

    if (blocks === neutral.blocks) return;

    const next: INeutralEvent = { version: neutral.version, trigger: neutral.trigger, blocks };
    const nextRows = flattenEventTree(next.blocks);

    this.remapFoldState(this.store.state.rows, nextRows);
    this.remapSelection(this.store.state.rows, nextRows);

    this.neutral = next;
    this.markDirty();
    this.publish({ rows: nextRows, trigger: next.trigger, dirty: true });

    this.recordEdit(EventUndoType.Move, neutral, next);
  }

  /**
   * 为坐标参数打开注入的选点能力；成功时把 `{ x, y }` 写回该参数，未注入时不做任何事
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   */
  pickPoint(path: EventBlockPath, paramIndex: number): void {
    const opener = this.capabilities.pointSelect;

    if (opener === undefined) return;

    const neutral = this.neutral;
    const node = neutral === undefined ? null : findEventBlock(neutral.blocks, path);
    const schema = node === null ? undefined : this.capabilities.registry.getSchema(node.type);
    const storageIndex =
      schema === undefined ? undefined : resolveEventParamStorageIndex(schema.params ?? [], paramIndex);
    const raw = node === null || storageIndex === undefined ? undefined : node.params[storageIndex];
    const current = raw === undefined ? undefined : readCurrentPoint(raw);
    const request = current === undefined ? { title: '选择坐标' } : { title: '选择坐标', x: current.x, y: current.y };

    void opener.open(request).then(
      (result): void => {
        if (result === null) return;

        if (!Number.isFinite(result.x) || !Number.isFinite(result.y)) {
          this.publish({ notice: POINT_INVALID_NOTICE });

          return;
        }

        this.setParam(path, paramIndex, [result.x, result.y]);
      },
      (): void => {},
    );
  }

  /**
   * 为素材参数打开注入的素材选择能力；成功时把多个素材名用逗号连接写回，未注入时不做任何事
   * @param path 行路径
   * @param paramIndex 参数下标（含不变参数）
   */
  pickAsset(path: EventBlockPath, paramIndex: number): void {
    const opener = this.capabilities.assetPicker;

    if (opener === undefined) return;

    const neutral = this.neutral;
    const node = neutral === undefined ? null : findEventBlock(neutral.blocks, path);
    const schema = node === null ? undefined : this.capabilities.registry.getSchema(node.type);
    const storageIndex =
      schema === undefined ? undefined : resolveEventParamStorageIndex(schema.params ?? [], paramIndex);
    const raw = node === null || storageIndex === undefined ? undefined : node.params[storageIndex];
    const selectedIds = raw === undefined ? [] : readCurrentAssetIds(raw);

    void opener.open({ title: '选择素材', multiple: true, selectedIds }).then(
      (result): void => {
        if (result === null) return;

        if (!Array.isArray(result.ids) || !result.ids.every((id) => typeof id === 'string')) {
          this.publish({ notice: ASSET_INVALID_NOTICE });

          return;
        }

        this.setParam(path, paramIndex, result.ids.join(', '));
      },
      (): void => {},
    );
  }

  /**
   * 重算某个查询串下的搜索分组
   * @param query 查询串
   * @returns 分组结果
   */
  private groupSearch(query: string): readonly IEventSearchGroup[] {
    return groupEventSearchItems(this.capabilities.registry.listSchemas(), query);
  }

  /**
   * 关闭搜索弹层并清空查询 / 结果 / 锚点
   */
  private closeSearch(): void {
    this.publish({ search: { open: false, query: '', groups: [], anchor: null } });
  }

  /**
   * 打开积木搜索并设置插入锚点；结果按空查询与当前注册表立即算好
   * @param anchor 插入锚点
   */
  openSearch(anchor: IEventSearchAnchor): void {
    this.publish({ search: { open: true, query: '', groups: this.groupSearch(''), anchor } });
  }

  /**
   * 更新搜索查询并重算分组结果；保持打开态与插入锚点不变
   * @param query 新查询串
   */
  setSearchQuery(query: string): void {
    const search = this.store.state.search;

    this.publish({ search: { open: search.open, query, groups: this.groupSearch(query), anchor: search.anchor } });
  }

  /**
   * 按当前搜索锚点插入一个积木：使用 schema 默认参数，插入后选中新块并关闭搜索
   * @param type 积木类型 id
   */
  insertBlock(type: string): void {
    const neutral = this.neutral;
    const anchor = this.store.state.search.anchor;

    if (neutral === undefined || anchor === null) return;
    if (this.store.state.selectedPaths.size > 1) return;

    const schema = this.capabilities.registry.getSchema(type);

    if (schema === undefined) return;

    const node = createBlockNode(schema);
    const rows = this.store.state.rows;
    const location = resolveEventInsertAnchor(
      rows,
      this.store.state.selectionAnchor,
      anchor.kind,
      anchor.targetPath ?? undefined,
      anchor.bodyId,
    );

    if (location === null) return;

    const blocks = insertEventBlock(neutral.blocks, node, location.parentPath, location.bodyId, location.index);

    if (blocks === neutral.blocks) return;

    const next: INeutralEvent = { version: neutral.version, trigger: neutral.trigger, blocks };
    const nextRows = flattenEventTree(next.blocks);
    const inserted = nextRows.find((row) => row.node === node);

    this.remapFoldState(this.store.state.rows, nextRows);

    this.neutral = next;
    this.markDirty();
    this.publish({
      rows: nextRows,
      trigger: next.trigger,
      dirty: true,
      search: { open: false, query: '', groups: [], anchor: null },
    });
    this.recordEdit(EventUndoType.Insert, neutral, next);

    if (inserted !== undefined) this.selectRow(inserted.path);
  }

  /**
   * 按显式落点插入一个积木：点插入行与调色板拖拽松手都走这里，插入后选中新块并记一条 Insert 撤销
   * @param type 积木类型 id
   * @param target 插入落点；越界或非法 body 时 insertEventBlock 返回原数组，这里就什么都不写
   */
  insertBlockAt(type: string, target: IEventSlotTarget): void {
    const neutral = this.neutral;

    if (neutral === undefined) return;
    if (this.store.state.selectedPaths.size > 1) return;

    const schema = this.capabilities.registry.getSchema(type);

    if (schema === undefined) return;

    const node = createBlockNode(schema);
    const blocks = insertEventBlock(neutral.blocks, node, target.parentPath, target.bodyId, target.index);

    if (blocks === neutral.blocks) return;

    const next: INeutralEvent = { version: neutral.version, trigger: neutral.trigger, blocks };
    const nextRows = flattenEventTree(next.blocks);
    const inserted = nextRows.find((row) => row.node === node);

    this.remapFoldState(this.store.state.rows, nextRows);

    this.neutral = next;
    this.markDirty();
    this.publish({ rows: nextRows, trigger: next.trigger, dirty: true });
    this.recordEdit(EventUndoType.Insert, neutral, next);

    if (inserted !== undefined) this.selectRow(inserted.path);
  }

  /**
   * 删除一个积木（含子树）：产出新树、重算行与脏状态，并登记一条删除撤销
   * @param path 要删除的行路径
   */
  deleteBlock(path: EventBlockPath): void {
    const neutral = this.neutral;

    if (neutral === undefined) return;

    const blocks = removeEventBlock(neutral.blocks, path);

    if (blocks === neutral.blocks) return;

    const next: INeutralEvent = { version: neutral.version, trigger: neutral.trigger, blocks };
    const nextRows = flattenEventTree(next.blocks);

    this.remapFoldState(this.store.state.rows, nextRows);
    this.remapSelection(this.store.state.rows, nextRows);

    this.neutral = next;
    this.markDirty();
    this.publish({ rows: nextRows, trigger: next.trigger, dirty: true });

    this.recordEdit(EventUndoType.Delete, neutral, next);
  }

  /**
   * 复制当前选择到内存剪贴板：只写入剪贴板，不改树、不进撤销
   */
  copySelection(): void {
    const neutral = this.neutral;
    const selected = this.store.state.selectedPaths;

    if (neutral === undefined || selected.size === 0) return;

    const nodes: IEventBlockNode[] = [];

    for (const row of this.store.state.rows) {
      if (selected.has(row.path)) nodes.push(row.node);
    }

    if (nodes.length === 0) return;

    this.clipboard.copy(nodes);
  }

  /**
   * 把剪贴板内容粘贴到合法落点：先形状校验与规范化，再一次性插入、只记一条 Insert 撤销
   * @param target 目标落点；指针不在树内或落点非法时为 null（空操作）
   */
  pasteFromClipboard(target: IEventSlotTarget | null): void {
    if (target === null) return;

    const neutral = this.neutral;

    if (neutral === undefined) return;
    if (this.store.state.selectedPaths.size > 1) return;

    const contents = this.clipboard.take();

    if (contents === null || contents.length === 0) return;

    const nodes = normalizeClipboardBlocks(contents);

    if (nodes === null || nodes.length === 0) return;

    const first = insertEventBlock(neutral.blocks, nodes[0], target.parentPath, target.bodyId, target.index);

    if (first === neutral.blocks) return;

    let blocks = first;

    for (let index = 1; index < nodes.length; index++) {
      blocks = insertEventBlock(blocks, nodes[index], target.parentPath, target.bodyId, target.index + index);
    }

    const next: INeutralEvent = { version: neutral.version, trigger: neutral.trigger, blocks };
    const nextRows = flattenEventTree(next.blocks);
    const insertedPaths: EventBlockPath[] = [];

    for (const node of nodes) {
      const row = nextRows.find((candidate): boolean => candidate.node === node);

      if (row !== undefined) insertedPaths.push(row.path);
    }

    this.remapFoldState(this.store.state.rows, nextRows);

    this.neutral = next;
    this.markDirty();
    this.publish({
      rows: nextRows,
      trigger: next.trigger,
      dirty: true,
      selectedPaths: new Set<EventBlockPath>(insertedPaths),
      selectionAnchor: insertedPaths[0] ?? null,
    });
    this.recordEdit(EventUndoType.Insert, neutral, next);
  }

  /**
   * 获取标签标题：已选中事件时为 `事件 {id}`，否则为面板显示名
   * @returns 标签标题
   */
  getTitle(): string {
    return this.currentEventId === undefined ? EVENT_PANEL_NAME : `事件 ${this.currentEventId}`;
  }

  /**
   * 返回构造期缓存的视图组件
   * @returns 面板根组件
   */
  render(): FC {
    return this.component;
  }

  /**
   * 切入本面板时刷新事件列表
   * @returns 刷新完成的 Promise
   */
  async onSwitchIn(): Promise<void> {
    await this.refreshEventList();
  }

  /**
   * 切走标签时的唯一自动保存点：只保存，不弹框、不改视图
   * @returns 保存完成的 Promise
   */
  async onSwitchOut(): Promise<void> {
    await this.save();
    await this.savePalettePreferences();
  }

  /**
   * 用户点标签上的关闭：干净时直接放行，脏时打开关闭三态弹窗并等待选择
   * @returns 保存并关闭 / 不保存关闭 / 取消关闭
   */
  async onRequestClose(): Promise<PanelCloseChoice> {
    if (!this.isDirty()) return PanelCloseChoice.Save;

    this.publish({ closeDialog: { open: true, saving: false } });

    return new Promise<PanelCloseChoice>((resolve): void => {
      this.closeDialogResolve = resolve;
    });
  }

  /**
   * 用户选择「不保存关闭」时由外壳投递：清掉弹窗并把基线抬到当前树，使后续兜底保存成为空操作
   */
  onDiscard(): void {
    this.closeDialogResolve = undefined;
    this.baseline = this.neutral;
    this.discardTextDraft();
    this.publish({ closeDialog: { open: false, saving: false }, dirty: false });
  }

  /**
   * 结算关闭三态：取消 / 不保存都立刻收回弹窗，保存分支先落盘，失败按取消处理并保留草稿
   * @param choice 用户的选择
   * @returns 结算完成的 Promise
   */
  async resolveClose(choice: PanelCloseChoice): Promise<void> {
    const resolve = this.closeDialogResolve;

    if (resolve === undefined) return;

    if (choice === PanelCloseChoice.Cancel || choice === PanelCloseChoice.Discard) {
      this.closeDialogResolve = undefined;

      if (choice === PanelCloseChoice.Discard) {
        this.baseline = this.neutral;
        this.discardTextDraft();
        this.publish({ closeDialog: { open: false, saving: false }, dirty: false });

        resolve(choice);

        return;
      }

      this.publish({ closeDialog: { open: false, saving: false } });
      resolve(choice);

      return;
    }

    this.publish({ closeDialog: { open: true, saving: true } });

    const saved = await this.save();

    this.closeDialogResolve = undefined;
    this.publish({ closeDialog: { open: false, saving: false } });
    resolve(saved ? PanelCloseChoice.Save : PanelCloseChoice.Cancel);
  }

  /**
   * 结算切换三态：保存分支先落盘，失败按取消处理，当前事件与草稿都留在原处
   * @param choice 用户的选择
   * @returns 结算完成的 Promise
   */
  async resolveSwitch(choice: PanelCloseChoice): Promise<void> {
    const resolve = this.switchDialogResolve;

    if (resolve === undefined) return;

    if (choice === PanelCloseChoice.Cancel || choice === PanelCloseChoice.Discard) {
      this.switchDialogResolve = undefined;

      if (choice === PanelCloseChoice.Discard) {
        this.baseline = this.neutral;
        this.discardTextDraft();
        this.publish({ switchDialog: { open: false, saving: false }, dirty: false });

        resolve(choice);

        return;
      }

      this.publish({ switchDialog: { open: false, saving: false } });
      resolve(choice);

      return;
    }

    this.publish({ switchDialog: { open: true, saving: true } });

    const saved = await this.save();

    this.switchDialogResolve = undefined;
    this.publish({ switchDialog: { open: false, saving: false } });
    resolve(saved ? PanelCloseChoice.Save : PanelCloseChoice.Cancel);
  }

  /**
   * 打开切换三态弹窗并等待用户选择
   * @returns 保存并切换 / 不保存切换 / 取消
   */
  private requestSwitchChoice(): Promise<PanelCloseChoice> {
    this.publish({ switchDialog: { open: true, saving: false } });

    return new Promise<PanelCloseChoice>((resolve): void => {
      this.switchDialogResolve = resolve;
    });
  }

  /**
   * 释放面板：结算未决的关闭 / 切换弹窗，避免等待方永远悬着
   * @returns 释放完成的 Promise
   */
  async dispose(): Promise<void> {
    await this.saveFoldState();
    await this.savePalettePreferences();

    const closeResolve = this.closeDialogResolve;
    const switchResolve = this.switchDialogResolve;

    this.closeDialogResolve = undefined;
    this.switchDialogResolve = undefined;
    this.publish({ closeDialog: { open: false, saving: false }, switchDialog: { open: false, saving: false } });

    if (closeResolve !== undefined) closeResolve(PanelCloseChoice.Cancel);
    if (switchResolve !== undefined) switchResolve(PanelCloseChoice.Cancel);
  }

  /**
   * 焦点进入本面板；事件状态不随焦点变化
   * @returns 空 Promise
   */
  async onFocus(): Promise<void> {}

  /**
   * 焦点离开本面板；事件状态不随焦点变化
   * @returns 空 Promise
   */
  async onBlur(): Promise<void> {}

  /**
   * 资源更新钩子；事件集不是路径资源，刷新由切入时的事件列表读取负责
   * @returns 空 Promise
   */
  async onUpdateResource(): Promise<void> {}

  /**
   * 撤销：按记录类型分派，跨事件时直接跳过，屏障不套用
   * @param context 撤销上下文
   * @returns 撤销完成的 Promise
   */
  async undo(context: IUndoContext<unknown>): Promise<void> {
    this.applyUndoContext(context, true);
  }

  /**
   * 重做：按记录类型分派，跨事件时直接跳过，屏障不套用
   * @param context 重做上下文
   * @returns 重做完成的 Promise
   */
  async redo(context: IUndoContext<unknown>): Promise<void> {
    this.applyUndoContext(context, false);
  }
}
