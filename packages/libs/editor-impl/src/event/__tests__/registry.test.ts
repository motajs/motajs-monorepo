import { BlockParamKind, IEventBlockParam, IEventBlockPack, IEventBlockSchema, ISelectParam } from '../types';
import { describe, expect, it } from 'vitest';
import { DividerParam, InputParam, MultiSelectParam, SelectParam, TextParam } from '../params';
import { createBuiltinEventPack } from '../registry/builtin';
import { BlockRegistry } from '../registry/registry';

// 注册表测试：覆盖成功注册、重复 type、非法 pack、参数实例校验（未知 kind / mutable 不一致 /
// 缺必填配置 / 不变参数带默认值 / 未知配置 / 默认值类型 / 数值配置）、替换回滚与单块注册。
// 所有失败用例都断言注册表状态一字未改，确保「先校验后提交」的原子性；并断言内置「插入外部事件」块
// 的参数已被替换为 Select + options 函数。

/**
 * 造一个只有单行输入参数的合法积木
 * @param type 积木类型 id，同时用作显示名
 * @returns 单参数积木说明书
 */
function createInputSchema(type: string): IEventBlockSchema {
  return { type, label: type, params: [new InputParam({ defaultValue: '' })] };
}

/**
 * 造一个含原始参数数组的积木，供非法输入用例绕过类型检查
 * @param type 积木类型 id
 * @param params 原始参数数组
 * @returns 积木说明书
 */
