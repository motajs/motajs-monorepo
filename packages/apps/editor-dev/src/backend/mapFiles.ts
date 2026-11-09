import { IEditorFileSystem } from '@motajs/editor-core';
import {
  IMapBatchCreateOutcome,
  IMapBatchCreateRequest,
  IMapCreateRequest,
  IMapDataSection,
  IMapDefaultSize,
  IMapDocument,
  IMapEditorCapabilities,
  IMapLayer,
  IMapListResult,
  IMapSizeLimit,
  IMapSummary,
  IMapTileGroup,
  MAP_CELL_SIZE,
  MAP_DEFAULT_CELL_HEIGHT,
  MAP_DEFAULT_CELL_WIDTH,
  MAP_DEFAULT_LAYER_ALIASES,
  collectBatchConflicts,
  resolveBatchEntries,
  validateMapId,
} from '@motajs/editor-impl/map';
import { ITableSchemaNode, parseTableText, serializeTableText } from '@motajs/editor-impl/shared';

// 开发宿主的地图适配器：唯一知道「演示工程文件长什么样」的地方。
// 演示文件把图层存成扁平行主序数组（没有 height，由 `长度 / width` 推导），几何与属性、事件、额外字段同住一份文件；
// 中立文档按 `[y][x]` 组织图层，因此这里负责双向搬运，并在两个保存域里各自只替换自己那一块，其它字段逐字保留。

/** 演示工程放地图文件的目录（相对项目根） */
export const MAP_DIRECTORY_PATH = 'content/map';

/** 地图清单文件的约定路径（相对项目根） */
export const MAP_LIST_PATH = 'content/map/.list.jsonc';

/**
 * 演示工程里一张地图的原始文件形状
 *
 * `properties` 是必填字段：属性保存与几何保存共用同一份文件，读取方在字段缺省时补 `{}`。
 */
export interface IMapFileRecord {
  /** 地图标识；同时是文件名，不含目录分隔符 */
  readonly id: string;
  /** 地图标题；必填，缺失或去空白后为空时读取直接报错 */
  readonly title: string;
  /** 地图宽度（格子数） */
  readonly width: number;
  /** 扁平行主序图层：层序号 → 从左上角起逐行拼接的格子数组 */
  readonly layers: Record<number, number[]>;
  /** 层序号 → 用户看到的图层名 */
  readonly layerNames: Record<number, string>;
  /** 属性表的整份键值对，与几何存在同一份文件里 */
  readonly properties: Record<string, unknown>;
  /** 本演示不展示的事件数据；保存时必须逐字保留 */
  readonly events: Record<string, unknown>;
  /** 本演示不展示的其它字段；保存时必须逐字保留 */
  readonly extra: Record<string, unknown>;
  /** 每张地图自己的格子宽（像素，属于文件头）；缺省 32 */
  readonly cellWidth?: number;
  /** 每张地图自己的格子高（像素，属于文件头）；缺省 32 */
  readonly cellHeight?: number;
}

/** 地图能力的宿主选项：图块目录必须由宿主交进来，其余能力按需注入 */
export interface IMapCapabilityOptions {
  /** 图块目录；必填，缺了它打开后的地图没有目录、调色板一片空 */
  readonly tileGroups: readonly IMapTileGroup[];
  /** 地图属性表单的 JSON Schema；缺省时属性入口禁用 */
  readonly propertiesSchema?: ITableSchemaNode;
  /** 宿主配置的新建地图默认尺寸；缺省字段各自回落到 32，原样透传给 `IMapEditorCapabilities.defaultMapSize` */
  readonly defaultMapSize?: IMapDefaultSize;
  /** 地图尺寸上限；缺省表示不限制 */
  readonly maxMapSize?: IMapSizeLimit;
}

/**
 * 判断一个值是否为非空、非数组的普通对象
 * @param value 待判断的值
 * @returns 是普通对象时为 true
 */
function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 递归复制任意属性值，避免写回后继续编辑改到调用方持有的对象
 * @param value 待复制的值
 * @returns 与入参结构相同、不共享引用对象的新值
 */
