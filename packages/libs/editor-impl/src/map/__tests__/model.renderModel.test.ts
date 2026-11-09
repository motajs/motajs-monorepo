import { describe, expect, it } from 'vitest';
import {
  IMapDocument,
  IMapLayer,
  IMapPassMark,
  IMapPreview,
  IMapRect,
  IMapTileEntry,
  IMapTilePass,
  MapAutotileType,
  MapFrameAxis,
  MapTextureReadType,
  MapTileCategory,
} from '../types';
import { createMapDocument, createSizedTileGroup, createTileGroup, createWideMapDocument } from './fixtures';
import { resolveMapLayout } from '../model/layout';
import { IMapRenderView, buildBackgroundRects, buildMapRenderModel, buildThumbnailCells } from '../model/renderModel';
import { buildThumbnail } from '../model/thumbnail';

/**
 * 造一份四方向都可通行的通行属性
 * @returns 四方向都为 true 的通行属性
 */
function createOpenPass(): IMapTilePass {
  const directions = { up: true, right: true, down: true, left: true };

  return { out: directions, in: directions, onlyEventLayer: false };
}

/**
 * 造一个带方向的通行度标记
 * @param x 标记所在格横坐标
 * @param y 标记所在格纵坐标
 * @param blocked 不可通行的方向
 * @returns 通行度标记
 */
function createPassMark(x: number, y: number, blocked: Partial<IMapPassMark['blocked']>): IMapPassMark {
  return { x, y, blocked: { up: false, right: false, down: false, left: false, ...blocked }, dot: false };
}

/**
 * 造一份铺满整张地图的通行度标记，四个方向都不可通行
 * @param width 地图宽度（格子数）
 * @param height 地图高度（格子数）
 * @returns 每格一条的通行度标记
 */
function createFullPassMarks(width: number, height: number): readonly IMapPassMark[] {
  const marks: IMapPassMark[] = [];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1)
      marks.push(createPassMark(x, y, { up: true, right: true, down: true, left: true }));
  }

  return marks;
}

/**
 * 造一个 1 格宽的文档，用于把单个图块放进渲染模型
 * @param value 格子里的图块编号
 * @param tileGroups 图块目录
 * @returns 单格文档
 */
function createSingleCellDocument(value: number, tileGroups: IMapDocument['tileGroups']): IMapDocument {
  const layer: IMapLayer = { id: 'layer-base', name: '基础层', zIndex: 0, isEventLayer: false, cells: [[value]] };

  return createMapDocument({ width: 1, height: 1, layers: [layer], tileGroups });
}

/**
 * 造一个普通模式的视图参数：画布 128 × 96（4 列 × 3 行），视口在左上角
 * @param overrides 覆盖视图字段
 * @returns 视图参数
 */
function createView(overrides: Partial<IMapRenderView> = {}): IMapRenderView {
  return {
    width: 128,
    height: 96,
    currentLayerId: 'layer-base',
    aboveLayerOpacity: 0.3,
    viewport: { left: 0, top: 0 },
    bigMap: false,
    passMarks: [],
    ...overrides,
  };
}

/**
 * 造一张 2 × 2、每格都是自动元件编号 1 的地图，用于缩略逐格数据的四块用例
 * @returns 2 × 2 的自动元件地图
 */
function createAutotileDocument(): IMapDocument {
  const group = createSizedTileGroup({
    id: 'group-autotile',
    autotile: { type: MapAutotileType.Small2x3, connections: [] },
  });
  const layer: IMapLayer = {
    id: 'layer-base',
    name: '基础层',
    zIndex: 0,
    isEventLayer: false,
    cells: [
      [1, 1],
      [1, 1],
    ],
  };

  return createMapDocument({ width: 2, height: 2, layers: [layer], tileGroups: [group] });
}

