import { Button } from 'antd';
import { ReactElement, useState } from 'react';
import {
  EventSearchAnchorKind,
  IBlockTreeProps,
  IEventBlockSchema,
  IEventFlattenedRow,
} from '../types';
import { BlockRow } from './BlockRow';

// 积木树：唯一滚动容器，按压平行逐行渲染 BlockRow；折叠集合只属于视图，不写模型、不进撤销。
// 行与 schema 都由 props 传入，组件不读面板 store；记忆化交给已启用的 React Compiler。

/** 带原始下标的一行，用于计算折叠后隐藏的子孙数量 */
interface IRowEntry {
  /** 压平行 */
  readonly row: IEventFlattenedRow;
  /** 该行在完整 rows 里的下标 */
  readonly index: number;
}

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
 * 判断一行是否被折叠的祖先隐藏
 * @param row 待判断的行
 * @param collapsed 已折叠的行路径集合
 * @returns 有祖先被折叠时为 true
 */
function isHidden(row: IEventFlattenedRow, collapsed: ReadonlySet<string>): boolean {
  for (const path of collapsed) {
    if (row.path.startsWith(`${path}.`)) return true;
  }

  return false;
}

/**
 * 统计一行在完整 rows 里的子孙行数
 * @param rows 完整压平行
 * @param index 该行下标
 * @returns 子孙行数量
 */
function countDescendants(rows: readonly IEventFlattenedRow[], index: number): number {
  const depth = rows[index].depth;
  let count = 0;

  for (let cursor = index + 1; cursor < rows.length; cursor++) {
    if (rows[cursor].depth <= depth) break;
    count += 1;
  }

  return count;
}

/**
 * 积木树根组件：渲染空树态或逐行积木，并把参数 / 值槽 / 选点 / 搜索交回面板
 * @param props 可见行、schema 快照、选中路径与交互回调
 * @returns 积木树元素
 */
export function BlockTree(props: IBlockTreeProps): ReactElement {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>((): ReadonlySet<string> => new Set<string>());

  // 折叠只影响渲染：命中的行保留，子孙行暂时不渲染
  const handleToggle = (path: string): void => {
    setCollapsed((previous): ReadonlySet<string> => {
      const next = new Set(previous);

      if (next.has(path)) next.delete(path);
      else next.add(path);

      return next;
    });
  };

  const entries: readonly IRowEntry[] = props.rows.map((row, index) => ({ row, index }));
  const visible = collapsed.size === 0 ? entries : entries.filter((entry) => !isHidden(entry.row, collapsed));

  return (
    <div
      className="eevent-tree"
      data-test-id="event-block-tree"
      role="tree"
      aria-label="积木"
      style={{ flex: '1 1 auto', minHeight: 0, overflow: 'auto', padding: '8px 0' }}
    >
      {props.rows.length === 0 ? (
        <div
          className="eevent-tree-empty"
          data-test-id="event-block-tree-empty"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            minHeight: 160,
            padding: 24,
          }}
        >
          <div className="eevent-state-title" style={{ fontSize: 14, fontWeight: 600 }}>
            这个事件还没有积木
          </div>
          <div className="eevent-state-label" style={{ fontSize: 12, opacity: 0.65 }}>
            点击「添加积木」插入第一块。
          </div>
          <Button
            type="primary"
            size="small"
            autoInsertSpace={false}
            data-test-id="event-block-add"
            disabled={props.onOpenSearch === undefined}
            title={props.onOpenSearch === undefined ? '搜索能力尚未接入。' : undefined}
            onClick={(): void =>
              props.onOpenSearch?.({
                kind: EventSearchAnchorKind.AfterRow,
                targetPath: props.selectedPath ?? null,
              })
            }
          >
            添加积木
          </Button>
        </div>
      ) : (
        visible.map((entry): ReactElement => (
          <BlockRow
            key={entry.row.path}
            row={entry.row}
            schema={findSchema(props.schemas, entry.row.node.type)}
            schemas={props.schemas}
            events={props.events}
            selected={props.selectedPath === entry.row.path}
            expanded={!collapsed.has(entry.row.path)}
            collapsedCount={countDescendants(props.rows, entry.index)}
            onParamChange={props.onParamChange}
            onSelectRow={props.onSelectRow}
            onToggleCollapse={handleToggle}
            onValueChange={props.onValueChange}
            onPickPoint={props.onPickPoint}
            onPickAsset={props.onPickAsset}
            onOpenSearch={props.onOpenSearch}
            onDeleteBlock={props.onDeleteBlock}
          />
        ))
      )}
    </div>
  );
}
