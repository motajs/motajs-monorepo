import {
  EventLayoutItemKind,
  EventSlotKind,
  EventVisualNodeKind,
  IEventBlockLayoutItem,
  IEventBlockNode,
  IEventBlockParamSchema,
  IEventBlockSchema,
  IEventFlattenedRow,
  IEventVisualBlock,
  IEventVisualBody,
  IEventVisualFlowCell,
  IEventVisualFlowLine,
  IEventVisualTree,
  IEventVisualValueSlot,
} from '../types';

// 视觉行模型：把只有节点行的压平行转换成块 / body / 槽 / 值槽的嵌套结构。
// 纯函数，无 DOM、无 React、无模块级可变状态。
// body 子块与值槽子块按节点对象身份从压平行索引里取行，产出顺序由 schema 声明顺序决定，
// 因此规范化把 body 键按字母序重排（如 ['else', 'then']）也不会丢块。

interface IEventVisualContext {
  /** 按类型 id 索引的 schema 快照 */
  readonly schemaByType: ReadonlyMap<string, IEventBlockSchema>;
  /** 按节点对象身份索引的压平行 */
  readonly rowByNode: ReadonlyMap<IEventBlockNode, IEventFlattenedRow>;
}

/**
 * 收集一段同级子块：按节点对象身份取行，产出顺序即入参顺序
 * @param nodes 期望的中立子节点；顺序即产出顺序
 * @param context schema 索引与行索引
 * @param bodyId 这段子块所在 body；根层与值槽子块为 null
 * @returns 这段子块的视觉结构
 */
function collectBlocks(
  nodes: readonly IEventBlockNode[],
  context: IEventVisualContext,
  bodyId: string | null,
): readonly IEventVisualBlock[] {
  const blocks: IEventVisualBlock[] = [];

  for (const node of nodes) {
    const block = collectBlock(node, context, bodyId);

    if (block !== null) blocks.push(block);
  }

  return blocks;
}

/**
 * 收集一个块：行由节点身份反查，body 与值槽按 schema 声明顺序递归
 * @param node 该块的中立节点
 * @param context schema 索引与行索引
 * @param bodyId 该块所在 body；根层与值槽子块为 null
 * @returns 该块的视觉结构；节点不在压平行里时为 null
 */
function collectBlock(
  node: IEventBlockNode,
  context: IEventVisualContext,
  bodyId: string | null,
): IEventVisualBlock | null {
  const row = context.rowByNode.get(node);

  if (row === undefined) return null;

  const schema = context.schemaByType.get(node.type) ?? null;
  const bodies: IEventVisualBody[] = [];
  const values: IEventVisualValueSlot[] = [];
  let flow: readonly IEventVisualFlowLine[] = [];

  if (schema !== null) {
    if (schema.bodies !== undefined) {
      for (const bodySchema of schema.bodies) {
        const bodyBlocks = collectBlocks(node.bodies[bodySchema.id] ?? [], context, bodySchema.id);

        bodies.push({
          kind: EventVisualNodeKind.Body,
          bodyId: bodySchema.id,
          label: bodySchema.label ?? bodySchema.id,
          depth: row.depth + 1,
          blocks: bodyBlocks,
          slot: {
            kind: EventVisualNodeKind.Slot,
            parentPath: row.path,
            bodyId: bodySchema.id,
            index: bodyBlocks.length,
            depth: row.depth + 1,
          },
        });
      }
    }

    if (schema.values !== undefined) {
      for (const valueSchema of schema.values) {
        const slot = node.values[valueSchema.id];
        const slotBlocks = slot !== undefined && slot.kind === EventSlotKind.Blocks ? slot.blocks : [];

        values.push({
          kind: EventVisualNodeKind.ValueSlot,
          slotId: valueSchema.id,
          label: valueSchema.label ?? valueSchema.id,
          depth: row.depth + 1,
          slot,
          blocks: collectBlocks(slotBlocks, context, null),
        });
      }
    }

    flow = resolveBlockFlow(schema, bodies, values);
  }

  return {
    kind: EventVisualNodeKind.Block,
    path: row.path,
    depth: row.depth,
    parentPath: row.parentPath,
    bodyId,
    indexInParent: row.indexInParent,
    node,
    schema,
    flow,
    values,
    bodies,
  };
}

/**
 * 取 schema 的版面项清单：有 layout 就用它并补齐漏列项，没有就按参数 → 子事件 → 值槽合成
 * @param schema 该块的 schema
 * @returns 版面项清单；漏列的参数 / 子事件 / 值槽按旧顺序追加在末尾
 */
