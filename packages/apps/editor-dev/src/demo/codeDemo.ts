import { EditorCore } from '@motajs/editor-core';
import { CODE_PANEL_TYPE_ID } from '@motajs/editor-impl/code';
import { ICodeFileRangeOpenRequest, ICodeFragmentOpenRequest, ICodePanelOpener } from '@motajs/editor-impl/react';
import { MemoryBackend } from '../backend/memoryBackend';

// 开发宿主的代码面板演示：演示文件以字符串常量 seed 进内存文件系统。注入源仍用「开空白标签 + 打开面板」
// 且不传路径去重键；跳到文件用同一个外壳入口但把文件路径当去重键。另有「在后台修改 item.ts」直写内存后端，
// 用来在浏览器里手动验收「外部修改 → 干净静默重读 / 脏弹冲突」。演示内容只服务本地验证，不进产品路径。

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

/** 演示文件里 `item200` 的起始标记行：菜单会选中这一行之后到结束标记行之前的内容 */
export const CODE_DEMO_ITEM_200_START_ANCHOR: string = '// --- SYSTEM ITEM 200 --- //';

/** 演示文件里 `item200` 的结束标记行 */
export const CODE_DEMO_ITEM_200_END_ANCHOR: string = '// --- SYSTEM ITEM 200 END --- //';

/** 演示文件里 `item201` 的起始标记行 */
export const CODE_DEMO_ITEM_201_START_ANCHOR: string = '// --- SYSTEM ITEM 201 --- //';

/** 演示文件里 `item201` 的结束标记行 */
export const CODE_DEMO_ITEM_201_END_ANCHOR: string = '// --- SYSTEM ITEM 201 END --- //';

/** 包含两个片段与四个标记行的整份 `item.ts` 演示文本 */
export const CODE_DEMO_ITEM_TEXT: string = [
  '// 演示文件：菜单会跳到对应标记行之间并选中那段内容',
  CODE_DEMO_ITEM_200_START_ANCHOR,
  CODE_DEMO_ITEM_200,
  CODE_DEMO_ITEM_200_END_ANCHOR,
  CODE_DEMO_ITEM_201_START_ANCHOR,
  CODE_DEMO_ITEM_201,
  CODE_DEMO_ITEM_201_END_ANCHOR,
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

/** 演示菜单项「跳到 item200」的稳定 id */
export const CODE_DEMO_ITEM_200_MENU_ID: string = 'code-demo-item200';

/** 演示菜单项「跳到 item200」的中文标题 */
export const CODE_DEMO_ITEM_200_MENU_TITLE: string = '跳到 item200';

/** 演示菜单项「跳到 item201」的稳定 id */
export const CODE_DEMO_ITEM_201_MENU_ID: string = 'code-demo-item201';

/** 演示菜单项「跳到 item201」的中文标题 */
export const CODE_DEMO_ITEM_201_MENU_TITLE: string = '跳到 item201';

/** 演示菜单项「在后台修改 item.ts」的稳定 id */
export const CODE_DEMO_EXTERNAL_EDIT_MENU_ID: string = 'code-demo-external-edit';

/** 演示菜单项「在后台修改 item.ts」的中文标题 */
export const CODE_DEMO_EXTERNAL_EDIT_MENU_TITLE: string = '在后台修改 item.ts';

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
 * 在演示文件末尾追加固定一行注释并直接写进内存文件系统，模拟「面板背后」的外部修改
 *
 * 只走 `MemoryBackend.readFile` / `writeFile`，不经过 `core.resourceSystem` 的写缓冲：走缓冲时面板会把
 * 这次写入当成自己保存的回声而永不重读；直写文件系统才会被资源层当成外部变化投递给面板。
 * 追加的一行与当前文本必然不同，因此每次调用都会真的触发一次变化，重复点击、重复断言都稳定。
 * @param backend 开发宿主的内存文件系统
 * @returns 写入完成的 Promise；路径读取失败时按原样抛给调用方
 */
export async function appendExternalEditComment(backend: MemoryBackend): Promise<void> {
  const current = await backend.readFile(CODE_DEMO_ITEM_PATH);

  await backend.writeFile(CODE_DEMO_ITEM_PATH, `${current}\n// 外部修改`);
}

/**
 * 注册三个演示菜单：两个「跳到文件并选中」只把目标路径与标记行交给打开器；第三个直写内存后端制造外部修改
 * @param core 开发宿主的编辑器核心
 * @param opener 代码面板打开器
 * @param backend 开发宿主的内存文件系统，供「在后台修改 item.ts」直写演示文件
 */
export function registerCodeDemo(core: EditorCore, opener: ICodePanelOpener, backend: MemoryBackend): void {
  core.shellSystem.registerMenuItem({
    id: CODE_DEMO_ITEM_200_MENU_ID,
    title: CODE_DEMO_ITEM_200_MENU_TITLE,
    onClick: (): void => {
      opener.openRange({
        path: CODE_DEMO_ITEM_PATH,
        startAnchor: CODE_DEMO_ITEM_200_START_ANCHOR,
        endAnchor: CODE_DEMO_ITEM_200_END_ANCHOR,
      });
    },
  });
  core.shellSystem.registerMenuItem({
    id: CODE_DEMO_ITEM_201_MENU_ID,
    title: CODE_DEMO_ITEM_201_MENU_TITLE,
    onClick: (): void => {
      opener.openRange({
        path: CODE_DEMO_ITEM_PATH,
        startAnchor: CODE_DEMO_ITEM_201_START_ANCHOR,
        endAnchor: CODE_DEMO_ITEM_201_END_ANCHOR,
      });
    },
  });
  core.shellSystem.registerMenuItem({
    id: CODE_DEMO_EXTERNAL_EDIT_MENU_ID,
    title: CODE_DEMO_EXTERNAL_EDIT_MENU_TITLE,
    onClick: (): void => {
      // 演示入口写在面板背后：失败（例如演示文件被删掉）只在控制台留下未处理拒绝，不静默吞掉
      void appendExternalEditComment(backend);
    },
  });
}