describe('buildMapRenderModel 普通模式', () => {
  // 大地图 + 小视口：只输出视口覆盖的行列范围，不输出整图
  it('只输出视口内的格子', () => {
    const document = createWideMapDocument(40, 40);
    const model = buildMapRenderModel(document, createView({ width: 64, height: 96, currentLayerId: 'layer-wide' }));

    expect(model.cells).toHaveLength(6);
    expect(model.cells[0].key).toBe('layer-wide:0:0');
    expect(model.cells[0].width).toBe(32);
    expect(model.cells[0].height).toBe(32);
  });

  // 视口偏移时格子 key 与目标像素都以偏移后的行列计算
  it('按视口偏移取格子并归零像素坐标', () => {
    const document = createWideMapDocument(40, 40);
    const model = buildMapRenderModel(
      document,
      createView({ width: 64, height: 64, currentLayerId: 'layer-wide', viewport: { left: 5, top: 7 } }),
    );

    expect(model.cells).toHaveLength(4);
    expect(model.cells[0].key).toBe('layer-wide:5:7');
    expect(model.cells[0].x).toBe(0);
    expect(model.cells[0].y).toBe(0);
  });

  // 层按数组顺序输出：zIndex 故意写反时绘制顺序仍跟着数组，透明度按数组下标比较
  it('按数组顺序排列图层并按下标区分透明度', () => {
    const document = createMapDocument();
    const reversed: IMapDocument = {
      ...document,
      layers: document.layers.map((layer, index) => ({
        ...layer,
        zIndex: (document.layers.length - 1 - index) * 10,
      })),
    };
    const currentBase = buildMapRenderModel(reversed, createView({ aboveLayerOpacity: 0.5 }));

    expect(currentBase.cells).toHaveLength(24);
    expect(currentBase.cells[0].key).toBe('layer-base:0:0');
    expect(currentBase.cells[0].opacity).toBe(1);
    expect(currentBase.cells[12].key).toBe('layer-upper:0:0');
    // 空格不受图层不透明度影响；上图层的非空格子才取滑块值
    expect(currentBase.cells[12].opacity).toBe(1);
    expect(currentBase.cells.find((cell) => cell.key === 'layer-upper:1:1')!.opacity).toBe(0.5);

    const currentUpper = buildMapRenderModel(reversed, createView({ currentLayerId: 'layer-upper' }));

    expect(currentUpper.cells[0].opacity).toBe(1);
    expect(currentUpper.cells[12].opacity).toBe(1);
  });

  // 没有当前层时任何层都不算「高于当前层」，不透明度一律为 1
  it('没有当前层时所有层不透明度为 1', () => {
    const document = createMapDocument();
    const view = createView({ currentLayerId: 'layer-missing', aboveLayerOpacity: 0.5 });
    const model = buildMapRenderModel(document, view);

    expect(model.cells).toHaveLength(24);
    expect(model.cells.every((cell) => cell.opacity === 1)).toBe(true);
  });

  // 不同层的同一格 key 不同，避免画布子节点互相覆盖
  it('格子 key 同时含层标识与坐标', () => {
    const document = createMapDocument();
    const model = buildMapRenderModel(document, createView());
    const keys = new Set(model.cells.map((cell) => cell.key));

    expect(keys.size).toBe(model.cells.length);
  });

  // 空格子省略图片且 missing 为 false；目录里查不到的编号 missing 为 true；查到的图块带图片与裁切
  it('区分空格、未知编号与已查到的图块', () => {
    const document = createMapDocument();
    const base = document.layers[0];
    const cells = base.cells.map((row) => [...row]);
    const layers: readonly IMapLayer[] = [{ ...base, cells: cells }, document.layers[1]];
    cells[0][2] = 99;
    const modified: IMapDocument = { ...document, layers };
    const model = buildMapRenderModel(modified, createView());

    const found = model.cells.find((cell) => cell.key === 'layer-base:0:0')!;
    const unknown = model.cells.find((cell) => cell.key === 'layer-base:2:0')!;
    const empty = model.cells.find((cell) => cell.key === 'layer-base:0:1')!;

    expect(found.missing).toBe(false);
    expect(found.imagePath).toBe('content/map/tiles-a.png');
    expect(found.crop).toEqual({ x: 0, y: 0, width: 32, height: 32 });
    expect(unknown.missing).toBe(true);
    expect(unknown.imagePath).toBeUndefined();
    expect(unknown.crop).toBeUndefined();
    expect(empty.missing).toBe(false);
    expect(empty.imagePath).toBeUndefined();
    expect(empty.crop).toBeUndefined();
  });

  // 普通模式按可见范围生成横竖线
  it('按可见行列生成网格线', () => {
    const document = createMapDocument();
    const model = buildMapRenderModel(document, createView());
    const verticals = model.gridLines.filter((line) => line.vertical);
    const horizontals = model.gridLines.filter((line) => !line.vertical);

    expect(model.gridLines).toHaveLength(9);
    expect(verticals).toHaveLength(5);
    expect(horizontals).toHaveLength(4);
    expect(verticals[0].length).toBe(96);
    expect(horizontals[0].length).toBe(128);
  });

  // 视口落在地图之外时没有可见格，也就没有网格线
  it('没有可见格时不生成网格线', () => {
    const document = createMapDocument();
    const model = buildMapRenderModel(document, createView({ width: 64, height: 96, viewport: { left: 10, top: 0 } }));

    expect(model.cells).toHaveLength(0);
    expect(model.gridLines).toHaveLength(0);
  });

  // 普通模式把传入的通行度标记保持为逐方向箭头（dot 为 false）
  it('普通模式不把通行度标记降级为红点', () => {
    const document = createMapDocument();
    const model = buildMapRenderModel(
      document,
      createView({
        passMarks: [
          {
            x: 0,
            y: 0,
            blocked: { up: true, right: false, down: false, left: false },
            dot: true,
          },
        ],
      }),
    );

    expect(model.passMarks).toHaveLength(1);
    expect(model.passMarks[0].dot).toBe(false);
    expect(model.passMarks[0].blocked.up).toBe(true);
  });

  // 普通模式只保留视口内的通行度标记：输出条数只与可见格有关，与文档总格数无关
  it('只保留视口内的通行度标记', () => {
    const document = createWideMapDocument(40, 40);
    const model = buildMapRenderModel(
      document,
      createView({
        width: 416,
        height: 416,
        currentLayerId: 'layer-wide',
        viewport: { left: 3, top: 5 },
        passMarks: [
          createPassMark(0, 0, { up: true }),
          createPassMark(3, 5, { right: true }),
          createPassMark(15, 17, { down: true }),
          createPassMark(16, 17, { left: true }),
        ],
      }),
    );

    expect(model.passMarks).toHaveLength(2);
    expect(model.passMarks.map((mark) => `${mark.x},${mark.y}`)).toEqual(['3,5', '15,17']);
    expect(model.passMarks.every((mark) => mark.dot === false)).toBe(true);
    expect(model.passMarks[0].blocked.right).toBe(true);
    expect(model.passMarks[1].blocked.down).toBe(true);
  });

  // 普通模式输出空的 previewCells，供 Plan 09 的画布在本地覆盖成整条路径
  it('输出空的 previewCells 供画布覆盖整条路径', () => {
    const document = createMapDocument();
    const model = buildMapRenderModel(document, createView());

    expect(model.previewCells).toEqual([]);
  });

  // 框选 / 预览 / 悬停原样透传
  it('透传框选、预览与悬停', () => {
    const document = createMapDocument();
    const selection: IMapRect = { x: 1, y: 1, width: 2, height: 1 };
    const preview: IMapPreview = { rect: { x: 0, y: 0, width: 2, height: 2 }, patternWidth: 2, patternHeight: 2 };
    const hover = { x: 3, y: 2 };
    const model = buildMapRenderModel(document, createView({ selection, preview, hover }));

    expect(model.selection).toEqual(selection);
    expect(model.preview).toEqual(preview);
    expect(model.hover).toEqual(hover);
  });
});

