import { Button, Spin, Tooltip } from 'antd';
import { KeyboardEvent, PointerEvent, ReactElement, useRef, useState } from 'react';
import { IMapSummary, MapPanelStatus } from '../types';
import { MapListRow } from './MapListRow';

// 地图管理页：32px 页头（「地图」+「新建地图」）+ 列表（唯一滚动区）。
// 四种非就绪态（读取中 / 读取失败 / 项目无地图 / 就绪）的文案与 UI-SPEC 逐字一致；
// 页面自己不读文件、不持文档，改名 / 排序 / 删除只上报给面板。
// 页面级持有 editingId（同一时刻只允许一行改名）与拖拽临时态（行组件不持全局知识）。

/** 拖出列表区域的容差（像素）：允许 2px 的边界抖动 */
const DRAG_OUT_TOLERANCE = 2;

interface IMapListDrag {
  /** 起点行下标 */
  readonly from: number;
  /** 目标插入下标（0..N） */
  readonly insert: number;
  /** 插入线相对列表容器顶部的像素位置 */
  readonly insertTop: number;
  /** 指针已经移出列表区域时为 true；松手只清状态、不重排 */
  readonly cancelled: boolean;
}

export interface IMapListPageProps {
  /** 面板状态；决定渲染加载中 / 读取失败 / 空态 / 就绪列表 */
  readonly status: MapPanelStatus;
  /** 宿主返回的地图清单；数组顺序就是游戏内顺序 */
  readonly summaries: readonly IMapSummary[];
  /** 清单里有 id 但对应地图文件缺失的地图标识；没有缺失时为空数组 */
  readonly missingIds: readonly string[];
  /** 清单读取失败原因；没有失败时为 undefined */
  readonly listError?: string;
  /** 当前打开的地图标识；未打开时不硬造高亮 */
  readonly currentMapId?: string;
  /** 宿主是否支持新建地图 */
  readonly canCreateMap: boolean;
  /** 宿主是否支持批量新建地图；缺省视为不支持 */
  readonly canCreateMaps?: boolean;
  /** 改名是否可用（宿主注入了 saveMapList） */
  readonly canRename: boolean;
  /** 排序是否可用（宿主注入了 saveMapList） */
  readonly canReorder: boolean;
  /** 删除是否可用（宿主注入了 deleteMap） */
  readonly canDelete: boolean;
  /** 点页头「新建地图」：打开既有新建地图弹窗 */
  onCreate(): void;
  /** 点页头「批量新建」：打开批量新建弹窗；缺省时不响应 */
  onCreateBatch?(): void;
  /**
   * 点行标题：打开该地图；当前行点击无操作
   * @param mapId 目标地图标识
   */
  onSelectMap(mapId: string): void;
  /**
   * 提交地图改名；返回 null 表示成功，字符串为行内错误
   * @param mapId 要改名的地图标识
   * @param name 用户输入的新名字
   */
  onRenameMap(mapId: string, name: string): string | null;
  /**
   * 拖拽 / 键盘排序：把起止下标交给面板写回列表域
   * @param from 起始下标
   * @param to 目标下标
   */
  onReorderMaps(from: number, to: number): void;
  /**
   * 点垃圾桶：请求打开删除确认弹窗
   * @param mapId 要删除的地图标识
   */
  onRequestDelete(mapId: string): void;
  /** 清单读取失败时的重试：只重读地图清单 */
  onRetryList(): void;
}

/**
 * 渲染清单读取中
 * @returns 加载态元素
 */
function renderLoading(): ReactElement {
  return (
    <div className="emap-empty" data-test-id="map-list-loading" data-state="loading">
      <Spin size="small" />
      <span className="emap-empty-body">正在读取地图清单…</span>
    </div>
  );
}

/**
 * 渲染清单读取失败
 * @param error 宿主给出的失败原因
 * @param onRetry 只重读地图清单
 * @returns 失败态元素
 */
function renderError(error: string | undefined, onRetry: () => void): ReactElement {
  return (
    <div className="emap-empty is-error" data-test-id="map-list-error" data-state="error">
      <div className="emap-empty-title" title={error}>
        地图清单读取失败
      </div>
      <div className="emap-empty-body">请稍后重试。</div>
      <Button size="small" autoInsertSpace={false} data-test-id="map-list-retry" onClick={onRetry}>
        重试
      </Button>
    </div>
  );
}

/**
 * 渲染项目无地图空态
 * @returns 空态元素
 */
function renderEmpty(): ReactElement {
  return (
    <div className="emap-empty" data-test-id="map-list-empty" data-state="empty">
      <div className="emap-empty-title">项目中还没有地图</div>
      <div className="emap-empty-body">点击「新建地图」创建第一张地图。</div>
    </div>
  );
}

