import { EVENT_MAX_BLOCKS } from '../constants';
import {
  BlockParamKind,
  EventLayoutItemKind,
  IBlockRegistry,
  IEventBlockPack,
  IEventBlockSchema,
  IEventRegistryDiagnostic,
  IRegisterPackResult,
  RegistryDiagnosticLevel,
} from '../types';
import { validateEventParamValue } from '../model/validation';

// 事件积木注册表：schema 表与 pack 表都是实例字段；注册先校验后提交，任何 error 都不落块。
// 校验阶段只读、提交阶段才写，因此失败不会留下半可用状态；replacePack 在移除旧 pack 前完成校验。

interface IDiagnosticInit {
  /** 稳定诊断码 */
  readonly code: string;
  /** 人读诊断文案 */
  readonly message: string;
  /** 关联的 pack id；pack 本身没有合法 id 时为空串 */
  readonly packId: string;
  /** 关联的积木类型 id */
  readonly blockType?: string;
  /** 关联的参数 / body / value 槽 id */
  readonly input?: string;
}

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
 * 判断参数 kind 是否为已登记的参数控件种类
 * @param kind 待判断的参数 kind
 * @returns 属于十二种已知 kind 时为 true
 */
function isKnownParamKind(kind: BlockParamKind): boolean {
  switch (kind) {
    case BlockParamKind.Bool:
    case BlockParamKind.Enum:
    case BlockParamKind.Number:
    case BlockParamKind.Text:
    case BlockParamKind.Code:
    case BlockParamKind.Point:
    case BlockParamKind.Asset:
    case BlockParamKind.EventRef:
    case BlockParamKind.EventRefList:
    case BlockParamKind.Json:
    case BlockParamKind.Color:
    case BlockParamKind.MultiSelect:
      return true;
    default:
      return false;
  }
}

/**
 * 判断版面项 kind 是否为已登记的三种之一
 * @param kind 待判断的版面项 kind
 * @returns 属于参数 / 子事件区 / 值槽时为 true
 */
function isKnownLayoutItemKind(kind: EventLayoutItemKind): boolean {
  switch (kind) {
    case EventLayoutItemKind.Param:
    case EventLayoutItemKind.Body:
    case EventLayoutItemKind.Value:
      return true;
    default:
      return false;
  }
}

export class BlockRegistry implements IBlockRegistry {
  /** 已注册的积木 schema，键为积木 type id */
  private readonly schemas: Map<string, IEventBlockSchema> = new Map();
  /** 已注册的 pack，键为 pack id */
  private readonly packs: Map<string, IEventBlockPack> = new Map();

  /**
   * 校验一个积木的参数清单：id 不重复、kind 已知、默认值符合 kind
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

    const seenIds = new Set<string>();
    for (const param of params) {
      if (!param || typeof param.id !== 'string' || param.id.length === 0) {
        diagnostics.push(
          createErrorDiagnostic({
            code: 'block.invalid-param-id',
            message: `积木 ${blockType} 存在空参数 id`,
            packId,
            blockType,
          }),
        );
        continue;
      }
      if (seenIds.has(param.id)) {
        diagnostics.push(
          createErrorDiagnostic({
            code: 'block.duplicate-param',
            message: `积木 ${blockType} 的参数 id ${param.id} 重复`,
            packId,
            blockType,
            input: param.id,
          }),
        );
      }
      seenIds.add(param.id);

      if (!isKnownParamKind(param.kind)) {
        diagnostics.push(
          createErrorDiagnostic({
            code: 'block.invalid-param-kind',
            message: `积木 ${blockType} 的参数 ${param.id} 使用了未知 kind`,
            packId,
            blockType,
            input: param.id,
          }),
        );
        continue;
      }
      if (param.defaultValue !== undefined) {
        const result = validateEventParamValue(param, param.defaultValue);
        if (!result.ok) {
          diagnostics.push(
            createErrorDiagnostic({
              code: 'block.invalid-default',
              message: `积木 ${blockType} 的参数 ${param.id} 默认值不符合类型：${result.reason ?? '类型不符'}`,
              packId,
              blockType,
              input: param.id,
            }),
          );
        }
      }
    }
  }

  /**
   * 校验块内版面声明：形状、引用存在性、重复项与完整性；漏列任何既有项都阻断注册
   * @param packId 所属 pack id
   * @param blockType 所属积木类型 id
   * @param schema 待校验的积木
   * @param diagnostics 诊断收集数组
   */
  private validateLayout(
    packId: string,
    blockType: string,
    schema: IEventBlockSchema,
    diagnostics: IEventRegistryDiagnostic[],
  ): void {
    const layout = schema.layout;
    if (layout === undefined) return;
    if (!Array.isArray(layout)) {
      diagnostics.push(
        createErrorDiagnostic({
          code: 'block.invalid-layout',
          message: `积木 ${blockType} 的 layout 必须是数组`,
          packId,
          blockType,
        }),
      );
      return;
    }

    const paramIds = new Set<string>();
    if (Array.isArray(schema.params)) for (const param of schema.params) paramIds.add(param.id);
    const bodyIds = new Set<string>();
    if (Array.isArray(schema.bodies)) for (const body of schema.bodies) bodyIds.add(body.id);
    const valueIds = new Set<string>();
    if (Array.isArray(schema.values)) for (const value of schema.values) valueIds.add(value.id);

    const listedParamIds = new Set<string>();
    const listedBodyIds = new Set<string>();
    const listedValueIds = new Set<string>();
    const seenKeys = new Set<string>();

    for (const item of layout) {
      if (!item || typeof item.id !== 'string' || item.id.length === 0 || !isKnownLayoutItemKind(item.kind)) {
        diagnostics.push(
          createErrorDiagnostic({
            code: 'block.invalid-layout',
            message: `积木 ${blockType} 的 layout 存在空 id 或未知种类的项`,
            packId,
            blockType,
          }),
        );
        continue;
      }

      const key = `${item.kind}:${item.id}`;
      if (seenKeys.has(key)) {
        diagnostics.push(
          createErrorDiagnostic({
            code: 'block.duplicate-layout-item',
            message: `积木 ${blockType} 的 layout 项 ${item.id} 重复`,
            packId,
            blockType,
            input: item.id,
          }),
        );
        continue;
      }
      seenKeys.add(key);

      if (item.kind === EventLayoutItemKind.Param) {
        if (!paramIds.has(item.id)) {
          diagnostics.push(
            createErrorDiagnostic({
              code: 'block.unknown-layout-item',
              message: `积木 ${blockType} 的 layout 引用了不存在的参数 ${item.id}`,
              packId,
              blockType,
              input: item.id,
            }),
          );
          continue;
        }
        listedParamIds.add(item.id);
      } else if (item.kind === EventLayoutItemKind.Body) {
        if (!bodyIds.has(item.id)) {
          diagnostics.push(
            createErrorDiagnostic({
              code: 'block.unknown-layout-item',
              message: `积木 ${blockType} 的 layout 引用了不存在的子事件 ${item.id}`,
              packId,
              blockType,
              input: item.id,
            }),
          );
          continue;
        }
        listedBodyIds.add(item.id);
      } else {
        if (!valueIds.has(item.id)) {
          diagnostics.push(
            createErrorDiagnostic({
              code: 'block.unknown-layout-item',
              message: `积木 ${blockType} 的 layout 引用了不存在的值槽 ${item.id}`,
              packId,
              blockType,
              input: item.id,
            }),
          );
          continue;
        }
        listedValueIds.add(item.id);
      }
    }

    for (const id of paramIds) {
      if (listedParamIds.has(id)) continue;
      diagnostics.push(
        createErrorDiagnostic({
          code: 'block.incomplete-layout',
          message: `积木 ${blockType} 的 layout 漏列参数 ${id}`,
          packId,
          blockType,
          input: id,
        }),
      );
    }
    for (const id of bodyIds) {
      if (listedBodyIds.has(id)) continue;
      diagnostics.push(
        createErrorDiagnostic({
          code: 'block.incomplete-layout',
          message: `积木 ${blockType} 的 layout 漏列子事件 ${id}`,
          packId,
          blockType,
          input: id,
        }),
      );
    }
    for (const id of valueIds) {
      if (listedValueIds.has(id)) continue;
      diagnostics.push(
        createErrorDiagnostic({
          code: 'block.incomplete-layout',
          message: `积木 ${blockType} 的 layout 漏列值槽 ${id}`,
          packId,
          blockType,
          input: id,
        }),
      );
    }
  }

