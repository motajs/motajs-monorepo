import { cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Store } from '@tanstack/store';
import { EditorCore, IEditorPanel, IEditorPanelFactoryParam } from '@motajs/editor-core';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMapPanelType, MAP_PANEL_TYPE_ID, MapPanel } from '..';
import { IMapPanelViewProps, MapPanelView } from '../components/MapPanelView';
import { IMapListPageProps, MapListPage } from '../components/MapListPage';
import { TablePanelStatus } from '../../shared/schemaForm/components/TableGrid';
import {
  MAP_LAYOUT_PREFS_PATH,
  MAP_RAIL_WIDTH_DEFAULT,
  MAP_VIEWPORT_DEFAULT_COLUMNS,
  MAP_VIEWPORT_DEFAULT_ROWS,
  MAP_ZOOM_DEFAULT,
} from '../constants';
import {
  IMapDocument,
  IMapEditorCapabilities,
  IMapListResult,
  IMapPanelViewState,
  IMapRenderModel,
  IMapSummary,
  MapBottomTab,
  MapBrushMode,
  MapDialogKind,
  MapImageStatus,
  MapPaletteKind,
  MapPanelStatus,
  MapRailPage,
  MapTileCategory,
} from '../types';
import { createMapDocument, createMapHarness, FakeFileSystem } from './fixtures';

vi.mock('../components/MapSurface', async () => {
  const { createElement: createMockElement } = await import('react');

  return {
    MapSurface: (props: IMapSurfaceStubProps) =>
      createMockElement('div', {
        'data-test-id': 'map-surface-stub',
        'data-cell-width': String(props.model.cellWidth),
      }),
  };
});

configure({ testIdAttribute: 'data-test-id' });

// 地图管理页测试：四态文案、两段名称显示、当前行高亮、点击打开与能力禁用；
// 面板级用例钉住「地图页重试只重读清单」与「折叠态点地图入口展开到地图页」。

interface IMapSurfaceStubProps {
  /** 这一帧的渲染模型 */
  readonly model: IMapRenderModel;
}

interface IPanelHarness {
  /** 已初始化的编辑器核心 */
  readonly system: EditorCore;
  /** 被捕获的地图面板实例 */
  readonly panel: MapPanel;
}

/** 默认的两张地图清单，顺序就是游戏内顺序 */
const DEFAULT_SUMMARIES: readonly IMapSummary[] = [
  { id: 'm1', title: '地图一' },
  { id: 'm2', title: '地图二' },
];

/**
 * 造一份地图页 props，可按用例覆盖个别字段
 * @param overrides 覆盖的 props
 * @returns 地图页 props
 */
