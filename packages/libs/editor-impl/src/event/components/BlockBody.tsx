import { ReactElement, useRef } from 'react';
import { IBlockBodyProps, IEventVisualBlock } from '../types';
import { BlockInsertRow } from './BlockInsertRow';
import { BlockNode } from './BlockNode';

// 一个具名 body：标签行 + 子块 + 末尾插入行（空 body 同样有插入行，D-09）。
// 缩进与左侧竖线由 .eevent-block-body 表达，不再按行内 padding 计算；组件只把子块交给 BlockNode 递归。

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

  const key = `event-body-child-${counter.next}`;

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
 * 一个具名子块区：body 标签、按视觉树递归渲染的子块、以及该 body 末尾的插入行
 * @param props body 视觉行数据与向下透传的全部交互回调
 * @returns 子块区元素
 */
export function BlockBody(props: IBlockBodyProps): ReactElement {
  const keyMapRef = useRef<WeakMap<object, string>>(new WeakMap<object, string>());
  const keyCounterRef = useRef<IRowKeyCounter>({ next: 0 });
  const body = props.body;

  return (
    <div
      className="eevent-block-body"
      data-test-id={`event-block-body-${String(body.slot.parentPath)}-${body.bodyId}`}
      data-body={body.bodyId}
    >
      <div className="eevent-block-body-label">{body.label}</div>
      {body.blocks.map((block): ReactElement => (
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
      <BlockInsertRow
        slot={body.slot}
        pendingType={props.pendingInsertType ?? null}
        onOpenSearch={props.onOpenSearch}
        onInsertPending={(slot): void => props.onInsertAt?.(props.pendingInsertType ?? '', slot)}
      />
    </div>
  );
}
