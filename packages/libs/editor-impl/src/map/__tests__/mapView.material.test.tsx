import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EditorCore, IEditorPanel, IEditorPanelFactoryParam } from '@motajs/editor-core';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMapPanelType, MAP_PANEL_TYPE_ID, MapPanel } from '..';
import { MapMaterialPanel } from '../components/MapMaterialPanel';
import { MAP_SHOW_FRAME_COUNT_DEFAULT } from '../constants';
import mapCss from '../map.css?inline';
import {
  IMapDataSection,
  IMapDirections,
  IMapDocument,
  IMapEditorCapabilities,
  IMapMaterialPanelProps,
  IMapRenderModel,
  IMapSummary,
  IMapTileEntry,
  IMapTileGroup,
  MapAutotileType,
  MapImageStatus,
  MapPaletteKind,
  MapTextureReadType,
  MapTileCategory,
} from '../types';
import { createMapDocument, createMapHarness, FakeFileSystem } from './fixtures';

vi.mock('../components/MapSurface', async () => {
  const { createElement: createMockElement } = await import('react');

  return {
    MapSurface: (props: { model: IMapRenderModel }): ReturnType<typeof createMockElement> =>
      createMockElement('div', {
        'data-test-id': 'map-surface-stub',
        'data-cell-count': String(props.model.cells.length),
      }),
  };
});

configure({ testIdAttribute: 'data-test-id' });

// jsdom 没有 blob 地址：素材区的图片地址经它生成，整份文件用同一个可断言的替身
Object.defineProperty(URL, 'createObjectURL', {
  configurable: true,
  writable: true,
  value: vi.fn((_blob: Blob): string => 'blob:map-material'),
});
Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, writable: true, value: vi.fn() });

// 右侧素材区：分类导航、普通素材网格、Autotile 单格、帧数角标与缺图 / 加载 / 失败三态。
// 全部按受控 props 渲染真实组件；图片地址用假 blob 字符串，不读字节。

/**
 * 造一份四方向都可通行的通行属性
 * @returns 四方向都为 true 的通行属性
 */
function createDirections(): IMapDirections {
  return { up: true, right: true, down: true, left: true };
}

/**
 * 造一个图块条目；裁切由素材组的读取规则现算，条目本身只带编号与图集位置
 * @param number 图块编号
 * @param column 图集列号
 * @param row 图集行号
 * @returns 图块条目
 */
function createTile(number: number, column: number, row: number): IMapTileEntry {
  const directions = createDirections();

  return {
    number,
    column,
    row,
    name: `图块 ${number}`,
    pass: { out: directions, in: createDirections(), onlyEventLayer: false },
  };
}

/**
 * 造一个地形素材组：编号 1、2
 * @returns 地形分组
 */
function createTerrainGroup(): IMapTileGroup {
  return {
    id: 'group-terrain',
    name: '地形图集',
    imagePath: 'content/map/terrain.png',
    columns: 2,
    tiles: [createTile(1, 0, 0), createTile(2, 1, 0)],
    category: MapTileCategory.Terrain,
    read: MapTextureReadType.Grid,
    cellWidth: 32,
    cellHeight: 32,
    frames: 1,
  };
}

/**
 * 造一个横向动画素材组：单图块、3 帧
 * @returns 动画分组
 */
function createAnimateGroup(): IMapTileGroup {
  return {
    id: 'group-animate',
    name: '动画图集',
    imagePath: 'content/map/animate.png',
    columns: 3,
    tiles: [createTile(11, 0, 0)],
    category: MapTileCategory.Terrain,
    read: MapTextureReadType.RowAnimate,
    cellWidth: 32,
    cellHeight: 32,
    frames: 3,
  };
}

/**
 * 造一个敌人素材组：编号 101、102
 * @returns 敌人分组
 */
function createEnemyGroup(): IMapTileGroup {
  return {
    id: 'group-enemy',
    name: '敌人图集',
    imagePath: 'content/map/enemy.png',
    columns: 2,
    tiles: [createTile(101, 0, 0), createTile(102, 1, 0)],
    category: MapTileCategory.Enemy,
    read: MapTextureReadType.Grid,
    cellWidth: 32,
    cellHeight: 32,
    frames: 1,
  };
}

