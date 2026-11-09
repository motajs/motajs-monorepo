import {
  IMapDataSection,
  IMapDirections,
  IMapDocument,
  IMapTileEntry,
  IMapTileGroup,
  MapTextureReadType,
  MapTileCategory,
} from '@motajs/editor-impl/map';
import { parseTableText, serializeTableText } from '@motajs/editor-impl/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryBackend } from '../memoryBackend';
import {
  applyMapDataSection,
  applyMapPropertiesSection,
  createMapCapabilities,
  IMapFileRecord,
  mapFilePath,
  MAP_LIST_PATH,
  toMapDocument,
} from '../mapFiles';

// 开发宿主地图适配器的单元测试：双向造型、两个保存域互不覆盖、图层别名真的落盘、图块目录只从选项进来。
// 全部经真实的内存后端，不碰面板；面板行为由端到端用例覆盖。

/** 四方向都可通行的方向表 */
const OPEN_DIRECTIONS: IMapDirections = { up: true, right: true, down: true, left: true };

/** 四方向都不可通行的方向表 */
const BLOCKED_DIRECTIONS: IMapDirections = { up: false, right: false, down: false, left: false };

/**
 * 造一个图块条目；裁切由素材组的读取规则现算，条目只带编号与图集位置
 * @param number 图块编号
 * @param column 图集列号
 * @param name 图块显示名
 * @param blocked 为 true 时该图块四方向都不可通行
 * @returns 图块条目
 */
function createTileEntry(number: number, column: number, name: string, blocked: boolean = false): IMapTileEntry {
  const directions = blocked ? BLOCKED_DIRECTIONS : OPEN_DIRECTIONS;

  return {
    number,
    column,
    row: 0,
    name,
    pass: { out: directions, in: OPEN_DIRECTIONS, onlyEventLayer: false },
  };
}

/** 适配器测试用的图块目录：两个分类，第二个分类的图片故意指向不存在的文件 */
const TEST_TILE_GROUPS: readonly IMapTileGroup[] = [
  {
    id: 'terrain',
    name: '地形',
    imagePath: 'content/map/terrain.png',
    columns: 2,
    tiles: [createTileEntry(1, 0, '草地'), createTileEntry(2, 1, '墙', true)],
    category: MapTileCategory.Terrain,
    read: MapTextureReadType.Grid,
    cellWidth: 32,
    cellHeight: 32,
    frames: 1,
  },
  {
    id: 'missing',
    name: '缺图',
    imagePath: 'content/map/does-not-exist.png',
    columns: 1,
    tiles: [createTileEntry(3, 0, '物件')],
    category: MapTileCategory.Item,
    read: MapTextureReadType.Grid,
    cellWidth: 32,
    cellHeight: 32,
    frames: 1,
  },
];

/**
 * 造一份 3×2、两层、带属性 / 事件 / 额外字段的演示记录
 * @param overrides 覆盖个别字段
 * @returns 演示记录
 */
function createRecord(overrides: Partial<IMapFileRecord> = {}): IMapFileRecord {
  return {
    id: 'm1',
    title: '样例地图',
    width: 3,
    layers: { 0: [1, 2, 3, 4, 5, 6], 1: [0, 0, 0, 0, 0, 0] },
    layerNames: { 0: '底层', 1: '上层' },
    properties: { initialGold: 10 },
    events: { '1,1': { type: 'battle', enemyId: 'slime' } },
    extra: { custom: '保留', order: 7 },
    ...overrides,
  };
}

/**
 * 把中立文档收成数据域
 * @param document 中立文档
 * @returns 面板会交给宿主的数据域
 */
function toSection(document: IMapDocument): IMapDataSection {
  return {
    id: document.id,
    title: document.title,
    width: document.width,
    height: document.height,
    layers: document.layers,
  };
}

/**
 * 把一份记录按宿主格式写进内存后端，并同步写清单
 * @param backend 内存后端
 * @param records 要预置的记录
 */
async function seedProject(backend: MemoryBackend, records: readonly IMapFileRecord[]): Promise<void> {
  const maps = records.map((record) => record.id);

  await backend.writeFile(MAP_LIST_PATH, serializeTableText({ maps }, ''));
  for (const record of records) await backend.writeFile(mapFilePath(record.id), serializeTableText(record, ''));
}

/**
 * 从内存后端读回一份地图记录
 * @param backend 内存后端
 * @param mapId 地图标识
 * @returns 解析出的记录
 */
