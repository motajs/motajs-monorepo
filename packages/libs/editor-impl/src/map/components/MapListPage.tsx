import { Button, Spin, Tooltip } from 'antd';
import { ReactElement } from 'react';
import { IMapSummary, MapPanelStatus } from '../types';
import { MapListRow } from './MapListRow';

// 地图管理页：32px 页头（「地图」+「新建地图」）+ 列表（唯一滚动区）。
// 四种非就绪态（读取中 / 读取失败 / 项目无地图 / 就绪）的文案与 UI-SPEC 逐字一致；
// 页面自己不读文件、不持文档，改名 / 排序 / 删除只上报给面板。

export interface IMapListPageProps {
  /** 面板状态；决定渲染加载中 / 读取失败 / 空态 / 就绪列表 */
  readonly status: MapPanelStatus;
  /** 宿主返回的地图清单；数组顺序就是游戏内顺序 */
  readonly summaries: readonly IMapSummary[];
  /** 清单读取失败原因；没有失败时为 undefined */
  readonly listError?: string;
  /** 当前打开的地图标识；未打开时不硬造高亮 */
  readonly currentMapId?: string;
  /** 宿主是否支持新建地图 */
  readonly canCreateMap: boolean;
  /** 改名是否可用（宿主注入了 saveMapList） */
  readonly canRename: boolean;
  /** 排序是否可用（宿主注入了 saveMapList） */
  readonly canReorder: boolean;
  /** 删除是否可用（宿主注入了 deleteMap） */
  readonly canDelete: boolean;
  /** 点页头「新建地图」：打开既有新建地图弹窗 */
  onCreate(): void;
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
 * 渲染就绪态的行列表
 * @param props 页面 props
 * @returns 列表元素
 */
function renderList(props: IMapListPageProps): ReactElement {
  return (
    <div className="emap-map-list-body" data-test-id="map-list">
      {props.summaries.map((summary) => (
        <MapListRow
          key={summary.id}
          id={summary.id}
          title={summary.name}
          secondary={summary.id}
          current={props.currentMapId === summary.id}
          editing={false}
          renameDisabled={!props.canRename}
          renameDisabledTitle="当前项目不支持重命名地图。"
          dragDisabled={!props.canReorder}
          dragDisabledTitle="当前项目不支持调整地图顺序。"
          deleteDisabled={!props.canDelete}
          deleteDisabledTitle="当前项目不支持删除地图。"
          onActivate={(): void => {
            if (props.currentMapId === summary.id) return;

            props.onSelectMap(summary.id);
          }}
          onStartRename={(): void => undefined}
          onRequestDelete={(): void => props.onRequestDelete(summary.id)}
        />
      ))}
    </div>
  );
}

/**
 * 地图管理页：页头「地图」+「新建地图」，主体按四种状态渲染
 * @param props 页面 props
 * @returns 地图管理页元素
 */
export function MapListPage(props: IMapListPageProps): ReactElement {
  const loading = props.status === MapPanelStatus.ListLoading;
  const failed = props.status === MapPanelStatus.ListError;
  const empty = !loading && !failed && props.summaries.length === 0;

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
      </div>
      {loading ? (
        <div className="emap-map-list-body">{renderLoading()}</div>
      ) : failed ? (
        <div className="emap-map-list-body">{renderError(props.listError, props.onRetryList)}</div>
      ) : empty ? (
        <div className="emap-map-list-body">{renderEmpty()}</div>
      ) : (
        renderList(props)
      )}
    </div>
  );
}
