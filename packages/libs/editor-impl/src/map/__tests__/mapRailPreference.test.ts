import { EditorCore, IEditorPanel, IEditorPanelFactoryParam } from '@motajs/editor-core';
import { describe, expect, it, vi } from 'vitest';
import {
  createMapPanelType,
  IMapEditorCapabilities,
  IMapPanelViewState,
  IMapSummary,
  MAP_LAYOUT_PREFS_PATH,
  MAP_PANEL_TYPE_ID,
  MAP_RAIL_WIDTH_DEFAULT,
  MAP_RAIL_WIDTH_MAX,
  MAP_RAIL_WIDTH_MIN,
  MapPanel,
  MapRailPage,
  normalizeRailPreferences,
  parseRailPage,
  serializeRailPreferences,
  toRailPageText,
} from '..';
import { ITableSchemaNode } from '../../shared/schemaForm/types';
import { createMapDocument, createMapHarness, FakeFileSystem } from './fixtures';

// 左侧栏偏好测试：纯函数归一化 / 白名单序列化，以及面板读取、预览、写回与页面不可用回退。
// 读写失败一律静默，偏好动作不占用地图保存域；写盘只断言「写了一次」，不断言立刻落盘（04.3 写缓冲）。

/** 供属性能力可用用例注入的最小 schema */
const PROPERTY_SCHEMA: ITableSchemaNode = {
  type: 'object',
  properties: { name: { type: 'string' } },
};

interface IHarness {
  /** 已初始化的编辑器核心 */
  readonly system: EditorCore;
  /** 被捕获的地图面板实例 */
  readonly panel: MapPanel;
  /** 注入的内存文件系统 */
  readonly fs: FakeFileSystem;
}

/**
 * 造一份默认可用、可按用例覆盖个别回调的地图能力
 * @param overrides 要覆盖的能力实现
 * @returns 地图能力注入面
 */
function createCapabilities(overrides: Partial<IMapEditorCapabilities> = {}): IMapEditorCapabilities {
  return {
    listMaps: async (): Promise<readonly IMapSummary[]> => [{ id: 'm1', name: '地图一' }],
    openMap: async (mapId: string): Promise<ReturnType<typeof createMapDocument>> =>
      createMapDocument({ id: mapId, name: mapId }),
    saveMapData: async (): Promise<void> => {},
    propertiesSchema: PROPERTY_SCHEMA,
    readProperties: async (): Promise<Record<string, unknown>> => ({}),
    ...overrides,
  };
}

/**
 * 在已初始化的核心上注册带实例捕获的地图面板类型，并打开一个空白标签承载它
 * @param system 已初始化的编辑器核心
 * @param capabilities 地图能力注入面
 * @returns 创建出的地图面板实例
 */
async function mountPanel(system: EditorCore, capabilities: IMapEditorCapabilities): Promise<MapPanel> {
  const panels: MapPanel[] = [];
  const type = createMapPanelType(capabilities);

  system.shellSystem.registerPanelType({
    id: type.id,
    name: type.name,
    icon: type.icon,
    create: (param: IEditorPanelFactoryParam): IEditorPanel => {
      const panel = type.create(param);

      if (panel instanceof MapPanel) panels.push(panel);
      return panel;
    },
  });

  const tabId = system.shellSystem.listTabs()[0].id;

  await system.shellSystem.openPanelInTab(tabId, MAP_PANEL_TYPE_ID);

  return panels[0];
}

/**
 * 装配文件系统与核心，注册并打开地图面板
 * @param fs 内存文件系统替身
 * @param capabilities 地图能力注入面
 * @returns 核心、面板与文件系统
 */
async function openPanel(fs: FakeFileSystem, capabilities: IMapEditorCapabilities): Promise<IHarness> {
  const system = await createMapHarness(fs);
  const panel = await mountPanel(system, capabilities);

  return { system, panel, fs };
}

/**
 * 读取面板发布的视图状态
 * @param panel 地图面板实例
 * @returns 当前视图状态
 */
function viewState(panel: MapPanel): IMapPanelViewState {
  return panel['store'].state;
}