function createRawSchema(type: string, params: unknown): IEventBlockSchema {
  return { type, label: type, params: params as readonly IEventBlockParam[] };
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
  it('合法 pack 注册成功并可查询', () => {
    const registry = new BlockRegistry();
    const pack: IEventBlockPack = {
      id: 'pack-a',
      version: 1,
      blocks: [createInputSchema('data.text'), createInputSchema('data.number')],
    };

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(true);
    expect(result.registeredBlockTypes).toEqual(['data.text', 'data.number']);
    expect(registry.getSchema('data.text')?.type).toBe('data.text');
    expect(registry.listSchemas()).toHaveLength(2);
  });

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

  it('空 id / 版本号非正 / blocks 为空或非数组都被拒绝', () => {
    const emptyId = new BlockRegistry().registerPack(createSingleBlockPack('', createInputSchema('a')));
    const badVersion = new BlockRegistry().registerPack({ id: 'v', version: 0, blocks: [createInputSchema('b')] });
    const emptyBlocks = new BlockRegistry().registerPack({ id: 'e', version: 1, blocks: [] });
    const nullBlocks = new BlockRegistry().registerPack({
      id: 'n',
      version: 1,
      // @ts-expect-error 运行时可能收到非数组 blocks
      blocks: null,
    });

    expect(emptyId.ok).toBe(false);
    expect(badVersion.ok).toBe(false);
    expect(emptyBlocks.ok).toBe(false);
    expect(nullBlocks.ok).toBe(false);
    expect(new BlockRegistry().listSchemas()).toHaveLength(0);
  });

  it('未知参数 kind 让整包原子失败', () => {
    const registry = new BlockRegistry();
    const pack: IEventBlockPack = {
      id: 'pack-unknown-kind',
      version: 1,
      blocks: [createInputSchema('valid.first'), createRawSchema('invalid.kind', [{ kind: 99, mutable: true }])],
    };

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(false);
    expect(result.registeredBlockTypes).toEqual([]);
    expect(result.diagnostics.some((item) => item.code === 'block.invalid-param-kind')).toBe(true);
    expect(registry.getSchema('valid.first')).toBeUndefined();
    expect(registry.listSchemas()).toHaveLength(0);
  });

  it('mutable 与 kind 不一致被拒绝', () => {
    const registry = new BlockRegistry();
    const pack = createSingleBlockPack(
      'pack-mutable',
      createRawSchema('bad.mutable', [{ kind: BlockParamKind.Input, mutable: false }]),
    );

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(false);
    expect(result.diagnostics.some((item) => item.code === 'block.invalid-param-mutability')).toBe(true);
  });

  it('缺必填配置被拒绝（Text 的 text、Select 的 options）', () => {
    const missingText = new BlockRegistry().registerPack(
      createSingleBlockPack('pack-text', createRawSchema('bad.text', [{ kind: BlockParamKind.Text, mutable: false }])),
    );
    const missingOptions = new BlockRegistry().registerPack(
      createSingleBlockPack(
        'pack-select',
        createRawSchema('bad.select', [{ kind: BlockParamKind.Select, mutable: true, options: [] }]),
      ),
    );

    expect(missingText.ok).toBe(false);
    expect(missingText.diagnostics.some((item) => item.code === 'block.missing-param-config')).toBe(true);
    expect(missingOptions.ok).toBe(false);
    expect(missingOptions.diagnostics.some((item) => item.code === 'block.missing-param-config')).toBe(true);
  });

  it('不变参数带默认值被拒绝', () => {
    const registry = new BlockRegistry();
    const pack = createSingleBlockPack(
      'pack-immutable-default',
      createRawSchema('bad.immutable', [
        new DividerParam({ marginLeft: 0 }),
        { kind: BlockParamKind.Divider, mutable: false, defaultValue: 4 },
      ]),
    );

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(false);
    expect(result.diagnostics.some((item) => item.code === 'block.invalid-default')).toBe(true);
  });

  it('未知配置字段被拒绝', () => {
    const registry = new BlockRegistry();
    const pack = createSingleBlockPack(
      'pack-unknown-config',
      createRawSchema('bad.config', [{ kind: BlockParamKind.Input, mutable: true, typo: 1 }]),
    );

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(false);
    expect(result.diagnostics.some((item) => item.code === 'block.invalid-param-config')).toBe(true);
  });

  it('默认值类型不符被拒绝', () => {
    const registry = new BlockRegistry();
    const pack = createSingleBlockPack(
      'pack-bad-default',
      createRawSchema('bad.default', [{ kind: BlockParamKind.Input, mutable: true, defaultValue: 3 }]),
    );

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(false);
    expect(result.diagnostics.some((item) => item.code === 'block.invalid-default')).toBe(true);
    expect(registry.listSchemas()).toHaveLength(0);
  });

  it('数值配置越界被拒绝', () => {
    const negativeWidth = new BlockRegistry().registerPack(
      createSingleBlockPack(
        'pack-width',
        createRawSchema('bad.width', [{ kind: BlockParamKind.Input, mutable: true, width: -1 }]),
      ),
    );
    const badMaxLines = new BlockRegistry().registerPack(
      createSingleBlockPack(
        'pack-maxlines',
        createRawSchema('bad.maxlines', [{ kind: BlockParamKind.MultiLineInput, mutable: true, maxLines: 999 }]),
      ),
    );

    expect(negativeWidth.ok).toBe(false);
    expect(negativeWidth.diagnostics.some((item) => item.code === 'block.invalid-param-config')).toBe(true);
    expect(badMaxLines.ok).toBe(false);
    expect(badMaxLines.diagnostics.some((item) => item.code === 'block.invalid-param-config')).toBe(true);
  });
});

describe('BlockRegistry.registerBlock', () => {
  it('单块注册成功后可按 type 查到', () => {
    const registry = new BlockRegistry();

    const result = registry.registerBlock(createInputSchema('single.block'));

    expect(result.ok).toBe(true);
    expect(result.registeredBlockTypes).toEqual(['single.block']);
    expect(registry.getSchema('single.block')?.type).toBe('single.block');
  });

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
  it('replacePack 成功替换同 id 的旧 pack', () => {
    const registry = new BlockRegistry();
    registry.registerPack(createSingleBlockPack('pack-replace', createInputSchema('replace.old')));

    const result = registry.replacePack(createSingleBlockPack('pack-replace', createInputSchema('replace.new')));

    expect(result.ok).toBe(true);
    expect(result.registeredBlockTypes).toEqual(['replace.new']);
    expect(registry.getSchema('replace.old')).toBeUndefined();
    expect(registry.listSchemas()).toHaveLength(1);
  });

  it('replacePack 失败时旧 pack 仍可用（回滚）', () => {
    const registry = new BlockRegistry();
    registry.registerPack(createSingleBlockPack('pack-rollback', { type: 'keep.type', label: '旧块' }));

    const result = registry.replacePack(
      createSingleBlockPack('pack-rollback', createRawSchema('broken.type', [{ kind: 99, mutable: true }])),
    );

    expect(result.ok).toBe(false);
    expect(result.registeredBlockTypes).toEqual([]);
    expect(registry.getSchema('broken.type')).toBeUndefined();
    expect(registry.getSchema('keep.type')?.label).toBe('旧块');
    expect(registry.listSchemas()).toHaveLength(1);
  });
});

