import { BlockParamKind, EventLayoutItemKind, IEventBlockPack, IEventBlockSchema } from '../types';
import { describe, expect, it } from 'vitest';
import { createBuiltinEventPack } from '../registry/builtin';
import { BlockRegistry } from '../registry/registry';

// 注册表测试：覆盖成功注册、重复 type、非法 pack、未知参数 kind、槽位重名、默认值类型不符、
// 替换回滚与单块注册。所有失败用例都断言注册表状态一字未改，确保「先校验后提交」的原子性。

/**
 * 造一个只有短文本参数的合法积木
 * @param type 积木类型 id，同时用作显示名
 * @returns 单参数积木说明书
 */
function createTextSchema(type: string): IEventBlockSchema {
  return {
    type,
    label: type,
    params: [{ id: 'text', kind: BlockParamKind.Text, defaultValue: '' }],
  };
}

/**
 * 造一个包含单个积木的合法 pack
 * @param id pack id
 * @param schema 要放进 pack 的积木
 * @returns 版本为 1 的单块 pack
 */
function createSingleBlockPack(id: string, schema: IEventBlockSchema): IEventBlockPack {
  return { id, version: 1, blocks: [schema] };
}

describe('BlockRegistry.registerPack', () => {
  // 合法 pack 注册后能按 type 查到，且 listSchemas 含全部块
  it('合法 pack 注册成功并可查询', () => {
    const registry = new BlockRegistry();
    const pack: IEventBlockPack = {
      id: 'pack-a',
      version: 1,
      blocks: [createTextSchema('data.text'), createTextSchema('data.number')],
    };

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(true);
    expect(result.registeredBlockTypes).toEqual(['data.text', 'data.number']);
    expect(registry.getSchema('data.text')?.type).toBe('data.text');
    expect(registry.listSchemas()).toHaveLength(2);
  });

  // 重复 type 的第二个 pack 被拒绝，诊断带 blockType，注册表仍是第一份
  it('重复 type 的 pack 被拒绝且保留第一份', () => {
    const registry = new BlockRegistry();
    registry.registerPack(createSingleBlockPack('pack-first', { type: 'dup.type', label: '第一份' }));

    const result = registry.registerPack(createSingleBlockPack('pack-second', { type: 'dup.type', label: '第二份' }));

    expect(result.ok).toBe(false);
    expect(result.registeredBlockTypes).toEqual([]);
    expect(result.diagnostics.some((item) => item.blockType === 'dup.type')).toBe(true);
    expect(registry.getSchema('dup.type')?.label).toBe('第一份');
    expect(registry.listSchemas()).toHaveLength(1);
  });

  // 空 id 的 pack 被拒绝且不落任何块
  it('空 id 的 pack 被拒绝', () => {
    const registry = new BlockRegistry();

    const result = registry.registerPack(createSingleBlockPack('', createTextSchema('empty.id.block')));

    expect(result.ok).toBe(false);
    expect(result.diagnostics.length).toBeGreaterThan(0);
    expect(registry.listSchemas()).toHaveLength(0);
  });

  // 版本号非正的 pack 被拒绝且不落任何块
  it('版本号非正的 pack 被拒绝', () => {
    const registry = new BlockRegistry();

    const result = registry.registerPack({ id: 'pack-version', version: 0, blocks: [createTextSchema('bad.version')] });

    expect(result.ok).toBe(false);
    expect(result.diagnostics.length).toBeGreaterThan(0);
    expect(registry.listSchemas()).toHaveLength(0);
  });

  // blocks 为空数组的 pack 被拒绝且不落任何块
  it('blocks 为空的 pack 被拒绝', () => {
    const registry = new BlockRegistry();

    const result = registry.registerPack({ id: 'pack-empty', version: 1, blocks: [] });

    expect(result.ok).toBe(false);
    expect(result.diagnostics.length).toBeGreaterThan(0);
    expect(registry.listSchemas()).toHaveLength(0);
  });

  // blocks 不是数组的 pack 被拒绝，不抛异常且不落任何块
  it('blocks 不是数组的 pack 被拒绝', () => {
    const registry = new BlockRegistry();
    const invalidPack: IEventBlockPack = {
      id: 'pack-invalid-blocks',
      version: 1,
      // @ts-expect-error 运行时可能收到非数组的 blocks，必须由注册表拒绝而不是抛异常
      blocks: null,
    };

    const result = registry.registerPack(invalidPack);

    expect(result.ok).toBe(false);
    expect(result.diagnostics.length).toBeGreaterThan(0);
    expect(registry.listSchemas()).toHaveLength(0);
  });

  // 未知参数 kind 让整包被拒绝，同一包里的合法块也不登记（原子性）
  it('未知参数 kind 让整包原子失败', () => {
    const registry = new BlockRegistry();
    const pack: IEventBlockPack = {
      id: 'pack-unknown-kind',
      version: 1,
      blocks: [
        createTextSchema('valid.first'),
        {
          type: 'invalid.kind',
          label: '未知参数',
          params: [
            // @ts-expect-error 运行时可能收到未知参数 kind，必须由注册表拒绝而不是抛异常
            { id: 'mystery', kind: 99 },
          ],
        },
      ],
    };

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(false);
    expect(result.registeredBlockTypes).toEqual([]);
    expect(result.diagnostics.some((item) => item.input === 'mystery')).toBe(true);
    expect(registry.getSchema('valid.first')).toBeUndefined();
    expect(registry.listSchemas()).toHaveLength(0);
  });

  // 参数 / body / value 槽重名都被拒绝，并指出冲突的 input
  it('参数与槽位重名被拒绝', () => {
    const registry = new BlockRegistry();
    const duplicateParams: IEventBlockPack = {
      id: 'pack-dup-params',
      version: 1,
      blocks: [
        {
          type: 'dup.params',
          label: '重复参数',
          params: [
            { id: 'name', kind: BlockParamKind.Text },
            { id: 'name', kind: BlockParamKind.Text },
          ],
        },
      ],
    };
    const duplicateBodies: IEventBlockPack = {
      id: 'pack-dup-bodies',
      version: 1,
      blocks: [
        {
          type: 'dup.bodies',
          label: '重复 body',
          bodies: [{ id: 'body' }, { id: 'body' }],
        },
      ],
    };
    const duplicateValues: IEventBlockPack = {
      id: 'pack-dup-values',
      version: 1,
      blocks: [
        {
          type: 'dup.values',
          label: '重复 value',
          values: [{ id: 'value' }, { id: 'value' }],
        },
      ],
    };

    const paramResult = registry.registerPack(duplicateParams);
    const bodyResult = registry.registerPack(duplicateBodies);
    const valueResult = registry.registerPack(duplicateValues);

    expect(paramResult.ok).toBe(false);
    expect(paramResult.diagnostics.some((item) => item.input === 'name')).toBe(true);
    expect(bodyResult.ok).toBe(false);
    expect(bodyResult.diagnostics.some((item) => item.input === 'body')).toBe(true);
    expect(valueResult.ok).toBe(false);
    expect(valueResult.diagnostics.some((item) => item.input === 'value')).toBe(true);
    expect(registry.listSchemas()).toHaveLength(0);
  });

  // 默认值类型不符的 pack 被拒绝且不落任何块
  it('默认值类型不符的 pack 被拒绝', () => {
    const registry = new BlockRegistry();
    const pack: IEventBlockPack = {
      id: 'pack-bad-default',
      version: 1,
      blocks: [
        {
          type: 'bad.default',
          label: '默认值不符',
          params: [{ id: 'count', kind: BlockParamKind.Number, defaultValue: 'not-a-number' }],
        },
      ],
    };

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(false);
    expect(result.diagnostics.some((item) => item.input === 'count')).toBe(true);
    expect(registry.listSchemas()).toHaveLength(0);
  });
});

