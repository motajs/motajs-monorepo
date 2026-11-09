import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Store } from '@tanstack/store';
import { EditorCore, IEditorPanel, IEditorPanelFactoryParam } from '@motajs/editor-core';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMapPanelType, MAP_PANEL_TYPE_ID, MapPanel } from '..';
import { buildTableTree } from '../../shared/schemaForm/model/traversal';
import { TablePanelStatus } from '../../shared/schemaForm/components/TableGrid';
import { ITableSchemaNode } from '../../shared/schemaForm/types';
import { MapPanelView, IMapPanelViewProps } from '../components/MapPanelView';
import { MapStatusBar } from '../components/MapStatusBar';
import { MapToolbar, IMapToolbarProps } from '../components/MapToolbar';
import {
  MAP_RAIL_WIDTH_DEFAULT,
  MAP_VIEWPORT_DEFAULT_COLUMNS,
  MAP_VIEWPORT_DEFAULT_ROWS,
  MAP_ZOOM_DEFAULT,
} from '../constants';
import {
  IMapDocument,
  IMapEditorCapabilities,
  IMapPanelViewState,
  IMapRenderModel,
  IMapSummary,
  MapBottomTab,
  MapBrushMode,
  MapDialogKind,
  MapImageStatus,
  MapPanelStatus,
  MapPaletteKind,
  MapRailPage,
  MapTileCategory,
} from '../types';
import mapCss from '../map.css?inline';
import { createMapDocument, createMapHarness, FakeFileSystem } from './fixtures';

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

// 工具栏 / 状态条 / 视图装配测试：工具栏与状态条按受控 props 直接渲染；
// 弹窗、抽屉与属性入口经面板视图装配，必要时由真实面板实例驱动。

interface IMapSurfaceStubProps {
  /** 这一帧的渲染模型 */
  readonly model: IMapRenderModel;
}

const PROPERTY_SCHEMA: ITableSchemaNode = {
  type: 'object',
  properties: { name: { type: 'string' } },
};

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
 * 造一份工具栏的完整 props，可按用例覆盖个别字段
 * @param overrides 覆盖的 props
 * @returns 工具栏 props
 */
function createToolbarProps(overrides: Partial<IMapToolbarProps> = {}): IMapToolbarProps {
  const document = createMapDocument();

  return {
    status: MapPanelStatus.Ready,
    mapSummaries: [
      { id: 'm1', title: '地图一' },
      { id: 'm2', title: '地图二' },
    ],
    currentMapId: 'm1',
    canCreateMap: true,
    unsaved: false,
    saving: false,
    onSelectMap: vi.fn(),
    onOpenCreate: vi.fn(),
    onSave: vi.fn(),
    onRetry: vi.fn(),
    showEditRow: true,
    layers: document.layers,
    currentLayerId: 'layer-base',
    brushMode: MapBrushMode.Line,
    passabilityVisible: false,
    bigMap: false,
    hideLowerLayers: false,
    onSelectLayer: vi.fn(),
    onOpenAddLayer: vi.fn(),
    aboveLayerOpacity: 0.3,
    onAboveLayerOpacityChange: vi.fn(),
    onToggleHideLowerLayers: vi.fn(),
    onSelectBrushMode: vi.fn(),
    onTogglePassability: vi.fn(),
    onToggleBigMap: vi.fn(),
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
    summaries: [
      { id: 'map-sample', title: '样例地图' },
      { id: 'm2', title: '地图二' },
    ],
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
    ...overrides,
  };
}

/**
 * 把弹窗开关写回订阅源，模拟面板的 `openDialog` / `closeDialog`
 * @param store 视图状态订阅源
 * @param kind 目标弹窗
 */
function setDialog(store: Store<IMapPanelViewState>, kind: MapDialogKind): void {
  store.setState({ ...store.state, dialog: kind });
}

