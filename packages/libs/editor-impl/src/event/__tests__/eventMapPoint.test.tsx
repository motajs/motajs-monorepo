import { cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlockParam } from '../components/BlockParam';
import { EventMapPointDialog } from '../components/EventMapPointDialog';
import { EVENT_MAP_POINT_CELL_SIZE, EVENT_MAP_POINT_COLUMNS, EVENT_MAP_POINT_ROWS } from '../constants';
import { resolveEventMapPointCell } from '../model/mapPoint';
import { validateEventParamValue } from '../model/validation';
import { MultiPointParam, PointParam } from '../params';
import { IBlockParamProps } from '../types';

configure({ testIdAttribute: 'data-test-id' });

// 地图选点测试：值形状与校验、棋盘格坐标换算、单点 / 多点共用内建对话框、取消不写、floorId 不写入。
// 所有坐标都由指针相对棋盘格的偏移换算，测试用 mock 的容器矩形模拟真实布局。

afterEach((): void => {
  cleanup();
});

const BOARD_WIDTH = EVENT_MAP_POINT_COLUMNS * EVENT_MAP_POINT_CELL_SIZE;
const BOARD_HEIGHT = EVENT_MAP_POINT_ROWS * EVENT_MAP_POINT_CELL_SIZE;

/**
 * 给棋盘格容器装一个固定矩形：jsdom 默认所有元素尺寸都是 0
 */
function mockBoardRect(): void {
  const board = screen.getByTestId('event-map-point-board');

  board.getBoundingClientRect = (): DOMRect => new DOMRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
}

/**
 * 点击棋盘格上指定的格
 * @param column 列下标
 * @param row 行下标
 */
function clickCell(column: number, row: number): void {
  fireEvent.click(screen.getByTestId('event-map-point-board'), {
    clientX: column * EVENT_MAP_POINT_CELL_SIZE + EVENT_MAP_POINT_CELL_SIZE / 2,
    clientY: row * EVENT_MAP_POINT_CELL_SIZE + EVENT_MAP_POINT_CELL_SIZE / 2,
  });
}

/**
 * 造一份参数控件入参
 * @param param 参数实例
 * @param value 当前值
 * @param onChange 提交回调
 * @returns 参数 props
 */
function createProps(
  param: IBlockParamProps['param'],
  value: unknown,
  onChange: (next: unknown) => void = vi.fn(),
): IBlockParamProps {
  return { path: '0', param, paramIndex: 0, value, onChange };
}

describe('地图值校验', () => {
  // 单点只接受长度 2 / 3、前两项为有限数的元组
  it('单点接受有限数元组，拒绝非法形状', () => {
    const param = new PointParam();

    expect(validateEventParamValue(param, [1, 2]).ok).toBe(true);
    expect(validateEventParamValue(param, [1, 2, 'floor-1']).ok).toBe(true);
    expect(validateEventParamValue(param, [1]).ok).toBe(false);
    expect(validateEventParamValue(param, ['1', 2]).ok).toBe(false);
    expect(validateEventParamValue(param, [Number.NaN, 2]).ok).toBe(false);
    expect(validateEventParamValue(param, [1, Number.POSITIVE_INFINITY]).ok).toBe(false);
    expect(validateEventParamValue(param, [1, 2, '']).ok).toBe(false);
  });

  // 多点要求每个元素都合法
  it('多点逐个校验元素', () => {
    const param = new MultiPointParam();

    expect(
      validateEventParamValue(param, [
        [1, 2],
        [3, 4],
      ]).ok,
    ).toBe(true);
    expect(validateEventParamValue(param, []).ok).toBe(true);
    expect(validateEventParamValue(param, [[1, 2], [3]]).ok).toBe(false);
    expect(validateEventParamValue(param, [[1, 2], 'x']).ok).toBe(false);
    expect(validateEventParamValue(param, [1, 2]).ok).toBe(false);
  });
});

describe('内建对话框入口', () => {
  // 单点与多点都打开同一个内建棋盘格对话框，且不再请求宿主选点能力
  it('单点与多点都走内建对话框且不调用宿主选点', () => {
    const singlePick = vi.fn();
    const multiPick = vi.fn();
    const single = render(<BlockParam {...createProps(new PointParam(), [1, 2])} onPickPoint={singlePick} />);

    fireEvent.click(screen.getByRole('textbox'));

    expect(screen.getByTestId('event-map-point-board')).not.toBeNull();
    expect(singlePick).not.toHaveBeenCalled();

    single.unmount();
    cleanup();

    render(<BlockParam {...createProps(new MultiPointParam(), [[1, 2]])} onPickPoint={multiPick} />);
    fireEvent.click(screen.getByRole('textbox'));

    expect(screen.getByTestId('event-map-point-board')).not.toBeNull();
    expect(multiPick).not.toHaveBeenCalled();
  });
});

