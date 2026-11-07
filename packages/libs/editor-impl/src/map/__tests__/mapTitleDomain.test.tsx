import { cleanup, configure } from '@testing-library/react';
import { EditorCore, IEditorPanel, IEditorPanelFactoryParam } from '@motajs/editor-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMapPanelType, MAP_PANEL_TYPE_ID, MapPanel } from '..';
import { MAP_TITLE_FIELD_PATH } from '../model/titleField';
import { IMapDataSection, IMapDocument, IMapEditorCapabilities, IMapPanelViewState, IMapSummary } from '../types';
import { createMapDocument, createMapHarness, FakeFileSystem } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 标题域测试：列表改名真的调用只改 title 的宿主能力、失败回滚；属性页第一行是 title，
// 改它登记撤销、置脏、保存时随数据域写回文件；非 title 路径仍走属性表。

interface IHarness {
  /** 已初始化的编辑器核心 */
  readonly system: EditorCore;
  /** 被捕获的地图面板实例 */
  readonly panel: MapPanel;
}

/** 默认的一张地图清单 */
const DEFAULT_SUMMARIES: readonly IMapSummary[] = [{ id: 'm1', title: '地图一' }];

/** 宿主属性 schema：一个数字字段，用来确认标题行之外的普通字段仍走属性表 */
const PROPERTY_SCHEMA = { type: 'object', properties: { initialGold: { type: 'number' } } };

/**
 * 造一张标题固定的地图文档
 * @param mapId 地图标识
 * @returns 中立文档
 */
function createDocument(mapId: string): IMapDocument {
  return createMapDocument({ id: mapId, title: '地图一' });
}

/**
 * 造一份默认可用、可按用例覆盖个别回调的地图能力
 * @param overrides 覆盖能力实现
 * @returns 地图能力注入面
 */
function createCapabilities(overrides: Partial<IMapEditorCapabilities> = {}): IMapEditorCapabilities {
  return {
    listMaps: async () => ({ summaries: DEFAULT_SUMMARIES, missingIds: [] }),
    openMap: async (mapId: string): Promise<IMapDocument> => createDocument(mapId),
    saveMapData: async (): Promise<void> => {},
    ...overrides,
  };
}

/**
 * 装配核心、注册带实例捕获的地图面板类型，打开首张地图并读一次清单
 * @param capabilities 地图能力注入面
 * @returns 核心与面板实例
 */
async function openMapPanel(capabilities: IMapEditorCapabilities): Promise<IHarness> {
  const system = await createMapHarness(new FakeFileSystem());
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

  await system.shellSystem.openPanelInTab(tabId, MAP_PANEL_TYPE_ID, { target: { mapId: 'm1' } });

  const panel = panels[0];

  await panel.loadSummaries();

  return { system, panel };
}

/**
 * 读取面板发布出去的视图状态
 * @param panel 地图面板实例
 * @returns 当前视图状态
 */