async function readRecord(backend: MemoryBackend, mapId: string): Promise<IMapFileRecord> {
  const parsed = parseTableText(await backend.readFile(mapFilePath(mapId)));

  if (parsed.value === undefined) throw new Error(`地图文件无法解析：${mapId}`);

  return parsed.value as IMapFileRecord;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('演示宿主地图适配器', () => {
  // 扁平层按 width 切成 [y][x]，高度由各层完整行数的最小值推导
  it('扁平层切成 [y][x] 且高度由长度推导', () => {
    const record = createRecord({ layers: { 0: [1, 2, 3, 4, 5, 6], 1: [7, 8, 9, 10, 11, 12, 13, 14, 15] } });
    const document = toMapDocument(record, TEST_TILE_GROUPS);

    expect(document.width).toBe(3);
    expect(document.height).toBe(2);
    expect(document.layers).toHaveLength(2);
    expect(document.layers[0].cells).toEqual([
      [1, 2, 3],
      [4, 5, 6],
    ]);
    // 第二层有 3 行，按最小值统一成 2 行：长出的部分截断
    expect(document.layers[1].cells).toEqual([
      [7, 8, 9],
      [10, 11, 12],
    ]);
  });

  // 层别名缺失时回退为「图层 N」
  it('层别名缺失时回退为「图层 N」', () => {
    const record = createRecord({ layerNames: { 1: '上层' } });
    const document = toMapDocument(record, TEST_TILE_GROUPS);

    expect(document.layers[0].name).toBe('图层 1');
    expect(document.layers[1].name).toBe('上层');
  });

  // 适配器只做格式转换：zIndex = 数组位置 × 10
  it('图层 zIndex 按数组位置乘 10', () => {
    const record = createRecord({ layers: { 0: [0, 0, 0], 1: [0, 0, 0], 2: [0, 0, 0] } });
    const document = toMapDocument(record, TEST_TILE_GROUPS);

    expect(document.layers.map((layer) => layer.zIndex)).toEqual([0, 10, 20]);
  });

  // 保存数据域后 properties / events / extra 与 title 逐字不变
  it('保存数据域后 event / extra / properties 逐字不变', () => {
    const record = createRecord();
    const document = toMapDocument(record, TEST_TILE_GROUPS);
    const layers = document.layers.map((layer, index) =>
      index === 0
        ? {
            ...layer,
            cells: [
              [0, 0, 0],
              [0, 0, 0],
            ],
          }
        : layer,
    );
    const next = applyMapDataSection(record, { ...toSection(document), layers });

    expect(next).not.toBe(record);
    expect(next.title).toBe(record.title);
    expect(next.properties).toEqual(record.properties);
    expect(next.events).toEqual(record.events);
    expect(next.extra).toEqual(record.extra);
    expect(next.layers[0]).toEqual([0, 0, 0, 0, 0, 0]);
  });

  // 保存后文件里的图层仍是扁平行主序数组，不是中立文档的 [y][x]
  it('保存后文件里的图层仍是扁平数组', async () => {
    const backend = new MemoryBackend();
    const record = createRecord();

    await seedProject(backend, [record]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const document = await capabilities.openMap('m1');
    const layers = document.layers.map((layer, index) =>
      index === 0 ? { ...layer, cells: layer.cells.map((row) => row.map(() => 1)) } : layer,
    );

    await capabilities.saveMapData({ ...toSection(document), layers });

    const saved = await readRecord(backend, 'm1');

    expect(Array.isArray(saved.layers[0])).toBe(true);
    expect(saved.layers[0]).toEqual([1, 1, 1, 1, 1, 1]);
    expect(typeof saved.layers[0][0]).toBe('number');
  });

  // 新建地图后清单多一条、文件存在，落盘即五层且别名与事件层正确
  it('新建地图后清单多一条且文件存在', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord()]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const created = await capabilities.createMap!({ id: 'n1', title: '新地图', width: 4, height: 2 });
    const summaries = (await capabilities.listMaps()).summaries;

    expect(summaries).toHaveLength(2);
    expect(summaries.some((summary) => summary.id === created.id)).toBe(true);
    expect(created.layers.map((layer) => layer.name)).toEqual(['bg', 'bg2', 'event', 'fg', 'fg2']);
    expect(created.layers.map((layer) => layer.zIndex)).toEqual([0, 10, 20, 30, 40]);

    const saved = await readRecord(backend, created.id);

    expect(saved.title).toBe('新地图');
    expect(saved.width).toBe(4);
    expect(Object.keys(saved.layers)).toEqual(['0', '1', '2', '3', '4']);
    for (const index of [0, 1, 2, 3, 4]) {
      expect(saved.layers[index]).toHaveLength(8);
      expect(saved.layers[index].every((cell) => cell === 0)).toBe(true);
    }
    expect(saved.layerNames).toEqual({ 0: 'bg', 1: 'bg2', 2: 'event', 3: 'fg', 4: 'fg2' });
    expect(saved.extra.eventLayerAlias).toBe('event');
  });

  // 单张新建按宿主默认格尺寸写盘；未配置时退回 32 / 32
  it('createMap 按宿主默认尺寸写格宽高且未配置时保持 32', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, []);

    const configured = createMapCapabilities(backend, {
      tileGroups: TEST_TILE_GROUPS,
      defaultMapSize: { width: 20, height: 15, cellWidth: 24, cellHeight: 18 },
    });
    const created = await configured.createMap!({ id: 'sized', title: '尺寸图', width: 20, height: 15 });
    const saved = await readRecord(backend, 'sized');

    expect(created.cellWidth).toBe(24);
    expect(created.cellHeight).toBe(18);
    expect(saved.cellWidth).toBe(24);
    expect(saved.cellHeight).toBe(18);
    expect(saved.width).toBe(20);

    const plain = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });

    await plain.createMap!({ id: 'plain', title: '默认图', width: 4, height: 4 });

    const plainSaved = await readRecord(backend, 'plain');

    expect(plainSaved.cellWidth).toBe(32);
    expect(plainSaved.cellHeight).toBe(32);
  });

  // 批量路径按请求里的尺寸写盘，不受宿主默认值影响
  it('createMaps 写盘尺寸不受宿主默认值影响', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, []);

    const capabilities = createMapCapabilities(backend, {
      tileGroups: TEST_TILE_GROUPS,
      defaultMapSize: { width: 20, height: 15, cellWidth: 24, cellHeight: 18 },
    });
    const outcome = await capabilities.createMaps!({
      min: 1,
      max: 2,
      idTemplate: 'MT${i}',
      titleTemplate: '第 ${i} 层',
      width: 3,
      height: 2,
      cellWidth: 48,
      cellHeight: 24,
    });
    const saved = await readRecord(backend, 'MT1');

    expect(outcome).toEqual({ createdIds: ['MT1'] });
    expect(saved.width).toBe(3);
    expect(saved.cellWidth).toBe(48);
    expect(saved.cellHeight).toBe(24);
  });

  // 批量默认模板建一张：区间 1..2 按 MT${i} 展开成 MT1，文件与清单同时落地
  it('createMaps 按默认模板建出 MT1 并追加清单', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, []);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const outcome = await capabilities.createMaps!({
      min: 1,
      max: 2,
      idTemplate: 'MT${i}',
      titleTemplate: '第 ${i} 层',
      width: 3,
      height: 2,
      cellWidth: 48,
      cellHeight: 24,
    });
    const summaries = (await capabilities.listMaps()).summaries;
    const saved = await readRecord(backend, 'MT1');

    expect(outcome).toEqual({ createdIds: ['MT1'] });
    expect(summaries.map((summary) => summary.id)).toEqual(['MT1']);
    expect(summaries[0].title).toBe('第 1 层');
    expect(saved.title).toBe('第 1 层');
    expect(saved.width).toBe(3);
    expect(Object.keys(saved.layers)).toEqual(['0', '1', '2', '3', '4']);
    expect(saved.cellWidth).toBe(48);
    expect(saved.cellHeight).toBe(24);
  });

  // 与现有 id 忽略大小写冲突：整批拒绝，不写任何文件、清单不变
  it('createMaps 与现有 id 忽略大小写冲突时零写盘', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord()]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });

    await expect(
      capabilities.createMaps!({
        min: 1,
        max: 2,
        idTemplate: 'M${i}',
        titleTemplate: '第 ${i} 层',
        width: 3,
        height: 2,
        cellWidth: 32,
        cellHeight: 32,
      }),
    ).rejects.toThrow(/已存在/);

    const parsed = parseTableText(await backend.readFile(MAP_LIST_PATH));

    expect((parsed.value as { maps: readonly string[] }).maps).toEqual(['m1']);
    await expect(backend.readFile('content/map/M1.json')).rejects.toThrow();
  });

  // 批内重复同样整体拒绝：模板不展开时两张都叫 MT1，零写盘
  it('createMaps 批内重复时零写盘', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, []);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });

    await expect(
      capabilities.createMaps!({
        min: 1,
        max: 3,
        idTemplate: 'MT1',
        titleTemplate: '第 ${i} 层',
        width: 3,
        height: 2,
        cellWidth: 32,
        cellHeight: 32,
      }),
    ).rejects.toThrow(/已存在/);

    const parsed = parseTableText(await backend.readFile(MAP_LIST_PATH));

    expect((parsed.value as { maps: readonly string[] }).maps).toEqual([]);
    await expect(backend.readFile('content/map/MT1.json')).rejects.toThrow();
  });

  // 区间与尺寸非法时在写盘前拒绝
  it('createMaps 拒绝非法区间与尺寸', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, []);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const base = {
      min: 1,
      max: 2,
      idTemplate: 'MT${i}',
      titleTemplate: '第 ${i} 层',
      width: 3,
      height: 2,
      cellWidth: 32,
      cellHeight: 32,
    };

    await expect(capabilities.createMaps!({ ...base, min: 2, max: 2 })).rejects.toThrow(/区间/);
    await expect(capabilities.createMaps!({ ...base, width: 0 })).rejects.toThrow(/宽度/);
    await expect(capabilities.createMaps!({ ...base, cellWidth: 0 })).rejects.toThrow(/格子宽/);

    const parsed = parseTableText(await backend.readFile(MAP_LIST_PATH));

    expect((parsed.value as { maps: readonly string[] }).maps).toEqual([]);
  });

  // 模板展开后的 id 仍要过字符集校验；不合格整批拒绝
  it('createMaps 拒绝展开后不合法的 id', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, []);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });

    await expect(
      capabilities.createMaps!({
        min: 1,
        max: 2,
        idTemplate: 'bad id${i}',
        titleTemplate: '第 ${i} 层',
        width: 3,
        height: 2,
        cellWidth: 32,
        cellHeight: 32,
      }),
    ).rejects.toThrow(/只能包含字母/);

    const parsed = parseTableText(await backend.readFile(MAP_LIST_PATH));

    expect((parsed.value as { maps: readonly string[] }).maps).toEqual([]);
  });

  // 中途失败：立刻停下、不写后续地图，已写成的 id 进清单并随结果返回
  it('createMaps 中途失败时停下并报告已创建 id', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, []);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const originalWrite = backend.writeFile.bind(backend);

    vi.spyOn(backend, 'writeFile').mockImplementation(async (path: string, data: string): Promise<void> => {
      if (path === 'content/map/MT2.json') throw new Error('磁盘已满');

      return originalWrite(path, data);
    });

    const outcome = await capabilities.createMaps!({
      min: 1,
      max: 4,
      idTemplate: 'MT${i}',
      titleTemplate: '第 ${i} 层',
      width: 3,
      height: 2,
      cellWidth: 32,
      cellHeight: 32,
    });

    expect(outcome.createdIds).toEqual(['MT1']);
    expect(outcome.failedId).toBe('MT2');
    expect(outcome.error).toContain('磁盘已满');
    expect(await backend.readFile('content/map/MT1.json')).toBeDefined();
    await expect(backend.readFile('content/map/MT2.json')).rejects.toThrow();
    await expect(backend.readFile('content/map/MT3.json')).rejects.toThrow();

    const parsed = parseTableText(await backend.readFile(MAP_LIST_PATH));

    expect((parsed.value as { maps: readonly string[] }).maps).toEqual(['MT1']);
  });

  // 连建两张地图：五层数组互不共享引用，改第一张的格子不会影响第二张
  it('连建两张地图的五层数组互不共享引用', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, []);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const first = await capabilities.createMap!({ id: 'first', title: '第一张', width: 3, height: 2 });
    const second = await capabilities.createMap!({ id: 'second', title: '第二张', width: 3, height: 2 });
    const firstSaved = await readRecord(backend, first.id);
    const secondSaved = await readRecord(backend, second.id);

    expect(firstSaved.layers[0]).not.toBe(firstSaved.layers[1]);
    expect(firstSaved.layers[0]).not.toBe(secondSaved.layers[0]);

    firstSaved.layers[0][0] = 7;

    expect(firstSaved.layers[1][0]).toBe(0);
    expect(secondSaved.layers[0][0]).toBe(0);
  });

  // 字符集外的标识被宿主拒绝：不写文件、清单不变
  it('createMap 拒绝字符集外的标识', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord()]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });

    await expect(capabilities.createMap!({ id: 'bad id', title: '非法', width: 3, height: 2 })).rejects.toThrow(
      /只能包含字母/,
    );

    const parsed = parseTableText(await backend.readFile(MAP_LIST_PATH));

    expect((parsed.value as { maps: readonly string[] }).maps).toEqual(['m1']);
    await expect(backend.readFile('content/map/bad id.json')).rejects.toThrow();
  });

  // 点开头与超过长度上限的标识同样被宿主拒绝，清单不变
  it('createMap 拒绝点开头与超长标识', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord()]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });

    await expect(capabilities.createMap!({ id: '.hidden', title: '非法', width: 3, height: 2 })).rejects.toThrow(
      /不能以 \. 开头/,
    );
    await expect(capabilities.createMap!({ id: 'a'.repeat(65), title: '非法', width: 3, height: 2 })).rejects.toThrow(
      /64/,
    );

    const parsed = parseTableText(await backend.readFile(MAP_LIST_PATH));

    expect((parsed.value as { maps: readonly string[] }).maps).toEqual(['m1']);
  });

  // 冲突：与现有 id 忽略大小写相同即拒绝，不写第二个文件、清单不变、不自动改号
  it('createMap 拒绝忽略大小写冲突的标识且不写第二个文件', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord()]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });

    await expect(capabilities.createMap!({ id: 'M1', title: '冲突', width: 3, height: 2 })).rejects.toThrow(/已存在/);

    const parsed = parseTableText(await backend.readFile(MAP_LIST_PATH));

    expect((parsed.value as { maps: readonly string[] }).maps).toEqual(['m1']);
    await expect(backend.readFile('content/map/M1.json')).rejects.toThrow();
  });

  // 成功后存储保留作者输入的大小写：文件内 id 与清单 id 都与输入逐字一致
  it('createMap 保留作者输入的大小写', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, []);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const created = await capabilities.createMap!({ id: 'MyMap', title: '混合大小写', width: 3, height: 2 });
    const saved = await readRecord(backend, 'MyMap');
    const parsed = parseTableText(await backend.readFile(MAP_LIST_PATH));

    expect(created.id).toBe('MyMap');
    expect(saved.id).toBe('MyMap');
    expect((parsed.value as { maps: readonly string[] }).maps).toEqual(['MyMap']);
  });

  // 含 .. 或目录分隔符的地图标识被拒绝
  it('含 .. 的地图标识被拒绝', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord()]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });

    await expect(capabilities.openMap('../escape')).rejects.toThrow();
    await expect(
      capabilities.saveMapData({ id: '../../escape', title: '越界', width: 1, height: 1, layers: [] }),
    ).rejects.toThrow();
  });

  // 保存属性域后几何、events、extra 逐字不变（两个保存域互不覆盖）
  it('保存属性域后几何、event、extra 逐字不变', async () => {
    const backend = new MemoryBackend();
    const record = createRecord();

    await seedProject(backend, [record]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS, propertiesSchema: undefined });

    await capabilities.saveMapProperties!('m1', { initialGold: 99 });

    const saved = await readRecord(backend, 'm1');

    expect(saved.properties).toEqual({ initialGold: 99 });
    expect(saved.width).toBe(record.width);
    expect(saved.layers).toEqual(record.layers);
    expect(saved.layerNames).toEqual(record.layerNames);
    expect(saved.events).toEqual(record.events);
    expect(saved.extra).toEqual(record.extra);
  });

  // 改名后的图层名能重开读回：保存时按当前数组位置重写 layerNames
  it('改名后的图层名能重开读回', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord()]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const opened = await capabilities.openMap('m1');
    const renamed = opened.layers.map((layer, index) =>
      index === opened.layers.length - 1 ? { ...layer, name: '测试层' } : layer,
    );

    await capabilities.saveMapData({ ...toSection(opened), layers: renamed });

    const again = await capabilities.openMap('m1');
    const last = again.layers[again.layers.length - 1];
    const saved = await readRecord(backend, 'm1');

    expect(last.name).toBe('测试层');
    expect(saved.layerNames[again.layers.length - 1]).toBe('测试层');
  });

  // 加层改为文档内编辑后，适配器不再暴露 addLayer 能力
  it('能力对象没有 addLayer', () => {
    const backend = new MemoryBackend();
    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });

    expect('addLayer' in capabilities).toBe(false);
  });

  // openMap / createMap 返回的文档都带着经选项注入的图块目录
  it('两个入口的文档都带着注入的图块目录', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord()]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const opened = await capabilities.openMap('m1');
    const created = await capabilities.createMap!({ id: 'n2', title: '新地图', width: 2, height: 2 });

    for (const document of [opened, created]) {
      expect(document.tileGroups).toBe(TEST_TILE_GROUPS);
      expect(document.tileGroups.length).toBe(2);
      expect(document.tileGroups.map((group) => group.id)).toEqual(['terrain', 'missing']);
    }

    expect(opened.tileGroups[1].imagePath).toBe('content/map/does-not-exist.png');
  });

  // 选项里的图块目录为空时 openMap 报错，而不是返回一份空目录的文档
  it('图块目录为空时 openMap 报错', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord()]);

    const capabilities = createMapCapabilities(backend, { tileGroups: [] });

    await expect(capabilities.openMap('m1')).rejects.toThrow(/图块目录/);
  });

  // 属性域的返回值是独立副本：改返回值不会反过来改到文件内容里的对象
  it('读取属性与写回属性都不共享引用', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord()]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const properties = await capabilities.readProperties!('m1');

    properties.initialGold = 0;

    const saved = await readRecord(backend, 'm1');
    const next = applyMapPropertiesSection(saved, properties);

    expect(saved.properties.initialGold).toBe(10);
    expect(next.properties.initialGold).toBe(0);
  });

  // 记录上的格子尺寸会带进中立文档，保存几何域时不会丢
  it('格子尺寸带进文档且保存几何域后仍在', async () => {
    const backend = new MemoryBackend();
    const record = createRecord({ cellWidth: 48, cellHeight: 24 });

    await seedProject(backend, [record]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const opened = await capabilities.openMap('m1');

    expect(opened.cellWidth).toBe(48);
    expect(opened.cellHeight).toBe(24);

    await capabilities.saveMapData({ ...toSection(opened), width: 3 });

    const saved = await readRecord(backend, 'm1');

    expect(saved.cellWidth).toBe(48);
    expect(saved.cellHeight).toBe(24);

    const reopened = await capabilities.openMap('m1');

    expect(reopened.cellWidth).toBe(48);
    expect(reopened.cellHeight).toBe(24);
  });

  // 非法格子尺寸回退到缺省 32
  it('非法格子尺寸回退到 32', () => {
    const record = createRecord({ cellWidth: 0, cellHeight: Number.NaN });
    const document = toMapDocument(record, TEST_TILE_GROUPS);

    expect(document.cellWidth).toBe(32);
    expect(document.cellHeight).toBe(32);
  });

  // 删除地图：删掉地图文件并从清单移除该条，其它地图不受影响
  it('deleteMap 删除文件并从清单移除该条', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord(), createRecord({ id: 'm2', title: '第二张' })]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });

    await capabilities.deleteMap!('m1');

    expect((await capabilities.listMaps()).summaries.map((summary) => summary.id)).toEqual(['m2']);
    await expect(backend.readFile(mapFilePath('m1'))).rejects.toThrow();
    await expect(backend.readFile(mapFilePath('m2'))).resolves.toBeDefined();
  });

  // 越界标识被路径闸门拒绝：任何文件都不删、清单不变
  it('deleteMap 拒绝越界标识且不删除任何文件', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord()]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });

    await expect(capabilities.deleteMap!('../evil')).rejects.toThrow();
    expect(await backend.readFile(mapFilePath('m1'))).toBeDefined();
    expect((await capabilities.listMaps()).summaries.map((summary) => summary.id)).toEqual(['m1']);
  });

  // 先写清单再删文件：清单写回失败时地图文件必须还在
  it('deleteMap 清单写回失败时文件仍在', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord()]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const originalWrite = backend.writeFile.bind(backend);

    vi.spyOn(backend, 'writeFile').mockImplementation(async (path: string, data: string): Promise<void> => {
      if (path === MAP_LIST_PATH) throw new Error('清单写入失败');

      return originalWrite(path, data);
    });

    await expect(capabilities.deleteMap!('m1')).rejects.toThrow('清单写入失败');
    expect(await backend.readFile(mapFilePath('m1'))).toBeDefined();
    expect((await capabilities.listMaps()).summaries.map((summary) => summary.id)).toEqual(['m1']);
  });

  // 文件删除失败：把清单恢复成删除前的样子，避免「清单少一张、文件还在」
  it('deleteMap 文件删除失败时把清单恢复成删除前', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord(), createRecord({ id: 'm2', title: '第二张' })]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });

    vi.spyOn(backend, 'deleteFile').mockRejectedValueOnce(new Error('文件删除失败'));

    await expect(capabilities.deleteMap!('m1')).rejects.toThrow('文件删除失败');
    expect((await capabilities.listMaps()).summaries.map((summary) => summary.id)).toEqual(['m1', 'm2']);
    expect(await backend.readFile(mapFilePath('m1'))).toBeDefined();
  });

  // 回滚也失败：错误信息必须说明部分失败，不做静默的部分成功
  it('deleteMap 回滚也失败时错误说明部分失败', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord(), createRecord({ id: 'm2', title: '第二张' })]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const originalWrite = backend.writeFile.bind(backend);
    let listWrites = 0;

    vi.spyOn(backend, 'writeFile').mockImplementation(async (path: string, data: string): Promise<void> => {
      if (path === MAP_LIST_PATH) {
        listWrites += 1;

        if (listWrites === 2) throw new Error('回滚写入失败');
      }

      return originalWrite(path, data);
    });
    vi.spyOn(backend, 'deleteFile').mockRejectedValueOnce(new Error('文件删除失败'));

    await expect(capabilities.deleteMap!('m1')).rejects.toThrow(/部分失败/);
  });

  // 读取：extra.eventLayerAlias 指向的层是事件层，其余不是
  it('按 extra.eventLayerAlias 标记事件层', () => {
    const record = createRecord({ layerNames: { 0: '底层', 1: 'fg' }, extra: { eventLayerAlias: 'fg' } });
    const document = toMapDocument(record, TEST_TILE_GROUPS);

    expect(document.layers.map((layer) => layer.isEventLayer)).toEqual([false, true]);
  });

  // 读取：别名匹配不上任何一层时没有事件层，且不抛错
  it('别名匹配不上任何一层时没有事件层', () => {
    const record = createRecord({ extra: { eventLayerAlias: 'missing' } });
    const document = toMapDocument(record, TEST_TILE_GROUPS);

    expect(document.layers.every((layer) => !layer.isEventLayer)).toBe(true);
  });

  // 读取：重复别名视为无效数据，只标记第一层，不抛错、不告警
  it('重复别名只标记第一层', () => {
    const record = createRecord({ layerNames: { 0: 'fg', 1: 'fg' }, extra: { eventLayerAlias: 'fg' } });
    const document = toMapDocument(record, TEST_TILE_GROUPS);

    expect(document.layers.map((layer) => layer.isEventLayer)).toEqual([true, false]);
  });

  // D-05：别名恰好叫 event 但没有 extra.eventLayerAlias 时不得推断事件层
  it('别名叫 event 但没有 eventLayerAlias 时不推断事件层', () => {
    const record = createRecord({ layerNames: { 0: 'event', 1: '其它' }, extra: { note: '无关字段' } });
    const document = toMapDocument(record, TEST_TILE_GROUPS);

    expect(document.layers.every((layer) => !layer.isEventLayer)).toBe(true);
  });

  // 写入：保存带标记的层时，记录里写的是该层保存后的别名
  it('保存时把带标记图层的别名写进 extra', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord()]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const opened = await capabilities.openMap('m1');
    const layers = opened.layers.map((layer, index) => (index === 1 ? { ...layer, isEventLayer: true } : layer));

    await capabilities.saveMapData({ ...toSection(opened), layers });

    const saved = await readRecord(backend, 'm1');

    expect(saved.extra.eventLayerAlias).toBe('上层');
    expect(saved.extra.eventLayerAlias).toBe(saved.layerNames[1]);
  });

  // 删除：取消唯一事件层后保存会删掉键，其它 extra 键原样保留（不是写 undefined 占位）
  it('取消唯一事件层后保存会删掉 eventLayerAlias 并保留其它 extra 键', async () => {
    const backend = new MemoryBackend();
    const record = createRecord({ extra: { custom: '保留', order: 7, eventLayerAlias: '上层' } });

    await seedProject(backend, [record]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const opened = await capabilities.openMap('m1');
    const layers = opened.layers.map((layer) => ({ ...layer, isEventLayer: false }));

    await capabilities.saveMapData({ ...toSection(opened), layers });

    const saved = await readRecord(backend, 'm1');

    expect('eventLayerAlias' in saved.extra).toBe(false);
    expect(saved.extra.custom).toBe('保留');
    expect(saved.extra.order).toBe(7);
  });

  // 往返：保存再打开标记落在同一层；改名事件层后保存再打开，标记跟着新别名走
  it('事件层保存重开落在同一层且改名后跟着新别名走', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord()]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const opened = await capabilities.openMap('m1');
    const marked = opened.layers.map((layer, index) => (index === 1 ? { ...layer, isEventLayer: true } : layer));

    await capabilities.saveMapData({ ...toSection(opened), layers: marked });

    const again = await capabilities.openMap('m1');

    expect(again.layers.map((layer) => layer.isEventLayer)).toEqual([false, true]);

    const renamed = again.layers.map((layer, index) => (index === 1 ? { ...layer, name: '改名层' } : layer));

    await capabilities.saveMapData({ ...toSection(again), layers: renamed });

    const third = await capabilities.openMap('m1');

    expect(third.layers[1].name).toBe('改名层');
    expect(third.layers.map((layer) => layer.isEventLayer)).toEqual([false, true]);
  });

  // 清单只写 id 字符串数组，顺序就是游戏内顺序
  it('清单写回的是纯 id 数组', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord(), createRecord({ id: 'm2', title: '第二张' })]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const listed = await capabilities.listMaps();

    await capabilities.saveMapList!(listed.summaries);

    const parsed = parseTableText(await backend.readFile(MAP_LIST_PATH));

    expect((parsed.value as { maps: readonly string[] }).maps).toEqual(['m1', 'm2']);
  });

  // 缺失文件的 id 只进 missingIds，其余地图照常读到标题
  it('清单里缺失文件只进 missingIds，其余地图照常返回', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord(), createRecord({ id: 'm2', title: '第二张' })]);
    await backend.writeFile(MAP_LIST_PATH, serializeTableText({ maps: ['m1', 'ghost', 'm2'] }, ''));

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const result = await capabilities.listMaps();

    expect(result.summaries.map((summary) => summary.id)).toEqual(['m1', 'm2']);
    expect(result.summaries.map((summary) => summary.title)).toEqual(['样例地图', '第二张']);
    expect(result.missingIds).toEqual(['ghost']);
  });

  // 缺 title 的地图文件读取直接报错，不拿 id 兜底
  it('缺少 title 的地图文件读取报错', async () => {
    const backend = new MemoryBackend();

    await backend.writeFile(mapFilePath('bad'), serializeTableText({ id: 'bad', width: 1, layers: { 0: [0] } }, ''));

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });

    await expect(capabilities.openMap('bad')).rejects.toThrow(/title/);
  });

  // saveMapTitle 只替换顶层 title，properties / events / extra / 图层逐字保留
  it('saveMapTitle 只改顶层 title，其余字段逐字保留', async () => {
    const backend = new MemoryBackend();
    const record = createRecord();

    await seedProject(backend, [record]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });

    await capabilities.saveMapTitle!('m1', '改名后');

    const saved = await readRecord(backend, 'm1');

    expect(saved.title).toBe('改名后');
    expect(saved.properties).toEqual(record.properties);
    expect(saved.events).toEqual(record.events);
    expect(saved.extra).toEqual(record.extra);
    expect(saved.layers).toEqual(record.layers);
    expect(saved.layerNames).toEqual(record.layerNames);
  });

  // saveMapTitle 对缺失文件拒绝，并给出可读原因
  it('saveMapTitle 对缺失文件给出可读错误', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, []);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });

    await expect(capabilities.saveMapTitle!('ghost', '新标题')).rejects.toThrow(/地图文件不存在/);
  });

  // 保存数据域时把 title 一起写回文件
  it('保存数据域时把 title 写回文件', async () => {
    const backend = new MemoryBackend();

    await seedProject(backend, [createRecord()]);

    const capabilities = createMapCapabilities(backend, { tileGroups: TEST_TILE_GROUPS });
    const opened = await capabilities.openMap('m1');

    await capabilities.saveMapData({ ...toSection(opened), title: '数据域标题' });

    const saved = await readRecord(backend, 'm1');

    expect(saved.title).toBe('数据域标题');
  });
});
