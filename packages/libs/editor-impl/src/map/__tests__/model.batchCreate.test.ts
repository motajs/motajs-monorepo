import { describe, expect, it } from 'vitest';
import {
  collectBatchConflicts,
  expandMapIndexTemplate,
  hasMapIndexToken,
  MAP_BATCH_ID_TEMPLATE_DEFAULT,
  MAP_BATCH_TITLE_TEMPLATE_DEFAULT,
  resolveBatchEntries,
} from '../model/batchCreate';
import { IMapBatchCreateRequest } from '../types';

// 批量新建纯逻辑的用例：占位符判断、展开序号、区间语义、批内自冲突与与现有 id 的忽略大小写冲突。

/**
 * 造一份默认的批量新建请求
 * @param overrides 覆盖个别字段
 * @returns 批量新建请求
 */
function createRequest(overrides: Partial<IMapBatchCreateRequest> = {}): IMapBatchCreateRequest {
  return {
    min: 1,
    max: 2,
    idTemplate: MAP_BATCH_ID_TEMPLATE_DEFAULT,
    titleTemplate: MAP_BATCH_TITLE_TEMPLATE_DEFAULT,
    width: 32,
    height: 32,
    cellWidth: 32,
    cellHeight: 32,
    ...overrides,
  };
}

describe('hasMapIndexToken', () => {
  // 默认模板含占位符；不含占位符的 id 模板被判为缺少序号
  it('判断模板是否含序号占位符', () => {
    expect(hasMapIndexToken(MAP_BATCH_ID_TEMPLATE_DEFAULT)).toBe(true);
    expect(hasMapIndexToken('MT')).toBe(false);
    expect(hasMapIndexToken('第 ${i} 层')).toBe(true);
    expect(hasMapIndexToken('同名')).toBe(false);
  });
});

describe('expandMapIndexTemplate', () => {
  // 占位符被逐个替换成同一序号；不含占位符时原样返回
  it('把占位符替换成给定序号', () => {
    expect(expandMapIndexTemplate('MT${i}', 7)).toBe('MT7');
    expect(expandMapIndexTemplate('第${i}层-${i}', 2)).toBe('第2层-2');
    expect(expandMapIndexTemplate('同名', 3)).toBe('同名');
  });
});

describe('resolveBatchEntries', () => {
  // 区间语义：最小值包括、最大值不包括
  it('按最小值包括、最大值不包括生成条目', () => {
    const entries = resolveBatchEntries(createRequest({ min: 1, max: 4 }));

    expect(entries.map((entry) => entry.id)).toEqual(['MT1', 'MT2', 'MT3']);
    expect(entries.map((entry) => entry.title)).toEqual(['第 1 层', '第 2 层', '第 3 层']);
  });

  // 标题模板不含占位符时整批同名，id 仍然逐个展开
  it('标题模板不含占位符时整批同名', () => {
    const entries = resolveBatchEntries(createRequest({ min: 1, max: 3, titleTemplate: '同名' }));

    expect(entries.map((entry) => entry.id)).toEqual(['MT1', 'MT2']);
    expect(entries.map((entry) => entry.title)).toEqual(['同名', '同名']);
  });
});

describe('collectBatchConflicts', () => {
  // 与现有 id 的冲突忽略大小写
  it('与现有 id 冲突时忽略大小写', () => {
    const entries = resolveBatchEntries(createRequest());

    expect(collectBatchConflicts(entries, ['mt1'])).toEqual(['MT1']);
    expect(collectBatchConflicts(entries, ['MT1'])).toEqual(['MT1']);
  });

  // 本批内部重复同样算冲突；没有冲突时为空数组
  it('收集批内自冲突且无冲突时为空', () => {
    expect(
      collectBatchConflicts(
        [
          { id: 'MT1', title: '一' },
          { id: 'mt1', title: '二' },
        ],
        [],
      ),
    ).toEqual(['mt1']);
    expect(collectBatchConflicts(resolveBatchEntries(createRequest()), ['m1'])).toEqual([]);
  });
});