describe('左侧栏偏好纯函数', () => {
  // 任意非对象输入都回退默认，且不抛错
  it('非对象输入一律回退默认值', () => {
    for (const raw of [undefined, null, 'text', 42, [], true]) {
      expect(normalizeRailPreferences(raw)).toEqual({
        width: MAP_RAIL_WIDTH_DEFAULT,
        page: MapRailPage.Properties,
        collapsed: false,
      });
    }
  });

  // 宽度越界夹取、非有限数与字符串回退默认
  it('宽度越界夹取、非数回退默认', () => {
    expect(normalizeRailPreferences({ railWidth: 999 }).width).toBe(MAP_RAIL_WIDTH_MAX);
    expect(normalizeRailPreferences({ railWidth: 1 }).width).toBe(MAP_RAIL_WIDTH_MIN);
    expect(normalizeRailPreferences({ railWidth: undefined }).width).toBe(MAP_RAIL_WIDTH_DEFAULT);
    expect(normalizeRailPreferences({ railWidth: '400' }).width).toBe(MAP_RAIL_WIDTH_DEFAULT);
    expect(normalizeRailPreferences({ railWidth: Number.POSITIVE_INFINITY }).width).toBe(MAP_RAIL_WIDTH_DEFAULT);
    expect(normalizeRailPreferences({ railWidth: Number.NaN }).width).toBe(MAP_RAIL_WIDTH_DEFAULT);
  });

  // 页面只认本阶段三个字符串，数字与未知字符串回退属性页
  it('非法页面值回退属性页', () => {
    expect(normalizeRailPreferences({ railPage: 'layers' }).page).toBe(MapRailPage.Layers);
    expect(normalizeRailPreferences({ railPage: 'maps' }).page).toBe(MapRailPage.Maps);
    expect(normalizeRailPreferences({ railPage: 7 }).page).toBe(MapRailPage.Properties);
    expect(normalizeRailPreferences({ railPage: 'bogus' }).page).toBe(MapRailPage.Properties);
  });

  // 折叠字段只接受真正的布尔值
  it('折叠字段非布尔一律回退展开', () => {
    expect(normalizeRailPreferences({ railCollapsed: true }).collapsed).toBe(true);
    expect(normalizeRailPreferences({ railCollapsed: false }).collapsed).toBe(false);
    expect(normalizeRailPreferences({ railCollapsed: 'true' }).collapsed).toBe(false);
  });

  // 只读三个白名单键，原型污染键不参与归一化
  it('只读白名单键，忽略原型污染键', () => {
    const raw: unknown = JSON.parse('{"__proto__":{"railWidth":999},"railWidth":400,"railPage":"maps"}');
    const preferences = normalizeRailPreferences(raw);

    expect(preferences.width).toBe(400);
    expect(preferences.page).toBe(MapRailPage.Maps);
  });

  // 序列化只写三个白名单键，且对象没有原型
  it('序列化只写三个白名单键且不带原型', () => {
    const result = serializeRailPreferences({ width: 400, page: MapRailPage.Layers, collapsed: true });

    expect(Object.getPrototypeOf(result)).toBeNull();
    expect(Object.keys(result).sort()).toEqual(['railCollapsed', 'railPage', 'railWidth']);
    expect(result['railWidth']).toBe(400);
    expect(result['railPage']).toBe('layers');
    expect(result['railCollapsed']).toBe(true);
  });

  // 页面枚举与文件字符串双向映射，未知值返回 undefined
  it('页面枚举与文件字符串双向映射', () => {
    expect(toRailPageText(MapRailPage.Properties)).toBe('properties');
    expect(toRailPageText(MapRailPage.Maps)).toBe('maps');
    expect(toRailPageText(MapRailPage.Layers)).toBe('layers');
    expect(parseRailPage('properties')).toBe(MapRailPage.Properties);
    expect(parseRailPage('maps')).toBe(MapRailPage.Maps);
    expect(parseRailPage('layers')).toBe(MapRailPage.Layers);
    expect(parseRailPage('unknown')).toBeUndefined();
    expect(parseRailPage(1)).toBeUndefined();
  });
});

