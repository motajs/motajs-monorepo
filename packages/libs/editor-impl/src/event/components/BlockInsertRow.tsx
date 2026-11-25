import { ReactElement } from 'react';
import { EventSearchAnchorKind, IBlockInsertRowProps } from '../types';

// 插入行：一条可拖入 / 可点击的空行，同时是搜索入口与拖拽落点。
// 落点四字段原样写到 data-insert-* 上；组件只上报「本槽被点了」，不拼树、不持业务状态。

/**
 * 渲染一条插入行；待插入类型非空时把该类型落进本槽，否则打开搜索并带上 body 末尾锚点
 * @param props 落点、待插入类型、搜索与插入回调
 * @returns 插入行元素
 */
export function BlockInsertRow(props: IBlockInsertRowProps): ReactElement {
  const slot = props.slot;
  // 多选禁用只影响几何与点击；调用方没接入搜索时仍保留 data-insert-*，拖拽落点照旧可用
  const insertDisabled = props.disabled === true;
  const interactiveDisabled = insertDisabled || props.onOpenSearch === undefined;
  const testId =
    slot.bodyId === null ? 'event-block-slot-root' : `event-block-add-child-${String(slot.parentPath)}-${slot.bodyId}`;

  // 打开搜索：根层槽与 body 槽都走 body 末尾锚点，bodyId 缺省时由搜索侧回退
  const handleClick = (): void => {
    if (interactiveDisabled) return;

    if (props.pendingType !== null && props.onInsertPending !== undefined) {
      props.onInsertPending(slot);
      return;
    }

    props.onOpenSearch?.({
      kind: EventSearchAnchorKind.BodyEnd,
      targetPath: slot.parentPath,
      bodyId: slot.bodyId ?? undefined,
    });
  };

  return (
    <div
      className="eevent-slot"
      data-test-id={testId}
      data-insert-parent={insertDisabled ? undefined : (slot.parentPath ?? '')}
      data-insert-body={insertDisabled ? undefined : (slot.bodyId ?? '')}
      data-insert-index={insertDisabled ? undefined : String(slot.index)}
      data-insert-depth={insertDisabled ? undefined : String(slot.depth)}
      role="button"
      tabIndex={interactiveDisabled ? -1 : 0}
      aria-disabled={interactiveDisabled ? 'true' : undefined}
      onClick={(event): void => {
        event.stopPropagation();
        handleClick();
      }}
      onKeyDown={(event): void => {
        if (event.key !== 'Enter' && event.key !== ' ') return;

        event.preventDefault();
        event.stopPropagation();
        handleClick();
      }}
    >
      ＋ 拖入积木，或点击这里选择
    </div>
  );
}
