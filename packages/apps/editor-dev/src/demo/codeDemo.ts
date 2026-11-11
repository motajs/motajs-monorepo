import { EditorCore } from '@motajs/editor-core';
import { CODE_PANEL_TYPE_ID } from '@motajs/editor-impl/code';
import { ICodeFragmentOpenRequest, ICodePanelOpener } from '@motajs/editor-impl/react';
import { MemoryBackend } from '../backend/memoryBackend';

// 开发宿主的代码面板演示：演示文件以字符串常量 seed 进内存文件系统，打开器用外壳「开空白标签 + 打开面板」
// 实现，注入源不传路径去重键。演示内容只服务本地验证，不进产品路径。

export interface ICodeDemoFile {
  /** 演示文件的路径 */
  readonly path: string;

  /** 演示文件的初始文本内容 */
  readonly content: string;
}

/** 演示主文件 `src/content/item.ts` 的路径 */
export const CODE_DEMO_ITEM_PATH: string = 'src/content/item.ts';

/** `item200` 片段的演示文本 */
export const CODE_DEMO_ITEM_200: string = [
  'export const item200: ItemEffect = {',
  "  id: 'item200',",
  "  name: '恢复药水',",
  '  effect: { hp: 100 },',
  '};',
].join('\n');

/** `item201` 片段的演示文本 */
export const CODE_DEMO_ITEM_201: string = [
  'export const item201: ItemEffect = {',
  "  id: 'item201',",
  "  name: '力量药水',",
  '  effect: { attack: 5 },',
  '};',
].join('\n');

/** 包含两个片段与 `// --- SYSTEM ITEM … --- //` 标记行的整份 `item.ts` 演示文本 */
export const CODE_DEMO_ITEM_TEXT: string = [
  '// 演示文件：两个道具效果片段，菜单会把改后的片段按原位置拼回',
  '// --- SYSTEM ITEM 200 --- //',
  CODE_DEMO_ITEM_200,
  '// --- SYSTEM ITEM 200 END --- //',
  '// --- SYSTEM ITEM 201 --- //',
  CODE_DEMO_ITEM_201,
  '// --- SYSTEM ITEM 201 END --- //',
].join('\n');

/** 含 JSX 的 `.tsx` 演示文件路径，用来验证模型地址必须保留 `.tsx` 扩展名 */
export const CODE_DEMO_VIEW_PATH: string = 'src/client/exampleView.tsx';

/** 含注释与尾逗号的 `.jsonc` 演示文件路径 */
export const CODE_DEMO_JSONC_PATH: string = 'src/content/item.jsonc';

/** `.tsx` 演示文件的初始内容：含 JSX 的客户端视图 */
const CODE_DEMO_VIEW_TEXT: string = [
  '// 演示用的客户端视图：确认 `.tsx` 扩展名不会被退化成 `.js`',
  'export function ExampleView(): unknown {',
  '  return <div className="example-view">示例视图</div>;',
  '}',
].join('\n');

/** `.jsonc` 演示文件的初始内容：注释与尾逗号都应原样保留 */
const CODE_DEMO_JSONC_TEXT: string = [
  '{',
  '  // 演示用的道具配置：注释与尾逗号都应保留',
  '  "id": "item200",',
  '  "name": "恢复药水",',
  '  "effect": {',
  '    "hp": 100,',
  '  },',
  '}',
].join('\n');

/** 全部演示文件的只读清单 */
export const CODE_DEMO_FILES: readonly ICodeDemoFile[] = Object.freeze([
  { path: CODE_DEMO_ITEM_PATH, content: CODE_DEMO_ITEM_TEXT },
  { path: CODE_DEMO_VIEW_PATH, content: CODE_DEMO_VIEW_TEXT },
  { path: CODE_DEMO_JSONC_PATH, content: CODE_DEMO_JSONC_TEXT },
]);

/**
 * 把全部演示文件写进开发宿主的内存文件系统
 * @param backend 开发宿主的内存文件系统
 */
export function seedCodeDemo(backend: MemoryBackend): void {
  for (const file of CODE_DEMO_FILES) backend.seed(file.path, file.content);
}

/**
 * 创建开发宿主的代码面板打开器：开一个空白标签页，再带注入源请求打开代码面板类型
 * @param core 开发宿主的编辑器核心，经其外壳系统开标签页与面板
 * @returns 满足代码面板打开器契约的对象，供能力 Provider 注入给表格与演示菜单
 */
export function createCodePanelOpener(core: EditorCore): ICodePanelOpener {
  return {
    open: (request: ICodeFragmentOpenRequest): void => {
      const tabId = core.shellSystem.openBlankTab();

      void core.shellSystem.openPanelInTab(tabId, CODE_PANEL_TYPE_ID, { fragment: request });
    },
  };
}