describe('buildMapRenderModel 大地图模式', () => {
  // 256 × 256 图在 416 画布上只给缩略描述，不产逐格格子；视口原样透传
  it('只输出缩略描述而不产逐格格子', () => {
    const document = createWideMapDocument(256, 256);
    const model = buildMapRenderModel(
      document,
      createView({
        width: 416,
        height: 416,
        currentLayerId: 'layer-wide',
        viewport: { left: 100, top: 100 },
        bigMap: true,
      }),
    );

    expect(model.cells).toHaveLength(0);
    expect(model.gridLines).toHaveLength(0);
    expect(model.thumbnail).toEqual({
      width: 416,
      height: 416,
      scale: 1.625,
      offsetX: 0,
      offsetY: 0,
      textureWidth: 416,
      textureHeight: 416,
    });
    expect(model.viewport).toEqual({ left: 100, top: 100 });
  });

  // 缩略纹理边长受 512 上限约束，映射到画布仍等比居中
  it('把缩略纹理边长夹到 512', () => {
    const document: IMapDocument = { ...createMapDocument(), width: 600, height: 600 };
    const model = buildMapRenderModel(document, createView({ width: 2000, height: 2000, bigMap: true }));

    expect(model.thumbnail!.textureWidth).toBe(512);
    expect(model.thumbnail!.textureHeight).toBe(512);
    expect(model.thumbnail!.scale).toBeCloseTo(2000 / 600, 6);
  });

  // 缩略格小于 16px 时通行度降级为单色点（D-12 的四色箭头只适用普通模式）
  it('缩略格小于 16px 时把通行度降级为单色点', () => {
    const document = createWideMapDocument(100, 50);
    const marks = [createPassMark(3, 4, { right: true })];
    const model = buildMapRenderModel(
      document,
      createView({ width: 400, height: 400, currentLayerId: 'layer-wide', bigMap: true, passMarks: marks }),
    );

    expect(model.passMarks).toHaveLength(1);
    expect(model.passMarks[0].dot).toBe(true);
    expect(model.passMarks[0].blocked.right).toBe(true);
    expect(model.passMarks[0].x).toBe(0);
    expect(model.passMarks[0].y).toBe(4);
  });

  // 416 画布上的 256 × 256 图：step = 10，65536 条标记被压到不超过 26 × 26 条
  it('把整层通行度按缩略格降采样', () => {
    const document = createWideMapDocument(256, 256);
    const marks = createFullPassMarks(256, 256);
    const model = buildMapRenderModel(
      document,
      createView({ width: 416, height: 416, currentLayerId: 'layer-wide', bigMap: true, passMarks: marks }),
    );

    expect(model.passMarks.length).toBeLessThanOrEqual(26 * 26);
    expect(model.passMarks.length).toBeGreaterThan(0);
    expect(model.passMarks.every((mark) => mark.x % 10 === 0 && mark.y % 10 === 0)).toBe(true);
    expect(model.passMarks.every((mark) => mark.dot)).toBe(true);
  });

  // 画布放大到 4096（缩略格 16px）时 step 退回 1，不做合并
  it('缩略格够大时不合并通行度标记', () => {
    const document = createWideMapDocument(256, 256);
    const marks = createFullPassMarks(256, 256);
    const model = buildMapRenderModel(
      document,
      createView({ width: 4096, height: 4096, currentLayerId: 'layer-wide', bigMap: true, passMarks: marks }),
    );

    expect(model.passMarks).toHaveLength(256 * 256);
    expect(model.passMarks.every((mark) => !mark.dot)).toBe(true);
  });

  // 同一桶内的两个标记只留一条，四个方向取逻辑或
  it('同一缩略桶内的方向取逻辑或', () => {
    const document = createWideMapDocument(256, 256);
    const model = buildMapRenderModel(
      document,
      createView({
        width: 416,
        height: 416,
        currentLayerId: 'layer-wide',
        bigMap: true,
        passMarks: [createPassMark(0, 0, { up: true }), createPassMark(1, 1, { right: true })],
      }),
    );

    expect(model.passMarks).toHaveLength(1);
    expect(model.passMarks[0].x).toBe(0);
    expect(model.passMarks[0].y).toBe(0);
    expect(model.passMarks[0].blocked.up).toBe(true);
    expect(model.passMarks[0].blocked.right).toBe(true);
    expect(model.passMarks[0].dot).toBe(true);
  });

  // 普通模式不带缩略描述
  it('普通模式不带缩略描述', () => {
    const document = createMapDocument();
    const model = buildMapRenderModel(document, createView());

    expect(model.thumbnail).toBeUndefined();
  });
});

