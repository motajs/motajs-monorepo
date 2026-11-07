import { cleanup, configure } from '@testing-library/react';
import { EditorCore, IEditorPanel, IEditorPanelFactoryParam } from '@motajs/editor-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMapPanelType, MAP_PANEL_TYPE_ID, MapPanel } from '..';
import {
  IMapDocument,
  IMapEditorCapabilities,
  IMapPanelViewState,
  IMapSummary,
  MapDialogKind,
  MapPanelStatus,
} from '../types';
import { createMapDocument, createMapHarness, FakeFileSystem } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 地图列表域测试：只排序 / 改名时只写清单、绝不写地图数据、不置脏、不进撤销栈；
// 写回失败留下待重试快照，统一重试入口始终指向列表写回。

interface IHarness {
  /** 已初始化的编辑器核心 */
  readonly system: EditorCore;
  /** 被捕获的地图面板实例 */
  readonly panel: MapPanel;
}

interface IDeferred<T> {
  /** 待兑现的 promise */
  readonly promise: Promise<T>;
  /** 兑现结果 */
  readonly resolve: (value: T) => void;
}

/** 默认的三张地图清单，顺序就是游戏内顺序 */
const DEFAULT_SUMMARIES: readonly IMapSummary[] = [
  { id: 'm1', title: '地图一' },
  { id: 'm2', title: '地图二' },
  { id: 'm3', title: '地图三' },
];

/**
 * 造一个可手动兑现的 promise，用于测串行写回的先后顺序
 * @returns 延迟兑现的 promise 与其兑现函数
 */
function createDeferred<T>(): IDeferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });

  return { promise, resolve };
}

/**
 * 造一张所有格子都为 0 的地图，便于断言打开的是哪一张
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
 * 造一份默认可用、可按用例覆盖个别回调的地图能力
 * @param overrides 覆盖能力实现
 * @returns 地图能力注入面
 */
