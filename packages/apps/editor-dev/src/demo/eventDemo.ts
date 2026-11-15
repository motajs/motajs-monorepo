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

// 开发宿主的事件编辑器演示：内存事件集、确定性演示转译器、演示领域块、能力包与菜单注册。
// 演示真实格式只是「中立事件的 JSON 文本」，仅供本地验证，不是任何产品格式；不写文件、不进产品路径。

/** 演示菜单项「打开事件编辑器（演示）」的稳定 id */
export const EVENT_DEMO_MENU_ID: string = 'event-demo-open';

/** 演示菜单项「打开事件编辑器（演示）」的显示文案 */
export const EVENT_DEMO_MENU_TITLE: string = '打开事件编辑器（演示）';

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
 * 造演示作者事件 `custom-1`：条件块 + then body 里的演示开关块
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
    ],
  };
}

/**
 * 造演示内部事件 `@internal/demo`：供后续锁定 / 只读验收使用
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
 * 造演示事件集的初始记录：真实格式是中立事件的 JSON 文本
 * @returns 两条演示事件记录
 */
function createDemoRecords(): readonly IEventSetRecord[] {
  return [
    { id: 'custom-1', trigger: 'on-enter', data: JSON.stringify(createDemoAuthorEvent(), null, 2) },
    { id: '@internal/demo', trigger: 'on-start', data: JSON.stringify(createDemoInternalEvent(), null, 2) },
  ];
}

/**
 * 造演示领域块：一个带布尔参数的开关块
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
  ];
}

/**
 * 造确定性的演示转译器：真实格式只是中立事件的 JSON 文本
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
 * 组装演示的事件编辑能力包：注册表、事件集端口、转译器与演示触发器清单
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
  };
}

/**
 * 注册「打开事件编辑器（演示）」菜单，并把装配好的能力包交还给组合根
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

      void core.shellSystem.openPanelInTab(tabId, EVENT_PANEL_TYPE_ID, { target: { eventId: 'custom-1' } });
    },
  });

  return capabilities;
}
