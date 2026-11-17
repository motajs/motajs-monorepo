import {
  EventBlockPath,
  EventSlotKind,
  EventVisualNodeKind,
  IEventBlockBodySchema,
  IEventBlockNode,
  IEventBlockParamSchema,
  IEventBlockSchema,
  IEventBlockValueSchema,
  IEventFlattenedRow,
  IEventVisualBlock,
  IEventVisualBody,
  IEventVisualTree,
  IEventVisualValueSlot,
} from '../types';

// 视觉行模型：把只有节点行的压平行转换成块 / body / 槽 / 值槽的嵌套结构。
// 纯函数，无 DOM、无 React、无模块级可变状态；按 rows 顺序消费，不自行重排。

interface IEventVisualBlockRequest {
  /** 期望的中立子节点，顺序即产出顺序 */
  readonly nodes: readonly IEventBlockNode[];
  /** 这段子块的嵌套深度 */
  readonly depth: number;
  /** 父块路径；根层为 null */
  readonly parentPath: EventBlockPath | null;
  /** 这段子块所在 body；根层与值槽子块为 null */
  readonly bodyId: string | null;
}

interface IEventVisualBodyRequest {
  /** 该块的中立节点 */
  readonly node: IEventBlockNode;
  /** 该块的路径 */
  readonly path: EventBlockPath;
  /** 该块的嵌套深度 */
  readonly depth: number;
  /** 要收集的 body 说明书 */
  readonly schema: IEventBlockBodySchema;
}

interface IEventVisualValueSlotRequest {
  /** 该块的中立节点 */
  readonly node: IEventBlockNode;
  /** 该块的路径 */
  readonly path: EventBlockPath;
  /** 该块的嵌套深度 */
  readonly depth: number;
  /** 要收集的值槽说明书 */
  readonly schema: IEventBlockValueSchema;
}

interface IEventVisualBlocksCollectResult {
  /** 本次收集到的块 */
  readonly blocks: readonly IEventVisualBlock[];
  /** 下一个待消费的行下标 */
  readonly nextIndex: number;
}

interface IEventVisualBodyCollectResult {
  /** 本次收集到的 body */
  readonly body: IEventVisualBody;
  /** 下一个待消费的行下标 */
  readonly nextIndex: number;
}

interface IEventVisualValueSlotCollectResult {
  /** 本次收集到的值槽 */
  readonly valueSlot: IEventVisualValueSlot;
  /** 下一个待消费的行下标 */
  readonly nextIndex: number;
}

/**
 * 收集一个 body：先递归收子块，再补一条该 body 末尾的插入槽（空 body 同样有槽）
 * @param rows 当前中立树压平后的可见行
 * @param startIndex 该 body 第一个子行在 rows 里的下标
 * @param request 该 body 所属的块与说明书
 * @param schemaByType 按类型 id 索引的 schema 快照
 * @returns 该 body 的视觉结构与下一个待消费的行下标
 */
function collectBody(
  rows: readonly IEventFlattenedRow[],
  startIndex: number,
  request: IEventVisualBodyRequest,
  schemaByType: ReadonlyMap<string, IEventBlockSchema>,
): IEventVisualBodyCollectResult {
  const bodyId = request.schema.id;
  const children = request.node.bodies[bodyId] ?? [];
  const depth = request.depth + 1;
  const collected = collectBlocks(
    rows,
    startIndex,
    { nodes: children, depth, parentPath: request.path, bodyId },
    schemaByType,
  );

  return {
    body: {
      kind: EventVisualNodeKind.Body,
      bodyId,
      label: request.schema.label ?? bodyId,
      depth,
      blocks: collected.blocks,
      slot: {
        kind: EventVisualNodeKind.Slot,
        parentPath: request.path,
        bodyId,
        index: collected.blocks.length,
        depth,
      },
    },
    nextIndex: collected.nextIndex,
  };
}

/**
 * 收集一个值槽：结构化子块递归，手写 JS 与空槽都不递归
 * @param rows 当前中立树压平后的可见行
 * @param startIndex 该值槽第一个子行在 rows 里的下标
 * @param request 该值槽所属的块与说明书
 * @param schemaByType 按类型 id 索引的 schema 快照
 * @returns 该值槽的视觉结构与下一个待消费的行下标
 */
