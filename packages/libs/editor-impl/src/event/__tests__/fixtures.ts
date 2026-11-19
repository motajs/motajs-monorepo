import { EVENT_NEUTRAL_VERSION } from '../constants';
import {
  BlockParamKind,
  EventLayoutItemKind,
  EventSlotKind,
  IEventBlockNode,
  IEventBlockSchema,
  IEventSetPort,
  IEventSetRecord,
  IEventTranslateResult,
  IEventTranslator,
  INeutralEvent,
} from '../types';

// 事件子路径测试自持的夹具：测试 schema、内存事件集端口、确定性转译器、大树与两态样本。
// 本文件只给 src/event 的测试使用，避免 import src/code / src/table / src/map / src/asset 被能力隔离门禁拦下。

/**
 * 判断一个未知值是否为普通对象（非 null、非数组）
 * @param value 待判断的值
 * @returns 是普通对象时为 true
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 判断一个值是否已经具备中立事件的三个必备字段
 * @param value 待判断的值
 * @returns 形状符合中立事件时为 true
 */
function isNeutralEvent(value: unknown): value is INeutralEvent {
  if (!isRecord(value)) return false;

  return typeof value.version === 'number' && typeof value.trigger === 'string' && Array.isArray(value.blocks);
}

/**
 * 造一个只有文本参数的叶子块
 * @param text 文本参数的值
 * @returns 新的文本块节点
 */
function createTextBlock(text: string): IEventBlockNode {
  return { type: 'data.text', params: { text }, bodies: {}, values: {} };
}

/**
 * 造一次转译失败的统一结果
 * @returns 带可读诊断、value 为 undefined 的失败结果
 */
function createTranslateFailure<T>(): IEventTranslateResult<T> {
  return {
    ok: false,
    diagnostics: [{ code: 'FAKE_TRANSLATE_FAILED', message: '假转译器被切换为失败' }],
    value: undefined,
  };
}

/**
 * 把一条记录写入内存表；命中失败集合时返回 rejected Promise
 * @param records 内存记录表
 * @param failingWriteIds 命中后拒绝写入的事件 id 集合
 * @param record 要写入的记录
 * @returns 写入完成的 Promise
 */
function applyRecordWrite(
  records: Map<string, IEventSetRecord>,
  failingWriteIds: Set<string>,
  record: IEventSetRecord,
): Promise<void> {
  if (failingWriteIds.has(record.id)) {
    return Promise.reject(new Error(`fake event set: write failed: ${record.id}`));
  }

  records.set(record.id, record);
  return Promise.resolve();
}

export interface IFakeEventSetPort extends IEventSetPort {
  /** 内存事件记录表，键为事件 id */
  readonly records: Map<string, IEventSetRecord>;
  /** 命中后 write / create 会 reject 的事件 id 集合 */
  readonly failingWriteIds: Set<string>;
}

export interface IFakeTranslator extends IEventTranslator {
  /**
   * 打开 / 关闭失败开关；打开后 toNeutral 与 toReal 都返回 ok:false
   * @param failing 是否让下一次转译失败
   */
  setFailing(failing: boolean): void;
}

/**
 * 测试 schema：覆盖七种内置块与一个 Json 参数块，供注册表、搜索与渲染测试共用
 */
export const EVENT_TEST_SCHEMAS: readonly IEventBlockSchema[] = Object.freeze([
  {
    type: 'control.if',
    label: '条件',
    category: '流程',
    bodies: [
      { id: 'then', label: '那么' },
      { id: 'else', label: '否则' },
    ],
    values: [{ id: 'condition', label: '条件' }],
    layout: [
      { kind: EventLayoutItemKind.Value, id: 'condition' },
      { kind: EventLayoutItemKind.Body, id: 'then' },
      { kind: EventLayoutItemKind.Body, id: 'else' },
    ],
  },
  {
    type: 'control.loop',
    label: '循环',
    category: '流程',
    bodies: [{ id: 'body', label: '循环体' }],
    values: [{ id: 'condition', label: '条件' }],
    layout: [
      { kind: EventLayoutItemKind.Value, id: 'condition' },
      { kind: EventLayoutItemKind.Body, id: 'body' },
    ],
  },
  {
    type: 'control.return',
    label: '返回值',
    category: '流程',
    values: [{ id: 'value', label: '返回值' }],
  },
  {
    type: 'data.variable',
    label: '变量',
    category: '数据',
    params: [{ id: 'name', kind: BlockParamKind.Text, label: '名称', defaultValue: '' }],
    values: [{ id: 'initial', label: '初始值' }],
  },
  {
    type: 'data.text',
    label: '文本',
    category: '数据',
    params: [{ id: 'text', kind: BlockParamKind.Text, label: '文本', defaultValue: '' }],
  },
  {
    type: 'call.externalEvent',
    label: '插入外部事件',
    category: '调用',
    params: [{ id: 'eventId', kind: BlockParamKind.EventRef, label: '事件' }],
  },
  {
    type: 'comment.note',
    label: '注释',
    category: '注释',
    params: [{ id: 'text', kind: BlockParamKind.Code, label: '注释' }],
  },
  {
    type: 'demo.jsonPayload',
    label: 'JSON 参数',
    category: '数据',
    params: [{ id: 'payload', kind: BlockParamKind.Json, label: '数据', defaultValue: null }],
  },
]);

