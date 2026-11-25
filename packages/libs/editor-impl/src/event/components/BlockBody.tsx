import { ReactElement } from 'react';
import { IBlockBodyProps } from '../types';
import { BlockInsertRow } from './BlockInsertRow';

// 一个具名 body：竖线 + 标签行 + 子块 + 末尾插入行（空 body 同样有插入行，D-09）。
// 子块参数可有一个或多个、可夹在任意其他参数之间；每个子块区有自己的缩进、竖线与提示词。
// 子块由外层块组件递归渲染后作为 children 传入，本组件因此不引用块组件，两者不会形成循环依赖。

/**
 * 一个具名子块区：左侧竖线、body 标签、递归渲染好的子块、以及该 body 末尾的插入行
 * @param props body 视觉行数据、子块与插入回调
 * @returns 子块区元素
 */
export function BlockBody(props: IBlockBodyProps): ReactElement {
  const body = props.body;

  return (
    <div
      className="eevent-block-body"
      data-test-id={`event-block-body-${String(body.slot.parentPath)}-${body.bodyId}`}
      data-body={body.bodyId}
    >
      <div className="eevent-param-subblock" data-test-id={`event-param-subblock-${body.bodyId}`}>
        <span className="eevent-subblock-rail" aria-hidden="true" />
        <div className="eevent-block-body-label eevent-subblock-label">{body.label}</div>
        {props.children}
        <BlockInsertRow
          slot={body.slot}
          pendingType={props.pendingInsertType ?? null}
          disabled={props.insertDisabled === true}
          onOpenSearch={props.onOpenSearch}
          onInsertPending={(slot): void => props.onInsertAt?.(props.pendingInsertType ?? '', slot)}
        />
      </div>
    </div>
  );
}