function cloneUnknown(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item: unknown) => cloneUnknown(item));
  if (!isPlainRecord(value)) return value;

  const result: Record<string, unknown> = {};

  for (const key of Object.keys(value)) result[key] = cloneUnknown(value[key]);

  return result;
}

/**
 * 深拷贝一份属性表
 * @param value 待复制的属性表
 * @returns 不共享引用对象的新属性表
 */
function cloneRecord(value: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const key of Object.keys(value)) result[key] = cloneUnknown(value[key]);

  return result;
}

/**
 * 读一个可选的字符串字段
 * @param value 待读取的值
 * @returns 非空字符串原样返回，否则为 undefined
 */
function readText(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/**
 * 把未知错误折叠成可显示的纯文本
 * @param error 捕获到的错误
 * @returns 错误文案
 */
function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * 读一个必须为正整数的字段
 * @param value 待读取的值
 * @param field 字段名，仅用于错误文案
 * @returns 正整数值
 */
function readCount(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error(`地图文件字段 ${field} 必须是正整数`);
  }

  return value;
}

/**
 * 把任意格子值折成可写进地图的整数；非数字与非法数值按 0 处理
 * @param value 待折的格子值
 * @returns 非负整数以外的内容一律为 0
 */
function normalizeCell(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;

  return Math.trunc(value);
}

/**
 * 读一份扁平行主序图层
 * @param value 待读取的值
 * @returns 折好的扁平数组；不是数组时为 undefined
 */
function readFlatLayer(value: unknown): number[] | undefined {
  if (!Array.isArray(value)) return undefined;

  return value.map((cell: unknown) => normalizeCell(cell));
}

/**
 * 读图层表：键必须是整数层序号，值必须是扁平数组
 * @param value 待读取的值
 * @param path 文件路径，仅用于错误文案
 * @returns 层序号 → 扁平数组；一层都没有时抛错
 */
function readLayers(value: unknown, path: string): Record<number, number[]> {
  if (!isPlainRecord(value)) throw new Error(`地图文件缺少图层：${path}`);

  const layers: Record<number, number[]> = {};
  let count = 0;

  for (const key of Object.keys(value)) {
    const index = Number(key);
    const flat = readFlatLayer(value[key]);

    if (!Number.isInteger(index) || index < 0 || flat === undefined) continue;

    layers[index] = flat;
    count += 1;
  }

  if (count === 0) throw new Error(`地图文件没有任何图层：${path}`);

  return layers;
}

/**
 * 读图层别名表：只保留字符串值，键统一成数字层序号
 * @param value 待读取的值
 * @returns 层序号 → 图层名；不是对象时为空表
 */
function readLayerNames(value: unknown): Record<number, string> {
  if (!isPlainRecord(value)) return {};

  const names: Record<number, string> = {};

  for (const key of Object.keys(value)) {
    const index = Number(key);
    const name = value[key];

    if (!Number.isInteger(index) || index < 0 || typeof name !== 'string') continue;

    names[index] = name;
  }

  return names;
}

/**
 * 读一个不展示的普通对象字段；缺省或形状不对时按空表处理
 * @param value 待读取的值
 * @returns 深拷贝后的普通对象
 */
function readObjectField(value: unknown): Record<string, unknown> {
  return isPlainRecord(value) ? cloneRecord(value) : {};
}

/**
 * 读一个格子尺寸字段：只接受正整数，其余回退默认边长
 * @param value 待读取的值
 * @returns 可用的格子尺寸（像素）
 */
function readCellSize(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return MAP_CELL_SIZE;

  const size = Math.trunc(value);

  return size > 0 ? size : MAP_CELL_SIZE;
}

/**
 * 把一份解析出来的文件内容收成合法记录，字段缺失时给出可用缺省
 * @param value 解析出的值
 * @param path 文件路径，仅用于错误文案
 * @returns 规范化后的地图记录
 */