/**
 * 造一个 3×4 自动元件素材组：两帧、两个目录条目（只应渲染左上角那一格）
 * @returns 自动元件分组
 */
function createAutotileGroup(): IMapTileGroup {
  return {
    id: 'group-autotile',
    name: '自动元件图集',
    imagePath: 'content/map/autotile.png',
    columns: 2,
    tiles: [createTile(50, 0, 0), createTile(51, 1, 0)],
    category: MapTileCategory.Autotile,
    read: MapTextureReadType.Grid,
    cellWidth: 64,
    cellHeight: 96,
    frames: 2,
    autotile: { type: MapAutotileType.Big3x4, connections: [] },
  };
}

/**
 * 造一个 16×16 的小图块素材组：两列一行，编号 201、202
 * @returns 小图块分组
 */
function createSmallGroup(): IMapTileGroup {
  return {
    id: 'group-small',
    name: '小图块图集',
    imagePath: 'content/map/small.png',
    columns: 2,
    tiles: [createTile(201, 0, 0), createTile(202, 1, 0)],
    category: MapTileCategory.Terrain,
    read: MapTextureReadType.Grid,
    cellWidth: 16,
    cellHeight: 16,
    frames: 1,
  };
}

/**
 * 造一个 96×64 的长方形素材组：两列一行，编号 301、302
 * @returns 长方形图块分组
 */
function createLargeGroup(): IMapTileGroup {
  return {
    id: 'group-large',
    name: '长方形图集',
    imagePath: 'content/map/large.png',
    columns: 2,
    tiles: [createTile(301, 0, 0), createTile(302, 1, 0)],
    category: MapTileCategory.Terrain,
    read: MapTextureReadType.Grid,
    cellWidth: 96,
    cellHeight: 64,
    frames: 1,
  };
}

/**
 * 造一个「只收录第 0 行、但来源图片是两行」的地形组
 *
 * 整张图集 128×64，目录里只有 (0,0) / (1,0)：按目录行号算会把第 1 行的图块一起画进同一格（U-25）。
 * @returns 两行地形分组
 */
function createTallTerrainGroup(): IMapTileGroup {
  return {
    id: 'group-tall-terrain',
    name: '两行地形',
    imagePath: 'content/map/tall-terrain.png',
    columns: 4,
    rows: 2,
    tiles: [createTile(1, 0, 0), createTile(2, 1, 0)],
    category: MapTileCategory.Terrain,
    read: MapTextureReadType.Grid,
    cellWidth: 32,
    cellHeight: 32,
    frames: 1,
  };
}

/**
 * 造一份素材区 props：默认给三组都可用的图片地址与状态
 * @param overrides 覆盖的 props
 * @returns 素材区 props
 */
function createProps(overrides: Partial<IMapMaterialPanelProps> = {}): IMapMaterialPanelProps {
  const groups = overrides.groups ?? [
    createTerrainGroup(),
    createAnimateGroup(),
    createEnemyGroup(),
    createAutotileGroup(),
  ];
  const groupUrls: Record<string, string | undefined> = {};
  const groupStatus: Record<string, MapImageStatus | undefined> = {};

  for (const group of groups) {
    groupUrls[group.id] = `blob:${group.id}`;
    groupStatus[group.id] = MapImageStatus.Ready;
  }

  return {
    groups,
    groupUrls,
    groupStatus,
    imageStatus: MapImageStatus.Ready,
    activeCategory: MapTileCategory.Terrain,
    selection: {
      kind: MapPaletteKind.Empty,
      pattern: { width: 1, height: 1, tiles: [0] },
      primaryTileNumber: 0,
    },
    showFrameCount: false,
    onSelectPattern: vi.fn(),
    onRetryImages: vi.fn(),
    onSelectCategory: vi.fn(),
    onToggleFrameCount: vi.fn(),
    ...overrides,
  };
}

