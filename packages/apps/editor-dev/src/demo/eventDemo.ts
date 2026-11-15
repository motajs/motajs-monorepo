import { EditorCore } from '@motajs/editor-core';
import {
  BlockParamKind,
  EVENT_NEUTRAL_VERSION,
  EVENT_PANEL_TYPE_ID,
  EventSlotKind,
  IBlockRegistry,
  IEventBlockSchema,
  IEventEditorCapabilities,
  IEventSetPort,
  IEventSetRecord,
  IEventTranslateResult,
  IEventTranslator,
  INeutralEvent,
} from '@motajs/editor-impl/event';
import { IAssetPickerOpener, ICopyCapability, IPointSelectOpener } from '@motajs/editor-impl/react';

// 开发宿主的事件编辑器演示：仅用于本地人工验收，**demo only**——演示真实格式只是「中立事件的 JSON 文本」，
// 不是新的引擎契约，也不代表任何产品格式；不写文件、不进产品路径。

/** 演示菜单项「打开事件编辑器（演示）」的稳定 id */
export const EVENT_DEMO_MENU_ID: string = 'event-demo-open';

/** 演示菜单项「打开事件编辑器（演示）」的显示文案 */
export const EVENT_DEMO_MENU_TITLE: string = '打开事件编辑器（演示）';

/** 演示菜单项「打开内部事件（演示）」的稳定 id */
export const EVENT_DEMO_INTERNAL_MENU_ID: string = 'event-demo-open-internal';

/** 演示菜单项「打开内部事件（演示）」的显示文案 */
export const EVENT_DEMO_INTERNAL_MENU_TITLE: string = '打开内部事件（演示）';

/** 演示作者事件 id：含条件 / 循环 / 返回值 / 文本 / 注释 */
export const EVENT_DEMO_AUTHOR_ID: string = 'custom-1';

/** 演示参数事件 id：含演示开关与坐标 / 素材参数 */
export const EVENT_DEMO_PARAM_ID: string = 'custom-2';

/** 演示内部事件 id：正文可编辑、触发器只读、删除禁用 */
export const EVENT_DEMO_INTERNAL_ID: string = '@internal/demo-map';

/** 演示可插入候选作者事件 id */
export const EVENT_DEMO_CANDIDATE_ID: string = 'custom-3';

/**
 * 判断一个未知值是否具备中立事件的三个必备字段
 * @param value 待判断的值
 * @returns 形状足够构成演示中立事件时为 true
 */
function isNeutralEvent(value: unknown): value is INeutralEvent {
  if (typeof value !== 'object' || value === null) return false;

  return 'version' in value && 'trigger' in value && 'blocks' in value;
}

/**
 * 造演示作者事件 `custom-1`：条件（含演示开关）+ 循环 + 返回值 + 文本 + 注释
 * @returns 演示作者事件的中立结构
 */
function createDemoAuthorEvent(): INeutralEvent {
  return {
    version: EVENT_NEUTRAL_VERSION,
    trigger: 'on-enter',
    blocks: [
      {
        type: 'control.if',
        params: {},
        bodies: {
          then: [{ type: 'demo.toggle', params: { enabled: false }, bodies: {}, values: {} }],
          else: [],
        },
        values: { condition: { kind: EventSlotKind.Code, code: 'true' } },
      },
      {
        type: 'control.loop',
        params: {},
        bodies: {
          body: [{ type: 'data.text', params: { text: '循环体' }, bodies: {}, values: {} }],
        },
        values: { condition: { kind: EventSlotKind.Code, code: 'i < 3' } },
      },
      {
        type: 'control.return',
        params: {},
        bodies: {},
        values: { value: { kind: EventSlotKind.Code, code: '42' } },
      },
      { type: 'data.text', params: { text: '你好' }, bodies: {}, values: {} },
      { type: 'comment.note', params: { text: '演示注释' }, bodies: {}, values: {} },
    ],
  };
}

/**
 * 造演示参数事件 `custom-2`：演示开关 + 移动（坐标 + 数字）+ 播放素材（素材）
 * @returns 演示参数事件的中立结构
 */
function createDemoParamEvent(): INeutralEvent {
  return {
    version: EVENT_NEUTRAL_VERSION,
    trigger: 'on-start',
    blocks: [
      { type: 'demo.toggle', params: { enabled: true }, bodies: {}, values: {} },
      { type: 'demo.moveTo', params: { target: { x: 3, y: 4 }, speed: 2 }, bodies: {}, values: {} },
      { type: 'demo.playAsset', params: { asset: 'bgm-1' }, bodies: {}, values: {} },
    ],
  };
}

