import { CSSProperties, Fragment, ReactElement, useRef, useState } from 'react';
import { EVENT_DRAG_TRANSITION_MS } from '../constants';
import {
  EventBlockPath,
  EventBlockTone,
  EventLayoutItemKind,
  EventSearchAnchorKind,
  EventSlotKind,
  IBlockNodeProps,
  IEventSearchAnchor,
  IEventSlot,
  IEventVisualBlock,
  IEventVisualFlowLine,
  IEventVisualValueSlot,
} from '../types';
import { sanitizeEventBlockColor } from '../model/validation';
import { BlockBody } from './BlockBody';
import { BlockCodePopover } from './BlockCodePopover';
import { BlockParam } from './BlockParam';

// 一个块 = 一个矩形容器：表头（拖拽 / 折叠 / 类型格 / 参数区 / 删除）+ 各 body + 值槽。
// 子块在 body 里递归渲染，父块矩形因此天然包住子块；body 边界一律来自视觉行模型，组件不自行推导。
// 类型格只在表头里，不向下延伸到子块（D-02）。

/** tone 枚举到 `.eevent-tone-*` 类名的唯一映射：类名逐字对应 Plan 05 的规则体 */
const EVENT_TONE_CLASS_NAME: Readonly<Record<EventBlockTone, string>> = Object.freeze({
  [EventBlockTone.Neutral]: 'eevent-tone-neutral',
  [EventBlockTone.Control]: 'eevent-tone-control',
  [EventBlockTone.Text]: 'eevent-tone-text',
  [EventBlockTone.Return]: 'eevent-tone-return',
  [EventBlockTone.Call]: 'eevent-tone-call',
  [EventBlockTone.Comment]: 'eevent-tone-comment',
});

/** 值槽提交回调 */
type SlotChangeHandler = (path: EventBlockPath, slotId: string, slot: IEventSlot) => void;

/** 打开积木搜索的回调 */
type SearchOpenHandler = (anchor: IEventSearchAnchor) => void;

/** 取稳定 React key 的序号计数器 */
interface IRowKeyCounter {
  /** 下一个待分配的序号 */
  next: number;
}

/** 值槽渲染入参 */
interface IValueSlotProps {
  /** 值槽所在块路径 */
  readonly path: EventBlockPath;
  /** 值槽 id */
  readonly slotId: string;
  /** 值槽显示文案 */
  readonly label: string;
  /** 当前值槽内容；未声明时为 undefined */
  readonly slot: IEventSlot | undefined;
  /** 作为参数行里的行内一格渲染；缺省时按块末尾的值槽区渲染 */
  readonly inline?: boolean;
  /** 提交值槽 */
  readonly onChange?: SlotChangeHandler;
  /** 打开积木搜索 */
  readonly onOpenSearch?: SearchOpenHandler;
}

/**
 * 取一个节点在兄弟列表里的稳定 React key：按对象身份分配一次，之后一直复用
 * @param keys 节点到 key 的弱映射
 * @param counter key 序号计数器
 * @param node 当前节点
 * @returns 稳定 key
 */
function getStableRowKey(keys: WeakMap<object, string>, counter: IRowKeyCounter, node: object): string {
  const existing = keys.get(node);

  if (existing !== undefined) return existing;

  const key = `event-value-child-${counter.next}`;

  counter.next += 1;
  keys.set(node, key);

  return key;
}

/**
 * 统计一段块子树里的块数量（含自己），供折叠提示换算子孙数
 * @param blocks 待统计的块
 * @returns 块总数
 */
function countBlocks(blocks: readonly IEventVisualBlock[]): number {
  let count = 0;

  for (const block of blocks) {
    count += 1;

    for (const body of block.bodies) count += countBlocks(body.blocks);
    for (const value of block.values) count += countBlocks(value.blocks);
  }

  return count;
}

/**
 * 渲染一个手写 JS 或空值槽：代码只读输入框双击开弹层，空槽给出「选择积木 / 手写代码」两个入口
 * @param props 值槽入参
 * @returns 值槽元素
 */