describe('BlockRegistry 非法入口', () => {
  it('null 输入返回 pack.invalid-shape 诊断', () => {
    const registry = new BlockRegistry();
    // @ts-expect-error 测试非法输入
    const pack = registry.registerPack(null);
    // @ts-expect-error 测试非法输入
    const block = registry.registerBlock(null);
    // @ts-expect-error 测试非法输入
    const replace = registry.replacePack(null);

    expect(pack.diagnostics[0]?.code).toBe('pack.invalid-shape');
    expect(block.diagnostics[0]?.code).toBe('pack.invalid-shape');
    expect(replace.diagnostics[0]?.code).toBe('pack.invalid-shape');
    expect(registry.listSchemas()).toHaveLength(0);
  });
});

describe('createBuiltinEventPack', () => {
  it('内置 pack 的 8 个 type 都能注册并查到', () => {
    const registry = new BlockRegistry();
    const types = [
      'control.if',
      'control.loop',
      'control.return',
      'data.variable',
      'data.text',
      'call.externalEvent',
      'comment.note',
      'comment.foldMarker',
    ];

    const result = registry.registerPack(createBuiltinEventPack());

    expect(result.ok).toBe(true);
    expect(result.registeredBlockTypes).toEqual(types);
    for (const type of types) expect(registry.getSchema(type)?.type).toBe(type);
    expect(registry.listSchemas()).toHaveLength(8);
  });

  it('插入外部事件块的参数是 Select + options 函数（不是 EventRef / Asset / MultiSelect）', () => {
    const registry = new BlockRegistry();
    registry.registerPack(createBuiltinEventPack());

    const param = registry.getSchema('call.externalEvent')?.params?.[0] as ISelectParam | undefined;

    expect(param?.kind).toBe(BlockParamKind.Select);
    expect(typeof param?.options).toBe('function');
  });

  it('条件块有两个子块参数，分别位于参数下标 1 与 2', () => {
    const registry = new BlockRegistry();
    registry.registerPack(createBuiltinEventPack());

    const schema = registry.getSchema('control.if');

    expect(schema?.params?.[2]?.kind).toBe(BlockParamKind.SubBlock);
    expect(schema?.params?.[4]?.kind).toBe(BlockParamKind.SubBlock);
    expect(schema?.params?.[2]).toMatchObject({ label: '那么' });
    expect(schema?.params?.[4]).toMatchObject({ label: '否则' });
  });

  it('折叠标记块顺序严格为 文字 → 分割线 → 文字 → 输入 → 子块', () => {
    const registry = new BlockRegistry();
    registry.registerPack(createBuiltinEventPack());

    const kinds = registry.getSchema('comment.foldMarker')?.params?.map((param) => param.kind);

    expect(kinds).toEqual([
      BlockParamKind.Text,
      BlockParamKind.Divider,
      BlockParamKind.Text,
      BlockParamKind.Input,
      BlockParamKind.SubBlock,
    ]);
  });

  it('两次调用返回不同引用但块清单相同', () => {
    const first = createBuiltinEventPack();
    const second = createBuiltinEventPack();

    expect(first).not.toBe(second);
    expect(first.blocks).not.toBe(second.blocks);
    expect(first.blocks.map((block) => block.type)).toEqual(second.blocks.map((block) => block.type));
  });
});

describe('含选择参数的 pack', () => {
  it('Select 与 MultiSelect 带 options 函数时注册成功', () => {
    const registry = new BlockRegistry();
    const pack: IEventBlockPack = {
      id: 'pack-select-params',
      version: 1,
      blocks: [
        {
          type: 'demo.style',
          label: '样式',
          params: [
            new SelectParam({ options: () => [] }),
            new MultiSelectParam({ options: () => [] }),
            new TextParam('说明'),
          ],
        },
      ],
    };

    const result = registry.registerPack(pack);

    expect(result.ok).toBe(true);
    expect(result.registeredBlockTypes).toEqual(['demo.style']);
  });
});