/**
 * 造演示内部事件 `@internal/demo-map`：供锁定 / 只读验收使用，正文仍可编辑
 * @returns 演示内部事件的中立结构
 */
function createDemoInternalEvent(): INeutralEvent {
  return {
    version: EVENT_NEUTRAL_VERSION,
    trigger: 'on-start',
    blocks: [{ type: 'data.text', params: { text: '内部演示事件' }, bodies: {}, values: {} }],
  };
}

/**
 * 造演示候选作者事件 `custom-3`：用于「插入外部事件」的可选目标
 * @returns 演示候选事件的中立结构
 */
function createDemoCandidateEvent(): INeutralEvent {
  return {
    version: EVENT_NEUTRAL_VERSION,
    trigger: 'on-enter',
    blocks: [{ type: 'data.text', params: { text: '候选事件' }, bodies: {}, values: {} }],
  };
}

/**
 * 造演示事件集的初始记录：真实格式是中立事件的 JSON 文本
 * @returns 四条演示事件记录
 */
function createDemoRecords(): readonly IEventSetRecord[] {
  return [
    { id: EVENT_DEMO_AUTHOR_ID, trigger: 'on-enter', data: JSON.stringify(createDemoAuthorEvent(), null, 2) },
    { id: EVENT_DEMO_PARAM_ID, trigger: 'on-start', data: JSON.stringify(createDemoParamEvent(), null, 2) },
    { id: EVENT_DEMO_INTERNAL_ID, trigger: 'on-start', data: JSON.stringify(createDemoInternalEvent(), null, 2) },
    { id: EVENT_DEMO_CANDIDATE_ID, trigger: 'on-enter', data: JSON.stringify(createDemoCandidateEvent(), null, 2) },
  ];
}

/**
 * 造演示领域块：布尔开关、坐标 + 数字移动、素材播放
 * @returns 演示 pack 的积木清单
 */
export function createDemoBlocks(): readonly IEventBlockSchema[] {
  return [
    {
      type: 'demo.toggle',
      label: '演示开关',
      category: '演示',
      params: [{ id: 'enabled', kind: BlockParamKind.Bool, label: '启用', defaultValue: false }],
    },
    {
      type: 'demo.moveTo',
      label: '演示移动',
      category: '演示',
      params: [
        { id: 'target', kind: BlockParamKind.Point, label: '目标' },
        { id: 'speed', kind: BlockParamKind.Number, label: '速度', defaultValue: 1 },
      ],
    },
    {
      type: 'demo.playAsset',
      label: '演示播放素材',
      category: '演示',
      params: [{ id: 'asset', kind: BlockParamKind.Asset, label: '素材', defaultValue: '' }],
    },
  ];
}

/**
 * 造确定性的演示转译器：真实格式只是中立事件的 JSON 文本（demo only，不是新引擎契约）
 * @returns 可直接注入事件面板的双向转译器
 */
export function createDemoTranslator(): IEventTranslator {
  return {
    toNeutral(record: IEventSetRecord): IEventTranslateResult<INeutralEvent> {
      const data = record.data;

      if (typeof data !== 'string') {
        return {
          ok: false,
          diagnostics: [{ code: 'DEMO_DATA_NOT_TEXT', message: '演示事件的 data 必须是 JSON 文本' }],
          value: undefined,
        };
      }

      let parsed: unknown;

      try {
        parsed = JSON.parse(data);
      } catch {
        return {
          ok: false,
          diagnostics: [{ code: 'DEMO_PARSE_FAILED', message: '演示事件的 data 不是合法 JSON' }],
          value: undefined,
        };
      }

      if (!isNeutralEvent(parsed)) {
        return {
          ok: false,
          diagnostics: [{ code: 'DEMO_SHAPE_INVALID', message: '演示事件的 data 缺少中立事件字段' }],
          value: undefined,
        };
      }

      return { ok: true, diagnostics: [], value: parsed };
    },
    toReal(neutral: INeutralEvent): IEventTranslateResult<unknown> {
      return { ok: true, diagnostics: [], value: JSON.stringify(neutral, null, 2) };
    },
  };
}

