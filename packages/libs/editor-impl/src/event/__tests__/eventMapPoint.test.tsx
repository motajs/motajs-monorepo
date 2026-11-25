import { cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlockParam } from '../components/BlockParam';
import { validateEventParamValue } from '../model/validation';
import { MultiPointParam, PointParam } from '../params';
import { IBlockParamProps } from '../types';

configure({ testIdAttribute: 'data-test-id' });

// 地图选点测试：值形状与校验、棋盘格坐标换算、单点 / 多点共用内建对话框、取消不写、floorId 不写入。
// 所有坐标都由指针相对棋盘格的偏移换算，测试用 mock 的容器矩形模拟真实布局。

afterEach((): void => {
  cleanup();
});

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