function viewState(panel: MapPanel): IMapPanelViewState {
  return panel['store'].state;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('标题域：列表改名写地图文件', () => {
  // 改名调用只改 title 的宿主能力，同时更新清单、文档标题与基线，不置脏
  it('列表改名调用 saveMapTitle 并同步清单与文档标题', async () => {
    const saveMapTitle = vi.fn(async (): Promise<void> => {});
    const { panel } = await openMapPanel(createCapabilities({ saveMapTitle }));

    expect(panel.renameMap('m1', '新标题')).toBeNull();

    await vi.waitFor(() => expect(saveMapTitle).toHaveBeenCalledWith('m1', '新标题'));

    expect(viewState(panel).summaries[0].title).toBe('新标题');
    expect(viewState(panel).document?.title).toBe('新标题');
    expect(panel.isDirty()).toBe(false);
  });

  // 落盘失败：清单与文档标题都回到旧值，错误显示在提示行
  it('落盘失败时回滚清单与文档标题并报错', async () => {
    const saveMapTitle = vi.fn(async (): Promise<void> => {
      throw new Error('磁盘只读');
    });
    const { panel } = await openMapPanel(createCapabilities({ saveMapTitle }));

    expect(panel.renameMap('m1', '新标题')).toBeNull();

    await vi.waitFor(() => expect(viewState(panel).error).toContain('磁盘只读'));

    expect(viewState(panel).summaries[0].title).toBe('地图一');
    expect(viewState(panel).document?.title).toBe('地图一');
    expect(panel.isDirty()).toBe(false);
  });

  // 空值与重名校验仍在写盘之前
  it('空值与重名在写盘前被拒绝', async () => {
    const saveMapTitle = vi.fn(async (): Promise<void> => {});
    const second: IMapSummary = { id: 'm2', title: '地图二' };
    const { panel } = await openMapPanel(
      createCapabilities({
        listMaps: async () => ({ summaries: [DEFAULT_SUMMARIES[0], second], missingIds: [] }),
        saveMapTitle,
      }),
    );

    expect(panel.renameMap('m1', '   ')).toBe('请输入地图名称。');
    expect(panel.renameMap('m1', '地图二')).toBe('名称已存在。');
    expect(panel.renameMap('missing', '任意')).toBe('地图不存在。');
    expect(saveMapTitle).not.toHaveBeenCalled();
  });
});

describe('标题域：属性页 title 行', () => {
  // 标题行固定在第一位，值取当前文档标题；普通字段排在后面
  it('属性页第一行是 title，普通字段排在后面', async () => {
    const { panel } = await openMapPanel(
      createCapabilities({
        propertiesSchema: PROPERTY_SCHEMA,
        readProperties: async (): Promise<Record<string, unknown>> => ({ initialGold: 5 }),
      }),
    );

    await panel.loadProperties();

    const rows = viewState(panel).propertyRows;

    expect(rows[0].key).toBe("['title']");
    expect(rows[0].value).toBe('地图一');
    expect(rows[1].key).toBe("['initialGold']");
  });

  // 改标题：文档与清单标题同步、置脏、登记一条属性撤销；撤销 / 重做在旧值与新值之间切换
  it('改标题登记撤销、置脏且可撤销重做', async () => {
    const { system, panel } = await openMapPanel(
      createCapabilities({
        propertiesSchema: PROPERTY_SCHEMA,
        readProperties: async (): Promise<Record<string, unknown>> => ({ initialGold: 5 }),
      }),
    );

    await panel.loadProperties();

    const addUndo = vi.spyOn(system.undoSystem, 'addUndoContext');

    panel.commitProperty(MAP_TITLE_FIELD_PATH, '新标题');

    expect(viewState(panel).document?.title).toBe('新标题');
    expect(viewState(panel).summaries[0].title).toBe('新标题');
    expect(viewState(panel).propertyRows[0].value).toBe('新标题');
    expect(panel.isDirty()).toBe(true);
    expect(addUndo).toHaveBeenCalledTimes(1);

    await system.undoSystem.undo();

    expect(viewState(panel).document?.title).toBe('地图一');
    expect(viewState(panel).summaries[0].title).toBe('地图一');
    expect(viewState(panel).propertyRows[0].value).toBe('地图一');
    expect(panel.isDirty()).toBe(false);

    await system.undoSystem.redo();

    expect(viewState(panel).document?.title).toBe('新标题');
    expect(panel.isDirty()).toBe(true);
  });

  // 保存：标题随数据域交给宿主，落盘后不再脏
  it('保存把 title 放进数据域交给宿主', async () => {
    const saveMapData = vi.fn(async (_data: IMapDataSection): Promise<void> => {});
    const { panel } = await openMapPanel(
      createCapabilities({
        propertiesSchema: PROPERTY_SCHEMA,
        readProperties: async (): Promise<Record<string, unknown>> => ({ initialGold: 5 }),
        saveMapData,
      }),
    );

    await panel.loadProperties();
    panel.commitProperty(MAP_TITLE_FIELD_PATH, '新标题');

    expect(await panel.save()).toBe(true);
    expect(saveMapData).toHaveBeenCalledTimes(1);
    expect(saveMapData.mock.calls[0][0]).toMatchObject({ id: 'm1', title: '新标题' });
    expect(panel.isDirty()).toBe(false);
  });

  // 非 title 路径仍写属性表，不动文档标题
  it('非 title 路径仍改属性表', async () => {
    const { panel } = await openMapPanel(
      createCapabilities({
        propertiesSchema: PROPERTY_SCHEMA,
        readProperties: async (): Promise<Record<string, unknown>> => ({ initialGold: 5 }),
      }),
    );

    await panel.loadProperties();
    panel.commitProperty(['initialGold'], 9);

    expect(viewState(panel).propertyRows.find((row) => row.key === "['initialGold']")?.value).toBe(9);
    expect(viewState(panel).document?.title).toBe('地图一');
  });
});
