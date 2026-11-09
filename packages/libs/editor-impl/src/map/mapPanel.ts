import { Store } from '@tanstack/store';
import { isEqual } from 'es-toolkit';
import { createElement, FC, ReactElement } from 'react';
import {
  EditorEntryKind,
  EditorFileChangeKind,
  IEditorPanel,
  IEditorPanelContext,
  IEditorPanelFactoryParam,
  IResourceIdentifier,
  IUndoContext,
  PanelCloseChoice,
} from '@motajs/editor-core';
import {
  MAP_ABOVE_LAYER_DEFAULT_OPACITY,
  MAP_FAVORITE_SLOT_COUNT,
  MAP_FREQUENT_LIMIT,
  MAP_LAYOUT_PREFS_PATH,
  MAP_RAIL_WIDTH_DEFAULT,
  MAP_RAIL_WIDTH_MAX,
  MAP_RAIL_WIDTH_MIN,
  MAP_RECENT_TILES_LIMIT,
  MAP_RECENT_TILES_PATH,
  MAP_SAVED_MESSAGE,
  MAP_SHOW_FRAME_COUNT_DEFAULT,
  MAP_TILE_PREFS_PATH,
  MAP_VIEWPORT_DEFAULT_COLUMNS,
  MAP_VIEWPORT_DEFAULT_ROWS,
  MAP_VIEWPORT_MAX_COUNT,
  MAP_VIEWPORT_MIN_COUNT,
  MAP_ZOOM_DEFAULT,
  MAP_ZOOM_MAX,
  MAP_ZOOM_MIN,
} from './constants';
import { parseTableText, serializeTableText } from '../shared/jsonc/tableText';
import { TablePanelStatus } from '../shared/schemaForm/components/TableGrid';
import { setByFieldPath } from '../shared/schemaForm/model/fieldPath';
import { buildTableTree } from '../shared/schemaForm/model/traversal';
import { ITableRowNode, ITableSchemaNode } from '../shared/schemaForm/types';
import { MapPanelView } from './components/MapPanelView';
import { collectBatchConflicts, hasMapIndexToken, resolveBatchEntries } from './model/batchCreate';
import { buildClearWrites, buildPasteWrites, copyMapRegion } from './model/clipboard';
import { isMapDataDirty, isMapPropertiesDirty } from './model/dirty';
import { MapImageSourceStore } from './model/mapImageSources';
import {
  applyCellChanges,
  collectNetCellChanges,
  IPaintWrite,
  isMapDocumentValid,
  isTileCatalogEmpty,
} from './model/document';
import {
  addLayerToDocument,
  canRemoveLayer,
  moveLayerInDocument,
  normalizeLayerOrder,
  reindexLayers,
  removeLayerFromDocument,
  renameLayerInDocument,
} from './model/layers';
import { moveItem } from './model/list';
import { IRailPreferences, normalizeRailPreferences, serializeRailPreferences } from './model/railPreferences';
import { updateRecentTiles } from './model/recentTiles';
import { computePassabilityMarks } from './model/passability';
import { MAP_TITLE_FIELD_PATH, MAP_TITLE_SCHEMA } from './model/titleField';
import {
  migrateRecentTiles,
  normalizeTilePreferences,
  rankFrequentTiles,
  reorderFavorite,
  serializeTilePreferences,
} from './model/tilePreferences';
import { validateLayerName, validateMapId, validateMapName, validateMapSize } from './model/validation';
import {
  IMapBatchCreateRequest,
  IMapCellChange,
  IMapCellPosition,
  IMapCellsUndoData,
  IMapCreateRequest,
  IMapDocument,
  IMapEditorCapabilities,
  IMapLayer,
  IMapLayersUndoData,
  IMapPaletteSelection,
  IMapPanel,
  IMapPanelTarget,
  IMapPanelViewState,
  IMapPropertyUndoData,
  IMapRect,
  IMapSummary,
  IMapTileEntry,
  IMapTilePreferences,
  IMapViewport,
  MapBottomTab,
  MapBrushMode,
  MapDialogKind,
  MapImageStatus,
  MapPaletteKind,
  MapPanelStatus,
  MapRailPage,
  MapTileCategory,
  MapUndoType,
} from './types';

// 地图面板的数据层：打开宿主给的地图、把落笔留在内存、点保存才把整份数据域交回宿主。
// 渲染模型不在这里计算（由视图每次渲染现算），本类只保存文档与视图状态，界面由同目录的 MapPanelView 渲染。

/**
 * 造一个「空选择」的调色板选中：绘制时写入 0，即擦除
 * @returns 空选择
 */
function createEmptyPaletteSelection(): IMapPaletteSelection {
  return { kind: MapPaletteKind.Empty, pattern: { width: 1, height: 1, tiles: [0] }, primaryTileNumber: 0 };
}

/**
 * 从文档的图块目录里选第一个分组的第一个图块；目录里没有图块时回退为空选择
 * @param document 中立文档
 * @returns 默认的调色板选中
 */
function selectFirstTile(document: IMapDocument): IMapPaletteSelection {
  for (const group of document.tileGroups) {
    const tile = group.tiles[0];

    if (tile !== undefined) {
      return {
        kind: MapPaletteKind.Tiles,
        pattern: { width: 1, height: 1, tiles: [tile.number] },
        primaryTileNumber: tile.number,
      };
    }
  }

  return createEmptyPaletteSelection();
}

/**
 * 把宿主抛出的未知错误折叠成可显示的纯文本
 * @param error 宿主抛出的错误
 * @returns 错误文案
 */
function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const enum MapBarrierAction {
  /** 切换到另一张地图 */
  Switch,
  /** 由宿主新建了一张地图 */
  Create,
  /** 放弃了内存改动，恢复到最近基线 */
  Discard,
}

/**
 * 判断路径能否交给资源层：拒绝空路径、绝对路径与含 `..` 段的路径（与图块图片同一套规则）
 * @param path 项目内相对路径
 * @returns 路径合法时为 true
 */