/**
 * 造一个内存演示事件集端口：list / read / write / create / remove 全部在内存里完成
 * @returns 可直接注入事件面板的端口；每次调用得到互不共享的独立事件集
 */
export function createDemoEventPort(): IEventSetPort {
  const records: Map<string, IEventSetRecord> = new Map();

  for (const record of createDemoRecords()) records.set(record.id, record);

  return {
    list(): Promise<readonly IEventSetRecord[]> {
      return Promise.resolve([...records.values()]);
    },
    read(id: string): Promise<IEventSetRecord | null> {
      return Promise.resolve(records.get(id) ?? null);
    },
    write(record: IEventSetRecord): Promise<void> {
      records.set(record.id, record);
      return Promise.resolve();
    },
    create(record: IEventSetRecord): Promise<void> {
      records.set(record.id, record);
      return Promise.resolve();
    },
    remove(id: string): Promise<void> {
      records.delete(id);
      return Promise.resolve();
    },
  };
}

/**
 * 造演示复制能力：`navigator.clipboard` 只允许出现在 editor-dev，不进 editor-impl
 * @returns 基于浏览器剪贴板的复制能力
 */
function createDemoCopyCapability(): ICopyCapability {
  return {
    copyText(text: string): Promise<void> {
      return navigator.clipboard.writeText(text);
    },
  };
}

/**
 * 造演示选点能力：没有真实选点弹窗，按初始坐标原样返回，缺省取原点
 * @returns 最简选点实现
 */
function createDemoPointSelectOpener(): IPointSelectOpener {
  return {
    open(request): Promise<{ x: number; y: number }> {
      return Promise.resolve({ x: request.x ?? 0, y: request.y ?? 0 });
    },
  };
}

/**
 * 造演示素材选择能力：没有真实素材库，返回已选素材或一个固定占位素材
 * @returns 最简素材选择实现
 */
function createDemoAssetPickerOpener(): IAssetPickerOpener {
  return {
    open(request): Promise<{ ids: readonly string[] }> {
      if (request.multiple === true) return Promise.resolve({ ids: ['bgm-1', 'bgm-2'] });

      return Promise.resolve({ ids: [request.selectedIds?.[0] ?? 'bgm-1'] });
    },
  };
}

/**
 * 组装演示的事件编辑能力包：注册表、事件集端口、转译器、演示触发器清单与三项注入能力
 * @param registry 已注册内置包与演示包的积木注册表
 * @param port 演示内存事件集端口
 * @returns 可交给 createEventPanelType 的能力包
 */
export function createEventDemoCapabilities(registry: IBlockRegistry, port: IEventSetPort): IEventEditorCapabilities {
  return {
    registry,
    eventSet: port,
    translator: createDemoTranslator(),
    triggers: [
      { id: 'on-enter', label: '进入地图' },
      { id: 'on-start', label: '游戏开始' },
    ],
    copy: createDemoCopyCapability(),
    pointSelect: createDemoPointSelectOpener(),
    assetPicker: createDemoAssetPickerOpener(),
  };
}

/**
 * 注册两个演示菜单（作者事件 / 内部事件），并把装配好的能力包交还给组合根
 * @param core 开发宿主的编辑器核心
 * @param registry 已注册内置包与演示包的积木注册表
 * @param port 演示内存事件集端口
 * @returns 供组合根注册事件面板类型的能力包
 */
export function registerEventDemo(
  core: EditorCore,
  registry: IBlockRegistry,
  port: IEventSetPort,
): IEventEditorCapabilities {
  const capabilities = createEventDemoCapabilities(registry, port);

  core.shellSystem.registerMenuItem({
    id: EVENT_DEMO_MENU_ID,
    title: EVENT_DEMO_MENU_TITLE,
    onClick: (): void => {
      const tabId = core.shellSystem.openBlankTab();

      void core.shellSystem.openPanelInTab(tabId, EVENT_PANEL_TYPE_ID, { target: { eventId: EVENT_DEMO_AUTHOR_ID } });
    },
  });

  core.shellSystem.registerMenuItem({
    id: EVENT_DEMO_INTERNAL_MENU_ID,
    title: EVENT_DEMO_INTERNAL_MENU_TITLE,
    onClick: (): void => {
      const tabId = core.shellSystem.openBlankTab();

      void core.shellSystem.openPanelInTab(tabId, EVENT_PANEL_TYPE_ID, { target: { eventId: EVENT_DEMO_INTERNAL_ID } });
    },
  });

  return capabilities;
}