function collectValueSlot(
  rows: readonly IEventFlattenedRow[],
  startIndex: number,
  request: IEventVisualValueSlotRequest,
  schemaByType: ReadonlyMap<string, IEventBlockSchema>,
): IEventVisualValueSlotCollectResult {
  const slotId = request.schema.id;
  const slot = request.node.values[slotId];
  let children: readonly IEventBlockNode[] = [];

  if (slot !== undefined && slot.kind === EventSlotKind.Blocks) children = slot.blocks;

  const depth = request.depth + 1;
  const collected = collectBlocks(
    rows,
    startIndex,
    { nodes: children, depth, parentPath: request.path, bodyId: null },
    schemaByType,
  );

  return {
    valueSlot: {
      kind: EventVisualNodeKind.ValueSlot,
      slotId,
      label: request.schema.label ?? slotId,
      depth,
      slot,
      blocks: collected.blocks,
    },
    nextIndex: collected.nextIndex,
  };
}

/**
 * 顺序消费一段同级子块：每个块的 body 子块与值槽子块紧随其后被吃完，再交回游标
 * @param rows 当前中立树压平后的可见行
 * @param startIndex 这段子块第一个行在 rows 里的下标
 * @param request 这段子块的期望节点、深度、父路径与所在 body
 * @param schemaByType 按类型 id 索引的 schema 快照
 * @returns 这段子块的视觉结构与下一个待消费的行下标
 */
function collectBlocks(
  rows: readonly IEventFlattenedRow[],
  startIndex: number,
  request: IEventVisualBlockRequest,
  schemaByType: ReadonlyMap<string, IEventBlockSchema>,
): IEventVisualBlocksCollectResult {
  const blocks: IEventVisualBlock[] = [];
  let index = startIndex;
  let position = 0;

  while (index < rows.length && position < request.nodes.length) {
    const row = rows[index];

    if (row.depth !== request.depth) break;
    if (row.parentPath !== request.parentPath) break;
    if (row.node !== request.nodes[position]) break;

    const schema = schemaByType.get(row.node.type) ?? null;
    const bodies: IEventVisualBody[] = [];
    const values: IEventVisualValueSlot[] = [];
    let paramRows: readonly (readonly IEventBlockParamSchema[])[] = [];
    let nextIndex = index + 1;

    if (schema !== null) {
      if (schema.params !== undefined) paramRows = splitEventParamRows(schema.params);

      if (schema.bodies !== undefined) {
        for (const bodySchema of schema.bodies) {
          const bodyRequest: IEventVisualBodyRequest = {
            node: row.node,
            path: row.path,
            depth: row.depth,
            schema: bodySchema,
          };
          const collected = collectBody(rows, nextIndex, bodyRequest, schemaByType);

          bodies.push(collected.body);
          nextIndex = collected.nextIndex;
        }
      }

      if (schema.values !== undefined) {
        for (const valueSchema of schema.values) {
          const valueRequest: IEventVisualValueSlotRequest = {
            node: row.node,
            path: row.path,
            depth: row.depth,
            schema: valueSchema,
          };
          const collected = collectValueSlot(rows, nextIndex, valueRequest, schemaByType);

          values.push(collected.valueSlot);
          nextIndex = collected.nextIndex;
        }
      }
    }

    // schema 没声明的 body / 值槽子行不能被当成兄弟行，整段子树直接跳过
    while (nextIndex < rows.length && rows[nextIndex].depth > row.depth) nextIndex += 1;

    blocks.push({
      kind: EventVisualNodeKind.Block,
      path: row.path,
      depth: row.depth,
      parentPath: row.parentPath,
      bodyId: request.bodyId,
      indexInParent: row.indexInParent,
      node: row.node,
      schema,
      paramRows,
      values,
      bodies,
    });

    index = nextIndex;
    position += 1;
  }

  return { blocks, nextIndex: index };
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

  for (const schema of schemas) schemaByType.set(schema.type, schema);

  const rootNodes: IEventBlockNode[] = [];

  for (const row of rows) {
    if (row.depth !== 0 || row.parentPath !== null) continue;

    rootNodes.push(row.node);
  }

  const collected = collectBlocks(
    rows,
    0,
    { nodes: rootNodes, depth: 0, parentPath: null, bodyId: null },
    schemaByType,
  );

  return {
    roots: collected.blocks,
    rootSlot: {
      kind: EventVisualNodeKind.Slot,
      parentPath: null,
      bodyId: null,
      index: collected.blocks.length,
      depth: 0,
    },
  };
}
