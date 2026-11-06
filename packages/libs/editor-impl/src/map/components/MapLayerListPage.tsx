import { Button, Tooltip } from 'antd';
import { KeyboardEvent, PointerEvent, ReactElement, useRef, useState } from 'react';
import { canRemoveLayer } from '../model/layers';
import { resolveLayerDisplayName } from '../model';
import { IMapDocument } from '../types';
import { MapListRow } from './MapListRow';

// 图层管理页：32px 页头（「图层」+「新增图层」）+ 列表（唯一滚动区），与地图页同构。
// 顺序底层在前：列表自上而下就是文档图层数组从下标 0 到末尾，与工具栏图层切换条同序。
// 页面自己不读文件、不持文档：切换 / 改名 / 排序 / 删除都只上报给面板，行组件换 map-layer 前缀复用。
// 页面级持有 editingId（同一时刻只允许一行改名）与拖拽临时态（行组件不持全局知识）。

/** 拖出列表区域的容差（像素）：允许 2px 的边界抖动 */
const DRAG_OUT_TOLERANCE = 2;

/** 「至少保留一个图层」的禁用文案：title / 可访问名共用 */
const DELETE_DISABLED_TITLE = '至少保留一个图层，无法删除。';

/** 未打开地图时「新增图层」的禁用文案：title / 可访问名共用 */
const ADD_DISABLED_TITLE = '打开一张地图后才能新增图层。';

interface ILayerListDrag {
  /** 起点行下标 */
  readonly from: number;
  /** 目标插入下标（0..N） */
  readonly insert: number;
  /** 插入线相对列表容器顶部的像素位置 */
  readonly insertTop: number;
  /** 指针已经移出列表区域时为 true；松手只清状态、不重排 */
  readonly cancelled: boolean;
}

export interface IMapLayerListPageProps {
  /** 当前打开的地图文档；为 undefined 时显示「尚未打开地图」空态 */
  readonly document?: IMapDocument;
  /** 当前层标识；用于高亮当前行 */
  readonly currentLayerId?: string;
  /**
   * 提交图层改名；返回 null 表示成功，字符串为行内错误
   * @param layerId 要改名的图层标识
   * @param name 用户输入的新名字
   */
  onRenameLayer(layerId: string, name: string): string | null;
  /**
   * 点行内「设为事件层 / 取消事件层」：只上报图层标识，文档由面板负责真的改
   * @param layerId 目标图层标识
   */
  onSetEventLayer(layerId: string): void;
  /**
   * 单击行：切换当前层；当前行点击无操作
   * @param layerId 目标图层标识
   */
  onSelectLayer(layerId: string): void;
  /**
   * 拖拽 / 键盘排序：把起止下标交给面板，由面板按 from 取出图层再移动
   * @param from 起始下标
   * @param to 目标下标
   */
  onReorderLayers(from: number, to: number): void;
  /**
   * 点垃圾桶：立即删除（可撤销）；只剩一层时按钮禁用
   * @param layerId 要删除的图层标识
   */
  onRequestDeleteLayer(layerId: string): void;
  /** 点页头「新增图层」：打开既有新增图层弹窗 */
  onStartAddLayer(): void;
}

/**
 * 渲染未打开地图的整块空态
 * @returns 空态元素
 */
function renderNoMap(): ReactElement {
  return (
    <div className="emap-empty" data-test-id="map-layer-no-map" data-state="empty">
      <div className="emap-empty-title">尚未打开地图</div>
      <div className="emap-empty-body">打开一张地图后，这里会列出它的图层。</div>
    </div>
  );
}

/**
 * 渲染文档没有图层的空态
 * @returns 空态元素
 */
function renderEmpty(): ReactElement {
  return (
    <div className="emap-empty" data-test-id="map-layer-empty" data-state="empty">
      <div className="emap-empty-body">该地图没有图层</div>
    </div>
  );
}

/**
 * 图层管理页：页头「图层」+「新增图层」，主体按未打开地图 / 无图层 / 就绪渲染
 * @param props 页面 props
 * @returns 图层管理页元素
 */