/**
 * 按 DOM 顺序取普通图块按钮的编号
 * @returns 图块按钮上的编号
 */
function tileNumbers(): readonly number[] {
  return screen
    .queryAllByTestId(/^map-tile-\d+$/)
    .map((button) => Number((button.dataset.testId ?? '').replace('map-tile-', '')));
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('素材区分类导航', () => {
  // 六类按钮都在同一排，旧的独立 Tileset 开关不再存在
  it('渲染六类导航与显示帧数勾选框', () => {
    render(<MapMaterialPanel {...createProps()} />);

    expect(screen.getByTestId('map-category-terrain')).not.toBeNull();
    expect(screen.getByTestId('map-category-enemy')).not.toBeNull();
    expect(screen.getByTestId('map-category-npc')).not.toBeNull();
    expect(screen.getByTestId('map-category-item')).not.toBeNull();
    expect(screen.getByTestId('map-category-autotile')).not.toBeNull();
    expect(screen.getByTestId('map-category-tileset')).not.toBeNull();
    expect(screen.queryByTestId('map-tileset-toggle')).toBeNull();
    expect(screen.getByTestId('map-frame-count')).not.toBeNull();
  });

  // 点任意一类都把目标分类交回，Tileset 与其余五类走同一条回调
  it('点分类按钮上报目标分类', () => {
    const onSelectCategory = vi.fn();

    render(<MapMaterialPanel {...createProps({ onSelectCategory })} />);

    fireEvent.click(screen.getByTestId('map-category-enemy'));
    fireEvent.click(screen.getByTestId('map-category-tileset'));

    expect(onSelectCategory).toHaveBeenNthCalledWith(1, MapTileCategory.Enemy);
    expect(onSelectCategory).toHaveBeenNthCalledWith(2, MapTileCategory.Tileset);
  });

  // 切换分类后只显示该分类的图块
  it('切换分类后只显示该类的图块', () => {
    const view = render(<MapMaterialPanel {...createProps()} />);

    expect(tileNumbers()).toEqual([1, 2, 11]);

    view.rerender(<MapMaterialPanel {...createProps({ activeCategory: MapTileCategory.Enemy })} />);

    expect(tileNumbers()).toEqual([101, 102]);
  });

  // 目录里没有普通素材时提示「暂无可用分类」；某类为空时提示「该分类暂无素材」
  it('目录为空与分类为空分别给出不同提示', () => {
    const view = render(<MapMaterialPanel {...createProps({ groups: [] })} />);

    expect(screen.getByTestId('map-material-empty').textContent).toBe('暂无可用分类');

    view.rerender(<MapMaterialPanel {...createProps({ activeCategory: MapTileCategory.Npc })} />);

    expect(screen.getByTestId('map-material-empty').textContent).toBe('该分类暂无素材');
  });
});

describe('素材区普通网格', () => {
  // Autotile 只渲染左上角一格，背景矩形是第一帧的完整素材格；图集 384×384 缩到 128×128，
  // 64×96 的源格在 32px 按钮里横向居中留 5.33（U-18 / U-20 / U-21）
  it('Autotile 只渲染一格且背景矩形是第一帧整格', () => {
    render(<MapMaterialPanel {...createProps({ activeCategory: MapTileCategory.Autotile })} />);

    expect(tileNumbers()).toEqual([50]);
    expect(screen.queryByTestId('map-tile-51')).toBeNull();

    const button = screen.getByTestId('map-tile-50');

    expect(button.getAttribute('data-frame-rect')).toBe('0,0,64,96');
    expect(button.style.backgroundSize).toBe('128px 128px');
    expect(button.style.backgroundPosition).toBe('5.33px 0px');
  });

  // 16×16 小图块在 32px 按钮里放大 2 倍，不再露出 2×2 个格（U-20）
  it('16×16 源格放大到 64×32', () => {
    render(<MapMaterialPanel {...createProps({ groups: [createSmallGroup()] })} />);

    expect(screen.getByTestId('map-tile-201').style.backgroundSize).toBe('64px 32px');
  });

  // 96×64 长方形图块等比缩到 64×21.33，宽高比不变成 1:1（U-21）
  it('96×64 源格等比缩为 64×21.33', () => {
    render(<MapMaterialPanel {...createProps({ groups: [createLargeGroup()] })} />);

    expect(screen.getByTestId('map-tile-301').style.backgroundSize).toBe('64px 21.33px');
  });

  // 32×32 普通图块保持不变：图集两列 64×32，一格就是 32×32
  it('32×32 源格保持 64×32', () => {
    render(<MapMaterialPanel {...createProps()} />);

    expect(screen.getByTestId('map-tile-1').style.backgroundSize).toBe('64px 32px');
  });

  // 同一组里第二个图块（column = 1）靠负偏移截取，证明一个按钮只显示一个源格
  it('同一组里第二个图块用负偏移截取', () => {
    render(<MapMaterialPanel {...createProps()} />);

    expect(screen.getByTestId('map-tile-1').style.backgroundPosition).toBe('0px 0px');
    expect(screen.getByTestId('map-tile-2').style.backgroundPosition).toBe('-32px 0px');
  });

  // U-25 回归：只收录第 0 行、图片两行的地形组，素材格按整张 128×64 贴图，第二个按钮靠负偏移取第二列
  it('两行地形组按整张 128×64 贴图', () => {
    render(<MapMaterialPanel {...createProps({ groups: [createTallTerrainGroup()] })} />);

    const first = screen.getByTestId('map-tile-1');
    const second = screen.getByTestId('map-tile-2');

    expect(first.style.backgroundSize).toBe('128px 64px');
    expect(first.style.backgroundPosition).toBe('0px 0px');
    expect(second.style.backgroundSize).toBe('128px 64px');
    expect(second.style.backgroundPosition).toBe('-32px 0px');
  });

  // 素材框是直角：内联圆角为 0
  it('素材框不带圆角', () => {
    render(<MapMaterialPanel {...createProps()} />);

    expect(['0', '0px']).toContain(screen.getByTestId('map-tile-1').style.borderRadius);
  });

  // 点图块把带正确编号的 1×1 图案交回
  it('点图块上报 1×1 图案', () => {
    const onSelectPattern = vi.fn();

    render(<MapMaterialPanel {...createProps({ onSelectPattern })} />);
    fireEvent.click(screen.getByTestId('map-tile-2'));

    expect(onSelectPattern).toHaveBeenCalledWith({
      kind: MapPaletteKind.Tiles,
      pattern: { width: 1, height: 1, tiles: [2] },
      primaryTileNumber: 2,
    });
  });

  // 显示帧数勾选框：关着不出角标；点一下把 true 交回，打开后角标出现；再点把 false 交回
  it('显示帧数勾选框驱动角标出现与消失', () => {
    const onToggleFrameCount = vi.fn();
    const view = render(<MapMaterialPanel {...createProps({ onToggleFrameCount })} />);

    expect(screen.queryByTestId('map-tile-frames-11')).toBeNull();

    fireEvent.click(screen.getByTestId('map-frame-count'));

    expect(onToggleFrameCount).toHaveBeenCalledWith(true);

    view.rerender(<MapMaterialPanel {...createProps({ showFrameCount: true, onToggleFrameCount })} />);

    expect(screen.getByTestId('map-tile-frames-11').textContent).toBe('3');
    expect(screen.queryByTestId('map-tile-frames-1')).toBeNull();

    fireEvent.click(screen.getByTestId('map-frame-count'));

    expect(onToggleFrameCount).toHaveBeenLastCalledWith(false);

    view.rerender(<MapMaterialPanel {...createProps({ showFrameCount: false, onToggleFrameCount })} />);

    expect(screen.queryByTestId('map-tile-frames-11')).toBeNull();
  });

  // 图片读取中：出现加载条，失败条不出现
  it('图片读取中显示加载条', () => {
    render(
      <MapMaterialPanel
        {...createProps({
          groupUrls: {},
          groupStatus: { 'group-terrain': MapImageStatus.Loading, 'group-animate': MapImageStatus.Loading },
          groups: [createTerrainGroup(), createAnimateGroup()],
        })}
      />,
    );

    expect(screen.getByTestId('map-material-loading').textContent).toContain('正在加载图块…');
    expect(screen.queryByTestId('map-material-error')).toBeNull();
  });

  // 图片全部失败：缺图占位仍在、失败条出现；点重试只回调重试
  it('图片失败显示占位与重试', () => {
    const onRetryImages = vi.fn();
    const onSelectPattern = vi.fn();

    render(
      <MapMaterialPanel
        {...createProps({
          groups: [createTerrainGroup()],
          groupUrls: {},
          groupStatus: { 'group-terrain': MapImageStatus.Error },
          onRetryImages,
          onSelectPattern,
        })}
      />,
    );

    expect(screen.getByTestId('map-material-error').textContent).toContain('图块加载失败');
    expect(screen.getByTestId('map-tile-1').getAttribute('data-missing')).toBe('true');

    fireEvent.click(screen.getByTestId('map-material-retry'));

    expect(onRetryImages).toHaveBeenCalledTimes(1);
    expect(onSelectPattern).not.toHaveBeenCalled();
  });
});

/**
 * 派发一个带坐标的指针事件；jsdom 没有 PointerEvent，用 MouseEvent 承担同一监听
 * @param target 事件目标
 * @param type 事件类型
 * @param x 视口横坐标
 * @param y 视口纵坐标
 */
function dispatchPointer(target: Element, type: string, x: number, y: number): void {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button: 0,
  });

  Object.defineProperty(event, 'pointerId', { configurable: true, value: 1 });
  fireEvent(target, event);
}

