// 语言映射与模型 URI 的纯函数：不接触 Monaco、DOM 或文件系统。

/**
 * 从路径取小写扩展名
 * @param _path 文件路径
 * @returns 小写扩展名；无扩展名时为空串
 */
export function codeExtensionOf(_path: string): string {
  return '';
}

/**
 * 按扩展名决定 Monaco 语言 id
 * @param _path 文件路径
 * @param _overrides 宿主提供的扩展名到语言 id 覆盖表
 * @returns 覆盖表优先、其次内置映射；都没有时为 `plaintext`
 */
export function codeLanguageOf(_path: string, _overrides?: Readonly<Record<string, string>>): string {
  return 'plaintext';
}

/**
 * 生成按面板实例隔离、带真实扩展名的 Monaco 模型地址
 * @param _instanceId 面板实例标识
 * @param _identifier 文件路径或片段标识
 * @param _extension 模型扩展名；为空时回退 `txt`
 * @returns 形如 `inmemory://motajs/<实例>/<标识>.<扩展名>` 的地址
 */
export function codeModelUriOf(_instanceId: string, _identifier: string, _extension: string): string {
  return '';
}
