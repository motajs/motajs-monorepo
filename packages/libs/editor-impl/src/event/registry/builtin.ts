import { BlockParamKind, EventBlockTone, EventLayoutItemKind, IEventBlockPack, IEventBlockSchema } from '../types';

// 内置通用事件积木：7 个与引擎无关的控制 / 数据 / 调用 / 注释块。
// 工厂每次调用都创建新的 pack 对象与新的 blocks 数组，供组合根走同一个 registerPack 接口登记。

/**
 * 造一套全新的内置通用积木 pack
 * @returns 含 7 个内置块的 pack；每次调用返回不同对象与数组引用
 */
export function createBuiltinEventPack(): IEventBlockPack {
  const blocks: IEventBlockSchema[] = [
    {
      type: 'control.if',
      label: '条件',
      category: '流程',
      tone: EventBlockTone.Control,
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
      tone: EventBlockTone.Control,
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
      tone: EventBlockTone.Return,
      values: [{ id: 'value', label: '返回值' }],
    },
    {
      type: 'data.variable',
      label: '变量',
      category: '数据',
      tone: EventBlockTone.Text,
      params: [{ id: 'name', kind: BlockParamKind.Text, label: '名称', defaultValue: '' }],
      values: [{ id: 'initial', label: '初始值' }],
    },
    {
      type: 'data.text',
      label: '文本',
      category: '数据',
      tone: EventBlockTone.Text,
      params: [{ id: 'text', kind: BlockParamKind.Text, label: '文本', defaultValue: '' }],
    },
    {
      type: 'call.externalEvent',
      label: '插入外部事件',
      category: '调用',
      tone: EventBlockTone.Call,
      params: [{ id: 'eventId', kind: BlockParamKind.EventRef, label: '事件' }],
    },
    {
      type: 'comment.note',
      label: '注释',
      category: '注释',
      tone: EventBlockTone.Comment,
      params: [{ id: 'text', kind: BlockParamKind.Code, label: '注释' }],
    },
  ];

  return { id: 'builtin:event-generic', version: 1, blocks };
}