describe('BlockRegistry.registerBlock', () => {
  // 单块注册等价于单块 pack，成功后可查到
  it('单块注册成功后可按 type 查到', () => {
    const registry = new BlockRegistry();

    const result = registry.registerBlock(createTextSchema('single.block'));

    expect(result.ok).toBe(true);
    expect(result.registeredBlockTypes).toEqual(['single.block']);
    expect(registry.getSchema('single.block')?.type).toBe('single.block');
  });

  // 重复 type 的单块注册被拒绝且原块不变
  it('重复 type 的单块注册被拒绝且原块不变', () => {
    const registry = new BlockRegistry();
    registry.registerBlock({ type: 'single.dup', label: '原块' });

    const result = registry.registerBlock({ type: 'single.dup', label: '新块' });

    expect(result.ok).toBe(false);
    expect(registry.getSchema('single.dup')?.label).toBe('原块');
    expect(registry.listSchemas()).toHaveLength(1);
  });
});

describe('BlockRegistry.replacePack', () => {
  // 同 id 的新 pack 成功替换：新块可查，旧块被移除
  it('replacePack 成功替换同 id 的旧 pack', () => {
    const registry = new BlockRegistry();
    registry.registerPack(createSingleBlockPack('pack-replace', createTextSchema('replace.old')));

    const result = registry.replacePack(createSingleBlockPack('pack-replace', createTextSchema('replace.new')));

    expect(result.ok).toBe(true);
    expect(result.registeredBlockTypes).toEqual(['replace.new']);
    expect(registry.getSchema('replace.new')?.type).toBe('replace.new');
    expect(registry.getSchema('replace.old')).toBeUndefined();
    expect(registry.listSchemas()).toHaveLength(1);
  });

  // 替换失败时旧 pack 仍可用（回滚）
  it('replacePack 失败时旧 pack 仍可用', () => {
    const registry = new BlockRegistry();
    registry.registerPack(createSingleBlockPack('pack-rollback', { type: 'keep.type', label: '旧块' }));
    const invalidPack: IEventBlockPack = {
      id: 'pack-rollback',
      version: 1,
      blocks: [
        {
          type: 'broken.type',
          label: '坏块',
          params: [
            // @ts-expect-error 运行时可能收到未知参数 kind，必须由注册表拒绝而不是抛异常
            { id: 'mystery', kind: 99 },
          ],
        },
      ],
    };

    const result = registry.replacePack(invalidPack);

    expect(result.ok).toBe(false);
    expect(result.registeredBlockTypes).toEqual([]);
    expect(registry.getSchema('broken.type')).toBeUndefined();
    expect(registry.getSchema('keep.type')?.label).toBe('旧块');
    expect(registry.listSchemas()).toHaveLength(1);
  });

  // 替换一个未注册过的 pack id 等价于普通注册
  it('replacePack 对新 pack id 等价于注册', () => {
    const registry = new BlockRegistry();

    const result = registry.replacePack(createSingleBlockPack('pack-new', createTextSchema('replace.fresh')));

    expect(result.ok).toBe(true);
    expect(registry.getSchema('replace.fresh')?.type).toBe('replace.fresh');
  });
});