/**
 * 造一个 3 × 2 的 Tileset 素材组：编号 1001..1006，按行主序排列
 * @returns Tileset 分组
 */
function createTilesetGroup(): IMapTileGroup {
  const numbers = [1001, 1002, 1003, 1004, 1005, 1006];
  const tiles = numbers.map((number, index) => createTile(number, index % 3, Math.floor(index / 3)));

  return {
    id: 'group-tileset',
    name: '整图 Tileset',
    imagePath: 'content/map/tileset.png',
    columns: 3,
    tiles,
    category: MapTileCategory.Tileset,
    read: MapTextureReadType.Grid,
    cellWidth: 32,
    cellHeight: 32,
    frames: 1,
    tileset: { cellWidth: 32, cellHeight: 32, columns: 3, rows: 2 },
  };
}

/**
 * 造第二个 Tileset 素材组：2 × 2、每格 48 × 48，编号 2001..2004
 * @returns 第二个 Tileset 分组
 */
function createSecondTilesetGroup(): IMapTileGroup {
  const numbers = [2001, 2002, 2003, 2004];
  const tiles = numbers.map((number, index) => createTile(number, index % 2, Math.floor(index / 2)));

  return {
    id: 'group-tileset-second',
    name: '第二张 Tileset',
    imagePath: 'content/map/tileset-second.png',
    columns: 2,
    tiles,
    category: MapTileCategory.Tileset,
    read: MapTextureReadType.Grid,
    cellWidth: 48,
    cellHeight: 48,
    frames: 1,
    tileset: { cellWidth: 48, cellHeight: 48, columns: 2, rows: 2 },
  };
}

