import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { Store } from '@tanstack/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTableTree } from '../../shared/schemaForm/model/traversal';
import { TablePanelStatus } from '../../shared/schemaForm/components/TableGrid';
import { ITableSchemaNode } from '../../shared/schemaForm/types';
import { IMapPanelViewProps, MapPanelView } from '../components/MapPanelView';
import {
  MAP_RAIL_WIDTH_DEFAULT,
  MAP_VIEWPORT_DEFAULT_COLUMNS,
  MAP_VIEWPORT_DEFAULT_ROWS,
  MAP_ZOOM_DEFAULT,
} from '../constants';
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
import { createMapDocument } from './fixtures';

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
    summaries: [{ id: 'map-sample', name: '样例地图' }],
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
    propertiesOpen: false,
    propertiesStatus: TablePanelStatus.NoTarget,
    propertyRows: [],
    passMarks: [],
    aboveLayerOpacity: 0.3,
    passabilityVisible: false,
    bigMap: false,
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

beforeEach(() => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1200 });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('左侧栏外壳', () => {
  // 默认展开、默认页是属性页；三个入口都有中文可访问名
  it('默认展开且默认页是属性页', () => {
    const store = new Store<IMapPanelViewState>(createViewState());

    render(<MapPanelView {...createViewProps(store)} />);

    expect(screen.getByTestId('map-rail')).not.toBeNull();
    expect(screen.getByTestId('map-rail-bar')).not.toBeNull();
    expect(screen.getByTestId('map-rail-panel')).not.toBeNull();
    expect(screen.getByTestId('map-rail-tab-properties').getAttribute('aria-label')).toBe('属性');
    expect(screen.getByTestId('map-rail-tab-maps').getAttribute('aria-label')).toBe('地图');
    expect(screen.getByTestId('map-rail-tab-layers').getAttribute('aria-label')).toBe('图层');
    expect(screen.getByTestId('map-rail-tab-properties').getAttribute('aria-current')).toBe('page');
    expect(screen.getByTestId('map-rail-tab-maps').getAttribute('aria-current')).toBeNull();
    expect(screen.getByTestId('map-rail-page-properties')).not.toBeNull();
    expect(screen.getByText('属性')).not.toBeNull();
    expect(document.querySelectorAll('.emap-rail-header')).toHaveLength(1);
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
    const store = new Store<IMapPanelViewState>(
      createViewState({ propertiesStatus: TablePanelStatus.Loading }),
    );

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
    const store = new Store<IMapPanelViewState>(
      createViewState({ propertiesStatus: TablePanelStatus.NoTarget }),
    );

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
