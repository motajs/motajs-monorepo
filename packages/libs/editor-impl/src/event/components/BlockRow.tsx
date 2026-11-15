import { ReactElement, useState } from 'react';
import { EVENT_DRAG_TRANSITION_MS, EVENT_INDENT_STEP } from '../constants';
import { flattenEventTree } from '../model';
import {
  EventBlockPath,
  EventSearchAnchorKind,
  EventSlotKind,
  IBlockRowProps,
  IEventBlockSchema,
  IEventFlattenedRow,
  IEventMeta,
  IEventSearchAnchor,
  IEventSlot,
} from '../types';
import { BlockCodePopover } from './BlockCodePopover';
import { BlockParam } from './BlockParam';

// 一行积木：手柄占位、折叠箭头、名称、参数区、值槽与未知块兜底。
// 行本身只渲染与回调；折叠集合与压平由 BlockTree 负责，组件不直接改节点。

/** 参数提交回调 */
type ParamChangeHandler = (path: EventBlockPath, paramId: string, value: unknown) => void;

/** 值槽提交回调 */
type SlotChangeHandler = (path: EventBlockPath, slotId: string, slot: IEventSlot) => void;

/** 选点 / 素材选择回调 */
type PickHandler = (path: EventBlockPath, paramId: string) => void;

/** 打开积木搜索的回调 */
type SearchOpenHandler = (anchor: IEventSearchAnchor) => void;

/**
 * 在 schema 快照里按类型 id 查找积木说明书
 * @param schemas 全部 schema 快照
 * @param type 积木类型 id
 * @returns 对应 schema；未注册时为 null
 */
function findSchema(schemas: readonly IEventBlockSchema[], type: string): IEventBlockSchema | null {
  return schemas.find((schema) => schema.type === type) ?? null;
}

/** 值槽渲染的入参 */
interface IValueSlotProps {
  /** 值槽所在的行路径 */
  readonly path: EventBlockPath;
  /** 值槽 id */
  readonly slotId: string;
  /** 值槽显示文案 */
  readonly label: string;
  /** 当前值槽内容；未声明时为 undefined */
  readonly slot: IEventSlot | undefined;
  /** 该行所在的深度，用于空槽缩进 */
  readonly depth: number;
  /** schema 快照，供结构化子块递归渲染 */
  readonly schemas: readonly IEventBlockSchema[];
  /** 事件引用参数的候选事件列表 */
  readonly events?: readonly IEventMeta[];
  /** 提交值槽 */
  readonly onChange?: SlotChangeHandler;
  /** 提交子块参数 */
  readonly onParamChange: ParamChangeHandler;
  /** 打开选点 */
  readonly onPickPoint?: PickHandler;
  /** 打开素材选择 */
  readonly onPickAsset?: PickHandler;
  /** 打开积木搜索 */
  readonly onOpenSearch?: SearchOpenHandler;
}

/** 递归渲染结构化子块列表的入参 */
interface ISlotRowListProps {
  /** 子块压平后的可见行 */
  readonly rows: readonly IEventFlattenedRow[];
  /** schema 快照 */
  readonly schemas: readonly IEventBlockSchema[];
  /** 事件引用参数的候选事件列表 */
  readonly events?: readonly IEventMeta[];
  /** 提交子块参数 */
  readonly onParamChange: ParamChangeHandler;
  /** 提交子块值槽 */
  readonly onValueChange?: SlotChangeHandler;
  /** 打开选点 */
  readonly onPickPoint?: PickHandler;
  /** 打开素材选择 */
  readonly onPickAsset?: PickHandler;
  /** 打开积木搜索 */
  readonly onOpenSearch?: SearchOpenHandler;
}

/**
 * 递归渲染结构化值槽里的子块行；路径沿用子块自身的相对下标
 * @param props 子块行、schema 与回调
 * @returns 子块行片段
 */
function SlotRowList(props: ISlotRowListProps): ReactElement {
  return (
    <>
      {props.rows.map((row): ReactElement => (
        <BlockRow
          key={row.path}
          row={row}
          schema={findSchema(props.schemas, row.node.type)}
          schemas={props.schemas}
          events={props.events}
          onParamChange={props.onParamChange}
          onValueChange={props.onValueChange}
          onPickPoint={props.onPickPoint}
          onPickAsset={props.onPickAsset}
          onOpenSearch={props.onOpenSearch}
        />
      ))}
    </>
  );
}

