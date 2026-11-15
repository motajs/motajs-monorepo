import { Button } from 'antd';
import { KeyboardEvent, PointerEvent, ReactElement, useEffect, useRef, useState } from 'react';
import { EVENT_AUTO_SCROLL_EDGE, EVENT_AUTO_SCROLL_STEP, EVENT_INDENT_STEP, EVENT_ROW_MIN_HEIGHT } from '../constants';
import { computeEventDropTarget, flattenEventTree, moveEventBlock } from '../model';
import {
  EventBlockPath,
  EventSearchAnchorKind,
  IBlockTreeProps,
  IEventBlockNode,
  IEventBlockSchema,
  IEventFlattenedRow,
} from '../types';
import { BlockRow } from './BlockRow';

// 积木树：唯一滚动容器，按压平行逐行渲染 BlockRow；折叠集合只属于视图，不写模型、不进撤销。
// 拖动几何全部交给纯函数 computeEventDropTarget；本组件只负责指针捕获、插入线、让位动画、自动滚动与键盘重排。

/** 拖出树容器上下边界的容差（像素） */
const DRAG_OUT_TOLERANCE = 2;

/** 树容器顶部内边距（像素），插入线定位时补偿它 */
const TREE_PADDING_TOP = 8;

/** 拖动说明元素的稳定 id */
const DRAG_HINT_ID = 'event-block-drag-hint';

/** 带原始下标的一行，用于计算折叠后隐藏的子孙数量 */
interface IRowEntry {
  /** 压平行 */
  readonly row: IEventFlattenedRow;
  /** 该行在完整 rows 里的下标 */
  readonly index: number;
}

interface IEventDragState {
  /** 被拖动子树的根路径 */
  readonly fromPath: EventBlockPath;
  /** 被拖动子树根行在完整 rows 里的下标 */
  readonly fromIndex: number;
  /** 被拖动子树之后第一条不在子树内的行下标 */
  readonly subtreeEnd: number;
  /** 被拖动子树根行的深度 */
  readonly rootDepth: number;
  /** 拖动开始时每行的实测高度 */
  readonly rowHeights: readonly number[];
  /** 被拖动子树的总高度 */
  readonly subtreeHeight: number;
  /** 第一行相对滚动内容顶部的偏移 */
  readonly firstRowTop: number;
  /** 当前目标插入下标 */
  readonly insertIndex: number;
  /** 当前目标深度 */
  readonly insertDepth: number;
  /** 当前插入线相对第一行顶部的累计位置 */
  readonly insertTop: number;
  /** 当前落点是否合法 */
  readonly valid: boolean;
  /** 指针已拖出树容器时为 true，松手不写模型 */
  readonly cancelled: boolean;
}