/**
 * 把元素的包围盒钉成固定尺寸，供 jsdom 里按指针坐标换算格子
 * @param element 目标元素
 * @param width 包围盒宽（像素）
 * @param height 包围盒高（像素）
 */
function stubRect(element: HTMLElement, width: number, height: number): void {
  element.getBoundingClientRect = (): DOMRect => ({
    left: 0,
    top: 0,
    right: width,
    bottom: height,
    width,
    height,
    x: 0,
    y: 0,
    toJSON: (): Record<string, number> => ({}),
  });
}

describe('素材区 Tileset 选择器', () => {
  // 当前分类为 Tileset 时出现整图与分格线，普通网格让位
  it('分类为 Tileset 时出现整图分格', () => {
    render(
      <MapMaterialPanel
        {...createProps({ groups: [createTilesetGroup()], activeCategory: MapTileCategory.Tileset })}
      />,
    );

    expect(screen.getByTestId('map-tileset-item')).not.toBeNull();
    expect(screen.getByTestId('map-tileset-canvas')).not.toBeNull();
    expect(screen.getByTestId('map-tileset-grid').children.length).toBe(3);
    expect(screen.queryByTestId('map-material-grid')).toBeNull();
  });

  // 点 (1,1) 得到 1×1 图案，编号与目录一致
  it('点单格得到 1×1 图案', () => {
    const onSelectPattern = vi.fn();

    render(
      <MapMaterialPanel
        {...createProps({
          groups: [createTilesetGroup()],
          activeCategory: MapTileCategory.Tileset,
          onSelectPattern,
        })}
      />,
    );

    const canvas = screen.getByTestId('map-tileset-canvas');

    stubRect(canvas, 96, 64);
    dispatchPointer(canvas, 'pointerdown', 40, 40);
    dispatchPointer(canvas, 'pointerup', 40, 40);

    expect(onSelectPattern).toHaveBeenCalledWith({
      kind: MapPaletteKind.Tiles,
      pattern: { width: 1, height: 1, tiles: [1005] },
      primaryTileNumber: 1005,
    });
  });

  // 从 (0,0) 拖到 (1,1) 得到 2×2 行主序图案，缺格填 0 的规则与画布一致
  it('框选多格得到 2×2 行主序图案', () => {
    const onSelectPattern = vi.fn();

    render(
      <MapMaterialPanel
        {...createProps({
          groups: [createTilesetGroup()],
          activeCategory: MapTileCategory.Tileset,
          onSelectPattern,
        })}
      />,
    );

    const canvas = screen.getByTestId('map-tileset-canvas');

    stubRect(canvas, 96, 64);
    dispatchPointer(canvas, 'pointerdown', 5, 5);
    dispatchPointer(canvas, 'pointermove', 40, 40);

    expect(screen.getByTestId('map-tileset-select').textContent).toBe('2×2');

    dispatchPointer(canvas, 'pointerup', 40, 40);

    expect(onSelectPattern).toHaveBeenCalledWith({
      kind: MapPaletteKind.Tiles,
      pattern: { width: 2, height: 2, tiles: [1001, 1002, 1004, 1005] },
      primaryTileNumber: 1001,
    });
  });

  // 图片失败：出现失败条与重试，重试只回调重试
  it('Tileset 图片失败显示重试', () => {
    const onRetryImages = vi.fn();

    render(
      <MapMaterialPanel
        {...createProps({
          groups: [createTilesetGroup()],
          groupUrls: {},
          groupStatus: { 'group-tileset': MapImageStatus.Error },
          activeCategory: MapTileCategory.Tileset,
          onRetryImages,
        })}
      />,
    );

    expect(screen.getByTestId('map-tileset-error').textContent).toContain('Tileset 加载失败');

    fireEvent.click(screen.getByTestId('map-tileset-retry'));

    expect(onRetryImages).toHaveBeenCalledTimes(1);
  });

  // 目录里没有 Tileset 组：分类为 Tileset 时给空态
  it('没有 Tileset 素材时给空态', () => {
    render(
      <MapMaterialPanel
        {...createProps({ groups: [createTerrainGroup()], activeCategory: MapTileCategory.Tileset })}
      />,
    );

    expect(screen.getByTestId('map-tileset-empty').textContent).toBe('暂无 Tileset 素材');
  });
});

