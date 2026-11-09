import { Button, Input, InputNumber, Modal, Spin } from 'antd';
import { ReactElement, useEffect, useState } from 'react';
import {
  MAP_DEFAULT_CELL_HEIGHT,
  MAP_DEFAULT_CELL_WIDTH,
  MAP_DEFAULT_HEIGHT,
  MAP_DEFAULT_WIDTH,
} from '../../constants';
import {
  collectBatchConflicts,
  hasMapIndexToken,
  MAP_BATCH_ID_TEMPLATE_DEFAULT,
  MAP_BATCH_TITLE_TEMPLATE_DEFAULT,
  resolveBatchEntries,
} from '../../model/batchCreate';
import { IMapBatchCreateOutcome, IMapBatchCreateRequest, IMapDefaultSize } from '../../types';

// 批量新建弹窗：区间、两个模板、整批共用的宽高与格尺寸都收在本组件。
// 弹窗只负责收集与校验输入，不读文件、不写文件；真正的创建由面板交给宿主。

export interface IMapBatchNewDialogProps {
  /** 是否打开弹窗 */
  readonly open: boolean;
  /** 现有地图 id，用于提交前的冲突校验（忽略大小写） */
  readonly existingIds: readonly string[];
  /** 宿主配置的默认建图尺寸；缺省字段各自回落到 32 */
  readonly defaults?: IMapDefaultSize;
  /** 面板回填的宿主失败原因；没有失败时为 undefined */
  readonly error?: string;
  /** 写盘中途失败的结果；没有局部失败时为 undefined */
  readonly partial?: IMapBatchCreateOutcome;
  /**
   * 提交批量创建请求；失败原因由面板回填到 error
   * @param request 区间、模板与尺寸
   */
  onSubmit(request: IMapBatchCreateRequest): Promise<void>;
  /** 取消并关闭弹窗 */
  onCancel(): void;
}

/**
 * 判断一个数字框的值是否为正整数
 * @param value 数字框的值
 * @returns 为正整数时为 true
 */
function isPositiveInteger(value: number | null): boolean {
  return value !== null && Number.isInteger(value) && value >= 1;
}

/**
 * 校验区间：最小值与最大值都必须是正整数，且最小值小于最大值
 * @param min 最小值（包括）
 * @param max 最大值（不包括）
 * @returns 首个错误文案；通过时为 null
 */
function validateRange(min: number | null, max: number | null): string | null {
  if (!isPositiveInteger(min)) return '最小值必须是正整数。';
  if (!isPositiveInteger(max)) return '最大值必须是正整数。';
  if (min! >= max!) return '最小值必须小于最大值。';

  return null;
}

/**
 * 校验整批共用的尺寸：宽、高、格子宽与格子高都必须是正整数
 * @param width 地图宽度
 * @param height 地图高度
 * @param cellWidth 格子宽
 * @param cellHeight 格子高
 * @returns 首个错误文案；通过时为 null
 */
function validateSizes(
  width: number | null,
  height: number | null,
  cellWidth: number | null,
  cellHeight: number | null,
): string | null {
  if (!isPositiveInteger(width)) return '宽度必须是正整数。';
  if (!isPositiveInteger(height)) return '高度必须是正整数。';
  if (!isPositiveInteger(cellWidth)) return '格子宽必须是正整数。';
  if (!isPositiveInteger(cellHeight)) return '格子高必须是正整数。';

  return null;
}

/**
 * 把冲突 id 列表翻译成可显示的文案
 * @param conflicts 冲突的地图 id
 * @returns 对话框级错误文案
 */
function describeConflicts(conflicts: readonly string[]): string {
  return `地图 id 已存在（不区分大小写）：${conflicts.join('、')}。`;
}

/**
 * 把局部失败结果翻译成可显示的文案
 * @param outcome 写盘中途失败的结果
 * @returns 局部失败报告
 */
function describePartial(outcome: IMapBatchCreateOutcome): string {
  const created = outcome.createdIds.length === 0 ? '无' : outcome.createdIds.join('、');
  const reason = outcome.error ?? '未知原因';

  if (outcome.failedId === undefined) return `已创建：${created}；${reason}`;

  return `已创建：${created}；${outcome.failedId} 失败：${reason}`;
}

/**
 * 批量新建弹窗
 * @param props 弹窗 props
 * @returns 批量新建弹窗元素
 */