function normalizeRecord(value: unknown, path: string): IMapFileRecord {
  if (!isPlainRecord(value)) throw new Error(`地图文件不是对象：${path}`);

  const id = readText(value.id);

  if (id === undefined) throw new Error(`地图文件缺少 id：${path}`);

  const title = readText(value.title);

  if (title === undefined || title.trim().length === 0) throw new Error(`地图文件缺少 title：${path}`);

  return {
    id,
    title,
    width: readCount(value.width, 'width'),
    layers: readLayers(value.layers, path),
    layerNames: readLayerNames(value.layerNames),
    properties: readObjectField(value.properties),
    events: readObjectField(value.events),
    extra: readObjectField(value.extra),
    cellWidth: readCellSize(value.cellWidth),
    cellHeight: readCellSize(value.cellHeight),
  };
}

/**
 * 取图层号并升序排列
 * @param layers 图层表
 * @returns 升序的层序号
 */
function layerIndices(layers: Record<number, number[]>): readonly number[] {
  return Object.keys(layers)
    .map((key: string) => Number(key))
    .filter((index: number) => Number.isInteger(index) && index >= 0)
    .sort((left: number, right: number) => left - right);
}

/**
 * 由扁平数组推导地图高度：取各层「完整行数」的最小值，避免参差层把行数撑大
 * @param layers 图层表
 * @param indices 升序的层序号
 * @param width 地图宽度
 * @returns 地图高度；没有一层能凑出完整行时为 0
 */
function deriveMapHeight(layers: Record<number, number[]>, indices: readonly number[], width: number): number {
  if (width <= 0) return 0;

  const heights: number[] = [];

  for (const index of indices) {
    const flat = layers[index];
    const rows = flat === undefined ? 0 : Math.floor(flat.length / width);

    if (rows > 0) heights.push(rows);
  }

  if (heights.length === 0) return 0;

  return Math.min(...heights);
}

/**
 * 把扁平数组切成 `[y][x]`；短于宽 × 高的部分补 0，长出的部分截断
 * @param flat 扁平行主序数组
 * @param width 地图宽度
 * @param height 地图高度
 * @returns 二维格子
 */
function toCellRows(flat: readonly number[], width: number, height: number): number[][] {
  const rows: number[][] = [];

  for (let y = 0; y < height; y += 1) {
    const row: number[] = [];

    for (let x = 0; x < width; x += 1) row.push(normalizeCell(flat[y * width + x]));

    rows.push(row);
  }

  return rows;
}

/**
 * 把 `[y][x]` 拼回扁平行主序数组；缺行或缺格按 0 处理
 * @param cells 二维格子
 * @param width 地图宽度
 * @param height 地图高度
 * @returns 长度为宽 × 高的扁平数组
 */
function toFlatLayer(cells: readonly (readonly number[])[], width: number, height: number): number[] {
  const flat: number[] = [];

  for (let y = 0; y < height; y += 1) {
    const row = cells[y];

    for (let x = 0; x < width; x += 1) flat.push(row === undefined ? 0 : normalizeCell(row[x]));
  }

  return flat;
}

/**
 * 取图层显示名：没有名字时回退为「图层 {N}」
 * @param name 宿主给的图层名
 * @param index 图层在文档里的位置
 * @returns 可显示的图层名
 */
function resolveLayerName(name: string | undefined, index: number): string {
  if (name !== undefined && name.trim().length > 0) return name;

  return `图层 ${index + 1}`;
}

/**
 * 求一层写回文件时应使用的名字：优先用户当前给的名字，其次旧别名，最后回退「图层 {N}」
 * @param next 本次保存里该层的名字
 * @param previous 文件里原有的别名
 * @param index 图层在文档里的位置
 * @returns 写回文件的图层名
 */
function resolveNextLayerName(next: string, previous: string | undefined, index: number): string {
  if (next.trim().length > 0) return next.trim();

  return resolveLayerName(previous, index);
}

/**
 * 校验路径没有越出项目根（拒绝 `..` 段、前导斜线）
 * @param path 待校验路径
 */
function assertInBounds(path: string): void {
  if (path.length === 0) throw new Error('地图文件路径不能为空');
  if (path.startsWith('/') || path.startsWith('\\')) throw new Error(`地图文件路径必须相对项目根：${path}`);
  if (path.split(/[\\/]/).includes('..')) throw new Error(`地图文件路径越出项目根：${path}`);
}

