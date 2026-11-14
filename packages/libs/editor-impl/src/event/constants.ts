/** 面板类型标识，外壳注册与打开都按它找类型 */
export const EVENT_PANEL_TYPE_ID = 'event-editor';

/** 面板显示名，出现在空白标签的类型选择与标签标题回退里 */
export const EVENT_PANEL_NAME = '事件编辑器';

/** 内部事件 id 前缀；以它开头的事件不可新建、不可删除、触发器不可改 */
export const EVENT_INTERNAL_ID_PREFIX = '@internal';

/** 中立结构当前版本号，供将来迁移识别 */
export const EVENT_NEUTRAL_VERSION = 1;

/** 每级缩进的像素数，也用于水平拖拽吸附 */
export const EVENT_INDENT_STEP = 16;

/** 积木行最小高度（像素） */
export const EVENT_ROW_MIN_HEIGHT = 24;

/** 拖拽让位动画时长（毫秒） */
export const EVENT_DRAG_TRANSITION_MS = 120;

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

/** 内置积木分类的显示顺序 */
export const EVENT_BUILTIN_CATEGORIES = Object.freeze(['流程', '数据', '调用', '注释']);
