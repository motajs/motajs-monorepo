import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Store } from '@tanstack/store';
import { EditorCore, IEditorPanel, IEditorPanelFactoryParam } from '@motajs/editor-core';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMapPanelType, MAP_PANEL_TYPE_ID, MapPanel } from '..';
import { buildTableTree } from '../../shared/schemaForm/model/traversal';
import { TablePanelStatus } from '../../shared/schemaForm/components/TableGrid';
import { ITableSchemaNode } from '../../shared/schemaForm/types';
import { IMapPanelViewProps, MapPanelView } from '../components/MapPanelView';
import { IMapRailProps, MapRail } from '../components/MapRail';
import {
  MAP_LAYOUT_PREFS_PATH,
  MAP_RAIL_WIDTH_DEFAULT,
  MAP_RAIL_WIDTH_MAX,
  MAP_RAIL_WIDTH_MIN,
  MAP_VIEWPORT_DEFAULT_COLUMNS,
  MAP_VIEWPORT_DEFAULT_ROWS,
  MAP_ZOOM_DEFAULT,
} from '../constants';
import { resolveMapLayout } from '../model/layout';
import {
  IMapPanelViewState,
  IMapRenderModel,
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
import mapCss from '../map.css?inline';

vi.mock('../components/MapSurface', async () => {
  const { createElement: createMockElement } = await import('react');

  return {
    MapSurface: (props: IMapSurfaceStubProps) =>
      createMockElement('div', {
        'data-test-id': 'map-surface-stub',
        'data-cell-width': String(props.model.cellWidth),
        'data-render-scale': String(props.model.renderScale),
      }),
  };
});

configure({ testIdAttribute: 'data-test-id' });

// 左侧栏外壳测试：结构、默认页、折叠不挂载、入口禁用与属性页四态。
// 地图 / 图层两页的页面根由 Plan 06 / 08 提供，本文件只覆盖属性页与外壳本身。

interface IMapSurfaceStubProps {
  /** 这一帧的渲染模型 */
  readonly model: IMapRenderModel;
}

const PROPERTY_SCHEMA: ITableSchemaNode = {
  type: 'object',
  properties: { name: { type: 'string' }, level: { type: 'number' } },
};

/**
 * 造一份面板视图状态，可按用例覆盖个别字段
 * @param overrides 覆盖的字段
 * @returns 面板视图状态
 */
function createViewState(overrides: Partial<IMapPanelViewState> = {}): IMapPanelViewState {
  return {
    status: MapPanelStatus.Ready,
    summaries: [{ id: 'map-sample', title: '样例地图' }],
    missingMapIds: [],
    document: createMapDocument(),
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
    railPage: MapRailPage.Properties,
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
    onPaintCell: vi.fn(),
    onSave: vi.fn(),
    onRetry: vi.fn(),
    canOpenProperties: true,
    ...overrides,
  };
}

/**
 * 造一份侧栏 props，可按用例覆盖个别字段
 * @param overrides 覆盖的 props
 * @returns 侧栏 props
 */
function createRailProps(overrides: Partial<IMapRailProps> = {}): IMapRailProps {
  return {
    page: MapRailPage.Properties,
    collapsed: false,
    width: MAP_RAIL_WIDTH_DEFAULT,
    canOpenProperties: true,
    content: null,
    onSelectPage: vi.fn(),
    onCollapse: vi.fn(),
    onWidthChange: vi.fn(),
    onWidthCommit: vi.fn(),
    ...overrides,
  };
}

/**
 * 取 CSS 里某条规则的声明体（不含选择器与花括号）
 * @param css 整份样式文本
 * @param selector 选择器（含末尾空格与左花括号）
 * @returns 声明体；找不到时为 undefined
 */
function ruleBody(css: string, selector: string): string | undefined {
  const start = css.indexOf(selector);

  if (start === -1) return undefined;

  const open = css.indexOf('{', start);
  const end = css.indexOf('}', open);

  if (open === -1 || end === -1) return undefined;

  return css.slice(open, end);
}

/**
 * 从 CSS 读图标条宽度，测试不另抄一份 40；期望偏移由这个解析值算出，生产常量与 CSS 一旦不一致，实际宽度就会与期望差一个图标条宽，用例因此变红
 * @returns `.emap-rail-bar` 声明体里的宽度（像素）；找不到时为 0
 */
function readRailBarWidth(): number {
  const body = ruleBody(mapCss, '.emap-rail-bar {');

  if (body === undefined) return 0;

  const match = /width:\s*(\d+)px/.exec(body);

  return match === null ? 0 : Number(match[1]);
}

/**
 * 让元素量到一个固定宽度，模拟真实外壳决定的可用宽度
 * @param width 可用宽度（像素）
 */
function stubElementWidth(width: number): void {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    width,
    height: 0,
    top: 0,
    left: 0,
    right: width,
    bottom: 0,
    toJSON: (): Record<string, never> => ({}),
  });
}

