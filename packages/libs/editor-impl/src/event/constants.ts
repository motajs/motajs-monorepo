import { BlockParamKind, EventPaletteDisplayMode } from './types';

/** 面板类型标识，外壳注册与打开都按它找类型 */
export const EVENT_PANEL_TYPE_ID = 'event-editor';

/** 折叠状态文件：`.editor` 下唯一的折叠记录文件（代码常量，绝不由事件 id 拼出） */
export const EVENT_FOLD_STATE_PATH = '.editor/event-fold.json';

/** 调色板偏好文件：Plan 10 使用，路径同样是代码常量 */
export const EVENT_PALETTE_PREFS_PATH = '.editor/event-palette.json';

/** 调色板显示模式默认值：完整显示；偏好文件缺失 / 损坏时回到它 */
export const EVENT_PALETTE_DISPLAY_DEFAULT = EventPaletteDisplayMode.Full;

/** 折叠文件里最多记录多少个事件；超出丢弃后续条目 */
export const EVENT_FOLD_MAX_EVENTS = 2000;

/** 单个事件最多记录多少条折叠路径；超出截断 */
export const EVENT_FOLD_MAX_PATHS_PER_EVENT = 5000;

/** 单条折叠路径的最大长度（字符）；超长路径直接丢弃 */
export const EVENT_FOLD_MAX_PATH_LENGTH = 512;

/** 面板显示名，出现在空白标签的类型选择与标签标题回退里 */
export const EVENT_PANEL_NAME = '事件编辑器';

/** 内部事件 id 前缀；以它开头的事件不可新建、不可删除、触发器不可改 */
export const EVENT_INTERNAL_ID_PREFIX = '@internal';

/** 中立结构当前版本号，供将来迁移识别 */
export const EVENT_NEUTRAL_VERSION = 2;

/** 每级缩进的像素数，也用于水平拖拽吸附（视觉缩进与吸附同值） */
export const EVENT_INDENT_STEP = 24;

/** 积木行最小高度（像素） */
export const EVENT_ROW_MIN_HEIGHT = 24;

/** 行号格宽度（像素）；行号必须渲染在行内部，不能做成独立列 */
export const EVENT_ROW_NUMBER_WIDTH = 28;

/** 行号字号（像素） */
export const EVENT_ROW_NUMBER_FONT_SIZE = 11;

/** 树内容区左内边距（像素）；插入线横向定位与深度吸附的新基准（原行首 8px 平移量 + 行号列宽） */
export const EVENT_TREE_CONTENT_INSET = 8 + EVENT_ROW_NUMBER_WIDTH;

/** 自动滚动的上下感应边缘宽度（像素） */
export const EVENT_AUTO_SCROLL_EDGE = 24;

/** 自动滚动每帧的像素数 */
export const EVENT_AUTO_SCROLL_STEP = 8;

/** 单个事件允许的最大块数，超出由规范化拒绝 */
export const EVENT_MAX_BLOCKS = 5000;

/** 中立结构文本的最大长度（字符），超出由解析拒绝 */
export const EVENT_MAX_TEXT_LENGTH = 2_000_000;

/** 中立树的最大嵌套深度，超出由规范化拒绝 */
export const EVENT_MAX_DEPTH = 200;

/** 粘贴允许的最大块数；与 EVENT_MAX_BLOCKS 同量级，超出即丢弃整次粘贴 */
export const EVENT_CLIPBOARD_MAX_BLOCKS = 5000;

/** 粘贴允许的最大嵌套深度；超出即丢弃整次粘贴 */
export const EVENT_CLIPBOARD_MAX_DEPTH = 200;

/** 内置积木分类的显示顺序 */
export const EVENT_BUILTIN_CATEGORIES = Object.freeze(['流程', '数据', '调用', '注释']);

/** 类型格最小宽度（像素） */
export const EVENT_TYPE_CELL_MIN_WIDTH = 96;

/** 插入行最小高度（像素） */
export const EVENT_SLOT_MIN_HEIGHT = 24;

/** 侧栏视图区宽度（像素）；唯一侧栏宽度，调色板与事件列表共用 */
export const EVENT_SIDEBAR_WIDTH = 220;

/** 侧栏视图区最小宽度（像素）；拖宽夹取用，CSS 不写 min-width */
export const EVENT_SIDEBAR_MIN_WIDTH = 180;

