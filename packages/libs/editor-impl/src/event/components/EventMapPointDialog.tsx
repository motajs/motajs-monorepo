import { Button, Modal } from 'antd';
import { CSSProperties, MouseEvent, ReactElement, useState } from 'react';
import {
  EVENT_MAP_POINT_CELL_SIZE,
  EVENT_MAP_POINT_COLUMNS,
  EVENT_MAP_POINT_MAX_POINTS,
  EVENT_MAP_POINT_ROWS,
} from '../constants';
import { resolveEventMapPointCell } from '../model/mapPoint';
import {
  EventMapPointListValue,
  EventMapPointValue,
  IEventMapPointDialogProps,
  IEventMapPointDialogResult,
} from '../types';

// 地图选点棋盘格对话框：用一张 CSS 渐变铺出的棋盘格代替真实地图，零新依赖。
// 单点 / 多点共用同一个组件：multiple 决定点击是替换还是追加；取消不写，确定才把点集交给调用方。
// 本期不写 floorId，所有点都是长度 2 的坐标元组。

/** 棋盘格容器的尺寸与单格尺寸变量 */
interface IMapPointBoardStyle extends CSSProperties {
  /** 单格边长（像素）；棋盘格渐变按它铺格 */
  '--eevent-map-point-cell-size': string;
}

/**
 * 棋盘格选点对话框
 * @param props 打开态、标题、是否多点、初始点集与确认 / 取消回调
 * @returns 受控 antd Modal
 */
export function EventMapPointDialog(props: IEventMapPointDialogProps): ReactElement {
  const [points, setPoints] = useState<readonly EventMapPointValue[]>((): readonly EventMapPointValue[] =>
    props.points.slice(0, EVENT_MAP_POINT_MAX_POINTS),
  );
  const boardStyle: IMapPointBoardStyle = {
    width: EVENT_MAP_POINT_COLUMNS * EVENT_MAP_POINT_CELL_SIZE,
    height: EVENT_MAP_POINT_ROWS * EVENT_MAP_POINT_CELL_SIZE,
    '--eevent-map-point-cell-size': `${EVENT_MAP_POINT_CELL_SIZE}px`,
  };

  // 点击棋盘格：按容器尺寸换算成格坐标；换算不出发（0 尺寸 / 非有限偏移）就直接忽略
  const handleBoardClick = (event: MouseEvent<HTMLDivElement>): void => {
    const rect = event.currentTarget.getBoundingClientRect();
    const cell = resolveEventMapPointCell(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);

    if (cell === null) return;

    setPoints((previous): readonly EventMapPointValue[] => {
      if (!props.multiple) return [cell];
      if (previous.length >= EVENT_MAP_POINT_MAX_POINTS) return previous;

      return [...previous, cell];
    });
  };

  // 逐条移除一个已选点；只在多点模式出现
  const handleRemove = (index: number): void => {
    setPoints((previous): readonly EventMapPointValue[] => previous.filter((_, current): boolean => current !== index));
  };

  // 确定：只有这一步会把草稿点集交给调用方；取消路径不产生任何写入
  const handleConfirm = (): void => {
    const result: IEventMapPointDialogResult = { points };

    props.onConfirm(result);
  };

  return (
    <Modal
      open={props.open}
      title={props.title}
      width={480}
      style={{ maxWidth: 'calc(100vw - 32px)' }}
      closable={false}
      maskClosable={false}
      onCancel={props.onCancel}
      footer={[
        <Button key="cancel" data-test-id="event-map-point-cancel" onClick={props.onCancel}>
          取消
        </Button>,
        <Button
          key="confirm"
          type="primary"
          data-test-id="event-map-point-confirm"
          disabled={!props.multiple && points.length === 0}
          onClick={handleConfirm}
        >
          确定
        </Button>,
      ]}
    >
      <div className="eevent-map-point-dialog">
        <div
          className="eevent-map-point-board"
          data-test-id="event-map-point-board"
          style={boardStyle}
          onClick={handleBoardClick}
        >
          {points.map((point, index): ReactElement => (
            <span
              key={`${point[0]}-${point[1]}-${index}`}
              className="eevent-map-point-marker"
              data-test-id={`event-map-point-marker-${index}`}
              style={{
                left: point[0] * EVENT_MAP_POINT_CELL_SIZE,
                top: point[1] * EVENT_MAP_POINT_CELL_SIZE,
                width: EVENT_MAP_POINT_CELL_SIZE,
                height: EVENT_MAP_POINT_CELL_SIZE,
              }}
            />
          ))}
        </div>
        {props.multiple && points.length > 0 ? (
          <ul className="eevent-map-point-list">
            {points.map((point, index): ReactElement => (
              <li key={`${point[0]}-${point[1]}-${index}`} className="eevent-map-point-list-item">
                <span className="eevent-map-point-cell-label">{`(${point[0]}, ${point[1]})`}</span>
                <Button size="small" autoInsertSpace={false} onClick={(): void => handleRemove(index)}>
                  移除
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Modal>
  );
}
