import { describe, expect, it } from 'vitest';
import { resolveMapLayout } from '../model/layout';

// K-01 的画布算术诊断：先固定「哪些缩放档给出整数画布宽、哪些给出小数」这一现状事实，
// 让后续取整修复有可重跑的对照，而不是靠临时脚本或手工记数。
// 缩放档位固定为 0.5–2、步进 0.05 共 31 档；用整数计数 0.5 + i × 0.05 避免浮点累加漂移。

describe('K-01 画布宽度的现状数值特征', () => {
  // 0.5–2 共 31 档：整数档恰好 7 个（0.5 / 0.75 / 1 / 1.25 / 1.5 / 1.75 / 2），其余 24 档是小数
  it('31 档里整数档 7 个、非整数档 24 个', () => {
    const integerZooms: number[] = [];
    let integerCount = 0;

    for (let index = 0; index <= 30; index += 1) {
      const zoom = 0.5 + index * 0.05;
      const layout = resolveMapLayout({ zoom, viewportColumns: 13, viewportRows: 13, availableWidth: 0 });

      if (Number.isInteger(layout.canvasWidth)) {
        integerCount += 1;
        integerZooms.push(Math.round(zoom * 100));
      }
    }

    expect(integerCount).toBe(7);
    expect(31 - integerCount).toBe(24);
    expect(integerZooms).toEqual([50, 75, 100, 125, 150, 175, 200]);
  });

  // 用户报的三个倍率 1.1 / 1.3 / 1.35 全部落在小数档，与「小数尺寸导致浏览器取整差」假设吻合
  it('1.1 / 1.3 / 1.35 都是非整数档', () => {
    for (const zoom of [1.1, 1.3, 1.35]) {
      const layout = resolveMapLayout({ zoom, viewportColumns: 13, viewportRows: 13, availableWidth: 0 });

      expect(Number.isInteger(layout.canvasWidth)).toBe(false);
    }
  });

  // 1.1 的画布宽是 457.6（13 × 32 × 1.1），1.3 是 540.8，1.35 是 561.6；保留浮点误差 5 位小数
  it('三个小数档的画布宽与数值表一致', () => {
    const zoomValues = [1.1, 1.3, 1.35];
    const expectedWidths = [457.6, 540.8, 561.6];

    for (let index = 0; index < zoomValues.length; index += 1) {
      const layout = resolveMapLayout({
        zoom: zoomValues[index],
        viewportColumns: 13,
        viewportRows: 13,
        availableWidth: 0,
      });

      expect(layout.canvasWidth).toBeCloseTo(expectedWidths[index], 5);
      expect(layout.canvasHeight).toBeCloseTo(expectedWidths[index], 5);
    }
  });
});
