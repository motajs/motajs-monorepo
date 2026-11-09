import { act, cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { EditorCore, IEditorPanel, IEditorPanelFactoryParam } from '@motajs/editor-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMapPanelType, MAP_PANEL_TYPE_ID, MapPanel } from '..';
import { IMapBatchNewDialogProps, MapBatchNewDialog } from '../components/dialogs';
import { MapListPage } from '../components/MapListPage';
import {
  IMapBatchCreateRequest,
  IMapDocument,
  IMapEditorCapabilities,
  IMapPanelViewState,
  IMapSummary,
  MapDialogKind,
  MapPanelStatus,
} from '../types';
import { createMapDocument, createMapHarness, FakeFileSystem } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 批量新建的交互用例：模板缺占位符、冲突全不建、局部失败报告与成功后关闭弹窗。
// 弹窗按受控组件直接渲染；面板侧经真实 EditorCore 装配，清单刷新与打开新图走生产路径。

interface IHarness {
  /** 已初始化的编辑器核心 */
  readonly system: EditorCore;
  /** 被捕获的地图面板实例 */
  readonly panel: MapPanel;
  /** 注入的内存文件系统 */
  readonly fileSystem: FakeFileSystem;
}

/**
 * 造一份默认的批量新建请求
 * @param overrides 覆盖个别字段
 * @returns 批量新建请求
 */
function createRequest(overrides: Partial<IMapBatchCreateRequest> = {}): IMapBatchCreateRequest {
  return {
    min: 1,
    max: 2,
    idTemplate: 'MT${i}',
    titleTemplate: '第 ${i} 层',
    width: 32,
    height: 32,
    cellWidth: 32,
    cellHeight: 32,
    ...overrides,
  };
}

/**
 * 造一张空格子的中立文档
 * @param mapId 地图标识
 * @returns 空格子的文档
 */
function createEmptyDocument(mapId: string): IMapDocument {
  const base = createMapDocument({ id: mapId, title: mapId });
  const layers = base.layers.map((layer) => ({ ...layer, cells: layer.cells.map((row) => row.map(() => 0)) }));

  return { ...base, layers };
}

/**
 * 造一份默认可用、可按用例覆盖个别能力的地图能力
 * @param summaries 清单的可变数组；创建成功后用例往里追加
 * @param overrides 覆盖能力实现
 * @returns 地图能力注入面
 */
function createCapabilities(
  summaries: IMapSummary[],
  overrides: Partial<IMapEditorCapabilities> = {},
): IMapEditorCapabilities {
  return {
    listMaps: async () => ({ summaries: [...summaries], missingIds: [] }),
    openMap: async (mapId: string): Promise<IMapDocument> => createEmptyDocument(mapId),
    saveMapData: async (): Promise<void> => {},
    ...overrides,
  };
}

/**
 * 装配核心、注册带实例捕获的地图面板类型，并按打开参数打开首张地图
 * @param capabilities 地图能力注入面
 * @returns 核心、面板实例与文件系统
 */
async function openMapPanel(capabilities: IMapEditorCapabilities): Promise<IHarness> {
  const fileSystem = new FakeFileSystem();
  const system = await createMapHarness(fileSystem);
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

  return { system, panel: panels[0], fileSystem };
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
 * 渲染批量新建弹窗所需的默认 props
 * @param overrides 覆盖个别 props
 * @returns 弹窗 props
 */
function createDialogProps(overrides: Partial<IMapBatchNewDialogProps> = {}): IMapBatchNewDialogProps {
  return {
    open: true,
    existingIds: [],
    onSubmit: async (): Promise<void> => {},
    onCancel: (): void => {},
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('批量新建弹窗', () => {
  // id 模板不含占位符时在字段下报错，不发起任何创建
  it('id 模板缺少占位符时报错且不提交', async () => {
    const onSubmit = vi.fn(async (): Promise<void> => {});

    render(<MapBatchNewDialog {...createDialogProps({ onSubmit })} />);

    fireEvent.change(screen.getByTestId('map-batch-id-template'), { target: { value: 'MT' } });

    await act(async () => {
      fireEvent.click(screen.getByTestId('map-batch-submit'));
    });

    expect(screen.getByTestId('map-batch-id-template-error').textContent).toContain('${i}');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  // 与现有 id 冲突时整批拒绝，不发起创建
  it('与现有 id 冲突时不提交', async () => {
    const onSubmit = vi.fn(async (): Promise<void> => {});

    render(<MapBatchNewDialog {...createDialogProps({ existingIds: ['mt1'], onSubmit })} />);

    await act(async () => {
      fireEvent.click(screen.getByTestId('map-batch-submit'));
    });

    expect(screen.getByTestId('map-batch-error').textContent).toContain('地图 id 已存在（不区分大小写）');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  // 局部失败时显示已创建 id、失败 id 与原因
  it('局部失败显示已创建 id 与失败原因', () => {
    render(
      <MapBatchNewDialog
        {...createDialogProps({ partial: { createdIds: ['MT1'], failedId: 'MT2', error: '磁盘已满' } })}
      />,
    );

    const text = screen.getByTestId('map-batch-partial').textContent ?? '';

    expect(text).toContain('MT1');
    expect(text).toContain('MT2');
    expect(text).toContain('磁盘已满');
  });
});

describe('批量新建入口', () => {
  // 地图页页头有批量新建按钮，点击上报打开弹窗
  it('地图页页头批量新建按钮上报点击', () => {
    const onCreateBatch = vi.fn();

    render(
      <MapListPage
        status={MapPanelStatus.Ready}
        summaries={[]}
        missingIds={[]}
        canCreateMap
        canCreateMaps
        canRename
        canReorder
        canDelete
        onCreate={vi.fn()}
        onCreateBatch={onCreateBatch}
        onSelectMap={vi.fn()}
        onRenameMap={(): string | null => null}
        onReorderMaps={vi.fn()}
        onRequestDelete={vi.fn()}
        onRetryList={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByTestId('map-list-batch'));

    expect(onCreateBatch).toHaveBeenCalledTimes(1);
  });
});

describe('面板：批量新建', () => {
  // 全部成功后关闭弹窗、刷新清单并打开第一张新图
  it('全部成功后关闭弹窗并打开第一张新图', async () => {
    const summaries: IMapSummary[] = [{ id: 'm1', title: '地图一' }];
    const createMaps = vi.fn(async () => {
      summaries.push({ id: 'MT1', title: '第 1 层' });
      return { createdIds: ['MT1'] };
    });
    const capabilities = createCapabilities(summaries, { createMaps });
    const { panel } = await openMapPanel(capabilities);
    const request = createRequest();

    panel.openDialog(MapDialogKind.BatchNew);
    await panel.createMaps(request);

    expect(createMaps).toHaveBeenCalledWith(request);
    expect(viewState(panel).dialog).toBe(MapDialogKind.None);
    expect(viewState(panel).document?.id).toBe('MT1');
    expect(viewState(panel).summaries.map((summary) => summary.id)).toEqual(['m1', 'MT1']);
    expect(viewState(panel).notice).toBe('已批量创建 1 张地图');
  });

  // 局部失败时保持弹窗打开、显示已创建 id，并刷新清单让已建成的可见
  it('局部失败时保持弹窗并报告已创建 id', async () => {
    const summaries: IMapSummary[] = [{ id: 'm1', title: '地图一' }];
    const createMaps = vi.fn(async () => {
      summaries.push({ id: 'MT1', title: '第 1 层' });
      return { createdIds: ['MT1'], failedId: 'MT2', error: '磁盘已满' };
    });
    const capabilities = createCapabilities(summaries, { createMaps });
    const openMap = vi.spyOn(capabilities, 'openMap');
    const { panel } = await openMapPanel(capabilities);
    const openCalls = openMap.mock.calls.length;

    panel.openDialog(MapDialogKind.BatchNew);
    await panel.createMaps(createRequest());

    expect(viewState(panel).dialog).toBe(MapDialogKind.BatchNew);
    expect(viewState(panel).dialogPartial).toEqual({
      createdIds: ['MT1'],
      failedId: 'MT2',
      error: '磁盘已满',
    });
    expect(viewState(panel).summaries.map((summary) => summary.id)).toEqual(['m1', 'MT1']);
    expect(openMap.mock.calls.length).toBe(openCalls);
  });

  // 冲突时面板自己拒绝，不调用宿主
  it('冲突时不调用宿主', async () => {
    const summaries: IMapSummary[] = [{ id: 'm1', title: '地图一' }];
    const createMaps = vi.fn(async () => ({ createdIds: [] as string[] }));
    const capabilities = createCapabilities(summaries, { createMaps });
    const { panel } = await openMapPanel(capabilities);

    panel.openDialog(MapDialogKind.BatchNew);
    await panel.createMaps(createRequest({ idTemplate: 'M${i}' }));

    expect(createMaps).not.toHaveBeenCalled();
    expect(viewState(panel).dialogError).toContain('地图 id 已存在（不区分大小写）');
    expect(viewState(panel).dialog).toBe(MapDialogKind.BatchNew);
  });

  // 模板缺占位符时面板也拒绝，不调用宿主
  it('模板缺占位符时不调用宿主', async () => {
    const summaries: IMapSummary[] = [{ id: 'm1', title: '地图一' }];
    const createMaps = vi.fn(async () => ({ createdIds: [] as string[] }));
    const capabilities = createCapabilities(summaries, { createMaps });
    const { panel } = await openMapPanel(capabilities);

    await panel.createMaps(createRequest({ idTemplate: 'MT' }));

    expect(createMaps).not.toHaveBeenCalled();
    expect(viewState(panel).dialogError).toContain('${i}');
  });
});