beforeEach(() => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1200 });
  // jsdom 没有 PointerEvent：用 MouseEvent 顶上，测试才能带 clientX 触发拖动
  Object.defineProperty(window, 'PointerEvent', { configurable: true, writable: true, value: MouseEvent });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('左侧栏外壳', () => {
  // 默认展开、默认页是属性页；三个入口都有中文可访问名
  it('默认展开且默认页是属性页', () => {
    const store = new Store<IMapPanelViewState>(createViewState());

    const { container } = render(<MapPanelView {...createViewProps(store)} />);

    expect(screen.getByTestId('map-rail')).not.toBeNull();
    expect(screen.getByTestId('map-rail-bar')).not.toBeNull();
    expect(screen.getByTestId('map-rail-panel')).not.toBeNull();
    expect(screen.getByTestId('map-rail-tab-properties').getAttribute('aria-label')).toBe('属性');
    expect(screen.getByTestId('map-rail-tab-maps').getAttribute('aria-label')).toBe('地图');
    expect(screen.getByTestId('map-rail-tab-layers').getAttribute('aria-label')).toBe('图层');
    expect(screen.getByTestId('map-rail-tab-properties').getAttribute('aria-current')).toBe('page');
    expect(screen.getByTestId('map-rail-tab-maps').getAttribute('aria-current')).toBeNull();
    expect(screen.getByTestId('map-rail-tab-properties').classList.contains('is-current')).toBe(true);
    expect(screen.getByTestId('map-rail-tab-maps').classList.contains('is-current')).toBe(false);
    expect(screen.getByTestId('map-rail-tab-layers').classList.contains('is-current')).toBe(false);
    expect(screen.getByTestId('map-rail-bar').querySelectorAll('.emap-rail-tab.is-current')).toHaveLength(1);
    expect(screen.getByTestId('map-rail-page-properties')).not.toBeNull();
    expect(screen.getByText('属性')).not.toBeNull();
    expect(container.ownerDocument.querySelectorAll('.emap-rail-header')).toHaveLength(1);
  });

  // 点入口只上报；当前页标记由外部 page 决定，组件不持本地状态
  it('点地图入口只上报并在 rerender 后切换当前页标记', () => {
    const onSelectRailPage = vi.fn();
    const store = new Store<IMapPanelViewState>(createViewState());

    render(<MapPanelView {...createViewProps(store, { onSelectRailPage })} />);

    fireEvent.click(screen.getByTestId('map-rail-tab-maps'));

    expect(onSelectRailPage).toHaveBeenCalledTimes(1);
    expect(onSelectRailPage).toHaveBeenCalledWith(MapRailPage.Maps);
    expect(screen.getByTestId('map-rail-tab-properties').getAttribute('aria-current')).toBe('page');

    act(() => {
      store.setState({ ...store.state, railPage: MapRailPage.Maps });
    });

    expect(screen.getByTestId('map-rail-tab-maps').getAttribute('aria-current')).toBe('page');
    expect(screen.getByTestId('map-rail-tab-properties').getAttribute('aria-current')).toBeNull();
    expect(screen.queryByTestId('map-rail-page-properties')).toBeNull();
  });

  // 折叠时内容面板整块不挂载，图标条与三个入口仍在
  it('折叠时面板与收起按钮消失而图标条仍在', () => {
    const store = new Store<IMapPanelViewState>(createViewState({ railCollapsed: true }));

    render(<MapPanelView {...createViewProps(store)} />);

    expect(screen.queryByTestId('map-rail-panel')).toBeNull();
    expect(screen.queryByTestId('map-rail-collapse')).toBeNull();
    expect(screen.getByTestId('map-rail-bar')).not.toBeNull();
    expect(screen.getByTestId('map-rail-tab-properties')).not.toBeNull();
    expect(screen.getByTestId('map-rail-tab-maps')).not.toBeNull();
    expect(screen.getByTestId('map-rail-tab-layers')).not.toBeNull();
  });

  // 折叠时没有页面在显示，图标条不得伪装当前页
  it('折叠时三个入口都不标记当前页', () => {
    const store = new Store<IMapPanelViewState>(createViewState({ railCollapsed: true }));

    render(<MapPanelView {...createViewProps(store)} />);

    for (const testId of ['map-rail-tab-properties', 'map-rail-tab-maps', 'map-rail-tab-layers']) {
      expect(screen.getByTestId(testId).getAttribute('aria-current')).toBeNull();
      expect(screen.getByTestId(testId).classList.contains('is-current')).toBe(false);
    }

    expect(screen.getByTestId('map-rail-bar').querySelectorAll('.emap-rail-tab.is-current')).toHaveLength(0);
  });

  // 折叠时点入口会展开并切到该页：记住的页面不被折叠清空
  it('折叠时点入口会展开并切到该页', () => {
    const store = new Store<IMapPanelViewState>(createViewState({ railCollapsed: true }));

    render(<MapPanelView {...createViewProps(store)} />);

    fireEvent.click(screen.getByTestId('map-rail-tab-maps'));

    expect(store.state.railCollapsed).toBe(false);
    expect(store.state.railPage).toBe(MapRailPage.Maps);
    expect(screen.getByTestId('map-rail-panel')).not.toBeNull();
    expect(screen.getByTestId('map-rail-tab-maps').getAttribute('aria-current')).toBe('page');
    expect(screen.getByTestId('map-rail-tab-maps').classList.contains('is-current')).toBe(true);
    expect(screen.getByTestId('map-rail-tab-properties').getAttribute('aria-current')).toBeNull();
  });

  // 属性能力未注入：属性入口禁用并给出固定原因
  it('属性入口在能力缺失时禁用并给出原因', () => {
    const store = new Store<IMapPanelViewState>(createViewState());

    render(<MapPanelView {...createViewProps(store, { canOpenProperties: false })} />);

    const button = screen.getByTestId<HTMLButtonElement>('map-rail-tab-properties');

    expect(button.disabled).toBe(true);
    expect(button.title).toBe('当前项目未提供地图属性配置。');
  });
});