describe('buildMapRenderModel 格度量', () => {
  // 文档自报 48 × 24 也只是素材切分的依据：模型上报的显示格恒为 32 × 32
  it('文档声明的格尺寸不进入模型度量', () => {
    const document = createMapDocument({
      cellWidth: 48,
      cellHeight: 24,
      tileGroups: [createSizedTileGroup({ cellWidth: 64, cellHeight: 64 })],
    });
    const model = buildMapRenderModel(document, createView({ width: 192, height: 72 }));
    const first = model.cells[0];

    expect(model.renderScale).toBe(1);
    expect(model.cellWidth).toBe(32);
    expect(model.cellHeight).toBe(32);
    expect({ x: first.x, y: first.y, width: first.width, height: first.height }).toEqual({
      x: 0,
      y: 0,
      width: 32,
      height: 32,
    });
  });

  // 150%：显示格仍是 32，倍率单独上报；屏幕格像素 = 32 × 1.5
  it('把缩放作为整体倍率上报而不乘进格度量', () => {
    const document = createMapDocument({ tileGroups: [createSizedTileGroup({ cellWidth: 64, cellHeight: 64 })] });
    const model = buildMapRenderModel(document, createView({ width: 192, height: 144, zoom: 1.5 }));
    const first = model.cells[0];

    expect(model.renderScale).toBe(1.5);
    expect(model.cellWidth).toBe(32);
    expect(model.cellHeight).toBe(32);
    expect(model.cellWidth * model.renderScale).toBe(48);
    expect({ x: first.x, y: first.y, width: first.width, height: first.height }).toEqual({
      x: 0,
      y: 0,
      width: 32,
      height: 32,
    });
  });

  // 200%：屏幕格 64，模型的显示格基准还是 32
  it('200% 下屏幕格翻倍而模型格基准仍是 32', () => {
    const document = createMapDocument({ tileGroups: [createSizedTileGroup({ cellWidth: 64, cellHeight: 64 })] });
    const model = buildMapRenderModel(document, createView({ width: 256, height: 192, zoom: 2 }));
    const first = model.cells[0];

    expect(model.renderScale).toBe(2);
    expect(model.cellWidth).toBe(32);
    expect(model.cellHeight).toBe(32);
    expect(model.cellWidth * model.renderScale).toBe(64);
    expect({ x: first.x, y: first.y, width: first.width, height: first.height }).toEqual({
      x: 0,
      y: 0,
      width: 32,
      height: 32,
    });
  });

  // 大地图固定 renderScale = 1：缩略图已按画布像素算好，再乘一次就会溢出画布
  it('大地图模式上报固定的格度量与倍率 1', () => {
    const document = createWideMapDocument(100, 50);
    const model = buildMapRenderModel(
      document,
      createView({ width: 400, height: 400, currentLayerId: 'layer-wide', bigMap: true, zoom: 2 }),
    );

    expect(model.renderScale).toBe(1);
    expect(model.cellWidth).toBe(32);
    expect(model.cellHeight).toBe(32);
    expect(model.cells).toHaveLength(0);
    expect(model.thumbnail).toBeDefined();
  });

  // 空模型（大地图但文档尺寸为 0）同样带 renderScale = 1
  it('空模型也带倍率 1', () => {
    const document = createMapDocument({ width: 0, height: 0 });
    const model = buildMapRenderModel(document, createView({ width: 416, height: 416, bigMap: true }));

    expect(model.renderScale).toBe(1);
    expect(model.cells).toHaveLength(0);
  });
});

describe('buildMapRenderModel 可见格数与缩放同源', () => {
  // 13 × 13 的画布在 100% 下看到 13 列：竖直网格线 14 条（夹具放大到 16 × 16 才不会被文档裁掉）
  it('100% 时 416 宽的画布看到 13 列', () => {
    const document = createMapDocument({ cellWidth: 48, cellHeight: 48, width: 16, height: 16 });
    const model = buildMapRenderModel(document, createView({ width: 416, height: 416 }));
    const verticals = model.gridLines.filter((line) => line.vertical);

    expect(model.renderScale).toBe(1);
    expect(verticals).toHaveLength(14);
  });

  // 同样 416 宽的画布在 200% 下只看到 7 列：竖直网格线 8 条
  it('200% 时同一块画布只看到 7 列', () => {
    const document = createMapDocument({ cellWidth: 48, cellHeight: 48, width: 16, height: 16 });
    const model = buildMapRenderModel(document, createView({ width: 416, height: 416, zoom: 2 }));
    const verticals = model.gridLines.filter((line) => line.vertical);

    expect(model.renderScale).toBe(2);
    expect(verticals).toHaveLength(8);
  });

  // 布局与渲染模型同源：屏幕格像素 = 模型格基准 × 模型倍率
  it('布局的格像素等于模型格基准乘倍率', () => {
    const layout = resolveMapLayout({ zoom: 1.5 });
    const document = createMapDocument();
    const model = buildMapRenderModel(
      document,
      createView({ width: layout.canvasWidth, height: layout.canvasHeight, zoom: 1.5 }),
    );

    expect(layout.canvasWidth).toBe(624);
    expect(model.renderScale).toBe(layout.renderScale);
    expect(model.cellWidth * model.renderScale).toBe(layout.cellWidth);
  });
});

