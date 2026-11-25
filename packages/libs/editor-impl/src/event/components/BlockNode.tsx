import { CSSProperties, Fragment, memo, ReactElement, useRef } from 'react';
import { EVENT_INDENT_STEP, EVENT_ROW_NUMBER_FONT_SIZE, EVENT_ROW_NUMBER_WIDTH } from '../constants';
import { resolveEventParamStorageIndex } from '../params';
import { sanitizeEventBlockColor } from '../model/validation';
import {
  EventBlockPath,
  EventBlockTone,
  EventVisualCellKind,
  IBlockNodeProps,
  IEventBlockParam,
  IEventVisualFlowCell,
  IEventVisualFlowLine,
} from '../types';
import { BlockBody } from './BlockBody';
import { BlockParam } from './BlockParam';

// 一个块 = 一个矩形容器：表头（拖拽 / 折叠 / 类型格 / 参数行）+ 表头之后的流水线（子块参数区与续接参数行）。
// 视觉行模型负责把参数数组编译成「行 + 单元 + 换行断点」，本组件只按编译结果渲染，不在渲染函数里重新推导。
// 参数格按类型守卫分派给 BlockParam；文字 / 分割线是参数级元素；横向分隔线用 `.eevent-param-row-break`，
// 绝不给 `.eevent-block-body` 加 border-top。子块在 BlockBody 里递归渲染。

/** tone 枚举到 `.eevent-tone-*` 类名的唯一映射 */
const EVENT_TONE_CLASS_NAME: Readonly<Record<EventBlockTone, string>> = Object.freeze({
  [EventBlockTone.Neutral]: 'eevent-tone-neutral',
  [EventBlockTone.Control]: 'eevent-tone-control',
  [EventBlockTone.Text]: 'eevent-tone-text',
  [EventBlockTone.Return]: 'eevent-tone-return',
  [EventBlockTone.Call]: 'eevent-tone-call',
  [EventBlockTone.Comment]: 'eevent-tone-comment',
});

/** 取稳定 React key 的序号计数器 */
interface IRowKeyCounter {
  /** 下一个待分配的序号 */
  next: number;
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

  const key = `event-child-${counter.next}`;

  counter.next += 1;
  keys.set(node, key);

  return key;
}

/**
 * 渲染一个视觉单元：参数控件 / 固定文字 / 竖向分隔线
 * @param cell 视觉单元
 * @param path 该块的行路径
 * @param valueSource 该块的中立节点参数数组与参数定义数组
 * @param props 块组件的交互回调与注入能力
 * @returns 单元元素；无法定位参数时为 null
 */
function renderCell(
  cell: IEventVisualFlowCell,
  path: EventBlockPath,
  valueSource: IEventBlockValueSource,
  props: IBlockNodeProps,
): ReactElement | null {
  if (cell.kind === EventVisualCellKind.Text) {
    const color = sanitizeEventBlockColor(cell.textColor);

    return (
      <span className="eevent-param-label" style={color === undefined ? undefined : { color }}>
        {cell.text}
      </span>
    );
  }

  if (cell.kind === EventVisualCellKind.Divider) {
    return <span className="eevent-param-divider" style={createDividerStyle(cell)} />;
  }

  const param = cell.param;

  if (param === undefined) return null;

  const paramIndex = valueSource.params.indexOf(param);

  if (paramIndex < 0) return null;

  const storageIndex = resolveEventParamStorageIndex(valueSource.params, paramIndex);
  const value = storageIndex === undefined ? undefined : valueSource.values[storageIndex];

  return (
    <BlockParam
      key={paramIndex}
      path={path}
      param={param}
      paramIndex={paramIndex}
      value={value}
      onChange={(next): void => props.onParamChange(path, paramIndex, next)}
      onPickPoint={props.onPickPoint}
      onPickAsset={props.onPickAsset}
      events={props.events}
      blockType={valueSource.blockType}
      optionsProvider={props.optionsProvider}
    />
  );
}

/**
 * 计算竖向分隔线的左右外边距样式
 * @param cell 分割线单元
 * @returns 只含外边距的内联样式
 */
function createDividerStyle(cell: IEventVisualFlowCell): CSSProperties {
  return { marginLeft: cell.marginLeft, marginRight: cell.marginRight };
}

/**
 * 渲染一行参数格；换行断点在其上方画一条横向分隔线
 * @param line 视觉行
 * @param path 该块的行路径
 * @param valueSource 该块的中立节点参数数组与参数定义数组
 * @param props 块组件的交互回调与注入能力
 * @param lineIndex 行下标，供 React key 与测试标识使用
 * @returns 参数行元素
 */