function resolveLayoutItems(schema: IEventBlockSchema): readonly IEventBlockLayoutItem[] {
  const layout = schema.layout;
  const items: IEventBlockLayoutItem[] = [];

  if (layout === undefined || !Array.isArray(layout)) {
    if (Array.isArray(schema.params)) {
      for (const param of schema.params) items.push({ kind: EventLayoutItemKind.Param, id: param.id });
    }
    if (Array.isArray(schema.bodies)) {
      for (const body of schema.bodies) items.push({ kind: EventLayoutItemKind.Body, id: body.id });
    }
    if (Array.isArray(schema.values)) {
      for (const value of schema.values) items.push({ kind: EventLayoutItemKind.Value, id: value.id });
    }

    return items;
  }

  for (const item of layout) items.push(item);

  const listedParams = new Set<string>();
  const listedBodies = new Set<string>();
  const listedValues = new Set<string>();

  for (const item of items) {
    if (item === null || typeof item !== 'object') continue;

    if (item.kind === EventLayoutItemKind.Param) listedParams.add(item.id);
    else if (item.kind === EventLayoutItemKind.Body) listedBodies.add(item.id);
    else if (item.kind === EventLayoutItemKind.Value) listedValues.add(item.id);
  }

  if (Array.isArray(schema.params)) {
    for (const param of schema.params) {
      if (!listedParams.has(param.id)) items.push({ kind: EventLayoutItemKind.Param, id: param.id });
    }
  }
  if (Array.isArray(schema.bodies)) {
    for (const body of schema.bodies) {
      if (!listedBodies.has(body.id)) items.push({ kind: EventLayoutItemKind.Body, id: body.id });
    }
  }
  if (Array.isArray(schema.values)) {
    for (const value of schema.values) {
      if (!listedValues.has(value.id)) items.push({ kind: EventLayoutItemKind.Value, id: value.id });
    }
  }

  return items;
}

/**
 * 把版面项编译成块内流水线：参数 / 值槽横向成格，子事件独占一行
 * @param schema 该块的 schema
 * @param bodies 已收集好的子事件区，按 schema 声明顺序
 * @param values 已收集好的值槽，按 schema 声明顺序
 * @returns 流水线行；取不到对应 body / 值槽 / 参数的项被跳过
 */
function resolveBlockFlow(
  schema: IEventBlockSchema,
  bodies: readonly IEventVisualBody[],
  values: readonly IEventVisualValueSlot[],
): readonly IEventVisualFlowLine[] {
  const items = resolveLayoutItems(schema);
  const paramById = new Map<string, IEventBlockParamSchema>();
  const bodyById = new Map<string, IEventVisualBody>();
  const valueById = new Map<string, IEventVisualValueSlot>();

  if (Array.isArray(schema.params)) {
    for (const param of schema.params) paramById.set(param.id, param);
  }
  for (const body of bodies) bodyById.set(body.bodyId, body);
  for (const value of values) valueById.set(value.slotId, value);

  const lines: IEventVisualFlowLine[] = [];
  // 版面来自 pack，是不可信结构：非对象项直接跳过，同一 (kind, id) 只编译一格，
  // 否则 null 项会在这里抛错打掉整棵树，重复项会让同一个参数 / 值槽以同一个 key 渲染两次。
  const seen = new Set<string>();
  let cells: IEventVisualFlowCell[] = [];

  for (const item of items) {
    if (item === null || typeof item !== 'object') continue;

    const itemKey = `${item.kind}:${item.id}`;

    if (seen.has(itemKey)) continue;

    seen.add(itemKey);

    if (item.kind === EventLayoutItemKind.Body) {
      const body = bodyById.get(item.id);

      if (body === undefined) continue;
      if (cells.length > 0) {
        lines.push({ cells });
        cells = [];
      }
      lines.push({ cells: [], body });
      continue;
    }

    if (item.kind === EventLayoutItemKind.Value) {
      const value = valueById.get(item.id);

      if (value === undefined) continue;
      cells.push({ kind: EventLayoutItemKind.Value, slotId: value.slotId, label: value.label });
      continue;
    }

    const param = paramById.get(item.id);

    if (param === undefined) continue;
    if (param.breakBefore === true && cells.length > 0) {
      lines.push({ cells });
      cells = [];
    }
    if (param.breakBefore === true) cells.push({ kind: EventLayoutItemKind.Param, param, breakBefore: true });
    else cells.push({ kind: EventLayoutItemKind.Param, param });
  }

  if (cells.length > 0) lines.push({ cells });

  return lines;
}

/**
 * 按 `breakBefore` 把参数切成视觉行：首参数上的标记不产生空行，空清单返回空数组
 * @param params schema 声明的参数清单
 * @returns 每一行的参数；行内顺序与入参一致
 */
export function splitEventParamRows(
  params: readonly IEventBlockParamSchema[],
): readonly (readonly IEventBlockParamSchema[])[] {
  const lines: IEventBlockParamSchema[][] = [];
  let line: IEventBlockParamSchema[] | undefined = undefined;

  for (const param of params) {
    if (line === undefined) {
      line = [];
    } else if (param.breakBefore === true) {
      lines.push(line);
      line = [];
    }

    line.push(param);
  }

  if (line !== undefined) lines.push(line);

  return lines;
}

/**
 * 把压平行转换成块 / body / 槽 / 值槽的嵌套视觉树
 * @param rows 当前中立树压平后的可见行，只有节点行
 * @param schemas 注册表 schema 快照
 * @returns 根块数组与事件结尾的插入槽
 */
export function buildEventVisualTree(
  rows: readonly IEventFlattenedRow[],
  schemas: readonly IEventBlockSchema[],
): IEventVisualTree {
  const schemaByType = new Map<string, IEventBlockSchema>();
  const rowByNode = new Map<IEventBlockNode, IEventFlattenedRow>();
  const rootNodes: IEventBlockNode[] = [];

  for (const schema of schemas) schemaByType.set(schema.type, schema);

  for (const row of rows) {
    rowByNode.set(row.node, row);

    if (row.depth === 0 && row.parentPath === null) rootNodes.push(row.node);
  }

  const roots = collectBlocks(rootNodes, { schemaByType, rowByNode }, null);

  return {
    roots,
    rootSlot: {
      kind: EventVisualNodeKind.Slot,
      parentPath: null,
      bodyId: null,
      index: roots.length,
      depth: 0,
    },
  };
}