describe('buildMapRenderModel 动画帧', () => {
  // 逐行扫描的动画只给帧轴 / 步长 / 帧数 / 行格数，不把 255 个矩形塞进模型
  it('动画格带帧轴、帧步长、帧数与行格数', () => {
    const group = createTileGroup({
      id: 'group-animate',
      frames: 255,
      read: MapTextureReadType.ScanAnimate,
      columns: 3,
    });
    const document = createMapDocument({ tileGroups: [group] });
    const model = buildMapRenderModel(document, createView());
    const cell = model.cells.find((item) => item.key === 'layer-base:0:0')!;

    expect(cell.frameAxis).toBe(MapFrameAxis.Scan);
    expect(cell.frameStride).toBe(32);
    expect(cell.frameCount).toBe(255);
    expect(cell.frameColumns).toBe(3);
    expect(cell.defaultFrame).toBe(-1);
    expect(model.cells).toHaveLength(24);
  });

  // 静态格不带帧轴与帧数，画布按「没有动画」处理
  it('静态格不带帧轴', () => {
    const document = createMapDocument();
    const model = buildMapRenderModel(document, createView());
    const cell = model.cells.find((item) => item.key === 'layer-base:0:0')!;

    expect(cell.frameAxis).toBeUndefined();
    expect(cell.frameStride).toBeUndefined();
    expect(cell.frameCount).toBeUndefined();
    expect(cell.defaultFrame).toBe(-1);
  });

  // 条目声明的固定帧原样带进模型
  it('固定帧来自图块条目', () => {
    const entry: IMapTileEntry = {
      number: 7,
      column: 0,
      row: 0,
      name: '固定帧图块',
      pass: createOpenPass(),
      defaultFrame: 3,
    };
    const document = createSingleCellDocument(7, [
      createTileGroup({ tiles: [entry], frames: 4, read: MapTextureReadType.RowAnimate, columns: 4 }),
    ]);
    const model = buildMapRenderModel(document, createView({ width: 32, height: 32 }));

    expect(model.cells).toHaveLength(1);
    expect(model.cells[0].defaultFrame).toBe(3);
    expect(model.cells[0].frameCount).toBe(4);
  });
});

describe('buildMapRenderModel 自动拼接', () => {
  // 自动元件格带四块象限矩形，裁切取左上那一块
  it('自动元件格带四块象限矩形', () => {
    const group = createSizedTileGroup({
      id: 'group-autotile',
      autotile: { type: MapAutotileType.Small2x3, connections: [] },
    });
    const document = createMapDocument({ tileGroups: [group] });
    const model = buildMapRenderModel(document, createView());
    const cell = model.cells.find((item) => item.key === 'layer-base:0:0')!;
    const quarters = cell.autotileQuarters!;

    expect(quarters.lt.width).toBe(16);
    expect(quarters.lt.height).toBe(16);
    expect(quarters.rt.width).toBe(16);
    expect(quarters.rb.height).toBe(16);
    expect(quarters.lb.width).toBe(16);
    expect(cell.crop).toEqual(quarters.lt);
  });

  // 连接数由同层邻居算出：右邻居相同值时左上块落在另一位置
  it('连接数随邻居变化', () => {
    const group = createSizedTileGroup({
      id: 'group-autotile',
      autotile: { type: MapAutotileType.Small2x3, connections: [] },
    });
    const connectedLayer: IMapLayer = {
      id: 'layer-base',
      name: '基础层',
      zIndex: 0,
      isEventLayer: false,
      cells: [[1, 1]],
    };
    const isolatedLayer: IMapLayer = {
      id: 'layer-base',
      name: '基础层',
      zIndex: 0,
      isEventLayer: false,
      cells: [[1, 0]],
    };
    const connected = buildMapRenderModel(
      createMapDocument({ width: 2, height: 1, layers: [connectedLayer], tileGroups: [group] }),
      createView({ width: 64, height: 32 }),
    );
    const isolated = buildMapRenderModel(
      createMapDocument({ width: 2, height: 1, layers: [isolatedLayer], tileGroups: [group] }),
      createView({ width: 64, height: 32 }),
    );

    expect(connected.cells[0].autotileQuarters).not.toEqual(isolated.cells[0].autotileQuarters);
  });
});

