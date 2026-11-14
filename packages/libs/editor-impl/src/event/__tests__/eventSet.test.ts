import { IEventSetPort, IEventSetRecord } from '../types';
import { describe, expect, it } from 'vitest';
import { createEventCatalog } from '../eventSet';
import { createFakeEventSetPort } from './fixtures';

// 事件集查询面与端口契约测试：查询面只读端口、isInternal 由 id 前缀派生、缺失 id 返回 null、
// 端口 rejection 原样向上抛；同时用内存替身固定 list / read / write / create / remove 的单参约定。

const SAMPLE_RECORDS: readonly IEventSetRecord[] = [
  { id: '@internal/demo', trigger: 'on-enter', data: { raw: true } },
  { id: 'custom-1', trigger: 'on-touch', data: { raw: true } },
  { id: 'custom-2', trigger: 'on-leave', data: { raw: true } },
];

/**
 * 造一个所有方法都 reject 的端口，用于验证查询面不吞异常
 * @returns 方法全部失败的端口
 */
function createRejectingPort(): IEventSetPort {
  return {
    list: () => Promise.reject(new Error('list failed')),
    read: () => Promise.reject(new Error('read failed')),
    write: () => Promise.reject(new Error('write failed')),
    create: () => Promise.reject(new Error('create failed')),
    remove: () => Promise.reject(new Error('remove failed')),
  };
}

describe('createEventCatalog', () => {
  // list 把三条记录映射为三个 meta，且每次调用都重新读端口
  it('list 返回全部事件的元信息', async () => {
    const port = createFakeEventSetPort(SAMPLE_RECORDS);
    const catalog = createEventCatalog(port);

    const metas = await catalog.list();

    expect(metas).toHaveLength(3);
    expect(metas.map((meta) => meta.id)).toEqual(['@internal/demo', 'custom-1', 'custom-2']);
    expect(metas[0].trigger).toBe('on-enter');
  });

  // 以 @internal 前缀开头的事件 isInternal 为 true
  it('内部事件 isInternal 为 true', async () => {
    const port = createFakeEventSetPort(SAMPLE_RECORDS);
    const catalog = createEventCatalog(port);

    const metas = await catalog.list();

    expect(metas[0].isInternal).toBe(true);
  });

  // 作者事件 isInternal 为 false
  it('作者事件 isInternal 为 false', async () => {
    const port = createFakeEventSetPort(SAMPLE_RECORDS);
    const catalog = createEventCatalog(port);

    const metas = await catalog.list();

    expect(metas[1].isInternal).toBe(false);
    expect(metas[2].isInternal).toBe(false);
  });

  // getMeta 对存在的事件返回完整元信息
  it('getMeta 返回单条事件元信息', async () => {
    const port = createFakeEventSetPort(SAMPLE_RECORDS);
    const catalog = createEventCatalog(port);

    const meta = await catalog.getMeta('custom-1');

    expect(meta).not.toBeNull();
    expect(meta?.id).toBe('custom-1');
    expect(meta?.trigger).toBe('on-touch');
    expect(meta?.isInternal).toBe(false);
  });

  // 缺失 id 返回 null，而不是抛异常
  it('缺失 id 返回 null', async () => {
    const port = createFakeEventSetPort(SAMPLE_RECORDS);
    const catalog = createEventCatalog(port);

    const meta = await catalog.getMeta('missing-id');

    expect(meta).toBeNull();
  });

  // list 的端口 rejection 原样向上抛，不被查询面吞掉
  it('list 端口 rejection 向上抛', async () => {
    const catalog = createEventCatalog(createRejectingPort());

    await expect(catalog.list()).rejects.toThrow('list failed');
  });

  // getMeta 的端口 rejection 原样向上抛，不被查询面吞掉
  it('getMeta 端口 rejection 向上抛', async () => {
    const catalog = createEventCatalog(createRejectingPort());

    await expect(catalog.getMeta('any-id')).rejects.toThrow('read failed');
  });

  // 查询面不写端口：调用 list / getMeta 后底层记录表一字未改
  it('查询面不修改端口数据', async () => {
    const port = createFakeEventSetPort(SAMPLE_RECORDS);
    const catalog = createEventCatalog(port);

    await catalog.list();
    await catalog.getMeta('custom-2');

    expect(port.records.size).toBe(3);
    expect(port.records.get('custom-2')?.trigger).toBe('on-leave');
  });

  // list 每次调用都重新读端口：端口新增一条后再次 list 能看到它
  it('list 每次调用都重新读端口', async () => {
    const port = createFakeEventSetPort(SAMPLE_RECORDS);
    const catalog = createEventCatalog(port);

    expect(await catalog.list()).toHaveLength(3);

    port.records.set('custom-3', { id: 'custom-3', trigger: 'on-battle', data: null });

    expect(await catalog.list()).toHaveLength(4);
  });
});

describe('IEventSetPort 契约', () => {
  // read 缺失返回 null
  it('read 缺失返回 null', async () => {
    const port = createFakeEventSetPort([]);

    expect(await port.read('missing-id')).toBeNull();
  });

  // create 单参写入后可读回同一条记录
  it('create(record) 写入后可读回', async () => {
    const port = createFakeEventSetPort([]);
    const record: IEventSetRecord = { id: 'custom-new', trigger: 'on-enter', data: { ok: true } };

    await port.create(record);

    expect(await port.read('custom-new')).toBe(record);
  });

  // write 单参覆盖已有记录后可读回新内容
  it('write(record) 覆盖后可读回新内容', async () => {
    const port = createFakeEventSetPort(SAMPLE_RECORDS);

    await port.write({ id: 'custom-1', trigger: 'on-battle', data: { updated: true } });

    const record = await port.read('custom-1');
    expect(record?.trigger).toBe('on-battle');
  });

  // remove 删除后 read 返回 null
  it('remove(id) 删除后 read 返回 null', async () => {
    const port = createFakeEventSetPort(SAMPLE_RECORDS);

    await port.remove('custom-1');

    expect(await port.read('custom-1')).toBeNull();
  });

  // 端口写失败用 rejected Promise 表达，不返回错误对象
  it('写失败以 rejected Promise 表达', async () => {
    const port = createFakeEventSetPort(SAMPLE_RECORDS);
    port.failingWriteIds.add('custom-1');

    await expect(port.write({ id: 'custom-1', trigger: 'on-enter', data: null })).rejects.toThrow();
  });
});
