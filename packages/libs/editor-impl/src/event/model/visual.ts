import {
  EventBlockPath,
  EventSlotKind,
  EventVisualNodeKind,
  IEventBlockNode,
  IEventBlockParamSchema,
  IEventBlockSchema,
  IEventFlattenedRow,
  IEventVisualBlock,
  IEventVisualBody,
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
  let paramRows: readonly (readonly IEventBlockParamSchema[])[] = [];

  if (schema !== null) {
    if (schema.params !== undefined) paramRows = splitEventParamRows(schema.params);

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
    paramRows,
    values,
    bodies,
  };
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