beforeEach(() => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1200 });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('地图工具栏', () => {
  // 加载中：编辑控件全部禁用，地图切换与重试仍可用
  it('加载中编辑控件禁用且切换与重试可用', () => {
    render(<MapToolbar {...createToolbarProps({ status: MapPanelStatus.Loading })} />);

    expect(screen.getByTestId<HTMLButtonElement>('map-new').disabled).toBe(true);
    expect(screen.getByTestId<HTMLButtonElement>('map-layer-add').disabled).toBe(true);
    expect(screen.getByTestId('map-layer-mode').getAttribute('data-disabled')).toBe('true');
    expect(screen.getByTestId('map-brush-mode').getAttribute('data-disabled')).toBe('true');
    expect(screen.getByTestId('map-passability').querySelector('button')?.disabled).toBe(true);
    expect(screen.getByTestId<HTMLButtonElement>('map-bigmap').disabled).toBe(true);
    expect(screen.getByTestId<HTMLButtonElement>('map-save').disabled).toBe(true);
    expect(screen.getByTestId('map-select').getAttribute('data-disabled')).toBe('false');
    expect(screen.getByTestId<HTMLButtonElement>('map-toolbar-retry').disabled).toBe(false);
  });

  // 失败态：编辑控件禁用，只保留地图切换与重试可用
  it('失败态只有切换与重试可用', () => {
    render(<MapToolbar {...createToolbarProps({ status: MapPanelStatus.Error })} />);

    expect(screen.getByTestId<HTMLButtonElement>('map-new').disabled).toBe(true);
    expect(screen.getByTestId<HTMLButtonElement>('map-layer-add').disabled).toBe(true);
    expect(screen.getByTestId('map-brush-mode').getAttribute('data-disabled')).toBe('true');
    expect(screen.getByTestId<HTMLButtonElement>('map-bigmap').disabled).toBe(true);
    expect(screen.getByTestId<HTMLButtonElement>('map-save').disabled).toBe(true);
    expect(screen.getByTestId('map-select').getAttribute('data-disabled')).toBe('false');
    expect(screen.getByTestId<HTMLButtonElement>('map-toolbar-retry').disabled).toBe(false);
  });

  // 就绪且干净：保存禁用，不显示「未保存」
  it('就绪且干净时保存禁用且无未保存标记', () => {
    render(<MapToolbar {...createToolbarProps()} />);

    expect(screen.getByTestId<HTMLButtonElement>('map-save').disabled).toBe(true);
    expect(screen.queryByTestId('map-unsaved')).toBeNull();
  });

  // 就绪且有改动：保存可用并出现「未保存」
  it('就绪且脏时保存可用并出现未保存标记', () => {
    render(<MapToolbar {...createToolbarProps({ unsaved: true })} />);

    expect(screen.getByTestId<HTMLButtonElement>('map-save').disabled).toBe(false);
    expect(screen.getByTestId('map-unsaved').textContent).toBe('未保存');
  });

  // 窄于 900px 时出现「视图」下拉，宽屏时不出现
  it('窄宽度出现视图下拉而宽屏不出现', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 800 });
    render(<MapToolbar {...createToolbarProps()} />);

    expect(screen.queryByTestId('map-view-menu')).not.toBeNull();

    cleanup();
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1200 });
    render(<MapToolbar {...createToolbarProps()} />);

    expect(screen.queryByTestId('map-view-menu')).toBeNull();
    expect(screen.queryByTestId('map-bigmap')).not.toBeNull();
  });

  // 选中值显示 title + floorId，title 属性是完整串（旧 .emap-toolbar-map-name 断言已迁到新锚点）
  it('选中值同时显示 title 与 floorId，title 等于完整串', () => {
    const longName = '这是一张名字非常非常长以至于必须省略显示的地图';

    render(
      <MapToolbar
        {...createToolbarProps({
          mapSummaries: [{ id: 'm-long', title: longName }],
          currentMapId: 'm-long',
        })}
      />,
    );

    const label = screen.getByTestId('map-toolbar-select-label');

    expect(label.textContent).toContain(longName);
    expect(label.textContent).toContain('m-long');
    expect(label.getAttribute('title')).toBe(`${longName}（m-long）`);
  });

  // 下拉选项同样显示两段文本，title 为「{title}（{floorId}）」；选项只在展开时渲染
  it('展开下拉后选项同时显示 title 与 floorId', async () => {
    render(<MapToolbar {...createToolbarProps()} />);

    fireEvent.mouseDown(screen.getByTestId('map-select').querySelector('.ant-select-content') as Element);

    const option = await screen.findByTestId('map-toolbar-option-m1');

    expect(option.textContent).toContain('地图一');
    expect(option.textContent).toContain('m1');
    expect(option.getAttribute('title')).toBe('地图一（m1）');
    expect(screen.getByTestId('map-toolbar-option-m2').getAttribute('title')).toBe('地图二（m2）');
  });

  // 搜索同时匹配显示名与 floorId
  it('搜索同时匹配 title 与 floorId', async () => {
    render(<MapToolbar {...createToolbarProps()} />);

    const select = screen.getByTestId('map-select');

    fireEvent.mouseDown(select.querySelector('.ant-select-content') as Element);

    const input = select.querySelector('input') as HTMLInputElement;

    fireEvent.change(input, { target: { value: 'm2' } });

    await waitFor(() => expect(screen.queryByTestId('map-toolbar-option-m1')).toBeNull());
    expect(screen.getByTestId('map-toolbar-option-m2')).not.toBeNull();

    fireEvent.change(input, { target: { value: '地图一' } });

    await waitFor(() => expect(screen.queryByTestId('map-toolbar-option-m2')).toBeNull());
    expect(screen.getByTestId('map-toolbar-option-m1')).not.toBeNull();
  });

  // 图层切换条顺序 = 数组顺序（底层在前），不排序、不反转
  it('图层切换条按数组顺序排列', () => {
    render(<MapToolbar {...createToolbarProps()} />);

    const labels = Array.from(screen.getByTestId('map-layer-mode').querySelectorAll('.ant-segmented-item-label')).map(
      (element) => element.textContent,
    );

    expect(labels).toEqual(['基础层', '上层']);
  });

  // 「高于当前层」按数组下标判定：当前层是最上层时禁用，即使 zIndex 被故意写反
  it('高于当前层按数组下标判定而不看 zIndex', () => {
    const document = createMapDocument();
    const reversed = [
      { ...document.layers[0], zIndex: 10 },
      { ...document.layers[1], zIndex: 0 },
    ];

    render(<MapToolbar {...createToolbarProps({ layers: reversed, currentLayerId: 'layer-base' })} />);

    expect(screen.getByTestId('map-layer-opacity').querySelector('.ant-slider')?.className).not.toContain(
      'ant-slider-disabled',
    );

    cleanup();
    render(<MapToolbar {...createToolbarProps({ layers: reversed, currentLayerId: 'layer-upper' })} />);

    expect(screen.getByTestId('map-layer-opacity').querySelector('.ant-slider')?.className).toContain(
      'ant-slider-disabled',
    );
  });

  // 新增图层只看有没有打开地图：没有文档时禁用并给出固定文案，有文档时可用
  it('新增图层只在没有打开地图时禁用', () => {
    render(<MapToolbar {...createToolbarProps({ status: MapPanelStatus.NotOpened, showEditRow: true })} />);

    const disabledButton = screen.getByTestId<HTMLButtonElement>('map-layer-add');

    expect(disabledButton.disabled).toBe(true);
    expect(disabledButton.title).toBe('打开一张地图后才能新增图层。');
    expect(disabledButton.getAttribute('aria-label')).toBe('打开一张地图后才能新增图层。');

    cleanup();
    render(<MapToolbar {...createToolbarProps()} />);

    expect(screen.getByTestId<HTMLButtonElement>('map-layer-add').disabled).toBe(false);
  });

  // 未打开地图时第二行整行不渲染，第一行仍在
  it('showEditRow 为假时第二行不渲染且第一行仍在', () => {
    render(<MapToolbar {...createToolbarProps({ status: MapPanelStatus.NotOpened, showEditRow: false })} />);

    expect(screen.getByTestId('map-toolbar')).not.toBeNull();
    expect(screen.getByTestId('map-new')).not.toBeNull();
    expect(screen.queryByTestId('map-layer-mode')).toBeNull();
    expect(screen.queryByTestId('map-layer-add')).toBeNull();
    expect(screen.queryByTestId('map-brush-mode')).toBeNull();
    expect(screen.queryByTestId('map-passability')).toBeNull();
    expect(screen.queryByTestId('map-bigmap')).toBeNull();
    expect(screen.queryByTestId('map-viewport-left')).toBeNull();
    expect(screen.queryByTestId('map-viewport-up')).toBeNull();
    expect(screen.queryByTestId('map-viewport-down')).toBeNull();
    expect(screen.queryByTestId('map-viewport-right')).toBeNull();
  });

  // 宿主没有新建能力：新建入口禁用并给出固定 tooltip 文案
  it('无新建能力时新建入口禁用并给出 tooltip 文案', () => {
    render(<MapToolbar {...createToolbarProps({ canCreateMap: false })} />);

    const button = screen.getByTestId<HTMLButtonElement>('map-new');

    expect(button.disabled).toBe(true);
    expect(button.title).toBe('当前项目不支持新建地图。');
  });

  // 当前层不是最上层时滑块可用并显示传入值；当前层是最上层时禁用
  it('高于当前层的不透明度滑块按当前层位置启用或禁用', () => {
    render(<MapToolbar {...createToolbarProps()} />);

    const slider = within(screen.getByTestId('map-layer-opacity')).getByRole('slider');

    expect(slider.getAttribute('aria-valuenow')).toBe('0.3');
    expect(screen.getByTestId('map-layer-opacity').querySelector('.ant-slider')?.className).not.toContain(
      'ant-slider-disabled',
    );

    cleanup();
    render(<MapToolbar {...createToolbarProps({ currentLayerId: 'layer-upper' })} />);

    expect(screen.getByTestId('map-layer-opacity').querySelector('.ant-slider')?.className).toContain(
      'ant-slider-disabled',
    );
  });

  // 拖动滑块只把新值回调出去，不自行改状态
  it('拖动不透明度滑块回调新值', () => {
    const onAboveLayerOpacityChange = vi.fn();

    render(<MapToolbar {...createToolbarProps({ onAboveLayerOpacityChange })} />);
    fireEvent.keyDown(within(screen.getByTestId('map-layer-opacity')).getByRole('slider'), {
      key: 'ArrowRight',
      keyCode: 39,
    });

    expect(onAboveLayerOpacityChange).toHaveBeenCalled();
    expect(onAboveLayerOpacityChange.mock.calls[0][0]).toBeGreaterThan(0.3);
  });

  // 「隐藏更低层」默认关闭；勾选只回调新值，不自行改状态
  it('隐藏更低层默认关闭且勾选回调新值', () => {
    const onToggleHideLowerLayers = vi.fn();

    render(<MapToolbar {...createToolbarProps({ currentLayerId: 'layer-upper', onToggleHideLowerLayers })} />);

    const checkbox = within(screen.getByTestId('map-hide-lower')).getByRole('checkbox');

    expect((checkbox as HTMLInputElement).checked).toBe(false);

    fireEvent.click(checkbox);

    expect(onToggleHideLowerLayers).toHaveBeenCalledWith(true);
  });

  // 受控值来自 props：勾选时显示为选中
  it('隐藏更低层按 props 显示选中态', () => {
    render(<MapToolbar {...createToolbarProps({ currentLayerId: 'layer-upper', hideLowerLayers: true })} />);

    expect((within(screen.getByTestId('map-hide-lower')).getByRole('checkbox') as HTMLInputElement).checked).toBe(true);
  });

  // 当前层是最底层时禁用并说明原因；当前层不是最底层时可用
  it('隐藏更低层在最底层禁用并说明原因', () => {
    render(<MapToolbar {...createToolbarProps({ currentLayerId: 'layer-base' })} />);

    const wrapper = screen.getByTestId('map-hide-lower');
    const checkbox = within(wrapper).getByRole('checkbox') as HTMLInputElement;

    expect(checkbox.disabled).toBe(true);
    expect(wrapper.title).toBe('当前层下方没有图层。');

    cleanup();
    render(<MapToolbar {...createToolbarProps({ currentLayerId: 'layer-upper' })} />);

    expect((within(screen.getByTestId('map-hide-lower')).getByRole('checkbox') as HTMLInputElement).disabled).toBe(
      false,
    );
  });

  // 没有当前层时同样禁用
  it('隐藏更低层在没有当前层时禁用', () => {
    render(<MapToolbar {...createToolbarProps({ currentLayerId: undefined })} />);

    const wrapper = screen.getByTestId('map-hide-lower');
    const checkbox = within(wrapper).getByRole('checkbox') as HTMLInputElement;

    expect(checkbox.disabled).toBe(true);
    expect(wrapper.title).toBe('当前层下方没有图层。');
  });

  // 缩放滑块默认 100%
  it('缩放滑块默认 100%', () => {
    render(<MapToolbar {...createToolbarProps()} />);

    const zoom = screen.getByTestId('map-zoom');

    expect(within(zoom).getByRole('slider').getAttribute('aria-valuenow')).toBe('1');
    expect(zoom.textContent).toContain('100%');
  });

  // 拖动中只动本地拇指位置，不发布新值
  it('拖动缩放滑块不发布新值', () => {
    const onSetZoom = vi.fn();

    render(<MapToolbar {...createToolbarProps({ onSetZoom })} />);

    const slider = within(screen.getByTestId('map-zoom')).getByRole('slider');

    fireEvent.keyDown(slider, { key: 'ArrowRight', keyCode: 39 });

    expect(onSetZoom).not.toHaveBeenCalled();
    expect(slider.getAttribute('aria-valuenow')).toBe('1.05');
    expect(screen.getByTestId('map-zoom').textContent).toContain('105%');
  });

  // 松手后只发布一次，值被夹在 50%–200% 之内
  it('松手后缩放只发布一次且不超出范围', () => {
    const onSetZoom = vi.fn();

    render(<MapToolbar {...createToolbarProps({ onSetZoom })} />);

    const slider = within(screen.getByTestId('map-zoom')).getByRole('slider');

    fireEvent.keyDown(slider, { key: 'End', keyCode: 35 });
    fireEvent.keyUp(slider, { key: 'End', keyCode: 35 });

    expect(onSetZoom).toHaveBeenCalledTimes(1);
    expect(onSetZoom).toHaveBeenCalledWith(2);
  });

  // 面板给出的越界缩放值显示时先被夹取
  it('越界的缩放值显示为 50% 或 200%', () => {
    render(<MapToolbar {...createToolbarProps({ zoom: 3 })} />);

    expect(within(screen.getByTestId('map-zoom')).getByRole('slider').getAttribute('aria-valuenow')).toBe('2');
    expect(screen.getByTestId('map-zoom').textContent).toContain('200%');

    cleanup();
    render(<MapToolbar {...createToolbarProps({ zoom: 0.1 })} />);

    expect(within(screen.getByTestId('map-zoom')).getByRole('slider').getAttribute('aria-valuenow')).toBe('0.5');
    expect(screen.getByTestId('map-zoom').textContent).toContain('50%');
  });
  // 滑块界面文案是「地图区比例」，字段仍是 zoom（D-45）
  it('滑块文案是地图区比例', () => {
    render(<MapToolbar {...createToolbarProps()} />);

    expect(screen.getByTestId('map-zoom').textContent).toContain('地图区比例');
    expect(within(screen.getByTestId('map-zoom')).getByRole('slider').getAttribute('aria-valuenow')).toBe('1');
  });
});

