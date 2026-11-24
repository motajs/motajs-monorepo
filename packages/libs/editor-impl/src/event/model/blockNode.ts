import { IEventBlockNode, IEventBlockSchema } from '../types';
import { isMutableEventParamKind, isSubBlockParam } from '../params/guards';

// 从块定义造默认节点的纯函数：只遍历可变参数、按数据下标摆放默认值；子块参数恒给空数组；
// 可选参数没有默认值就留 undefined 空位，保证下标与参数定义一一对应。插入与调色板预览共用这份逻辑。

/**
 * 从块定义造一个默认中立节点
 * @param schema 要造节点的块定义
 * @returns 参数数组按下标摆放默认值的中立节点
 */
export function createBlockNode(schema: IEventBlockSchema): IEventBlockNode {
  const params: unknown[] = [];

  for (const param of schema.params ?? []) {
    if (!isMutableEventParamKind(param.kind)) continue;

    if (isSubBlockParam(param)) {
      params.push([]);
      continue;
    }

    params.push(param.defaultValue);
  }

  return { type: schema.type, params };
}