  /**
   * 校验一个积木的 body / value 槽清单：id 非空且不重复
   * @param packId 所属 pack id
   * @param blockType 所属积木类型 id
   * @param schema 待校验的积木
   * @param diagnostics 诊断收集数组
   */
  private validateSlots(
    packId: string,
    blockType: string,
    schema: IEventBlockSchema,
    diagnostics: IEventRegistryDiagnostic[],
  ): void {
    const bodies = schema.bodies;
    if (bodies !== undefined) {
      if (!Array.isArray(bodies)) {
        diagnostics.push(
          createErrorDiagnostic({
            code: 'block.invalid-bodies',
            message: `积木 ${blockType} 的 bodies 必须是数组`,
            packId,
            blockType,
          }),
        );
      } else {
        const seenBodies = new Set<string>();
        for (const body of bodies) {
          if (!body || typeof body.id !== 'string' || body.id.length === 0) {
            diagnostics.push(
              createErrorDiagnostic({
                code: 'block.invalid-body-id',
                message: `积木 ${blockType} 存在空 body id`,
                packId,
                blockType,
              }),
            );
            continue;
          }
          if (seenBodies.has(body.id)) {
            diagnostics.push(
              createErrorDiagnostic({
                code: 'block.duplicate-body',
                message: `积木 ${blockType} 的 body id ${body.id} 重复`,
                packId,
                blockType,
                input: body.id,
              }),
            );
          }
          seenBodies.add(body.id);
        }
      }
    }

    const values = schema.values;
    if (values !== undefined) {
      if (!Array.isArray(values)) {
        diagnostics.push(
          createErrorDiagnostic({
            code: 'block.invalid-values',
            message: `积木 ${blockType} 的 values 必须是数组`,
            packId,
            blockType,
          }),
        );
      } else {
        const seenValues = new Set<string>();
        for (const value of values) {
          if (!value || typeof value.id !== 'string' || value.id.length === 0) {
            diagnostics.push(
              createErrorDiagnostic({
                code: 'block.invalid-value-id',
                message: `积木 ${blockType} 存在空 value id`,
                packId,
                blockType,
              }),
            );
            continue;
          }
          if (seenValues.has(value.id)) {
            diagnostics.push(
              createErrorDiagnostic({
                code: 'block.duplicate-value',
                message: `积木 ${blockType} 的 value id ${value.id} 重复`,
                packId,
                blockType,
                input: value.id,
              }),
            );
          }
          seenValues.add(value.id);
        }
      }
    }
  }

  /**
   * 校验单个积木：type 非空且不与同包 / 已注册 schema 冲突，并校验参数与槽位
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
    this.validateLayout(packId, type, schema, diagnostics);
    this.validateSlots(packId, type, schema, diagnostics);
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