describe('地图面板左侧栏偏好', () => {
  // 文件里的三项在 initialize 后回填到视图状态
  it('读取合法偏好并发布到视图状态', async () => {
    const fs = new FakeFileSystem();

    fs.seed(MAP_LAYOUT_PREFS_PATH, '{"railWidth":400,"railPage":"layers","railCollapsed":true}');

    const { panel } = await openPanel(fs, createCapabilities());
    const view = viewState(panel);

    expect(view.railWidth).toBe(400);
    expect(view.railPage).toBe(MapRailPage.Layers);
    expect(view.railCollapsed).toBe(true);
  });

  // 文件不存在时用默认值，且 initialize 不抛错
  it('没有偏好文件时回退默认值', async () => {
    const { panel } = await openPanel(new FakeFileSystem(), createCapabilities());
    const view = viewState(panel);

    expect(view.railWidth).toBe(MAP_RAIL_WIDTH_DEFAULT);
    expect(view.railPage).toBe(MapRailPage.Properties);
    expect(view.railCollapsed).toBe(false);
  });

  // 预览只改视图与内存；显式保存才写一次；NaN 保持原值
  it('拖动预览不写盘，显式保存才写一次', async () => {
    const fs = new FakeFileSystem();

    fs.seed(MAP_LAYOUT_PREFS_PATH, '{"railWidth":400,"railPage":"maps","railCollapsed":false}');

    const harness = await openPanel(fs, createCapabilities());
    const writeContent = vi.spyOn(harness.system.resourceSystem, 'writeContent');
    const createResource = vi.spyOn(harness.system.resourceSystem, 'createResource');

    harness.panel.setRailWidth(500);

    expect(viewState(harness.panel).railWidth).toBe(MAP_RAIL_WIDTH_MAX);
    expect(writeContent).not.toHaveBeenCalled();
    expect(createResource).not.toHaveBeenCalled();

    await harness.panel.saveRailPreferences();

    expect(writeContent).toHaveBeenCalledTimes(1);

    harness.panel.setRailWidth(Number.NaN);

    expect(viewState(harness.panel).railWidth).toBe(MAP_RAIL_WIDTH_MAX);

    harness.panel.setRailPage(MapRailPage.Layers);

    expect(viewState(harness.panel).railPage).toBe(MapRailPage.Layers);
  });

  // 折叠态切页即展开，并写回一次
  it('折叠态切页即展开并写回一次', async () => {
    const fs = new FakeFileSystem();

    fs.seed(MAP_LAYOUT_PREFS_PATH, '{"railWidth":400,"railPage":"maps","railCollapsed":true}');

    const harness = await openPanel(fs, createCapabilities());
    const saveSpy = vi.spyOn(harness.panel, 'saveRailPreferences');

    expect(viewState(harness.panel).railCollapsed).toBe(true);

    harness.panel.setRailPage(MapRailPage.Layers);

    expect(viewState(harness.panel).railPage).toBe(MapRailPage.Layers);
    expect(viewState(harness.panel).railCollapsed).toBe(false);
    expect(saveSpy).toHaveBeenCalledTimes(1);

    await saveSpy.mock.results[0].value;
  });

  // 折叠 / 展开各写一次
  it('折叠切换各写回一次', async () => {
    const fs = new FakeFileSystem();

    fs.seed(MAP_LAYOUT_PREFS_PATH, '{"railWidth":320,"railPage":"properties","railCollapsed":false}');

    const harness = await openPanel(fs, createCapabilities());
    const writeContent = vi.spyOn(harness.system.resourceSystem, 'writeContent');
    const saveSpy = vi.spyOn(harness.panel, 'saveRailPreferences');

    harness.panel.setRailCollapsed(true);
    harness.panel.setRailCollapsed(false);

    expect(viewState(harness.panel).railCollapsed).toBe(false);
    expect(saveSpy).toHaveBeenCalledTimes(2);

    await Promise.all(saveSpy.mock.results.map((result) => result.value));

    expect(writeContent).toHaveBeenCalledTimes(2);
  });
});
