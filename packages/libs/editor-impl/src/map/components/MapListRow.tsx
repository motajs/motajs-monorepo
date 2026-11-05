import { KeyboardEvent, PointerEvent, ReactElement } from 'react';

// 共用行：拖拽手柄 → 标题区按钮 → 铅笔 → 垃圾桶；行本身不持列表、不持文档。
// 行不是嵌套按钮——外层是普通容器，标题区自己是 <button>，手柄与两个动作按钮都是它的兄弟节点。
// 地图页传 title + secondary（floorId），图层页只传 title；testIdPrefix 换前缀即可两页复用。

export interface IMapListRowProps {
  /** 行标识；用于拼 data-test-id 与回传回调 */
  readonly id: string;
  /** 主名称：地图页是 title，图层页是图层名 */
  readonly title: string;
  /** 副名称小字：地图页传 floorId，图层页不传；为空时不渲染第二段 */
  readonly secondary?: string;
  /** 是否当前行；当前行加浅蓝底 + 2px accent 左侧条，点击无操作 */
  readonly current: boolean;
  /** 是否处于内联改名态；为真时标题位置换成 Input */
  readonly editing: boolean;
  /** 整行是否禁用；本阶段地图页不传 */
  readonly disabled?: boolean;
  /** 测试 id 前缀；地图页默认 map-list，图层页传 map-layer */
  readonly testIdPrefix?: string;
  /** 为真时名称元素的 id 后缀用 name（图层页），否则用 title（地图页） */
  readonly nameTestId?: boolean;
  /** 改名按钮是否禁用 */
  readonly renameDisabled?: boolean;
  /** 改名禁用时的 title / 可访问名 */
  readonly renameDisabledTitle?: string;
  /** 拖拽手柄是否禁用 */
  readonly dragDisabled?: boolean;
  /** 拖拽禁用时的 title / 可访问名 */
  readonly dragDisabledTitle?: string;
  /** 删除按钮是否禁用 */
  readonly deleteDisabled?: boolean;
  /** 删除禁用时的 title / 可访问名 */
  readonly deleteDisabledTitle?: string;
  /** 单击标题区：地图页打开地图，图层页切换当前层 */
  onActivate(): void;
  /** 点铅笔或双击标题：请求进入内联改名 */
  onStartRename(): void;
  /** 点垃圾桶：地图页请求打开确认弹窗，图层页直接删除 */
  onRequestDelete(): void;
  /**
   * 提交改名；返回真表示成功、可以退出编辑态，返回假表示保持编辑态并显示错误
   * @param name 用户输入的新名字（已去首尾空白）
   */
  onCommitRename?(name: string): boolean;
  /** Esc 取消改名：恢复原值、不写任何东西 */
  onCancelRename?(): void;
  /**
   * 拖拽手柄按下：只从这里发起拖动，行标题点击不触发
   * @param event 指针按下事件
   */
  onDragHandlePointerDown?(event: PointerEvent<HTMLElement>): void;
  /**
   * 手柄键盘重排：↑ / ↓ 每次一行，Home / End 到首尾
   * @param event 键盘事件
   */
  onDragHandleKeyDown?(event: KeyboardEvent<HTMLElement>): void;
}

/**
 * 渲染六点拖拽手柄图形
 * @returns 手柄 SVG
 */
function renderDragIcon(): ReactElement {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="3" r="1.4" />
      <circle cx="11" cy="3" r="1.4" />
      <circle cx="5" cy="8" r="1.4" />
      <circle cx="11" cy="8" r="1.4" />
      <circle cx="5" cy="13" r="1.4" />
      <circle cx="11" cy="13" r="1.4" />
    </svg>
  );
}

/**
 * 渲染铅笔图形
 * @returns 铅笔 SVG
 */
function renderRenameIcon(): ReactElement {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M3 13l1-3 7-7 2 2-7 7z" strokeLinejoin="round" />
      <path d="M10 4l2 2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * 渲染垃圾桶图形
 * @returns 垃圾桶 SVG
 */
function renderDeleteIcon(): ReactElement {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M3 4h10M6 4V2.5h4V4M4.5 4l.5 9h6l.5-9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.5 6.5v4M9.5 6.5v4" strokeLinecap="round" />
    </svg>
  );
}

/**
 * 共用行：拖拽手柄 + 标题区按钮 + 改名 / 删除按钮
 * @param props 行 props
 * @returns 行元素
 */
export function MapListRow(props: IMapListRowProps): ReactElement {
  const prefix = props.testIdPrefix ?? 'map-list';
  const isLayerRow = props.nameTestId === true;
  const rowTitle = props.secondary === undefined ? props.title : `${props.title}（${props.secondary}）`;
  const nameTestId = `${prefix}-${isLayerRow ? 'name' : 'title'}-${props.id}`;
  const renameLabel = props.renameDisabled === true ? (props.renameDisabledTitle ?? '重命名') : '重命名';
  const renameTitle = props.renameDisabled === true ? props.renameDisabledTitle : '重命名';
  const deleteLabel = props.deleteDisabled === true ? (props.deleteDisabledTitle ?? '删除') : '删除';
  const deleteTitle =
    props.deleteDisabled === true
      ? props.deleteDisabledTitle
      : `${isLayerRow ? '删除图层' : '删除地图'}「${props.title}」`;
  const dragTitle = props.dragDisabled === true ? props.dragDisabledTitle : '拖动调整顺序';
  const classes = ['emap-map-list-row'];

  if (props.current) classes.push('is-current');

  return (
    <div className={classes.join(' ')} data-test-id={`${prefix}-row-${props.id}`} title={rowTitle}>
      <button
        type="button"
        className="emap-map-list-drag"
        data-test-id={`${prefix}-drag-${props.id}`}
        aria-label={dragTitle}
        title={dragTitle}
        disabled={props.dragDisabled === true}
        onPointerDown={props.onDragHandlePointerDown}
        onKeyDown={props.onDragHandleKeyDown}
      >
        {renderDragIcon()}
      </button>
      <button
        type="button"
        className="emap-map-list-title-button"
        data-test-id={nameTestId}
        title={rowTitle}
        disabled={props.disabled === true}
        onClick={(event): void => {
          if (event.detail > 1) return;

          props.onActivate();
        }}
        onDoubleClick={props.onStartRename}
      >
        <span className="emap-map-list-title">{props.title}</span>
        {props.secondary === undefined ? null : (
          <span className="emap-map-list-floorid" data-test-id={`${prefix}-floorid-${props.id}`}>
            {props.secondary}
          </span>
        )}
      </button>
      <button
        type="button"
        className="emap-map-list-action"
        data-test-id={`${prefix}-rename-${props.id}`}
        aria-label={renameLabel}
        title={renameTitle}
        disabled={props.disabled === true || props.renameDisabled === true}
        onClick={props.onStartRename}
      >
        {renderRenameIcon()}
      </button>
      <button
        type="button"
        className="emap-map-list-action is-danger"
        data-test-id={`${prefix}-delete-${props.id}`}
        aria-label={deleteLabel}
        title={deleteTitle}
        disabled={props.disabled === true || props.deleteDisabled === true}
        onClick={props.onRequestDelete}
      >
        {renderDeleteIcon()}
      </button>
    </div>
  );
}