/**
 * 造一个内存事件集端口替身：list / read / write / create / remove 与 IEventSetPort 完全一致
 * @param initial 初始事件记录
 * @returns 可直接当端口使用的替身；records / failingWriteIds 供测试检查与切换失败
 */
export function createFakeEventSetPort(initial: readonly IEventSetRecord[]): IFakeEventSetPort {
  const records = new Map<string, IEventSetRecord>();
  const failingWriteIds = new Set<string>();

  for (const record of initial) records.set(record.id, record);

  return {
    records,
    failingWriteIds,
    list(): Promise<readonly IEventSetRecord[]> {
      return Promise.resolve([...records.values()]);
    },
    read(id: string): Promise<IEventSetRecord | null> {
      return Promise.resolve(records.get(id) ?? null);
    },
    write(record: IEventSetRecord): Promise<void> {
      return applyRecordWrite(records, failingWriteIds, record);
    },
    create(record: IEventSetRecord): Promise<void> {
      return applyRecordWrite(records, failingWriteIds, record);
    },
    remove(id: string): Promise<void> {
      records.delete(id);
      return Promise.resolve();
    },
  };
}

/**
 * 造一个确定性演示转译器：toReal 对同一棵树两次调用输出逐字相同，并带可切换失败开关
 * @returns 可直接当转译器使用的替身
 */
export function createFakeTranslator(): IFakeTranslator {
  let failing = false;

  return {
    setFailing(next: boolean): void {
      failing = next;
    },
    toNeutral(record: IEventSetRecord): IEventTranslateResult<INeutralEvent> {
      if (failing) return createTranslateFailure();

      const data = record.data;
      if (!isNeutralEvent(data)) return createTranslateFailure();

      return { ok: true, diagnostics: [], value: data };
    },
    toReal(neutral: INeutralEvent): IEventTranslateResult<unknown> {
      if (failing) return createTranslateFailure();

      return { ok: true, diagnostics: [], value: JSON.stringify(neutral, null, 2) };
    },
  };
}

/**
 * 造一棵指定总块数的顺序 / 嵌套树：每十个块一组，组内首块是循环块，其余九块挂在它的 body 里
 * @param count 总块数；传入 500 时供压平与性能用例
 * @returns 根块数组，节点总数恰好为 count
 */
export function createLargeEventTree(count: number): readonly IEventBlockNode[] {
  const blocks: IEventBlockNode[] = [];
  let remaining = count;
  let group = 0;

  while (remaining > 0) {
    const size = Math.min(10, remaining);
    const leaves: IEventBlockNode[] = [];

    for (let index = 1; index < size; index++) leaves.push(createTextBlock(`item-${group}-${index}`));

    if (size === 1) {
      blocks.push(createTextBlock(`item-${group}-0`));
    } else {
      blocks.push({ type: 'control.loop', params: {}, bodies: { body: leaves }, values: {} });
    }

    remaining -= size;
    group += 1;
  }

  return blocks;
}

/**
 * 造一个固定中立事件样本：同时含「结构化子块」与「手写 JS」两态值槽
 * @returns 新的中立事件
 */
export function createSampleNeutralEvent(): INeutralEvent {
  return {
    version: EVENT_NEUTRAL_VERSION,
    trigger: 'on-enter',
    blocks: [
      {
        type: 'control.if',
        params: {},
        bodies: { then: [createTextBlock('then')], else: [] },
        values: { condition: { kind: EventSlotKind.Code, code: 'hero.hp > 0' } },
      },
      {
        type: 'control.return',
        params: {},
        bodies: {},
        values: { value: { kind: EventSlotKind.Blocks, blocks: [createTextBlock('result')] } },
      },
    ],
  };
}