export function MapBatchNewDialog(props: IMapBatchNewDialogProps): ReactElement {
  const defaultWidth = props.defaults?.width ?? MAP_DEFAULT_WIDTH;
  const defaultHeight = props.defaults?.height ?? MAP_DEFAULT_HEIGHT;
  const defaultCellWidth = props.defaults?.cellWidth ?? MAP_DEFAULT_CELL_WIDTH;
  const defaultCellHeight = props.defaults?.cellHeight ?? MAP_DEFAULT_CELL_HEIGHT;
  const minState = useState<number | null>(1);
  const maxState = useState<number | null>(2);
  const idTemplateState = useState(MAP_BATCH_ID_TEMPLATE_DEFAULT);
  const titleTemplateState = useState(MAP_BATCH_TITLE_TEMPLATE_DEFAULT);
  const widthState = useState<number | null>(defaultWidth);
  const heightState = useState<number | null>(defaultHeight);
  const cellWidthState = useState<number | null>(defaultCellWidth);
  const cellHeightState = useState<number | null>(defaultCellHeight);
  const idTemplateErrorState = useState<string | undefined>(undefined);
  const errorTextState = useState<string | undefined>(undefined);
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
  const idTemplateError = idTemplateErrorState[0];
  const setIdTemplateError = idTemplateErrorState[1];
  const errorText = errorTextState[0];
  const setErrorText = errorTextState[1];
  const submitting = submittingState[0];
  const setSubmitting = submittingState[1];
  const dialogError = props.error ?? errorText;

  useEffect((): void => {
    if (!props.open) return;

    setMin(1);
    setMax(2);
    setIdTemplate(MAP_BATCH_ID_TEMPLATE_DEFAULT);
    setTitleTemplate(MAP_BATCH_TITLE_TEMPLATE_DEFAULT);
    setWidth(defaultWidth);
    setHeight(defaultHeight);
    setCellWidth(defaultCellWidth);
    setCellHeight(defaultCellHeight);
    setIdTemplateError(undefined);
    setErrorText(undefined);
    setSubmitting(false);
  }, [
    props.open,
    defaultWidth,
    defaultHeight,
    defaultCellWidth,
    defaultCellHeight,
    setMin,
    setMax,
    setIdTemplate,
    setTitleTemplate,
    setWidth,
    setHeight,
    setCellWidth,
    setCellHeight,
    setIdTemplateError,
    setErrorText,
    setSubmitting,
  ]);

  const submit = async (): Promise<void> => {
    if (submitting) return;

    const tokenMissing = !hasMapIndexToken(idTemplate);
    const rangeMessage = validateRange(min, max);
    const sizeMessage = validateSizes(width, height, cellWidth, cellHeight);
    const validMin = min ?? 0;
    const validMax = max ?? 0;
    const validWidth = width ?? 0;
    const validHeight = height ?? 0;
    const validCellWidth = cellWidth ?? 0;
    const validCellHeight = cellHeight ?? 0;
    let conflictMessage: string | null = null;

    if (!tokenMissing && rangeMessage === null && sizeMessage === null) {
      const entries = resolveBatchEntries({
        min: validMin,
        max: validMax,
        idTemplate,
        titleTemplate,
        width: validWidth,
        height: validHeight,
        cellWidth: validCellWidth,
        cellHeight: validCellHeight,
      });
      const conflicts = collectBatchConflicts(entries, props.existingIds);

      if (conflicts.length > 0) conflictMessage = describeConflicts(conflicts);
    }

    setIdTemplateError(tokenMissing ? 'id 模板必须包含 ${i}，它会被替换成序号。' : undefined);
    setErrorText(rangeMessage ?? sizeMessage ?? conflictMessage ?? undefined);

    if (tokenMissing || rangeMessage !== null || sizeMessage !== null || conflictMessage !== null) return;

    setSubmitting(true);

    try {
      await props.onSubmit({
        min: validMin,
        max: validMax,
        idTemplate,
        titleTemplate,
        width: validWidth,
        height: validHeight,
        cellWidth: validCellWidth,
        cellHeight: validCellHeight,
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
          {idTemplateError === undefined ? null : (
            <span
              data-test-id="map-batch-id-template-error"
              style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
            >
              {idTemplateError}
            </span>
          )}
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
        {dialogError === undefined ? null : (
          <span data-test-id="map-batch-error" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
            {dialogError}
          </span>
        )}
        {props.partial === undefined ? null : (
          <span data-test-id="map-batch-partial" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
            {describePartial(props.partial)}
          </span>
        )}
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