describe('地图区宽高数字框（D-40 / D-46）', () => {
  // 「视图」组里两个数字框，默认都是 13
  it('宽高数字框默认 13 × 13', () => {
    render(<MapToolbar {...createToolbarProps()} />);

    expect(screen.getByTestId<HTMLInputElement>('map-viewport-columns').value).toBe('13');
    expect(screen.getByTestId<HTMLInputElement>('map-viewport-rows').value).toBe('13');
  });

  // 输入过程中不上报；失焦时按「宽 15、高仍 13」提交一次（U-15）
  it('宽输入过程中不上报，失焦后提交一次', () => {
    const onSetViewportSize = vi.fn();

    render(<MapToolbar {...createToolbarProps({ onSetViewportSize })} />);

    const columns = screen.getByTestId('map-viewport-columns');

    fireEvent.change(columns, { target: { value: '15' } });

    expect(onSetViewportSize).not.toHaveBeenCalled();

    fireEvent.blur(columns);

    expect(onSetViewportSize).toHaveBeenCalledTimes(1);
    expect(onSetViewportSize).toHaveBeenCalledWith(15, MAP_VIEWPORT_DEFAULT_ROWS);
  });

  // 回车与失焦走同一条提交路径：高改成 9 后回车 → (13, 9)
  it('高在回车后提交', () => {
    const onSetViewportSize = vi.fn();

    render(<MapToolbar {...createToolbarProps({ onSetViewportSize })} />);

    const rows = screen.getByTestId('map-viewport-rows');

    fireEvent.change(rows, { target: { value: '9' } });

    expect(onSetViewportSize).not.toHaveBeenCalled();

    fireEvent.keyDown(rows, { key: 'Enter' });

    expect(onSetViewportSize).toHaveBeenCalledTimes(1);
    expect(onSetViewportSize).toHaveBeenCalledWith(MAP_VIEWPORT_DEFAULT_COLUMNS, 9);
  });

  // 清空后失焦：不上报，显示回退到 props 当前值
  it('清空后失焦不提交并回退显示', () => {
    const onSetViewportSize = vi.fn();

    render(<MapToolbar {...createToolbarProps({ onSetViewportSize, viewportColumns: 20 })} />);

    const columns = screen.getByTestId<HTMLInputElement>('map-viewport-columns');

    fireEvent.change(columns, { target: { value: '' } });
    fireEvent.blur(columns);

    expect(onSetViewportSize).not.toHaveBeenCalled();
    expect(columns.value).toBe('20');
  });

  // 没有回调时两个数字框都禁用（面板没接线就不让点）
  it('没有回调时宽高数字框禁用', () => {
    render(<MapToolbar {...createToolbarProps()} />);

    expect(screen.getByTestId<HTMLInputElement>('map-viewport-columns').disabled).toBe(true);
    expect(screen.getByTestId<HTMLInputElement>('map-viewport-rows').disabled).toBe(true);
  });
});