describe('属性页四态', () => {
  // 加载中：转圈 + 「正在加载地图属性…」
  it('加载中显示正在加载地图属性…', () => {
    const store = new Store<IMapPanelViewState>(createViewState({ propertiesStatus: TablePanelStatus.Loading }));

    render(<MapPanelView {...createViewProps(store)} />);

    expect(screen.getByTestId('map-rail-properties-loading')).not.toBeNull();
    expect(screen.getByText('正在加载地图属性…')).not.toBeNull();
  });

  // 失败：破坏性标题 + 说明 + 重试，重试交回面板
  it('加载失败显示两句错误且重试可用', () => {
    const onPropertiesRetry = vi.fn();
    const store = new Store<IMapPanelViewState>(
      createViewState({ propertiesStatus: TablePanelStatus.Error, propertiesError: '属性文件损坏' }),
    );

    render(<MapPanelView {...createViewProps(store, { onPropertiesRetry })} />);

    expect(screen.getByTestId('map-rail-properties-error')).not.toBeNull();
    expect(screen.getByText('地图属性加载失败')).not.toBeNull();
    expect(screen.getByText('请稍后重试。')).not.toBeNull();

    fireEvent.click(within(screen.getByTestId('map-rail-properties-error')).getByText('重试'));

    expect(onPropertiesRetry).toHaveBeenCalledTimes(1);
  });

  // 未打开地图：整块空态，不是空白表单
  it('未打开地图时显示整块空态', () => {
    const store = new Store<IMapPanelViewState>(createViewState({ propertiesStatus: TablePanelStatus.NoTarget }));

    render(<MapPanelView {...createViewProps(store)} />);

    expect(screen.getByText('尚未打开地图')).not.toBeNull();
    expect(screen.getByText('打开一张地图后，这里会显示它的属性。')).not.toBeNull();
    expect(screen.queryByTestId('table-input-name')).toBeNull();
  });

  // 就绪：复用 TableGrid 表单模式，字段行真的渲染出来
  it('就绪时渲染属性表单字段', () => {
    const rows = buildTableTree(PROPERTY_SCHEMA, { name: 'a', level: 1 });
    const store = new Store<IMapPanelViewState>(
      createViewState({ propertiesStatus: TablePanelStatus.Ready, propertyRows: rows }),
    );

    render(<MapPanelView {...createViewProps(store)} />);

    expect(screen.getByTestId('map-rail-properties')).not.toBeNull();
    expect(screen.getByTestId('table-input-name')).not.toBeNull();
    expect(screen.getByTestId('table-input-level')).not.toBeNull();
  });
});

