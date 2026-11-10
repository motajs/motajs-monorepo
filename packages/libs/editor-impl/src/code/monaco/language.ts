import { DEFAULT_CODE_LANGUAGE_MAP } from '../constants';

// 语言映射与模型 URI 的纯函数：不接触 Monaco、DOM 或文件系统。

/**
 * 从路径取小写扩展名
 * @param path 文件路径
 * @returns 小写扩展名；无扩展名时为空串
 */
export function codeExtensionOf(path: string): string {
  const fileName = path.slice(path.lastIndexOf('/') + 1);
  const dotIndex = fileName.lastIndexOf('.');

  if (dotIndex === -1 || dotIndex === fileName.length - 1) return '';

  return fileName.slice(dotIndex + 1).toLowerCase();
}

/**
 * 按扩展名决定 Monaco 语言 id
 * @param path 文件路径
 * @param overrides 宿主提供的扩展名到语言 id 覆盖表
 * @returns 覆盖表优先、其次内置映射；都没有时为 `plaintext`
 */
export function codeLanguageOf(path: string, overrides?: Readonly<Record<string, string>>): string {
  const extension = codeExtensionOf(path);
  const builtIn: Readonly<Record<string, string>> = DEFAULT_CODE_LANGUAGE_MAP;

  if (overrides !== undefined && Object.hasOwn(overrides, extension)) return overrides[extension];
  if (Object.hasOwn(builtIn, extension)) return builtIn[extension];

  return 'plaintext';
}

/**
 * 生成按面板实例隔离、带真实扩展名的 Monaco 模型地址
 * @param instanceId 面板实例标识
 * @param identifier 文件路径或片段标识
 * @param extension 模型扩展名；为空时回退 `txt`
 * @returns 形如 `inmemory://motajs/<实例>/<标识>.<扩展名>` 的地址
 */
export function codeModelUriOf(instanceId: string, identifier: string, extension: string): string {
  const suffix = extension.length === 0 ? 'txt' : extension;

  return `inmemory://motajs/${encodeURIComponent(instanceId)}/${encodeURIComponent(identifier)}.${suffix}`;
}