describe('棋盘格坐标换算', () => {
  // 正常尺寸下按比例换算到格，落在格范围内
  it('按容器尺寸换算格坐标', () => {
    expect(resolveEventMapPointCell(0, 0, BOARD_WIDTH, BOARD_HEIGHT)).toEqual([0, 0]);
    expect(resolveEventMapPointCell(30, 30, BOARD_WIDTH, BOARD_HEIGHT)).toEqual([1, 1]);
    expect(resolveEventMapPointCell(BOARD_WIDTH - 1, BOARD_HEIGHT - 1, BOARD_WIDTH, BOARD_HEIGHT)).toEqual([
      EVENT_MAP_POINT_COLUMNS - 1,
      EVENT_MAP_POINT_ROWS - 1,
    ]);
  });

  // 0 尺寸容器不做除法，直接返回 null
  it('0 尺寸返回 null 且不产生 NaN', () => {
    expect(resolveEventMapPointCell(10, 10, 0, BOARD_HEIGHT)).toBeNull();
    expect(resolveEventMapPointCell(10, 10, BOARD_WIDTH, 0)).toBeNull();
    expect(resolveEventMapPointCell(Number.NaN, 10, BOARD_WIDTH, BOARD_HEIGHT)).toBeNull();
  });
});

describe('单点棋盘格对话框', () => {
  // 点击某格得到预期坐标，并画出选中方框；确定后才提交
  it('选点、显示高亮、确定提交', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <EventMapPointDialog
        open
        title="选择坐标"
        multiple={false}
        points={[]}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    mockBoardRect();
    clickCell(1, 2);

    expect(screen.getByTestId('event-map-point-marker-0')).not.toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('event-map-point-confirm'));

    expect(onConfirm).toHaveBeenCalledWith({ points: [[1, 2]] });
  });

  // 取消路径不提交任何点集
  it('取消不写', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <EventMapPointDialog
        open
        title="选择坐标"
        multiple={false}
        points={[[5, 6]]}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    mockBoardRect();
    clickCell(1, 2);
    fireEvent.click(screen.getByTestId('event-map-point-cancel'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe('多点棋盘格对话框', () => {
  // 多点可连续加、逐条移除，确定时一次性提交元组数组
  it('连续加、逐条移除、一次提交', () => {
    const onConfirm = vi.fn();

    render(<EventMapPointDialog open title="选择坐标" multiple points={[]} onConfirm={onConfirm} onCancel={vi.fn()} />);
    mockBoardRect();
    clickCell(1, 2);
    clickCell(3, 4);

    expect(screen.getByTestId('event-map-point-marker-1')).not.toBeNull();

    fireEvent.click(screen.getAllByRole('button', { name: '移除' })[0]);
    fireEvent.click(screen.getByTestId('event-map-point-confirm'));

    expect(onConfirm).toHaveBeenCalledWith({ points: [[3, 4]] });
  });
});

describe('块上的提交形状', () => {
  // 单点确定只写一个二元组
  it('单点写入二元组', () => {
    const onChange = vi.fn();

    render(<BlockParam {...createProps(new PointParam(), undefined, onChange)} />);
    fireEvent.click(screen.getByRole('textbox'));
    mockBoardRect();
    clickCell(2, 3);
    fireEvent.click(screen.getByTestId('event-map-point-confirm'));

    expect(onChange).toHaveBeenCalledWith([2, 3]);
  });

  // 多点确定一次性写入元组数组，且每个点都只有 x / y 两项（不写 floorId）
  it('多点写入元组数组且不含 floorId', () => {
    const onChange = vi.fn();

    render(<BlockParam {...createProps(new MultiPointParam(), [], onChange)} />);
    fireEvent.click(screen.getByRole('textbox'));
    mockBoardRect();
    clickCell(1, 2);
    clickCell(3, 4);
    fireEvent.click(screen.getByTestId('event-map-point-confirm'));

    expect(onChange).toHaveBeenCalledWith([
      [1, 2],
      [3, 4],
    ]);

    const value = onChange.mock.calls[0][0] as readonly (readonly number[])[];

    expect(value.every((point): boolean => point.length === 2)).toBe(true);
  });

  // 取消对话框不改原值
  it('取消不改原值', () => {
    const onChange = vi.fn();

    render(<BlockParam {...createProps(new MultiPointParam(), [[1, 2]], onChange)} />);
    fireEvent.click(screen.getByRole('textbox'));
    mockBoardRect();
    clickCell(3, 4);
    fireEvent.click(screen.getByTestId('event-map-point-cancel'));

    expect(onChange).not.toHaveBeenCalled();
  });
});
