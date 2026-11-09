/** 面板类型标识，装配方引用它而不各写字符串 */
export const MAP_PANEL_TYPE_ID = 'map';

/** 一格在像素上的边长；仅用于地图文档没有声明格尺寸时的兜底 */
export const MAP_CELL_SIZE = 32;

/** 显示网格的基准格边长（像素）；画布 = 格数 × 它 × 缩放，与 `MAP_CELL_SIZE`（文档兜底）是两件事 */
export const MAP_DISPLAY_CELL_SIZE = 32;

/** 棋盘格背景单块的像素边长；整张画布按它切成两种颜色的方块 */
export const MAP_EMPTY_CHECKER_SIZE = 16;

/** 素材格 / 收藏格的显示边长（像素）；必须与 `map.css` 里 `.emap-material-cell` 与 `.emap-favorite-slot` 的 32px 同源，改这里就要同步改 CSS */
export const MAP_MATERIAL_CELL_SIZE = 32;

/** 素材区「显示帧数」角标的默认状态：默认打开；改它就要同步改 `mapPanel.test.tsx` 与 `mapView.material.test.tsx` 的默认断言（U-27） */
export const MAP_SHOW_FRAME_COUNT_DEFAULT = true;

/** 行列标尺的厚度（像素）；地图区宽度 = 画布宽 + 它，画布用它定位标尺与可视区，两处必须同源（D-43） */
export const MAP_RULER_SIZE = 20;

/** 新建地图的默认宽度（格子数） */
export const MAP_DEFAULT_WIDTH = 32;

/** 新建地图的默认高度（格子数） */
export const MAP_DEFAULT_HEIGHT = 32;

/** 宿主没有配置默认格宽时的兜底像素值；只用于缺省路径，不替代地图文档自带的格尺寸 */
export const MAP_DEFAULT_CELL_WIDTH = 32;

/** 宿主没有配置默认格高时的兜底像素值；与 `MAP_DEFAULT_CELL_WIDTH` 成对出现 */
export const MAP_DEFAULT_CELL_HEIGHT = 32;

/** 新建地图弹窗里地图 id 的默认值；它不是保留号，冲突时按普通冲突报错 */
export const MAP_ID_DEFAULT = 'MT0';

/** 地图 id 的最大字符数；超过即报错 */
export const MAP_ID_MAX_LENGTH = 64;

/** 地图 id 允许的字符集；不允许 `/`、`\`、`..`、空格与点开头 */
export const MAP_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

/** 最近使用图块的项目内约定文件路径 */
export const MAP_RECENT_TILES_PATH = '.editor/map-recent-tiles.json';

/** 最近使用文件的字段名 */
export const MAP_RECENT_TILES_KEY = 'tiles';

/** 最近使用条目的上限 */
export const MAP_RECENT_TILES_LIMIT = 24;

/** 大地图模式下格边长小于该值时，通行度改用红点 */
export const MAP_BIG_MAP_DOT_CELL = 16;

/** 大地图缩略里一格边长小于该值时不拆自动元件四块（各块不足 2px 看不出，图元数却会翻四倍）；`contain` 不受影响 */
export const MAP_BIG_MAP_AUTOTILE_CELL = 4;

/** 大地图模式一次最多构建的图元数 */
export const MAP_BIG_MAP_MAX_SPRITES = 12000;

/** 高于当前层的图层统一不透明度的默认值 */
export const MAP_ABOVE_LAYER_DEFAULT_OPACITY = 0.3;

/** 保存成功后提示行显示的文案 */
export const MAP_SAVED_MESSAGE = '已保存';

/** 撤销命中屏障时对用户显示的文案 */
export const MAP_UNDO_BLOCKED_MESSAGE = '无法撤销';

/** 上下文未覆盖时，地图视口的默认横向格数 */
export const MAP_VIEWPORT_DEFAULT_COLUMNS = 13;

/** 上下文未覆盖时，地图视口的默认纵向格数 */
export const MAP_VIEWPORT_DEFAULT_ROWS = 13;

/** 面板上「地图区宽 / 高」数字框允许的最小格数 */
export const MAP_VIEWPORT_MIN_COUNT = 1;

/** 面板上「地图区宽 / 高」数字框允许的最大格数 */
export const MAP_VIEWPORT_MAX_COUNT = 64;