interface IRowKeyCounter {
  /** 下一个待分配的序号 */
  next: number;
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
    if (row.path.startsWith(`${path}.`) || row.path.startsWith(`${path}#`)) return true;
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
 * 按路径查找行下标
 * @param rows 完整压平行
 * @param path 行路径
 * @returns 行下标；不存在时为 -1
 */
function findRowIndex(rows: readonly IEventFlattenedRow[], path: EventBlockPath): number {
  return rows.findIndex((row) => row.path === path);
}

/**
 * 计算一行子树的结束下标（第一条不在子树内的行）
 * @param rows 完整压平行
 * @param fromIndex 子树根行下标
 * @returns 子树结束下标
 */
function resolveSubtreeEnd(rows: readonly IEventFlattenedRow[], fromIndex: number): number {
  const depth = rows[fromIndex].depth;

  for (let cursor = fromIndex + 1; cursor < rows.length; cursor++) {
    if (rows[cursor].depth <= depth) return cursor;
  }

  return rows.length;
}

/**
 * 从压平行还原根块数组：根行节点本身仍持有完整子树
 * @param rows 压平行
 * @returns 根块数组
 */
function resolveRootBlocks(rows: readonly IEventFlattenedRow[]): readonly IEventBlockNode[] {
  return rows.filter((row) => row.depth === 0).map((row) => row.node);
}

/**
 * 取一个节点的稳定 React key：按对象身份分配一次，之后一直复用
 * @param keys 节点到 key 的弱映射
 * @param counter key 序号计数器
 * @param node 当前节点
 * @returns 稳定 key
 */
function getStableRowKey(keys: WeakMap<object, string>, counter: IRowKeyCounter, node: object): string {
  const existing = keys.get(node);

  if (existing !== undefined) return existing;

  const key = `event-row-${counter.next}`;

  counter.next += 1;
  keys.set(node, key);

  return key;
}

/**
 * 按 data-test-id 测量每行实际高度；缺失或无效时回退到最小行高
 * @param container 树滚动容器
 * @param rows 完整压平行
 * @returns 每行高度数组
 */
function measureRowHeights(container: HTMLElement, rows: readonly IEventFlattenedRow[]): readonly number[] {
  return rows.map((row): number => {
    const element = container.querySelector<HTMLElement>(`[data-test-id="event-block-row-${row.path}"]`);
    const height = element?.getBoundingClientRect().height ?? 0;

    return Number.isFinite(height) && height > 0 ? height : EVENT_ROW_MIN_HEIGHT;
  });
}

/**
 * 测量第一行相对滚动内容顶部的偏移
 * @param container 树滚动容器
 * @param rows 完整压平行
 * @returns 第一行顶部偏移；没有行或测不到时回退到默认内边距
 */
function resolveFirstRowTop(container: HTMLElement, rows: readonly IEventFlattenedRow[]): number {
  const first = rows[0];

  if (first === undefined) return TREE_PADDING_TOP;

  const element = container.querySelector<HTMLElement>(`[data-test-id="event-block-row-${first.path}"]`);

  if (element === null) return TREE_PADDING_TOP;

  return element.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
}

/**
 * 计算某行在拖动中的让位位移
 * @param drag 当前拖动状态；未拖动时为 undefined
 * @param index 该行在完整 rows 里的下标
 * @returns 让位位移像素；0 表示不位移
 */
function resolveShift(drag: IEventDragState | undefined, index: number): number {
  if (drag === undefined || drag.cancelled || !drag.valid) return 0;
  if (index >= drag.fromIndex && index < drag.subtreeEnd) return 0;
  if (drag.insertIndex < drag.fromIndex && index >= drag.insertIndex && index < drag.fromIndex)
    return drag.subtreeHeight;
  if (drag.insertIndex > drag.subtreeEnd && index >= drag.subtreeEnd && index < drag.insertIndex) {
    return -drag.subtreeHeight;
  }

  return 0;
}

/**
 * 找上一个同级兄弟行下标
 * @param rows 完整压平行
 * @param fromIndex 当前行下标
 * @returns 上一个同级兄弟下标；没有时为 -1
 */
function findPrevSiblingIndex(rows: readonly IEventFlattenedRow[], fromIndex: number): number {
  const depth = rows[fromIndex].depth;
  const parentPath = rows[fromIndex].parentPath;

  for (let cursor = fromIndex - 1; cursor >= 0; cursor--) {
    const row = rows[cursor];

    if (row.depth < depth) break;
    if (row.depth === depth && row.parentPath === parentPath) return cursor;
  }

  return -1;
}

/**
 * 找下一个同级兄弟行下标
 * @param rows 完整压平行
 * @param fromIndex 当前行下标
 * @returns 下一个同级兄弟下标；没有时为 -1
 */
function findNextSiblingIndex(rows: readonly IEventFlattenedRow[], fromIndex: number): number {
  const depth = rows[fromIndex].depth;
  const parentPath = rows[fromIndex].parentPath;

  for (let cursor = resolveSubtreeEnd(rows, fromIndex); cursor < rows.length; cursor++) {
    const row = rows[cursor];

    if (row.depth < depth) break;
    if (row.depth === depth && row.parentPath === parentPath) return cursor;
  }

  return -1;
}

/**
 * 积木树根组件：渲染空树态或逐行积木，并把参数 / 值槽 / 选点 / 搜索 / 拖动交回面板
 * @param props 可见行、schema 快照、选中路径与交互回调
 * @returns 积木树元素
 */
export function BlockTree(props: IBlockTreeProps): ReactElement {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>((): ReadonlySet<string> => new Set<string>());
  const [drag, setDrag] = useState<IEventDragState | undefined>(undefined);
  const [announce, setAnnounce] = useState('');
  const treeRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const pointerClientYRef = useRef(0);
  const autoScrollRef = useRef<number | undefined>(undefined);
  const keyMapRef = useRef<WeakMap<object, string>>(new WeakMap<object, string>());
  const keyCounterRef = useRef<IRowKeyCounter>({ next: 0 });

  // 折叠只影响渲染：命中的行保留，子孙行暂时不渲染
  const handleToggle = (path: string): void => {
    setCollapsed((previous): ReadonlySet<string> => {
      const next = new Set(previous);

      if (next.has(path)) next.delete(path);
      else next.add(path);

      return next;
    });
  };

  // 自动滚动帧：拖动期间每帧检查指针是否贴近上下边缘，贴近则滚动固定像素
  const runAutoScrollFrame = (): void => {
    autoScrollRef.current = undefined;

    const container = treeRef.current;

    if (!draggingRef.current || container === null) return;

    const rect = container.getBoundingClientRect();
    const pointerY = pointerClientYRef.current;

    if (pointerY < rect.top + EVENT_AUTO_SCROLL_EDGE) container.scrollTop -= EVENT_AUTO_SCROLL_STEP;
    else if (pointerY > rect.bottom - EVENT_AUTO_SCROLL_EDGE) container.scrollTop += EVENT_AUTO_SCROLL_STEP;

    autoScrollRef.current = requestAnimationFrame(runAutoScrollFrame);
  };

  // 启动自动滚动帧链；已在运行时保持单条链
  const startAutoScroll = (): void => {
    if (autoScrollRef.current !== undefined) return;

    autoScrollRef.current = requestAnimationFrame(runAutoScrollFrame);
  };

  // 停止自动滚动并取消待执行帧
  const stopAutoScroll = (): void => {
    if (autoScrollRef.current === undefined) return;

    cancelAnimationFrame(autoScrollRef.current);
    autoScrollRef.current = undefined;
  };

  // 卸载时取消动画帧，避免对已卸载组件的回调
  useEffect((): (() => void) => {
    return (): void => {
      const frame = autoScrollRef.current;

      if (frame !== undefined) cancelAnimationFrame(frame);
      autoScrollRef.current = undefined;
      draggingRef.current = false;
    };
  }, []);

  /**
   * 从拖拽手柄按下指针：仅手柄可发起，捕获指针并记录起点几何
   * @param event 指针按下事件
   * @param path 被拖动子树的根路径
   */
  const handleDragHandlePointerDown = (event: PointerEvent<HTMLElement>, path: EventBlockPath): void => {
    if (props.onMoveBlock === undefined) return;

    const container = treeRef.current;
    const fromIndex = findRowIndex(props.rows, path);

    if (container === null || fromIndex < 0) return;

    const rowHeights = measureRowHeights(container, props.rows);
    const subtreeEnd = resolveSubtreeEnd(props.rows, fromIndex);
    const firstRowTop = resolveFirstRowTop(container, props.rows);
    const rect = container.getBoundingClientRect();
    const pointerY = event.clientY - rect.top + container.scrollTop - firstRowTop;
    const target = computeEventDropTarget(props.rows, rowHeights, pointerY, event.clientX, rect.left, path);
    let subtreeHeight = 0;

    for (let cursor = fromIndex; cursor < subtreeEnd; cursor++) subtreeHeight += rowHeights[cursor];

    if (typeof event.pointerId === 'number') container.setPointerCapture?.(event.pointerId);

    draggingRef.current = true;
    pointerClientYRef.current = event.clientY;
    setDrag({
      fromPath: path,
      fromIndex,
      subtreeEnd,
      rootDepth: props.rows[fromIndex].depth,
      rowHeights,
      subtreeHeight,
      firstRowTop,
      insertIndex: target.index,
      insertDepth: target.depth,
      insertTop: target.top,
      valid: target.valid,
      cancelled: false,
    });
    startAutoScroll();
  };

  /**
   * 拖动中：重算目标下标 / 深度 / 插入线位置；拖出容器则标记取消
   * @param event 指针移动事件
   */
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (drag === undefined || drag.cancelled) return;

    const container = treeRef.current;

    if (container === null) return;

    pointerClientYRef.current = event.clientY;

    const rect = container.getBoundingClientRect();
    const outside = event.clientY < rect.top - DRAG_OUT_TOLERANCE || event.clientY > rect.bottom + DRAG_OUT_TOLERANCE;

    if (outside) {
      stopAutoScroll();
      setDrag({ ...drag, cancelled: true });
      return;
    }

    const pointerY = event.clientY - rect.top + container.scrollTop - drag.firstRowTop;
    const target = computeEventDropTarget(
      props.rows,
      drag.rowHeights,
      pointerY,
      event.clientX,
      rect.left,
      drag.fromPath,
    );

    setDrag({
      ...drag,
      insertIndex: target.index,
      insertDepth: target.depth,
      insertTop: target.top,
      valid: target.valid,
    });
    startAutoScroll();
  };