describe('顶栏图格尺寸标签（D-42）', () => {
  // 32 × 32 的地图：文案全等，冒号与空格写错都不算通过
  it('32 × 32 地图显示 图格尺寸：32px * 32px', () => {
    render(<MapToolbar {...createToolbarProps({ cellWidth: 32, cellHeight: 32 })} />);

    expect(screen.getByTestId('map-cell-size').textContent).toBe('图格尺寸：32px * 32px');
  });

  // 48 × 48 的地图：数字来自文档声明，不是 32 基准
  it('48 × 48 地图显示 图格尺寸：48px * 48px', () => {
    render(<MapToolbar {...createToolbarProps({ cellWidth: 48, cellHeight: 48 })} />);

    expect(screen.getByTestId('map-cell-size').textContent).toBe('图格尺寸：48px * 48px');
  });

  // 标签排在地图下拉之后，且只读（没有输入框）
  it('标签排在地图下拉之后且是纯文本', () => {
    render(<MapToolbar {...createToolbarProps({ cellWidth: 32, cellHeight: 32 })} />);

    const select = screen.getByTestId('map-select');
    const label = screen.getByTestId('map-cell-size');

    expect(select.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(label.querySelector('input')).toBeNull();
  });

  // 任意一个格尺寸缺省就不渲染标签
  it('缺任一格尺寸时不渲染标签', () => {
    render(<MapToolbar {...createToolbarProps({ cellWidth: 32 })} />);

    expect(screen.queryByTestId('map-cell-size')).toBeNull();

    cleanup();
    render(<MapToolbar {...createToolbarProps({ cellHeight: 32 })} />);

    expect(screen.queryByTestId('map-cell-size')).toBeNull();
  });

  // 两个格尺寸都没给（没有打开地图）同样不渲染
  it('没有打开地图时不渲染标签', () => {
    render(<MapToolbar {...createToolbarProps()} />);

    expect(screen.queryByTestId('map-cell-size')).toBeNull();
  });
});

describe('地图状态条', () => {
  // 就绪时五段齐全：坐标 / 选区 / 地图 / 图层 / 模式
  it('显示坐标、选区、地图、图层与模式五段', () => {
    render(
      <MapStatusBar
        cursor={{ x: 1, y: 2 }}
        selection={{ x: 1, y: 2, width: 2, height: 3 }}
        mapSize={{ width: 4, height: 3 }}
        layerName="基础层"
        bigMap={false}
        narrow={false}
      />,
    );

    const text = screen.getByTestId('map-status').textContent ?? '';

    expect(text).toContain('坐标');
    expect(text).toContain('选区');
    expect(text).toContain('地图');
    expect(text).toContain('图层');
    expect(text).toContain('模式');
  });

  // 没有选区：不渲染选区段
  it('没有选区时不渲染选区段', () => {
    render(
      <MapStatusBar
        cursor={{ x: 1, y: 2 }}
        mapSize={{ width: 4, height: 3 }}
        layerName="基础层"
        bigMap
        narrow={false}
      />,
    );

    expect(screen.getByTestId('map-status').textContent).not.toContain('选区');
    expect(screen.getByTestId('map-status').textContent).toContain('大地图');
  });

  // 窄宽度：只保留坐标与选区，从右向左隐藏地图 / 图层 / 模式
  it('窄宽度只保留坐标与选区', () => {
    render(
      <MapStatusBar
        cursor={{ x: 1, y: 2 }}
        selection={{ x: 1, y: 2, width: 2, height: 3 }}
        mapSize={{ width: 4, height: 3 }}
        layerName="基础层"
        bigMap={false}
        narrow
      />,
    );

    const status = screen.getByTestId('map-status');
    const text = status.textContent ?? '';

    expect(status.getAttribute('data-width')).toBe('narrow');
    expect(text).toContain('坐标');
    expect(text).toContain('选区');
    expect(text).not.toContain('图层');
    expect(text).not.toContain('模式');
  });

  // 数字段使用等宽数字类
  it('数字段带等宽数字类', () => {
    render(
      <MapStatusBar
        cursor={{ x: 1, y: 2 }}
        selection={{ x: 1, y: 2, width: 2, height: 3 }}
        mapSize={{ width: 4, height: 3 }}
        layerName="基础层"
        bigMap={false}
        narrow={false}
      />,
    );

    expect(screen.getByTestId('map-status').querySelectorAll('.emap-status-num').length).toBe(3);
  });
});

describe('地图面板视图装配', () => {
  // 地图未就绪时状态条不渲染
  it('地图加载中不渲染状态条', () => {
    const store = new Store<IMapPanelViewState>(createViewState({ status: MapPanelStatus.Loading }));

    render(<MapPanelView {...createViewProps(store)} />);

    expect(screen.queryByTestId('map-status')).toBeNull();
    expect(screen.getByTestId('map-loading')).not.toBeNull();
  });

  // 保存中：提示行显示「正在保存…」，保存按钮禁用
  it('保存中提示行显示正在保存且保存按钮禁用', () => {
    const store = new Store<IMapPanelViewState>(createViewState({ saving: true, unsaved: true }));

    render(<MapPanelView {...createViewProps(store)} />);

    expect(screen.getByTestId('map-notice').textContent).toContain('正在保存…');
    expect(screen.getByTestId<HTMLButtonElement>('map-save').disabled).toBe(true);
  });

  // 保存失败：提示行为破坏性文案并提供重试
  it('保存失败提示行显示原因与重试', () => {
    const onSave = vi.fn();
    const store = new Store<IMapPanelViewState>(createViewState({ error: '磁盘已满', unsaved: true }));

    render(<MapPanelView {...createViewProps(store, { onSave })} />);

    expect(screen.getByTestId('map-notice').textContent).toContain('保存失败：磁盘已满');

    fireEvent.click(screen.getByTestId('map-notice-retry'));

    expect(onSave).toHaveBeenCalledTimes(1);
  });

  // 点工具栏「新建地图」→ 新建弹窗出现；点取消后消失
  it('工具栏新建地图打开并关闭新建弹窗', async () => {
    const store = new Store<IMapPanelViewState>(createViewState());

    render(
      <MapPanelView
        {...createViewProps(store, {
          canCreateMap: true,
          onOpenDialog: (kind): void => setDialog(store, kind),
          onCloseDialog: (): void => setDialog(store, MapDialogKind.None),
        })}
      />,
    );

    fireEvent.click(screen.getByTestId('map-new'));

    await waitFor(() => expect(screen.getByTestId('map-new-dialog')).not.toBeNull());

    fireEvent.click(screen.getByTestId('map-new-cancel'));

    await waitFor(() => expect(screen.queryByTestId('map-new-dialog')).toBeNull());
  });

  // 点「新增图层」→ 新增图层弹窗出现
  it('工具栏新增图层打开新增图层弹窗', async () => {
    const store = new Store<IMapPanelViewState>(createViewState());

    render(
      <MapPanelView
        {...createViewProps(store, {
          onOpenDialog: (kind): void => setDialog(store, kind),
        })}
      />,
    );

    fireEvent.click(screen.getByTestId('map-layer-add'));

    await waitFor(() => expect(screen.getByTestId('map-layer-dialog')).not.toBeNull());
  });

  // 工具栏加层按钮与图层面板页头是两个不同 id，同一面板里各只出现一次
  it('工具栏加层与图层面板页头 id 各只出现一次', () => {
    const store = new Store<IMapPanelViewState>(createViewState({ railPage: MapRailPage.Layers }));

    render(<MapPanelView {...createViewProps(store)} />);

    expect(screen.getAllByTestId('map-layer-add')).toHaveLength(1);
    expect(screen.getAllByTestId('map-layer-list-add')).toHaveLength(1);
  });

  // 回归闸门：本阶段不得删除或改名这些既有 test id
  it('回归闸门的既有 test id 全部仍在', () => {
    render(
      <MapToolbar
        {...createToolbarProps({
          unsaved: true,
          cellWidth: 32,
          cellHeight: 32,
          viewportColumns: 13,
          viewportRows: 13,
          onSetViewportSize: vi.fn(),
        })}
      />,
    );

    const ids = [
      'map-select',
      'map-new',
      'map-save',
      'map-unsaved',
      'map-cell-size',
      'map-layer-mode',
      'map-layer-opacity',
      'map-brush-mode',
      'map-passability',
      'map-bigmap',
      'map-viewport-size',
    ];

    for (const id of ids) expect(screen.getByTestId(id), id).not.toBeNull();

    cleanup();
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 800 });
    render(<MapToolbar {...createToolbarProps()} />);

    expect(screen.getByTestId('map-view-menu')).not.toBeNull();
  });

  // 属性页由视图状态渲染，正文容器带 emap-properties-body
  it('属性页按视图状态渲染并带正文容器', () => {
    const rows = buildTableTree(PROPERTY_SCHEMA, { name: 'a' });
    const store = new Store<IMapPanelViewState>(
      createViewState({
        railPage: MapRailPage.Properties,
        propertiesStatus: TablePanelStatus.Ready,
        propertyRows: rows,
      }),
    );

    render(<MapPanelView {...createViewProps(store, { canOpenProperties: true })} />);

    const page = screen.getByTestId('map-rail-page-properties');

    expect(page.querySelector('.emap-properties-body')).not.toBeNull();
  });

  // 端到端：真实面板实例 + 视图，打开地图即自动读一次宿主属性；点已激活标签页不重读
  it('打开地图后属性页自动读一次宿主属性', async () => {
    const readProperties = vi.fn(async (): Promise<Record<string, unknown>> => ({ name: 'a' }));
    const capabilities: IMapEditorCapabilities = {
      listMaps: async () => ({ summaries: [{ id: 'm1', title: '地图一' }], missingIds: [] }),
      openMap: async (mapId: string): Promise<IMapDocument> => createMapDocument({ id: mapId, title: mapId }),
      saveMapData: async (): Promise<void> => {},
      propertiesSchema: PROPERTY_SCHEMA,
      readProperties,
    };
    const harness = await openMapPanel(capabilities);
    const store = harness.panel['store'];

    render(<MapPanelView store={store} onPaintCell={vi.fn()} onSave={vi.fn()} onRetry={vi.fn()} canOpenProperties />);

    await vi.waitFor(() => expect(readProperties).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByTestId('map-rail-page-properties')).not.toBeNull());

    fireEvent.click(screen.getByTestId('map-rail-tab-properties'));

    expect(readProperties).toHaveBeenCalledTimes(1);
  });
});