describe('buildMapRenderModel Tileset', () => {
  // Tileset 声明的读取方式是 Grid：编号 1005 的 (1,1) 格裁切就是它自己那一格，不是整张图集
  it('Grid 规则下取图集里自己那一格', () => {
    const entry: IMapTileEntry = {
      number: 1005,
      column: 1,
      row: 1,
      name: 'Tileset 格',
      pass: createOpenPass(),
    };
    const group = createSizedTileGroup({
      id: 'group-tileset',
      category: MapTileCategory.Tileset,
      read: MapTextureReadType.Grid,
      cellWidth: 32,
      cellHeight: 32,
      tileset: { cellWidth: 32, cellHeight: 32, columns: 8, rows: 8 },
      tiles: [entry],
    });
    const document = createSingleCellDocument(1005, [group]);
    const model = buildMapRenderModel(document, createView({ width: 32, height: 32 }));

    expect(model.cells).toHaveLength(1);
    expect(model.cells[0].crop).toEqual({ x: 32, y: 32, width: 32, height: 32 });
    expect(model.cells[0].autotileQuarters).toBeUndefined();
  });
});

describe('buildThumbnailCells 大地图逐格数据', () => {
  // 缩略里的自动元件格与普通模式一样拆四块，四块象限与裁切逐块相等（U-28）
  it('自动元件格的四块象限与普通模式逐块相等', () => {
    const document = createAutotileDocument();
    const thumbnail = buildThumbnailCells(document, 64, 64, 'layer-base', 1);
    const normal = buildMapRenderModel(document, createView({ width: 64, height: 64 }));

    expect(thumbnail).toHaveLength(4);
    expect(thumbnail.every((cell) => cell.autotileQuarters !== undefined)).toBe(true);

    for (const cell of thumbnail) {
      const reference = normal.cells.find((item) => item.key === cell.key)!;

      expect(cell.autotileQuarters).toEqual(reference.autotileQuarters);
      expect(cell.crop).toEqual(reference.crop);
    }
  });

  // 缩略里的大素材按 contain 等比缩进格子并居中，目标矩形与普通模式相等（U-29）
  it('大素材按 contain 摆放且目标矩形与普通模式相等', () => {
    const group = createSizedTileGroup({ cellWidth: 96, cellHeight: 64 });
    const document = createSingleCellDocument(1, [group]);
    const thumbnail = buildThumbnailCells(document, 32, 32, 'layer-base', 1);
    const normal = buildMapRenderModel(document, createView({ width: 32, height: 32 }));

    expect(thumbnail).toHaveLength(1);

    const cell = thumbnail[0];
    const reference = normal.cells[0];

    expect(cell.width).toBe(32);
    expect(cell.height).toBeCloseTo(64 / 3, 6);
    expect(cell.y).toBeCloseTo(16 / 3, 6);
    expect(cell.x).toBeCloseTo(reference.x, 6);
    expect(cell.y).toBeCloseTo(reference.y, 6);
    expect(cell.width).toBeCloseTo(reference.width, 6);
    expect(cell.height).toBeCloseTo(reference.height, 6);
  });

  // 按数组顺序输出，高于当前层的图层套统一不透明度；zIndex 写反也不影响顺序，空格与目录外编号不产生格子
  it('按数组顺序输出并区分上层不透明度', () => {
    const document = createMapDocument();
    const base = document.layers[0];
    const cells = base.cells.map((row) => [...row]);

    cells[2][2] = 99;
    const withUnknown: IMapDocument = {
      ...document,
      layers: [
        { ...base, cells, zIndex: 10 },
        { ...document.layers[1], zIndex: 0 },
      ],
    };
    const thumbnail = buildThumbnailCells(withUnknown, 64, 48, 'layer-base', 0.3);

    expect(thumbnail).toHaveLength(8);
    expect(thumbnail.slice(0, 7).every((cell) => cell.key.startsWith('layer-base:') && cell.opacity === 1)).toBe(true);
    expect(thumbnail[7].key).toBe('layer-upper:1:1');
    expect(thumbnail[7].opacity).toBe(0.3);
    expect(thumbnail.some((cell) => cell.key === 'layer-base:2:0')).toBe(false);
    expect(thumbnail.some((cell) => cell.key === 'layer-base:2:2')).toBe(false);
  });

  // 每格 4px 正好压在可见性下限上，四块仍然展开（`>=` 是包含的）
  it('每格 4px 时仍拆四块', () => {
    const document = createAutotileDocument();
    const thumbnail = buildThumbnailCells(document, 8, 8, 'layer-base', 1);

    expect(thumbnail).toHaveLength(4);
    expect(thumbnail.every((cell) => cell.autotileQuarters !== undefined)).toBe(true);
  });

  // 每格 2px 时不再拆四块：裁切退回该图块的第 0 帧，contain 目标矩形保持不变
  it('每格小于 4px 时不拆四块但保留 contain 矩形', () => {
    const document = createAutotileDocument();
    const thumbnail = buildThumbnailCells(document, 4, 4, 'layer-base', 1);

    expect(thumbnail).toHaveLength(4);
    expect(thumbnail.every((cell) => cell.autotileQuarters === undefined)).toBe(true);
    expect(thumbnail[0].crop).toEqual({ x: 0, y: 0, width: 32, height: 32 });
    expect(thumbnail[0].x).toBe(0);
    expect(thumbnail[0].y).toBe(0);
    expect(thumbnail[0].width).toBe(2);
    expect(thumbnail[0].height).toBe(2);
  });

  // 可见性上限不连坐 contain：大素材在每格 2px 时仍按比例缩进格子，不拉满整格
  it('每格小于 4px 时大素材仍按 contain 摆放', () => {
    const group = createSizedTileGroup({ cellWidth: 96, cellHeight: 64 });
    const document = createSingleCellDocument(1, [group]);
    const thumbnail = buildThumbnailCells(document, 2, 2, 'layer-base', 1);
    const cell = thumbnail[0];
    const expectedHeight = (64 / 96) * 2;

    expect(thumbnail).toHaveLength(1);
    expect(cell.autotileQuarters).toBeUndefined();
    expect(cell.crop).toEqual({ x: 0, y: 0, width: 96, height: 64 });
    expect(cell.width).toBeCloseTo(2, 6);
    expect(cell.height).toBeCloseTo(expectedHeight, 6);
    expect(cell.y).toBeCloseTo((2 - expectedHeight) / 2, 6);
    expect(cell.height).toBeLessThan(cell.width);
  });

  // 文档尺寸或纹理尺寸非法时返回空数组而不抛错
  it('非法尺寸返回空数组', () => {
    const document = createMapDocument();

    expect(buildThumbnailCells({ ...document, width: 0 }, 64, 48, 'layer-base', 1)).toEqual([]);
    expect(buildThumbnailCells({ ...document, height: 0 }, 64, 48, 'layer-base', 1)).toEqual([]);
    expect(buildThumbnailCells(document, 0, 48, 'layer-base', 1)).toEqual([]);
    expect(buildThumbnailCells(document, 64, -1, 'layer-base', 1)).toEqual([]);
  });
});

