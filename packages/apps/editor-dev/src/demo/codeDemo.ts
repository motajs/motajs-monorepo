import { EditorCore } from '@motajs/editor-core';
import { CODE_PANEL_TYPE_ID } from '@motajs/editor-impl/code';
import { ICodeFileRangeOpenRequest, ICodeFragmentOpenRequest, ICodePanelOpener } from '@motajs/editor-impl/react';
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

/** 演示菜单项「编辑片段 item200」的稳定 id */
export const CODE_DEMO_ITEM_200_MENU_ID: string = 'code-demo-item200';

/** 演示菜单项「编辑片段 item200」的中文标题 */
export const CODE_DEMO_ITEM_200_MENU_TITLE: string = '编辑片段 item200';

/** 演示菜单项「编辑片段 item201」的稳定 id */
export const CODE_DEMO_ITEM_201_MENU_ID: string = 'code-demo-item201';

/** 演示菜单项「编辑片段 item201」的中文标题 */
export const CODE_DEMO_ITEM_201_MENU_TITLE: string = '编辑片段 item201';

/** 片段声明的结束标记：从 `export const` 起到这个换行加 `};` 为止算一个完整块 */
const CODE_DEMO_BLOCK_TERMINATOR = '\n};';

/** 演示主文件里一个片段的字符范围 */
interface ICodeDemoBlock {
  /** 片段在整份文本里的起始下标 */
  readonly start: number;

  /** 片段在整份文本里的结束下标（不含） */
  readonly end: number;
}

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
    openRange: (request: ICodeFileRangeOpenRequest): void => {
      const tabId = core.shellSystem.openBlankTab();

      // 第四个参数是路径去重键：目标文件已经开在某个标签里时，外壳会收掉这个空标签并切过去，
      // 因此不会为同一份文件造出第二个编辑者。失败（标签已不存在等）时把刚建的空标签收掉
      void core.shellSystem
        .openPanelInTab(
          tabId,
          CODE_PANEL_TYPE_ID,
          {
            target: { path: request.path },
            selection: { startAnchor: request.startAnchor, endAnchor: request.endAnchor },
          },
          request.path,
        )
        .then((opened): void => {
          if (!opened) void core.shellSystem.closeTab(tabId);
        });
    },
  };
}

/**
 * 在整份演示文本里定位一个具名片段的块边界：从 `export const <name>` 起，到随后的 `};` 为止
 * @param text 整份演示文本
 * @param name 片段名，如 `item200`
 * @returns 片段范围；找不到声明或结束标记时为 undefined
 */
function locateDemoBlock(text: string, name: string): ICodeDemoBlock | undefined {
  const start = text.indexOf(`export const ${name}`);

  if (start === -1) return undefined;

  const terminator = text.indexOf(CODE_DEMO_BLOCK_TERMINATOR, start);

  if (terminator === -1) return undefined;

  return { start, end: terminator + CODE_DEMO_BLOCK_TERMINATOR.length };
}

/**
 * 从整份演示文本里取出一个片段
 * @param text 整份演示文本
 * @param name 片段名，如 `item200`
 * @returns 该片段的当前文本
 */
function extractDemoFragment(text: string, name: string): string {
  const block = locateDemoBlock(text, name);

  if (block === undefined) throw new Error(`演示文件里找不到片段 ${name}，未打开。`);

  return text.slice(block.start, block.end);
}

/**
 * 把新片段按原位置拼回整份演示文本：只替换该具名片段，其余内容逐字不变
 * @param text 整份演示文本
 * @param name 片段名，如 `item200`
 * @param fragment 用户保存的新片段文本
 * @returns 拼回后的整份文本
 */
function spliceDemoFragment(text: string, name: string, fragment: string): string {
  const block = locateDemoBlock(text, name);

  if (block === undefined) throw new Error(`演示文件里找不到片段 ${name}，未写回。`);

  return `${text.slice(0, block.start)}${fragment.trimEnd()}${text.slice(block.end)}`;
}

/**
 * 读取演示主文件的当前整份文本
 * @param core 开发宿主的编辑器核心
 * @returns 当前整份文本
 */
async function readDemoItemText(core: EditorCore): Promise<string> {
  const content = await core.resourceSystem.readContent(CODE_DEMO_ITEM_PATH);

  if (typeof content !== 'string') throw new Error(`演示文件 ${CODE_DEMO_ITEM_PATH} 不存在或不是文本文件。`);

  return content;
}

/**
 * 打开一个片段：读出当前文件里的该片段交给注入源，保存时把新片段按原位置拼回并写盘
 * @param core 开发宿主的编辑器核心
 * @param opener 代码面板打开器
 * @param name 片段名，如 `item200`
 * @param title 注入源标签页标题
 */
async function openDemoFragment(
  core: EditorCore,
  opener: ICodePanelOpener,
  name: string,
  title: string,
): Promise<void> {
  const current = await readDemoItemText(core);

  opener.open({
    title,
    content: extractDemoFragment(current, name),
    language: 'typescript',
    extension: 'ts',
    onSave: async (text: string): Promise<void> => {
      const latest = await readDemoItemText(core);
      const next = spliceDemoFragment(latest, name, text);

      await core.resourceSystem.writeContent(CODE_DEMO_ITEM_PATH, next);
      await core.resourceSystem.flushContent(CODE_DEMO_ITEM_PATH);
    },
  });
}

/**
 * 注册两个片段演示菜单：点击时读出当前整份文件、取出对应片段交给注入源，保存时拼回原位置
 * @param core 开发宿主的编辑器核心
 * @param opener 代码面板打开器
 */
export function registerCodeDemo(core: EditorCore, opener: ICodePanelOpener): void {
  core.shellSystem.registerMenuItem({
    id: CODE_DEMO_ITEM_200_MENU_ID,
    title: CODE_DEMO_ITEM_200_MENU_TITLE,
    onClick: (): void => {
      void openDemoFragment(core, opener, 'item200', 'item200');
    },
  });
  core.shellSystem.registerMenuItem({
    id: CODE_DEMO_ITEM_201_MENU_ID,
    title: CODE_DEMO_ITEM_201_MENU_TITLE,
    onClick: (): void => {
      void openDemoFragment(core, opener, 'item201', 'item201');
    },
  });
}