describe('地图面板里的缩放接线', () => {
  // 端到端：滑块松手 → 面板 Store → 渲染模型的整体倍率（显示格基准仍是 32）
  it('缩放 150% 同时写进面板与渲染模型', async () => {
    const harness = await openMapPanel({
      listMaps: async () => ({ summaries: [{ id: 'm1', title: '地图一' }], missingIds: [] }),
      openMap: async (mapId: string): Promise<IMapDocument> => createMapDocument({ id: mapId, title: mapId }),
      saveMapData: async (): Promise<void> => {},
    });

    render(createElement(harness.system.shellSystem.render()));
    await act(async () => {});

    const slider = within(screen.getByTestId('map-zoom')).getByRole('slider');

    for (let index = 0; index < 10; index += 1) {
      fireEvent.keyDown(slider, { key: 'ArrowRight', keyCode: 39 });
    }

    fireEvent.keyUp(slider, { key: 'ArrowRight', keyCode: 39 });

    await waitFor(() => expect(harness.panel['store'].state.zoom).toBe(1.5));
    await waitFor(() => expect(screen.getByTestId('map-surface-stub').getAttribute('data-cell-width')).toBe('32'));
    expect(screen.getByTestId('map-surface-stub').getAttribute('data-render-scale')).toBe('1.5');
  });
});