describe('左侧栏折叠与缩放', () => {
  // 折叠后焦点回到当前页入口，不落到 body
  it('折叠后焦点回到当前页入口', () => {
    const store = new Store<IMapPanelViewState>(createViewState());
    const onCollapseRail = (): void => {
      store.setState({ ...store.state, railCollapsed: true });
    };

    render(<MapPanelView {...createViewProps(store, { onCollapseRail })} />);

    act(() => {
      fireEvent.click(screen.getByTestId('map-rail-collapse'));
    });

    expect(screen.queryByTestId('map-rail-panel')).toBeNull();
    const propertiesTab = screen.getByTestId('map-rail-tab-properties');
    expect(propertiesTab.ownerDocument.activeElement).toBe(propertiesTab);
    expect(propertiesTab.ownerDocument.activeElement).not.toBe(propertiesTab.ownerDocument.body);
    // 折叠后按钮不再高亮，但焦点仍回到记住的那一页入口
    expect(screen.getByTestId('map-rail-tab-properties').classList.contains('is-current')).toBe(false);
    expect(screen.getByTestId('map-rail-bar').querySelectorAll('.emap-rail-tab.is-current')).toHaveLength(0);
  });

  // 展开时可用宽度扣掉图标条 + 面板 + 面板边框，折叠时只扣图标条
  it('展开时扣除图标条与面板、折叠时只扣图标条', () => {
    stubElementWidth(1200);

    const expandedStore = new Store<IMapPanelViewState>(createViewState());
    const expanded = render(<MapPanelView {...createViewProps(expandedStore)} />);
    const expandedExpected = resolveMapLayout({
      zoom: 1,
      availableWidth: 1200 - (readRailBarWidth() + MAP_RAIL_WIDTH_DEFAULT + 1),
    }).paletteWidth;

    expect(screen.getByTestId('map-sidebar').style.width).toBe(`${expandedExpected}px`);

    expanded.unmount();

    const collapsedStore = new Store<IMapPanelViewState>(createViewState({ railCollapsed: true }));

    render(<MapPanelView {...createViewProps(collapsedStore)} />);

    const collapsedExpected = resolveMapLayout({ zoom: 1, availableWidth: 1200 - readRailBarWidth() }).paletteWidth;

    expect(screen.getByTestId('map-sidebar').style.width).toBe(`${collapsedExpected}px`);
  });

  // 窄布局：图标条转成顶部横带，横向不占宽，不该给出任何按减法算出的素材区宽度
  it('窄布局时不扣侧栏宽度', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 800 });

    const store = new Store<IMapPanelViewState>(createViewState());

    render(<MapPanelView {...createViewProps(store)} />);

    expect(screen.getByTestId('map-panel').className).toContain('is-narrow');
    expect(screen.getByTestId('map-sidebar').style.width).toBe('');
  });

  // 手柄是真实可聚焦元素，带分隔条语义与 240–480 的数值范围
  it('缩放手柄带分隔条语义与数值范围', () => {
    render(<MapRail {...createRailProps({ width: 320 })} />);

    const handle = screen.getByTestId('map-rail-resize');

    expect(handle.getAttribute('role')).toBe('separator');
    expect(handle.getAttribute('aria-orientation')).toBe('vertical');
    expect(handle.getAttribute('aria-label')).toBe('调整侧栏宽度');
    expect(handle.getAttribute('aria-valuenow')).toBe('320');
    expect(handle.getAttribute('aria-valuemin')).toBe(String(MAP_RAIL_WIDTH_MIN));
    expect(handle.getAttribute('aria-valuemax')).toBe(String(MAP_RAIL_WIDTH_MAX));
    expect(handle.getAttribute('tabindex')).toBe('0');
  });

  // 键盘左右方向键每次 ±8px，并在每次调整时提交一次
  it('键盘左右方向键每次步进 8px 并提交', () => {
    const onWidthCommit = vi.fn();

    render(<MapRail {...createRailProps({ width: 320, onWidthCommit })} />);

    const handle = screen.getByTestId('map-rail-resize');

    fireEvent.keyDown(handle, { key: 'ArrowRight' });

    expect(onWidthCommit).toHaveBeenLastCalledWith(328);

    fireEvent.keyDown(handle, { key: 'ArrowLeft' });

    expect(onWidthCommit).toHaveBeenLastCalledWith(312);
  });

  // 键盘到边界后保持 240 / 480，不越界
  it('键盘调整在边界处夹取', () => {
    const onWidthCommit = vi.fn();
    const { rerender } = render(<MapRail {...createRailProps({ width: MAP_RAIL_WIDTH_MAX, onWidthCommit })} />);

    fireEvent.keyDown(screen.getByTestId('map-rail-resize'), { key: 'ArrowRight' });

    expect(onWidthCommit).toHaveBeenLastCalledWith(MAP_RAIL_WIDTH_MAX);

    rerender(<MapRail {...createRailProps({ width: MAP_RAIL_WIDTH_MIN, onWidthCommit })} />);

    fireEvent.keyDown(screen.getByTestId('map-rail-resize'), { key: 'ArrowLeft' });

    expect(onWidthCommit).toHaveBeenLastCalledWith(MAP_RAIL_WIDTH_MIN);
  });

  // 指针拖动实时预览，松手只写一次偏好
  it('指针拖动实时预览且松手只提交一次', () => {
    const onWidthChange = vi.fn();
    const onWidthCommit = vi.fn();

    render(<MapRail {...createRailProps({ width: 320, onWidthChange, onWidthCommit })} />);

    const handle = screen.getByTestId('map-rail-resize');

    fireEvent.pointerDown(handle, { clientX: 320, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 350, pointerId: 1 });

    expect(onWidthChange).toHaveBeenCalledTimes(1);
    expect(onWidthChange).toHaveBeenLastCalledWith(350);
    expect(onWidthCommit).not.toHaveBeenCalled();

    fireEvent.pointerUp(handle, { clientX: 360, pointerId: 1 });

    expect(onWidthCommit).toHaveBeenCalledTimes(1);
    expect(onWidthCommit).toHaveBeenLastCalledWith(360);
  });

  // 折叠时手柄不存在
  it('折叠时缩放手柄不存在', () => {
    render(<MapRail {...createRailProps({ collapsed: true })} />);

    expect(screen.queryByTestId('map-rail-resize')).toBeNull();
  });

  // 窄布局：图标条转横排、面板通栏限高；既有素材区 40% 规则不动
  it('窄布局规则把图标条转成 40px 横排且不改素材区规则', () => {
    const rail = ruleBody(mapCss, '.emap-panel.is-narrow .emap-rail {');
    const bar = ruleBody(mapCss, '.emap-panel.is-narrow .emap-rail-bar {');
    const side = ruleBody(mapCss, '.emap-panel.is-narrow .emap-side {');

    expect(rail).toContain('flex-direction: column');
    expect(bar).toContain('flex-direction: row');
    expect(bar).toContain('height: 40px');
    expect(side).toContain('max-height: 40%');
  });
});

