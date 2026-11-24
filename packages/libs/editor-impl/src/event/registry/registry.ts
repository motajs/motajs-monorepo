import { EVENT_MAX_BLOCKS, EVENT_PARAM_MAX_LINES_MAX, EVENT_PARAM_MAX_LINES_MIN } from '../constants';
import {
  BlockParamKind,
  IBlockRegistry,
  IEventBlockPack,
  IEventBlockParam,
  IEventBlockSchema,
  IEventRegistryDiagnostic,
  IRegisterPackResult,
  RegistryDiagnosticLevel,
} from '../types';
import { isKnownParamKind, isMutableEventParamKind } from '../params/guards';
import { validateEventParamValue } from '../model/validation';

// 事件积木注册表：schema 表与 pack 表都是实例字段；注册先校验后提交，任何 error 都不落块。
// 校验阶段只读、提交阶段才写，因此失败不会留下半可用状态；replacePack 在移除旧 pack 前完成校验。
// 参数由类实例表达：校验 kind 合法、mutable 与 kind 一致、必填配置齐全、默认值位置与类型正确、
// 数值配置在范围内、且实例上没有该 kind 未声明的字段。

interface IDiagnosticInit {
  /** 稳定诊断码 */
  readonly code: string;
  /** 人读诊断文案 */
  readonly message: string;
  /** 关联的 pack id；pack 本身没有合法 id 时为空串 */
  readonly packId: string;
  /** 关联的积木类型 id */
  readonly blockType?: string;
  /** 关联的参数下标；无关联时为空 */
  readonly input?: string;
}

/** 每种参数 kind 允许出现的额外配置字段（基础字段 kind / mutable / defaultValue 之外） */
const PARAM_CONFIG_KEYS: Readonly<Record<BlockParamKind, readonly string[]>> = Object.freeze({
  [BlockParamKind.Text]: ['text', 'textColor'],
  [BlockParamKind.Divider]: ['marginLeft', 'marginRight'],
  [BlockParamKind.LineBreak]: [],
  [BlockParamKind.Input]: ['width'],
  [BlockParamKind.MultiLineInput]: ['width', 'maxLines'],
  [BlockParamKind.Code]: ['width'],
  [BlockParamKind.MultiLineCode]: ['width', 'maxLines'],
  [BlockParamKind.Checkbox]: [],
  [BlockParamKind.Color]: ['width'],
  [BlockParamKind.Select]: ['options', 'width'],
  [BlockParamKind.MultiSelect]: ['options'],
  [BlockParamKind.SubBlock]: ['label'],
  [BlockParamKind.Point]: ['requiresFloorId'],
  [BlockParamKind.MultiPoint]: ['requiresFloorId'],
});

/** 所有参数共有的基础字段 */
const PARAM_BASE_KEYS: readonly string[] = Object.freeze(['kind', 'mutable', 'defaultValue']);

/**
 * 造一条 error 级注册诊断
 * @param init 诊断内容
 * @returns 阻断注册的诊断
 */
function createErrorDiagnostic(init: IDiagnosticInit): IEventRegistryDiagnostic {
  return {
    level: RegistryDiagnosticLevel.Error,
    code: init.code,
    message: init.message,
    packId: init.packId,
    blockType: init.blockType,
    input: init.input,
  };
}