function isSafeProjectPath(path: string): boolean {
  if (path.length === 0) return false;
  if (path.startsWith('/') || path.startsWith('\\')) return false;

  return !path.split(/[\\/]/).includes('..');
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
 * 递归复制任意属性值，避免放弃改动后继续编辑时改到基线里的嵌套对象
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

interface IMapBarrierData {
  /** 这次屏障对应的动作 */
  readonly action: MapBarrierAction;
  /** 屏障落地时当前打开的地图标识 */
  readonly mapId: string;
}

/**
 * 判断单个格子变化是否可撤销：横纵坐标、改动前后值都必须是数字
 * @param value 待判断的变化项
 * @returns 形状符合格子变化时为 true
 */
function isMapCellChange(value: unknown): value is IMapCellChange {
  if (typeof value !== 'object' || value === null) return false;
  if (!('x' in value) || typeof value.x !== 'number') return false;
  if (!('y' in value) || typeof value.y !== 'number') return false;
  if (!('before' in value) || typeof value.before !== 'number') return false;
  if (!('after' in value) || typeof value.after !== 'number') return false;

  return true;
}

/**
 * 判断撤销载荷是否为格子改动：地图标识、图层标识为字符串，变化项逐项符合格子变化
 * @param value 撤销记录携带的载荷
 * @returns 形状符合格子改动时为 true
 */
function isMapCellsUndoData(value: unknown): value is IMapCellsUndoData {
  if (typeof value !== 'object' || value === null) return false;
  if (!('mapId' in value) || typeof value.mapId !== 'string') return false;
  if (!('layerId' in value) || typeof value.layerId !== 'string') return false;
  if (!('changes' in value) || !Array.isArray(value.changes)) return false;

  return value.changes.every((change: unknown) => isMapCellChange(change));
}

/**
 * 判断撤销载荷是否为图层结构改动：地图标识为字符串，前后两段都是数组
 *
 * 两个当前层字段按 `typeof === 'string'` 单独读取，缺失或类型不对只当作 undefined，不因此拒绝整条记录。
 * @param value 撤销记录携带的载荷
 * @returns 形状符合图层结构改动时为 true
 */
function isMapLayersUndoData(value: unknown): value is IMapLayersUndoData {
  if (typeof value !== 'object' || value === null) return false;
  if (!('mapId' in value) || typeof value.mapId !== 'string') return false;
  if (!('before' in value) || !Array.isArray(value.before)) return false;

  return 'after' in value && Array.isArray(value.after);
}

/**
 * 从撤销载荷里读当前层标识：只有字符串才算数，缺失或其它类型一律当作 undefined
 * @param value 载荷里的当前层字段
 * @returns 当前层标识；不是字符串时为 undefined
 */
function readUndoLayerId(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

/**
 * 递归复制一份属性表，避免放弃改动后继续编辑时改到基线里的嵌套对象
 * @param properties 待复制的属性表
 * @returns 不共享引用对象的新属性表
 */
function cloneProperties(properties: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const key of Object.keys(properties)) result[key] = cloneUnknown(properties[key]);

  return result;
}

/** 允许删除外部编辑器标记的 schema 形状；只用于剥键，不对外暴露 */
interface IMutableSchemaNode {
  /** 该字段使用的外部编辑器（`x-editor` 扩展键） */
  'x-editor'?: unknown;
}

/**
 * 把字段路径段数组拼成表格引擎认识的路径字符串
 * @param path 字段路径段数组
 * @returns 形如 `['a']['b']` 的字段路径字符串；空数组时为空串
 */
function toFieldPathText(path: readonly (string | number)[]): string {
  return path.map((segment) => `['${String(segment)}']`).join('');
}

/**
 * 按字段路径从属性表里读一个值；只认自有属性，绝不顺着原型链读取
 * @param properties 属性表
 * @param path 字段路径段数组
 * @returns 该字段的当前值；路径为空或不存在时为 undefined
 */
function readPropertyValue(properties: Record<string, unknown>, path: readonly (string | number)[]): unknown {
  let current: unknown = properties;

  for (const segment of path) {
    if (typeof current !== 'object' || current === null) return undefined;

    const key = String(segment);

    if (!Object.prototype.hasOwnProperty.call(current, key)) return undefined;

    current = (current as Record<string, unknown>)[key];
  }

  return current;
}

/**
 * 递归复制一层 schema 的字段表，并逐项剥掉外部编辑器标记
 * @param properties 该层 schema 声明的字段表
 * @returns 不含 `x-editor` 的字段表；入参缺省时返回 undefined
 */
function stripExternalEditorMap(
  properties: Record<string, ITableSchemaNode> | undefined,
): Record<string, ITableSchemaNode> | undefined {
  if (properties === undefined) return undefined;

  const result: Record<string, ITableSchemaNode> = {};

  for (const key of Object.keys(properties)) result[key] = stripExternalEditors(properties[key]);

  return result;
}

/**
 * 深拷贝一份 schema 并剥掉 `x-editor`：属性表单没有外部编辑器能力，留着只会渲染出点不动的「编辑」
 * @param schema 宿主注入的 schema 节点
 * @returns 不含 `x-editor` 的等价 schema 副本
 */
function stripExternalEditors(schema: ITableSchemaNode): ITableSchemaNode {
  const next: ITableSchemaNode = {
    ...schema,
    properties: stripExternalEditorMap(schema.properties),
    items: schema.items === undefined ? undefined : stripExternalEditors(schema.items),
  };

  delete (next as IMutableSchemaNode)['x-editor'];

  return next;
}

/**
 * 判断撤销载荷是否为属性字段改动：地图标识为字符串、路径为字符串 / 数字数组，且带前后值
 * @param value 撤销记录携带的载荷
 * @returns 形状符合属性改动时为 true
 */
function isMapPropertyUndoData(value: unknown): value is IMapPropertyUndoData {
  if (typeof value !== 'object' || value === null) return false;
  if (!('mapId' in value) || typeof value.mapId !== 'string') return false;
  if (!('path' in value) || !Array.isArray(value.path)) return false;
  if (!value.path.every((segment: unknown) => typeof segment === 'string' || typeof segment === 'number')) return false;

  return 'before' in value && 'after' in value;
}

export class MapPanel implements IEditorPanel, IMapPanel {
  /** 面板实例标识符，取自 core 生成的实例 id */
  readonly id: string;

  /** 面板侧上下文，提供资源层读取与撤销能力 */
  private readonly context: IEditorPanelContext;

  /** 装配方注入的地图能力 */
  private readonly capabilities: IMapEditorCapabilities;

  /** 面板视图状态的订阅源 */
  private readonly store: Store<IMapPanelViewState>;

  /** 缓存的渲染根组件 */
  private readonly component: FC;

  /** 当前打开的中立文档；尚未打开时为 undefined */
  private document?: IMapDocument;

  /** 当前图层的标识；未打开地图时为 undefined */
  private currentLayerId?: string;

  /** 当前调色板选中 */
  private paletteSelection: IMapPaletteSelection;

  /** 最近一次从打开参数瞄准的地图标识，供重试使用 */
  private targetMapId?: string;

  /** 当前地图属性表；属性域在 04-09 接入前始终为空 */
  private properties: Record<string, unknown> = {};

  /** 最近一次已保存或刚打开时的文档快照；没有打开地图时为 undefined */
  private dataBaseline?: IMapDocument;

  /** 最近一次已保存或刚打开时的属性表快照；没有打开地图时为 undefined */
  private propertiesBaseline?: Record<string, unknown>;

  /** 属性域的加载状态；`TablePanelStatus.NoTarget` 表示尚未读取（入口据此禁用） */
  private propertiesStatus: TablePanelStatus = TablePanelStatus.NoTarget;

  /** 属性域读取失败的原因；没有失败时为 undefined */
  private propertiesError?: string;

  /** 属性表单的行树；尚未读取、读取失败或没有字段时为空数组 */
  private propertyRows: readonly ITableRowNode[] = [];

  /** 剥掉外部编辑器标记后的 schema 副本，供字段提交后重建行树 */
  private propertySchema?: ITableSchemaNode;

  /** 属性读取请求的序号，用来丢弃晚到的在途结果 */
  private propertiesToken: number = 0;

  /** 打开 / 刷新请求的序号，用来丢弃晚到的在途结果 */
  private loadToken: number = 0;

  /** 清单请求的序号，用来丢弃晚到的在途结果 */
  private listToken: number = 0;

  /** 是否正在等宿主创建地图 / 新增图层；此时不允许关闭弹窗 */
  private creating: boolean = false;

  /** 列表域写回失败后挂起的清单快照；与视图状态同名，发布时同步 */
  private pendingMapList?: readonly IMapSummary[];

  /** 列表写回的串行链：后一次写回挂在前一次之后，保证快速连续排序按序落盘 */
  private mapListWriteChain: Promise<void> = Promise.resolve();

  /** 列表写回的「最新一次」令牌：旧写回完成时若令牌已过期，不覆盖更新的内存状态 */
  private mapListWriteToken: number = 0;

  /** 最近使用读取的序号，用来丢弃晚到的结果，避免刚画的一笔被早先的读取覆盖 */
  private recentToken: number = 0;

  /** 最近 / 最常的次数表；读盘后来自 `IMapTilePreferences.frequent`，落笔时自增，写盘时序列化 */
  private preferenceCounts: Map<number, number> = new Map();

  /** 左侧栏偏好；保留文件里的原始页面，本次会话生效页可能因能力缺失回退到地图页 */
  private railPreferences: IRailPreferences = normalizeRailPreferences(undefined);

  /** 侧栏偏好重读的序号，用来丢弃晚到的结果；与图块偏好的 `recentToken` 分开，互不干扰 */
  private railToken: number = 0;

  /** 进入大地图之前的视口；不在大地图时为 undefined */
  private preBigMapViewport?: IMapViewport;

  /** 图块图片地址的生命周期管理者；面板构造期创建，释放时回收 */
  private readonly imageSourceStore: MapImageSourceStore = new MapImageSourceStore();

  /** 地址表的发布代次；每次重读图块图片都递增，驱动画布重建纹理 */
  private imageSourcesVersion: number = 0;

  /** 已处理过的外部变化摘要：路径 → 上次处理时的种类与内容摘要，用来识别同一次变化 */
  private readonly handledChanges: Map<string, string> = new Map();

  /** 关闭三态弹窗的兑现函数；没有等待中的关闭询问时为 undefined */
  private closeDialogResolve?: (choice: PanelCloseChoice) => void;

  constructor(param: IEditorPanelFactoryParam, capabilities: IMapEditorCapabilities) {
    this.id = param.instanceId;
    this.context = param.context;
    this.capabilities = capabilities;
    this.paletteSelection = createEmptyPaletteSelection();
    this.store = new Store<IMapPanelViewState>({
      status: MapPanelStatus.NotOpened,
      summaries: [],
      missingMapIds: [],
      brushMode: MapBrushMode.Line,
      paletteSelection: this.paletteSelection,
      recentTiles: [],
      recentStatus: MapImageStatus.Loading,
      dialog: MapDialogKind.None,
      deleting: false,
      paletteVersion: 0,
      propertiesStatus: TablePanelStatus.NoTarget,
      propertyRows: [],
      propertiesError: undefined,
      passMarks: [],
      aboveLayerOpacity: MAP_ABOVE_LAYER_DEFAULT_OPACITY,
      passabilityVisible: false,
      bigMap: false,
      hideLowerLayers: false,
      viewport: { left: 0, top: 0 },
      unsaved: false,
      saving: false,
      zoom: MAP_ZOOM_DEFAULT,
      bottomTab: MapBottomTab.Recent,
      activeCategory: MapTileCategory.Terrain,
      showFrameCount: MAP_SHOW_FRAME_COUNT_DEFAULT,
      railWidth: MAP_RAIL_WIDTH_DEFAULT,
      railPage: MapRailPage.Properties,
      railCollapsed: false,
      favorites: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      frequentTiles: [],
      viewportColumns: this.capabilities.viewportColumns ?? MAP_VIEWPORT_DEFAULT_COLUMNS,
      viewportRows: this.capabilities.viewportRows ?? MAP_VIEWPORT_DEFAULT_ROWS,
    });
    this.component = (): ReactElement =>
      createElement(MapPanelView, {
        store: this.store,
        onPaintCell: (position): void => {
          const layerId = this.currentLayerId;

          if (layerId === undefined) return;

          const value = this.paletteSelection.pattern.tiles[0];

          this.commitCells(layerId, [{ x: position.x, y: position.y, value }]);
        },
        onSelectPattern: (selection): void => this.selectPalette(selection),
        onFavoriteTile: (number): void => this.addFavorite(number),
        onRetryImages: (): void => this.reloadTileImages(),
        onClearRecent: (): void => {
          void this.clearRecentTiles();
        },
        onSave: (): void => {
          void this.save();
        },
        onRetryFailure: (): void => this.retryLastFailure(),
        onRetry: (): void => {
          if (this.targetMapId !== undefined) {
            void this.openMap(this.targetMapId);
            return;
          }

          void this.loadSummaries();
        },
        onConflictDiscard: (): void => {
          void this.discardExternalChange();
        },
        onConflictKeep: (): void => this.keepExternalChange(),
        onCloseChoice: (choice): void => {
          void this.answerCloseDialog(choice);
        },
        canCreateMap: this.capabilities.createMap !== undefined,
        canCreateMaps: this.capabilities.createMaps !== undefined,
        canSaveMapList: this.capabilities.saveMapList !== undefined,
        canSaveMapTitle: this.capabilities.saveMapTitle !== undefined,
        canDeleteMap: this.capabilities.deleteMap !== undefined,
        canOpenProperties:
          this.capabilities.propertiesSchema !== undefined && this.capabilities.readProperties !== undefined,
        maxMapSize: this.capabilities.maxMapSize,
        mapDefaults: this.capabilities.defaultMapSize,
        cellFrameSpeed: this.capabilities.frameSpeed,
        onSetZoom: (value): void => this.setZoom(value),
        onSetViewportSize: (columns, rows): void => this.setViewportSize(columns, rows),
        onSetBottomTab: (tab): void => this.setBottomTab(tab),
        onSelectCategory: (category): void => this.selectCategory(category),
        onToggleFrameCount: (value): void => this.toggleFrameCount(value),
        onSelectFavoriteSlot: (index): void => this.selectFavoriteSlot(index),
        onReorderFavorites: (from, to): void => this.reorderFavorites(from, to),
        onSelectMap: (mapId): void => {
          void this.openMap(mapId);
        },
        onOpenDialog: (kind): void => this.openDialog(kind),
        onCloseDialog: (): void => this.closeDialog(),
        onSelectRailPage: (page): void => this.setRailPage(page),
        onCollapseRail: (): void => this.setRailCollapsed(true),
        onRailWidthChange: (width): void => this.setRailWidth(width),
        onRailWidthCommit: (width): void => {
          this.setRailWidth(width);
          void this.saveRailPreferences();
        },
        onRenameMap: (mapId, name): string | null => this.renameMap(mapId, name),
        onReorderMaps: (from, to): void => this.reorderMaps(from, to),
        onRequestDeleteMap: (mapId): void => this.requestDeleteMap(mapId),
        onConfirmDeleteMap: (): void => {
          void this.confirmDeleteMap();
        },
        onCancelDeleteMap: (): void => this.cancelDeleteMap(),
        onRetryList: (): void => {
          void this.loadSummaries();
        },
        onRenameLayer: (layerId, name): string | null => this.renameLayer(layerId, name),
        onSetEventLayer: (layerId): void => this.setDefaultEventLayer(layerId),
        onReorderLayers: (from, to): void => {
          const layer = this.document?.layers[from];

          if (layer === undefined) return;

          this.moveLayer(layer.id, to);
        },
        onRequestDeleteLayer: (layerId): void => this.removeLayer(layerId),
        onStartAddLayer: (): void => this.openDialog(MapDialogKind.Layer),
        onAboveLayerOpacityChange: (value): void => this.setAboveLayerOpacity(value),
        onCommitCells: (writes): void => {
          const layerId = this.currentLayerId;

          if (layerId === undefined) return;

          this.commitCells(layerId, writes);
        },
        onCopyRegion: (rect): void => this.copyRegion(rect),
        onPasteAt: (position): void => this.pasteAt(position),
        onClearRegion: (rect): void => this.clearRegion(rect),
        onSelectLayer: (layerId): void => this.selectLayer(layerId),
        onTogglePassability: (value): void => this.setPassabilityVisible(value),
        onToggleBigMap: (value): void => this.setBigMap(value),
        onToggleHideLowerLayers: (value): void => this.setHideLowerLayers(value),
        onSetViewport: (left, top): void => this.setViewport(left, top),
        onCreateMap: (request): Promise<void> => this.createMap(request),
        onCreateMaps: (request): Promise<void> => this.createMaps(request),
        onAddLayer: (layerName): Promise<void> => this.addLayer(layerName),
        onPropertyChange: (path, value): void => this.commitProperty(path, value),
        onPropertiesRetry: (): void => {
          void this.loadProperties();
        },
      });
  }

  /**
   * 经资源层读取一个项目内文件的原始字节
   * @param path 文件的项目内相对路径
   * @returns 文件的原始字节；资源不存在或读取失败时为 undefined
   */
  private async readBytes(path: string): Promise<Uint8Array | undefined> {
    const resource = await this.context.requestResource(path);

    if (resource === null) return undefined;

    try {
      return await resource.requestBinary();
    } catch {
      return undefined;
    }
  }

  /**
   * 收集当前文档需要的图片路径：按 `document.tileGroups[].imagePath` 首次出现顺序去重，跳过空串
   * @param document 当前地图文档
   * @returns 去重后的图片路径列表
   */
  private collectTileImagePaths(document: IMapDocument): string[] {
    const paths: string[] = [];
    const seen: Set<string> = new Set();

    for (const group of document.tileGroups) {
      const path = group.imagePath;

      if (path.length === 0) continue;
      if (seen.has(path)) continue;

      seen.add(path);
      paths.push(path);
    }

    return paths;
  }

  /**
   * 图块图片地址的唯一刷新入口：读字节、发布两张地址表并递增发布代次
   *
   * 文档载入 / 保存成功后、图块图片被外部替换后、以及「图块加载失败」的重试都走这里，
   * 因此重试是真的重读字节，而不是只递增一个没人消费的版本号。
   */
  private async refreshTileImageSources(): Promise<void> {
    const document = this.document;

    if (document === undefined) return;

    await this.imageSourceStore.refresh(this.collectTileImagePaths(document), document.tileGroups, (path) =>
      this.readBytes(path),
    );

    if (this.document !== document) return;

    this.imageSourcesVersion += 1;
    this.publish({
      tileImageSources: this.imageSourceStore.getSources(),
      tileGroupUrls: this.imageSourceStore.getGroupUrls(),
      tileImageSourcesVersion: this.imageSourcesVersion,
      paletteVersion: this.imageSourcesVersion,
    });
  }

  /**
   * 把一组视图状态改动合并进当前状态并通知订阅者
   * @param changes 要覆盖的字段
   */
  private publish(changes: Partial<IMapPanelViewState>): void {
    this.store.setState({ ...this.store.state, ...changes });
  }

  /**
   * 清单读完后面板该停在哪个状态：已有文档就回「就绪」，否则回「未打开」
   * @returns 面板状态
   */
  private restingStatus(): MapPanelStatus {
    return this.document === undefined ? MapPanelStatus.NotOpened : MapPanelStatus.Ready;
  }

  /**
   * 按当前内容与基线比较，算出是否还有未保存改动
   * @returns 数据域或属性域任一与基线不同时为 true
   */
  private computeUnsaved(): boolean {
    const document = this.document;

    if (document !== undefined && isMapDataDirty(document, this.dataBaseline)) return true;

    return isMapPropertiesDirty(this.properties, this.propertiesBaseline);
  }

  /**
   * 把一条格子撤销记录应用回当前文档；载荷的地图标识不等于当前地图时直接返回，绝不串图
   * @param context 撤销记录
   * @param reverse 为 true 时回退（撤销），为 false 时重放（重做）
   */
  private applyCellUndo(context: IUndoContext<unknown>, reverse: boolean): void {
    if (context.type !== MapUndoType.Cells) return;

    const data = context.data;

    if (!isMapCellsUndoData(data)) return;

    const document = this.document;

    if (document === undefined || data.mapId !== document.id) return;

    const changes = data.changes.map((change) =>
      reverse
        ? { x: change.x, y: change.y, before: change.after, after: change.before }
        : { x: change.x, y: change.y, before: change.before, after: change.after },
    );
    const next = applyCellChanges(document, data.layerId, changes);

    if (next === document) return;

    this.document = next;
    this.refreshUnsaved();
    this.refreshPassMarks();
    this.publish({ document: next, notice: undefined, error: undefined });
  }

  /**
   * 把一条属性撤销记录应用回当前属性表；载荷的地图标识不等于当前地图时直接返回，绝不串图
   * @param context 撤销记录
   * @param reverse 为 true 时回退（撤销），为 false 时重放（重做）
   */
  private applyPropertyUndo(context: IUndoContext<unknown>, reverse: boolean): void {
    if (context.type !== MapUndoType.Property) return;

    const data = context.data;

    if (!isMapPropertyUndoData(data)) return;

    const document = this.document;

    if (document === undefined || data.mapId !== document.id) return;

    if (data.path.length === 1 && data.path[0] === MAP_TITLE_FIELD_PATH[0]) {
      const title = reverse ? data.before : data.after;

      if (typeof title !== 'string') return;

      const next: IMapDocument = { ...document, title };
      const summaries = this.store.state.summaries.map((summary) =>
        summary.id === document.id ? { ...summary, title } : summary,
      );

      this.document = next;
      this.refreshPropertyRows();
      this.publish({ document: next, summaries, unsaved: this.computeUnsaved(), notice: undefined, error: undefined });
      return;
    }

    const value = reverse ? data.before : data.after;

    this.properties = setByFieldPath(this.properties, toFieldPathText(data.path), value);
    this.refreshPropertyRows();
    this.refreshUnsaved();
  }

  /**
   * 把一条图层结构撤销记录应用回当前文档；载荷的地图标识不等于当前地图时直接返回，绝不串图
   *
   * 恢复后的数组再整列重算一次 `zIndex`；当前层只认载荷里记录的那一层，落在数组里才采用，
   * 否则回退到首层，绝不留下指向已删除图层的 id。当前层与文档一起发布，视图不会读到旧层。
   * @param context 撤销记录
   * @param reverse 为 true 时回退（撤销），为 false 时重放（重做）
   */
  private applyLayersUndo(context: IUndoContext<unknown>, reverse: boolean): void {
    if (context.type !== MapUndoType.Layers) return;

    const data = context.data;

    if (!isMapLayersUndoData(data)) return;

    const document = this.document;

    if (document === undefined || data.mapId !== document.id) return;

    const restored = reverse ? data.before : data.after;
    const wanted = readUndoLayerId(reverse ? data.beforeCurrentLayerId : data.afterCurrentLayerId);
    const layers = reindexLayers(restored);
    let nextCurrentLayerId: string | undefined;

    if (wanted !== undefined && layers.some((layer) => layer.id === wanted)) {
      nextCurrentLayerId = wanted;
    } else {
      const first = layers[0];

      nextCurrentLayerId = first === undefined ? undefined : first.id;
    }

    const next: IMapDocument = { ...document, layers };

    this.document = next;
    this.currentLayerId = nextCurrentLayerId;
    this.refreshUnsaved();
    this.refreshPassMarks();
    this.publish({
      document: next,
      currentLayerId: nextCurrentLayerId,
      notice: undefined,
      error: undefined,
    });
  }

  /**
   * 把属性域恢复到「尚未读取」：切图 / 新建地图后必须重来，否则会把上一张图的属性留在内存里
   */
  private resetProperties(): void {
    this.propertiesToken += 1;
    this.properties = {};
    this.propertiesBaseline = undefined;
    this.propertiesStatus = TablePanelStatus.NoTarget;
    this.propertiesError = undefined;
    this.propertyRows = [];
    this.propertySchema = undefined;
    this.publish({ propertiesStatus: TablePanelStatus.NoTarget, propertyRows: [], propertiesError: undefined });
  }

  /**
   * 按宿主返回重读当前地图；失败时保留内存文档，不把用户改动换成错误页
   *
   * 读盘期间用户若已经动过文档（落笔 / 撤销都会换出新的文档对象），这次刷新直接丢弃：
   * 迟到的读盘结果不能覆盖内存里的改动，也不能把保存中的基线换回旧内容。
   * @param mapId 当前地图标识
   */
  private async refreshOpenedMap(mapId: string): Promise<void> {
    const token = ++this.loadToken;
    const opened = this.document;

    try {
      const document = await this.capabilities.openMap(mapId);

      if (token !== this.loadToken) return;
      if (this.document !== opened) return;
      if (!isMapDocumentValid(document)) return;

      const normalized = normalizeLayerOrder(document);

      if (normalized.hadMismatch) console.warn('motajs:map:zIndex-mismatch', document.id);

      const next = normalized.document;

      this.document = next;
      this.currentLayerId = next.layers[0]?.id;
      this.captureBaseline();
      this.publish({
        status: MapPanelStatus.Ready,
        document: next,
        currentLayerId: this.currentLayerId,
        unsaved: false,
        error: undefined,
      });
      this.refreshPassMarks();
      void this.loadTilePreferences();
      await this.refreshTileImageSources();
    } catch {
      return;
    }
  }

  /**
   * 收集可进入「最近 / 最常」的编号：目录里除 Tileset 分类组以外的全部编号
   * @returns 可记录的编号集合
   */
  private collectRecentNumbers(): ReadonlySet<number> {
    const numbers: Set<number> = new Set();
    const document = this.document;

    if (document === undefined) return numbers;

    for (const group of document.tileGroups) {
      if (group.category === MapTileCategory.Tileset) continue;

      for (const tile of group.tiles) numbers.add(tile.number);
    }

    return numbers;
  }

  /**
   * 收集可进入 9 格收藏的编号：与「最近 / 最常」同一口径，Tileset 分类组不可收藏
   * @returns 可收藏的编号集合
   */
  private collectFavoriteNumbers(): ReadonlySet<number> {
    return this.collectRecentNumbers();
  }

  /**
   * 判断项目内某个文件是否存在：按父目录列出直接子条目，不读取内容
   * @param path 文件的项目内相对路径
   * @returns 文件存在时为 true
   */
  private async hasProjectFile(path: string): Promise<boolean> {
    const index = path.lastIndexOf('/');
    const directory = index < 0 ? '' : path.slice(0, index);
    const name = index < 0 ? path : path.slice(index + 1);
    const entries = await this.context.listDirectory(directory);

    return entries.some((entry) => entry.name === name && entry.kind === EditorEntryKind.File);
  }

  /**
   * 打开一个受控弹窗，并清掉上一次留下的错误
   * @param kind 要打开的弹窗
   */
  openDialog(kind: MapDialogKind): void {
    this.publish({ dialog: kind, dialogError: undefined, dialogPartial: undefined });
  }

  /**
   * 关闭受控弹窗；提交中不允许关闭，避免把正在创建 / 保存的操作丢在半路
   */
  closeDialog(): void {
    if (this.creating || this.store.state.saving) return;

    this.publish({ dialog: MapDialogKind.None, dialogError: undefined, dialogPartial: undefined });
  }

  /**
   * 旧语义，保留兼容：外壳优先 `IEditorPanel.onRequestClose`，只有未实现它时才退回这里
   *
   * 还没有打开任何地图时没有可保存的内容，直接放行，避免空面板的标签关不掉。
   * @returns 允许关闭时为 true
   */
  async onBeforeClose(): Promise<boolean> {
    if (this.document === undefined) return true;

    return await this.save();
  }

  /**
   * 用户点标签上的关闭：没有打开地图或没有脏改动就直接放行；有脏改动弹三态并等用户选择
   * @returns 保存并关闭 / 不保存关闭 / 取消关闭
   */
  async onRequestClose(): Promise<PanelCloseChoice> {
    if (this.document === undefined) return PanelCloseChoice.Save;
    if (!this.isDirty()) return PanelCloseChoice.Save;

    this.publish({ closeDialog: { open: true } });

    return new Promise<PanelCloseChoice>((resolve) => {
      this.closeDialogResolve = resolve;
    });
  }

  /**
   * 用户选择「不保存关闭」时由外壳投递：把内存改动清成基线状态，`dispose` 因此不写盘
   */
  onDiscard(): void {
    this.closeDialogResolve = undefined;
    this.publish({ closeDialog: undefined });
    this.captureBaseline();
    this.refreshUnsaved();
  }

  hasPendingConflict(): boolean {
    return this.store.state.pendingConflict !== undefined;
  }

  hasUnsavedChanges(): boolean {
    return this.isDirty();
  }

  /**
   * 结算一次关闭询问：三个分支都把关闭弹窗收回，并唤醒等待中的 `onRequestClose`
   * @param choice 用户的选择
   * @param error 保存失败的原因；有值时弹窗留在屏幕上并把原因显示出来
   */
  private settleCloseDialog(choice: PanelCloseChoice, error?: string): void {
    const resolve = this.closeDialogResolve;

    this.closeDialogResolve = undefined;

    if (error === undefined) this.publish({ closeDialog: undefined });
    else this.publish({ closeDialog: { open: true, error } });

    if (resolve !== undefined) resolve(choice);
  }

  /**
   * 响应关闭弹窗上的一个选择：保存分支先落盘，失败时留在弹窗里并结算为取消
   * @param choice 用户的选择
   */
  private async answerCloseDialog(choice: PanelCloseChoice): Promise<void> {
    if (choice !== PanelCloseChoice.Save) {
      this.settleCloseDialog(choice);
      return;
    }

    this.publish({ closeDialog: { open: true, saving: true } });

    if (await this.save()) {
      this.settleCloseDialog(PanelCloseChoice.Save);
      return;
    }

    this.settleCloseDialog(PanelCloseChoice.Cancel, this.store.state.error ?? '保存失败');
  }

  /**
   * 把当前显示的地图路径整份上报给外壳：地图面板一次只显示一张图，因此集合是零个或一个元素
   *
   * 外壳据此整份替换该标签的路径登记，换图后旧路径因此自动释放；空数组等于清空登记。
   * 宿主未注入 `IMapEditorCapabilities.resolveMapFilePath` 时直接返回，行为与没有这个能力时一致。
   */
  private reportVisiblePaths(): void {
    if (this.capabilities.resolveMapFilePath === undefined) return;

    const document = this.document;
    const path = document === undefined ? null : this.capabilities.resolveMapFilePath(document.id);

    this.context.reportResourcePaths(path === null || path === '' ? [] : [path]);
  }

  /**
   * 调宿主新建地图；成功后打开新文档、把当前层设为初始图层并登记屏障
   * @param request 标识、标题与尺寸
   */
  async createMap(request: IMapCreateRequest): Promise<void> {
    if (this.capabilities.createMap === undefined) {
      this.publish({ dialogError: '当前项目不支持新建地图。' });
      return;
    }

    const title = request.title.trim();
    const idError = validateMapId(
      request.id,
      this.store.state.summaries.map((summary) => summary.id),
    );

    if (idError !== null) {
      this.publish({ dialogError: idError });
      return;
    }

    const nameError = validateMapName(
      title,
      this.store.state.summaries.map((summary) => summary.title),
    );

    if (nameError !== null) {
      this.publish({ dialogError: nameError });
      return;
    }

    const sizeError = validateMapSize({ width: request.width, height: request.height }, this.capabilities.maxMapSize);

    if (sizeError !== null) {
      this.publish({ dialogError: sizeError });
      return;
    }

    if (this.isDirty() && !(await this.save())) return;

    this.creating = true;
    const token = ++this.loadToken;

    this.publish({ dialogError: undefined, error: undefined, notice: undefined });

    try {
      const document = await this.capabilities.createMap!({
        id: request.id,
        title,
        width: request.width,
        height: request.height,
      });

      if (token !== this.loadToken) return;

      if (!isMapDocumentValid(document)) {
        this.publish({ dialogError: '地图数据不完整，无法打开。' });
        return;
      }

      const normalized = normalizeLayerOrder(document);

      if (normalized.hadMismatch) console.warn('motajs:map:zIndex-mismatch', document.id);

      const next = normalized.document;

      this.document = next;
      this.currentLayerId = next.layers[0]?.id;
      this.reportVisiblePaths();
      this.paletteSelection = selectFirstTile(next);
      this.handledChanges.clear();
      this.resetProperties();
      this.targetMapId = next.id;
      this.captureBaseline();
      this.registerBarrier({ action: MapBarrierAction.Create, mapId: next.id });
      this.creating = false;
      this.closeDialog();
      this.publish({
        status: MapPanelStatus.Ready,
        document: next,
        currentLayerId: this.currentLayerId,
        paletteSelection: this.paletteSelection,
        viewport: { left: 0, top: 0 },
        selection: undefined,
        preview: undefined,
        hover: undefined,
        unsaved: false,
        notice: `已创建地图「${title}」`,
        error: undefined,
        pendingConflict: undefined,
      });
      this.refreshPassMarks();
      void this.openPropertiesPage();
      void this.loadTilePreferences();
      await this.refreshTileImageSources();
      await this.loadSummaries();
    } catch (error) {
      if (token === this.loadToken) this.publish({ dialogError: toErrorMessage(error) });
    } finally {
      this.creating = false;
    }
  }

  /**
   * 调宿主批量新建地图；成功后刷新清单、关闭弹窗并打开第一张新图
   * @param request 区间、模板与整批共用的尺寸
   */
  async createMaps(request: IMapBatchCreateRequest): Promise<void> {
    if (this.capabilities.createMaps === undefined) {
      this.publish({ dialogError: '当前项目不支持批量新建地图。' });
      return;
    }

    if (!hasMapIndexToken(request.idTemplate)) {
      this.publish({ dialogError: 'id 模板必须包含 ${i}，它会被替换成序号。' });
      return;
    }

    if (!Number.isInteger(request.min) || !Number.isInteger(request.max) || request.min >= request.max) {
      this.publish({ dialogError: '批量新建的区间必须是整数，且最小值小于最大值。' });
      return;
    }

    const entries = resolveBatchEntries(request);
    const conflicts = collectBatchConflicts(
      entries,
      this.store.state.summaries.map((summary) => summary.id),
    );

    if (conflicts.length > 0) {
      this.publish({ dialogError: `地图 id 已存在（不区分大小写）：${conflicts.join('、')}。` });
      return;
    }

    if (this.isDirty() && !(await this.save())) return;

    this.creating = true;
    this.publish({ dialogError: undefined, dialogPartial: undefined, error: undefined, notice: undefined });

    try {
      const outcome = await this.capabilities.createMaps(request);

      if (outcome.failedId !== undefined || outcome.error !== undefined) {
        this.publish({ dialogPartial: outcome });
        await this.loadSummaries();
        return;
      }

      const first = outcome.createdIds[0];

      this.creating = false;
      this.closeDialog();
      await this.loadSummaries();

      if (first !== undefined) await this.openMap(first);

      this.publish({ notice: `已批量创建 ${outcome.createdIds.length} 张地图` });
    } catch (error) {
      this.publish({ dialogError: toErrorMessage(error), dialogPartial: undefined });
    } finally {
      this.creating = false;
    }
  }

  /**
   * 在当前文档末尾新增一个图层：纯文档内编辑，登记一条可逆记录，不调用任何宿主能力
   *
   * 名字仍用 `validateLayerName` 校验（空名 / 重名），失败只把文案放进弹窗错误；
   * 成功后新层成为当前层，撤销回到新增前的那一层、重做回到新层。
   * @param layerName 用户填写的图层名
   */
  async addLayer(layerName: string): Promise<void> {
    const document = this.document;

    if (document === undefined) return;

    const name = layerName.trim();
    const nameError = validateLayerName(
      name,
      document.layers.map((layer) => layer.name),
    );

    if (nameError !== null) {
      this.publish({ dialogError: nameError });
      return;
    }

    const before = document.layers;
    const previousLayerId = this.currentLayerId;
    const next = addLayerToDocument(document, name);
    const last = next.layers[next.layers.length - 1];
    const currentLayerId = last === undefined ? undefined : last.id;

    this.document = next;
    this.currentLayerId = currentLayerId;
    this.context.addUndoContext(this, {
      type: MapUndoType.Layers,
      data: {
        mapId: next.id,
        before,
        after: next.layers,
        beforeCurrentLayerId: previousLayerId,
        afterCurrentLayerId: currentLayerId,
      } satisfies IMapLayersUndoData,
    });
    this.closeDialog();
    this.publish({
      document: next,
      currentLayerId,
      unsaved: this.computeUnsaved(),
      notice: `已新增图层「${name}」`,
      error: undefined,
    });
    this.refreshPassMarks();
  }

  /**
   * 删除一个图层：只剩一层时直接返回，否则整列重算并登记一条可逆记录
   *
   * 删的是当前层时切到数组里的下一层（没有则上一层），删非当前层时当前层保持不变；
   * 撤销 / 重做按载荷里的前后当前层恢复，绝不留下指向已删除图层的 id。
   * @param layerId 要删除的图层标识
   */
  removeLayer(layerId: string): void {
    const document = this.document;

    if (document === undefined) return;
    if (!canRemoveLayer(document)) return;

    const index = document.layers.findIndex((layer) => layer.id === layerId);

    if (index === -1) return;

    const before = document.layers;
    const beforeCurrentLayerId = this.currentLayerId;
    const isCurrent = beforeCurrentLayerId === layerId;
    const next = removeLayerFromDocument(document, layerId);

    if (next === document) return;

    let currentLayerId = beforeCurrentLayerId;

    if (isCurrent) {
      const following = next.layers[index];
      const neighbor = following === undefined ? next.layers[index - 1] : following;

      currentLayerId = neighbor === undefined ? undefined : neighbor.id;
    }

    this.document = next;
    this.currentLayerId = currentLayerId;
    this.context.addUndoContext(this, {
      type: MapUndoType.Layers,
      data: {
        mapId: next.id,
        before,
        after: next.layers,
        beforeCurrentLayerId,
        afterCurrentLayerId: currentLayerId,
      } satisfies IMapLayersUndoData,
    });
    this.publish({
      document: next,
      currentLayerId,
      unsaved: this.computeUnsaved(),
      notice: undefined,
      error: undefined,
    });
    this.refreshPassMarks();
  }

  /**
   * 校验并重命名一个图层：只改 `IMapLayer.name`，不动 id / cells / 顺序 / zIndex
   *
   * 空名与重名返回错误文案，由视图显示在行内，不改文档、也不写第二条提示行；成功返回 null。
   * @param layerId 要改名的图层标识
   * @param name 用户输入的新名字
   * @returns 校验失败时的错误文案；成功时为 null
   */
  renameLayer(layerId: string, name: string): string | null {
    const document = this.document;

    if (document === undefined) return null;

    const target = document.layers.find((layer) => layer.id === layerId);

    if (target === undefined) return null;

    const trimmed = name.trim();
    const otherNames = document.layers.filter((layer) => layer.id !== layerId).map((layer) => layer.name);
    const nameError = validateLayerName(trimmed, otherNames);

    if (nameError !== null) return nameError;

    const next = renameLayerInDocument(document, layerId, trimmed);

    if (next === document) return null;

    const currentLayerId = this.currentLayerId;

    this.document = next;
    this.context.addUndoContext(this, {
      type: MapUndoType.Layers,
      data: {
        mapId: next.id,
        before: document.layers,
        after: next.layers,
        beforeCurrentLayerId: currentLayerId,
        afterCurrentLayerId: currentLayerId,
      } satisfies IMapLayersUndoData,
    });
    this.publish({
      document: next,
      unsaved: this.computeUnsaved(),
      notice: undefined,
      error: undefined,
    });
    return null;
  }

  /**
   * 把指定图层移动到目标下标：只改数组顺序与 `zIndex`，登记一条可逆记录并发布新文档
   *
   * 移动不改当前层，因此撤销载荷两侧的当前层写同一个值；找不到图层或原地不动时什么都不做。
   * @param layerId 要移动的图层标识
   * @param toIndex 目标下标；越界夹取
   */
  moveLayer(layerId: string, toIndex: number): void {
    const document = this.document;

    if (document === undefined) return;

    const from = document.layers.findIndex((layer) => layer.id === layerId);

    if (from === -1) return;

    const before = document.layers;
    const currentBefore = this.currentLayerId;
    const next = moveLayerInDocument(document, from, toIndex);

    if (next === document) return;

    this.document = next;
    this.context.addUndoContext(this, {
      type: MapUndoType.Layers,
      data: {
        mapId: next.id,
        before,
        after: next.layers,
        beforeCurrentLayerId: currentBefore,
        afterCurrentLayerId: currentBefore,
      } satisfies IMapLayersUndoData,
    });
    this.publish({
      document: next,
      unsaved: this.computeUnsaved(),
      notice: undefined,
      error: undefined,
    });
    this.refreshPassMarks();
  }

  /**
   * 设置默认事件层：把指定图层标成事件层；传入当前事件层等于取消，因此事件层可以没有、最多一个
   *
   * 每次整列重建标记，只留目标层为真（取消时全假）；结果与当前数组完全一致时直接返回，不登记空撤销。
   * 改动登记为一条可撤销的图层编辑，当前层不变；切换后立即重算通行标记，让「只允许事件层通行」当场生效。
   * @param layerId 要标成事件层的图层标识
   */
  setDefaultEventLayer(layerId: string): void {
    const document = this.document;

    if (document === undefined) return;

    const target = document.layers.find((layer) => layer.id === layerId);

    if (target === undefined) return;

    const clearing = target.isEventLayer;
    const layers = document.layers.map((layer) => {
      const isEventLayer = clearing ? false : layer.id === layerId;

      return layer.isEventLayer === isEventLayer ? layer : { ...layer, isEventLayer };
    });

    if (isEqual(layers, document.layers)) return;

    const currentLayerId = this.currentLayerId;
    const next: IMapDocument = { ...document, layers };

    this.document = next;
    this.context.addUndoContext(this, {
      type: MapUndoType.Layers,
      data: {
        mapId: next.id,
        before: document.layers,
        after: layers,
        beforeCurrentLayerId: currentLayerId,
        afterCurrentLayerId: currentLayerId,
      } satisfies IMapLayersUndoData,
    });
    this.publish({
      document: next,
      unsaved: this.computeUnsaved(),
      notice: undefined,
      error: undefined,
    });
    this.refreshPassMarks();
  }

  /**
   * 读图块偏好：新文件存在时按 `{ recent, frequent, favorites }` 解析，不存在时才只读一次旧版最近使用文件做迁移
   *
   * 无论成功还是失败都会发布 `recentStatus`：读到并解析成功（含两条文件都不存在的正常路径）发布 `Ready`，
   * 读取抛错或路径非法发布 `Error`，不再让「正在加载」一直挂着。
   */
  async loadTilePreferences(): Promise<void> {
    const token = ++this.recentToken;
    const path = MAP_TILE_PREFS_PATH;

    try {
      if (!isSafeProjectPath(path)) throw new Error('偏好文件路径非法。');

      const knownNumbers = this.collectRecentNumbers();
      const favoriteNumbers = this.collectFavoriteNumbers();
      let preferences: IMapTilePreferences;

      if (await this.hasProjectFile(path)) {
        const resource = await this.context.requestResource(path);

        if (resource === null) throw new Error('偏好文件不可用。');

        const content = await resource.request();

        if (typeof content !== 'string') throw new Error('偏好文件不是文本。');

        preferences = normalizeTilePreferences(
          parseTableText(content).value,
          knownNumbers,
          favoriteNumbers,
          MAP_RECENT_TILES_LIMIT,
        );
      } else {
        let legacyRaw: unknown;

        if (isSafeProjectPath(MAP_RECENT_TILES_PATH) && (await this.hasProjectFile(MAP_RECENT_TILES_PATH))) {
          const resource = await this.context.requestResource(MAP_RECENT_TILES_PATH);
          const content = resource === null ? undefined : await resource.request();

          if (typeof content === 'string') legacyRaw = parseTableText(content).value;
        }

        preferences = migrateRecentTiles(legacyRaw, knownNumbers, MAP_RECENT_TILES_LIMIT);
      }

      if (token !== this.recentToken) return;

      this.preferenceCounts = new Map(preferences.frequent);
      this.publish({
        recentTiles: preferences.recent,
        favorites: preferences.favorites,
        frequentTiles: rankFrequentTiles(this.preferenceCounts, MAP_FREQUENT_LIMIT),
        recentStatus: MapImageStatus.Ready,
      });
    } catch {
      if (token !== this.recentToken) return;

      this.publish({ recentStatus: MapImageStatus.Error });
    }
  }

  /**
   * 把当前最近 / 最常 / 收藏写回偏好文件；失败静默降级，不影响绘制
   */
  async saveTilePreferences(): Promise<void> {
    const path = MAP_TILE_PREFS_PATH;

    if (!isSafeProjectPath(path)) return;

    const text = serializeTableText(
      serializeTilePreferences({
        recent: this.store.state.recentTiles,
        frequent: this.preferenceCounts,
        favorites: this.store.state.favorites ?? [],
      }),
      '',
    );

    try {
      if (await this.hasProjectFile(path)) {
        const resource = await this.context.requestResource(path);

        if (resource !== null) await resource.write(text);
        return;
      }

      await this.context.createResource(path, text);
    } catch {
      return;
    }
  }

  /**
   * 读左侧栏偏好：文件存在时归一化后发布，缺失 / 解析失败 / 字段非法一律静默回退默认值
   *
   * 读取失败只回退默认值，不发布 `error`、不进入错误态、不阻塞面板打开。
   * 本次会话生效页与要写回的偏好分开：记到的页面是「属性」但当前项目未注入属性能力时，
   * 视图落到地图页，而 `this.railPreferences.page` 保留文件里的原值，不在本次会话改写文件。
   */
  async loadRailPreferences(): Promise<void> {
    const token = ++this.railToken;
    const path = MAP_LAYOUT_PREFS_PATH;
    let preferences = normalizeRailPreferences(undefined);

    try {
      if (!isSafeProjectPath(path)) throw new Error('偏好文件路径非法。');

      if (await this.hasProjectFile(path)) {
        const resource = await this.context.requestResource(path);

        if (resource === null) throw new Error('偏好文件不可用。');

        const content = await resource.request();

        if (typeof content !== 'string') throw new Error('偏好文件不是文本。');

        preferences = normalizeRailPreferences(parseTableText(content).value);
      }
    } catch {
      preferences = normalizeRailPreferences(undefined);
    }

    if (token !== this.railToken) return;

    this.railPreferences = preferences;

    const propertiesUnavailable =
      this.capabilities.propertiesSchema === undefined || this.capabilities.readProperties === undefined;
    const page =
      preferences.page === MapRailPage.Properties && propertiesUnavailable ? MapRailPage.Maps : preferences.page;

    this.publish({ railWidth: preferences.width, railPage: page, railCollapsed: preferences.collapsed });
  }

  /**
   * 把当前左侧栏偏好写回文件；这是唯一的写盘点，写失败静默忽略
   *
   * 写入只经资源层（存在则 `resource.write`，不存在则 `createResource`），不直接触达文件系统；
   * `resource.write` 只是排进 04.3 的写缓冲，调用返回不等于立刻落盘。
   */
  async saveRailPreferences(): Promise<void> {
    const path = MAP_LAYOUT_PREFS_PATH;

    if (!isSafeProjectPath(path)) return;

    const text = serializeTableText(serializeRailPreferences(this.railPreferences), '');

    try {
      if (await this.hasProjectFile(path)) {
        const resource = await this.context.requestResource(path);

        if (resource !== null) await resource.write(text);
        return;
      }

      await this.context.createResource(path, text);
    } catch {
      return;
    }
  }

  /**
   * 预览左侧栏宽度：只改内存偏好与视图状态，绝不写盘
   *
   * 拖动过程中每帧都调用它，所以写文件只发生在 `MapPanel.saveRailPreferences`。
   * @param width 目标宽度（像素）；非有限数时保持当前值，有限数越界夹到 240–480
   */
  setRailWidth(width: number): void {
    if (!Number.isFinite(width)) return;

    const clamped = Math.min(MAP_RAIL_WIDTH_MAX, Math.max(MAP_RAIL_WIDTH_MIN, width));

    this.railPreferences = { ...this.railPreferences, width: clamped };
    this.publish({ railWidth: clamped });
  }

  /**
   * 切换左侧栏页面：同时把面板展开，并写回一次偏好
   *
   * 折叠态点任一入口即展开到该页（D-02）；切页是离散动作，写一次即可。
   * @param page 目标页面
   */
  setRailPage(page: MapRailPage): void {
    this.railPreferences = { ...this.railPreferences, page, collapsed: false };
    this.publish({ railPage: page, railCollapsed: false });
    void this.saveRailPreferences();

    if (page === MapRailPage.Properties) void this.openPropertiesPage();
  }

  /**
   * 折叠 / 展开左侧栏：改偏好与视图状态后写回一次
   * @param collapsed 为 true 时折叠
   */
  setRailCollapsed(collapsed: boolean): void {
    this.railPreferences = { ...this.railPreferences, collapsed };
    this.publish({ railCollapsed: collapsed });
    void this.saveRailPreferences();
  }

  /**
   * 记录一次落笔使用：同时更新「最近」与「最常」的次数并写盘；Tileset 分类组的编号直接忽略
   *
   * 次数表就在这里自增，`frequentTiles` 只是它排序后的展示结果；不置脏、不进撤销。
   * @param number 本次落笔的主图块编号
   */
  private recordTileUse(number: number): void {
    if (!this.collectRecentNumbers().has(number)) return;

    this.preferenceCounts.set(number, (this.preferenceCounts.get(number) ?? 0) + 1);
    this.recentToken += 1;
    this.publish({
      recentTiles: updateRecentTiles(this.store.state.recentTiles, number, MAP_RECENT_TILES_LIMIT),
      frequentTiles: rankFrequentTiles(this.preferenceCounts, MAP_FREQUENT_LIMIT),
    });
    void this.saveTilePreferences();
  }

  /**
   * 清空最近使用与最常使用并写回文件；收藏不动，该动作不可撤销
   */
  async clearRecentTiles(): Promise<void> {
    this.recentToken += 1;
    this.preferenceCounts.clear();
    this.publish({ recentTiles: [], frequentTiles: [] });
    await this.saveTilePreferences();
  }

  /**
   * 选中擦除或某个收藏位：`0` 表示擦除，`1..9` 对应第 1..9 个收藏格
   *
   * 空位与擦除都发布空选择；只改视图状态，不置脏、不登记撤销。
   * @param index 0..9 的收藏位索引
   */
  selectFavoriteSlot(index: number): void {
    const favorites = this.store.state.favorites ?? [];
    const number = index === 0 ? 0 : (favorites[index - 1] ?? 0);

    this.paletteSelection =
      number > 0
        ? {
            kind: MapPaletteKind.Tiles,
            pattern: { width: 1, height: 1, tiles: [number] },
            primaryTileNumber: number,
          }
        : createEmptyPaletteSelection();
    this.publish({ paletteSelection: this.paletteSelection });
  }

  /**
   * 把收藏从一格挪到另一格并写回文件；索引由模型夹取，只改视图状态，不置脏、不登记撤销
   * @param from 起始槽位索引（0..8）
   * @param to 目标槽位索引（0..8）
   */
  reorderFavorites(from: number, to: number): void {
    this.publish({ favorites: reorderFavorite(this.store.state.favorites ?? [], from, to) });
    void this.saveTilePreferences();
  }

  /**
   * 右键收藏一个普通图块：只接受目录内且非 Tileset 的编号
   *
   * 已收藏的编号直接忽略；否则填入第一个空位，9 格全满时替换第 9 格。只改视图状态与偏好文件，
   * 不置脏、不登记撤销、不改变当前调色板选中。
   * @param number 要收藏的图块编号
   */
  addFavorite(number: number): void {
    if (!this.collectFavoriteNumbers().has(number)) return;

    const favorites = this.store.state.favorites ?? [];

    if (favorites.includes(number)) return;

    const slots = Array.from({ length: MAP_FAVORITE_SLOT_COUNT }, (_unused, slot) => favorites[slot] ?? 0);
    const emptyIndex = slots.indexOf(0);
    const index = emptyIndex < 0 ? MAP_FAVORITE_SLOT_COUNT - 1 : emptyIndex;

    slots[index] = number;
    this.publish({ favorites: slots });
    void this.saveTilePreferences();
  }

  /**
   * 设定当前调色板选中；选择「空」时图案固定为 1×1 全 0
   *
   * 只改视图状态：不动文档、不置脏、不登记撤销。
   * @param selection 调色板交上来的选中
   */
  selectPalette(selection: IMapPaletteSelection): void {
    this.paletteSelection = selection.kind === MapPaletteKind.Empty ? createEmptyPaletteSelection() : selection;
    this.publish({ paletteSelection: this.paletteSelection });
  }

  /**
   * 「图块加载失败」的重试入口：重读全部图块图片字节并重新发布两张地址表
   *
   * 重读是主体，版本号（`tileImageSourcesVersion` / `paletteVersion`）在刷新入口内部随发布一起递增。
   * 不改文档、不置脏、不登记撤销。
   */
  reloadTileImages(): void {
    void this.refreshTileImageSources();
  }

  /**
   * 记录高于当前层的图层不透明度并刷新渲染；不置脏、不进撤销
   * @param value 新的不透明度，超出 0..1 时夹取
   */
  setAboveLayerOpacity(value: number): void {
    this.publish({ aboveLayerOpacity: Math.min(1, Math.max(0, value)) });
  }

  /**
   * 记录缩放倍率并发布；超出允许区间时夹取，只改视图状态，不置脏、不进撤销
   * @param value 新缩放倍率
   */
  setZoom(value: number): void {
    if (!Number.isFinite(value)) return;

    this.publish({ zoom: Math.min(MAP_ZOOM_MAX, Math.max(MAP_ZOOM_MIN, value)) });
  }

  /**
   * 切换底部页签；只改视图状态，不置脏、不进撤销
   * @param tab 目标页签
   */
  setBottomTab(tab: MapBottomTab): void {
    this.publish({ bottomTab: tab });
  }

  /**
   * 选择右侧素材分类；只改视图状态，不置脏、不进撤销，也不碰当前调色板选择
   * @param category 目标分类
   */
  selectCategory(category: MapTileCategory): void {
    this.publish({ activeCategory: category });
  }

  /**
   * 开关素材区的帧数角标；只改视图状态，不置脏、不进撤销
   * @param value 为 true 时显示
   */
  toggleFrameCount(value: boolean): void {
    this.publish({ showFrameCount: value });
  }

  /**
   * 按当前文档、当前层与开关重算只读通行度标记；关闭时发布空数组
   *
   * 标记由面板算好再交给渲染模型消费；本方法只改视图状态，不置脏、不进撤销。
   */
  private refreshPassMarks(): void {
    const document = this.document;
    const layerId = this.currentLayerId;

    if (!this.store.state.passabilityVisible || document === undefined || layerId === undefined) {
      this.publish({ passMarks: [] });
      return;
    }

    const index: Map<number, IMapTileEntry> = new Map();

    for (const group of document.tileGroups) {
      for (const tile of group.tiles) index.set(tile.number, tile);
    }

    this.publish({ passMarks: computePassabilityMarks(document, layerId, index) });
  }

  /**
   * 按图层标识找当前打开文档里的图层
   * @param layerId 图层标识
   * @returns 找到的图层；没有文档或图层不存在时为 undefined
   */
  private findLayer(layerId: string): IMapLayer | undefined {
    return this.document?.layers.find((layer) => layer.id === layerId);
  }

  /**
   * 把一块区域复制进面板内部剪贴板；不置脏、不进撤销
   * @param rect 要复制的矩形（格子），越界部分由模型层裁剪
   */
  copyRegion(rect: IMapRect): void {
    const layerId = this.currentLayerId;
    const document = this.document;

    if (document === undefined || layerId === undefined) return;

    const layer = this.findLayer(layerId);

    if (layer === undefined) return;

    const clipboard = copyMapRegion(layer.cells, rect, { width: document.width, height: document.height });
    const single = clipboard.width === 1 && clipboard.height === 1;
    const notice = single ? '已复制 1 格' : `已复制区域（${clipboard.width} × ${clipboard.height}）`;

    this.publish({ clipboard, notice });
  }

  /**
   * 以给定格为左上角粘贴内部剪贴板；越界格裁剪，整次粘贴只登记一条撤销
   * @param position 粘贴位置的左上角格子
   */
  pasteAt(position: IMapCellPosition): void {
    const clipboard = this.store.state.clipboard;
    const layerId = this.currentLayerId;
    const document = this.document;

    if (document === undefined || layerId === undefined || clipboard === undefined) {
      this.publish({ notice: '没有可粘贴的内容' });
      return;
    }

    const result = buildPasteWrites(clipboard, position, { width: document.width, height: document.height });

    if (result.writes.length === 0) {
      this.publish({ notice: '没有可粘贴的内容' });
      return;
    }

    this.commitCells(layerId, result.writes);

    const pasted = `已粘贴区域（${clipboard.width} × ${clipboard.height}）`;

    this.publish({ notice: result.clipped > 0 ? `${pasted}；超出地图的 ${result.clipped} 格已裁剪` : pasted });
  }

  /**
   * 清空一块区域；整次清空只登记一条撤销
   * @param rect 要清空的矩形（格子），越界部分由模型层裁剪
   */
  clearRegion(rect: IMapRect): void {
    const layerId = this.currentLayerId;
    const document = this.document;

    if (document === undefined || layerId === undefined) return;

    const writes = buildClearWrites(rect, { width: document.width, height: document.height });

    this.commitCells(layerId, writes);
    this.publish({ notice: '已清空选区' });
  }

  /**
   * 按格设置视口左上角：夹取到「文档尺寸 − 视口格数」；大地图期间视口恒为 `(0, 0)`，直接忽略
   * @param left 视口左上角所在的格子横坐标
   * @param top 视口左上角所在的格子纵坐标
   */
  setViewport(left: number, top: number): void {
    if (this.store.state.bigMap) return;

    const document = this.document;

    if (document === undefined) return;

    const columns = this.store.state.viewportColumns ?? MAP_VIEWPORT_DEFAULT_COLUMNS;
    const rows = this.store.state.viewportRows ?? MAP_VIEWPORT_DEFAULT_ROWS;
    const maxLeft = Math.max(0, document.width - columns);
    const maxTop = Math.max(0, document.height - rows);

    this.publish({
      viewport: {
        left: Math.min(maxLeft, Math.max(0, Math.floor(left))),
        top: Math.min(maxTop, Math.max(0, Math.floor(top))),
      },
    });
  }

  /**
   * 记录地图区宽 / 高（格数）并把当前视口左上角重新夹回合法范围
   *
   * 只改视图状态：不置脏、不进撤销、不写盘。非数时保留各自当前值。
   * @param columns 新的地图区横向格数
   * @param rows 新的地图区纵向格数
   */
  setViewportSize(columns: number, rows: number): void {
    const state = this.store.state;
    const nextColumns = Number.isFinite(columns)
      ? Math.min(MAP_VIEWPORT_MAX_COUNT, Math.max(MAP_VIEWPORT_MIN_COUNT, Math.floor(columns)))
      : (state.viewportColumns ?? MAP_VIEWPORT_DEFAULT_COLUMNS);
    const nextRows = Number.isFinite(rows)
      ? Math.min(MAP_VIEWPORT_MAX_COUNT, Math.max(MAP_VIEWPORT_MIN_COUNT, Math.floor(rows)))
      : (state.viewportRows ?? MAP_VIEWPORT_DEFAULT_ROWS);

    this.publish({ viewportColumns: nextColumns, viewportRows: nextRows });
    this.setViewport(this.store.state.viewport.left, this.store.state.viewport.top);
  }

  /**
   * 切换当前图层：取消进行中的笔画、清除框选与预览，保留剪贴板与调色板选择
   * @param layerId 目标图层标识
   */
  selectLayer(layerId: string): void {
    if (this.findLayer(layerId) === undefined) return;

    this.currentLayerId = layerId;
    this.publish({ currentLayerId: layerId, selection: undefined, preview: undefined, hover: undefined });
    this.refreshPassMarks();
  }

  /**
   * 开关只读通行度叠加层；只改视图状态，不置脏、不进撤销
   * @param value 为 true 时显示
   */
  setPassabilityVisible(value: boolean): void {
    this.publish({ passabilityVisible: value });
    this.refreshPassMarks();
  }

  /**
   * 开关大地图：进入前记住视口并把视口钉到原点，退出时还原；只改视图状态，不置脏、不进撤销
   * @param value 为 true 时进入大地图
   */
  setBigMap(value: boolean): void {
    if (this.store.state.bigMap === value) return;

    if (value) {
      this.preBigMapViewport = this.store.state.viewport;
      this.publish({ bigMap: true, viewport: { left: 0, top: 0 } });
      return;
    }

    const viewport = this.preBigMapViewport ?? { left: 0, top: 0 };

    this.preBigMapViewport = undefined;
    this.publish({ bigMap: false, viewport });
  }

  /**
   * 开关「隐藏更低层」：只改视图状态，不置脏、不进撤销、不写偏好文件
   * @param value 为 true 时不再绘制当前层以下的图层
   */
  setHideLowerLayers(value: boolean): void {
    this.publish({ hideLowerLayers: value });
  }

  render(): FC {
    return this.component;
  }

  setMap(target: IMapPanelTarget): void {
    this.targetMapId = target.mapId;
    void this.openMap(target.mapId);
  }

  /**
   * 读取宿主的地图清单；失败只影响清单，不丢已经打开的地图
   *
   * 缺失文件的地图 id 一并发布到 `missingMapIds`：列表照常显示其余地图，缺失报告由视图渲染。
   */
  async loadSummaries(): Promise<void> {
    const token = ++this.listToken;

    this.publish({ status: MapPanelStatus.ListLoading, listError: undefined, error: undefined });

    try {
      const result = await this.capabilities.listMaps();

      if (token !== this.listToken) return;

      const noMaps = result.summaries.length === 0 && result.missingIds.length === 0;

      this.publish({
        status: noMaps ? MapPanelStatus.NoMaps : this.restingStatus(),
        summaries: result.summaries,
        missingMapIds: result.missingIds,
        listError: undefined,
      });
    } catch (error) {
      if (token !== this.listToken) return;

      this.publish({ status: MapPanelStatus.ListError, listError: toErrorMessage(error) });
    }
  }

  /**
   * 真正执行一次清单写回：只在本次写回仍是最新一次时发布成功 / 失败状态
   * @param summaries 这次要写回的整份清单
   * @param token 这次写回的令牌
   * @returns 写回成功时为 true；宿主报错时为 false
   */
  private async writeMapList(summaries: readonly IMapSummary[], token: number): Promise<boolean> {
    try {
      await this.capabilities.saveMapList!(summaries);
    } catch (error) {
      if (token === this.mapListWriteToken) {
        this.pendingMapList = summaries;
        this.publish({ error: toErrorMessage(error), pendingMapList: summaries });
      }

      return false;
    }

    if (token === this.mapListWriteToken) {
      this.pendingMapList = undefined;
      this.publish({ error: undefined, pendingMapList: undefined });
    }

    return true;
  }

  /**
   * 列表写回的唯一入口：先乐观更新清单，再把这次写回串到写链之后
   *
   * 能力缺失时直接返回 false，不发布错误、不改状态。全程不碰文档 / 基线 / 未保存标记 / 撤销栈，
   * 也绝不调用 `saveMapData`。串行写链保证快速连续排序按序落盘；只有最新一次写回负责发布状态。
   * @param summaries 要写回的整份清单
   * @returns 这次写回成功时为 true；能力缺失或宿主报错时为 false
   */
  persistMapList(summaries: readonly IMapSummary[]): Promise<boolean> {
    if (this.capabilities.saveMapList === undefined) return Promise.resolve(false);

    this.pendingMapList = undefined;
    this.publish({ summaries, pendingMapList: undefined });

    const token = ++this.mapListWriteToken;
    const run = this.mapListWriteChain.then(() => this.writeMapList(summaries, token));

    this.mapListWriteChain = run.then(
      () => undefined,
      () => undefined,
    );

    return run;
  }

  /**
   * 调整地图顺序：用 `moveItem` 重排清单并经 `persistMapList` 写回
   *
   * 顺序未变（原地移动或返回同一引用）时不写盘；只写清单，不改当前文档、不置脏、不登记撤销。
   * @param from 起始下标
   * @param to 目标下标
   */
  reorderMaps(from: number, to: number): void {
    const summaries = this.store.state.summaries;
    const next = moveItem(summaries, from, to);

    if (next === summaries) return;

    void this.persistMapList(next);
  }

  /**
   * 地图改名：改写地图文件顶层的 `title`，`id`（`floorId`）不变
   *
   * 先按现有清单的标题做空值与重名校验，失败返回行内错误文案、不改任何状态。
   * 成功先乐观更新内存清单、打开中的文档标题与数据基线，再异步落盘；落盘失败由
   * `MapPanel.persistMapTitle` 把清单与文档标题恢复成旧值并写提示行，返回 null 时界面不立刻回退。
   * 这条路径不再改写清单（清单只存 id），也不进撤销栈。
   * @param mapId 要改名的地图标识
   * @param name 用户输入的新标题
   * @returns 校验失败时的错误文案；成功时为 null
   */
  renameMap(mapId: string, name: string): string | null {
    const summaries = this.store.state.summaries;
    const target = summaries.find((summary) => summary.id === mapId);

    if (target === undefined) return '地图不存在。';

    const trimmed = name.trim();
    const otherNames = summaries.filter((summary) => summary.id !== mapId).map((summary) => summary.title);
    const nameError = validateMapName(trimmed, otherNames);

    if (nameError !== null) return nameError;

    if (this.capabilities.saveMapTitle === undefined) return '当前项目不支持重命名地图。';

    const previousTitle = target.title;
    const nextSummaries = summaries.map((summary) => (summary.id === mapId ? { ...summary, title: trimmed } : summary));
    const document = this.document;

    if (document === undefined || document.id !== mapId) {
      this.publish({ summaries: nextSummaries });
      void this.persistMapTitle(mapId, trimmed, previousTitle, undefined);
      return null;
    }

    const previousOpenedTitle = document.title;
    const next: IMapDocument = { ...document, title: trimmed };

    this.document = next;
    if (this.dataBaseline !== undefined) this.dataBaseline = { ...this.dataBaseline, title: trimmed };
    this.publish({ summaries: nextSummaries, document: next, unsaved: this.computeUnsaved() });
    void this.persistMapTitle(mapId, trimmed, previousTitle, previousOpenedTitle);
    return null;
  }

  /**
   * 列表改名后的异步落盘：调用宿主只改地图文件顶层的 `title`
   *
   * 失败时把内存清单与打开中的文档标题恢复成旧值，并通过提示行报错；
   * 不会回写清单，也不会调用 `saveMapData`。
   * @param mapId 要改名的地图标识
   * @param title 新标题
   * @param previousTitle 清单里的旧标题
   * @param previousOpenedTitle 打开中的文档的旧标题；该地图没打开时为 undefined
   * @returns 落盘成功时为 true；宿主报错或能力缺失时为 false
   */
  async persistMapTitle(
    mapId: string,
    title: string,
    previousTitle: string,
    previousOpenedTitle: string | undefined,
  ): Promise<boolean> {
    const saveMapTitle = this.capabilities.saveMapTitle;

    if (saveMapTitle === undefined) return false;

    try {
      await saveMapTitle(mapId, title);
      return true;
    } catch (error) {
      const summaries = this.store.state.summaries.map((summary) =>
        summary.id === mapId ? { ...summary, title: previousTitle } : summary,
      );
      const document = this.document;
      let restored: IMapDocument | undefined;

      if (document !== undefined && document.id === mapId && previousOpenedTitle !== undefined) {
        restored = { ...document, title: previousOpenedTitle };
        this.document = restored;
        if (this.dataBaseline !== undefined) this.dataBaseline = { ...this.dataBaseline, title: previousOpenedTitle };
      }

      const unsaved = this.computeUnsaved();

      this.publish({
        summaries,
        error: toErrorMessage(error),
        unsaved,
        ...(restored === undefined ? {} : { document: restored }),
      });
      return false;
    }
  }

  /**
   * 提示行「重试」的唯一入口：优先重试挂起的列表写回，否则保存地图数据
   *
   * 列表写回失败不能被导向保存地图数据；这是列表域失败后唯一可用的重试路径。
   */
  retryLastFailure(): void {
    const pending = this.pendingMapList;

    if (pending !== undefined) {
      void this.persistMapList(pending);
      return;
    }

    void this.save();
  }

  /**
   * 打开删除确认弹窗：目标不在清单里直接返回；地图删除必须确认，不做直接删除
   * @param mapId 要删除的地图标识
   */
  requestDeleteMap(mapId: string): void {
    if (!this.store.state.summaries.some((summary) => summary.id === mapId)) return;

    this.publish({ dialog: MapDialogKind.Delete, deleteTargetId: mapId, deleteError: undefined });
  }

  /**
   * 关闭删除确认弹窗：删除进行中不允许关闭，避免把在途删除丢在半路
   */
  cancelDeleteMap(): void {
    if (this.store.state.deleting) return;

    this.publish({ dialog: MapDialogKind.None, deleteTargetId: undefined, deleting: false, deleteError: undefined });
  }

  /**
   * 执行删除：宿主删除成功后才清内存文档、关弹窗，最后按需打开相邻地图
   *
   * 删除当前地图时直接丢弃内存改动，绝不调用 `MapPanel.save`；删除非当前地图时不动当前文档。
   * 列表写回失败时错误留在提示行与待重试快照里，随后的 `MapPanel.openMap` 不会清掉它。
   */
  async confirmDeleteMap(): Promise<void> {
    const deleteMap = this.capabilities.deleteMap;
    const state = this.store.state;

    if (state.deleting || deleteMap === undefined) return;

    const mapId = state.deleteTargetId;

    if (mapId === undefined) return;

    const summaries = state.summaries;
    const index = summaries.findIndex((summary) => summary.id === mapId);

    if (index === -1) return;

    this.publish({ deleting: true, deleteError: undefined, error: undefined });

    try {
      await deleteMap(mapId);
    } catch (error) {
      this.publish({ deleting: false, deleteError: toErrorMessage(error) });
      return;
    }

    const wasCurrent = this.document?.id === mapId;
    const next = summaries.filter((summary) => summary.id !== mapId);
    const neighbor = next[index] ?? next[index - 1];

    await this.persistMapList(next);

    if (wasCurrent) {
      this.document = undefined;
      this.dataBaseline = undefined;
      this.currentLayerId = undefined;
      this.handledChanges.clear();
      this.resetProperties();
      this.reportVisiblePaths();
      this.publish({
        status: neighbor === undefined ? MapPanelStatus.NoMaps : MapPanelStatus.NotOpened,
        document: undefined,
        currentLayerId: undefined,
        unsaved: false,
        notice: undefined,
      });
    }

    this.publish({ dialog: MapDialogKind.None, deleteTargetId: undefined, deleting: false, deleteError: undefined });

    if (wasCurrent && neighbor !== undefined) await this.openMap(neighbor.id);
  }

  /**
   * 读取并打开一张地图；渲染模型留给视图现算
   *
   * 换目标前先问外壳「这张图是不是已经开在别的标签里」，是就跳过去，避免同一张图出现两个编辑者（D-01(b)）。
   * 换图前先保存：保存失败就停在原地图，当前地图与改动都保留。每次继续都递增请求序号，晚到的旧结果直接丢弃；
   * 切换地图成功后在撤销栈上留一条屏障，避免上一张图的撤销记录作用到新图上。
   * @param mapId 地图标识
   */
  async openMap(mapId: string): Promise<void> {
    if (this.capabilities.resolveMapFilePath !== undefined) {
      const path = this.capabilities.resolveMapFilePath(mapId);

      if (path !== null && path !== '' && this.context.focusResourceTab(path)) return;
    }

    const previousMapId = this.document?.id;

    if (mapId === previousMapId) return;

    if (this.isDirty() && !(await this.save())) return;

    const token = ++this.loadToken;

    this.targetMapId = mapId;

    this.document = undefined;
    this.reportVisiblePaths();
    this.currentLayerId = undefined;
    this.dataBaseline = undefined;
    this.preBigMapViewport = undefined;
    this.handledChanges.clear();
    this.resetProperties();
    this.publish({
      status: MapPanelStatus.Loading,
      document: undefined,
      currentLayerId: undefined,
      selection: undefined,
      preview: undefined,
      hover: undefined,
      unsaved: false,
      ...(this.pendingMapList === undefined ? { error: undefined } : {}),
      notice: undefined,
      pendingConflict: undefined,
    });

    try {
      const document = await this.capabilities.openMap(mapId);

      if (token !== this.loadToken) return;

      if (!isMapDocumentValid(document)) {
        this.reportVisiblePaths();
        this.publish({ status: MapPanelStatus.Error, error: '地图数据不完整，无法打开。' });
        return;
      }

      const normalized = normalizeLayerOrder(document);

      if (normalized.hadMismatch) console.warn('motajs:map:zIndex-mismatch', document.id);

      const next = normalized.document;

      this.document = next;
      this.currentLayerId = next.layers[0]?.id;
      this.reportVisiblePaths();
      this.paletteSelection = selectFirstTile(next);
      this.captureBaseline();
      this.publish({
        status: MapPanelStatus.Ready,
        document: next,
        currentLayerId: this.currentLayerId,
        paletteSelection: this.paletteSelection,
        viewport: { left: 0, top: 0 },
        selection: undefined,
        preview: undefined,
        hover: undefined,
        unsaved: false,
        ...(this.pendingMapList === undefined ? { error: undefined } : {}),
        notice: undefined,
      });
      this.refreshPassMarks();
      void this.openPropertiesPage();
      void this.loadTilePreferences();
      await this.refreshTileImageSources();

      if (previousMapId !== undefined && previousMapId !== mapId) {
        this.registerBarrier({ action: MapBarrierAction.Switch, mapId });
      }
    } catch (error) {
      if (token !== this.loadToken) return;

      this.reportVisiblePaths();
      this.publish({ status: MapPanelStatus.Error, error: toErrorMessage(error) });
    }
  }

  /**
   * 把当前文档与属性表记成「已保存基线」；刚打开或刚刷新成功时调用
   *
   * 没有这一步，`isMapDataDirty` 会把「没有基线」当成有改动，用户什么都没做就被判成未保存。
   */
  captureBaseline(): void {
    const document = this.document;

    this.dataBaseline = document === undefined ? undefined : { ...document };
    this.propertiesBaseline = { ...this.properties };
  }

  /**
   * 按基线重新计算「未保存」并发布；撤销 / 重做 / 保存后都要重算，不能只清标志
   */
  refreshUnsaved(): void {
    this.publish({ unsaved: this.computeUnsaved() });
  }

  /**
   * 是否存在尚未保存的改动；每次都按基线现算，避免布尔标志与内容脱节
   * @returns 有改动时为 true
   */
  isDirty(): boolean {
    this.refreshUnsaved();
    return this.store.state.unsaved;
  }

  /**
   * 在撤销栈上登记一条不可撤销的屏障；撤销碰到即停，由装配方提示「无法撤销」
   * @param data 屏障对应的动作与地图标识
   */
  registerBarrier(data: IMapBarrierData): void {
    this.context.addUndoContext(this, { type: MapUndoType.Barrier, data, barrier: true });
  }

  /**
   * 把一笔写入合并成净变化后落到当前文档，并登记一条撤销记录
   *
   * 图块目录里一个图块都没有时直接返回：不落笔、不置脏、不登记撤销。
   * @param layerId 目标图层标识
   * @param writes 这一笔依次落下的写入
   */
  commitCells(layerId: string, writes: readonly IPaintWrite[]): void {
    const document = this.document;

    if (document === undefined) return;
    if (isTileCatalogEmpty(document)) return;

    const layer = document.layers.find((item) => item.id === layerId);

    if (layer === undefined) return;

    const changes = collectNetCellChanges(layer.cells, writes);

    if (changes.length === 0) return;

    const next = applyCellChanges(document, layerId, changes);
    const selection = this.paletteSelection;
    const recordsRecent = selection.kind !== MapPaletteKind.Empty && selection.primaryTileNumber > 0;

    this.document = next;
    this.context.addUndoContext(this, {
      type: MapUndoType.Cells,
      data: { mapId: next.id, layerId, changes },
    });
    this.publish({
      document: next,
      unsaved: this.computeUnsaved(),
      notice: undefined,
      error: undefined,
    });
    this.refreshPassMarks();

    if (recordsRecent) this.recordTileUse(selection.primaryTileNumber);
  }

  /**
   * 读取整份地图属性表并构建属性表单的行树
   *
   * 宿主没有注入属性 schema 或没有注入读取能力时保持「尚未读取」，不发任何请求；schema 先剥掉
   * 外部编辑器标记再交给表单引擎，避免出现点不动的「编辑」按钮。读取失败只落错误态，不动地图。
   */
  async loadProperties(): Promise<void> {
    const document = this.document;
    const schema = this.capabilities.propertiesSchema;
    const readProperties = this.capabilities.readProperties;

    if (document === undefined || schema === undefined || readProperties === undefined) return;

    const token = ++this.propertiesToken;

    this.propertiesStatus = TablePanelStatus.Loading;
    this.propertiesError = undefined;
    this.propertyRows = [];
    this.publish({ propertiesStatus: TablePanelStatus.Loading, propertyRows: [], propertiesError: undefined });

    try {
      const properties = await readProperties(document.id);

      if (token !== this.propertiesToken) return;

      const stripped = stripExternalEditors(schema);
      const table = isPlainRecord(properties) ? properties : {};

      this.propertySchema = stripped;
      this.properties = table;
      this.propertiesBaseline = cloneProperties(table);
      this.propertyRows = [
        ...buildTableTree(MAP_TITLE_SCHEMA, { title: document.title }),
        ...buildTableTree(stripped, table),
      ];
      this.propertiesStatus = this.propertyRows.length === 0 ? TablePanelStatus.EmptySchema : TablePanelStatus.Ready;
      this.publish({
        propertiesStatus: this.propertiesStatus,
        propertyRows: this.propertyRows,
        propertiesError: undefined,
      });
      this.refreshUnsaved();
    } catch (error) {
      if (token !== this.propertiesToken) return;

      this.propertiesStatus = TablePanelStatus.Error;
      this.propertiesError = toErrorMessage(error);
      this.publish({
        propertiesStatus: this.propertiesStatus,
        propertyRows: [],
        propertiesError: this.propertiesError,
      });
    }
  }

  /**
   * 用当前属性表重建行树；字段提交、撤销 / 重做与放弃改动之后都要调用
   *
   * 标题行始终插在最前面，值取当前文档标题；其余行来自宿主属性表。
   */
  refreshPropertyRows(): void {
    const schema = this.propertySchema;
    const document = this.document;

    if (schema === undefined) {
      this.propertyRows = [];
      this.publish({ propertyRows: [] });
      return;
    }

    const titleRows = document === undefined ? [] : buildTableTree(MAP_TITLE_SCHEMA, { title: document.title });

    this.propertyRows = [...titleRows, ...buildTableTree(schema, this.properties)];

    if (this.propertiesStatus === TablePanelStatus.Ready || this.propertiesStatus === TablePanelStatus.EmptySchema) {
      this.propertiesStatus = this.propertyRows.length === 0 ? TablePanelStatus.EmptySchema : TablePanelStatus.Ready;
    }

    this.publish({ propertyRows: this.propertyRows, propertiesStatus: this.propertiesStatus });
  }

  /**
   * 提交一个属性字段：写进内存、记一条可逆撤销、重建行树并置「未保存」
   *
   * 路径经过 `setByFieldPath` 写入，落不进去（含危险段）或值与旧值相同时什么都不做。
   * @param path 字段路径段数组
   * @param value 新值
   */
  commitProperty(path: readonly (string | number)[], value: unknown): void {
    const document = this.document;

    if (document === undefined) return;

    if (path.length === 1 && path[0] === MAP_TITLE_FIELD_PATH[0]) {
      if (typeof value !== 'string') return;

      const title = value.trim();

      if (title.length === 0) return;
      if (title === document.title) return;

      const otherTitles = this.store.state.summaries
        .filter((summary) => summary.id !== document.id)
        .map((summary) => summary.title);

      if (validateMapName(title, otherTitles) !== null) return;

      const next: IMapDocument = { ...document, title };
      const summaries = this.store.state.summaries.map((summary) =>
        summary.id === document.id ? { ...summary, title } : summary,
      );

      this.document = next;
      this.context.addUndoContext(this, {
        type: MapUndoType.Property,
        data: {
          mapId: document.id,
          path: MAP_TITLE_FIELD_PATH,
          before: document.title,
          after: title,
        } satisfies IMapPropertyUndoData,
      });
      this.refreshPropertyRows();
      this.publish({ document: next, summaries, unsaved: this.computeUnsaved(), notice: undefined, error: undefined });
      return;
    }

    const previous = readPropertyValue(this.properties, path);
    const next = setByFieldPath(this.properties, toFieldPathText(path), value);
    const applied = readPropertyValue(next, path);

    if (isEqual(previous, value)) return;
    if (!isEqual(applied, value)) return;

    this.properties = next;
    this.context.addUndoContext(this, {
      type: MapUndoType.Property,
      data: { mapId: document.id, path, before: previous, after: value } satisfies IMapPropertyUndoData,
    });
    this.refreshPropertyRows();
    this.publish({ unsaved: this.computeUnsaved(), notice: undefined, error: undefined });
  }

  /**
   * 把整份属性表交给宿主；属性域不脏时不打扰宿主
   * @returns 属性域已保存（或本来就不脏）时为 true；没有文档或宿主没有保存能力时为 false
   */
  async saveProperties(): Promise<boolean> {
    const document = this.document;
    const saveMapProperties = this.capabilities.saveMapProperties;

    if (document === undefined || saveMapProperties === undefined) return false;
    if (!isMapPropertiesDirty(this.properties, this.propertiesBaseline)) return true;

    const snapshot = cloneProperties(this.properties);

    await saveMapProperties(document.id, snapshot);
    this.propertiesBaseline = snapshot;
    return true;
  }

  /**
   * 属性页按需读取：当前页是属性、且属性域尚未读取时读一次宿主
   *
   * 已读 / 读取中 / 失败都不重读，避免覆盖用户还没保存的字段改动；没有 schema 或读取能力时
   * `MapPanel.loadProperties` 自己会保持「尚未读取」。它不改当前页，切页由 `MapPanel.setRailPage` 负责。
   */
  async openPropertiesPage(): Promise<void> {
    if (this.store.state.railPage !== MapRailPage.Properties) return;
    if (this.propertiesStatus !== TablePanelStatus.NoTarget) return;

    await this.loadProperties();
  }

  /**
   * 手动保存有改动的域：数据域与属性域各自判断脏、各自取快照，任一块失败都保留对应脏标记
   *
   * 保存期间允许继续编辑；保存完成后按基线重算，所以期间的新改动仍然算脏。
   * @returns 全部保存成功时为 true；没有文档、正在保存或宿主报错时为 false
   */
  async save(): Promise<boolean> {
    if (this.store.state.saving) return false;

    const document = this.document;

    if (document === undefined) return false;

    const dataDirty = isMapDataDirty(document, this.dataBaseline);
    const propertiesDirty = isMapPropertiesDirty(this.properties, this.propertiesBaseline);

    if (!dataDirty && !propertiesDirty) {
      this.refreshUnsaved();
      return true;
    }

    const snapshot: IMapDocument = { ...document };

    this.publish({ saving: true, error: undefined, notice: undefined });

    try {
      if (dataDirty) {
        await this.capabilities.saveMapData({
          id: snapshot.id,
          title: snapshot.title,
          width: snapshot.width,
          height: snapshot.height,
          layers: snapshot.layers,
        });
        this.dataBaseline = snapshot;
      }

      if (propertiesDirty && !(await this.saveProperties())) {
        this.refreshUnsaved();
        this.publish({ error: '当前项目不支持保存地图属性。' });
        return false;
      }

      this.refreshUnsaved();
      this.publish({ notice: MAP_SAVED_MESSAGE, error: undefined });
      await this.refreshTileImageSources();
      return true;
    } catch (error) {
      this.refreshUnsaved();
      this.publish({ error: toErrorMessage(error) });
      return false;
    } finally {
      this.publish({ saving: false });
    }
  }

  async undo(context: IUndoContext<unknown>): Promise<void> {
    this.applyCellUndo(context, true);
    this.applyPropertyUndo(context, true);
    this.applyLayersUndo(context, true);
  }

  async redo(context: IUndoContext<unknown>): Promise<void> {
    this.applyCellUndo(context, false);
    this.applyPropertyUndo(context, false);
    this.applyLayersUndo(context, false);
  }

  async initialize(): Promise<void> {
    await this.loadRailPreferences();
    await this.openPropertiesPage();
  }

  async dispose(): Promise<void> {
    this.creating = false;
    this.imageSourceStore.dispose();
    this.document = undefined;
    this.currentLayerId = undefined;
    this.dataBaseline = undefined;
    this.resetProperties();
  }

  async onFocus(): Promise<void> {}

  async onBlur(): Promise<void> {}

  /**
   * 切入面板时重读清单；有未保存改动时不重读当前地图，避免覆盖内存改动
   */
  async onSwitchIn(): Promise<void> {
    await this.loadSummaries();

    const document = this.document;

    if (document === undefined) return;
    if (this.isDirty()) return;

    await this.refreshOpenedMap(document.id);
  }

  /**
   * 切走面板时把未落盘的改动写回宿主；失败时错误已经由 `publish({ error })` 显示在提示行
   */
  async onSwitchOut(): Promise<void> {
    await this.save();
  }

  async onUpdateResource(): Promise<void> {}

  /**
   * 资源层确认某个路径发生变化后，按三类已知路径各自处理；其它路径直接忽略
   *
   * 地图文件：不脏就重读文档并重置基线，脏就弹冲突；图块图片：只重建地址表，不动文档；
   * 偏好文件：重读最近使用 / 收藏；左侧栏偏好：重读宽度 / 页面 / 折叠。删除事件不预读文本内容。
   * 左侧栏偏好排在「没有打开地图就返回」之前，因此未打开地图时也能跟随外部变化。
   * @param identifier 资源统一标识符
   * @param kind 变化种类
   */
  async onResourceChange(identifier: IResourceIdentifier, kind: EditorFileChangeKind): Promise<void> {
    if (identifier === MAP_LAYOUT_PREFS_PATH) {
      await this.handleRailPreferencesChange(kind);
      return;
    }

    const document = this.document;

    if (document === undefined) return;
    if (await this.handleMapFileChange(identifier, kind)) return;

    if (this.isTileImagePath(identifier, document)) {
      await this.handleTileImageChange(identifier, kind);
      return;
    }

    if (identifier === MAP_TILE_PREFS_PATH) await this.handleTilePreferencesChange(kind);
  }

  /**
   * 判断某个路径是不是当前文档的图块图片：与刷新入口用同一份路径集合（空串跳过）
   * @param path 变化路径
   * @param document 当前地图文档
   * @returns 是当前文档某组的图片路径时为 true
   */
  private isTileImagePath(path: string, document: IMapDocument): boolean {
    for (const group of document.tileGroups) {
      if (group.imagePath.length === 0) continue;
      if (group.imagePath === path) return true;
    }

    return false;
  }

  /**
   * 判断这次变化是否已在同一摘要下处理过；没有处理过就记下摘要
   * @param path 变化路径
   * @param kind 变化种类
   * @param digest 本次变化的内容摘要
   * @returns 需要处理时为 true
   */
  private shouldHandleChange(path: string, kind: EditorFileChangeKind, digest: string): boolean {
    const value = `${kind}:${digest}`;

    if (this.handledChanges.get(path) === value) return false;

    this.handledChanges.set(path, value);
    return true;
  }

  /**
   * 给一段字节算一个廉价的摘要，用来识别「同一次变化」
   * @param bytes 图片字节；读不到时为 undefined
   * @returns 长度与滚动校验和拼成的摘要
   */
  private digestBytes(bytes: Uint8Array | undefined): string {
    if (bytes === undefined) return 'missing';

    let checksum = 0;

    for (let index = 0; index < bytes.length; index += 1) checksum = (checksum * 31 + bytes[index]) % 0x7fffffff;

    return `${bytes.length}:${checksum}`;
  }

  /**
   * 经资源层读取一个项目内文件的文本
   * @param path 文件的项目内相对路径
   * @returns 文本内容；路径非法、资源不存在、不是文本或读取失败时为 null
   */
  private async readText(path: string): Promise<string | null> {
    if (!isSafeProjectPath(path)) return null;

    try {
      const resource = await this.context.requestResource(path);

      if (resource === null) return null;

      const content = await resource.request();

      return typeof content === 'string' ? content : null;
    } catch {
      return null;
    }
  }

  /**
   * 处理「当前地图对应的宿主文件」发生变化；不是本图的文件返回 false
   * @param path 变化路径
   * @param kind 变化种类
   * @returns 这个路径属于本图时为 true（无论最终是否做了动作）
   */
  private async handleMapFileChange(path: string, kind: EditorFileChangeKind): Promise<boolean> {
    const document = this.document;

    if (document === undefined) return false;
    if (this.capabilities.resolveMapPath === undefined) return false;
    if (this.capabilities.resolveMapPath(path) !== document.id) return false;

    if (kind === EditorFileChangeKind.Delete) {
      if (!this.shouldHandleChange(path, kind, 'deleted')) return true;

      this.publish({ error: '地图文件已被外部删除。' });
      return true;
    }

    const text = await this.readText(path);

    if (text === null) return true;
    if (!this.shouldHandleChange(path, kind, text)) return true;

    if (this.isDirty()) {
      this.publish({ pendingConflict: { path, text } });
      return true;
    }

    await this.applyExternalMapDocument();
    return true;
  }

  /**
   * 处理图块图片变化：按字节摘要去重后重读全部图片，不动文档、不登记撤销
   * @param path 变化路径
   * @param kind 变化种类
   */
  private async handleTileImageChange(path: string, kind: EditorFileChangeKind): Promise<void> {
    const bytes = await this.readBytes(path);

    if (!this.shouldHandleChange(path, kind, this.digestBytes(bytes))) return;

    await this.refreshTileImageSources();
  }

  /**
   * 处理偏好文件变化：按文本摘要去重后重读最近使用 / 收藏；读取失败静默降级
   * @param kind 变化种类
   */
  private async handleTilePreferencesChange(kind: EditorFileChangeKind): Promise<void> {
    if (kind === EditorFileChangeKind.Delete) {
      if (!this.shouldHandleChange(MAP_TILE_PREFS_PATH, kind, 'deleted')) return;

      await this.loadTilePreferences();
      return;
    }

    const text = await this.readText(MAP_TILE_PREFS_PATH);

    if (text === null) return;
    if (!this.shouldHandleChange(MAP_TILE_PREFS_PATH, kind, text)) return;

    await this.loadTilePreferences();
  }

  /**
   * 处理左侧栏偏好文件变化：按文本摘要去重后重读；删除事件直接重读
   * @param kind 变化种类
   */
  private async handleRailPreferencesChange(kind: EditorFileChangeKind): Promise<void> {
    if (kind === EditorFileChangeKind.Delete) {
      if (!this.shouldHandleChange(MAP_LAYOUT_PREFS_PATH, kind, 'deleted')) return;

      await this.loadRailPreferences();
      return;
    }

    const text = await this.readText(MAP_LAYOUT_PREFS_PATH);

    if (text === null) return;
    if (!this.shouldHandleChange(MAP_LAYOUT_PREFS_PATH, kind, text)) return;

    await this.loadRailPreferences();
  }

  /**
   * 按宿主重读当前地图并重置基线；重读结果与内存内容完全相同时只更新基线（自写回声不重载）
   */
  private async applyExternalMapDocument(): Promise<void> {
    const document = this.document;

    if (document === undefined) return;

    const token = ++this.loadToken;

    try {
      const loaded = await this.capabilities.openMap(document.id);

      if (token !== this.loadToken) return;
      if (!isMapDocumentValid(loaded)) return;

      const normalized = normalizeLayerOrder(loaded);

      if (normalized.hadMismatch) console.warn('motajs:map:zIndex-mismatch', loaded.id);

      const next = normalized.document;

      if (isEqual(next, document)) {
        this.captureBaseline();
        this.publish({ unsaved: false });
        return;
      }

      this.document = next;
      this.currentLayerId = next.layers[0]?.id;
      this.captureBaseline();
      this.publish({
        status: MapPanelStatus.Ready,
        document: next,
        currentLayerId: this.currentLayerId,
        selection: undefined,
        preview: undefined,
        hover: undefined,
        unsaved: false,
        error: undefined,
      });
      this.refreshPassMarks();
      await this.refreshTileImageSources();
    } catch {
      return;
    }
  }

  /**
   * 外部变化冲突里选择「放弃我的改动并刷新」：按宿主重读当前地图，丢弃内存改动
   */
  private async discardExternalChange(): Promise<void> {
    this.publish({ pendingConflict: undefined });
    await this.applyExternalMapDocument();
  }

  /**
   * 外部变化冲突里选择「保留我的改动，下次保存覆盖」：只关掉弹窗，下次保存会写回内存版本
   */
  private keepExternalChange(): void {
    this.publish({ pendingConflict: undefined });
  }
}
