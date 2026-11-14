import { EVENT_NEUTRAL_VERSION } from '../constants';
import { INeutralEvent } from '../types';

// 事件集子路径专用夹具：含未知块 raw 原文的中立事件样本，供转译器 raw 透传测试使用。
// 单独成文件是为了不改动同波次 Plan 04 正在读取的共享 fixtures.ts。

/**
 * 造一个含未知块 raw 原文的中立事件样本
 * @returns 新的中立事件；根块里的未知块带原始载荷
 */
export function createRawCarryingNeutralEvent(): INeutralEvent {
  return {
    version: EVENT_NEUTRAL_VERSION,
    trigger: 'on-enter',
    blocks: [
      {
        type: 'unknown.vendorBlock',
        params: {},
        bodies: {},
        values: {},
        raw: {
          kind: 'vendor',
          payload: { hp: 12, tags: ['alpha', 'beta'] },
          nested: [1, 2, 3],
        },
      },
    ],
  };
}