function createCapabilities(overrides: Partial<IMapEditorCapabilities> = {}): IMapEditorCapabilities {
  return {
    listMaps: async () => ({ summaries: DEFAULT_SUMMARIES, missingIds: [] }),
    openMap: async (mapId: string): Promise<IMapDocument> => createEmptyDocument(mapId),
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

/**
 * 取清单里各条目的标识，便于整体比较顺序
 * @param summaries 地图清单
 * @returns 按数组顺序的标识列表
 */
function summaryIds(summaries: readonly IMapSummary[] | undefined): string[] {
  return (summaries ?? []).map((summary) => summary.id);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('地图列表域：只写清单', () => {
  // 只排序一次：清单写回一次、地图数据 0 次、不置脏、不进撤销栈
  it('只排序时只调 saveMapList，不写地图数据也不置脏', async () => {
    const saveMapList = vi.fn(async (_summaries: readonly IMapSummary[]): Promise<void> => {});
    const saveMapData = vi.fn(async (): Promise<void> => {});
    const { system, panel } = await openMapPanel(createCapabilities({ saveMapList, saveMapData }));
    const addUndoContext = vi.spyOn(system.undoSystem, 'addUndoContext');

    panel.reorderMaps(0, 2);
    await panel['mapListWriteChain'];

    expect(saveMapList).toHaveBeenCalledTimes(1);
    expect(saveMapData).not.toHaveBeenCalled();
    expect(panel.isDirty()).toBe(false);
    expect(addUndoContext).not.toHaveBeenCalled();
    expect(summaryIds(viewState(panel).summaries)).toEqual(['m2', 'm3', 'm1']);
  });

  // 原地不动：moveItem 返回同一引用，一次写回都不发
  it('顺序未变时不发写回请求', async () => {
    const saveMapList = vi.fn(async (_summaries: readonly IMapSummary[]): Promise<void> => {});
    const { panel } = await openMapPanel(createCapabilities({ saveMapList }));

    panel.reorderMaps(1, 1);
    await panel['mapListWriteChain'];

    expect(saveMapList).not.toHaveBeenCalled();
  });

  // 宿主没有注入 saveMapList：排序不发请求、不抛错、视图清单保持不变
  it('能力缺失时排序不发请求且不抛错', async () => {
    const { panel } = await openMapPanel(createCapabilities());

    expect(() => panel.reorderMaps(0, 2)).not.toThrow();
    await panel['mapListWriteChain'];

    expect(summaryIds(viewState(panel).summaries)).toEqual(['m1', 'm2', 'm3']);
  });

  // 写回失败：留下错误与待重试快照；重试仍调 saveMapList，绝不去保存地图数据
  it('写回失败后重试仍指向列表写回', async () => {
    let shouldFail = true;
    const saveMapList = vi.fn(async (_summaries: readonly IMapSummary[]): Promise<void> => {
      if (shouldFail) {
        shouldFail = false;
        throw new Error('清单写入失败');
      }
    });
    const saveMapData = vi.fn(async (): Promise<void> => {});
    const { panel } = await openMapPanel(createCapabilities({ saveMapList, saveMapData }));

    panel.reorderMaps(0, 2);
    await panel['mapListWriteChain'];

    expect(viewState(panel).error).toContain('清单写入失败');
    expect(summaryIds(viewState(panel).pendingMapList)).toEqual(['m2', 'm3', 'm1']);

    panel.retryLastFailure();
    await panel['mapListWriteChain'];

    expect(saveMapList).toHaveBeenCalledTimes(2);
    expect(summaryIds(saveMapList.mock.calls[1][0])).toEqual(['m2', 'm3', 'm1']);
    expect(saveMapData).not.toHaveBeenCalled();
    expect(viewState(panel).pendingMapList).toBeUndefined();
    expect(viewState(panel).error).toBeUndefined();
  });

  // 快速连续排序：写链串行，第二次写回在第一次兑现前不开始；旧写回晚兑现也不覆盖新顺序
  it('快速连续排序按序落盘且旧写回不覆盖新顺序', async () => {
    const first = createDeferred<void>();
    const written: string[][] = [];
    const saveMapList = vi.fn((summaries: readonly IMapSummary[]): Promise<void> => {
      written.push(summaryIds(summaries));

      return written.length === 1 ? first.promise : Promise.resolve();
    });
    const { panel } = await openMapPanel(createCapabilities({ saveMapList }));

    panel.reorderMaps(0, 2);
    await Promise.resolve();

    expect(saveMapList).toHaveBeenCalledTimes(1);

    panel.reorderMaps(0, 1);
    await Promise.resolve();

    expect(saveMapList).toHaveBeenCalledTimes(1);

    first.resolve();
    await panel['mapListWriteChain'];

    expect(saveMapList).toHaveBeenCalledTimes(2);
    expect(written[1]).toEqual(['m3', 'm2', 'm1']);
    expect(summaryIds(viewState(panel).summaries)).toEqual(['m3', 'm2', 'm1']);
  });

  // 改名写地图文件：id 不变、只调 saveMapTitle、不写清单也不写地图数据、不置脏、不进撤销栈
  it('改名只调 saveMapTitle 且不写清单与地图数据', async () => {
    const saveMapTitle = vi.fn(async (): Promise<void> => {});
    const saveMapList = vi.fn(async (_summaries: readonly IMapSummary[]): Promise<void> => {});
    const saveMapData = vi.fn(async (): Promise<void> => {});
    const { system, panel } = await openMapPanel(createCapabilities({ saveMapTitle, saveMapList, saveMapData }));
    const addUndoContext = vi.spyOn(system.undoSystem, 'addUndoContext');

    expect(panel.renameMap('m1', '新名称')).toBeNull();
    await vi.waitFor(() => expect(saveMapTitle).toHaveBeenCalledWith('m1', '新名称'));

    expect(viewState(panel).summaries[0].title).toBe('新名称');
    expect(viewState(panel).summaries[0].id).toBe('m1');
    expect(panel.isDirty()).toBe(false);
    expect(addUndoContext).not.toHaveBeenCalled();
    expect(saveMapList).not.toHaveBeenCalled();
    expect(saveMapData).not.toHaveBeenCalled();
  });

  // 改名校验失败：返回行内文案且不发任何写回
  it('改名校验失败返回行内文案且不写回', async () => {
    const saveMapTitle = vi.fn(async (): Promise<void> => {});
    const saveMapList = vi.fn(async (_summaries: readonly IMapSummary[]): Promise<void> => {});
    const { panel } = await openMapPanel(createCapabilities({ saveMapTitle, saveMapList }));

    expect(panel.renameMap('m1', '   ')).toBe('请输入地图名称。');
    expect(panel.renameMap('m1', '地图二')).toBe('名称已存在。');
    expect(panel.renameMap('missing', '任意')).toBe('地图不存在。');
    await panel['mapListWriteChain'];

    expect(saveMapTitle).not.toHaveBeenCalled();
    expect(saveMapList).not.toHaveBeenCalled();
  });
});

describe('地图列表域：删除地图', () => {
  // 刚构造时没有待删目标，也不在删除中
  it('初始状态没有待删目标且不在删除中', async () => {
    const { panel } = await openMapPanel(createCapabilities());

    expect(viewState(panel).deleting).toBe(false);
    expect(viewState(panel).deleteTargetId).toBeUndefined();
  });

  // 请求删除先打开确认弹窗；取消关闭并清空目标；未知目标不打开弹窗
  it('请求删除打开确认弹窗，取消后清空目标', async () => {
    const { panel } = await openMapPanel(createCapabilities());

    panel.requestDeleteMap('m2');

    expect(viewState(panel).dialog).toBe(MapDialogKind.Delete);
    expect(viewState(panel).deleteTargetId).toBe('m2');

    panel.cancelDeleteMap();

    expect(viewState(panel).dialog).toBe(MapDialogKind.None);
    expect(viewState(panel).deleteTargetId).toBeUndefined();
    expect(viewState(panel).deleteError).toBeUndefined();
    expect(viewState(panel).deleting).toBe(false);

    panel.requestDeleteMap('missing');

    expect(viewState(panel).dialog).toBe(MapDialogKind.None);
  });

  // 删除进行中：deleting 为真，取消无效，弹窗保持打开
  it('删除进行中不允许关闭弹窗', async () => {
    const deletion = createDeferred<void>();
    const deleteMap = vi.fn((): Promise<void> => deletion.promise);
    const { panel } = await openMapPanel(createCapabilities({ deleteMap }));

    panel.requestDeleteMap('m1');
    const running = panel.confirmDeleteMap();

    expect(viewState(panel).deleting).toBe(true);

    panel.cancelDeleteMap();

    expect(viewState(panel).dialog).toBe(MapDialogKind.Delete);
    expect(viewState(panel).deleteTargetId).toBe('m1');
    expect(viewState(panel).deleting).toBe(true);

    deletion.resolve();
    await running;

    expect(viewState(panel).deleting).toBe(false);
    expect(viewState(panel).dialog).toBe(MapDialogKind.None);
  });

  // 宿主删除失败：弹窗保持打开、错误落在 deleteError、不写清单、不重复调用
  it('删除失败保持弹窗打开并显示原因', async () => {
    const deleteMap = vi.fn(async (): Promise<void> => {
      throw new Error('宿主删除失败');
    });
    const saveMapList = vi.fn(async (_summaries: readonly IMapSummary[]): Promise<void> => {});
    const { panel } = await openMapPanel(createCapabilities({ deleteMap, saveMapList }));

    panel.requestDeleteMap('m1');
    await panel.confirmDeleteMap();

    expect(viewState(panel).deleteError).toContain('宿主删除失败');
    expect(viewState(panel).deleting).toBe(false);
    expect(viewState(panel).dialog).toBe(MapDialogKind.Delete);
    expect(viewState(panel).deleteTargetId).toBe('m1');
    expect(deleteMap).toHaveBeenCalledTimes(1);
    expect(saveMapList).not.toHaveBeenCalled();
  });

  // 删除当前脏图：不保存地图数据，只写清单，随后打开下一张
  it('删除当前脏图不保存地图数据并切到相邻地图', async () => {
    const openMap = vi.fn(async (mapId: string): Promise<IMapDocument> => createEmptyDocument(mapId));
    const saveMapData = vi.fn(async (): Promise<void> => {});
    const saveMapList = vi.fn(async (_summaries: readonly IMapSummary[]): Promise<void> => {});
    const deleteMap = vi.fn(async (): Promise<void> => {});
    const { panel } = await openMapPanel(createCapabilities({ openMap, saveMapData, saveMapList, deleteMap }));

    panel.commitCells('layer-base', [{ x: 0, y: 0, value: 1 }]);

    expect(panel.isDirty()).toBe(true);

    openMap.mockClear();

    panel.requestDeleteMap('m1');
    await panel.confirmDeleteMap();

    expect(saveMapData).not.toHaveBeenCalled();
    expect(saveMapList).toHaveBeenCalledTimes(1);
    expect(openMap).toHaveBeenCalledTimes(1);
    expect(openMap.mock.calls[0][0]).toBe('m2');
    expect(viewState(panel).document?.id).toBe('m2');
    expect(viewState(panel).status).toBe(MapPanelStatus.Ready);
  });

  // 删除清单里最后一张：停在 NoMaps 空态，不再打开任何地图
  it('删除最后一张地图后回到 NoMaps', async () => {
    const openMap = vi.fn(async (mapId: string): Promise<IMapDocument> => createEmptyDocument(mapId));
    const saveMapList = vi.fn(async (_summaries: readonly IMapSummary[]): Promise<void> => {});
    const deleteMap = vi.fn(async (): Promise<void> => {});
    const { panel } = await openMapPanel(
      createCapabilities({
        listMaps: async () => ({ summaries: [{ id: 'm1', title: '地图一' }], missingIds: [] }),
        openMap,
        saveMapList,
        deleteMap,
      }),
    );

    openMap.mockClear();

    panel.requestDeleteMap('m1');
    await panel.confirmDeleteMap();

    expect(saveMapList).toHaveBeenCalledTimes(1);
    expect(saveMapList.mock.calls[0][0]).toEqual([]);
    expect(openMap).not.toHaveBeenCalled();
    expect(viewState(panel).document).toBeUndefined();
    expect(viewState(panel).status).toBe(MapPanelStatus.NoMaps);
  });

  // 删除非当前地图：当前文档与当前层保持不动，也不重新打开任何地图
  it('删除非当前地图时当前文档保持不动', async () => {
    const openMap = vi.fn(async (mapId: string): Promise<IMapDocument> => createEmptyDocument(mapId));
    const saveMapList = vi.fn(async (_summaries: readonly IMapSummary[]): Promise<void> => {});
    const deleteMap = vi.fn(async (): Promise<void> => {});
    const { panel } = await openMapPanel(createCapabilities({ openMap, saveMapList, deleteMap }));

    openMap.mockClear();

    panel.requestDeleteMap('m2');
    await panel.confirmDeleteMap();

    expect(openMap).not.toHaveBeenCalled();
    expect(viewState(panel).document?.id).toBe('m1');
    expect(viewState(panel).currentLayerId).toBe('layer-base');
    expect(saveMapList).toHaveBeenCalledTimes(1);
  });

  // 删除当前地图且列表写回失败（有相邻地图）：提示行错误与待重试快照在打开相邻图后仍保留
  it('删除当前地图后列表写回失败，打开相邻图仍保留错误并重试列表', async () => {
    let shouldFail = true;
    const saveMapList = vi.fn(async (_summaries: readonly IMapSummary[]): Promise<void> => {
      if (shouldFail) {
        shouldFail = false;
        throw new Error('清单写入失败');
      }
    });
    const saveMapData = vi.fn(async (): Promise<void> => {});
    const deleteMap = vi.fn(async (): Promise<void> => {});
    const { panel } = await openMapPanel(createCapabilities({ saveMapList, saveMapData, deleteMap }));

    panel.requestDeleteMap('m1');
    await panel.confirmDeleteMap();

    expect(viewState(panel).document?.id).toBe('m2');
    expect(viewState(panel).status).toBe(MapPanelStatus.Ready);
    expect(viewState(panel).error).toContain('清单写入失败');
    expect(summaryIds(viewState(panel).pendingMapList)).toEqual(['m2', 'm3']);

    panel.retryLastFailure();
    await panel['mapListWriteChain'];

    expect(saveMapList).toHaveBeenCalledTimes(2);
    expect(summaryIds(saveMapList.mock.calls[1][0])).toEqual(['m2', 'm3']);
    expect(saveMapData).not.toHaveBeenCalled();
    expect(viewState(panel).error).toBeUndefined();
    expect(viewState(panel).pendingMapList).toBeUndefined();
  });

  // 删除最后一张地图且列表写回失败：停在 NoMaps，错误与待重试快照同样保留
  it('删除最后一张地图后列表写回失败仍保留错误并重试列表', async () => {
    let shouldFail = true;
    const saveMapList = vi.fn(async (_summaries: readonly IMapSummary[]): Promise<void> => {
      if (shouldFail) {
        shouldFail = false;
        throw new Error('清单写入失败');
      }
    });
    const saveMapData = vi.fn(async (): Promise<void> => {});
    const deleteMap = vi.fn(async (): Promise<void> => {});
    const { panel } = await openMapPanel(
      createCapabilities({
        listMaps: async () => ({ summaries: [{ id: 'm1', title: '地图一' }], missingIds: [] }),
        saveMapList,
        saveMapData,
        deleteMap,
      }),
    );

    panel.requestDeleteMap('m1');
    await panel.confirmDeleteMap();

    expect(viewState(panel).status).toBe(MapPanelStatus.NoMaps);
    expect(viewState(panel).document).toBeUndefined();
    expect(viewState(panel).error).toContain('清单写入失败');
    expect(summaryIds(viewState(panel).pendingMapList)).toEqual([]);

    panel.retryLastFailure();
    await panel['mapListWriteChain'];

    expect(saveMapList).toHaveBeenCalledTimes(2);
    expect(saveMapList.mock.calls[1][0]).toEqual([]);
    expect(saveMapData).not.toHaveBeenCalled();
    expect(viewState(panel).error).toBeUndefined();
    expect(viewState(panel).pendingMapList).toBeUndefined();
  });
});