/**
 * 校验地图标识能安全拼进文件名：与弹窗共用同一套非空 / 点开头 / 字符集 / 长度规则
 * @param mapId 地图标识
 */
function assertMapId(mapId: string): void {
  assertInBounds(mapId);

  const message = validateMapId(mapId, []);

  if (message !== null) throw new Error(message);
}

/**
 * 求一张地图的文件路径
 * @param mapId 地图标识
 * @returns 相对项目根的地图文件路径
 */
export function mapFilePath(mapId: string): string {
  assertMapId(mapId);

  return `${MAP_DIRECTORY_PATH}/${mapId}.json`;
}

/**
 * 判断一个错误是否是「文件不存在」；内存后端用它表示缺文件
 * @param error 捕获到的错误
 * @returns 缺文件时为 true
 */
function isMissingFileError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;

  return /not found|no such file|不存在/i.test(error.message);
}

/**
 * 把文件内容读成合法记录
 * @param backend 宿主注入的文件系统
 * @param mapId 地图标识
 * @returns 规范化后的地图记录
 */
async function readMapRecord(backend: IEditorFileSystem, mapId: string): Promise<IMapFileRecord> {
  const path = mapFilePath(mapId);
  const text = await backend.readFile(path);
  const parsed = parseTableText(text);

  if (parsed.value === undefined) throw new Error(`地图文件无法解析：${path}`);

  return normalizeRecord(parsed.value, path);
}

/**
 * 把记录以「无系统前缀」的 JSON 写回地图文件
 * @param backend 宿主注入的文件系统
 * @param mapId 地图标识
 * @param record 要写入的记录
 */
async function writeMapRecord(backend: IEditorFileSystem, mapId: string, record: IMapFileRecord): Promise<void> {
  const path = mapFilePath(mapId);

  await backend.makeDirectory(MAP_DIRECTORY_PATH);
  await backend.writeFile(path, serializeTableText(record, ''));
}

/**
 * 读地图清单：文件不存在按空清单处理，损坏则把错误交给调用方
 *
 * `maps` 是纯 id 数组；每读到一张就打开对应地图文件取顶层 `title`，成功进 `summaries`，
 * 文件缺失或读取失败只进 `missingIds` 并继续读下一张——既不丢弃，也不拿 id 冒充标题。
 * @param backend 宿主注入的文件系统
 * @returns 成功读到标题的清单与缺失文件的标识集合
 */
async function readSummaries(backend: IEditorFileSystem): Promise<IMapListResult> {
  let text: string;

  try {
    text = await backend.readFile(MAP_LIST_PATH);
  } catch (error) {
    if (isMissingFileError(error)) return { summaries: [], missingIds: [] };
    throw error;
  }

  const parsed = parseTableText(text);
  const value = parsed.value;

  if (!isPlainRecord(value) || !Array.isArray(value.maps)) return { summaries: [], missingIds: [] };

  const summaries: IMapSummary[] = [];
  const missingIds: string[] = [];

  for (const entry of value.maps) {
    const id = readText(entry);

    if (id === undefined) continue;

    try {
      const record = await readMapRecord(backend, id);

      summaries.push({ id, title: record.title });
    } catch {
      missingIds.push(id);
    }
  }

  return { summaries, missingIds };
}

/**
 * 写回地图清单：`maps` 只写 id 字符串数组，数组顺序就是游戏内顺序
 * @param backend 宿主注入的文件系统
 * @param summaries 要写入的清单
 */
async function writeSummaries(backend: IEditorFileSystem, summaries: readonly IMapSummary[]): Promise<void> {
  const maps = summaries.map((summary) => summary.id);

  await backend.makeDirectory(MAP_DIRECTORY_PATH);
  await backend.writeFile(MAP_LIST_PATH, serializeTableText({ maps }, ''));
}

/**
 * 造一个新地图记录：按默认别名造五层全 0、别名逐个写进别名表、事件层默认落在 `event` 层、两个不展示域为空
 * @param id 新地图标识
 * @param request 标题与尺寸
 * @param cellWidth 格子宽（像素）；缺省 32
 * @param cellHeight 格子高（像素）；缺省 32
 * @returns 新地图记录
 */
