import {
  EventBlockPath,
  EventVisualCellKind,
  EventVisualNodeKind,
  IEventBlockNode,
  IEventBlockSchema,
  IEventFlattenedRow,
  IEventTreeModel,
  IEventVisualBlock,
  IEventVisualBody,
  IEventVisualFlowCell,
  IEventVisualFlowLine,
  IEventVisualTree,
} from '../types';
import {
  isDividerParam,
  isLineBreakParam,
  isMultiLineCodeParam,
  isMultiLineInputParam,
  isMutableEventParamKind,
  isSubBlockParam,
  isTextParam,
} from '../params';

// 视觉行模型：把只有节点行的压平行转换成块 / 子块 / 流水线结构。
// 纯函数，无 DOM、无 React、无模块级可变状态。
// 块内流水线按参数数组顺序编译：不变参数（文字 / 分割线 / 换行）直接进流，可变参数按下标读值，
// 子块参数生成「子块区」行，多行参数前后强制换行独占一行；子块子节点按节点对象身份从行索引里取。

interface IEventVisualContext {
  /** 按类型 id 索引的 schema 快照 */
  readonly schemaByType: ReadonlyMap<string, IEventBlockSchema>;
  /** 按节点对象身份索引的压平行 */
  readonly rowByNode: ReadonlyMap<IEventBlockNode, IEventFlattenedRow>;
}

/**
 * 判断一个未知值是否是中立节点
 * @param value 待判断的值
 * @returns 含非空 type 与数组 params 时为 true
 */
function isEventBlockNodeLike(value: unknown): value is IEventBlockNode {
  if (typeof value !== 'object' || value === null) return false;

  const record = value as Record<string, unknown>;

  return typeof record.type === 'string' && Array.isArray(record.params);
}

/**
 * 收集一段同级子块：按节点对象身份取行，产出顺序即入参顺序
 * @param nodes 期望的中立子节点；顺序即产出顺序
 * @param context schema 索引与行索引
 * @param bodyId 这段子块所在子块参数的参数数组下标（字符串）；根层为 null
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
 * 把块定义的参数数组编译成块内流水线
 * @param node 该块的中立节点
 * @param schema 该块的 schema
 * @param row 该块所在的压平行
 * @param context schema 索引与行索引
 * @param bodies 收集子块区的输出数组
 * @returns 块内流水线行
 */
function compileFlow(
  node: IEventBlockNode,
  schema: IEventBlockSchema,
  row: IEventFlattenedRow,
  context: IEventVisualContext,
  bodies: IEventVisualBody[],
): readonly IEventVisualFlowLine[] {
  const lines: IEventVisualFlowLine[] = [];
  let cells: IEventVisualFlowCell[] = [];
  let separator = false;
  let dataIndex = 0;

  const flush = (): void => {
    if (cells.length === 0) return;

    lines.push({ cells, separator });
    cells = [];
    separator = false;
  };

  for (const param of schema.params ?? []) {
    if (isTextParam(param)) {
      cells.push({ kind: EventVisualCellKind.Text, text: param.text, textColor: param.textColor });
      continue;
    }

    if (isDividerParam(param)) {
      cells.push({ kind: EventVisualCellKind.Divider, marginLeft: param.marginLeft, marginRight: param.marginRight });
      continue;
    }

    if (isLineBreakParam(param)) {
      flush();
      separator = true;
      continue;
    }

    if (!isMutableEventParamKind(param.kind)) continue;

    const storageIndex = dataIndex;
    dataIndex += 1;

    if (isSubBlockParam(param)) {
      flush();

      const raw = node.params[storageIndex];
      const children = Array.isArray(raw) && raw.every((item) => isEventBlockNodeLike(item)) ? raw : [];
      const bodyId = `${storageIndex}`;
      const bodyBlocks = collectBlocks(children, context, bodyId);
      const body: IEventVisualBody = {
        kind: EventVisualNodeKind.Body,
        bodyId,
        label: param.label ?? bodyId,
        depth: row.depth + 1,
        blocks: bodyBlocks,
        slot: {
          kind: EventVisualNodeKind.Slot,
          parentPath: row.path,
          bodyId,
          index: bodyBlocks.length,
          depth: row.depth + 1,
        },
      };

      bodies.push(body);
      lines.push({ cells: [], separator, body });
      separator = false;
      continue;
    }

    if (isMultiLineInputParam(param) || isMultiLineCodeParam(param)) {
      flush();
      lines.push({ cells: [{ kind: EventVisualCellKind.Param, param }], separator });
      separator = false;
      continue;
    }

    cells.push({ kind: EventVisualCellKind.Param, param });
  }

  flush();

  return lines;
}

/**
 * 收集一个块的视觉结构：行由节点身份反查，子块按参数数组顺序递归
 * @param node 该块的中立节点
 * @param context schema 索引与行索引
 * @param bodyId 该块所在子块参数的参数数组下标（字符串）；根层为 null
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
  let flow: readonly IEventVisualFlowLine[] = [];

  if (schema !== null) flow = compileFlow(node, schema, row, context, bodies);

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
    bodies,
  };
}

/**
 * 把压平行转换成块 / 子块 / 流水线的嵌套视觉树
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

/**
 * 一次把可见行编译成「视觉树 + 行下标表 + 子孙数表」：后两张表用一遍栈扫描得出，不再逐块扫描整表
 * @param rows 当前中立树压平后的可见行
 * @param schemas 注册表 schema 快照
 * @returns 视觉树与两张查询表
 */
export function buildEventTreeModel(
  rows: readonly IEventFlattenedRow[],
  schemas: readonly IEventBlockSchema[],
): IEventTreeModel {
  const visual = buildEventVisualTree(rows, schemas);
  const rowIndexByPath = new Map<EventBlockPath, number>();
  const descendantCountByPath = new Map<EventBlockPath, number>();
  const stack: { readonly index: number; readonly depth: number }[] = [];

  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];

    rowIndexByPath.set(row.path, index);

    while (stack.length > 0 && stack[stack.length - 1].depth >= row.depth) {
      const frame = stack.pop()!;

      descendantCountByPath.set(rows[frame.index].path, index - frame.index - 1);
    }

    stack.push({ index, depth: row.depth });
  }

  while (stack.length > 0) {
    const frame = stack.pop()!;

    descendantCountByPath.set(rows[frame.index].path, rows.length - frame.index - 1);
  }

  return { visual, rowIndexByPath, descendantCountByPath };
}