describe('不透明度滑块的标签间距（U-22）', () => {
  // 滑块手柄拖到最左会溢出自身盒子：规则里必须有 10px 左间距，否则会压住标签
  it('滑块与标签之间留出 10px 左间距', () => {
    const slider = ruleBody(mapCss, '.emap-opacity-slider {');

    expect(slider).toBeDefined();
    expect(slider).toContain('margin: 0 0 0 10px');
    expect(slider).toContain('flex: 0 0 auto');
    expect(slider).not.toContain('margin: 0;');
  });

  // 间距只来自滑块自身的左 margin，容器保持原有的 4px 间隙
  it('容器保持 4px 间隙', () => {
    const opacity = ruleBody(mapCss, '.emap-opacity {');

    expect(opacity).toBeDefined();
    expect(opacity).toContain('gap: 4px');
  });
});

describe('工具栏换行与地图区比例控件宽度（U-35）', () => {
  // 容器最小宽度 = 标签 + 两个间隙 + 轨道 + 百分比（约 202px），取 208px 留余量
  it('比例控件容器用最小宽度撑住，不再固定 160px', () => {
    const zoom = ruleBody(mapCss, '.emap-zoom {');

    expect(zoom).toBeDefined();
    expect(zoom).toContain('min-width: 208px');
    expect(zoom).toContain('flex: 0 0 auto');
  });

  // 轨道是 flex 子项，不写 flex-basis 时会被压缩到五十来像素
  it('滑块轨道固定 96px 且不允许收缩', () => {
    const slider = ruleBody(mapCss, '.emap-zoom-slider {');

    expect(slider).toBeDefined();
    expect(slider).toContain('flex: 0 0 96px');
    expect(slider).toContain('width: 96px');
  });

  // 百分比列不参与收缩，宽度只由轨道决定
  it('百分比列保留最小宽度且不参与收缩', () => {
    const value = ruleBody(mapCss, '.emap-zoom-value {');

    expect(value).toBeDefined();
    expect(value).toContain('flex: 0 0 auto');
    expect(value).toContain('min-width: 38px');
  });

  // 两行各 32px 时仍是 64px，第二行换行后允许顶栏长高
  it('顶栏高度改为最小 64px 以便换行后长高', () => {
    const toolbar = ruleBody(mapCss, '.emap-toolbar {');

    expect(toolbar).toBeDefined();
    expect(toolbar).toContain('height: auto');
    expect(toolbar).toContain('min-height: 64px');
  });

  // 编辑工具行放不下时换行，且不裁剪溢出的「宽 / 高」输入框
  it('编辑工具行允许换行并取消裁剪', () => {
    const editRow = ruleBody(mapCss, '.emap-toolbar-edit-row {');

    expect(editRow).toBeDefined();
    expect(editRow).toContain('flex-wrap: wrap');
    expect(editRow).toContain('height: auto');
    expect(editRow).toContain('overflow: visible');
  });

  // 同优先级靠源顺序覆盖基类的 flex: 0 0 32px / height: 32px / overflow: hidden
  it('换行规则写在基类行规则之后', () => {
    const rowIndex = mapCss.indexOf('.emap-toolbar-row {');
    const editRowIndex = mapCss.indexOf('.emap-toolbar-edit-row {');

    expect(rowIndex).toBeGreaterThanOrEqual(0);
    expect(editRowIndex).toBeGreaterThan(rowIndex);
  });

  // 只有第二行能换行；第一行是地图身份，版面保持不变
  it('第二行带换行类而第一行不带', () => {
    const { container } = render(<MapToolbar {...createToolbarProps({ showEditRow: true })} />);
    const rows = container.querySelectorAll('.emap-toolbar-row');

    expect(rows).toHaveLength(2);
    expect(rows[0].classList.contains('emap-toolbar-edit-row')).toBe(false);
    expect(rows[1].classList.contains('emap-toolbar-row')).toBe(true);
    expect(rows[1].classList.contains('emap-toolbar-edit-row')).toBe(true);
  });

  // 只改布局：文案、百分比与滑块可用性都不变
  it('比例控件的文案与滑块行为不变', () => {
    render(<MapToolbar {...createToolbarProps({ onSetZoom: vi.fn() })} />);

    const zoom = screen.getByTestId('map-zoom');
    const slider = within(zoom).getByRole('slider');

    expect(zoom.textContent).toContain('地图区比例');
    expect(zoom.textContent).toContain('100%');
    expect(slider.getAttribute('aria-valuenow')).toBe('1');
    expect(slider.getAttribute('aria-disabled')).toBe('false');
  });
});