/** 侧栏视图区最大宽度（像素）；拖宽夹取用，与地图侧栏上限同值，CSS 不写 max-width */
export const EVENT_SIDEBAR_MAX_WIDTH = 480;

/** 侧栏活动栏宽度（像素） */
export const EVENT_ACTIVITY_BAR_WIDTH = 40;

/** 删除带右侧留白（像素），同时是叠加层右边距；命中判定与视觉共用这一个数字 */
export const EVENT_DELETE_ZONE_MARGIN = 24;

/** 积木调色板分组标题的字号（像素）；UAT G-06.1-12：24 偏大，20 更合适 */
export const EVENT_PALETTE_GROUP_FONT_SIZE = 20;

/** 积木调色板分组标题的行高（像素） */
export const EVENT_PALETTE_GROUP_HEIGHT = 32;

/**
 * 内置分类原字符串 → 分组底色类名；键是宿主注入的 `category` 标识本身，不是拿字符串冒充枚举。
 * 未登记的分类与「其他」由组件回落到兜底类，本表不含兜底键。
 */
export const EVENT_PALETTE_GROUP_CLASS: Readonly<Record<string, string>> = Object.freeze({
  流程: 'eevent-palette-group-flow',
  数据: 'eevent-palette-group-data',
  调用: 'eevent-palette-group-call',
  注释: 'eevent-palette-group-comment',
});

/** 单选选项数量阈值：不超过它用下拉，超过它改用专用对话框 */
export const EVENT_PARAM_SELECT_DIALOG_THRESHOLD = 20;

/** 地图选点棋盘格的单格边长（像素） */
export const EVENT_MAP_POINT_CELL_SIZE = 24;

/** 地图选点棋盘格的列数 */
export const EVENT_MAP_POINT_COLUMNS = 16;

/** 地图选点棋盘格的行数 */
export const EVENT_MAP_POINT_ROWS = 12;

/** 地图多点参数允许的最大点数；超出后点击不再追加 */
export const EVENT_MAP_POINT_MAX_POINTS = 64;

/** 参数宽度配置下限（像素） */
export const EVENT_PARAM_WIDTH_MIN = 40;

/** 参数宽度配置上限（像素） */
export const EVENT_PARAM_WIDTH_MAX = 600;

/** 单行输入与代码的缺省宽度（像素） */
export const EVENT_PARAM_TEXT_WIDTH_DEFAULT = 240;

/** 多行参数最高行数的缺省值 */
export const EVENT_PARAM_MAX_LINES_DEFAULT = 3;

/** 多行参数最高行数的下限 */
export const EVENT_PARAM_MAX_LINES_MIN = 1;

/** 多行参数最高行数的上限 */
export const EVENT_PARAM_MAX_LINES_MAX = 20;

/**
 * 各参数种类的默认控件宽度表，键以参数种类穷尽登记；新增种类必须同时补键。
 * 3 个不变参数（Text / Divider / LineBreak）不占宽度，保留键并记 0。
 * BlockParamKind.Text: 0
 * BlockParamKind.Divider: 0
 * BlockParamKind.LineBreak: 0
 * BlockParamKind.Input: 240
 * BlockParamKind.MultiLineInput: 240
 * BlockParamKind.Code: 240
 * BlockParamKind.MultiLineCode: 240
 * BlockParamKind.Checkbox: 40
 * BlockParamKind.Color: 240
 * BlockParamKind.Select: 240
 * BlockParamKind.MultiSelect: 160
 * BlockParamKind.SubBlock: 0
 * BlockParamKind.Point: 96
 * BlockParamKind.MultiPoint: 96
 */
export const EVENT_PARAM_DEFAULT_WIDTH: Readonly<Record<BlockParamKind, number>> = Object.freeze({
  [BlockParamKind.Text]: 0,
  [BlockParamKind.Divider]: 0,
  [BlockParamKind.LineBreak]: 0,
  [BlockParamKind.Input]: 240,
  [BlockParamKind.MultiLineInput]: 240,
  [BlockParamKind.Code]: 240,
  [BlockParamKind.MultiLineCode]: 240,
  [BlockParamKind.Checkbox]: 40,
  [BlockParamKind.Color]: 240,
  [BlockParamKind.Select]: 240,
  [BlockParamKind.MultiSelect]: 160,
  [BlockParamKind.SubBlock]: 0,
  [BlockParamKind.Point]: 96,
  [BlockParamKind.MultiPoint]: 96,
});