function createListProps(overrides: Partial<IMapListPageProps> = {}): IMapListPageProps {
  return {
    status: MapPanelStatus.Ready,
    summaries: DEFAULT_SUMMARIES,
    missingIds: [],
    currentMapId: 'm1',
    canCreateMap: true,
    canRename: true,
    canReorder: true,
    canDelete: true,
    onCreate: vi.fn(),
    onSelectMap: vi.fn(),
    onRenameMap: vi.fn(() => null),
    onReorderMaps: vi.fn(),
    onRequestDelete: vi.fn(),
    onRetryList: vi.fn(),
    ...overrides,
  };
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
 * 装配核心、注册带实例捕获的地图面板类型并打开首张地图
 * @param capabilities 地图能力注入面
 * @param collapsed 是否以折叠态启动（写入侧栏偏好文件）
 * @returns 核心与面板实例
 */
async function openMapPanel(capabilities: IMapEditorCapabilities, collapsed: boolean = false): Promise<IPanelHarness> {
  const fs = new FakeFileSystem();

  if (collapsed) fs.seed(MAP_LAYOUT_PREFS_PATH, '{"railCollapsed":true}');

  const system = await createMapHarness(fs);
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

  await vi.waitFor(() => expect(panel['store'].state.status).toBe(MapPanelStatus.Ready));

  return { system, panel };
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
 * 造一份面板视图状态，可按用例覆盖个别字段
 * @param overrides 覆盖的字段
 * @returns 面板视图状态
 */
function createViewState(overrides: Partial<IMapPanelViewState> = {}): IMapPanelViewState {
  return {
    status: MapPanelStatus.Ready,
    summaries: DEFAULT_SUMMARIES,
    missingMapIds: [],
    document: createMapDocument({ id: 'm1', title: '地图一' }),
    currentLayerId: 'layer-base',
    brushMode: MapBrushMode.Line,
    paletteSelection: {
      kind: MapPaletteKind.Empty,
      pattern: { width: 1, height: 1, tiles: [0] },
      primaryTileNumber: 0,
    },
    recentTiles: [],
    recentStatus: MapImageStatus.Ready,
    dialog: MapDialogKind.None,
    deleting: false,
    paletteVersion: 0,
    propertiesStatus: TablePanelStatus.NoTarget,
    propertyRows: [],
    passMarks: [],
    aboveLayerOpacity: 0.3,
    passabilityVisible: false,
    bigMap: false,
    hideLowerLayers: false,
    viewport: { left: 0, top: 0 },
    unsaved: false,
    saving: false,
    zoom: MAP_ZOOM_DEFAULT,
    bottomTab: MapBottomTab.Recent,
    activeCategory: MapTileCategory.Terrain,
    showFrameCount: false,
    railWidth: MAP_RAIL_WIDTH_DEFAULT,
    railPage: MapRailPage.Maps,
    railCollapsed: false,
    favorites: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    frequentTiles: [],
    viewportColumns: MAP_VIEWPORT_DEFAULT_COLUMNS,
    viewportRows: MAP_VIEWPORT_DEFAULT_ROWS,
    ...overrides,
  };
}

/**
 * 造一份面板视图 props，可按用例覆盖个别字段
 * @param store 视图状态订阅源
 * @param overrides 覆盖的 props
 * @returns 面板视图 props
 */
function createViewProps(
  store: Store<IMapPanelViewState>,
  overrides: Partial<IMapPanelViewProps> = {},
): IMapPanelViewProps {
  return {
    store,
    onSave: vi.fn(),
    onRetry: vi.fn(),
    canCreateMap: true,
    canSaveMapList: true,
    canDeleteMap: true,
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('地图页四态', () => {
  // 读取中：转圈 + 「正在读取地图清单…」
  it('读取中显示正在读取地图清单…', () => {
    render(<MapListPage {...createListProps({ status: MapPanelStatus.ListLoading })} />);

    expect(screen.getByTestId('map-list-loading')).not.toBeNull();
    expect(screen.getByText('正在读取地图清单…')).not.toBeNull();
  });

  // 读取失败：标题 + 说明 + 重试，重试只重读清单
  it('读取失败显示标题、说明与重试', () => {
    const onRetryList = vi.fn();

    render(
      <MapListPage {...createListProps({ status: MapPanelStatus.ListError, listError: '目录不可读', onRetryList })} />,
    );

    expect(screen.getByTestId('map-list-error')).not.toBeNull();
    expect(screen.getByText('地图清单读取失败')).not.toBeNull();
    expect(screen.getByText('请稍后重试。')).not.toBeNull();

    fireEvent.click(screen.getByTestId('map-list-retry'));

    expect(onRetryList).toHaveBeenCalledTimes(1);
  });

  // 项目无地图：标题 + 正文，页头「新建地图」仍在
  it('项目无地图时显示空态而新建按钮仍在', () => {
    render(
      <MapListPage {...createListProps({ status: MapPanelStatus.NoMaps, summaries: [], currentMapId: undefined })} />,
    );

    expect(screen.getByTestId('map-list-empty')).not.toBeNull();
    expect(screen.getByText('项目中还没有地图')).not.toBeNull();
    expect(screen.getByText('点击「新建地图」创建第一张地图。')).not.toBeNull();
    expect(screen.getByTestId('map-list-add')).not.toBeNull();
    expect(screen.queryByTestId('map-list')).toBeNull();
  });

  // 就绪：页头 + 列表容器；未打开地图但清单非空时同样显示列表
  it('未打开地图但清单非空时仍显示列表', () => {
    render(<MapListPage {...createListProps({ status: MapPanelStatus.NotOpened, currentMapId: undefined })} />);

    expect(screen.getByTestId('map-list')).not.toBeNull();
    expect(screen.getByTestId('map-list-row-m1')).not.toBeNull();
    expect(screen.getByTestId('map-list-row-m2')).not.toBeNull();
    expect(screen.getByTestId('map-list-row-m1').classList.contains('is-current')).toBe(false);
  });

  // 缺失文件：列表上方出现报告，正常行仍在，报告排在整个列表之前
  it('缺失文件时显示报告且正常行仍在', () => {
    render(<MapListPage {...createListProps({ missingIds: ['ghost'] })} />);

    const report = screen.getByTestId('map-list-missing');

    expect(report.textContent).toContain('ghost');
    expect(screen.getByTestId('map-list-row-m1')).not.toBeNull();
    expect(screen.getByTestId('map-list-row-m2')).not.toBeNull();
    expect(
      report.compareDocumentPosition(screen.getByTestId('map-list')) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  // 没有缺失时整行不渲染
  it('没有缺失时不渲染缺失报告', () => {
    render(<MapListPage {...createListProps()} />);

    expect(screen.queryByTestId('map-list-missing')).toBeNull();
  });

  // 所有 id 都缺失：显示报告与空列表，而不是「项目中还没有地图」空态
  it('全部缺失时显示报告而不是空态', () => {
    render(
      <MapListPage {...createListProps({ status: MapPanelStatus.NotOpened, summaries: [], missingIds: ['ghost'] })} />,
    );

    expect(screen.getByTestId('map-list-missing').textContent).toContain('ghost');
    expect(screen.queryByTestId('map-list-empty')).toBeNull();
    expect(screen.queryByTestId('map-list-row-m1')).toBeNull();
  });
});

describe('地图页行', () => {
  // 两段文本：title 与灰色小字 floorId；行 title 是完整串
  it('行同时显示 title 与 floorId，行 title 是完整串', () => {
    render(<MapListPage {...createListProps()} />);

    expect(screen.getByTestId('map-list-title-m1').textContent).toContain('地图一');
    expect(screen.getByTestId('map-list-floorid-m1').textContent).toBe('m1');
    expect(screen.getByTestId('map-list-row-m1').getAttribute('title')).toBe('地图一（m1）');
  });

  // 当前行高亮；点非当前行打开，点当前行无操作
  it('当前行高亮且点击当前行无操作', () => {
    const onSelectMap = vi.fn();

    render(<MapListPage {...createListProps({ onSelectMap })} />);

    expect(screen.getByTestId('map-list-row-m1').classList.contains('is-current')).toBe(true);

    fireEvent.click(screen.getByTestId('map-list-title-m1'));

    expect(onSelectMap).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('map-list-title-m2'));

    expect(onSelectMap).toHaveBeenCalledWith('m2');
  });

  // 行不是嵌套按钮：标题区是按钮，两个动作按钮是兄弟节点
  it('行结构是容器加兄弟按钮，没有嵌套按钮', () => {
    render(<MapListPage {...createListProps()} />);

    const row = screen.getByTestId('map-list-row-m1');

    expect(row.tagName).toBe('DIV');
    expect(row.querySelectorAll('button button')).toHaveLength(0);
    expect(screen.getByTestId('map-list-title-m1').tagName).toBe('BUTTON');
    expect(screen.getByTestId('map-list-rename-m1').tagName).toBe('BUTTON');
    expect(screen.getByTestId('map-list-delete-m1').tagName).toBe('BUTTON');
    expect(screen.getByTestId('map-list-drag-m1').tagName).toBe('BUTTON');
    expect(screen.getByTestId('map-list-rename-m1').getAttribute('aria-label')).toBe('重命名');
    expect(screen.getByTestId('map-list-delete-m1').getAttribute('aria-label')).toBe('删除');
    expect(screen.getByTestId('map-list-delete-m1').getAttribute('title')).toBe('删除地图「地图一」');
  });

  // 新建能力缺失：页头按钮禁用并给出固定原因
  it('新建能力缺失时页头按钮禁用并给出原因', () => {
    render(<MapListPage {...createListProps({ canCreateMap: false })} />);

    const button = screen.getByTestId<HTMLButtonElement>('map-list-add');

    expect(button.disabled).toBe(true);
    expect(button.title).toBe('当前项目不支持新建地图。');
  });

  // 能力缺失只禁用对应动作，不影响点击行打开地图
  it('改名 / 排序 / 删除能力缺失时各自禁用且不影响打开地图', () => {
    const onSelectMap = vi.fn();

    render(
      <MapListPage {...createListProps({ canRename: false, canReorder: false, canDelete: false, onSelectMap })} />,
    );

    const rename = screen.getByTestId<HTMLButtonElement>('map-list-rename-m1');
    const drag = screen.getByTestId<HTMLButtonElement>('map-list-drag-m1');
    const remove = screen.getByTestId<HTMLButtonElement>('map-list-delete-m1');

    expect(rename.disabled).toBe(true);
    expect(rename.title).toBe('当前项目不支持重命名地图。');
    expect(drag.disabled).toBe(true);
    expect(drag.title).toBe('当前项目不支持调整地图顺序。');
    expect(remove.disabled).toBe(true);
    expect(remove.title).toBe('当前项目不支持删除地图。');

    fireEvent.click(screen.getByTestId('map-list-title-m2'));

    expect(onSelectMap).toHaveBeenCalledWith('m2');
  });

  // 页面根与列表容器都在；页面根带 rail page 类名
  it('页面根与列表容器就位', () => {
    render(<MapListPage {...createListProps()} />);

    expect(screen.getByTestId('map-rail-page-maps').classList.contains('emap-rail-page')).toBe(true);
    expect(screen.getByTestId('map-list').classList.contains('emap-map-list-body')).toBe(true);
    expect(screen.getByText('地图')).not.toBeNull();
  });
});

describe('地图页面板接线', () => {
  // 清单重试只重读清单：不重开目标地图
  it('地图页重试只重读清单，不重新打开目标地图', async () => {
    let listCalls = 0;
    const listMaps = vi.fn(async (): Promise<IMapListResult> => {
      listCalls += 1;

      if (listCalls === 2) throw new Error('清单不可读');

      return { summaries: DEFAULT_SUMMARIES, missingIds: [] };
    });
    const openMap = vi.fn(async (mapId: string): Promise<IMapDocument> => createEmptyDocument(mapId));
    const { panel } = await openMapPanel(createCapabilities({ listMaps, openMap }));

    await panel.loadSummaries();

    expect(panel['store'].state.status).toBe(MapPanelStatus.ListError);

    panel.setRailPage(MapRailPage.Maps);
    render(createElement(panel.render()));

    expect(screen.getByTestId('map-list-error')).not.toBeNull();

    const openedBefore = openMap.mock.calls.length;

    fireEvent.click(screen.getByTestId('map-list-retry'));

    await waitFor(() => expect(panel['store'].state.status).not.toBe(MapPanelStatus.ListError));

    expect(listMaps).toHaveBeenCalledTimes(3);
    expect(openMap.mock.calls.length).toBe(openedBefore);
  });

  // 折叠态点地图入口 → 面板展开且地图页出现
  it('折叠态点地图入口展开到地图页', async () => {
    const { panel } = await openMapPanel(createCapabilities(), true);

    render(createElement(panel.render()));

    expect(panel['store'].state.railCollapsed).toBe(true);
    expect(screen.queryByTestId('map-rail-panel')).toBeNull();

    fireEvent.click(screen.getByTestId('map-rail-tab-maps'));

    await waitFor(() => expect(screen.getByTestId('map-rail-panel')).not.toBeNull());

    expect(screen.getByTestId('map-rail-page-maps')).not.toBeNull();
    expect(screen.getByTestId('map-list')).not.toBeNull();
    expect(panel['store'].state.railCollapsed).toBe(false);
  });
});

describe('删除地图弹窗', () => {
  // 点垃圾桶上报目标；视图状态跟着打开弹窗，标题与正文含 title / floorId
  it('点垃圾桶请求删除并显示确认弹窗', async () => {
    const store = new Store<IMapPanelViewState>(createViewState());
    const onRequestDeleteMap = vi.fn((mapId: string): void => {
      store.setState({ ...store.state, dialog: MapDialogKind.Delete, deleteTargetId: mapId });
    });

    render(<MapPanelView {...createViewProps(store, { onRequestDeleteMap })} />);

    fireEvent.click(screen.getByTestId('map-list-delete-m1'));

    expect(onRequestDeleteMap).toHaveBeenCalledWith('m1');
    expect(screen.getByTestId('map-list-delete-dialog')).not.toBeNull();
    expect(screen.getByText('删除地图')).not.toBeNull();
    expect(screen.getByTestId('map-list-delete-dialog').textContent).toContain('地图一');
    expect(screen.getByTestId('map-list-delete-dialog').textContent).toContain('m1');
    expect(screen.getByTestId('map-list-delete-dialog').textContent).toContain(
      '及其全部图层数据，且无法撤销。是否继续？',
    );
  });

  // 初始焦点在「取消」，不在主按钮
  it('初始焦点在取消按钮', async () => {
    const store = new Store<IMapPanelViewState>(
      createViewState({ dialog: MapDialogKind.Delete, deleteTargetId: 'm1' }),
    );

    render(<MapPanelView {...createViewProps(store)} />);

    const cancelButton = screen.getByTestId('map-list-delete-cancel');

    await waitFor(() => expect(cancelButton.ownerDocument.activeElement).toBe(cancelButton));
  });

  // 删除中：两个按钮禁用、主按钮文字变「删除中…」、弹窗不关闭
  it('删除中两个按钮禁用且主按钮文字变化', () => {
    const store = new Store<IMapPanelViewState>(
      createViewState({ dialog: MapDialogKind.Delete, deleteTargetId: 'm1', deleting: true }),
    );

    render(<MapPanelView {...createViewProps(store)} />);

    const confirm = screen.getByTestId<HTMLButtonElement>('map-list-delete-confirm');
    const cancel = screen.getByTestId<HTMLButtonElement>('map-list-delete-cancel');

    expect(confirm.textContent).toBe('删除中…');
    expect(confirm.disabled).toBe(true);
    expect(cancel.disabled).toBe(true);
    expect(screen.getByTestId('map-list-delete-dialog')).not.toBeNull();
  });

  // 失败：错误行出现、弹窗保持打开
  it('删除失败显示错误行并保持打开', () => {
    const store = new Store<IMapPanelViewState>(
      createViewState({ dialog: MapDialogKind.Delete, deleteTargetId: 'm1', deleteError: '文件被占用' }),
    );

    render(<MapPanelView {...createViewProps(store)} />);

    expect(screen.getByTestId('map-list-delete-error').textContent).toBe('删除失败：文件被占用');
    expect(screen.getByTestId('map-list-delete-dialog')).not.toBeNull();
    expect(screen.getByTestId<HTMLButtonElement>('map-list-delete-confirm').disabled).toBe(false);
  });

  // 当前脏图：正文追加未保存改动会一并丢弃
  it('目标为当前脏图时正文追加提示', () => {
    const store = new Store<IMapPanelViewState>(
      createViewState({ dialog: MapDialogKind.Delete, deleteTargetId: 'm1', unsaved: true }),
    );

    render(<MapPanelView {...createViewProps(store)} />);

    expect(screen.getByTestId('map-list-delete-dialog').textContent).toContain(
      '当前地图还有未保存的改动，会一并丢弃。',
    );
  });

  // 取消与 Esc 都上报取消
  it('点取消与按 Esc 都上报取消', () => {
    const store = new Store<IMapPanelViewState>(
      createViewState({ dialog: MapDialogKind.Delete, deleteTargetId: 'm1' }),
    );
    const onCancelDeleteMap = vi.fn();

    render(<MapPanelView {...createViewProps(store, { onCancelDeleteMap })} />);

    fireEvent.click(screen.getByTestId('map-list-delete-cancel'));

    expect(onCancelDeleteMap).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(screen.getByTestId('map-list-delete-dialog'), { key: 'Escape' });

    expect(onCancelDeleteMap).toHaveBeenCalledTimes(2);
  });
});
