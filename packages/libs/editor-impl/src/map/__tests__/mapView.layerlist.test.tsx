import { cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Store } from '@tanstack/store';
import { EditorCore, IEditorPanel, IEditorPanelFactoryParam } from '@motajs/editor-core';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMapPanelType, MAP_PANEL_TYPE_ID, MapPanel } from '..';
import { IMapPanelViewProps, MapPanelView } from '../components/MapPanelView';
import { IMapLayerListPageProps, MapLayerListPage } from '../components/MapLayerListPage';
import { MapListPage } from '../components/MapListPage';
import { MapListRow } from '../components/MapListRow';
import { TablePanelStatus } from '../../shared/schemaForm/components/TableGrid';
import {
  MAP_RAIL_WIDTH_DEFAULT,
  MAP_VIEWPORT_DEFAULT_COLUMNS,
  MAP_VIEWPORT_DEFAULT_ROWS,
  MAP_ZOOM_DEFAULT,
} from '../constants';
import {
  IMapDocument,
  IMapEditorCapabilities,
  IMapLayer,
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

// 图层管理页测试：底层在前、当前行高亮、点击切换、内联改名、至少一层禁用、两种空态与事件层。
// 面板级用例钉住「图层页已挂进 MapRail」与「排序先把下标换成图层再移动」。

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

/** 默认的两层文档：数组顺序就是底层在前 */
function createTwoLayerDocument(): IMapDocument {
  return createMapDocument({ id: 'm1', title: '地图一' });
}

/**
 * 造一份图层页 props，可按用例覆盖个别字段
 * @param overrides 覆盖的 props
 * @returns 图层页 props
 */
function createLayerProps(overrides: Partial<IMapLayerListPageProps> = {}): IMapLayerListPageProps {
  return {
    document: createTwoLayerDocument(),
    currentLayerId: 'layer-base',
    onRenameLayer: vi.fn(() => null),
    onSetEventLayer: vi.fn(),
    onSelectLayer: vi.fn(),
    onReorderLayers: vi.fn(),
    onRequestDeleteLayer: vi.fn(),
    onStartAddLayer: vi.fn(),
    ...overrides,
  };
}

/**
 * 造一张所有格子都为 0 的地图，便于断言图层结构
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
  const summaries: readonly IMapSummary[] = [
    { id: 'm1', title: '地图一' },
    { id: 'm2', title: '地图二' },
  ];

  return {
    listMaps: async () => ({ summaries: summaries, missingIds: [] }),
    openMap: async (mapId: string): Promise<IMapDocument> => createEmptyDocument(mapId),
    saveMapData: async (): Promise<void> => {},
    ...overrides,
  };
}

/**
 * 装配核心、注册带实例捕获的地图面板类型并打开首张地图
 * @param capabilities 地图能力注入面
 * @returns 核心与面板实例
 */
async function openMapPanel(capabilities: IMapEditorCapabilities): Promise<IPanelHarness> {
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

  await vi.waitFor(() => expect(panel['store'].state.status).toBe(MapPanelStatus.Ready));

  return { system, panel };
}

/**
 * 造一份面板视图状态，可按用例覆盖个别字段
 * @param overrides 覆盖的字段
 * @returns 面板视图状态
 */
function createViewState(overrides: Partial<IMapPanelViewState> = {}): IMapPanelViewState {
  return {
    status: MapPanelStatus.Ready,
    summaries: [
      { id: 'm1', title: '地图一' },
      { id: 'm2', title: '地图二' },
    ],
    missingMapIds: [],
    document: createTwoLayerDocument(),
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
    railPage: MapRailPage.Layers,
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

describe('图层页结构与顺序', () => {
  // 页面根 / 列表 / 页头都在；页头是 map-layer-list-add，不是工具栏的 map-layer-add
  it('页面根、列表与页头各就各位且页头不是工具栏的 map-layer-add', () => {
    render(<MapLayerListPage {...createLayerProps()} />);

    expect(screen.getByTestId('map-rail-page-layers')).not.toBeNull();
    expect(screen.getByTestId('map-layer-list')).not.toBeNull();
    expect(screen.getByTestId('map-layer-list-add')).not.toBeNull();
    expect(screen.queryByTestId('map-layer-add')).toBeNull();
  });

  // 底层在前：数组下标 0 的 base 排在 upper 之前；名称元素用 name 后缀
  it('两行按数组顺序渲染且名称元素用 name 后缀', () => {
    render(<MapLayerListPage {...createLayerProps()} />);

    const rows = screen.getByTestId('map-layer-list').querySelectorAll('.emap-map-list-row');

    expect(rows).toHaveLength(2);
    expect(rows[0].getAttribute('data-test-id')).toBe('map-layer-row-layer-base');
    expect(rows[1].getAttribute('data-test-id')).toBe('map-layer-row-layer-upper');
    expect(screen.getByTestId('map-layer-name-layer-base').textContent).toContain('基础层');
    expect(screen.queryByTestId('map-layer-title-layer-base')).toBeNull();
    expect(screen.getByTestId('map-layer-row-layer-base').getAttribute('title')).toBe('基础层');
  });

  // 内置别名在行上显示中文层名，改名输入框里仍是原始别名；不改内容提交不触发回调
  it('内置别名显示中文层名且改名编辑原始别名', async () => {
    const base = createTwoLayerDocument();
    const layers = [
      { ...base.layers[0], name: 'bg' },
      { ...base.layers[1], name: 'fg' },
    ];
    const onRenameLayer = vi.fn(() => null);

    render(<MapLayerListPage {...createLayerProps({ document: { ...base, layers }, onRenameLayer })} />);

    expect(screen.getByTestId('map-layer-name-layer-base').textContent).toContain('背景层 1');
    expect(screen.getByTestId('map-layer-name-layer-upper').textContent).toContain('前景层 1');

    fireEvent.doubleClick(screen.getByTestId('map-layer-name-layer-base'));

    const input = await screen.findByTestId<HTMLInputElement>('map-layer-rename-input');

    expect(input.value).toBe('bg');

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onRenameLayer).not.toHaveBeenCalled();
    expect(screen.queryByTestId('map-layer-rename-input')).toBeNull();
  });

  // 当前层高亮；点非当前行切换，点当前行无操作
  it('当前层高亮且点击当前行无操作', () => {
    const onSelectLayer = vi.fn();

    render(<MapLayerListPage {...createLayerProps({ onSelectLayer })} />);

    expect(screen.getByTestId('map-layer-row-layer-base').classList.contains('is-current')).toBe(true);
    expect(screen.getByTestId('map-layer-row-layer-upper').classList.contains('is-current')).toBe(false);

    fireEvent.click(screen.getByTestId('map-layer-name-layer-upper'));

    expect(onSelectLayer).toHaveBeenCalledWith('layer-upper');

    fireEvent.click(screen.getByTestId('map-layer-name-layer-base'));

    expect(onSelectLayer).toHaveBeenCalledTimes(1);
  });

  // 双击标题进入内联改名；空名提交显示行内错误且输入框仍在
  it('双击标题进入改名且空名提交保持编辑态并显示错误', async () => {
    render(<MapLayerListPage {...createLayerProps()} />);

    fireEvent.doubleClick(screen.getByTestId('map-layer-name-layer-base'));

    const input = await screen.findByTestId<HTMLInputElement>('map-layer-rename-input');

    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.getByTestId('map-layer-rename-error').textContent).toContain('请输入图层名称。');
    expect(screen.queryByTestId('map-layer-rename-input')).not.toBeNull();
  });

  // 改名成功回调面板并退出编辑态；重名时保留编辑态并显示错误
  it('改名成功退出编辑态，重名保持编辑态', async () => {
    const onRenameLayer = vi.fn((layerId: string, name: string): string | null =>
      name === '上层' ? '图层名称已存在。' : null,
    );

    render(<MapLayerListPage {...createLayerProps({ onRenameLayer })} />);

    fireEvent.doubleClick(screen.getByTestId('map-layer-name-layer-base'));

    let input = await screen.findByTestId<HTMLInputElement>('map-layer-rename-input');

    fireEvent.change(input, { target: { value: '新底层' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onRenameLayer).toHaveBeenCalledWith('layer-base', '新底层');
    expect(screen.queryByTestId('map-layer-rename-input')).toBeNull();

    fireEvent.doubleClick(screen.getByTestId('map-layer-name-layer-base'));

    input = await screen.findByTestId<HTMLInputElement>('map-layer-rename-input');
    fireEvent.change(input, { target: { value: '上层' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.getByTestId('map-layer-rename-error').textContent).toContain('图层名称已存在。');
    expect(screen.queryByTestId('map-layer-rename-input')).not.toBeNull();
  });

  // 删除按钮直接上报，不弹二次确认
  it('点删除按钮直接上报要删除的图层', () => {
    const onRequestDeleteLayer = vi.fn();

    render(<MapLayerListPage {...createLayerProps({ onRequestDeleteLayer })} />);

    fireEvent.click(screen.getByTestId('map-layer-delete-layer-base'));

    expect(onRequestDeleteLayer).toHaveBeenCalledWith('layer-base');
  });

  // 页头「新增图层」只请求打开弹窗，不在页面里直接插层
  it('点新增图层只请求打开弹窗', () => {
    const onStartAddLayer = vi.fn();

    render(<MapLayerListPage {...createLayerProps({ onStartAddLayer })} />);

    fireEvent.click(screen.getByTestId('map-layer-list-add'));

    expect(onStartAddLayer).toHaveBeenCalledTimes(1);
  });
});

describe('图层页新增图层接线', () => {
  // 端到端：页头新增 → 弹窗提交 layer3 → 末尾追加、成为当前层、整列 zIndex、一条撤销可往返
  it('新增图层追加末尾并成为当前层且撤销重做可往返', async () => {
    const saveMapData = vi.fn(async (): Promise<void> => {});
    const harness = await openMapPanel(createCapabilities({ saveMapData }));
    const previousLayerId = harness.panel['store'].state.currentLayerId;

    render(createElement(harness.panel['component']));

    fireEvent.click(screen.getByTestId('map-rail-tab-layers'));
    await waitFor(() => expect(screen.getByTestId('map-layer-list-add')).not.toBeNull());

    fireEvent.click(screen.getByTestId('map-layer-list-add'));

    const input = await screen.findByTestId<HTMLInputElement>('map-layer-name');

    fireEvent.change(input, { target: { value: 'layer3' } });
    fireEvent.click(screen.getByTestId('map-layer-submit'));

    await waitFor(() =>
      expect(harness.panel['store'].state.document?.layers.map((layer) => layer.name)).toEqual([
        '基础层',
        '上层',
        'layer3',
      ]),
    );

    const added = harness.panel['store'].state.document!.layers[2];

    expect(harness.panel['store'].state.document?.layers.map((layer) => layer.zIndex)).toEqual([0, 10, 20]);
    expect(harness.panel['store'].state.currentLayerId).toBe(added.id);
    expect(saveMapData).not.toHaveBeenCalled();

    await harness.system.undoSystem.undo();

    expect(harness.panel['store'].state.document?.layers.map((layer) => layer.name)).toEqual(['基础层', '上层']);
    expect(harness.panel['store'].state.currentLayerId).toBe(previousLayerId);

    await harness.system.undoSystem.redo();

    expect(harness.panel['store'].state.document?.layers.map((layer) => layer.name)).toEqual([
      '基础层',
      '上层',
      'layer3',
    ]);
    expect(harness.panel['store'].state.currentLayerId).toBe(added.id);
  });
});

describe('图层页至少一层与事件层', () => {
  // 只剩一层时删除按钮禁用，title / aria-label 都是固定文案；两层时都可删
  it('只剩一层时删除禁用并给出原因', () => {
    const base = createTwoLayerDocument();

    render(<MapLayerListPage {...createLayerProps({ document: { ...base, layers: [base.layers[0]] } })} />);

    const button = screen.getByTestId<HTMLButtonElement>('map-layer-delete-layer-base');

    expect(button.disabled).toBe(true);
    expect(button.title).toBe('至少保留一个图层，无法删除。');
    expect(button.getAttribute('aria-label')).toBe('至少保留一个图层，无法删除。');

    cleanup();
    render(<MapLayerListPage {...createLayerProps()} />);

    expect(screen.getByTestId<HTMLButtonElement>('map-layer-delete-layer-base').disabled).toBe(false);
    expect(screen.getByTestId<HTMLButtonElement>('map-layer-delete-layer-upper').disabled).toBe(false);
  });

  // 事件层与普通层一样渲染、删除按钮可用、title 带图层名
  it('事件层照常渲染且允许删除', () => {
    const base = createTwoLayerDocument();
    const eventLayer: IMapLayer = { ...base.layers[1], id: 'layer-events', name: '事件层', isEventLayer: true };
    const document: IMapDocument = { ...base, layers: [base.layers[0], eventLayer] };

    render(<MapLayerListPage {...createLayerProps({ document })} />);

    const button = screen.getByTestId<HTMLButtonElement>('map-layer-delete-layer-events');

    expect(screen.getByTestId('map-layer-row-layer-events')).not.toBeNull();
    expect(button.disabled).toBe(false);
    expect(button.title).toBe('删除图层「事件层」');
  });
});

describe('图层页事件层动作', () => {
  // 普通层行点事件层按钮：回调收到的必须是图层标识，而不是行下标
  it('点事件层按钮把图层标识交给回调', () => {
    const onSetEventLayer = vi.fn();

    render(<MapLayerListPage {...createLayerProps({ onSetEventLayer })} />);

    fireEvent.click(screen.getByTestId('map-layer-event-layer-upper'));

    expect(onSetEventLayer).toHaveBeenCalledTimes(1);
    expect(onSetEventLayer).toHaveBeenCalledWith('layer-upper');
  });

  // 按钮可见文字逐字为「事件层」；未见选中类名是未选中，当前事件层带 is-event
  it('按钮文字是「事件层」，选中态靠 is-event 类名区分', () => {
    const base = createTwoLayerDocument();
    const layers = [base.layers[0], { ...base.layers[1], isEventLayer: true }];

    render(<MapLayerListPage {...createLayerProps({ document: { ...base, layers } })} />);

    const upper = screen.getByTestId<HTMLButtonElement>('map-layer-event-layer-upper');
    const lower = screen.getByTestId<HTMLButtonElement>('map-layer-event-layer-base');

    expect(upper.textContent).toBe('事件层');
    expect(lower.textContent).toBe('事件层');
    expect(upper.classList.contains('emap-map-list-event')).toBe(true);
    expect(upper.classList.contains('is-event')).toBe(true);
    expect(lower.classList.contains('emap-map-list-event')).toBe(true);
    expect(lower.classList.contains('is-event')).toBe(false);
    expect(upper.getAttribute('aria-pressed')).toBe('true');
    expect(upper.getAttribute('aria-label')).toBe('取消事件层');
    expect(lower.getAttribute('aria-pressed')).toBe('false');
    expect(lower.getAttribute('aria-label')).toBe('设为事件层');
  });

  // 行禁用时事件层按钮同步禁用，可见文字与本体类名仍在，可访问名不变
  it('行禁用时事件层按钮同步禁用且文字保留', () => {
    render(
      <MapListRow
        id="layer-base"
        title="基础层"
        current={false}
        editing={false}
        disabled
        testIdPrefix="map-layer"
        nameTestId
        eventLayer={false}
        onSetEventLayer={vi.fn()}
        onActivate={vi.fn()}
        onStartRename={vi.fn()}
        onRequestDelete={vi.fn()}
      />,
    );

    const button = screen.getByTestId<HTMLButtonElement>('map-layer-event-layer-base');

    expect(button.disabled).toBe(true);
    expect(button.textContent).toBe('事件层');
    expect(button.classList.contains('emap-map-list-event')).toBe(true);
    expect(button.getAttribute('aria-label')).toBe('设为事件层');
  });

  // 长图层名不让同一行的拖拽手柄、事件层、改名、删除被换成第二行
  it('长图层名下同一行控件仍在', () => {
    const base = createTwoLayerDocument();
    const longName = '这是一个特别特别长的图层名称用来检查同一行控件不被挤散';
    const layers = [{ ...base.layers[0], name: longName }, base.layers[1]];

    render(<MapLayerListPage {...createLayerProps({ document: { ...base, layers } })} />);

    const row = screen.getByTestId('map-layer-row-layer-base');

    expect(row.querySelector('[data-test-id="map-layer-drag-layer-base"]')).not.toBeNull();
    expect(row.querySelector('[data-test-id="map-layer-name-layer-base"]')).not.toBeNull();
    expect(row.querySelector('[data-test-id="map-layer-event-layer-base"]')).not.toBeNull();
    expect(row.querySelector('[data-test-id="map-layer-rename-layer-base"]')).not.toBeNull();
    expect(row.querySelector('[data-test-id="map-layer-delete-layer-base"]')).not.toBeNull();
  });
});

describe('地图页不显示事件层按钮', () => {
  // 地图页从不传 onSetEventLayer，因此整行没有事件层按钮
  it('地图页的行没有事件层按钮', () => {
    render(
      <MapListPage
        status={MapPanelStatus.Ready}
        summaries={[{ id: 'm1', title: '地图一' }]}
        missingIds={[]}
        currentMapId="m1"
        canCreateMap
        canRename
        canReorder
        canDelete
        onCreate={vi.fn()}
        onSelectMap={vi.fn()}
        onRenameMap={vi.fn(() => null)}
        onReorderMaps={vi.fn()}
        onRequestDelete={vi.fn()}
        onRetryList={vi.fn()}
      />,
    );

    expect(screen.queryByTestId('map-list-event-m1')).toBeNull();
  });
});

describe('图层页空态', () => {
  // 未打开地图：整块空态 + 新增禁用与固定文案
  it('未打开地图显示空态且新增禁用', () => {
    render(<MapLayerListPage {...createLayerProps({ document: undefined })} />);

    const button = screen.getByTestId<HTMLButtonElement>('map-layer-list-add');

    expect(screen.getByTestId('map-layer-no-map')).not.toBeNull();
    expect(screen.getByText('尚未打开地图')).not.toBeNull();
    expect(screen.getByText('打开一张地图后，这里会列出它的图层。')).not.toBeNull();
    expect(screen.queryByTestId('map-layer-list')).toBeNull();
    expect(button.disabled).toBe(true);
    expect(button.title).toBe('打开一张地图后才能新增图层。');
    expect(button.getAttribute('aria-label')).toBe('打开一张地图后才能新增图层。');
  });

  // 已打开但零图层：显示空态，新增仍可用
  it('零图层显示空态且新增仍可用', () => {
    render(<MapLayerListPage {...createLayerProps({ document: { ...createTwoLayerDocument(), layers: [] } })} />);

    expect(screen.getByTestId('map-layer-empty')).not.toBeNull();
    expect(screen.getByText('该地图没有图层')).not.toBeNull();
    expect(screen.getByTestId<HTMLButtonElement>('map-layer-list-add').disabled).toBe(false);
  });
});

describe('图层页挂进 MapRail 与排序接线', () => {
  // 面板视图在图层页渲染页面根，并把键盘排序交给面板按 from 取出图层再移动
  it('图层页挂在 MapRail 且手柄键盘排序先换下标再移动', async () => {
    const harness = await openMapPanel(createCapabilities());

    render(createElement(harness.panel['component']));

    fireEvent.click(screen.getByTestId('map-rail-tab-layers'));

    await waitFor(() => expect(screen.getByTestId('map-rail-page-layers')).not.toBeNull());

    fireEvent.keyDown(screen.getByTestId('map-layer-drag-layer-base'), { key: 'ArrowDown' });

    await waitFor(() =>
      expect(harness.panel['store'].state.document?.layers.map((layer) => layer.id)).toEqual([
        'layer-upper',
        'layer-base',
      ]),
    );
  });
});