function createNewRecord(
  id: string,
  request: IMapCreateRequest,
  cellWidth: number = MAP_DEFAULT_CELL_WIDTH,
  cellHeight: number = MAP_DEFAULT_CELL_HEIGHT,
): IMapFileRecord {
  if (request.width <= 0 || request.height <= 0) throw new Error('新地图的宽高必须是正整数');

  const count = request.width * request.height;
  const layers: Record<number, number[]> = {};
  const layerNames: Record<number, string> = {};

  MAP_DEFAULT_LAYER_ALIASES.forEach((alias: string, index: number) => {
    const cells: number[] = [];

    for (let cell = 0; cell < count; cell += 1) cells.push(0);

    layers[index] = cells;
    layerNames[index] = alias;
  });

  return {
    id,
    title: request.title,
    width: request.width,
    layers,
    layerNames,
    properties: {},
    events: {},
    extra: { eventLayerAlias: 'event' },
    cellWidth,
    cellHeight,
  };
}

/**
 * 检查宿主是否真的把图块目录交进来了
 * @param options 地图能力选项
 * @returns 注入的图块目录
 */
function requireTileGroups(options: IMapCapabilityOptions): readonly IMapTileGroup[] {
  if (options.tileGroups.length === 0) {
    throw new Error('地图能力缺少图块目录：请在 IMapCapabilityOptions.tileGroups 注入。');
  }

  return options.tileGroups;
}

/**
 * 把演示工程记录转成中立文档
 *
 * 高度取各层完整行数的最小值；参差的层在结果里统一补 0 或截断，保证每层行数一致。
 * 事件层只认 `extra.eventLayerAlias`：按别名匹配第一个同名层，重复别名视为无效数据只保留第一个；
 * 别名缺失或匹配不上时没有事件层，绝不从别名（包括 `event`）或层位置推断。
 * @param record 演示工程记录
 * @param tileGroups 宿主注入的图块目录，原样带给文档
 * @returns 中立地图文档
 */
export function toMapDocument(record: IMapFileRecord, tileGroups: readonly IMapTileGroup[]): IMapDocument {
  if (record.width <= 0) throw new Error(`地图宽度必须为正：${record.id}`);

  const indices = layerIndices(record.layers);
  const height = deriveMapHeight(record.layers, indices, record.width);
  const eventLayerAlias = readText(record.extra.eventLayerAlias);
  let eventLayerMatched = false;
  const layers: IMapLayer[] = indices.map((index: number, position: number) => {
    const flat = record.layers[index] ?? [];
    const name = resolveLayerName(record.layerNames[index], position);
    const isEventLayer = eventLayerAlias !== undefined && !eventLayerMatched && name === eventLayerAlias;

    if (isEventLayer) eventLayerMatched = true;

    return {
      id: `layer-${index}`,
      name,
      zIndex: position * 10,
      isEventLayer,
      cells: toCellRows(flat, record.width, height),
    };
  });

  return {
    id: record.id,
    title: record.title,
    width: record.width,
    height,
    layers,
    tileGroups,
    cellWidth: readCellSize(record.cellWidth),
    cellHeight: readCellSize(record.cellHeight),
  };
}

/**
 * 把中立文档的数据域写回演示工程记录
 *
 * 只替换顶层 `title`、`width` / `layers` / `layerNames` 与 `extra.eventLayerAlias`；`properties`、`events`
 * 与其它 extra 键原样保留，图层名取本次保存里各层的名字（用户新起的名字因此能落进文件）。
 * 有事件层时写入该层保存后的别名；没有事件层时删掉这个键，不留空值占位。返回新记录，不修改入参。
 * @param record 原记录
 * @param section 面板交回的数据域
 * @returns 写回后的新记录
 */