function ValueSlot(props: IValueSlotProps): ReactElement {
  const [open, setOpen] = useState(false);
  const slot = props.slot;
  const code = slot !== undefined && slot.kind === EventSlotKind.Code ? slot.code : null;
  const blockCount = slot !== undefined && slot.kind === EventSlotKind.Blocks ? slot.blocks.length : 0;
  const isBlocks = slot !== undefined && slot.kind === EventSlotKind.Blocks;
  const inline = props.inline === true;
  const head = code === null ? '' : code.split('\n')[0];
  const disabled = props.onOpenSearch === undefined;
  const className = inline
    ? 'eevent-block-value-cell'
    : code === null
      ? 'eevent-value-slot eevent-value-slot-empty'
      : 'eevent-value-slot eevent-value-slot-code';
  const containerStyle: CSSProperties | undefined = inline
    ? undefined
    : { display: 'flex', alignItems: 'center', gap: 4 };

  // 双击或键盘 Enter / Space 打开弹层；单击不打开，与参数区的手写代码习惯保持一致
  const openEditor = (): void => {
    setOpen(true);
  };

  const content = (
    <Fragment>
      <span className="eevent-value-label" style={{ fontSize: 12, opacity: 0.65 }}>
        {props.label}：
      </span>
      {isBlocks && blockCount > 0 ? (
        <span className="eevent-block-value-cell-summary">包含 {blockCount} 块</span>
      ) : code === null ? (
        <Fragment>
          <button
            type="button"
            className="eevent-value-choose"
            disabled={disabled}
            title={disabled ? '搜索能力尚未接入。' : undefined}
            onClick={(): void =>
              props.onOpenSearch?.({
                kind: EventSearchAnchorKind.ValueSlot,
                targetPath: props.path,
                slotId: props.slotId,
              })
            }
          >
            选择积木
          </button>
          <button type="button" className="eevent-value-code" onClick={(): void => setOpen(true)}>
            手写代码
          </button>
        </Fragment>
      ) : (
        <Fragment>
          <span className="eevent-value-brace" aria-hidden="true" style={{ fontFamily: 'monospace', fontSize: 13 }}>
            {'{ }'}
          </span>
          <input
            type="text"
            readOnly
            className="eevent-param-input"
            title={code}
            value={head}
            placeholder={head === '' ? '空代码' : undefined}
            style={{ maxWidth: 160, minWidth: 0 }}
            onDoubleClick={openEditor}
            onKeyDown={(event): void => {
              if (event.key !== 'Enter' && event.key !== ' ') return;

              event.preventDefault();
              openEditor();
            }}
          />
          <span className="eevent-chip eevent-chip-code-tag" style={{ fontSize: 12, opacity: 0.65 }}>
            代码
          </span>
        </Fragment>
      )}
    </Fragment>
  );

  const popover = (
    <BlockCodePopover
      open={open}
      initialText={code ?? ''}
      onConfirm={(text): void => {
        setOpen(false);
        props.onChange?.(props.path, props.slotId, { kind: EventSlotKind.Code, code: text });
      }}
      onCancel={(): void => setOpen(false)}
    />
  );

  if (inline) {
    return (
      <span
        className={className}
        data-test-id={`event-block-value-${props.path}-${props.slotId}`}
        style={containerStyle}
      >
        {content}
        {popover}
      </span>
    );
  }

  return (
    <div className={className} data-test-id={`event-block-value-${props.path}-${props.slotId}`} style={containerStyle}>
      {content}
      {popover}
    </div>
  );
}

/**
 * 一个块的嵌套容器：表头 + 各 body + 值槽；折叠时只留下表头与折叠提示
 * @param props 视觉块、展开态、选中态与全部交互回调
 * @returns 块元素
 */
