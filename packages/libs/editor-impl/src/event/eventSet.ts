import { EVENT_INTERNAL_ID_PREFIX } from './constants';
import { IEventCatalog, IEventMeta, IEventSetPort, IEventSetRecord } from './types';

// 事件集只读查询面：宿主注入读写端口，编辑器只通过它列出 / 读取事件元信息。
// 查询面不写端口、不缓存、不解释 data；isInternal 一律由 id 前缀派生，不存进宿主数据。

/**
 * 判断事件 id 是否为内部事件
 * @param id 事件 id
 * @returns 以内部前缀开头时为 true
 */
function isInternalEventId(id: string): boolean {
  return id.startsWith(EVENT_INTERNAL_ID_PREFIX);
}

/**
 * 把一条宿主记录映射为编辑器只读元信息
 * @param record 宿主事件记录
 * @returns 编辑器事件元信息
 */
function toEventMeta(record: IEventSetRecord): IEventMeta {
  return { id: record.id, trigger: record.trigger, isInternal: isInternalEventId(record.id) };
}

/**
 * 用事件集端口组装一个只读查询面
 * @param port 宿主持有的事件集读写端口
 * @returns 只读事件查询面
 */
export function createEventCatalog(port: IEventSetPort): IEventCatalog {
  return {
    async list(): Promise<readonly IEventMeta[]> {
      const records = await port.list();
      return records.map(toEventMeta);
    },
    async getMeta(id: string): Promise<IEventMeta | null> {
      const record = await port.read(id);
      if (record === null) return null;
      return toEventMeta(record);
    },
  };
}
