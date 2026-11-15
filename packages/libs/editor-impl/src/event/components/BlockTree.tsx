import { Checkbox } from 'antd';
import { ReactElement } from 'react';
import { EVENT_INDENT_STEP } from '../constants';
import {
  BlockParamKind,
  IBlockTreeProps,
  IEventBlockSchema,
  IEventFlattenedRow,
} from '../types';

// 积木树最小渲染：逐行渲染压平后的中立树，布尔参数用复选框，未注册块按原文只读兜底。
// 行与 schema 都由 props 传入，组件不读面板 store、也不在内部保存选中状态；记忆化交给已启用的 React Compiler。

/**
 * 从 schema 快照里按类型 id 查找积木说明书
 * @param schemas 全部 schema 快照
 * @param type 积木类型 id
 * @returns 对应 schema；未注册时为 null
 */
function findSchema(schemas: readonly IEventBlockSchema[], type: string): IEventBlockSchema | null {
  return schemas.find((schema) => schema.type === type) ?? null;
}

/**
 * 积木树根组件：按行渲染中立树，并把参数编辑与选中交回面板
 * @param props 可见行、schema 快照、选中路径与交互回调
 * @returns 积木树元素
 */
export function BlockTree(props: IBlockTreeProps): ReactElement {
  return (
    <div
      className="eevent-tree"
      data-test-id="event-block-tree"
      role="tree"
      aria-label="积木"
      style={{ flex: '1 1 auto', minHeight: 0, overflow: 'auto', padding: '8px 0' }}
    >
      {props.rows.length === 0 ? (
        <div className="eevent-tree-empty" data-test-id="event-block-tree-empty">
          这个事件还没有积木
        </div>
      ) : (
        props.rows.map((row: IEventFlattenedRow): ReactElement => {
          const schema = findSchema(props.schemas, row.node.type);

          if (schema === null) {
            return (
              <div
                key={row.path}
                className="eevent-block-row eevent-block-unknown"
                data-test-id={`event-block-row-${row.path}`}
                role="treeitem"
                aria-level={row.depth + 1}
                aria-selected={props.selectedPath === row.path}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  minHeight: 24,
                  paddingRight: 8,
                  paddingLeft: row.depth * EVENT_INDENT_STEP + 8,
                  borderLeft: '2px solid #d46b08',
                }}
                onClick={(): void => {
                  props.onSelectRow?.(row.path);
                }}
              >
                <span className="eevent-block-name" data-test-id={`event-block-unknown-${row.path}`}>
                  未知积木：{row.node.type}
                </span>
                <span className="eevent-block-note">未注册，内容按原文保留。</span>
              </div>
            );
          }

          return (
            <div
              key={row.path}
              className="eevent-block-row"
              data-test-id={`event-block-row-${row.path}`}
              role="treeitem"
              aria-level={row.depth + 1}
              aria-selected={props.selectedPath === row.path}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                minHeight: 24,
                paddingRight: 8,
                paddingLeft: row.depth * EVENT_INDENT_STEP + 8,
              }}
              onClick={(): void => {
                props.onSelectRow?.(row.path);
              }}
            >
              <span className="eevent-block-name">{schema.label}</span>
              {(schema.params ?? []).map((param): ReactElement | null => {
                if (param.kind !== BlockParamKind.Bool) return null;

                return (
                  <span key={param.id} className="eevent-block-param">
                    <Checkbox
                      checked={Boolean(row.node.params[param.id])}
                      data-test-id={`event-block-param-${row.path}-${param.id}`}
                      onChange={(event): void => {
                        props.onParamChange(row.path, param.id, event.target.checked);
                      }}
                    >
                      {param.label ?? param.id}
                    </Checkbox>
                  </span>
                );
              })}
            </div>
          );
        })
      )}
    </div>
  );
}