describe('BlockRegistry 非法入口', () => {
  // null 传给 registerPack 时返回 pack.invalid-shape 诊断，不抛异常
  it('registerPack 收到 null 返回诊断', () => {
    const registry = new BlockRegistry();
    // @ts-expect-error 测试非法输入：注册表必须把 null 当数据而不是类型错误
    const result = registry.registerPack(null);

    expect(result.ok).toBe(false);
    expect(result.diagnostics[0]?.code).toBe('pack.invalid-shape');
    expect(result.registeredBlockTypes).toEqual([]);
    expect(registry.listSchemas()).toHaveLength(0);
  });

  // null 传给 registerBlock 时先判空，不读 schema.type
  it('registerBlock 收到 null 返回诊断', () => {
    const registry = new BlockRegistry();
    // @ts-expect-error 测试非法输入：注册表必须把 null 当数据而不是类型错误
    const result = registry.registerBlock(null);

    expect(result.ok).toBe(false);
    expect(result.diagnostics[0]?.code).toBe('pack.invalid-shape');
    expect(result.registeredBlockTypes).toEqual([]);
    expect(registry.listSchemas()).toHaveLength(0);
  });

  // null 传给 replacePack 时先判空，不读 pack.id
  it('replacePack 收到 null 返回诊断', () => {
    const registry = new BlockRegistry();
    // @ts-expect-error 测试非法输入：注册表必须把 null 当数据而不是类型错误
    const result = registry.replacePack(null);

    expect(result.ok).toBe(false);
    expect(result.diagnostics[0]?.code).toBe('pack.invalid-shape');
    expect(result.registeredBlockTypes).toEqual([]);
    expect(registry.listSchemas()).toHaveLength(0);
  });
});

