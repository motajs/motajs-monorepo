import { EventBlockTone, IEventBlockPack, IEventBlockSchema } from '../types';
import { CodeParam, DividerParam, InputParam, SelectParam, SubBlockParam, TextParam } from '../params';

// 内置通用事件积木：7 个与引擎无关的控制 / 数据 / 调用 / 注释块，外加一个折叠标记块。
// 工厂每次调用都创建新的 pack 对象与新的 blocks 数组，供组合根走同一个 registerPack 接口登记。
// 所有参数都写成参数类实例、按数据下标摆放；子块也是参数，可出现在任意参数之间。

/**
 * 造一套全新的内置通用积木 pack
 * @returns 含 8 个内置块（7 个通用块 + 折叠标记）的 pack；每次调用返回不同对象与数组引用
 */
export function createBuiltinEventPack(): IEventBlockPack {
  const blocks: IEventBlockSchema[] = [
    {
      type: 'control.if',
      label: '条件',
      category: '流程',
      tone: EventBlockTone.Control,
      params: [
        new CodeParam({ defaultValue: '' }),
        new TextParam('那么'),
        new SubBlockParam({ label: '那么' }),
        new TextParam('否则'),
        new SubBlockParam({ label: '否则' }),
      ],
    },
    {
      type: 'control.loop',
      label: '循环',
      category: '流程',
      tone: EventBlockTone.Control,
      params: [new CodeParam({ defaultValue: '' }), new SubBlockParam({ label: '循环体' })],
    },
    {
      type: 'control.return',
      label: '返回值',
      category: '流程',
      tone: EventBlockTone.Return,
      params: [new CodeParam({ defaultValue: '' })],
    },
    {
      type: 'data.variable',
      label: '变量',
      category: '数据',
      tone: EventBlockTone.Text,
      params: [new InputParam({ defaultValue: '' }), new SubBlockParam({ label: '初始值' })],
    },
    {
      type: 'data.text',
      label: '文本',
      category: '数据',
      tone: EventBlockTone.Text,
      params: [new InputParam({ defaultValue: '' })],
    },
    {
      type: 'call.externalEvent',
      label: '插入外部事件',
      category: '调用',
      tone: EventBlockTone.Call,
      params: [new SelectParam({ options: (request, provider) => provider.load(request) })],
    },
    {
      type: 'comment.note',
      label: '注释',
      category: '注释',
      tone: EventBlockTone.Comment,
      params: [new CodeParam({ defaultValue: '' })],
    },
    {
      type: 'comment.foldMarker',
      label: '折叠标记',
      category: '注释',
      tone: EventBlockTone.Comment,
      params: [
        new TextParam('放入子块的内容可折叠'),
        new DividerParam(),
        new TextParam('折叠标记名称'),
        new InputParam({ defaultValue: '' }),
        new SubBlockParam(),
      ],
    },
  ];

  return { id: 'builtin:event-generic', version: 1, blocks };
}