export function applyMapDataSection(record: IMapFileRecord, section: IMapDataSection): IMapFileRecord {
  if (section.width <= 0) throw new Error(`地图宽度必须为正：${section.id}`);

  const title = section.title.trim();

  if (title.length === 0) throw new Error(`地图标题不能为空：${section.id}`);

  const layers: Record<number, number[]> = {};
  const layerNames: Record<number, string> = {};
  const eventIndex = section.layers.findIndex((layer: IMapLayer) => layer.isEventLayer);

  section.layers.forEach((layer: IMapLayer, index: number) => {
    layers[index] = toFlatLayer(layer.cells, section.width, section.height);
    layerNames[index] = resolveNextLayerName(layer.name, record.layerNames[index], index);
  });

  const extra: Record<string, unknown> = { ...record.extra };

  if (eventIndex === -1) {
    delete extra.eventLayerAlias;
  } else {
    extra.eventLayerAlias = layerNames[eventIndex];
  }

  return { ...record, title, width: section.width, layers, layerNames, extra };
}

/**
 * 把中立文档的属性域写回演示工程记录
 *
 * 只替换 `properties`；几何、事件、额外字段与图层别名原样保留。返回新记录，不修改入参。
 * @param record 原记录
 * @param properties 面板交回的整份属性表
 * @returns 写回后的新记录
 */
export function applyMapPropertiesSection(record: IMapFileRecord, properties: Record<string, unknown>): IMapFileRecord {
  return { ...record, properties: cloneRecord(properties) };
}

/**
 * 造一份开发宿主用的地图能力：全部读写都经注入的内存后端，图块目录只从选项进来
 * @param backend 宿主注入的文件系统
 * @param options 图块目录与可选的属性 schema / 尺寸上限
 * @returns 地图能力注入面
 */