describe('新参数种类', () => {
  // 内置包在颜色与多选加入枚举后仍然整包注册成功
  it('内置包仍然注册成功', () => {
    const registry = new BlockRegistry();

    const result = registry.registerPack(createBuiltinEventPack());

    expect(result.ok).toBe(true);
  });

  // 含 Color 与 MultiSelect 参数的 pack 注册成功，两个新种类被注册表认识
  it('含颜色与多选参数的 pack 注册成功', () => {
    const registry = new BlockRegistry();
    const pack: IEventBlockPack = {
      id: 'pack-visual-params',
      version: 1,
      blocks: [
        {
          type: 'demo.style',
          label: '样式',
          params: [
            { id: 'color', kind: BlockParamKind.Color, defaultValue: '#ff0000' },
            { id: 'tags', kind: BlockParamKind.MultiSelect, defaultValue: [] },
          ],
        },
      ],
    };

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(true);
    expect(result.registeredBlockTypes).toEqual(['demo.style']);
  });

  // 未知 kind 仍被 block.invalid-param-kind 阻断
  it('未知 kind 返回 block.invalid-param-kind 诊断', () => {
    const registry = new BlockRegistry();
    const pack: IEventBlockPack = {
      id: 'pack-unknown-kind-code',
      version: 1,
      blocks: [
        {
          type: 'invalid.kind',
          label: '未知参数',
          params: [{ id: 'mystery', kind: 99 as BlockParamKind }],
        },
      ],
    };

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(false);
    expect(result.diagnostics.some((item) => item.code === 'block.invalid-param-kind')).toBe(true);
  });
});

describe('layout 校验', () => {
  // layout 不是数组时整包被拒绝，诊断码为 block.invalid-layout
  it('layout 不是数组时整包被拒绝', () => {
    const registry = new BlockRegistry();
    const pack: IEventBlockPack = {
      id: 'pack-layout-shape',
      version: 1,
      blocks: [
        createTextSchema('valid.before'),
        {
          type: 'bad.layout-shape',
          label: '坏版面',
          params: [{ id: 'name', kind: BlockParamKind.Text }],
          // @ts-expect-error 测试非法输入：运行时 layout 可能不是数组，注册表必须拒绝而不是抛异常
          layout: null,
        },
      ],
    };

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(false);
    expect(result.diagnostics.some((item) => item.code === 'block.invalid-layout')).toBe(true);
    expect(registry.listSchemas()).toHaveLength(0);
  });

  // 引用不存在的参数 id 时报 block.unknown-layout-item
  it('layout 引用不存在的参数时报 unknown-layout-item', () => {
    const registry = new BlockRegistry();
    const pack: IEventBlockPack = {
      id: 'pack-layout-unknown',
      version: 1,
      blocks: [
        {
          type: 'bad.layout-unknown',
          label: '未知版面项',
          params: [{ id: 'name', kind: BlockParamKind.Text }],
          layout: [
            { kind: EventLayoutItemKind.Param, id: 'name' },
            { kind: EventLayoutItemKind.Param, id: 'missing' },
          ],
        },
      ],
    };

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(false);
    expect(result.diagnostics.some((item) => item.code === 'block.unknown-layout-item')).toBe(true);
    expect(registry.listSchemas()).toHaveLength(0);
  });

  // 同一 (kind, id) 出现两次时报 block.duplicate-layout-item
  it('layout 项重复时报 duplicate-layout-item', () => {
    const registry = new BlockRegistry();
    const pack: IEventBlockPack = {
      id: 'pack-layout-duplicate',
      version: 1,
      blocks: [
        {
          type: 'bad.layout-duplicate',
          label: '重复版面项',
          params: [{ id: 'name', kind: BlockParamKind.Text }],
          layout: [
            { kind: EventLayoutItemKind.Param, id: 'name' },
            { kind: EventLayoutItemKind.Param, id: 'name' },
          ],
        },
      ],
    };

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(false);
    expect(result.diagnostics.some((item) => item.code === 'block.duplicate-layout-item')).toBe(true);
    expect(registry.listSchemas()).toHaveLength(0);
  });

  // 漏列既有参数时报 block.incomplete-layout，整包不落地
  it('layout 漏列既有参数时报 incomplete-layout 并整包拒绝', () => {
    const registry = new BlockRegistry();
    const pack: IEventBlockPack = {
      id: 'pack-layout-incomplete',
      version: 1,
      blocks: [
        {
          type: 'bad.layout-incomplete',
          label: '漏列版面项',
          params: [
            { id: 'name', kind: BlockParamKind.Text },
            { id: 'level', kind: BlockParamKind.Number },
          ],
          layout: [{ kind: EventLayoutItemKind.Param, id: 'name' }],
        },
      ],
    };

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(false);
    expect(result.diagnostics.some((item) => item.code === 'block.incomplete-layout' && item.input === 'level')).toBe(
      true,
    );
    expect(registry.listSchemas()).toHaveLength(0);
  });

  // 内置条件块声明合法 layout：条件值槽在前，两个子事件在后
  it('内置条件块的 layout 覆盖条件值槽与两个子事件', () => {
    const registry = new BlockRegistry();

    const result = registry.registerPack(createBuiltinEventPack());

    expect(result.ok).toBe(true);
    expect(registry.getSchema('control.if')?.layout?.length).toBe(3);
    expect(registry.getSchema('control.if')?.layout?.map((item) => item.id)).toEqual(['condition', 'then', 'else']);
  });
});

