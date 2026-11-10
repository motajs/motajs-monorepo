import { describe, expect, it } from 'vitest';
import { codeExtensionOf, codeLanguageOf, codeModelUriOf } from '../monaco/language';

describe('codeExtensionOf', () => {
  // 取最后一段最后一个点后的扩展名并转小写
  it('取最后一段的小写扩展名', () => {
    expect(codeExtensionOf('a/b/c.TSX')).toBe('tsx');
  });

  // 完全没有扩展名的路径返回空串
  it('无扩展名返回空串', () => {
    expect(codeExtensionOf('README')).toBe('');
  });

  // 点在末尾、点后为空返回空串
  it('点在末尾返回空串', () => {
    expect(codeExtensionOf('a.')).toBe('');
  });

  // 目录名里的点不参与扩展名判断
  it('只看最后一段的文件名', () => {
    expect(codeExtensionOf('dir.v2/file.ts')).toBe('ts');
  });
});

describe('codeLanguageOf', () => {
  // 内置映射把常见扩展名落到对应语言
  it('内置扩展名映射到对应语言', () => {
    expect(codeLanguageOf('item.ts')).toBe('typescript');
    expect(codeLanguageOf('item.tsx')).toBe('typescript');
    expect(codeLanguageOf('item.js')).toBe('javascript');
    expect(codeLanguageOf('item.jsx')).toBe('javascript');
    expect(codeLanguageOf('item.json')).toBe('json');
    expect(codeLanguageOf('item.jsonc')).toBe('json');
  });

  // 未知扩展名与无扩展名都回退纯文本
  it('未知或无扩展名回退纯文本', () => {
    expect(codeLanguageOf('item.txt')).toBe('plaintext');
    expect(codeLanguageOf('README')).toBe('plaintext');
  });

  // 宿主覆盖表优先于内置映射
  it('宿主覆盖表优先', () => {
    expect(codeLanguageOf('item.ts', { ts: 'javascript' })).toBe('javascript');
  });

  // 扩展名大小写不敏感
  it('扩展名大小写不敏感', () => {
    expect(codeLanguageOf('ITEM.TS')).toBe('typescript');
  });
});

describe('codeModelUriOf', () => {
  // URI 同时带上实例 id、原标识符与真实扩展名
  it('带实例 id 与真实扩展名', () => {
    const uri = codeModelUriOf('inst-1', 'src/content/item.tsx', 'tsx');

    expect(uri).toContain('inst-1');
    expect(uri).toContain('item.tsx');
    expect(uri.endsWith('.tsx')).toBe(true);
  });

  // 显式扩展名不会被默认成 .js
  it('显式扩展名不被默认成 js', () => {
    expect(codeModelUriOf('inst-1', 'item200', 'ts').endsWith('.ts')).toBe(true);
  });

  // 扩展名为空时回退 txt
  it('扩展名为空时回退 txt', () => {
    expect(codeModelUriOf('inst-1', 'README', '').endsWith('.txt')).toBe(true);
  });

  // 不同面板实例得到不同模型地址，避免两个标签共用模型
  it('按面板实例隔离模型', () => {
    expect(codeModelUriOf('inst-1', 'item.ts', 'ts')).not.toBe(codeModelUriOf('inst-2', 'item.ts', 'ts'));
  });
});