describe('素材区 Tileset 多图横向并排（D-52）', () => {
  // 两张图按目录顺序各占一块，图名可见，格尺寸各按自己那张图
  it('两张 Tileset 图按目录顺序各占一块', () => {
    const { container } = render(
      <MapMaterialPanel
        {...createProps({
          groups: [createTilesetGroup(), createSecondTilesetGroup()],
          activeCategory: MapTileCategory.Tileset,
        })}
      />,
    );

    const items = screen.getAllByTestId('map-tileset-item');

    expect(items.length).toBe(2);
    expect(items.map((item) => item.getAttribute('data-group-id'))).toEqual(['group-tileset', 'group-tileset-second']);

    const blocks = Array.from(container.querySelectorAll('.emap-tileset-block'));

    expect(blocks.length).toBe(2);
    expect(blocks[0].textContent).toContain('整图 Tileset');
    expect(blocks[1].textContent).toContain('第二张 Tileset');

    const canvases = screen.getAllByTestId('map-tileset-canvas');

    expect(canvases.map((canvas) => canvas.getAttribute('data-cell-width'))).toEqual(['32', '48']);
  });

  // 在第二块上框选，得到的编号只属于第二张图，第一张的编号不会混进来
  it('第二张图上框选只得到第二张图的编号', () => {
    const onSelectPattern = vi.fn();

    render(
      <MapMaterialPanel
        {...createProps({
          groups: [createTilesetGroup(), createSecondTilesetGroup()],
          activeCategory: MapTileCategory.Tileset,
          onSelectPattern,
        })}
      />,
    );

    const canvas = screen.getAllByTestId('map-tileset-canvas')[1];

    stubRect(canvas, 96, 96);
    dispatchPointer(canvas, 'pointerdown', 5, 5);
    dispatchPointer(canvas, 'pointerup', 5, 5);

    expect(onSelectPattern).toHaveBeenCalledWith({
      kind: MapPaletteKind.Tiles,
      pattern: { width: 1, height: 1, tiles: [2001] },
      primaryTileNumber: 2001,
    });
  });
});
/** 已装配好的素材面板外壳 */
interface IMaterialPanelHarness {
  /** 已初始化的编辑器核心 */
  readonly system: EditorCore;
  /** 被捕获的地图面板实例 */
  readonly panel: MapPanel;
}