/**
 * 渲染一个值槽：结构化子块、手写 JS 叶子或空槽虚线容器
 * @param props 值槽 props
 * @returns 值槽片段
 */
function ValueSlot(props: IValueSlotProps): ReactElement {
  const [open, setOpen] = useState(false);
  const slot = props.slot;

  if (slot !== undefined && slot.kind === EventSlotKind.Code) {
    const head = slot.code.split('\n')[0];

    return (
      <div
        className="eevent-value-slot eevent-value-slot-code"
        data-test-id={`event-block-value-${props.path}-${props.slotId}`}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          paddingLeft: (props.depth + 1) * EVENT_INDENT_STEP + 8,
        }}
      >
        <span className="eevent-value-brace" aria-hidden="true" style={{ fontFamily: 'monospace', fontSize: 13 }}>
          {'{ }'}
        </span>
        <button
          type="button"
          className="eevent-chip eevent-chip-code"
          title={slot.code}
          style={{
            maxWidth: 160,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontFamily: 'monospace',
          }}
          onClick={(): void => setOpen(true)}
        >
          {head === '' ? '空代码' : head}
        </button>
        <span className="eevent-chip eevent-chip-code-tag" style={{ fontSize: 12, opacity: 0.65 }}>
          代码
        </span>
        <BlockCodePopover
          open={open}
          initialText={slot.code}
          onConfirm={(text): void => {
            setOpen(false);
            props.onChange?.(props.path, props.slotId, { kind: EventSlotKind.Code, code: text });
          }}
          onCancel={(): void => setOpen(false)}
        />
      </div>
    );
  }

  if (slot !== undefined && slot.kind === EventSlotKind.Blocks && slot.blocks.length > 0) {
    return (
      <div
        className="eevent-value-slot eevent-value-slot-blocks"
        data-test-id={`event-block-value-${props.path}-${props.slotId}`}
        style={{ display: 'flex', flexDirection: 'column', paddingLeft: EVENT_INDENT_STEP }}
      >
        <SlotRowList
          rows={flattenEventTree(slot.blocks)}
          schemas={props.schemas}
          events={props.events}
          onParamChange={props.onParamChange}
          onValueChange={props.onChange}
          onPickPoint={props.onPickPoint}
          onPickAsset={props.onPickAsset}
          onOpenSearch={props.onOpenSearch}
        />
      </div>
    );
  }

  return (
    <div
      className="eevent-value-slot eevent-value-slot-empty"
      data-test-id={`event-block-value-${props.path}-${props.slotId}`}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        marginLeft: (props.depth + 1) * EVENT_INDENT_STEP + 8,
        border: '1px dashed var(--editor-border, #d0d7de)',
        borderRadius: 4,
        padding: '2px 6px',
      }}
    >
      <span className="eevent-value-label" style={{ fontSize: 12, opacity: 0.65 }}>
        {props.label}：
      </span>
      <button
        type="button"
        className="eevent-value-choose"
        disabled={props.onOpenSearch === undefined}
        title={props.onOpenSearch === undefined ? '搜索能力尚未接入。' : undefined}
        onClick={(): void => props.onOpenSearch?.({ kind: EventSearchAnchorKind.ValueSlot, targetPath: props.path })}
      >
        选择积木
      </button>
      <button type="button" className="eevent-value-code" onClick={(): void => setOpen(true)}>
        手写代码
      </button>
      <BlockCodePopover
        open={open}
        initialText=""
        onConfirm={(text): void => {
          setOpen(false);
          props.onChange?.(props.path, props.slotId, { kind: EventSlotKind.Code, code: text });
        }}
        onCancel={(): void => setOpen(false)}
      />
    </div>
  );
}

/**
 * 一行积木；未注册类型渲染为只读未知块叶子，保留原文、不提供参数编辑
 * @param props 该行压平行、schema 与交互回调
 * @returns 行片段（容器块可能附带空 body 占位与值槽）
 */
