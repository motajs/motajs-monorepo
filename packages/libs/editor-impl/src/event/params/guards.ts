import { BlockParamKind, IEventBlockParam, ITextParam } from '../types';

/**
 * 判断参数是否为固定文字参数
 * @param param 待判定的参数实例
 * @returns 收窄为固定文字参数时返回 true
 */
export function isTextParam(param: IEventBlockParam): param is ITextParam {
  return param.kind === BlockParamKind.Text;
}

/**
 * 判断参数类型标签是否为已知的 14 个成员之一
 * @param kind 待判定的参数类型标签
 * @returns 已知成员返回 true，未知值返回 false
 */
export function isKnownParamKind(kind: BlockParamKind): boolean {
  switch (kind) {
    case BlockParamKind.Text:
    case BlockParamKind.Divider:
    case BlockParamKind.LineBreak:
    case BlockParamKind.Input:
    case BlockParamKind.MultiLineInput:
    case BlockParamKind.Code:
    case BlockParamKind.MultiLineCode:
    case BlockParamKind.Checkbox:
    case BlockParamKind.Color:
    case BlockParamKind.Select:
    case BlockParamKind.MultiSelect:
    case BlockParamKind.SubBlock:
    case BlockParamKind.Point:
    case BlockParamKind.MultiPoint:
      return true;
    default:
      return false;
  }
}
