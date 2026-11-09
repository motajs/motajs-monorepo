import { IMapBatchCreateRequest, IMapBatchEntry } from '../types';

// 批量新建的纯逻辑：模板展开与区间条目生成；不读文件、不碰界面。
// id / 标题模板里的序号占位符只有 `${i}` 一种，展开时逐个替换。

/** id / 标题模板里的序号占位符 */
export const MAP_BATCH_INDEX_TOKEN = '${i}';

/** 批量新建的默认 id 模板；展开后得到 MT1、MT2 等 */
export const MAP_BATCH_ID_TEMPLATE_DEFAULT = 'MT${i}';

/** 批量新建的默认标题模板；不含占位符时表示整批同名 */
export const MAP_BATCH_TITLE_TEMPLATE_DEFAULT = '第 ${i} 层';

/**
 * 判断模板是否含序号占位符；id 模板不含时输入阶段就必须报错
 * @param template 模板文本
 * @returns 含占位符时为 true
 */
export function hasMapIndexToken(template: string): boolean {
  return template.includes(MAP_BATCH_INDEX_TOKEN);
}

/**
 * 把一个模板里的序号占位符替换成给定序号
 * @param template 模板文本
 * @param index 要替换进去的序号
 * @returns 展开后的字符串
 */
export function expandMapIndexTemplate(template: string, index: number): string {
  return template.split(MAP_BATCH_INDEX_TOKEN).join(String(index));
}

/**
 * 按「最小值包括、最大值不包括」的区间生成条目
 * @param request 批量新建请求
 * @returns 按序号升序排列的条目
 */
export function resolveBatchEntries(request: IMapBatchCreateRequest): IMapBatchEntry[] {
  const entries: IMapBatchEntry[] = [];

  for (let index = request.min; index < request.max; index += 1) {
    entries.push({
      id: expandMapIndexTemplate(request.idTemplate, index),
      title: expandMapIndexTemplate(request.titleTemplate, index),
    });
  }

  return entries;
}

/**
 * 收集与现有 id 冲突、以及本批内部重复的 id；比较忽略大小写，有任意一条就整体拒绝
 * @param entries 模板展开后的条目
 * @param existingIds 现有地图 id
 * @returns 冲突的 id（保留条目里的原大小写）；没有冲突时为空数组
 */
export function collectBatchConflicts(
  entries: readonly IMapBatchEntry[],
  existingIds: readonly string[],
): readonly string[] {
  const known: Set<string> = new Set(existingIds.map((id: string) => id.toLowerCase()));
  const conflicts: string[] = [];

  for (const entry of entries) {
    const key = entry.id.toLowerCase();

    if (known.has(key)) conflicts.push(entry.id);

    known.add(key);
  }

  return conflicts;
}
