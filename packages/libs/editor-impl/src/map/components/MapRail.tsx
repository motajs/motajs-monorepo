import { KeyboardEvent, PointerEvent, ReactElement, useEffect, useRef, useState } from 'react';
import { MAP_RAIL_WIDTH_MAX, MAP_RAIL_WIDTH_MIN } from '../constants';
import { MapRailPage } from '../types';

// 左侧栏外壳：最左 40px 图标条 + 可折叠内容面板；状态全部来自 props，组件自己不读文件、不持文档。
// 页头不属于外壳：每个页面根自己提供 32px 页头，保证一页恰好一个。

/** 键盘调整侧栏宽度时每次的步长（像素） */
const RAIL_WIDTH_STEP = 8;

/**
 * 把宽度夹到侧栏允许的范围
 * @param value 目标宽度（像素）
 * @returns 夹取到 240–480 的宽度
 */
function clampWidth(value: number): number {
  return Math.min(MAP_RAIL_WIDTH_MAX, Math.max(MAP_RAIL_WIDTH_MIN, value));
}

export interface IMapRailProps {
  /** 当前选中的页面 */
  readonly page: MapRailPage;
  /** 面板是否折叠；为真时只渲染图标条、不挂载内容面板 */
  readonly collapsed: boolean;
  /** 内容面板宽度（像素）；由内联样式给出 */
  readonly width: number;
  /** 「属性」入口是否可用；为假时入口禁用并给出原因 */
  readonly canOpenProperties: boolean;
  /** 当前页内容；地图 / 图层页尚未接入时为 null，外壳照样渲染图标条与面板骨架 */
  readonly content: ReactElement | null;
  /**
   * 点图标条入口
   * @param page 目标页面
   */
  onSelectPage(page: MapRailPage): void;
  /** 点图标条底部「收起侧栏」 */
  onCollapse(): void;
  /**
   * 拖动缩放手柄过程中的实时预览
   * @param width 目标宽度（像素）
   */
  onWidthChange(width: number): void;
  /**
   * 松手或键盘调整结束时提交一次宽度
   * @param width 最终宽度（像素）
   */
  onWidthCommit(width: number): void;
}

/**
 * 左侧栏外壳：图标条 + 可折叠内容面板
 * @param props 侧栏 props
 * @returns 侧栏元素
 */