describe('buildThumbnailCells 小地图铺满（U-30）', () => {
  // 8×6 的「小营地」缩略是 416×312、每格 52×52，逐格铺满且相邻格首尾相接（行宽之和 416、列高之和 312）
  it('8×6 缩略每格铺满且首尾相接', () => {
    const document = createWideMapDocument(8, 6);
    const thumbnail = buildThumbnail(document, 416, 416);

    expect(thumbnail.scale).toBe(52);
    expect(thumbnail.textureWidth).toBe(416);
    expect(thumbnail.textureHeight).toBe(312);

    const cells = buildThumbnailCells(document, thumbnail.textureWidth, thumbnail.textureHeight, 'layer-wide', 1);

    expect(cells).toHaveLength(48);

    for (let row = 0; row < 6; row += 1) {
      for (let column = 0; column < 8; column += 1) {
        const cell = cells[row * 8 + column];

        expect(cell.x).toBe(column * 52);
        expect(cell.y).toBe(row * 52);
        expect(cell.width).toBe(52);
        expect(cell.height).toBe(52);

        if (column < 7) expect(cell.x + cell.width).toBe(cells[row * 8 + column + 1].x);
      }
    }

    expect(cells[0].x).toBe(0);
    expect(cells[7].x + cells[7].width).toBe(416);
    expect(cells[47].y + cells[47].height).toBe(312);
  });

  // 自动元件格在缩略里同样铺满 52×52，四块象限各占 26×26，裁切取左上那一块
  it('自动元件格的四块铺满缩略格子', () => {
    const group = createSizedTileGroup({
      id: 'group-autotile',
      autotile: { type: MapAutotileType.Big3x4, connections: [] },
    });
    const cells: number[][] = [];

    for (let y = 0; y < 6; y += 1) {
      const row: number[] = [];

      for (let x = 0; x < 8; x += 1) row.push(1);
      cells.push(row);
    }

    const document = createMapDocument({
      id: 'map-thumb-autotile',
      width: 8,
      height: 6,
      layers: [{ id: 'layer-autotile', name: '自动元件层', zIndex: 0, isEventLayer: false, cells }],
      tileGroups: [group],
    });
    const thumbnail = buildThumbnail(document, 416, 416);
    const thumbnailCells = buildThumbnailCells(
      document,
      thumbnail.textureWidth,
      thumbnail.textureHeight,
      'layer-autotile',
      1,
    );

    expect(thumbnailCells).toHaveLength(48);
    expect(thumbnailCells.every((cell) => cell.autotileQuarters !== undefined)).toBe(true);
    expect(thumbnailCells.every((cell) => cell.width === 52 && cell.height === 52)).toBe(true);
    expect(thumbnailCells[0].crop).toEqual(thumbnailCells[0].autotileQuarters!.lt);
  });

  // 同一份 8×6 文档在普通模式仍是 32×32 的显示格，证明放大开关只在大地图缩略生效
  it('普通模式没有放大', () => {
    const document = createWideMapDocument(8, 6);
    const model = buildMapRenderModel(document, createView({ width: 416, height: 416, currentLayerId: 'layer-wide' }));

    expect(model.cells[0].width).toBe(32);
    expect(model.cells[0].height).toBe(32);
  });
});