/**
 * 渲染缺失文件报告：列出清单里存在但文件缺失的地图 id；没有缺失时不渲染整行
 * @param missingIds 缺失文件的地图标识
 * @returns 报告元素；没有缺失时为 null
 */
function renderMissing(missingIds: readonly string[]): ReactElement | null {
  if (missingIds.length === 0) return null;

  return (
    <div
      className="emap-map-list-missing"
      data-test-id="map-list-missing"
      style={{ padding: '4px 8px', fontSize: 12, color: '#d4380d' }}
    >
      {`缺失地图文件：${missingIds.join('、')}（这些地图暂时无法打开）`}
    </div>
  );
}

/**
 * 地图管理页：页头「地图」+「新建地图」，主体按四种状态渲染
 * @param props 页面 props
 * @returns 地图管理页元素
 */
export function MapListPage(props: IMapListPageProps): ReactElement {
  const editingState = useState<string | undefined>(undefined);
  const editingId = editingState[0];
  const setEditingId = editingState[1];
  const dragState = useState<IMapListDrag | undefined>(undefined);
  const drag = dragState[0];
  const setDrag = dragState[1];
  const listRef = useRef<HTMLDivElement | null>(null);
  const loading = props.status === MapPanelStatus.ListLoading;
  const failed = props.status === MapPanelStatus.ListError;
  const empty = !loading && !failed && props.summaries.length === 0 && props.missingIds.length === 0;
  const ready = !loading && !failed && !empty;

  /**
   * 请求进入某一行改名：当前另有行在编辑时先由它的失焦提交，成功清掉 editingId 后才切走
   * @param mapId 目标地图标识
   */
  const startRename = (mapId: string): void => {
    if (!props.canRename) return;
    if (editingId !== undefined) return;

    setEditingId(mapId);
  };

  /**
   * 提交改名：名字没变时直接退出编辑态、不写盘
   * @param mapId 要改名的地图标识
   * @param name 用户输入的新名字（已去首尾空白）
   * @returns 可以退出编辑态时为 true
   */
  const commitRename = (mapId: string, name: string): boolean => {
    const current = props.summaries.find((summary) => summary.id === mapId);

    if (current !== undefined && current.title === name) {
      setEditingId(undefined);
      return true;
    }

    const error = props.onRenameMap(mapId, name);

    if (error !== null) return false;

    setEditingId(undefined);
    return true;
  };

  /**
   * 按下拖拽手柄：只从手柄发起拖动，并尝试在列表容器上捕获指针
   * @param event 指针按下事件
   * @param index 起点行下标
   */
  const handleDragPointerDown = (event: PointerEvent<HTMLElement>, index: number): void => {
    if (!props.canReorder) return;

    listRef.current?.setPointerCapture?.(event.pointerId);
    setDrag({ from: index, insert: index, insertTop: 0, cancelled: false });
  };

  /**
   * 拖动中：按指针与各行中点的关系算插入下标；移出列表上下边界即标记取消
   * @param event 指针移动事件
   */
  const handleDragPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const list = listRef.current;

    if (drag === undefined || list === null) return;

    const rect = list.getBoundingClientRect();

    if (event.clientY < rect.top - DRAG_OUT_TOLERANCE || event.clientY > rect.bottom + DRAG_OUT_TOLERANCE) {
      if (!drag.cancelled) setDrag({ ...drag, insert: drag.from, insertTop: 0, cancelled: true });

      return;
    }

    const rows = Array.from(list.querySelectorAll<HTMLElement>('.emap-map-list-row'));
    let insert = rows.length;
    let insertTop = 0;

    for (let index = 0; index < rows.length; index += 1) {
      const rowRect = rows[index].getBoundingClientRect();
      const middle = rowRect.top + rowRect.height / 2;

      if (event.clientY < middle) {
        insert = index;
        insertTop = rowRect.top - rect.top + list.scrollTop;
        break;
      }
    }

    if (insert === rows.length) {
      const last = rows[rows.length - 1];

      insertTop = last === undefined ? 0 : last.getBoundingClientRect().bottom - rect.top + list.scrollTop;
    }

    setDrag({ from: drag.from, insert, insertTop, cancelled: false });
  };

  /**
   * 松手：已取消或落点为原位时不写盘，否则把目标下标归一后上报
   * @param event 指针松开事件
   */
  const handleDragPointerUp = (event: PointerEvent<HTMLDivElement>): void => {
    if (drag === undefined) return;

    const rect = listRef.current?.getBoundingClientRect();
    const outside =
      rect !== undefined &&
      (event.clientY < rect.top - DRAG_OUT_TOLERANCE || event.clientY > rect.bottom + DRAG_OUT_TOLERANCE);

    setDrag(undefined);

    if (drag.cancelled || outside) return;

    const to = drag.insert > drag.from ? drag.insert - 1 : drag.insert;

    if (to === drag.from) return;

    props.onReorderMaps(drag.from, to);
  };

  /**
   * 手柄键盘重排：↑ / ↓ 每次一行，Home / End 到首尾；越界与原地不动不写盘
   * @param event 键盘事件
   * @param index 当前行下标
   */
  const handleDragKeyDown = (event: KeyboardEvent<HTMLElement>, index: number): void => {
    if (!props.canReorder) return;

    let to = index;

    if (event.key === 'ArrowUp') to = index - 1;
    else if (event.key === 'ArrowDown') to = index + 1;
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = props.summaries.length - 1;
    else return;

    event.preventDefault();

    if (to < 0 || to > props.summaries.length - 1 || to === index) return;

    props.onReorderMaps(index, to);
  };

  /**
   * 列表容器键盘：拖动中按 Esc 取消，顺序不变
   * @param event 键盘事件
   */
  const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Escape' || drag === undefined) return;

    event.preventDefault();
    setDrag(undefined);
  };

  /**
   * 渲染就绪态的行列表
   * @returns 列表元素
   */
  const renderList = (): ReactElement => (
    <div
      ref={listRef}
      className="emap-map-list-body"
      data-test-id="map-list"
      aria-grabbed={drag === undefined ? undefined : 'true'}
      onPointerMove={handleDragPointerMove}
      onPointerUp={handleDragPointerUp}
      onPointerCancel={(): void => setDrag(undefined)}
      onKeyDown={handleListKeyDown}
    >
      {props.summaries.map((summary, index) => (
        <MapListRow
          key={summary.id}
          id={summary.id}
          title={summary.title}
          secondary={summary.id}
          current={props.currentMapId === summary.id}
          editing={editingId === summary.id}
          dragging={drag !== undefined && drag.from === index && !drag.cancelled}
          renameDisabled={!props.canRename}
          renameDisabledTitle="当前项目不支持重命名地图。"
          dragDisabled={!props.canReorder}
          dragDisabledTitle="当前项目不支持调整地图顺序。"
          deleteDisabled={!props.canDelete}
          deleteDisabledTitle="当前项目不支持删除地图。"
          onActivate={(): void => {
            if (drag !== undefined) return;
            if (props.currentMapId === summary.id) return;

            props.onSelectMap(summary.id);
          }}
          onStartRename={(): void => startRename(summary.id)}
          onCommitRename={(name): boolean => commitRename(summary.id, name)}
          onCancelRename={(): void => setEditingId(undefined)}
          onRequestDelete={(): void => props.onRequestDelete(summary.id)}
          onDragHandlePointerDown={(event): void => handleDragPointerDown(event, index)}
          onDragHandleKeyDown={(event): void => handleDragKeyDown(event, index)}
        />
      ))}
      {drag === undefined || drag.cancelled ? null : (
        <div className="emap-map-list-insert" style={{ top: drag.insertTop }} />
      )}
    </div>
  );

  /**
   * 渲染页面主体：四种状态各自整块渲染，只有就绪态挂列表容器
   * @returns 主体元素
   */
  const renderBody = (): ReactElement => {
    if (loading) return <div className="emap-map-list-body">{renderLoading()}</div>;
    if (failed) return <div className="emap-map-list-body">{renderError(props.listError, props.onRetryList)}</div>;
    if (ready) {
      return (
        <>
          {renderMissing(props.missingIds)}
          {renderList()}
        </>
      );
    }

    return <div className="emap-map-list-body">{renderEmpty()}</div>;
  };

  return (
    <div className="emap-rail-page emap-map-list-page" data-test-id="map-rail-page-maps">
      <div className="emap-rail-header">
        <span className="emap-rail-title">地图</span>
        <Tooltip title={props.canCreateMap ? undefined : '当前项目不支持新建地图。'}>
          <span className="emap-tooltip-wrap">
            <Button
              size="small"
              autoInsertSpace={false}
              disabled={!props.canCreateMap}
              title={props.canCreateMap ? undefined : '当前项目不支持新建地图。'}
              data-test-id="map-list-add"
              onClick={props.onCreate}
            >
              新建地图
            </Button>
          </span>
        </Tooltip>
        <Tooltip title={props.canCreateMaps === true ? undefined : '当前项目不支持批量新建地图。'}>
          <span className="emap-tooltip-wrap">
            <Button
              size="small"
              autoInsertSpace={false}
              disabled={props.canCreateMaps !== true}
              title={props.canCreateMaps === true ? undefined : '当前项目不支持批量新建地图。'}
              data-test-id="map-list-batch"
              onClick={(): void => props.onCreateBatch?.()}
            >
              批量新建
            </Button>
          </span>
        </Tooltip>
      </div>
      {renderBody()}
    </div>
  );
}