/**
 * 判断一个未知值是否为普通对象（非 null、非数组）
 * @param value 待判断的值
 * @returns 是普通对象时为 true
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export class BlockRegistry implements IBlockRegistry {
  /** 已注册的积木 schema，键为积木 type id */
  private readonly schemas: Map<string, IEventBlockSchema> = new Map();
  /** 已注册的 pack，键为 pack id */
  private readonly packs: Map<string, IEventBlockPack> = new Map();

  /**
   * 校验单个参数实例，返回诊断或 null
   * @param packId 所属 pack id
   * @param blockType 所属积木类型 id
   * @param paramIndex 参数在 params 数组里的下标
   * @param param 待校验的参数实例
   * @returns 该参数的诊断列表
   */
  private validateParam(
    packId: string,
    blockType: string,
    paramIndex: number,
    param: unknown,
  ): IEventRegistryDiagnostic[] {
    const diagnostics: IEventRegistryDiagnostic[] = [];
    const input = `${paramIndex}`;

    if (!isRecord(param)) {
      diagnostics.push(
        createErrorDiagnostic({
          code: 'block.invalid-param',
          message: `积木 ${blockType} 的参数 ${input} 必须是参数实例`,
          packId,
          blockType,
          input,
        }),
      );

      return diagnostics;
    }

    const kind = param.kind;
    if (typeof kind !== 'number' || !isKnownParamKind(kind as BlockParamKind)) {
      diagnostics.push(
        createErrorDiagnostic({
          code: 'block.invalid-param-kind',
          message: `积木 ${blockType} 的参数 ${input} 使用了未知 kind`,
          packId,
          blockType,
          input,
        }),
      );

      return diagnostics;
    }

    const typedKind = kind as BlockParamKind;
    const mutable = isMutableEventParamKind(typedKind);

    if (param.mutable !== mutable) {
      diagnostics.push(
        createErrorDiagnostic({
          code: 'block.invalid-param-mutability',
          message: `积木 ${blockType} 的参数 ${input} 的 mutable 与 kind 不一致`,
          packId,
          blockType,
          input,
        }),
      );
    }

    if (typedKind === BlockParamKind.Text && typeof param.text !== 'string') {
      diagnostics.push(
        createErrorDiagnostic({
          code: 'block.missing-param-config',
          message: `积木 ${blockType} 的文本参数 ${input} 缺少 text`,
          packId,
          blockType,
          input,
        }),
      );
    }

    if (
      (typedKind === BlockParamKind.Select || typedKind === BlockParamKind.MultiSelect) &&
      typeof param.options !== 'function'
    ) {
      diagnostics.push(
        createErrorDiagnostic({
          code: 'block.missing-param-config',
          message: `积木 ${blockType} 的选择参数 ${input} 缺少 options 函数`,
          packId,
          blockType,
          input,
        }),
      );
    }

    if (param.defaultValue !== undefined) {
      if (!mutable) {
        diagnostics.push(
          createErrorDiagnostic({
            code: 'block.invalid-default',
            message: `积木 ${blockType} 的参数 ${input} 不允许带默认值`,
            packId,
            blockType,
            input,
          }),
        );
      } else {
        const result = validateEventParamValue(param as unknown as IEventBlockParam, param.defaultValue);

        if (!result.ok) {
          diagnostics.push(
            createErrorDiagnostic({
              code: 'block.invalid-default',
              message: `积木 ${blockType} 的参数 ${input} 默认值不符合类型：${result.reason ?? '类型不符'}`,
              packId,
              blockType,
              input,
            }),
          );
        }
      }
    }

    const numericKeys = ['width', 'maxLines', 'marginLeft', 'marginRight'];

    for (const key of numericKeys) {
      const value = param[key];

      if (value === undefined) continue;

      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        diagnostics.push(
          createErrorDiagnostic({
            code: 'block.invalid-param-config',
            message: `积木 ${blockType} 的参数 ${input} 的 ${key} 必须是非负有限数`,
            packId,
            blockType,
            input,
          }),
        );
      }
    }

    if (
      typeof param.maxLines === 'number' &&
      (param.maxLines < EVENT_PARAM_MAX_LINES_MIN || param.maxLines > EVENT_PARAM_MAX_LINES_MAX)
    ) {
      diagnostics.push(
        createErrorDiagnostic({
          code: 'block.invalid-param-config',
          message: `积木 ${blockType} 的参数 ${input} 的 maxLines 超出范围`,
          packId,
          blockType,
          input,
        }),
      );
    }

    const allowed = new Set([...PARAM_BASE_KEYS, ...PARAM_CONFIG_KEYS[typedKind]]);

    for (const key of Object.keys(param)) {
      if (allowed.has(key)) continue;

      diagnostics.push(
        createErrorDiagnostic({
          code: 'block.invalid-param-config',
          message: `积木 ${blockType} 的参数 ${input} 出现未知配置 ${key}`,
          packId,
          blockType,
          input,
        }),
      );
    }

    return diagnostics;
  }

  /**
   * 校验一个积木的参数清单：每个参数实例都要通过校验
   * @param packId 所属 pack id
   * @param blockType 所属积木类型 id
   * @param schema 待校验的积木
   * @param diagnostics 诊断收集数组
   */
  private validateParams(
    packId: string,
    blockType: string,
    schema: IEventBlockSchema,
    diagnostics: IEventRegistryDiagnostic[],
  ): void {
    const params = schema.params;
    if (params === undefined) return;

    if (!Array.isArray(params)) {
      diagnostics.push(
        createErrorDiagnostic({
          code: 'block.invalid-params',
          message: `积木 ${blockType} 的 params 必须是数组`,
          packId,
          blockType,
        }),
      );

      return;
    }

    for (let paramIndex = 0; paramIndex < params.length; paramIndex++) {
      for (const diagnostic of this.validateParam(packId, blockType, paramIndex, params[paramIndex])) {
        diagnostics.push(diagnostic);
      }
    }
  }

  /**
   * 校验单个积木：type 非空且不与同包 / 已注册 schema 冲突，并校验参数
   * @param packId 所属 pack id
   * @param schema 待校验的积木
   * @param previousTypes 被替换 pack 已占用的 type 集合
   * @param seenTypes 本次 pack 内已出现的 type 集合
   * @param diagnostics 诊断收集数组
   */
  private validateBlock(
    packId: string,
    schema: IEventBlockSchema,
    previousTypes: ReadonlySet<string>,
    seenTypes: Set<string>,
    diagnostics: IEventRegistryDiagnostic[],
  ): void {
    if (!schema || typeof schema.type !== 'string' || schema.type.length === 0) {
      diagnostics.push(createErrorDiagnostic({ code: 'block.invalid-type', message: '积木 type 不能为空', packId }));
      return;
    }

    const type = schema.type;
    if (seenTypes.has(type)) {
      diagnostics.push(
        createErrorDiagnostic({
          code: 'block.duplicate-type',
          message: `积木 type ${type} 在同一个 pack 内重复`,
          packId,
          blockType: type,
        }),
      );
    } else if (this.schemas.has(type) && !previousTypes.has(type)) {
      diagnostics.push(
        createErrorDiagnostic({
          code: 'block.duplicate-type',
          message: `积木 type ${type} 已注册`,
          packId,
          blockType: type,
        }),
      );
    }
    seenTypes.add(type);

    if (typeof schema.label !== 'string' || schema.label.length === 0) {
      diagnostics.push(
        createErrorDiagnostic({
          code: 'block.invalid-label',
          message: `积木 ${type} 缺少显示名称`,
          packId,
          blockType: type,
        }),
      );
    }

    this.validateParams(packId, type, schema, diagnostics);
  }

  /**
   * 校验整包：id / 版本号 / blocks 形状与规模，再逐块校验；只读不写
   * @param pack 待校验的积木包
   * @param previous 被替换的旧 pack；普通注册时为 null
   * @returns 本次校验产生的全部诊断
   */
  private validatePack(pack: IEventBlockPack, previous: IEventBlockPack | null): IEventRegistryDiagnostic[] {
    const diagnostics: IEventRegistryDiagnostic[] = [];
    const packId = typeof pack.id === 'string' ? pack.id : '';

    if (packId.length === 0) {
      diagnostics.push(createErrorDiagnostic({ code: 'pack.invalid-id', message: '积木包 id 不能为空', packId }));
    }
    if (!Number.isInteger(pack.version) || pack.version <= 0) {
      diagnostics.push(
        createErrorDiagnostic({ code: 'pack.invalid-version', message: '积木包版本号必须为正整数', packId }),
      );
    }

    const blocks = pack.blocks;
    if (!Array.isArray(blocks)) {
      diagnostics.push(
        createErrorDiagnostic({ code: 'pack.invalid-blocks', message: '积木包的 blocks 必须是数组', packId }),
      );
      return diagnostics;
    }
    if (blocks.length === 0) {
      diagnostics.push(createErrorDiagnostic({ code: 'pack.empty-blocks', message: '积木包至少包含一个积木', packId }));
      return diagnostics;
    }
    if (blocks.length > EVENT_MAX_BLOCKS) {
      diagnostics.push(
        createErrorDiagnostic({
          code: 'pack.too-many-blocks',
          message: `积木包不能超过 ${EVENT_MAX_BLOCKS} 个积木`,
          packId,
        }),
      );
      return diagnostics;
    }
    if (previous === null && this.packs.has(packId)) {
      diagnostics.push(
        createErrorDiagnostic({
          code: 'pack.duplicate-id',
          message: `积木包 ${packId} 已注册；替换请用 replacePack`,
          packId,
        }),
      );
    }

    const previousTypes = new Set<string>();
    if (previous !== null) {
      for (const schema of previous.blocks) previousTypes.add(schema.type);
    }

    const seenTypes = new Set<string>();
    for (const schema of blocks) this.validateBlock(packId, schema, previousTypes, seenTypes, diagnostics);

    return diagnostics;
  }

  /**
   * 把已经通过校验的 pack 写入实例表
   * @param pack 待提交的积木包
   * @returns 成功注册结果
   */
  private commitPack(pack: IEventBlockPack): IRegisterPackResult {
    const registeredBlockTypes: string[] = [];
    for (const schema of pack.blocks) {
      this.schemas.set(schema.type, schema);
      registeredBlockTypes.push(schema.type);
    }
    this.packs.set(pack.id, pack);

    return { ok: true, diagnostics: [], registeredBlockTypes };
  }

  /**
   * 从实例表移除一个 pack 及其 block types
   * @param pack 要移除的积木包
   */
  private removePack(pack: IEventBlockPack): void {
    for (const schema of pack.blocks) {
      if (this.schemas.get(schema.type) === schema) this.schemas.delete(schema.type);
    }
    this.packs.delete(pack.id);
  }

  registerBlock(schema: IEventBlockSchema): IRegisterPackResult {
    if (schema === null || typeof schema !== 'object') {
      return {
        ok: false,
        diagnostics: [
          createErrorDiagnostic({ code: 'pack.invalid-shape', message: '积木说明书必须是对象', packId: '' }),
        ],
        registeredBlockTypes: [],
      };
    }

    return this.registerPack({ id: `block:${schema.type}`, version: 1, blocks: [schema] });
  }

  registerPack(pack: IEventBlockPack): IRegisterPackResult {
    if (pack === null || typeof pack !== 'object') {
      return {
        ok: false,
        diagnostics: [createErrorDiagnostic({ code: 'pack.invalid-shape', message: '积木包必须是对象', packId: '' })],
        registeredBlockTypes: [],
      };
    }

    const diagnostics = this.validatePack(pack, null);
    if (diagnostics.some((item) => item.level === RegistryDiagnosticLevel.Error)) {
      return { ok: false, diagnostics, registeredBlockTypes: [] };
    }

    return this.commitPack(pack);
  }

  replacePack(pack: IEventBlockPack): IRegisterPackResult {
    if (pack === null || typeof pack !== 'object') {
      return {
        ok: false,
        diagnostics: [createErrorDiagnostic({ code: 'pack.invalid-shape', message: '积木包必须是对象', packId: '' })],
        registeredBlockTypes: [],
      };
    }

    const previous = this.packs.get(pack.id) ?? null;
    const diagnostics = this.validatePack(pack, previous);
    if (diagnostics.some((item) => item.level === RegistryDiagnosticLevel.Error)) {
      return { ok: false, diagnostics, registeredBlockTypes: [] };
    }

    if (previous !== null) this.removePack(previous);

    return this.commitPack(pack);
  }

  listSchemas(): readonly IEventBlockSchema[] {
    return [...this.schemas.values()];
  }

  getSchema(type: string): IEventBlockSchema | undefined {
    return this.schemas.get(type);
  }
}