/**
 * 造一张挂着四类素材（含 Tileset）的文档，六类分类切换都有目标
 * @returns 中立地图文档
 */
function createMaterialDocument(): IMapDocument {
  return createMapDocument({
    id: 'm1',
    title: '素材地图',
    tileGroups: [createTerrainGroup(), createEnemyGroup(), createAutotileGroup(), createTilesetGroup()],
  });
}

/**
 * 造一份默认可用的地图能力注入面
 * @param document 打开时返回的文档
 * @returns 地图能力注入面
 */
function createCapabilities(document: IMapDocument): IMapEditorCapabilities {
  return {
    listMaps: async (): Promise<readonly IMapSummary[]> => [{ id: document.id, title: document.title }],
    openMap: async (): Promise<IMapDocument> => document,
    saveMapData: async (_data: IMapDataSection): Promise<void> => {},
  };
}

/**
 * 装配核心、注册带实例捕获的地图面板类型，并按打开参数打开首张地图
 * @param document 打开时返回的文档
 * @returns 核心与面板实例
 */
async function openMaterialPanel(document: IMapDocument): Promise<IMaterialPanelHarness> {
  const system = await createMapHarness(new FakeFileSystem());
  const panels: MapPanel[] = [];
  const type = createMapPanelType(createCapabilities(document));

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

  await act(async () => {
    await system.shellSystem.openPanelInTab(tabId, MAP_PANEL_TYPE_ID, { target: { mapId: document.id } });
  });
  await act(async () => {});

  return { system, panel: panels[0] };
}