export function createMapCapabilities(
  backend: IEditorFileSystem,
  options: IMapCapabilityOptions,
): IMapEditorCapabilities {
  const listMaps = async (): Promise<IMapListResult> => readSummaries(backend);

  const resolveMapPath = (path: string): string | null => {
    const prefix = `${MAP_DIRECTORY_PATH}/`;

    if (!path.startsWith(prefix)) return null;
    if (!path.endsWith('.json')) return null;

    const mapId = path.slice(prefix.length, path.length - '.json'.length);

    if (mapId.length === 0) return null;
    if (mapId.includes('/') || mapId.includes('\\')) return null;

    return mapId;
  };

  const openMap = async (mapId: string): Promise<IMapDocument> => {
    const tileGroups = requireTileGroups(options);
    const record = await readMapRecord(backend, mapId);

    return toMapDocument(record, tileGroups);
  };

  const saveMapData = async (data: IMapDataSection): Promise<void> => {
    const record = await readMapRecord(backend, data.id);

    await writeMapRecord(backend, data.id, applyMapDataSection(record, data));
  };

  const saveMapList = async (summaries: readonly IMapSummary[]): Promise<void> => {
    await writeSummaries(backend, summaries);
  };

  const deleteMap = async (mapId: string): Promise<void> => {
    const path = mapFilePath(mapId);
    const before = (await readSummaries(backend)).summaries;
    const next = before.filter((summary) => summary.id !== mapId);

    await writeSummaries(backend, next);

    try {
      await backend.deleteFile(path);
    } catch (error) {
      try {
        await writeSummaries(backend, before);
      } catch {
        throw new Error(`deleteMap 部分失败：清单未能回滚（${String(error)}）`);
      }

      throw error;
    }
  };

  const createMap = async (request: IMapCreateRequest): Promise<IMapDocument> => {
    const tileGroups = requireTileGroups(options);
    const summaries = (await readSummaries(backend)).summaries;
    const idMessage = validateMapId(
      request.id,
      summaries.map((summary) => summary.id),
    );

    if (idMessage !== null) throw new Error(idMessage);

    const record = createNewRecord(
      request.id,
      request,
      options.defaultMapSize?.cellWidth ?? MAP_DEFAULT_CELL_WIDTH,
      options.defaultMapSize?.cellHeight ?? MAP_DEFAULT_CELL_HEIGHT,
    );

    await writeMapRecord(backend, request.id, record);
    await writeSummaries(backend, [...summaries, { id: request.id, title: record.title }]);

    return toMapDocument(record, tileGroups);
  };

  const createMaps = async (request: IMapBatchCreateRequest): Promise<IMapBatchCreateOutcome> => {
    if (!Number.isInteger(request.min) || !Number.isInteger(request.max) || request.min >= request.max) {
      throw new Error('批量新建的区间必须是整数，且最小值小于最大值。');
    }

    if (!Number.isInteger(request.width) || request.width <= 0) throw new Error('批量新建的宽度必须是正整数。');
    if (!Number.isInteger(request.height) || request.height <= 0) throw new Error('批量新建的高度必须是正整数。');
    if (!Number.isInteger(request.cellWidth) || request.cellWidth <= 0)
      throw new Error('批量新建的格子宽必须是正整数。');
    if (!Number.isInteger(request.cellHeight) || request.cellHeight <= 0) {
      throw new Error('批量新建的格子高必须是正整数。');
    }

    const summaries = (await readSummaries(backend)).summaries;
    const existingIds = summaries.map((summary) => summary.id);
    const entries = resolveBatchEntries(request);

    for (const entry of entries) {
      const idMessage = validateMapId(entry.id, []);

      if (idMessage !== null) throw new Error(`${entry.id}：${idMessage}`);
      if (entry.title.trim().length === 0) throw new Error(`地图标题不能为空：${entry.id}`);
    }

    const conflicts = collectBatchConflicts(entries, existingIds);

    if (conflicts.length > 0) {
      throw new Error(`地图 id 已存在（不区分大小写）：${conflicts.join('、')}。`);
    }

    const createdIds: string[] = [];
    const createdSummaries: IMapSummary[] = [];

    for (const entry of entries) {
      try {
        const record = createNewRecord(
          entry.id,
          { id: entry.id, title: entry.title, width: request.width, height: request.height },
          request.cellWidth,
          request.cellHeight,
        );

        await writeMapRecord(backend, entry.id, record);
      } catch (error) {
        const reason = toErrorMessage(error);

        try {
          if (createdSummaries.length > 0) await writeSummaries(backend, [...summaries, ...createdSummaries]);
        } catch (listError) {
          return { createdIds, failedId: entry.id, error: `${reason}；清单未能更新：${toErrorMessage(listError)}` };
        }

        return { createdIds, failedId: entry.id, error: reason };
      }

      createdIds.push(entry.id);
      createdSummaries.push({ id: entry.id, title: entry.title });
    }

    try {
      await writeSummaries(backend, [...summaries, ...createdSummaries]);
    } catch (error) {
      return { createdIds, error: `地图文件已创建，但清单更新失败：${toErrorMessage(error)}` };
    }

    return { createdIds };
  };

  const readProperties = async (mapId: string): Promise<Record<string, unknown>> => {
    const record = await readMapRecord(backend, mapId);

    return cloneRecord(record.properties);
  };

  const saveMapProperties = async (mapId: string, properties: Record<string, unknown>): Promise<void> => {
    const record = await readMapRecord(backend, mapId);

    await writeMapRecord(backend, mapId, applyMapPropertiesSection(record, properties));
  };

  const saveMapTitle = async (mapId: string, title: string): Promise<void> => {
    const nextTitle = title.trim();

    if (nextTitle.length === 0) throw new Error('地图标题不能为空。');

    const path = mapFilePath(mapId);
    let text: string;

    try {
      text = await backend.readFile(path);
    } catch (error) {
      if (isMissingFileError(error)) throw new Error(`地图文件不存在：${path}`);

      throw error;
    }

    const parsed = parseTableText(text);

    if (!isPlainRecord(parsed.value)) throw new Error(`地图文件不是对象：${path}`);

    await backend.writeFile(path, serializeTableText({ ...parsed.value, title: nextTitle }, ''));
  };

  return {
    listMaps,
    openMap,
    saveMapData,
    saveMapList,
    saveMapTitle,
    deleteMap,
    createMap,
    createMaps,
    readProperties,
    saveMapProperties,
    resolveMapPath,
    resolveMapFilePath: mapFilePath,
    propertiesSchema: options.propertiesSchema,
    defaultMapSize: options.defaultMapSize,
    maxMapSize: options.maxMapSize,
  };
}
