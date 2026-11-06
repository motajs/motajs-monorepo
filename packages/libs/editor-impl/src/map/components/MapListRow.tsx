import { Input, InputRef } from 'antd';
import { KeyboardEvent, PointerEvent, ReactElement, useEffect, useRef, useState } from 'react';

// 共用行：拖拽手柄 → 标题区按钮 → 铅笔 → 垃圾桶；行本身不持列表、不持文档。
// 行不是嵌套按钮——外层是普通容器，标题区自己是 <button>，手柄与两个动作按钮都是它的兄弟节点。
// 地图页传 title + secondary（floorId），图层页只传 title；testIdPrefix 换前缀即可两页复用。

export interface IMapListRowProps {
  /** 行标识；用于拼 data-test-id 与回传回调 */
  readonly id: string;
  /** 主名称：地图页是 title，图层页是图层名 */
  readonly title: string;
  /** 行上显示的文本；缺省等于 `title`。图层页传映射后的中文名，`title` 仍是原始别名，内联改名读写的也是它 */
  readonly displayTitle?: string;
  /** 副名称小字：地图页传 floorId，图层页不传；为空时不渲染第二段 */
  readonly secondary?: string;
  /** 是否当前行；当前行加浅蓝底 + 2px accent 左侧条，点击无操作 */
  readonly current: boolean;
  /** 是否处于内联改名态；为真时标题位置换成 Input */
  readonly editing: boolean;
  /** 是否正被拖动；为真时整行 40% 不透明 */
  readonly dragging?: boolean;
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
  /** 这一行是不是当前事件层；决定事件层按钮的选中态与文案，不传视为否 */
  readonly eventLayer?: boolean;
  /**
   * 点事件层按钮：只在传了它时渲染按钮，地图页不传因此不出现
   * @param layerId 这一行的标识
   */
  onSetEventLayer?(layerId: string): void;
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
 * 渲染事件层小旗图形
 * @returns 小旗 SVG
 */
function renderEventIcon(): ReactElement {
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
      <path d="M4 2v12" strokeLinecap="round" />
      <path d="M4 3h7l-2 2.5L11 8H4z" strokeLinejoin="round" />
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
  const displayTitle = props.displayTitle ?? props.title;
  const rowTitle = props.secondary === undefined ? displayTitle : `${displayTitle}（${props.secondary}）`;
  const nameTestId = `${prefix}-${isLayerRow ? 'name' : 'title'}-${props.id}`;
  const renameLabel = props.renameDisabled === true ? (props.renameDisabledTitle ?? '重命名') : '重命名';
  const renameTitle = props.renameDisabled === true ? props.renameDisabledTitle : '重命名';
  const deleteLabel = props.deleteDisabled === true ? (props.deleteDisabledTitle ?? '删除') : '删除';
  const deleteTitle =
    props.deleteDisabled === true
      ? props.deleteDisabledTitle
      : `${isLayerRow ? '删除图层' : '删除地图'}「${displayTitle}」`;
  const dragTitle = props.dragDisabled === true ? props.dragDisabledTitle : '拖动调整顺序';
  const eventLayer = props.eventLayer === true;
  const eventTitle = eventLayer ? '取消事件层' : '设为事件层';
  const onSetEventLayer = props.onSetEventLayer;
  const draftState = useState(props.title);
  const draft = draftState[0];
  const setDraft = draftState[1];
  const errorState = useState<string | undefined>(undefined);
  const error = errorState[0];
  const setError = errorState[1];
  const inputRef = useRef<InputRef | null>(null);
  const titleRef = useRef<HTMLButtonElement | null>(null);
  const wasEditing = useRef(props.editing);
  const dragDescriptionId = `${prefix}-drag-description-${props.id}`;
  const classes = ['emap-map-list-row'];

  if (props.current) classes.push('is-current');
  if (props.editing) classes.push('is-editing');
  if (props.dragging === true) classes.push('is-dragging');

  useEffect((): (() => void) => {
    if (!props.editing) return (): void => undefined;

    setDraft(props.title);
    setError(undefined);

    const timer = setTimeout((): void => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);

    return (): void => clearTimeout(timer);
  }, [props.editing, props.title, setDraft, setError]);

  useEffect((): void => {
    if (wasEditing.current && !props.editing) titleRef.current?.focus();

    wasEditing.current = props.editing;
  }, [props.editing]);

  /**
   * 提交改名：Enter、失焦与页面切换行前的显式提交都走这里
   * @returns 提交成功（可以退出编辑态）时为 true
   */
  const commit = (): boolean => {
    if (!props.editing) return false;

    const trimmed = draft.trim();

    if (trimmed.length === 0) {
      setError(isLayerRow ? '请输入图层名称。' : '请输入地图名称。');
      return false;
    }

    const accepted = props.onCommitRename?.(trimmed) ?? true;

    if (!accepted) {
      setError(isLayerRow ? '图层名称已存在。' : '名称已存在。');
      return false;
    }

    setError(undefined);
    return true;
  };

  return (
    <div
      className={classes.join(' ')}
      data-test-id={`${prefix}-row-${props.id}`}
      title={rowTitle}
      aria-describedby={props.dragging === true ? dragDescriptionId : undefined}
    >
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
      {props.editing ? (
        <Input
          ref={inputRef}
          size="small"
          className="emap-map-list-edit"
          status={error === undefined ? undefined : 'error'}
          value={draft}
          data-test-id={`${prefix}-rename-input`}
          onChange={(event): void => {
            setError(undefined);
            setDraft(event.target.value);
          }}
          onKeyDown={(event): void => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commit();
              return;
            }

            if (event.key === 'Escape') {
              event.preventDefault();
              setDraft(props.title);
              setError(undefined);
              props.onCancelRename?.();
            }
          }}
          onBlur={(): void => {
            if (!commit()) inputRef.current?.focus();
          }}
        />
      ) : (
        <button
          ref={titleRef}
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
          <span className="emap-map-list-title">{displayTitle}</span>
          {props.secondary === undefined ? null : (
            <span className="emap-map-list-floorid" data-test-id={`${prefix}-floorid-${props.id}`}>
              {props.secondary}
            </span>
          )}
        </button>
      )}
      {onSetEventLayer === undefined ? null : (
        <button
          type="button"
          className={eventLayer ? 'emap-map-list-action is-event' : 'emap-map-list-action'}
          data-test-id={`${prefix}-event-${props.id}`}
          aria-label={eventTitle}
          aria-pressed={eventLayer}
          title={eventTitle}
          disabled={props.disabled === true}
          onClick={(): void => onSetEventLayer(props.id)}
        >
          {renderEventIcon()}
        </button>
      )}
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
      {error === undefined ? null : (
        <div className="emap-map-list-error" data-test-id={`${prefix}-rename-error`} title={error}>
          {error}
        </div>
      )}
      {props.dragging === true ? (
        <span className="emap-map-list-drag-desc" id={dragDescriptionId}>
          拖动调整顺序；聚焦手柄后可用上下方向键移动。
        </span>
      ) : null}
    </div>
  );
}
