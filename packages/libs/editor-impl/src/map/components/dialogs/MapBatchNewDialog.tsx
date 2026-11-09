import { Button, Input, InputNumber, Modal, Spin } from 'antd';
import { ReactElement, useEffect, useState } from 'react';
import { MAP_CELL_SIZE, MAP_DEFAULT_HEIGHT, MAP_DEFAULT_WIDTH } from '../../constants';
import { MAP_BATCH_ID_TEMPLATE_DEFAULT, MAP_BATCH_TITLE_TEMPLATE_DEFAULT } from '../../model/batchCreate';
import { IMapBatchCreateRequest } from '../../types';

// 批量新建弹窗：区间、两个模板、整批共用的宽高与格尺寸都收在本组件。
// 弹窗只负责收集与校验输入，不读文件、不写文件；真正的创建由面板交给宿主。

export interface IMapBatchNewDialogProps {
  /** 是否打开弹窗 */
  readonly open: boolean;
  /** 现有地图 id，用于提交前的冲突校验（忽略大小写） */
  readonly existingIds: readonly string[];
  /** 面板回填的宿主失败原因；没有失败时为 undefined */
  readonly error?: string;
  /**
   * 提交批量创建请求；失败原因由面板回填到 error
   * @param request 区间、模板与尺寸
   */
  onSubmit(request: IMapBatchCreateRequest): Promise<void>;
  /** 取消并关闭弹窗 */
  onCancel(): void;
}

/**
 * 批量新建弹窗
 * @param props 弹窗 props
 * @returns 批量新建弹窗元素
 */
export function MapBatchNewDialog(props: IMapBatchNewDialogProps): ReactElement {
  const minState = useState<number | null>(1);
  const maxState = useState<number | null>(2);
  const idTemplateState = useState(MAP_BATCH_ID_TEMPLATE_DEFAULT);
  const titleTemplateState = useState(MAP_BATCH_TITLE_TEMPLATE_DEFAULT);
  const widthState = useState<number | null>(MAP_DEFAULT_WIDTH);
  const heightState = useState<number | null>(MAP_DEFAULT_HEIGHT);
  const cellWidthState = useState<number | null>(MAP_CELL_SIZE);
  const cellHeightState = useState<number | null>(MAP_CELL_SIZE);
  const submittingState = useState(false);
  const min = minState[0];
  const setMin = minState[1];
  const max = maxState[0];
  const setMax = maxState[1];
  const idTemplate = idTemplateState[0];
  const setIdTemplate = idTemplateState[1];
  const titleTemplate = titleTemplateState[0];
  const setTitleTemplate = titleTemplateState[1];
  const width = widthState[0];
  const setWidth = widthState[1];
  const height = heightState[0];
  const setHeight = heightState[1];
  const cellWidth = cellWidthState[0];
  const setCellWidth = cellWidthState[1];
  const cellHeight = cellHeightState[0];
  const setCellHeight = cellHeightState[1];
  const submitting = submittingState[0];
  const setSubmitting = submittingState[1];

  useEffect((): void => {
    if (!props.open) return;

    setMin(1);
    setMax(2);
    setIdTemplate(MAP_BATCH_ID_TEMPLATE_DEFAULT);
    setTitleTemplate(MAP_BATCH_TITLE_TEMPLATE_DEFAULT);
    setWidth(MAP_DEFAULT_WIDTH);
    setHeight(MAP_DEFAULT_HEIGHT);
    setCellWidth(MAP_CELL_SIZE);
    setCellHeight(MAP_CELL_SIZE);
    setSubmitting(false);
  }, [
    props.open,
    setMin,
    setMax,
    setIdTemplate,
    setTitleTemplate,
    setWidth,
    setHeight,
    setCellWidth,
    setCellHeight,
    setSubmitting,
  ]);

  const submit = async (): Promise<void> => {
    if (submitting) return;

    setSubmitting(true);

    try {
      await props.onSubmit({
        min: min ?? 0,
        max: max ?? 0,
        idTemplate,
        titleTemplate,
        width: width ?? 0,
        height: height ?? 0,
        cellWidth: cellWidth ?? 0,
        cellHeight: cellHeight ?? 0,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={props.open}
      title="批量新建地图"
      width={480}
      closable={!submitting}
      maskClosable={false}
      onCancel={props.onCancel}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button
            size="small"
            autoInsertSpace={false}
            disabled={submitting}
            data-test-id="map-batch-cancel"
            onClick={props.onCancel}
          >
            取消
          </Button>
          <Button
            size="small"
            type="primary"
            autoInsertSpace={false}
            disabled={submitting}
            data-test-id="map-batch-submit"
            onClick={(): void => {
              void submit();
            }}
          >
            批量创建
          </Button>
        </div>
      }
    >
      <div data-test-id="map-batch-dialog" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <label style={{ display: 'flex', flex: 1, flexDirection: 'column', gap: 4 }}>
            <span>最小值（包括）</span>
            <InputNumber min={1} value={min} data-test-id="map-batch-min" onChange={(value): void => setMin(value)} />
          </label>
          <label style={{ display: 'flex', flex: 1, flexDirection: 'column', gap: 4 }}>
            <span>最大值（不包括）</span>
            <InputNumber min={1} value={max} data-test-id="map-batch-max" onChange={(value): void => setMax(value)} />
          </label>
        </div>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span>id 模板</span>
          <Input
            value={idTemplate}
            placeholder="例如：MT${i}"
            data-test-id="map-batch-id-template"
            onChange={(event): void => setIdTemplate(event.target.value)}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span>标题模板</span>
          <Input
            value={titleTemplate}
            placeholder="例如：第 ${i} 层"
            data-test-id="map-batch-title-template"
            onChange={(event): void => setTitleTemplate(event.target.value)}
          />
        </label>
        <div style={{ display: 'flex', gap: 8 }}>
          <label style={{ display: 'flex', flex: 1, flexDirection: 'column', gap: 4 }}>
            <span>宽度</span>
            <InputNumber
              min={1}
              value={width}
              data-test-id="map-batch-width"
              onChange={(value): void => setWidth(value)}
            />
          </label>
          <label style={{ display: 'flex', flex: 1, flexDirection: 'column', gap: 4 }}>
            <span>高度</span>
            <InputNumber
              min={1}
              value={height}
              data-test-id="map-batch-height"
              onChange={(value): void => setHeight(value)}
            />
          </label>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <label style={{ display: 'flex', flex: 1, flexDirection: 'column', gap: 4 }}>
            <span>格子宽</span>
            <InputNumber
              min={1}
              value={cellWidth}
              data-test-id="map-batch-cell-width"
              onChange={(value): void => setCellWidth(value)}
            />
          </label>
          <label style={{ display: 'flex', flex: 1, flexDirection: 'column', gap: 4 }}>
            <span>格子高</span>
            <InputNumber
              min={1}
              value={cellHeight}
              data-test-id="map-batch-cell-height"
              onChange={(value): void => setCellHeight(value)}
            />
          </label>
        </div>
        {submitting ? (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }} data-test-id="map-batch-submitting">
            <Spin size="small" />
            正在创建…
          </span>
        ) : null}
      </div>
    </Modal>
  );
}
