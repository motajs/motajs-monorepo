import { cleanup, configure } from '@testing-library/react';
import { EditorCore, IEditorPanel, IEditorPanelFactoryParam } from '@motajs/editor-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMapPanelType, MAP_PANEL_TYPE_ID, MapPanel } from '..';
import { IMapDocument, IMapEditorCapabilities, IMapPanelViewState, IMapSummary, MapUndoType } from '../types';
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
  const base = createMapDocument({ id: mapId, title: mapId });
  const layers = base.layers.map((layer) => ({
    ...layer,
    cells: layer.cells.map((row) => row.map(() => 0)),
  }));

  return { ...base, layers };
}

/**
 * 造一张只有一层的空地图，用于「至少保留一层」的用例
 * @param mapId 地图标识
 * @returns 单层中立文档
 */
function createSingleLayerDocument(mapId: string): IMapDocument {
  const base = createEmptyDocument(mapId);

  return { ...base, layers: base.layers.slice(0, 1) };
}

/**
 * 造一份默认可用、可按用例覆盖个别回调的地图能力
 * @param overrides 覆盖能力实现
 * @returns 地图能力注入面
 */
function createCapabilities(overrides: Partial<IMapEditorCapabilities> = {}): IMapEditorCapabilities {
  const summaries: readonly IMapSummary[] = [
    { id: 'm1', title: '地图一' },
    { id: 'm2', title: '地图二' },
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

describe('图层新增', () => {
  // 新层追加在末尾（最上层）、整列重算 zIndex、成为当前层、只登记一条撤销
  it('新增图层追加在末尾并成为当前层且可撤销重做', async () => {
    const { system, panel } = await openMapPanel(createCapabilities());
    const addUndo = vi.spyOn(system.undoSystem, 'addUndoContext');
    const previousLayerId = viewState(panel).currentLayerId;

    await panel.addLayer('新图层');

    const document = viewState(panel).document!;
    const added = document.layers[2];

    expect(document.layers.map((layer) => layer.name)).toEqual(['基础层', '上层', '新图层']);
    expect(document.layers.map((layer) => layer.zIndex)).toEqual([0, 10, 20]);
    expect(added.id).toMatch(/^layer-\d+$/);
    expect(document.layers.slice(0, 2).some((layer) => layer.id === added.id)).toBe(false);
    expect(viewState(panel).currentLayerId).toBe(added.id);
    expect(viewState(panel).unsaved).toBe(true);
    expect(addUndo).toHaveBeenCalledTimes(1);
    expect(addUndo.mock.calls[0][1]).toMatchObject({ type: MapUndoType.Layers });

    await system.undoSystem.undo();

    expect(viewState(panel).document?.layers.map((layer) => layer.name)).toEqual(['基础层', '上层']);
    expect(viewState(panel).currentLayerId).toBe(previousLayerId);

    await system.undoSystem.redo();

    expect(viewState(panel).currentLayerId).toBe(added.id);
  });
});

describe('图层删除', () => {
  // 只剩一层时直接返回：不改文档、不发通知、不登记撤销
  it('只剩一层时拒绝删除', async () => {
    const { system, panel } = await openMapPanel(
      createCapabilities({ openMap: async (mapId: string): Promise<IMapDocument> => createSingleLayerDocument(mapId) }),
    );
    const addUndo = vi.spyOn(system.undoSystem, 'addUndoContext');
    const before = viewState(panel).document!;

    panel.removeLayer(before.layers[0].id);

    expect(viewState(panel).document).toBe(before);
    expect(addUndo).not.toHaveBeenCalled();
    expect(viewState(panel).notice).toBeUndefined();
  });

  // 删除当前层优先切到数组里的下一层；撤销 / 重做后当前层始终存在于数组里
  it('删除当前层切到下一层且撤销重做后当前层存在', async () => {
    const { system, panel } = await openMapPanel(createCapabilities());

    expect(viewState(panel).currentLayerId).toBe('layer-base');

    panel.removeLayer('layer-base');

    const removed = viewState(panel).document!;

    expect(removed.layers.map((layer) => layer.id)).toEqual(['layer-upper']);
    expect(viewState(panel).currentLayerId).toBe('layer-upper');

    await system.undoSystem.undo();

    const restored = viewState(panel).document!;

    expect(restored.layers.map((layer) => layer.id)).toEqual(['layer-base', 'layer-upper']);
    expect(viewState(panel).currentLayerId).toBe('layer-base');

    await system.undoSystem.redo();

    const redone = viewState(panel).document!;

    expect(redone.layers.map((layer) => layer.id)).toEqual(['layer-upper']);
    expect(redone.layers.some((layer) => layer.id === viewState(panel).currentLayerId)).toBe(true);
  });

  // 删除末尾的当前层时回退到上一层
  it('删除末尾的当前层时切到上一层', async () => {
    const { panel } = await openMapPanel(createCapabilities());

    panel.selectLayer('layer-upper');
    panel.removeLayer('layer-upper');

    const document = viewState(panel).document!;

    expect(document.layers.map((layer) => layer.id)).toEqual(['layer-base']);
    expect(viewState(panel).currentLayerId).toBe('layer-base');
  });

  // 删除非当前层时当前层保持原值，撤销 / 重做也不改它
  it('删除非当前层时当前层不变', async () => {
    const { system, panel } = await openMapPanel(createCapabilities());

    panel.removeLayer('layer-upper');

    expect(viewState(panel).currentLayerId).toBe('layer-base');

    await system.undoSystem.undo();

    expect(viewState(panel).document?.layers).toHaveLength(2);
    expect(viewState(panel).currentLayerId).toBe('layer-base');

    await system.undoSystem.redo();

    expect(viewState(panel).currentLayerId).toBe('layer-base');
  });
});

describe('图层改名', () => {
  // 只改 name：id / cells / 顺序 / zIndex 都不动；成功返回 null，并登记一条撤销
  it('只改图层名且可撤销', async () => {
    const { system, panel } = await openMapPanel(createCapabilities());
    const addUndo = vi.spyOn(system.undoSystem, 'addUndoContext');
    const before = viewState(panel).document!;
    const target = before.layers[0];

    expect(panel.renameLayer(target.id, '新底层')).toBeNull();

    const renamed = viewState(panel).document!;

    expect(renamed.layers[0].name).toBe('新底层');
    expect(renamed.layers[0].id).toBe(target.id);
    expect(renamed.layers[0].cells).toBe(target.cells);
    expect(renamed.layers.map((layer) => layer.zIndex)).toEqual(before.layers.map((layer) => layer.zIndex));
    expect(viewState(panel).unsaved).toBe(true);
    expect(addUndo).toHaveBeenCalledTimes(1);
    expect(addUndo.mock.calls[0][1]).toMatchObject({ type: MapUndoType.Layers });

    await system.undoSystem.undo();

    expect(viewState(panel).document?.layers[0].name).toBe('基础层');
  });

  // 重名与空名返回文案且不改文档、不登记撤销
  it('重名与空名返回错误文案', async () => {
    const { system, panel } = await openMapPanel(createCapabilities());
    const addUndo = vi.spyOn(system.undoSystem, 'addUndoContext');
    const before = viewState(panel).document;

    expect(panel.renameLayer('layer-base', '上层')).toBe('图层名称已存在。');
    expect(panel.renameLayer('layer-base', '   ')).toBe('请输入图层名称。');
    expect(viewState(panel).document).toBe(before);
    expect(addUndo).not.toHaveBeenCalled();
  });
});