describe('createBuiltinEventPack', () => {
  // 内置 pack 注册后 7 个 type 都能查到
  it('内置 pack 的 7 个 type 都能注册并查到', () => {
    const registry = new BlockRegistry();
    const types = [
      'control.if',
      'control.loop',
      'control.return',
      'data.variable',
      'data.text',
      'call.externalEvent',
      'comment.note',
    ];

    const result = registry.registerPack(createBuiltinEventPack());

    expect(result.ok).toBe(true);
    expect(result.registeredBlockTypes).toEqual(types);
    for (const type of types) expect(registry.getSchema(type)?.type).toBe(type);
    expect(registry.listSchemas()).toHaveLength(7);
  });

  // control.if 的 condition 值槽与 then / else body 槽名正确
  it('control.if 的值槽与 body 槽名正确', () => {
    const registry = new BlockRegistry();
    registry.registerPack(createBuiltinEventPack());

    const schema = registry.getSchema('control.if');

    expect(schema?.values?.map((value) => value.id)).toEqual(['condition']);
    expect(schema?.bodies?.map((body) => body.id)).toEqual(['then', 'else']);
  });

  // 内置块的参数 kind 与槽位符合规格
  it('内置块的参数 kind 符合规格', () => {
    const registry = new BlockRegistry();
    registry.registerPack(createBuiltinEventPack());

    expect(registry.getSchema('data.variable')?.params?.[0]).toMatchObject({
      id: 'name',
      kind: BlockParamKind.Text,
    });
    expect(registry.getSchema('data.variable')?.values?.[0]?.id).toBe('initial');
    expect(registry.getSchema('data.text')?.params?.[0]).toMatchObject({
      id: 'text',
      kind: BlockParamKind.Text,
    });
    expect(registry.getSchema('call.externalEvent')?.params?.[0]).toMatchObject({
      id: 'eventId',
      kind: BlockParamKind.EventRef,
    });
    expect(registry.getSchema('comment.note')?.params?.[0]).toMatchObject({
      id: 'text',
      kind: BlockParamKind.Code,
    });
  });

  // 两次调用返回不同对象与数组引用（工厂语义）
  it('两次调用返回不同引用但内容相同', () => {
    const first = createBuiltinEventPack();
    const second = createBuiltinEventPack();

    expect(first).not.toBe(second);
    expect(first.blocks).not.toBe(second.blocks);
    expect(first).toEqual(second);
  });
});
