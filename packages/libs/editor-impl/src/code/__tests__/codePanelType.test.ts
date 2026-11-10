import { describe, expect, it } from 'vitest';
import { createCodePanelType } from '../codePanelType';

/**
 * 判断面板类型能否打开某路径；未声明候选能力时视为不能
 * @param type 面板类型
 * @param path 文件路径
 * @returns 能打开时为 true
 */
function accepts(type: ReturnType<typeof createCodePanelType>, path: string): boolean {
  return type.canOpen === undefined ? false : type.canOpen(path);
}

describe('代码面板类型', () => {
  // 默认可打开 ts / tsx / js / jsx / json / jsonc，且扩展名大小写不敏感
  it('默认可打开六个代码扩展名且大小写不敏感', () => {
    const type = createCodePanelType({});

    expect(accepts(type, 'a.ts')).toBe(true);
    expect(accepts(type, 'a.tsx')).toBe(true);
    expect(accepts(type, 'a.js')).toBe(true);
    expect(accepts(type, 'a.jsx')).toBe(true);
    expect(accepts(type, 'a.json')).toBe(true);
    expect(accepts(type, 'a.jsonc')).toBe(true);
    expect(accepts(type, 'a.TS')).toBe(true);
  });

  // 非代码扩展名与无扩展名文件不是候选
  it('非代码扩展名与无扩展名不是候选', () => {
    const type = createCodePanelType({});

    expect(accepts(type, 'a.txt')).toBe(false);
    expect(accepts(type, 'README')).toBe(false);
    expect(accepts(type, 'a.PNG')).toBe(false);
  });

  // 宿主给出扩展名集合时整份替换内置集合
  it('宿主覆盖扩展名集合时只认覆盖后的集合', () => {
    const type = createCodePanelType({ extensions: ['md'] });

    expect(accepts(type, 'a.md')).toBe(true);
    expect(accepts(type, 'a.ts')).toBe(false);
  });

  // 打开参数形状固定为 { target: { path } }，且每次返回新对象
  it('createOpenParam 返回文件源目标且每次是新对象', () => {
    const type = createCodePanelType({});
    const createOpenParam = type.createOpenParam;

    expect(createOpenParam).toBeDefined();

    const first = createOpenParam!('a.ts');
    const second = createOpenParam!('a.ts');

    expect(first).toEqual({ target: { path: 'a.ts' } });
    expect(second).toEqual(first);
    expect(second).not.toBe(first);
    expect(second.target).not.toBe(first.target);
  });

  // 面板类型不声明复用标签，复位语义由外壳的路径去重承担
  it('不声明 reuseTab', () => {
    const type = createCodePanelType({});

    expect(type.reuseTab).toBeUndefined();
  });

  // id / name / icon 符合登记
  it('id、name 与 icon 符合登记', () => {
    const type = createCodePanelType({});

    expect(type.id).toBe('code');
    expect(type.name).toBe('代码编辑器');
    expect(type.icon).toBeTruthy();
  });
});
