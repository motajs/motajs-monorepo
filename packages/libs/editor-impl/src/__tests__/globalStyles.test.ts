/// <reference types="node" />
import '../global.css';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import globalCss from '../global.css?inline';
import editorImplIndexSource from '../index.ts?raw';

// 「按钮文字不可选中」这条规则的唯一实体在 global.css；两个入口只负责加载，不复制规则体

/** 开发宿主入口的源码文本（按本文件所在目录解析路径，不依赖工作目录；避免跨包相对导入边） */
const editorDevMainSource = readFileSync(
  resolve(import.meta.dirname, '../../../../apps/editor-dev/src/main.tsx'),
  'utf8',
);

/** 两个加载点的文件名与源码文本，用于断言入口里没有第二份规则体 */
const ENTRY_SOURCES: readonly (readonly [string, string])[] = [
  ['packages/libs/editor-impl/src/index.ts', editorImplIndexSource],
  ['packages/apps/editor-dev/src/main.tsx', editorDevMainSource],
];

describe('按钮禁止选中文本的全局样式', () => {
  // 规则体命中原生 button 与 antd 按钮（antd 按钮同样渲染成原生 button）
  it('用 button 选择器声明 user-select: none', () => {
    expect(globalCss).toMatch(/button[^{]*\{[^}]*user-select:\s*none/);
  });

  // 常见 ARIA 交互角色与 antd 分段 / 标签页项同样不可选中
  it('覆盖 ARIA 交互角色与 antd 分段 / 标签页项', () => {
    const selectors = ["[role='button']", "[role='tab']", "[role='menuitem']", '.ant-segmented-item', '.ant-tabs-tab'];

    for (const selector of selectors) {
      expect(globalCss).toContain(selector);
    }
  });

  // 输入类元素用 user-select: text 还原，保证输入框里仍能选中文字
  it('排除输入类元素并还原为可选文本', () => {
    const selectors = ['input', 'textarea', 'select', '[contenteditable]'];

    for (const selector of selectors) {
      expect(globalCss).toContain(selector);
    }

    expect(globalCss).toMatch(/user-select:\s*text/);
  });

  // 包根只有一次样式导入，原 table 导出保留
  it('editor-impl 包根恰好一次导入 global.css', () => {
    const matches = editorImplIndexSource.match(/import\s+'\.\/global\.css';/g) ?? [];

    expect(matches).toHaveLength(1);
    expect(editorImplIndexSource).toContain("export * from './table';");
  });

  // dev 宿主入口加载包根（不是子路径），同一份文件随之进入 dev 产物
  it('editor-dev 入口恰好一次导入包根', () => {
    const matches = editorDevMainSource.match(/import\s+'@motajs\/editor-impl';/g) ?? [];

    expect(matches).toHaveLength(1);
  });

  // 两个入口都不含 user-select 声明，证明规则体只有 global.css 一份
  it('两个入口都不复制规则体', () => {
    for (const [name, source] of ENTRY_SOURCES) {
      expect(source, name).not.toContain('user-select');
    }
  });

  // 整份样式里 user-select: none 与 user-select: text 各只有一条规则体
  it('全局样式里两类声明各一份', () => {
    const noneCount = globalCss.match(/user-select:\s*none/g) ?? [];
    const textCount = globalCss.match(/user-select:\s*text/g) ?? [];

    expect(noneCount).toHaveLength(1);
    expect(textCount).toHaveLength(1);
  });

  // 行为级证明：样式注入 jsdom 后按钮解析为不可选中，输入类元素仍解析为可选文本
  it('按钮解析为 none，输入类元素解析为 text', () => {
    // 先造一个元素，再经它的 ownerDocument 造其余元素并挂载，避免直接引用受限全局 document
    const button = window.document.createElement('button');
    const ownerDocument = button.ownerDocument;
    const input = ownerDocument.createElement('input');
    const textarea = ownerDocument.createElement('textarea');
    const editable = ownerDocument.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    editable.contentEditable = 'true';
    ownerDocument.body.append(button, input, textarea, editable);

    expect(window.getComputedStyle(button).userSelect).toBe('none');
    expect(window.getComputedStyle(input).userSelect).toBe('text');
    expect(window.getComputedStyle(textarea).userSelect).toBe('text');
    expect(window.getComputedStyle(editable).userSelect).toBe('text');

    button.remove();
    input.remove();
    textarea.remove();
    editable.remove();
  });
});