describe('��??�^�^?�ʔ�?', () => {
  // ��??�_���������F�ʔW?��ؓ�����?�i�ʔ�?�C�s�������{�n store�j
  it('��??�_���������W?������?', async () => {
    const fs = new FakeFileSystem();

    fs.seed(MAP_LAYOUT_PREFS_PATH, '{"railCollapsed":true}');

    const system = await createMapHarness(fs);
    const panels: MapPanel[] = [];
    const type = createMapPanelType({
      listMaps: async () => ({ summaries: [{ id: 'm1', title: '�n?��' }], missingIds: [] }),
      openMap: async (mapId: string) => createMapDocument({ id: mapId, title: mapId }),
      saveMapData: async (): Promise<void> => {},
      propertiesSchema: PROPERTY_SCHEMA,
      readProperties: async (): Promise<Record<string, unknown>> => ({ name: 'a', level: 1 }),
    });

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

    render(createElement(panel.render()));

    expect(screen.queryByTestId('map-rail-panel')).toBeNull();

    fireEvent.click(screen.getByTestId('map-rail-tab-properties'));

    await waitFor(() => expect(screen.getByTestId('map-rail-panel')).not.toBeNull());

    expect(screen.getByTestId('map-rail-page-properties')).not.toBeNull();
    expect(panel['store'].state.railCollapsed).toBe(false);
  });
});