function renderParamLine(
  line: IEventVisualFlowLine,
  path: EventBlockPath,
  valueSource: IEventBlockValueSource,
  props: IBlockNodeProps,
  lineIndex: number,
): ReactElement {
  return (
    <Fragment key={`param-line-${lineIndex}`}>
      {line.separator ? (
        <div className="eevent-param-row-break" data-test-id={`event-param-row-break-${path}-${lineIndex}`} />
      ) : null}
      <div className="eevent-block-param-row">
        {line.cells.map((cell, cellIndex): ReactElement | null => (
          <Fragment key={`cell-${cellIndex}`}>{renderCell(cell, path, valueSource, props)}</Fragment>
        ))}
      </div>
    </Fragment>
  );
}

/**
 * 渲染一个子块参数区
 * @param line 携带子块区的视觉行
 * @param props 块组件的交互回调与注入能力
 * @param keyMap 节点到稳定 key 的弱映射
 * @param keyCounter key 序号计数器
 * @returns 子块区元素
 */
function renderBodyLine(
  line: IEventVisualFlowLine,
  props: IBlockNodeProps,
  keyMap: WeakMap<object, string>,
  keyCounter: IRowKeyCounter,
): ReactElement | null {
  const body = line.body;

  if (body === undefined) return null;

  return (
    <BlockBody
      key={`body-${body.bodyId}`}
      body={body}
      pendingInsertType={props.pendingInsertType ?? null}
      insertDisabled={props.insertDisabled === true}
      onParamChange={props.onParamChange}
      onOpenSearch={props.onOpenSearch}
      onInsertAt={props.onInsertAt}
    >
      {body.blocks.map((block): ReactElement => (
        <BlockNode
          key={getStableRowKey(keyMap, keyCounter, block.node)}
          visual={block}
          expanded={props.collapsed?.has(block.path) !== true}
          collapsedCount={props.subtreeCounts?.get(block.path) ?? 0}
          subtreeCounts={props.subtreeCounts}
          collapsed={props.collapsed}
          selectedPaths={props.selectedPaths}
          rowIndexByPath={props.rowIndexByPath}
          gutterActivePath={props.gutterActivePath ?? null}
          onGutterPointerDown={props.onGutterPointerDown}
          insertDisabled={props.insertDisabled === true}
          draggingPath={props.draggingPath ?? null}
          draggingPaths={props.draggingPaths}
          dragging={props.draggingPaths?.has(block.path) === true}
          dragHintId={props.dragHintId}
          events={props.events}
          optionsProvider={props.optionsProvider}
          pendingInsertType={props.pendingInsertType ?? null}
          onParamChange={props.onParamChange}
          onSelectRow={props.onSelectRow}
          onToggleCollapse={props.onToggleCollapse}
          onPickPoint={props.onPickPoint}
          onPickAsset={props.onPickAsset}
          onOpenSearch={props.onOpenSearch}
          onInsertAt={props.onInsertAt}
          onDeleteBlock={props.onDeleteBlock}
          onDragHandlePointerDown={props.onDragHandlePointerDown}
          onDragHandleKeyDown={props.onDragHandleKeyDown}
        />
      ))}
    </BlockBody>
  );
}

/** 一个块的参数来源：块类型、参数定义数组与中立节点值数组 */
interface IEventBlockValueSource {
  /** 注册表里的块类型 id */
  readonly blockType: string;
  /** 块定义的参数数组 */
  readonly params: readonly IEventBlockParam[];
  /** 中立节点按数据下标存放的值 */
  readonly values: readonly unknown[];
}

/**
 * 一个块的嵌套容器：表头参数行 + 表头之后的子块参数区与续接参数行；折叠时只留下表头与折叠提示
 * @param props 视觉块、展开态、选中态与全部交互回调
 * @returns 块元素
 */