export function BlockNode(props: IBlockNodeProps): ReactElement {
  const visual = props.visual;
  const node = visual.node;
  const path = visual.path;
  const schema = visual.schema;
  const shift = props.shiftOffset ?? 0;
  const keyMapRef = useRef<WeakMap<object, string>>(new WeakMap<object, string>());
  const keyCounterRef = useRef<IRowKeyCounter>({ next: 0 });
  const blockClasses = ['eevent-block'];

  if (props.dragging === true) blockClasses.push('eevent-block-dragging');
  if (shift !== 0) blockClasses.push('eevent-block-shifting');
  if (schema === null) blockClasses.push('eevent-block-unknown');

  const tone = schema === null ? EventBlockTone.Neutral : (schema.tone ?? EventBlockTone.Neutral);
  const customColor = schema === null ? undefined : sanitizeEventBlockColor(schema.color);

  blockClasses.push(EVENT_TONE_CLASS_NAME[tone]);

  const hasChildren =
    visual.bodies.some((body): boolean => body.blocks.length > 0) ||
    visual.values.some((value): boolean => value.blocks.length > 0);
  const dragDisabled = props.onDragHandlePointerDown === undefined;
  const unknownSummary = schema === null ? JSON.stringify(node.params) : '';
  const motionStyle = {
    opacity: props.dragging === true ? 0.4 : undefined,
    transform: shift === 0 ? undefined : `translateY(${shift}px)`,
    transition: `transform ${EVENT_DRAG_TRANSITION_MS}ms ease-out`,
  };
  const blockStyle: CSSProperties = { position: 'relative', ...motionStyle };

  // 自定义底色只写白名单返回值；校验失败时 style 里根本不出现 background 键，由 tone 规则体兜底
  if (customColor !== undefined) blockStyle.background = customColor;

  // 流水线切成两段：第一个子事件之前的参数 / 值槽行进表头，其余（子事件 + 续接参数行）进 .eevent-block-flow
  const valueBySlotId = new Map<string, IEventVisualValueSlot>();
  const flowSlotIds = new Set<string>();
  let firstBodyIndex = visual.flow.length;

  for (const value of visual.values) valueBySlotId.set(value.slotId, value);

  for (let index = 0; index < visual.flow.length; index++) {
    const line = visual.flow[index];

    for (const cell of line.cells) {
      if (cell.kind === EventLayoutItemKind.Value && cell.slotId !== undefined) flowSlotIds.add(cell.slotId);
    }

    if (line.body !== undefined && firstBodyIndex === visual.flow.length) firstBodyIndex = index;
  }

  const flowHead = visual.flow.slice(0, firstBodyIndex);
  const flowTail = visual.flow.slice(firstBodyIndex);
  const flowTailNodes: ReactElement[] = [];
  let tailIndex = 0;

  // 续接参数行按连续段成组；每段只产生一个续接参数容器，子事件各自独占一段
  while (tailIndex < flowTail.length) {
    const line = flowTail[tailIndex];

    if (line.body !== undefined) {
      const body = line.body;

      flowTailNodes.push(
        <BlockBody
          key={body.bodyId}
          body={body}
          pendingInsertType={props.pendingInsertType ?? null}
          onParamChange={props.onParamChange}
          onOpenSearch={props.onOpenSearch}
          onInsertAt={props.onInsertAt}
        >
          {body.blocks.map((block): ReactElement => (
            <BlockNode
              key={getStableRowKey(keyMapRef.current, keyCounterRef.current, block.node)}
              visual={block}
              expanded={props.collapsed?.has(block.path) !== true}
              collapsedCount={countBlocks([block]) - 1}
              collapsed={props.collapsed}
              selected={props.selectedPath === block.path}
              selectedPath={props.selectedPath ?? null}
              shiftOffset={props.shiftOffsets?.get(block.path) ?? 0}
              shiftOffsets={props.shiftOffsets}
              draggingPath={props.draggingPath ?? null}
              dragging={props.draggingPath === block.path}
              dragHintId={props.dragHintId}
              events={props.events}
              optionsProvider={props.optionsProvider}
              pendingInsertType={props.pendingInsertType ?? null}
              onParamChange={props.onParamChange}
              onSelectRow={props.onSelectRow}
              onToggleCollapse={props.onToggleCollapse}
              onValueChange={props.onValueChange}
              onPickPoint={props.onPickPoint}
              onPickAsset={props.onPickAsset}
              onOpenSearch={props.onOpenSearch}
              onInsertAt={props.onInsertAt}
              onDeleteBlock={props.onDeleteBlock}
              onDragHandlePointerDown={props.onDragHandlePointerDown}
              onDragHandleKeyDown={props.onDragHandleKeyDown}
            />
          ))}
        </BlockBody>,
      );
      tailIndex += 1;
      continue;
    }

    const lines: IEventVisualFlowLine[] = [];
    const groupStart = tailIndex;

    while (tailIndex < flowTail.length && flowTail[tailIndex].body === undefined) {
      lines.push(flowTail[tailIndex]);
      tailIndex += 1;
    }

    flowTailNodes.push(
      <div
        className="eevent-block-params"
        data-test-id={`event-block-params-after-${path}`}
        key={`params-after-${groupStart}`}
      >
        {lines.map((tailLine, lineIndex): ReactElement => (
          <div className="eevent-block-param-row" key={`param-row-after-${lineIndex}`}>
            {tailLine.cells.map((cell): ReactElement | null => {
              if (cell.kind === EventLayoutItemKind.Param && cell.param !== undefined) {
                const param = cell.param;

                return (
                  <BlockParam
                    key={param.id}
                    path={path}
                    param={param}
                    value={node.params[param.id]}
                    onChange={(value): void => props.onParamChange(path, param.id, value)}
                    onPickPoint={props.onPickPoint}
                    onPickAsset={props.onPickAsset}
                    events={props.events}
                    blockType={node.type}
                    optionsProvider={props.optionsProvider}
                  />
                );
              }

              const slotId = cell.slotId;

              if (cell.kind !== EventLayoutItemKind.Value || slotId === undefined) return null;

              const value = valueBySlotId.get(slotId);

              return (
                <ValueSlot
                  key={`value-${slotId}`}
                  path={path}
                  slotId={slotId}
                  label={cell.label ?? slotId}
                  slot={value?.slot}
                  onChange={props.onValueChange}
                  onOpenSearch={props.onOpenSearch}
                  inline
                />
              );
            })}
          </div>
        ))}
      </div>,
    );
  }

  // 值槽区只收「没进流水线」的值槽，以及进了流水线但带结构化子块的值槽；同一值槽因此只完整出现一次
  const valueNodes: ReactElement[] = [];

  for (const value of visual.values) {
    const inFlow = flowSlotIds.has(value.slotId);

    if (inFlow && value.blocks.length === 0) continue;

    if (value.blocks.length > 0) {
      for (const block of value.blocks) {
        valueNodes.push(
          <BlockNode
            key={getStableRowKey(keyMapRef.current, keyCounterRef.current, block.node)}
            visual={block}
            expanded={props.collapsed?.has(block.path) !== true}
            collapsedCount={countBlocks([block]) - 1}
            selected={props.selectedPath === block.path}
            events={props.events}
            optionsProvider={props.optionsProvider}
            pendingInsertType={props.pendingInsertType ?? null}
            collapsed={props.collapsed}
            shiftOffset={props.shiftOffsets?.get(block.path) ?? 0}
            shiftOffsets={props.shiftOffsets}
            draggingPath={props.draggingPath ?? null}
            dragging={props.draggingPath === block.path}
            dragHintId={props.dragHintId}
            onParamChange={props.onParamChange}
            onSelectRow={props.onSelectRow}
            onToggleCollapse={props.onToggleCollapse}
            onValueChange={props.onValueChange}
            onPickPoint={props.onPickPoint}
            onPickAsset={props.onPickAsset}
            onOpenSearch={props.onOpenSearch}
            onInsertAt={props.onInsertAt}
            onDeleteBlock={props.onDeleteBlock}
            onDragHandlePointerDown={props.onDragHandlePointerDown}
            onDragHandleKeyDown={props.onDragHandleKeyDown}
          />,
        );
      }
      continue;
    }

    valueNodes.push(
      <ValueSlot
        key={value.slotId}
        path={path}
        slotId={value.slotId}
        label={value.label}
        slot={value.slot}
        onChange={props.onValueChange}
        onOpenSearch={props.onOpenSearch}
      />,
    );
  }

  return (
    <div
      className={blockClasses.join(' ')}
      data-test-id={`event-block-row-${path}`}
      data-depth={String(visual.depth)}
      role="treeitem"
      aria-level={visual.depth + 1}
      aria-selected={props.selected}
      aria-expanded={hasChildren ? props.expanded : undefined}
      aria-describedby={props.dragging === true ? props.dragHintId : undefined}
      style={blockStyle}
      onClick={(event): void => {
        event.stopPropagation();
        props.onSelectRow?.(path);
      }}
    >
      <div className="eevent-block-head">
        <div className="eevent-block-leading">
          <button
            type="button"
            className="eevent-block-drag"
            data-test-id={`event-block-drag-${path}`}
            aria-label="拖动积木"
            title="拖动积木"
            disabled={dragDisabled}
            onPointerDown={(event): void => props.onDragHandlePointerDown?.(event, path)}
            onKeyDown={(event): void => props.onDragHandleKeyDown?.(event, path)}
            onClick={(event): void => event.stopPropagation()}
            style={{
              cursor: dragDisabled ? 'default' : 'grab',
              opacity: 0.5,
              background: 'none',
              border: 'none',
              padding: 0,
            }}
          >
            ⠿
          </button>
          {hasChildren ? (
            <button
              type="button"
              className="eevent-block-toggle"
              data-test-id={`event-block-toggle-${path}`}
              aria-label={props.expanded ? '折叠子块' : '展开子块'}
              onClick={(event): void => {
                event.stopPropagation();
                props.onToggleCollapse?.(path);
              }}
            >
              {props.expanded ? '▾' : '▸'}
            </button>
          ) : null}
        </div>
        <div className="eevent-block-type" data-test-id={`event-block-type-${path}`} style={{ fontWeight: 600 }}>
          {schema === null ? `未知积木：${node.type}` : schema.label}
        </div>
        <div className="eevent-block-params" data-test-id={`event-block-params-${path}`}>
          {flowHead.map((line, lineIndex): ReactElement => (
            <div className="eevent-block-param-row" key={`param-row-${lineIndex}`}>
              {line.cells.map((cell): ReactElement | null => {
                if (cell.kind === EventLayoutItemKind.Param && cell.param !== undefined) {
                  const param = cell.param;

                  return (
                    <BlockParam
                      key={param.id}
                      path={path}
                      param={param}
                      value={node.params[param.id]}
                      onChange={(value): void => props.onParamChange(path, param.id, value)}
                      onPickPoint={props.onPickPoint}
                      onPickAsset={props.onPickAsset}
                      events={props.events}
                      blockType={node.type}
                      optionsProvider={props.optionsProvider}
                    />
                  );
                }

                const slotId = cell.slotId;

                if (cell.kind !== EventLayoutItemKind.Value || slotId === undefined) return null;

                const value = valueBySlotId.get(slotId);

                return (
                  <ValueSlot
                    key={`value-${slotId}`}
                    path={path}
                    slotId={slotId}
                    label={cell.label ?? slotId}
                    slot={value?.slot}
                    onChange={props.onValueChange}
                    onOpenSearch={props.onOpenSearch}
                    inline
                  />
                );
              })}
            </div>
          ))}
        </div>
        <div className="eevent-block-tail">
          {schema === null ? (
            <Fragment>
              <span
                className="eevent-block-note"
                data-test-id={`event-block-unknown-${path}`}
                style={{ fontSize: 12, opacity: 0.65 }}
              >
                未注册，内容按原文保留。
              </span>
              <span
                className="eevent-block-json"
                title={unknownSummary}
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
                {unknownSummary}
              </span>
            </Fragment>
          ) : null}
          {hasChildren && !props.expanded ? (
            <span className="eevent-block-collapsed" style={{ fontSize: 12, opacity: 0.65 }}>
              已折叠 {props.collapsedCount} 个子块
            </span>
          ) : null}
          {props.onDeleteBlock === undefined ? null : (
            <button
              type="button"
              className="eevent-block-delete"
              data-test-id={`event-block-delete-${path}`}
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
                props.onDeleteBlock?.(path);
              }}
            >
              删除
            </button>
          )}
        </div>
      </div>
      {props.dragging === true ? (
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
      ) : null}
      {props.expanded && flowTailNodes.length > 0 ? <div className="eevent-block-flow">{flowTailNodes}</div> : null}
      {props.expanded && valueNodes.length > 0 ? <div className="eevent-block-values">{valueNodes}</div> : null}
    </div>
  );
}
