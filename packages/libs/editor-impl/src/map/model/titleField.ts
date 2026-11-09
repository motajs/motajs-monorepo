import { ITableSchemaNode } from '../../shared/schemaForm/types';

/** 属性页标题行的固定字段路径；`commitProperty` / `applyPropertyUndo` 用它区分「改标题」与「改属性表」 */
export const MAP_TITLE_FIELD_PATH: readonly (string | number)[] = Object.freeze(['title']);

/** 只有 `title` 字符串字段的 schema 片段；`loadProperties` 把它插到属性行树最前面 */
export const MAP_TITLE_SCHEMA: ITableSchemaNode = Object.freeze({
  type: 'object',
  properties: {
    title: { type: 'string', description: '地图标题' },
  },
  'x-order': ['title'],
});