/** 顶栏只读标签的前缀；完整格式为 `图格尺寸：{cellWidth}px * {cellHeight}px`，数字取自地图文档声明的格尺寸 */
export const MAP_CELL_SIZE_LABEL = '图格尺寸';

/** 允许的最小缩放倍率 */
export const MAP_ZOOM_MIN = 0.5;

/** 允许的最大缩放倍率 */
export const MAP_ZOOM_MAX = 2;

/** 上下文未覆盖时使用的缩放倍率 */
export const MAP_ZOOM_DEFAULT = 1;

/** 缩放滑块每动一格的步长 */
export const MAP_ZOOM_STEP = 0.05;

/** 右侧素材栏在缩放 1 时的基准宽度（像素）；只在量不到可用宽度时使用 */
export const MAP_PALETTE_BASE_WIDTH = 320;

/** 上下文未覆盖时使用的动画帧速（毫秒 / 帧） */
export const MAP_FRAME_SPEED_DEFAULT = 300;

/** 单个图块允许的最大帧数 */
export const MAP_FRAME_LIMIT = 255;

/** 大地图缩略纹理的边长上限（像素，超出即降采样） */
export const MAP_THUMBNAIL_MAX_SIZE = 512;

/** 图块偏好的项目内约定文件路径 */
export const MAP_TILE_PREFS_PATH = '.editor/map-tiles.json';

/** 偏好文件里「最近使用」的字段名 */
export const MAP_TILE_PREFS_RECENT_KEY = 'recent';

/** 偏好文件里「使用次数」的字段名 */
export const MAP_TILE_PREFS_FREQUENT_KEY = 'frequent';

/** 偏好文件里「收藏」的字段名 */
export const MAP_TILE_PREFS_FAVORITES_KEY = 'favorites';

/** 收藏格数；`1` 键固定为擦除，不占数组位 */
export const MAP_FAVORITE_SLOT_COUNT = 9;

/** 「最常使用」写盘时保留的条目上限 */
export const MAP_FREQUENT_LIMIT = 200;

/** 左侧栏偏好的项目内约定文件路径 */
export const MAP_LAYOUT_PREFS_PATH = '.editor/map-layout.json';

/** 左侧栏偏好文件里「面板宽度」的字段名 */
export const MAP_LAYOUT_PREFS_WIDTH_KEY = 'railWidth';

/** 左侧栏偏好文件里「当前选中页」的字段名 */
export const MAP_LAYOUT_PREFS_PAGE_KEY = 'railPage';

/** 左侧栏偏好文件里「是否折叠」的字段名 */
export const MAP_LAYOUT_PREFS_COLLAPSED_KEY = 'railCollapsed';

/** 左侧栏默认宽度（像素）；首次进入或偏好读取失败时使用 */
export const MAP_RAIL_WIDTH_DEFAULT = 320;

/** 左侧栏最小宽度（像素）；拖动与读取越界都夹到这里 */
export const MAP_RAIL_WIDTH_MIN = 240;

/** 左侧栏最大宽度（像素）；与旧属性抽屉最大宽度一致 */
export const MAP_RAIL_WIDTH_MAX = 480;

/** 通行度向上箭头的颜色 */
export const MAP_PASS_COLOR_UP = 0xe0523f;

/** 通行度向右箭头的颜色 */
export const MAP_PASS_COLOR_RIGHT = 0x2f6fed;

/** 通行度向下箭头的颜色 */
export const MAP_PASS_COLOR_DOWN = 0x2f9e44;

/** 通行度向左箭头的颜色 */
export const MAP_PASS_COLOR_LEFT = 0xb26bd8;

/** 通行度叠加层的纯黑蒙版色；先蒙版、再箭头，覆盖整个地图视口 */
export const MAP_PASS_OVERLAY_COLOR = 0x000000;

/** 通行度叠加层蒙版的不透明度；约 0.7，压暗底图但保留可读的图块轮廓 */
export const MAP_PASS_OVERLAY_ALPHA = 0.7;

/** 通行度箭头头部沿方向占的长度（像素）；32×32 格里四支箭头仍互不重叠，按用户口径比原来大约 2px */
export const MAP_PASS_ARROW_HEAD_LENGTH = 8;

/** 通行度箭头头部的一半宽度（像素）；整头宽 7px（原 5px），落在 7..8px 区间 */
export const MAP_PASS_ARROW_HEAD_HALF_WIDTH = 3.5;
