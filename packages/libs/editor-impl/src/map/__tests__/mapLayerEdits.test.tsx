import { cleanup, configure } from '@testing-library/react';
import { EditorCore, IEditorPanel, IEditorPanelFactoryParam } from '@motajs/editor-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMapPanelType, MAP_PANEL_TYPE_ID, MapPanel } from '..';
import { IMapDocument, IMapEditorCapabilities, IMapPanelViewState, IMapSummary } from '../types';
import { createMapDocument, createMapHarness, FakeFileSystem } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 面板侧图层结构编辑测试：增 / 删 / 改名 / 排序都必须是文档内编辑、各登记一条可逆记录、不调宿主保存。
// 每个用例经真实 EditorCore 装配，撤销栈与资源层都与生产路径一致。

interface IHarness {
  /** 已初始化的编辑器核心 */
  readonly system: EditorCore;
  /** 被捕获的地图面板实例 */
  readonly panel: MapPanel;
}

/**
 * 造一张所有格子都为 0 的地图，便于断言图层结构而不受格子内容干扰
 * @param mapId 地图标识
 * @returns 空格子的中立文档
 */
function createEmptyDocument(mapId: string): IMapDocument {
  const base = createMapDocument({ id: mapId, name: mapId });
  const layers = base.layers.map((layer) => ({
    ...layer,
    cells: layer.cells.map((row) => row.map(() => 0)),
  }));

  return { ...base, layers };
}

/**
 * 造一份默认可用、可按用例覆盖个别回调的地图能力
 * @param overrides 覆盖能力实现
 * @returns 地图能力注入面
 */
function createCapabilities(overrides: Partial<IMapEditorCapabilities> = {}): IMapEditorCapabilities {
  const summaries: readonly IMapSummary[] = [
    { id: 'm1', name: '地图一' },
    { id: 'm2', name: '地图二' },
  ];

  return {
    listMaps: async (): Promise<readonly IMapSummary[]> => summaries,
    openMap: async (mapId: string): Promise<IMapDocument> => createEmptyDocument(mapId),
    saveMapData: async (): Promise<void> => {},
    ...overrides,
  };
}

/**
 * 装配核心、注册带实例捕获的地图面板类型，并按打开参数打开首张地图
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

  return { system, panel: panels[0] };
}

/**
 * 读取面板发布出去的视图状态；测试借此观察面板内部状态，不改任何私有字段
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

describe('图层排序', () => {
  // 移动后顺序与 zIndex 一起变，当前层不变，未保存出现；撤销 / 重做各恢复一侧
  it('移动图层后顺序与 zIndex 改变，撤销与重做可往返', async () => {
    const { system, panel } = await openMapPanel(createCapabilities());

    panel.moveLayer('layer-upper', 0);

    const moved = viewState(panel).document!;

    expect(moved.layers.map((layer) => layer.id)).toEqual(['layer-upper', 'layer-base']);
    expect(moved.layers.map((layer) => layer.zIndex)).toEqual([0, 10]);
    expect(viewState(panel).currentLayerId).toBe('layer-base');
    expect(viewState(panel).unsaved).toBe(true);

    expect(await system.undoSystem.undo()).toBe(true);

    const restored = viewState(panel).document!;

    expect(restored.layers.map((layer) => layer.id)).toEqual(['layer-base', 'layer-upper']);
    expect(restored.layers.map((layer) => layer.zIndex)).toEqual([0, 10]);
    expect(viewState(panel).unsaved).toBe(false);

    expect(await system.undoSystem.redo()).toBe(true);

    const redone = viewState(panel).document!;

    expect(redone.layers.map((layer) => layer.id)).toEqual(['layer-upper', 'layer-base']);
    expect(redone.layers.map((layer) => layer.zIndex)).toEqual([0, 10]);
  });

  // 找不到图层或原地不动时什么都不做：不登记撤销、不置脏
  it('找不到图层或原地不动时不登记撤销', async () => {
    const { system, panel } = await openMapPanel(createCapabilities());
    const addUndo = vi.spyOn(system.undoSystem, 'addUndoContext');

    panel.moveLayer('layer-missing', 0);
    panel.moveLayer('layer-base', 0);

    expect(addUndo).not.toHaveBeenCalled();
    expect(viewState(panel).unsaved).toBe(false);
  });
});
