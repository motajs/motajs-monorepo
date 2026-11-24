import {
  BlockParamKind,
  ICheckboxParam,
  ICodeParam,
  IColorParam,
  IDividerParam,
  IEventBlockParam,
  IInputParam,
  ILineBreakParam,
  IMultiLineCodeParam,
  IMultiLineInputParam,
  IMultiPointParam,
  IMultiSelectParam,
  IPointParam,
  ISelectParam,
  ISubBlockParam,
  ITextParam,
} from '../types';

/**
 * 判断参数是否为固定文字参数
 * @param param 待判定的参数实例
 * @returns 收窄为固定文字参数时返回 true
 */
export function isTextParam(param: IEventBlockParam): param is ITextParam {
  return param.kind === BlockParamKind.Text;
}

/**
 * 判断参数是否为竖向分隔线参数
 * @param param 待判定的参数实例
 * @returns 收窄为竖向分隔线参数时返回 true
 */
export function isDividerParam(param: IEventBlockParam): param is IDividerParam {
  return param.kind === BlockParamKind.Divider;
}

/**
 * 判断参数是否为换行参数
 * @param param 待判定的参数实例
 * @returns 收窄为换行参数时返回 true
 */
export function isLineBreakParam(param: IEventBlockParam): param is ILineBreakParam {
  return param.kind === BlockParamKind.LineBreak;
}

/**
 * 判断参数是否为单行输入参数
 * @param param 待判定的参数实例
 * @returns 收窄为单行输入参数时返回 true
 */
export function isInputParam(param: IEventBlockParam): param is IInputParam {
  return param.kind === BlockParamKind.Input;
}

/**
 * 判断参数是否为多行输入参数
 * @param param 待判定的参数实例
 * @returns 收窄为多行输入参数时返回 true
 */
export function isMultiLineInputParam(param: IEventBlockParam): param is IMultiLineInputParam {
  return param.kind === BlockParamKind.MultiLineInput;
}

/**
 * 判断参数是否为单行代码参数
 * @param param 待判定的参数实例
 * @returns 收窄为单行代码参数时返回 true
 */
export function isCodeParam(param: IEventBlockParam): param is ICodeParam {
  return param.kind === BlockParamKind.Code;
}

/**
 * 判断参数是否为多行代码参数
 * @param param 待判定的参数实例
 * @returns 收窄为多行代码参数时返回 true
 */
export function isMultiLineCodeParam(param: IEventBlockParam): param is IMultiLineCodeParam {
  return param.kind === BlockParamKind.MultiLineCode;
}

/**
 * 判断参数是否为复选框参数
 * @param param 待判定的参数实例
 * @returns 收窄为复选框参数时返回 true
 */
export function isCheckboxParam(param: IEventBlockParam): param is ICheckboxParam {
  return param.kind === BlockParamKind.Checkbox;
}

/**
 * 判断参数是否为调色板参数
 * @param param 待判定的参数实例
 * @returns 收窄为调色板参数时返回 true
 */
export function isColorParam(param: IEventBlockParam): param is IColorParam {
  return param.kind === BlockParamKind.Color;
}

/**
 * 判断参数是否为单选参数
 * @param param 待判定的参数实例
 * @returns 收窄为单选参数时返回 true
 */
export function isSelectParam(param: IEventBlockParam): param is ISelectParam {
  return param.kind === BlockParamKind.Select;
}

/**
 * 判断参数是否为多选参数
 * @param param 待判定的参数实例
 * @returns 收窄为多选参数时返回 true
 */
export function isMultiSelectParam(param: IEventBlockParam): param is IMultiSelectParam {
  return param.kind === BlockParamKind.MultiSelect;
}

/**
 * 判断参数是否为子块参数
 * @param param 待判定的参数实例
 * @returns 收窄为子块参数时返回 true
 */
export function isSubBlockParam(param: IEventBlockParam): param is ISubBlockParam {
  return param.kind === BlockParamKind.SubBlock;
}

/**
 * 判断参数是否为地图单点参数
 * @param param 待判定的参数实例
 * @returns 收窄为地图单点参数时返回 true
 */
export function isPointParam(param: IEventBlockParam): param is IPointParam {
  return param.kind === BlockParamKind.Point;
}

/**
 * 判断参数是否为地图多点参数
 * @param param 待判定的参数实例
 * @returns 收窄为地图多点参数时返回 true
 */
export function isMultiPointParam(param: IEventBlockParam): param is IMultiPointParam {
  return param.kind === BlockParamKind.MultiPoint;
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

/**
 * 判断参数类型标签是否为可变参数
 * @param kind 待判定的参数类型标签
 * @returns 可变成员返回 true，不变成员与未知值返回 false
 */
export function isMutableEventParamKind(kind: BlockParamKind): boolean {
  switch (kind) {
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

/**
 * 把完整参数下标换算成数据数组下标
 * @param params 块定义里的完整参数列表（含不变参数）
 * @param paramIndex 完整参数列表里的下标
 * @returns 数据数组下标；命中不变参数或越界时返回 undefined
 */
export function resolveEventParamStorageIndex(
  params: readonly IEventBlockParam[],
  paramIndex: number,
): number | undefined {
  const target = params[paramIndex];

  if (target === undefined || !isMutableEventParamKind(target.kind)) return undefined;

  let storageIndex = 0;

  for (let index = 0; index < paramIndex; index += 1) {
    if (isMutableEventParamKind(params[index].kind)) storageIndex += 1;
  }

  return storageIndex;
}