describe('buildMapRenderModel 棋盘格背景', () => {
  // 普通模式把整张画布切成 16px 方块，面积之和等于画布面积
  it('普通模式给出覆盖整张画布的 16px 棋盘格', () => {
    const model = buildMapRenderModel(createMapDocument(), createView({ width: 128, height: 96 }));
    const area = model.background.reduce((sum, rect) => sum + rect.width * rect.height, 0);

    expect(model.background).toHaveLength(8 * 6);
    expect(model.background.every((rect) => rect.width === 16 && rect.height === 16)).toBe(true);
    expect(area).toBe(128 * 96);
  });

  // 大地图模式同样给出背景矩形，背景只随画布像素增长
  it('大地图模式也给出背景矩形', () => {
    const model = buildMapRenderModel(
      createWideMapDocument(100, 50),
      createView({ width: 400, height: 304, currentLayerId: 'layer-wide', bigMap: true }),
    );

    expect(model.background.length).toBeGreaterThan(0);
    expect(model.background.every((rect) => rect.width === 16 && rect.height === 16)).toBe(true);
  });

  // 任一尺寸非正时不给背景矩形
  it('尺寸非正时背景为空', () => {
    expect(buildBackgroundRects(0, 100, 16)).toEqual([]);
    expect(buildBackgroundRects(100, 0, 16)).toEqual([]);
    expect(buildBackgroundRects(100, 100, 0)).toEqual([]);
  });
});

describe('buildMapRenderModel 空白格不透明度', () => {
  // 空白格不受图层不透明度影响；有图格仍取该层值
  it('空格 opacity 恒为 1，有图格取图层不透明度', () => {
    const document = createMapDocument();
    const model = buildMapRenderModel(document, createView({ aboveLayerOpacity: 0.3 }));
    const emptyUpper = model.cells.find((cell) => cell.key === 'layer-upper:0:0')!;
    const tileUpper = model.cells.find((cell) => cell.key === 'layer-upper:1:1')!;
    const emptyBase = model.cells.find((cell) => cell.key === 'layer-base:0:1')!;

    expect(emptyUpper.missing).toBe(false);
    expect(emptyUpper.opacity).toBe(1);
    expect(emptyBase.opacity).toBe(1);
    expect(tileUpper.opacity).toBe(0.3);
  });

  // 缺图格仍按图层不透明度绘制，不被空白格规则连带
  it('缺图格仍取图层不透明度', () => {
    const document = createMapDocument();
    const upper = document.layers[1];
    const cells = upper.cells.map((row) => [...row]);

    cells[0][0] = 99;
    const modified: IMapDocument = {
      ...document,
      layers: [document.layers[0], { ...upper, cells }],
    };
    const model = buildMapRenderModel(modified, createView({ currentLayerId: 'layer-base', aboveLayerOpacity: 0.3 }));
    const unknown = model.cells.find((cell) => cell.key === 'layer-upper:0:0')!;

    expect(unknown.missing).toBe(true);
    expect(unknown.opacity).toBe(0.3);
  });
});

describe('buildMapRenderModel 隐藏更低层', () => {
  // 当前层不是最底层且勾选隐藏：更低层直接不产出格子，而不是把不透明度设成 0
  it('勾选后更低层不产出格子', () => {
    const document = createMapDocument();
    const shown = buildMapRenderModel(document, createView({ currentLayerId: 'layer-upper' }));
    const hidden = buildMapRenderModel(document, createView({ currentLayerId: 'layer-upper', hideLowerLayers: true }));

    expect(shown.cells).toHaveLength(24);
    expect(hidden.cells).toHaveLength(12);
    expect(hidden.cells.every((cell) => cell.key.startsWith('layer-upper:'))).toBe(true);
    expect(hidden.cells.some((cell) => cell.key.startsWith('layer-base:'))).toBe(false);
  });

  // 当前层就是最底层时没有更低层可藏，勾选与否产出完全一致
  it('当前层是最底层时勾选不改变结果', () => {
    const document = createMapDocument();
    const shown = buildMapRenderModel(document, createView({ currentLayerId: 'layer-base' }));
    const hidden = buildMapRenderModel(document, createView({ currentLayerId: 'layer-base', hideLowerLayers: true }));

    expect(hidden.cells).toHaveLength(shown.cells.length);
    expect(hidden.cells.map((cell) => cell.key)).toEqual(shown.cells.map((cell) => cell.key));
  });

  // 没有当前层时该开关不启用，所有图层照常输出
  it('没有当前层时勾选不改变结果', () => {
    const document = createMapDocument();
    const hidden = buildMapRenderModel(
      document,
      createView({ currentLayerId: 'layer-missing', hideLowerLayers: true }),
    );

    expect(hidden.cells).toHaveLength(24);
    expect(hidden.cells.some((cell) => cell.key.startsWith('layer-base:'))).toBe(true);
  });

  // 缩略纹理构建路径不接收该开关：更低层仍然出现在缩略逐格数据里
  it('缩略图不受隐藏更低层影响', () => {
    const document = createMapDocument();
    const thumbnail = buildThumbnailCells(document, 64, 48, 'layer-upper', 0.3);

    expect(thumbnail.some((cell) => cell.key.startsWith('layer-base:'))).toBe(true);
    expect(thumbnail.some((cell) => cell.key.startsWith('layer-upper:'))).toBe(true);
  });
});