  // 松手：非法 / 原地不动 / 行数不守恒都不写模型，其余只上报一次 onMoveBlock
  const handlePointerUp = (): void => {
    if (drag === undefined) return;

    stopAutoScroll();
    draggingRef.current = false;
    setDrag(undefined);

    if (drag.cancelled) return;

    const blocks = resolveRootBlocks(props.rows);
    const moved = moveEventBlock(blocks, drag.fromPath, drag.insertIndex, drag.insertDepth);

    if (moved === blocks) return;
    if (flattenEventTree(moved).length !== props.rows.length) return;

    props.onMoveBlock?.(drag.fromPath, drag.insertIndex, drag.insertDepth);
  };

  // 指针被系统取消：清掉视觉状态，不写模型
  const handlePointerCancel = (): void => {
    stopAutoScroll();
    draggingRef.current = false;
    setDrag(undefined);
  };

  // 容器键盘：拖动中按 Escape 取消
  const handleTreeKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Escape' || drag === undefined) return;

    event.preventDefault();
    handlePointerCancel();
  };

  /**
   * 手柄键盘重排：同级上下交换、首尾、缩进与提升一级
   * @param event 键盘事件
   * @param path 被移动子树的根路径
   */
  const handleDragHandleKeyDown = (event: KeyboardEvent<HTMLElement>, path: EventBlockPath): void => {
    if (props.onMoveBlock === undefined) return;

    const fromIndex = findRowIndex(props.rows, path);

    if (fromIndex < 0) return;

    const row = props.rows[fromIndex];
    const depth = row.depth;
    let toIndex = fromIndex;
    let toDepth = depth;

    if (event.key === 'ArrowUp') {
      const prev = findPrevSiblingIndex(props.rows, fromIndex);

      if (prev < 0) return;

      toIndex = prev;
    } else if (event.key === 'ArrowDown') {
      const next = findNextSiblingIndex(props.rows, fromIndex);

      if (next < 0) return;

      toIndex = resolveSubtreeEnd(props.rows, next);
    } else if (event.key === 'Home') {
      let first = fromIndex;
      let prev = findPrevSiblingIndex(props.rows, first);

      while (prev >= 0) {
        first = prev;
        prev = findPrevSiblingIndex(props.rows, first);
      }

      toIndex = first;
    } else if (event.key === 'End') {
      let last = fromIndex;
      let next = findNextSiblingIndex(props.rows, last);

      while (next >= 0) {
        last = next;
        next = findNextSiblingIndex(props.rows, last);
      }

      toIndex = resolveSubtreeEnd(props.rows, last);
    } else if (event.key === 'ArrowRight' && event.altKey) {
      const prev = findPrevSiblingIndex(props.rows, fromIndex);

      if (prev < 0) return;

      toIndex = resolveSubtreeEnd(props.rows, prev);
      toDepth = depth + 1;
    } else if (event.key === 'ArrowLeft' && event.altKey) {
      if (depth === 0 || row.parentPath === null) return;

      const parentIndex = findRowIndex(props.rows, row.parentPath);

      if (parentIndex < 0) return;

      toIndex = resolveSubtreeEnd(props.rows, parentIndex);
      toDepth = depth - 1;
    } else {
      return;
    }

    event.preventDefault();

    const blocks = resolveRootBlocks(props.rows);
    const moved = moveEventBlock(blocks, path, toIndex, toDepth);
    const movedRows = flattenEventTree(moved);

    if (moved === blocks) return;
    if (movedRows.length !== props.rows.length) return;

    props.onMoveBlock(path, toIndex, toDepth);

    const movedIndex = movedRows.findIndex((candidate) => candidate.node === row.node);

    setAnnounce(`已移动到第 ${movedIndex + 1} 项，第 ${movedRows[movedIndex].depth + 1} 级`);
  };

  const entries: readonly IRowEntry[] = props.rows.map((row, index) => ({ row, index }));
  const visible = collapsed.size === 0 ? entries : entries.filter((entry) => !isHidden(entry.row, collapsed));
  const pointerHandlers =
    props.onMoveBlock === undefined
      ? undefined
      : {
          onDragHandlePointerDown: handleDragHandlePointerDown,
          onDragHandleKeyDown: handleDragHandleKeyDown,
        };

  return (
    <div
      ref={treeRef}
      className="eevent-tree"
      data-test-id="event-block-tree"
      role="tree"
      aria-label="积木"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onKeyDown={handleTreeKeyDown}
      style={{
        position: 'relative',
        flex: '1 1 auto',
        minHeight: 0,
        overflow: 'auto',
        padding: '8px 0',
      }}
    >
      <span
        className="eevent-block-announce"
        data-test-id="event-block-announce"
        aria-live="polite"
        style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}
      >
        {announce}
      </span>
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
        visible.map((entry): ReactElement => {
          const dragging = drag !== undefined && drag.fromPath === entry.row.path;

          return (
            <BlockRow
              key={getStableRowKey(keyMapRef.current, keyCounterRef.current, entry.row.node)}
              row={entry.row}
              schema={findSchema(props.schemas, entry.row.node.type)}
              schemas={props.schemas}
              events={props.events}
              selected={props.selectedPath === entry.row.path}
              expanded={!collapsed.has(entry.row.path)}
              collapsedCount={countDescendants(props.rows, entry.index)}
              dragging={dragging}
              shiftOffset={resolveShift(drag, entry.index)}
              dragHintId={dragging ? DRAG_HINT_ID : undefined}
              onParamChange={props.onParamChange}
              onSelectRow={props.onSelectRow}
              onToggleCollapse={handleToggle}
              onValueChange={props.onValueChange}
              onPickPoint={props.onPickPoint}
              onPickAsset={props.onPickAsset}
              onOpenSearch={props.onOpenSearch}
              onDeleteBlock={props.onDeleteBlock}
              onDragHandlePointerDown={pointerHandlers?.onDragHandlePointerDown}
              onDragHandleKeyDown={pointerHandlers?.onDragHandleKeyDown}
            />
          );
        })
      )}
      {drag === undefined || drag.cancelled ? null : (
        <div
          className="eevent-block-insert"
          data-test-id="event-block-insert"
          data-invalid={drag.valid ? undefined : 'true'}
          style={{
            position: 'absolute',
            left: drag.insertDepth * EVENT_INDENT_STEP + 8,
            top: drag.insertTop + drag.firstRowTop,
            right: 8,
            height: 2,
            background: drag.valid ? 'var(--editor-accent, #1677ff)' : 'var(--editor-muted, #8f959e)',
            pointerEvents: 'none',
            transition: 'left 120ms ease-out, top 120ms ease-out',
          }}
        />
      )}
    </div>
  );
}
