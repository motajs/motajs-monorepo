/** 面板类型标识，外壳注册与打开都按它找类型 */
export const CODE_PANEL_TYPE_ID = 'code';

/** 面板显示名，出现在空白标签的类型选择与资源管理器候选里 */
export const CODE_PANEL_NAME = '代码编辑器';

/** 默认可打开扩展名集合（小写、不带点） */
export const DEFAULT_CODE_EXTENSIONS = Object.freeze(['ts', 'tsx', 'js', 'jsx', 'json', 'jsonc']);

/** 扩展名到 Monaco 语言 id 的默认映射 */
export const DEFAULT_CODE_LANGUAGE_MAP = Object.freeze({
  ts: 'typescript',
  tsx: 'typescript',
  js: 'javascript',
  jsx: 'javascript',
  json: 'json',
  jsonc: 'json',
});

/** 本面板发布语法 marker 的 owner 名，清理时按它定位 */
export const CODE_MARKER_OWNER = 'motajs-code';

/** 编辑器默认字号 */
export const CODE_DEFAULT_FONT_SIZE = 14;

/** 编辑器允许的最小字号 */
export const CODE_FONT_SIZE_MIN = 10;

/** 编辑器允许的最大字号 */
export const CODE_FONT_SIZE_MAX = 32;