export function BlockRow(props: IBlockRowProps): ReactElement {
  const row = props.row;
  const indent = row.depth * EVENT_INDENT_STEP + 8;
  const shift = props.shiftOffset ?? 0;
  const rowClasses = ['eevent-block-row'];

  if (props.dragging === true) rowClasses.push('eevent-block-dragging');
  if (shift !== 0) rowClasses.push('eevent-block-shifting');

  const rowMotionStyle = {
    opacity: props.dragging === true ? 0.4 : undefined,
    transform: shift === 0 ? undefined : `translateY(${shift}px)`,
    transition: `transform ${EVENT_DRAG_TRANSITION_MS}ms ease-out`,
  };
  const dragHandle = (
    <button
      type="button"
      className="eevent-block-drag"
      data-test-id={`event-block-drag-${row.path}`}
      aria-label="拖动积木"
      title="拖动积木"
      disabled={props.onDragHandlePointerDown === undefined}
      onPointerDown={(event): void => props.onDragHandlePointerDown?.(event, row.path)}
      onKeyDown={(event): void => props.onDragHandleKeyDown?.(event, row.path)}
      style={{
        cursor: props.onDragHandlePointerDown === undefined ? 'default' : 'grab',
        opacity: 0.5,
        background: 'none',
        border: 'none',
        padding: 0,
      }}
    >
      ⠿
    </button>
  );
  let dragDescription: ReactElement | null = null;

  if (props.dragging === true) {
    dragDescription = (
      <span
        className="eevent-block-drag-desc"
        id={props.dragHintId}
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          overflow: 'hidden',
          clip: 'rect(0 0 0 0)',
          whiteSpace: 'nowrap',
        }}
      >
        正在拖动，使用上下方向键可移动，Escape 取消。
      </span>
    );
  }
  const guides = Array.from({ length: row.depth }, (_, level): ReactElement => (
    <span
      key={level}
      className="eevent-block-guide"
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: level * EVENT_INDENT_STEP + 8,
        top: 0,
        bottom: 0,
        width: 1,
        background: 'var(--editor-grid, #eaeef2)',
        pointerEvents: 'none',
      }}
    />
  ));

  if (props.schema === null) {
    const summary = JSON.stringify(row.node.params);

    return (
      <div
        className={`${rowClasses.join(' ')} eevent-block-unknown`}
        data-test-id={`event-block-row-${row.path}`}
        role="treeitem"
        aria-level={row.depth + 1}
        aria-selected={Boolean(props.selected)}
        aria-describedby={props.dragging === true ? props.dragHintId : undefined}
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          minHeight: 24,
          paddingRight: 8,
          paddingLeft: indent,
          borderLeft: '2px solid #d46b08',
          ...rowMotionStyle,
        }}
        onClick={(): void => props.onSelectRow?.(row.path)}
      >
        {guides}
        {dragHandle}
        <span
          className="eevent-block-name"
          data-test-id={`event-block-unknown-${row.path}`}
          style={{ fontWeight: 600 }}
        >
          未知积木：{row.node.type}
        </span>
        <span className="eevent-block-note" style={{ fontSize: 12, opacity: 0.65 }}>
          未注册，内容按原文保留。
        </span>
        <span
          className="eevent-block-json"
          title={summary}
          style={{
            maxWidth: 240,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontFamily: 'monospace',
            fontSize: 12,
            opacity: 0.65,
          }}
        >
          {summary}
        </span>
        {props.onDeleteBlock === undefined ? null : (
          <button
            type="button"
            className="eevent-block-delete"
            data-test-id={`event-block-delete-${row.path}`}
            aria-label="删除积木"
            title="删除积木"
            style={{
              marginLeft: 'auto',
              background: 'none',
              border: 'none',
              padding: '0 4px',
              cursor: 'pointer',
              opacity: 0.6,
            }}
            onClick={(event): void => {
              event.stopPropagation();
              props.onDeleteBlock?.(row.path);
            }}
          >
            删除
          </button>
        )}
        {dragDescription}
      </div>
    );
  }

  const schema = props.schema;
  const bodies = schema.bodies ?? [];
  const values = schema.values ?? [];
  const params = schema.params ?? [];
  const hasChildren = bodies.some((body) => (row.node.bodies[body.id]?.length ?? 0) > 0);
  const showTailAdd = bodies.length > 0 && bodies.every((body) => (row.node.bodies[body.id]?.length ?? 0) > 0);
  const expanded = props.expanded ?? true;
  const collapsedCount = props.collapsedCount ?? 0;

  return (
    <>
      <div
        className={rowClasses.join(' ')}
        data-test-id={`event-block-row-${row.path}`}
        role="treeitem"
        aria-level={row.depth + 1}
        aria-selected={Boolean(props.selected)}
        aria-expanded={hasChildren ? expanded : undefined}
        aria-describedby={props.dragging === true ? props.dragHintId : undefined}
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          minHeight: 24,
          paddingRight: 8,
          paddingLeft: indent,
          ...rowMotionStyle,
        }}
        onClick={(): void => props.onSelectRow?.(row.path)}
      >
        {guides}
        {dragHandle}
        {hasChildren ? (
          <button
            type="button"
            className="eevent-block-toggle"
            data-test-id={`event-block-toggle-${row.path}`}
            aria-label={expanded ? '折叠子块' : '展开子块'}
            onClick={(event): void => {
              event.stopPropagation();
              props.onToggleCollapse?.(row.path);
            }}
          >
            {expanded ? '▾' : '▸'}
          </button>
        ) : null}
        <span className="eevent-block-name" style={{ fontSize: 13, fontWeight: 600 }}>
          {schema.label}
        </span>
        {params.map((param): ReactElement => (
          <BlockParam
            key={param.id}
            path={row.path}
            param={param}
            value={row.node.params[param.id]}
            onChange={(value): void => props.onParamChange(row.path, param.id, value)}
            onPickPoint={props.onPickPoint}
            onPickAsset={props.onPickAsset}
            events={props.events}
          />
        ))}
        {hasChildren && !expanded ? (
          <span className="eevent-block-collapsed" style={{ fontSize: 12, opacity: 0.65 }}>
            已折叠 {collapsedCount} 个子块
          </span>
        ) : null}
        {showTailAdd ? (
          <button
            type="button"
            className="eevent-block-add-child-button"
            data-test-id={`event-block-add-child-${row.path}`}
            aria-label="添加子块"
            title={props.onOpenSearch === undefined ? '搜索能力尚未接入。' : undefined}
            disabled={props.onOpenSearch === undefined}
            onClick={(event): void => {
              event.stopPropagation();
              props.onOpenSearch?.({ kind: EventSearchAnchorKind.BodyEnd, targetPath: row.path });
            }}
          >
            +
          </button>
        ) : null}
        {props.onDeleteBlock === undefined ? null : (
          <button
            type="button"
            className="eevent-block-delete"
            data-test-id={`event-block-delete-${row.path}`}
            aria-label="删除积木"
            title="删除积木"
            style={{
              marginLeft: 'auto',
              background: 'none',
              border: 'none',
              padding: '0 4px',
              cursor: 'pointer',
              opacity: 0.6,
            }}
            onClick={(event): void => {
              event.stopPropagation();
              props.onDeleteBlock?.(row.path);
            }}
          >
            删除
          </button>
        )}
        {dragDescription}
      </div>
      {bodies
        .filter((body) => (row.node.bodies[body.id]?.length ?? 0) === 0)
        .map((body): ReactElement => (
          <div
            key={body.id}
            className="eevent-block-add-child"
            data-test-id={`event-block-add-child-${row.path}`}
            style={{ paddingLeft: (row.depth + 1) * EVENT_INDENT_STEP + 8 }}
          >
            <button
              type="button"
              className="eevent-block-add-child-button"
              disabled={props.onOpenSearch === undefined}
              title={props.onOpenSearch === undefined ? '搜索能力尚未接入。' : undefined}
              onClick={(): void => props.onOpenSearch?.({ kind: EventSearchAnchorKind.BodyEnd, targetPath: row.path })}
            >
              添加子块
            </button>
          </div>
        ))}
      {values.map((value): ReactElement => (
        <ValueSlot
          key={value.id}
          path={row.path}
          slotId={value.id}
          label={value.label ?? value.id}
          slot={row.node.values[value.id]}
          depth={row.depth}
          schemas={props.schemas ?? []}
          events={props.events}
          onParamChange={props.onParamChange}
          onChange={props.onValueChange}
          onPickPoint={props.onPickPoint}
          onPickAsset={props.onPickAsset}
          onOpenSearch={props.onOpenSearch}
        />
      ))}
    </>
  );
}