export function MapLayerListPage(props: IMapLayerListPageProps): ReactElement {
  const editingState = useState<string | undefined>(undefined);
  const editingId = editingState[0];
  const setEditingId = editingState[1];
  const dragState = useState<ILayerListDrag | undefined>(undefined);
  const drag = dragState[0];
  const setDrag = dragState[1];
  const listRef = useRef<HTMLDivElement | null>(null);
  const document = props.document;
  const addDisabled = document === undefined;
  const addTitle = addDisabled ? ADD_DISABLED_TITLE : undefined;

  /**
   * 请求进入某一行改名：当前另有行在编辑时先由它的失焦提交，成功清掉 editingId 后才切走
   * @param layerId 目标图层标识
   */
  const startRename = (layerId: string): void => {
    if (editingId !== undefined) return;

    setEditingId(layerId);
  };

  /**
   * 提交改名：名字没变时直接退出编辑态、不登记撤销
   * @param layerId 要改名的图层标识
   * @param name 用户输入的新名字（已去首尾空白）
   * @returns 可以退出编辑态时为 true
   */
  const commitRename = (layerId: string, name: string): boolean => {
    const layer = document?.layers.find((item) => item.id === layerId);

    if (layer !== undefined && layer.name === name) {
      setEditingId(undefined);
      return true;
    }

    const error = props.onRenameLayer(layerId, name);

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

    props.onReorderLayers(drag.from, to);
  };

  /**
   * 手柄键盘重排：↑ / ↓ 每次一行，Home / End 到首尾；越界与原地不动不写盘
   * @param event 键盘事件
   * @param index 当前行下标
   */
  const handleDragKeyDown = (event: KeyboardEvent<HTMLElement>, index: number): void => {
    const count = document?.layers.length ?? 0;
    let to = index;

    if (event.key === 'ArrowUp') to = index - 1;
    else if (event.key === 'ArrowDown') to = index + 1;
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = count - 1;
    else return;

    event.preventDefault();

    if (to < 0 || to > count - 1 || to === index) return;

    props.onReorderLayers(index, to);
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
   * 渲染就绪态的行列表；删除禁用由 canRemoveLayer 统一判定
   * @returns 列表元素
   */
  const renderList = (): ReactElement => {
    const layers = document?.layers ?? [];
    const deleteDisabled = document === undefined || !canRemoveLayer(document);

    return (
      <div
        ref={listRef}
        className="emap-layer-list-body"
        data-test-id="map-layer-list"
        aria-grabbed={drag === undefined ? undefined : 'true'}
        onPointerMove={handleDragPointerMove}
        onPointerUp={handleDragPointerUp}
        onPointerCancel={(): void => setDrag(undefined)}
        onKeyDown={handleListKeyDown}
      >
        {layers.map((layer, index) => (
          <MapListRow
            key={layer.id}
            id={layer.id}
            title={layer.name}
            displayTitle={layer.name.length === 0 ? `图层 ${index + 1}` : resolveLayerDisplayName(layer.name)}
            current={props.currentLayerId === layer.id}
            editing={editingId === layer.id}
            dragging={drag !== undefined && drag.from === index && !drag.cancelled}
            testIdPrefix="map-layer"
            nameTestId
            eventLayer={layer.isEventLayer}
            onSetEventLayer={props.onSetEventLayer}
            deleteDisabled={deleteDisabled}
            deleteDisabledTitle={DELETE_DISABLED_TITLE}
            onActivate={(): void => {
              if (drag !== undefined) return;
              if (props.currentLayerId === layer.id) return;

              props.onSelectLayer(layer.id);
            }}
            onStartRename={(): void => startRename(layer.id)}
            onCommitRename={(name): boolean => commitRename(layer.id, name)}
            onCancelRename={(): void => setEditingId(undefined)}
            onRequestDelete={(): void => props.onRequestDeleteLayer(layer.id)}
            onDragHandlePointerDown={(event): void => handleDragPointerDown(event, index)}
            onDragHandleKeyDown={(event): void => handleDragKeyDown(event, index)}
          />
        ))}
        {drag === undefined || drag.cancelled ? null : (
          <div className="emap-layer-list-insert" style={{ top: drag.insertTop }} />
        )}
      </div>
    );
  };

  /**
   * 渲染页面主体：未打开地图 / 无图层 / 就绪三种形态各自整块渲染
   * @returns 主体元素
   */
  const renderBody = (): ReactElement => {
    if (document === undefined) return <div className="emap-layer-list-body">{renderNoMap()}</div>;
    if (document.layers.length === 0) return <div className="emap-layer-list-body">{renderEmpty()}</div>;

    return renderList();
  };

  return (
    <div className="emap-rail-page emap-layer-list-page" data-test-id="map-rail-page-layers">
      <div className="emap-rail-header">
        <span className="emap-rail-title">图层</span>
        <Tooltip title={addTitle}>
          <span className="emap-tooltip-wrap">
            <Button
              size="small"
              autoInsertSpace={false}
              disabled={addDisabled}
              title={addTitle}
              aria-label={addTitle}
              data-test-id="map-layer-list-add"
              onClick={props.onStartAddLayer}
            >
              新增图层
            </Button>
          </span>
        </Tooltip>
      </div>
      {renderBody()}
    </div>
  );
}
