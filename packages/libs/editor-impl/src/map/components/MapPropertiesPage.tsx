import { Button, Spin } from 'antd';
import { ReactElement } from 'react';
import { TableGrid, TablePanelStatus } from '../../shared/schemaForm/components/TableGrid';
import { parseFieldPath } from '../../shared/schemaForm/model/fieldPath';
import { ITableRowNode } from '../../shared/schemaForm/types';

// 属性页：左侧栏「属性」入口的页面根；原属性抽屉正文原样搬入，四态与表单模式都不变。
// 页头只有标题、没有动作按钮；唯一滚动区是 `.emap-properties-body`。

export interface IMapPropertiesPageProps {
  /** 属性域的加载状态 */
  readonly status: TablePanelStatus;
  /** 属性表单的行树 */
  readonly rows: readonly ITableRowNode[];
  /** 加载失败的原因；没有失败时为 undefined */
  readonly error?: string;
  /**
   * 提交一个属性字段
   * @param path 字段路径段数组
   * @param value 新值
   */
  onChange(path: readonly (string | number)[], value: unknown): void;
  /** 加载失败后的「重试」 */
  onRetry(): void;
}

/**
 * 渲染属性页正文：加载与失败由页面自己给文案，其余状态交给表单引擎
 * @param props 属性页 props
 * @returns 正文元素
 */
function renderBody(props: IMapPropertiesPageProps): ReactElement {
  if (props.status === TablePanelStatus.Loading) {
    return (
      <div className="emap-properties-state" data-test-id="map-rail-properties-loading">
        <Spin size="small" />
        <span>正在加载地图属性…</span>
      </div>
    );
  }

  if (props.status === TablePanelStatus.Error) {
    return (
      <div className="emap-properties-state" data-test-id="map-rail-properties-error" title={props.error}>
        <div className="emap-properties-error-title">地图属性加载失败</div>
        <div className="emap-properties-error-detail">请稍后重试。</div>
        <Button size="small" autoInsertSpace={false} onClick={props.onRetry}>
          重试
        </Button>
      </div>
    );
  }

  if (props.status === TablePanelStatus.NoTarget) {
    return (
      <div className="emap-empty">
        <div className="emap-empty-title">尚未打开地图</div>
        <div className="emap-empty-body">打开一张地图后，这里会显示它的属性。</div>
      </div>
    );
  }

  return (
    <TableGrid
      status={props.status}
      rows={props.rows}
      formMode
      onChange={(key: string, value: unknown): void => props.onChange(parseFieldPath(key), value)}
    />
  );
}

/**
 * 属性页：页头「属性」+ 唯一的属性表单主体
 * @param props 属性页 props
 * @returns 属性页元素
 */
export function MapPropertiesPage(props: IMapPropertiesPageProps): ReactElement {
  return (
    <div className="emap-rail-page" data-test-id="map-rail-page-properties">
      <div className="emap-rail-header">
        <span className="emap-rail-title">属性</span>
      </div>
      <div className="emap-properties" data-test-id="map-rail-properties">
        <div className="emap-properties-body">{renderBody(props)}</div>
      </div>
    </div>
  );
}