export function MapRail(props: IMapRailProps): ReactElement {
  const propertiesTitle = props.canOpenProperties ? '属性' : '当前项目未提供地图属性配置。';
  const currentTabRef = useRef<HTMLButtonElement>(null);
  const previousCollapsed = useRef(props.collapsed);
  const dragStartX = useRef(0);
  const dragStartWidth = useRef(props.width);
  const dragWidth = useRef(props.width);
  const [dragging, setDragging] = useState(false);
  // 当前页标记只在展开时给出——折叠时没有任何页面在显示，图标条不得假装「就是这一页」。
  // ref 仍按记住的页定位（见下方三个按钮），折叠后焦点才回得到那一页入口。
  const currentProperties = !props.collapsed && props.page === MapRailPage.Properties;
  const currentMaps = !props.collapsed && props.page === MapRailPage.Maps;
  const currentLayers = !props.collapsed && props.page === MapRailPage.Layers;

  useEffect((): void => {
    if (!previousCollapsed.current && props.collapsed) currentTabRef.current?.focus();

    previousCollapsed.current = props.collapsed;
  }, [props.collapsed]);

  /**
   * 按下缩放手柄：记下起点并尝试捕获指针
   * @param event 指针按下事件
   */
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    dragStartX.current = event.clientX;
    dragStartWidth.current = props.width;
    dragWidth.current = props.width;
    setDragging(true);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  /**
   * 拖动缩放手柄：实时预览夹取后的宽度
   * @param event 指针移动事件
   */
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (!dragging) return;

    const next = clampWidth(dragStartWidth.current + event.clientX - dragStartX.current);

    dragWidth.current = next;
    props.onWidthChange(next);
  };

  /**
   * 松开缩放手柄：按松手位置提交一次最终宽度
   * @param event 指针松开事件
   */
  const handlePointerUp = (event: PointerEvent<HTMLDivElement>): void => {
    if (!dragging) return;

    const next = clampWidth(dragStartWidth.current + event.clientX - dragStartX.current);

    setDragging(false);
    props.onWidthCommit(next);
  };

  /** 指针被取消：按最后一次预览宽度提交，不把拖动停在半路 */
  const handlePointerCancel = (): void => {
    if (!dragging) return;

    setDragging(false);
    props.onWidthCommit(dragWidth.current);
  };

  /**
   * 缩放手柄的键盘调整：左右方向键每次 ±8px，每次调整立即写回
   * @param event 键盘事件
   */
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;

    event.preventDefault();

    const delta = event.key === 'ArrowLeft' ? -RAIL_WIDTH_STEP : RAIL_WIDTH_STEP;

    props.onWidthCommit(clampWidth(props.width + delta));
  };

  return (
    <nav className="emap-rail" data-test-id="map-rail" aria-label="地图侧栏">
      <div className="emap-rail-bar" data-test-id="map-rail-bar">
        <button
          ref={props.page === MapRailPage.Properties ? currentTabRef : undefined}
          type="button"
          className={currentProperties ? 'emap-rail-tab is-current' : 'emap-rail-tab'}
          data-test-id="map-rail-tab-properties"
          aria-label="属性"
          aria-current={currentProperties ? 'page' : undefined}
          title={propertiesTitle}
          disabled={!props.canOpenProperties}
          onClick={(): void => props.onSelectPage(MapRailPage.Properties)}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M2 4h12M2 8h12M2 12h12" strokeLinecap="round" />
            <circle cx="5.5" cy="4" r="1.5" />
            <circle cx="10.5" cy="8" r="1.5" />
            <circle cx="6.5" cy="12" r="1.5" />
          </svg>
        </button>
        <button
          ref={props.page === MapRailPage.Maps ? currentTabRef : undefined}
          type="button"
          className={currentMaps ? 'emap-rail-tab is-current' : 'emap-rail-tab'}
          data-test-id="map-rail-tab-maps"
          aria-label="地图"
          aria-current={currentMaps ? 'page' : undefined}
          title="地图"
          onClick={(): void => props.onSelectPage(MapRailPage.Maps)}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M2 3.5 6 2l4 1.5L14 2v10l-4 1.5L6 12l-4 1.5z" strokeLinejoin="round" />
            <path d="M6 2v10M10 3.5v10" />
          </svg>
        </button>
        <button
          ref={props.page === MapRailPage.Layers ? currentTabRef : undefined}
          type="button"
          className={currentLayers ? 'emap-rail-tab is-current' : 'emap-rail-tab'}
          data-test-id="map-rail-tab-layers"
          aria-label="图层"
          aria-current={currentLayers ? 'page' : undefined}
          title="图层"
          onClick={(): void => props.onSelectPage(MapRailPage.Layers)}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M8 2 14 5 8 8 2 5z" strokeLinejoin="round" />
            <path d="M2 8l6 3 6-3" strokeLinejoin="round" />
            <path d="M2 11l6 3 6-3" strokeLinejoin="round" />
          </svg>
        </button>
        {props.collapsed ? null : (
          <button
            type="button"
            className="emap-rail-collapse"
            data-test-id="map-rail-collapse"
            aria-label="收起侧栏"
            title="收起侧栏"
            onClick={props.onCollapse}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="M10 3 5 8l5 5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>
      {props.collapsed ? null : (
        <div className="emap-rail-panel" data-test-id="map-rail-panel" style={{ width: props.width }}>
          {props.content}
          <div
            className="emap-rail-resize"
            data-test-id="map-rail-resize"
            role="separator"
            aria-orientation="vertical"
            aria-label="调整侧栏宽度"
            aria-valuenow={props.width}
            aria-valuemin={MAP_RAIL_WIDTH_MIN}
            aria-valuemax={MAP_RAIL_WIDTH_MAX}
            title="调整侧栏宽度"
            tabIndex={0}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onKeyDown={handleKeyDown}
          />
        </div>
      )}
    </nav>
  );
}