describe('素材区端到端接线', () => {
  // 点分类按钮后面板 Store 的 activeCategory 跟着走；点回地形能离开 Tileset 视图
  it('点分类会改到面板状态且能从 Tileset 回到地形', async () => {
    const harness = await openMaterialPanel(createMaterialDocument());

    render(createElement(harness.system.shellSystem.render()));

    await waitFor(() => expect(screen.getByTestId('map-category-enemy')).not.toBeNull());

    expect(screen.getByTestId('map-material')).not.toBeNull();

    fireEvent.click(screen.getByTestId('map-category-enemy'));

    await waitFor(() => expect(harness.panel['store'].state.activeCategory).toBe(MapTileCategory.Enemy));

    fireEvent.click(screen.getByTestId('map-category-tileset'));

    await waitFor(() => expect(harness.panel['store'].state.activeCategory).toBe(MapTileCategory.Tileset));

    fireEvent.click(screen.getByTestId('map-category-terrain'));

    await waitFor(() => expect(harness.panel['store'].state.activeCategory).toBe(MapTileCategory.Terrain));

    expect(harness.panel['store'].state.showFrameCount).toBe(MAP_SHOW_FRAME_COUNT_DEFAULT);

    fireEvent.click(screen.getByTestId('map-frame-count'));

    await waitFor(() => expect(harness.panel['store'].state.showFrameCount).toBe(false));

    fireEvent.click(screen.getByTestId('map-frame-count'));

    await waitFor(() => expect(harness.panel['store'].state.showFrameCount).toBe(true));
  });
});

/**
 * 取出样式表里某个选择器对应的规则体，供 CSS 断言直接检查属性文本
 * @param css 样式表全文
 * @param selector 选择器（含其后紧跟的空格与花括号）
 * @returns 花括号之间的内容；选择器不存在时为 undefined
 */
function ruleBody(css: string, selector: string): string | undefined {
  const start = css.indexOf(selector);

  if (start === -1) return undefined;

  const open = css.indexOf('{', start);
  const end = css.indexOf('}', open);

  if (open === -1 || end === -1) return undefined;

  return css.slice(open, end);
}

describe('素材分类导航横排（D-47）', () => {
  // 导航横排、space-around 排布、放不下自动换行
  it('分类导航横排 space-around 且可换行', () => {
    const nav = ruleBody(mapCss, '.emap-category-nav {');

    expect(nav).toBeDefined();
    expect(nav).toContain('flex-direction: row');
    expect(nav).toContain('justify-content: space-around');
    expect(nav).toContain('flex-wrap: wrap');
  });

  // 按钮等宽铺满（flex 1 1 64px），且不裁字
  it('分类按钮等宽铺满且不裁字', () => {
    const item = ruleBody(mapCss, '.emap-category-item {');

    expect(item).toBeDefined();
    expect(item).toContain('flex: 1 1 64px');
    expect(item).toContain('white-space: nowrap');
  });

  // 相邻按钮之间一条竖线
  it('相邻分类按钮之间有竖线', () => {
    const divider = ruleBody(mapCss, '.emap-category-item + .emap-category-item {');

    expect(divider).toBeDefined();
    expect(divider).toContain('border-left');
  });
});

describe('素材区 Tileset 横向并排样式（D-52）', () => {
  // 一行到底：横向排列且不写自动换行
  it('Tileset 行横向排列且不换行', () => {
    const row = ruleBody(mapCss, '.emap-tileset-row {');

    expect(row).toBeDefined();
    expect(row).toContain('flex-direction: row');
    expect(row).not.toContain('flex-wrap');
  });

  // 块与块之间一条竖线
  it('相邻 Tileset 块之间有竖线', () => {
    const divider = ruleBody(mapCss, '.emap-tileset-block + .emap-tileset-block {');

    expect(divider).toBeDefined();
    expect(divider).toContain('border-left');
  });

  // 素材区主体是唯一滚动容器，且能横向滚
  it('素材区主体双向滚动', () => {
    const body = ruleBody(mapCss, '.emap-material-body {');

    expect(body).toBeDefined();
    expect(body).toContain('overflow: auto');
  });

  // 内层不再占满整块高度，也不再自己滚
  it('Tileset 内层不占满高度且不自己滚', () => {
    const tileset = ruleBody(mapCss, '.emap-tileset {');
    const scroll = ruleBody(mapCss, '.emap-tileset-scroll {');

    expect(tileset).toBeDefined();
    expect(tileset).not.toContain('height: 100%');
    expect(scroll).toBeDefined();
    expect(scroll).not.toContain('overflow: auto');
  });
});