describe('地图区比例标签的右间距（U-35）', () => {
  // 手柄最左端会向轨道左侧探出约 5px：标签右侧必须有 6px 外边距，连同容器 4px 间隙共 10px
  it('标签右侧留出 6px 外边距且不换行不压缩', () => {
    const label = ruleBody(mapCss, '.emap-zoom-label {');

    expect(label).toBeDefined();
    expect(label).toContain('margin-right: 6px');
    expect(label).toContain('flex: 0 0 auto');
    expect(label).toContain('white-space: nowrap');
  });

  // 6px 标签右间距 + 容器 4px 间隙 = 10px；容器宽度仍由 208px 撑住，这次不用改
  it('容器保持 4px 间隙与 208px 最小宽度', () => {
    const zoom = ruleBody(mapCss, '.emap-zoom {');

    expect(zoom).toBeDefined();
    expect(zoom).toContain('gap: 4px');
    expect(zoom).toContain('min-width: 208px');
  });

  // 这次只加标签间距：轨道仍是 96px 且不允许收缩
  it('滑块轨道仍是 96px 且不允许收缩', () => {
    const slider = ruleBody(mapCss, '.emap-zoom-slider {');

    expect(slider).toBeDefined();
    expect(slider).toContain('flex: 0 0 96px');
    expect(slider).toContain('width: 96px');
  });

  // 间距正好落在标签与轨道之间：标签文案是「地图区比例」，紧邻的下一个兄弟就是滑块轨道
  it('标签紧邻在滑块轨道之前', () => {
    render(<MapToolbar {...createToolbarProps({ showEditRow: true })} />);

    const label = screen.getByTestId('map-zoom').querySelector('.emap-zoom-label');
    const next = label!.nextElementSibling;

    expect(label).not.toBeNull();
    expect(label!.textContent).toBe('地图区比例');
    expect(next).not.toBeNull();
    expect(next!.classList.contains('emap-zoom-slider')).toBe(true);
  });
});

describe('图层显示名映射（D-02）', () => {
  // 工具栏图层切换条与画布下方状态栏都显示中文层名
  it('工具栏与状态栏显示内置别名的中文层名', () => {
    const base = createMapDocument();
    const layers = [
      { ...base.layers[0], name: 'bg' },
      { ...base.layers[1], name: 'fg2' },
    ];
    const store = new Store<IMapPanelViewState>(
      createViewState({ document: { ...base, layers }, currentLayerId: 'layer-upper' }),
    );

    render(<MapPanelView {...createViewProps(store)} />);

    const labels = Array.from(screen.getByTestId('map-layer-mode').querySelectorAll('.ant-segmented-item-label')).map(
      (element) => element.textContent,
    );

    expect(labels).toEqual(['背景层 1', '前景层 2']);
    expect(screen.getByTestId('map-status').textContent).toContain('前景层 2');
  });
});

interface IPanelHarness {
  /** 已初始化的编辑器核心 */
  readonly system: EditorCore;
  /** 被捕获的地图面板实例 */
  readonly panel: MapPanel;
}

/**
 * 装配核心、注册带实例捕获的地图面板类型，并按打开参数打开首张地图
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

  return { system, panel: panels[0] };
}