export const BlockNode = memo(function BlockNode(props: IBlockNodeProps): ReactElement {
  const visual = props.visual;
  const node = visual.node;
  const path = visual.path;
  const schema = visual.schema;
  const keyMapRef = useRef<WeakMap<object, string>>(new WeakMap<object, string>());
  const keyCounterRef = useRef<IRowKeyCounter>({ next: 0 });
  const blockClasses = ['eevent-block'];
  const dragging = props.dragging === true || props.draggingPaths?.has(path) === true;

  if (dragging) blockClasses.push('eevent-block-dragging');
  if (schema === null) blockClasses.push('eevent-block-unknown');

  const selected = props.selectedPaths?.has(path) === true;

  if (selected) blockClasses.push('eevent-row-selected');

  const rowNumber = props.rowIndexByPath?.get(path);
  const gutterActive = props.gutterActivePath === path;

  const tone = schema === null ? EventBlockTone.Neutral : (schema.tone ?? EventBlockTone.Neutral);
  const customColor = schema === null ? undefined : sanitizeEventBlockColor(schema.color);

  blockClasses.push(EVENT_TONE_CLASS_NAME[tone]);

  const hasChildren = visual.bodies.some((body): boolean => body.blocks.length > 0);
  const dragDisabled = props.onDragHandlePointerDown === undefined;
  const unknownSummary = schema === null ? JSON.stringify(node.params) : '';
  const motionStyle = {
    opacity: dragging ? 0.4 : undefined,
  };
  const blockStyle: CSSProperties = { position: 'relative', ...motionStyle };

  // 自定义底色只写白名单返回值；校验失败时 style 里根本不出现 background 键，由 tone 规则体兜底
  if (customColor !== undefined) blockStyle.background = customColor;

  // 流水线切成两段：第一个子块区之前的参数行进表头，其余（子块区 + 续接参数行）进 .eevent-block-flow
  let firstBodyIndex = visual.flow.length;

  for (let index = 0; index < visual.flow.length; index++) {
    if (visual.flow[index].body !== undefined) {
      firstBodyIndex = index;
      break;
    }
  }

  const flowHead = visual.flow.slice(0, firstBodyIndex);
  const flowTail = visual.flow.slice(firstBodyIndex);
  const valueSource: IEventBlockValueSource = {
    blockType: node.type,
    params: schema === null ? [] : (schema.params ?? []),
    values: node.params,
  };
  const flowTailNodes: ReactElement[] = [];
  let tailIndex = 0;

  // 续接参数行按连续段成组；每段只产生一个续接参数容器，子块区各自独占一段
  while (tailIndex < flowTail.length) {
    const line = flowTail[tailIndex];

    if (line.body !== undefined) {
      const bodyNode = renderBodyLine(line, props, keyMapRef.current, keyCounterRef.current);

      if (bodyNode !== null) flowTailNodes.push(bodyNode);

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
        {lines.map((tailLine, lineIndex): ReactElement =>
          renderParamLine(tailLine, path, valueSource, props, lineIndex),
        )}
      </div>,
    );
  }

  return (
    <div
      className={blockClasses.join(' ')}
      data-test-id={`event-block-row-${path}`}
      data-depth={String(visual.depth)}
      role="treeitem"
      aria-level={visual.depth + 1}
      aria-selected={selected}
      aria-expanded={hasChildren ? props.expanded : undefined}
      aria-describedby={dragging ? props.dragHintId : undefined}
      style={blockStyle}
      onClick={(event): void => {
        event.stopPropagation();

        const target = event.target as HTMLElement;
        const tagName = target.tagName;

        if (
          tagName === 'INPUT' ||
          tagName === 'TEXTAREA' ||
          tagName === 'SELECT' ||
          target.isContentEditable === true
        ) {
          return;
        }

        props.onSelectRow?.(path, event.ctrlKey || event.metaKey, event.shiftKey);
      }}
    >
      {rowNumber === undefined ? null : (
        <div
          className={gutterActive ? 'eevent-row-number eevent-row-number-active' : 'eevent-row-number'}
          data-test-id={`event-row-number-${path}`}
          role="button"
          tabIndex={-1}
          aria-label={`第 ${rowNumber + 1} 行`}
          style={{
            position: 'absolute',
            left: -(EVENT_ROW_NUMBER_WIDTH + visual.depth * EVENT_INDENT_STEP),
            top: 0,
            bottom: 0,
            width: EVENT_ROW_NUMBER_WIDTH,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: EVENT_ROW_NUMBER_FONT_SIZE,
            color: 'var(--editor-muted, #656d76)',
          }}
          onPointerDown={(event): void => {
            event.stopPropagation();
            props.onGutterPointerDown?.(event, path);
          }}
          onClick={(event): void => event.stopPropagation()}
        >
          {rowNumber + 1}
        </div>
      )}
      <div className="eevent-block-head">
        <div className="eevent-block-leading">
          <button
            type="button"
            className="eevent-block-drag"
            data-test-id={`event-block-drag-${path}`}
            aria-label="拖动积木"
            title="拖动积木"
            disabled={dragDisabled}
            onPointerDown={(event): void => {
              event.stopPropagation();
              props.onDragHandlePointerDown?.(event, path);
            }}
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
              className="eevent-collapse-toggle"
              data-test-id={`event-collapse-toggle-${path}`}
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
          {flowHead.map((line, lineIndex): ReactElement => renderParamLine(line, path, valueSource, props, lineIndex))}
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
            <span
              className="eevent-collapse-hint"
              data-test-id={`event-collapse-hint-${path}`}
              style={{ fontSize: 12, opacity: 0.65 }}
            >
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
      {dragging ? (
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
    </div>
  );
});
