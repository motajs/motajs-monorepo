# Phase 5: 代码编辑（代码编辑面板 / Monaco）— Pattern Map

**Mapped:** 2026-11-10
**Files analyzed:** 32（新建 20 / 修改 10 / 删除 1 / 整文件重写 1；另含 6 个既有表格测试的调用点迁移，清单见 §7）
**Analogs found:** 30 / 32（2 项无同形先例：`monaco/language.ts` 与 `monaco/fragment.ts` 的纯函数、`__tests__/fakeMonaco.ts` 的替身）

> **命名门禁（项目规矩，先于一切）。** 本文件出现的所有新名字（`CodePanel` / `createCodePanelType` / `ICodePanelOpener` / `ICodeFragmentOpenRequest` / `CODE_PANEL_TYPE_ID` / `code.css` / `code-*` test id / `.ecode-*` 类名 / 视图状态枚举）**都是提案**。落盘前必须先写 `.planning/phases/05-code/INTERFACE-NAME.md` 并经用户确认。本文件的职责只是「照哪个文件的哪几行写」，不是命名决定。
>
> **方法引用一律 `类名.方法名`。** 下文写 `CodePanel.save`、`TablePanel.onRequestClose` 这种形式；自由函数写裸名（`createCodePanelType`、`parseTableText`）。

---

## File Classification

### A. 新建 —— `packages/libs/editor-impl/src/code/`（`./code` 子路径，目标文件尚不存在）

`Test-Path packages/libs/editor-impl/src/code` → `False`（本次会话核对）。`packages/libs/editor-impl/package.json:12` 已声明 `"./code": "./src/code/index.ts"`。

| New File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `src/code/constants.ts` | config | static | `src/map/constants.ts` | role-match |
| `src/code/types.ts` | types | — | `src/explorer/types.ts` + `src/react/types.ts` | role-match |
| `src/code/codePanel.ts` | controller（面板数据层，实现 `IEditorPanel`） | request-response + CRUD（读文件 / 写缓冲）+ event-driven（`onResourceChange`） | `src/table/tablePanel.ts`（关闭三态 / 脏 / 缓冲 / 回声）＋ `src/map/mapPanel.ts`（单文档 + `Store` + 快照即基线） | exact（组合两个） |
| `src/code/codePanelType.ts` | config（工厂） | static | `src/map/mapPanelType.ts` | exact |
| `src/code/index.ts` | barrel | — | `src/shared/fileBrowser/index.ts`、`src/shared/panelDialogs/index.ts` | exact |
| `src/code/code.css` | style | — | `src/shared/fileBrowser/file-browser.css`（同族普通 CSS） | role-match |
| `src/code/components/CodePanelView.tsx` | component | request-response（Store 驱动） | `src/explorer/components/FileExplorerView.tsx` ＋ `src/shared/schemaForm/components/*`（`useStore`） | role-match |
| `src/code/components/CodeToolbar.tsx` | component | static（props 回调） | `src/map/components/MapToolbar` / `src/shared/schemaForm/components/TableToolbar` | role-match |
| `src/code/components/CodeAppearancePopover.tsx` | component | static | 无同形（`antd` Popover + `InputNumber` + `Checkbox`，新面） | partial |
| `src/code/components/CodeStatusBlock.tsx` | component | static | `src/explorer/components/FileExplorerView.tsx` 的空 / 错分支 | partial |
| `src/code/components/index.ts` | barrel | — | `packages/libs/editor-impl/src/explorer/components/index.ts` | exact |
| `src/code/monaco/language.ts` | utility（纯函数） | transform | **无同形**（旧编辑器内联判定，未提纯） | no-analog |
| `src/code/monaco/fragment.ts` | utility（纯函数） | transform | **无同形** | no-analog |
| `src/code/__tests__/language.test.ts` | test | unit | `src/shared/jsonc/__tests__/tableText.test.ts` | role-match |
| `src/code/__tests__/fragment.test.ts` | test | unit | 同上（表驱动纯函数用例） | role-match |
| `src/code/__tests__/codePanelType.test.ts` | test | unit | `src/table/__tests__/*` 里对 `tablePanelType` 的断言 | role-match |
| `src/code/__tests__/codePanel.test.tsx` | test | integration（jsdom，无 Monaco） | `src/table/__tests__/fixtures.ts` 装配 + `src/table/__tests__/manualSave.uat.test.tsx` | role-match |
| `src/code/__tests__/codePanel.modes.test.tsx` | test | integration | 同上 | role-match |
| `src/code/__tests__/fakeMonaco.tsx` | test helper | — | **无同形**（`editor-impl` / `editor-dev` 内 Monaco 零引用） | no-analog |

### B. 修改 —— `editor-impl` 既有能力

| Modified File | Role | Data Flow | Closest Analog（同文件内既有片段） | Match Quality |
|---|---|---|---|---|
| `src/react/capabilities.ts` | config（能力接缝声明） | — | 同文件 `ITablePanelOpener`（:54-64） | exact（同文件自照） |
| `src/react/types.ts` | types | — | 同文件 `ICodeEditorOpenRequest`（:3-8） | exact |
| `src/react/components/CapabilityProvider.tsx` | provider | — | 同文件 `capabilities` 合成块（:58-67） | exact |
| `src/table/tablePanel.ts` | controller（调用点） | request-response | 同文件 `CodePanel` 无关的 `openCurrentViewInCodeEditor`（:1396-1427） | exact（原地改写） |
| `src/table/types.ts` | types | — | 同文件 `:1` / `:137` | exact |
| `src/shared/schemaForm/components/TableGrid.tsx` | component | — | 同文件 `:49` / `:77` / `:573-578` | exact |
| `src/shared/schemaForm/components/TableRow.tsx` | component | — | 同文件 `:43` / `:147` | exact |
| `package.json` | config | — | 同文件 `dependencies`（:41-51） | exact |

### C. 修改 / 删除 —— 开发宿主 `packages/apps/editor-dev`

| File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `src/main.tsx`（改） | composition root | — | 同文件 `createFileExplorerPanelType` 接线（:48-61）＋ `createTablePanelOpener`（:69） | exact |
| `src/demo/codeDemo.ts`（新，点赞助） | config（演示数据） | static | `src/demo/tableDemo.ts`（`export const XXX = ...` 文本常量） | exact |
| `src/demo/devCodeEditor.tsx`（**删除**） | — | — | — | — |
| `src/__tests__/devHostCodeEditor.test.tsx`（整文件重写） | test | integration | 自身旧版（:27-56 装配 / :101-183 四用例） | exact（同形迁移） |
| `src/__tests__/devHostAsset.test.tsx`（改 2 处） | test | integration | 同文件 `:19` / `:186` | exact |

---

## Pattern Assignments

### 1. `src/code/codePanelType.ts`（config 工厂）→ 抄 `src/map/mapPanelType.ts`

**Analog:** `packages/libs/editor-impl/src/map/mapPanelType.ts`（87 行，全文件可照抄形状）

**Imports + 文件级注释位置**（:1-8）——注意**注释写在 import 之后**，不是文件头：

```ts
import { IEditorPanelFactoryParam, IEditorPanelType } from '@motajs/editor-core';
import { createElement, ReactNode } from 'react';
import { MAP_PANEL_TYPE_ID } from './constants';
import { MapPanel } from './mapPanel';
import { IMapEditorCapabilities, IMapPanelTarget } from './types';

// 地图面板类型的工厂：把注入的地图能力闭包进来，顶层注册时得到一个真正能用的面板类型。
// core 创建面板实例时不传能力，故用工厂而非常量导出；能力包自己在顶层装配，本文件不提供 install。
```

**内联 SVG 图标（16×16，`aria-hidden`，`stroke="currentColor"`）**（:14-35）：

```ts
function createMapIcon(): ReactNode {
  return createElement(
    'svg',
    { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true },
    createElement('rect', { /* ... */ stroke: 'currentColor', strokeWidth: 1.5 }),
    createElement('path', { /* ... */ stroke: 'currentColor', strokeWidth: 1.2 }),
  );
}
```

> UI-SPEC 要求本阶段只新增两个图形：面板类型「文档」图标与外观「齿轮」图标，**都是这种写法**（不用 `@ant-design/icons`，`editor-impl` 未声明它）。

**`Object.freeze` + `create` 里收窄 `openParam` + `canOpen` / `createOpenParam` 成对**（:53-86）：

```ts
export function createMapPanelType(capabilities: IMapEditorCapabilities): IEditorPanelType {
  return Object.freeze({
    id: MAP_PANEL_TYPE_ID,
    name: '地图编辑器',
    icon: createMapIcon(),
    create: (param: IEditorPanelFactoryParam): MapPanel => {
      const panel = new MapPanel(param, capabilities);
      const openParam = param.openParam;

      if (openParam !== undefined) {
        const target = openParam.target;

        if (isMapPanelTarget(target)) panel.setMap(target);
      }

      return panel;
    },
    canOpen: (path: string): boolean => {
      // 未注入解析的宿主不认领任何路径：地图因此不会进资源管理器的候选（D-33）
      if (capabilities.resolveMapPath === undefined) return false;

      return capabilities.resolveMapPath(path) !== null;
    },
    createOpenParam: (path: string): Record<string, unknown> => {
      if (capabilities.resolveMapPath === undefined) return { target: null };

      const mapId = capabilities.resolveMapPath(path);

      if (mapId === null) return { target: null };

      return { target: { mapId } };
    },
  });
}
```

**代码面板必须照抄的四件事：**

1. `Object.freeze({...})` 包住整个类型对象（`coreModuleState` 的模块级对象字面量选择器只豁免 `Object.freeze` / `as const`）；
2. `create` 里**同步**造面板（`new CodePanel(param, capabilities)`），文件源目标（纯数据）在工厂里收窄，注入源请求（含函数）整个交给面板解释；
3. `canOpen` / `createOpenParam` **必须成对声明**，否则不会成为资源管理器候选——判定逻辑在 `packages/libs/editor-impl/src/explorer/fileExplorerPanel.ts:18-22`：
   ```ts
   function acceptsPath(type: IEditorPanelType, path: string): boolean {
     if (type.canOpen === undefined) return false;
     if (type.createOpenParam === undefined) return false;
     return type.canOpen(path);
   }
   ```
4. **不声明 `reuseTab`**（D-10）→ 因此**不需要** `hasPendingConflict` / `hasUnsavedChanges`（外壳只在 `reuseTab === true && callerIsBlank` 分支读它们；`TablePanel` 也只实现关闭三态、不实现这两个钩子，见 `src/table/tablePanel.ts:889-1050`）。

**不要抄的：** 地图的 `resolveMapPath` 语义（代码面板只看扩展名）；`MAP_PANEL_TYPE_ID` 的常量位置可以照（`src/map/constants.ts:1-2`）：

```ts
/** 面板类型标识，装配方引用它而不各写字符串 */
export const MAP_PANEL_TYPE_ID = 'map';
```

**对照：常量型面板类型**（不需要注入能力时直接导出常量）——`src/table/tablePanelType.ts:46-64` 是本阶段**注入源请求形状**与「不传 `path` 给外壳」的最佳参照系（`createOpenParam` 只带 `{ target: { dataPath: path } }`，无 `reuseTab`）。

**对照：无 `canOpen` 的变体**——`src/explorer/fileExplorerPanelType.ts:31-38`（资源管理器**不是**候选）：

```ts
export function createFileExplorerPanelType(capabilities: IFileExplorerCapabilities): IEditorPanelType {
  return Object.freeze({
    id: 'explorer',
    name: '文件资源管理器',
    icon: createExplorerIcon(),
    create: (param: IEditorPanelFactoryParam): FileExplorerPanel => new FileExplorerPanel(param, capabilities),
  });
}
```

→ 代码面板**不能**照这条：D-09 要求它**是**候选，所以 `canOpen` / `createOpenParam` 必须有。

---

### 2. `src/code/codePanel.ts`（controller：面板数据层）→ 抄 `tablePanel.ts` 的关闭/脏/缓冲 + `mapPanel.ts` 的单文档+Store

**Analogs:**
- `packages/libs/editor-impl/src/table/tablePanel.ts`（2960 行）——关闭三态、脏三源、写缓冲、自写回声、外部变化三段
- `packages/libs/editor-impl/src/map/mapPanel.ts`（2955 行）——单文档面板、`Store<IXxxViewState>` 合并发布、`save()` 快照即基线

#### 2.1 类骨架与实例字段（`tablePanel.ts:682-734`）

```ts
export class TablePanel implements IEditorPanel, ITablePanel {
  /** 面板实例标识符，取自 core 生成的实例 id */
  readonly id: string;

  /** 面板侧上下文，提供资源层读写与撤销能力 */
  private readonly context: IEditorPanelContext;

  /** 缓存的渲染根组件 */
  private readonly component: FC;

  /** 面板级关闭弹窗状态：整个面板只一份，与「哪一栏触发关闭」和栏数无关（D-38） */
  private readonly closeDialogStore: Store<ITableCloseDialogState> = new Store<ITableCloseDialogState>({
    open: false,
    saving: false,
  });

  /** 等待中的关闭询问的结算函数；为 undefined 表示没有询问在等，重复点按只结算一次 */
  private closeDialogResolve: ((choice: PanelCloseChoice) => void) | undefined = undefined;
```

**代码面板要照的字段清单：**`id` / `context` / `capabilities` / `component`（构造期造一次）/ `store: Store<ICodePanelViewState>` / `modelScope`（Monaco 模型作用域，**实例字段**）/ `monacoModule`（懒加载模块，**实例字段**）/ `baselineText` / `currentPath` / `targetPath` / `pendingWrite` / `closeDialogResolve` / `monacoRef`（编辑器实例引用，`onMount` 回填）。

**铁律：**任何可变状态都在实例字段。`scripts/verify/coreModuleState.js` 扫 `packages/libs/{editor-core,editor-impl}/**/*.{ts,tsx}`（**含测试**），模块级 `let` / `var`、模块级 `const` 直接等于 `new Map/Set/WeakMap/WeakSet`、数组字面量、对象字面量全部是 error；只有 `Object.freeze({...})` / `{...} as const` 结构性豁免（选择器见该脚本 `:55-59`，eslint 规则见 `eslint.config.js:165-171,173-199`）。

#### 2.2 构造函数里造组件（`tablePanel.ts:797-834`，关键结论）

```ts
  constructor(param: IEditorPanelFactoryParam) {
    this.id = param.instanceId;
    this.context = param.context;
    this.component = () =>
      createElement(TablePanelView, {
        getStore: (columnIndex): Store<ITablePanelViewState> => this.columnAt(columnIndex).store,
        saveDocument: (columnIndex, document): Promise<ContentSaveStatus> => this.saveDocument(columnIndex, document),
        onOpenInCodeEditor: (columnIndex, opener): void => void this.openCurrentViewInCodeEditor(opener, columnIndex),
        conflictStore: this.conflictStore,
        onConflictDiscard: (): void => { void this.discardExternalConflict(); },
        onConflictKeep: (): void => { void this.keepExternalConflict(); },
        closeDialogStore: this.closeDialogStore,
        onCloseChoice: this.answerCloseDialog,
      });
  }
```

**不要**把 `render()` 写成返回内联箭头函数（每次 `render()` 造新组件 → React 卸载重挂）：`render(): FC { return this.component; }`（`tablePanel.ts:854-856`）。

#### 2.3 `initialize` 订阅「待写路径」（`tablePanel.ts:836-841`）

```ts
  async initialize(): Promise<void> {
    if (this.pendingUnwatch !== undefined) return;

    // 订阅时会立刻用当前全部待写路径回调一次，因此不必另外查一遍
    this.pendingUnwatch = this.context.watchPendingChange((paths): void => this.refreshPendingWrites(paths));
  }
```

**对照（资源管理器只用一个 reloadToken）** `src/explorer/fileExplorerPanel.ts:144-168`：

```ts
  async initialize(): Promise<void> {}

  async dispose(): Promise<void> {}

  render(): FC {
    return this.component;
  }
  // ...
  async onResourceChange(): Promise<void> {
    this.store.setState((state) => ({ ...state, reloadToken: state.reloadToken + 1 }));
  }
```

**代码面板的 `initialize()` 还要做两件额外的事**（这两件都是「面板行为」，不是模块副作用）：
1. `this.monacoModule = await import('@motajs/react-monaco-editor');`（见 §5）；
2. 一次性、幂等配置 `jsonDefaults.setDiagnosticsOptions(...)`（`jsonDefaults` 由封装库 `@motajs/react-monaco-editor` 从 `monaco-editor/languages/features/json/register` 转出；封装库的 `monaco` 导出没有顶层 `json`；见 §6）。**绝不能放在模块顶层**（`coreModuleState` 不拦，但 `P-11 模块无副作用` 与「模块求值期副作用」的既有教训都禁止）。

#### 2.4 关闭三态：`onRequestClose` → `PanelCloseDialog` → `settleCloseDialog`（`tablePanel.ts:880-968`）

```ts
  async onRequestClose(): Promise<PanelCloseChoice> {
    if (!this.hasDirtyColumn()) return PanelCloseChoice.Save;

    this.publishCloseDialog({ open: true, saving: false });

    return new Promise<PanelCloseChoice>((resolve) => {
      this.closeDialogResolve = resolve;
    });
  }

  onDiscard(): void {
    const count = this.columns.length;

    this.closeDialogResolve = undefined;
    this.publishCloseDialog({ open: false, saving: false });

    for (let index = 0; index < count; index += 1) this.clearColumnDirty(index);

    for (let index = 0; index < count; index += 1) {
      const target = this.columns[index].target;

      if (target === null) continue;

      this.context.discardPendingResource(target.dataPath);
      this.context.discardPendingResource(deriveSchemaPath(target.dataPath));
    }
  }

  private settleCloseDialog(choice: PanelCloseChoice, error?: string): void {
    const resolve = this.closeDialogResolve;

    this.closeDialogResolve = undefined;
    this.publishCloseDialog(error === undefined ? { open: false, saving: false } : { open: true, error });

    if (resolve !== undefined) resolve(choice);
  }

  private async handleCloseChoice(choice: PanelCloseChoice): Promise<void> {
    if (choice !== PanelCloseChoice.Save) {
      this.settleCloseDialog(choice);
      return;
    }

    this.publishCloseDialog({ open: true, saving: true });

    const error = await this.saveAllColumns();

    if (error === undefined) {
      this.settleCloseDialog(PanelCloseChoice.Save);
      return;
    }

    this.settleCloseDialog(PanelCloseChoice.Cancel, error);
  }
```

**单文档面板的等价物**在 `mapPanel.ts:934-1001`，更贴近代码面板（只有一个「文档」）：

```ts
  async onRequestClose(): Promise<PanelCloseChoice> {
    if (this.document === undefined) return PanelCloseChoice.Save;
    if (!this.isDirty()) return PanelCloseChoice.Save;

    this.publish({ closeDialog: { open: true } });

    return new Promise<PanelCloseChoice>((resolve) => {
      this.closeDialogResolve = resolve;
    });
  }

  onDiscard(): void {
    this.closeDialogResolve = undefined;
    this.publish({ closeDialog: undefined });
    this.captureBaseline();
    this.refreshUnsaved();
  }
```

**代码面板的差异（D-14）：** 注入源模式走 `onDiscard` 时，除了清脏、清弹窗，**还必须回调调用方的「已取消」信号**（`request.onCancel?.()`）；文件源模式走 `context.discardPendingResource(currentPath)`。

#### 2.5 `onSwitchOut` 只写缓冲、绝不抛给外壳（`tablePanel.ts:1029-1038`）

```ts
  async onSwitchOut(): Promise<void> {
    const count = this.columns.length;

    // B1：外壳在通知 React 之前就 await 了本方法，保存期间组件仍然挂载，因此这里可以直接读 ref 取草稿
    for (let index = 0; index < count; index += 1) {
      const status = await this.saveColumn(index);

      if (status === ContentSaveStatus.Saved) this.columnRefs[index]?.current?.markSaved();
    }
  }
```

外壳契约要求：「落盘失败请在面板自己的提示区显示错误，不要抛给外壳去弹窗」（`packages/libs/editor-core/src/panel/types.ts:214-222`）。

#### 2.6 脏判定（三源合一）+ 待写镜像（`tablePanel.ts:1721-1738` / `:2039-2063`）

```ts
  isColumnDirty(columnIndex: number = 0): boolean {
    const column = this.columnAt(columnIndex);

    if (column.unsaved || column.unsavedSchema || column.draftDirty || column.pendingWrite) return true;

    return this.columnRefs[columnIndex]?.current?.isDirty() ?? false;
  }

  private refreshPendingWrites(paths: readonly string[] = []): void {
    const count = this.columns.length;
    const pending = new Set<string>(paths);

    this.latestPendingPaths = paths;

    for (let index = 0; index < count; index += 1) {
      const column = this.columns[index];
      const target = column.target;
      const next = target !== null && (pending.has(target.dataPath) || pending.has(deriveSchemaPath(target.dataPath)));

      if (column.pendingWrite === next) continue;

      column.pendingWrite = next;
      this.publish(index, column.store.state.status, column.store.state.message, column.store.state.error);
    }
  }
```

**代码面板的脏 = 两个源**（UI-SPEC §状态总表 的「脏」定义）：

```
脏 = 视图最新文本 !== baselineText
  || 当前路径在 watchPendingChange 的待写集合里
```

#### 2.7 保存：快照即基线 + 写缓冲 + 立刻 flush（`tablePanel.ts:1637-1719`，D-24 已把 flush 定为必须）

```ts
    const startVersion = column.contentVersion;
    const wroteData = column.unsaved;

    if (wroteData && !(await this.persist(columnIndex, target, document.data, prefix))) {
      return ContentSaveStatus.Failed;
    }

    if (column.target === target && column.contentVersion === startVersion && (wroteData || wroteSchema)) {
      // 写盘成功后把基线同步为刚写出的原文：之后宿主回声与基线相同，被判为无变化（D-15 / D-36）。
      if (wroteData) column.baselineText = serializeTableText(document.data, prefix);
      // ...
      this.publish(columnIndex, column.store.state.status, quiet ? column.store.state.message : '已保存', ...);
    }

    if (quiet) return ContentSaveStatus.Saved;

    // 按路径立刻写盘：只写本栏这两条路径，绝不使用全量写盘（那会写掉别的面板还没确认的内容）
    try {
      await this.context.flushResource(target.dataPath);
    } catch {
      this.publishError(columnIndex, '写入失败，请重试。');
      return ContentSaveStatus.Failed;
    }

    return ContentSaveStatus.Saved;
```

**地图的「快照即基线」写法更直白**（`mapPanel.ts:2602-2656`，保存期间继续编辑仍然算脏）：

```ts
    const snapshot: IMapDocument = { ...document };

    this.publish({ saving: true, error: undefined, notice: undefined });

    try {
      if (dataDirty) {
        await this.capabilities.saveMapData({ /* 用 snapshot，不是 document */ });
        this.dataBaseline = snapshot;
      }
      // ...
      this.publish({ notice: MAP_SAVED_MESSAGE, error: undefined });
      return true;
    } catch (error) {
      this.publish({ error: toErrorMessage(error) });
      return false;
    } finally {
      this.publish({ saving: false });
    }
```

**代码面板的保存（D-24）三步，一步都不能少：**
1. `json`/`jsonc` 先解析（见 §6），失败 → 通知行「JSON 解析失败，无法保存：{原因}」，不写、不改基线、不关标签；
2. `await resource.write(snapshotText)`（进缓冲）→ 基线 = **快照**（不是当前文本）；
3. `await context.flushResource(path)`；抛错 → 通知行「保存失败：{原因}」，基线不回退、脏标记保留。

#### 2.8 写入前的「文件不存在 → 按原路径重建」（D-26）→ 唯一需要 `createResource` 的地方

analog 的**反面**在 `tablePanel.ts:2263-2269`（文件不存在时静默放弃）：

```ts
  private async writeData(target: ITablePanelTarget, data: unknown, prefix: string): Promise<void> {
    const resource = await this.context.requestResource(target.dataPath);

    if (resource === null) return;

    await resource.write(serializeTableText(data, prefix));
  }
```

`createResource` 的**正面**用法在 `tablePanel.ts:1247,1267-1268`：

```ts
    await this.context.createResource(dataPath, INITIAL_TABLE_DATA_TEXT);
    await this.context.createResource(schemaPath, INITIAL_TABLE_SCHEMA_TEXT);
```

**代码面板的写法**（`IEditorPanelContext.createResource` 签名见 `packages/libs/editor-core/src/panel/types.ts:43`）：

```
保存时：resource = await context.requestResource(path)
        resource === null ? await context.createResource(path, text)
                          : await resource.write(text)
```

代价（写进计划）：`createResource` **立刻写盘**、绕过 5 秒缓冲——这是 D-24 之下唯一允许的例外，因为不立刻建文件索引，左栏重读后看不到该文件行。

#### 2.9 读文件（`tablePanel.ts:1953-1969`）

```ts
  private async readText(path: string): Promise<string | undefined> {
    const resource = await this.context.requestResource(path);

    if (resource === null) return undefined;

    const content = await resource.request();

    if (content === undefined) return undefined;
    if (typeof content === 'string') return content;

    return new TextDecoder().decode(content);
  }
```

`IResource` 的契约在 `packages/libs/editor-core/src/resource/types.ts:19-40`（`request()` / `requestBinary()` / `write(data)`）。

#### 2.10 `onResourceChange`：回声抑制 → 静默重读 / 冲突（`tablePanel.ts:1044-1064`）

```ts
  async onResourceChange(identifier: IResourceIdentifier, kind: EditorFileChangeKind): Promise<void> {
    const count = this.columns.length;

    for (let index = 0; index < count; index += 1) {
      const target = this.columns[index].target;

      if (target === null) continue;
      if (target.dataPath !== identifier && deriveSchemaPath(target.dataPath) !== identifier) continue;

      await this.handleResourceChange(index, identifier, kind);
    }
  }
```

**回声抑制的核心一句**（`tablePanel.ts:1682-1684`）：写盘成功后**立刻**把 `baselineText` 换成刚写出的原文，之后 `onResourceChange` 读到相同内容直接 `return`。

**代码面板的分支（UI-SPEC §外部变化）：**
- 变化路径 ≠ 当前文件 → 只让左栏 `reloadToken += 1`（`fileExplorerPanel.ts:166-168` 的写法），不碰编辑器；
- 变化路径 = 当前文件、干净 → 静默重读（保留视图状态）；
- 变化路径 = 当前文件、脏 → `ExternalChangeDialog`；
- 删除 → 干净则状态块「文件已被删除」，脏则冲突弹窗（选「保留」→ D-26 重建）。

#### 2.11 路径登记：整份替换（`tablePanel.ts:1076-1094`、`mapPanel.ts:1003-1016`）

```ts
  private reportVisiblePaths(): void {
    const paths: string[] = [];

    for (const column of this.columns) {
      const target = column.target;

      if (target === null || target.dataPath === '' || paths.includes(target.dataPath)) continue;

      paths.push(target.dataPath);
    }

    this.context.reportResourcePaths(paths);
  }
```

```ts
  private reportVisiblePaths(): void {
    if (this.capabilities.resolveMapFilePath === undefined) return;

    const document = this.document;
    const path = document === undefined ? null : this.capabilities.resolveMapFilePath(document.id);

    this.context.reportResourcePaths(path === null || path === '' ? [] : [path]);
  }
```

**代码面板：**`reportResourcePaths([currentPath])`；未选文件 / 注入源模式 → `reportResourcePaths([])`（整份替换语义，见 `panel/types.ts:103-113`）。

#### 2.12 切文件的顺序：`focusResourceTab` **先于**读取（`tablePanel.ts:1096-1119`）

```ts
  setTable(target: ITablePanelTarget, columnIndex: number = 0): void {
    const column = this.columnAt(columnIndex);

    // 同面板一栏一条路径：已有别的栏拿着它时本栏原地不动，只让拿着它的那一栏闪一下
    const duplicate = this.findColumnByPath(target.dataPath, columnIndex);

    if (duplicate !== -1) {
      this.flashDuplicateColumn(duplicate);
      return;
    }

    // 这条路径已经开在别的标签里：本栏保持原目标，外壳负责切过去（切换即发即忘）
    if (this.context.focusResourceTab(target.dataPath)) return;
```

**代码面板的那段（UI-SPEC Q1 = D-25 已确认「阻止切换」）：**

```
点左栏 row(path)：
  if (path === currentPath) return                       // 同文件重复点击：什么都不做
  if (dirty) { 通知行红字「当前文件有未保存的改动，请先保存后再切换文件。」; return }
  if (context.focusResourceTab(path)) return             // 别的标签持有 → 外壳已切过去
  读文件 → 取/建 model → reportResourcePaths([path])
```

#### 2.13 发布视图状态（`tablePanel.ts:2000-2037` / `mapPanel.ts:664-670`）

两种风格都在用，**代码面板二选一，别混**：

```ts
// tablePanel：整体替换，字段全给
    column.store.setState({
      status,
      content: this.publishedDocument(columnIndex),
      contentVersion: column.contentVersion,
      schemaMode: target !== null && isSchemaPath(target.dataPath),
      title: target === null ? undefined : target.dataPath,
      message,
      error,
      unsaved: column.unsaved || column.pendingWrite,
      // ...
      ...emptyState,
    });

// mapPanel：合并语义（自己展开旧 state）
  private publish(changes: Partial<IMapPanelViewState>): void {
    this.store.setState({ ...this.store.state, ...changes });
  }
```

> `@tanstack/store` 的 `setState` 是**整体替换**；`mapPanel.publish` 之所以像合并，是因为它自己把旧 state 展开了。代码面板字段不多，建议照 `mapPanel.publish`（更不容易漏写字段），但必须知道它是「显式合并」。

---

### 3. 视图层 `src/code/components/*` → 抄 `FileExplorerView` 的「只吃 Store + 回调」

**Analog:** `packages/libs/editor-impl/src/explorer/components/FileExplorerView.tsx`（53 行）

**Imports + 视图契约 + 共享浏览器 `testIdPrefix`**（:1-42）：

```tsx
import { useStore } from '@tanstack/react-store';
import { ReactElement } from 'react';
import { FileBrowser } from '../../shared/fileBrowser';
import { IFileExplorerViewProps } from '../types';
import { PanelCandidateModal } from './PanelCandidateModal';
import '../explorer.css';

export function FileExplorerView(props: IFileExplorerViewProps): ReactElement {
  const state = useStore(props.store);

  return (
    <div className="efx-panel" data-test-id="explorer-panel">
      {/* ... */}
      <div className="efx-body">
        <FileBrowser
          testIdPrefix="explorer"
          directory={state.directory}
          loadChildren={props.loadChildren}
          filter={props.filterPath}
          onOpen={props.onOpen}
          reloadToken={state.reloadToken}
        />
      </div>
      {/* ... */}
    </div>
  );
}
```

**`FileBrowser` 的 props 全表**（`src/shared/fileBrowser/types.ts:7-34`）——代码面板左栏**零改动复用**，只换 `testIdPrefix="code-browser"`：

```ts
export interface IFileBrowserProps {
  /** 起始目录路径；根目录为空串 */
  readonly directory: string;
  /** 读取某目录的直接子条目；组件不接触文件系统，只调用面板给的回调 */
  readonly loadChildren: (path: string) => Promise<readonly IFileEntry[]>;
  /** 文件行是否显示；目录行永不受此过滤 */
  readonly filter?: (path: string) => boolean;
  /** 点击文件行时调用 */
  readonly onOpen: (path: string) => void;
  /** `data-test-id` 前缀；缺省 `file-browser`，表格传 `table-list`、资源管理器传 `explorer` */
  readonly testIdPrefix?: string;
  /** 空目录提示文案；缺省「该目录下没有文件」 */
  readonly emptyText?: string;
  /** 目录读取失败时的提示文案；缺省「目录读取失败，请稍后重试。」 */
  readonly errorText?: string;
  /** 文件行右侧的附加内容（表格删除态用）；缺省不渲染 */
  readonly renderRowAction?: (entry: IFileEntry) => ReactNode;
  /** 外部刷新令牌；变化时重读当前目录 */
  readonly reloadToken?: number;
}
```

`testIdPrefix` 的消费点在 `FileBrowser.tsx:46`（`const prefix = props.testIdPrefix ?? DEFAULT_TEST_ID_PREFIX;`）与 :118（`data-test-id={`${prefix}-up`}`）。

**面板给视图的 `loadChildren`**（`fileExplorerPanel.ts:58-67`）——同样「不经索引、直读目录」的写法可直接照：

```ts
  readonly loadChildren = async (path: string): Promise<readonly IFileEntry[]> => {
    const entries = await this.context.listDirectory(path);

    return entries.filter((entry) => !entry.name.startsWith('.'));
  };
```

**代码面板的 `filter`：** 用能力包里的「可打开扩展名集合」判断（D-09），**不要**抄资源管理器的 `acceptsPath`（那是「有哪些面板类型能打开」）。

**工具栏 / 状态块：**具体视觉与文案**照 `05-UI-SPEC.md`**（工具栏 7 项顺序、禁用条件、`data-test-id`），代码层面照 `MapPanelView` / `TablePanelView` 的「`useStore` + props 回调 + 共享弹窗挂在面板根」形状（`ExternalChangeDialog` / `PanelCloseDialog` 各只挂一处，见 `tablePanel.ts:658-678`）。

---

### 4. 共享弹窗（关闭三态 / 外部变化）→ 直接用，**不新写 Modal**

**Analogs:** `src/shared/panelDialogs/PanelCloseDialog.tsx`（86 行）、`ExternalChangeDialog.tsx`（57 行）、`types.ts`（50 行）

**Props 契约**（`types.ts:6-18` / `:20-50`）：

```ts
export interface IPanelCloseDialogProps {
  /** 弹窗是否打开 */
  readonly open: boolean;
  /** 是否正在保存 */
  readonly saving?: boolean;
  /** 保存失败的原因 */
  readonly error?: string;
  /** 用户点了哪一个选择 */
  readonly onChoose: (choice: PanelCloseChoice) => void;
}

export interface IExternalChangeDialogProps {
  readonly open: boolean;
  readonly keepLabel?: string;
  readonly discardLabel?: string;
  readonly noteText?: string;
  readonly onDiscard: () => void;
  readonly onKeep: () => void;
}
```

**挂载方式（面板根，各一处）**（`tablePanel.ts:658-678`）：

```tsx
    // 冲突弹窗在面板根上只挂一处：非活动面板不渲染，重新切入时由订阅源把待决冲突带回（D-37）
    conflict === undefined
      ? null
      : createElement(ExternalChangeDialog, {
          open: true,
          onDiscard: props.onConflictDiscard,
          onKeep: props.onConflictKeep,
          keepLabel: '保存编辑器的',
          discardLabel: '保存外部修改',
          noteText:
            '保存编辑器的会立刻用编辑器里的内容覆盖磁盘上的外部修改；保存外部修改会丢弃编辑器里还没写盘的内容，并重新载入外部那一份。',
        }),
    // 关闭弹窗同样只在面板根上挂一处：不管此刻铺出几栏，DOM 里都只有一个（D-38）
    closeDialog.open
      ? createElement(PanelCloseDialog, {
          open: true,
          saving: closeDialog.saving,
          error: closeDialog.error,
          onChoose: props.onCloseChoice,
        })
      : null,
```

**`PanelCloseDialog` 的现成行为**（`PanelCloseDialog.tsx:16-86`）：标题「有未保存的改动」、三个按钮 `panel-close-cancel` / `panel-close-discard` / `panel-close-save`、`saving` 时主按钮变「正在保存…」+ `Spin` 且另两个禁用、错误行 `panel-close-error`。**这些 test id 与文案一律不改名**（UI-SPEC Test ID Registry 明确「复用既有，不改名」）。

**代码面板用默认文案**（UI-SPEC 冲突弹窗文案表）→ `keepLabel` / `discardLabel` / `noteText` **都不传**，走 `ExternalChangeDialog.tsx:11-17` 的默认值。

---

### 5. Monaco 如何进入 `editor-impl`（懒加载 + 类型侧 `typeof import()`）

**Analog（要消费的导出面）:** `packages/libs/react-monaco-editor/lib/index.ts:1-16`

```ts
export { default as MonacoEditor, clearMonacoViewState } from './MonacoEditor';
export type { IMonacoEditorProps } from './MonacoEditor';
export { MonacoModelScope } from './modelScope';
export type { MonacoModelDescriptor } from './modelScope';
export {
  MonacoLanguageLibraryScope,
  attachMonacoTypeSemanticHighlighting,
  formatMonacoDocument,
  getMonacoDiagnostics,
  monaco,
  revealMonacoPosition,
  setMonacoTheme,
} from './languageScope';
export type { MonacoEditorInstance, MonacoExtraLibrary, MonacoMarker, MonacoTextModel } from './languageScope';
export { initializeMonaco, preloadMonacoRuntime } from './setup';
export * from './hook';
```

**为什么必须懒加载（三条硬事实，逐行）：**

1. `setup.ts` 顶层就建 Worker 与设主题：
   ```ts
   self.MonacoEnvironment = {
     getWorker(_, label) {
       if (label === 'json') return new jsonWorker();
       if (label === 'javascript' || label === 'typescript') return new tsWorker();
       return new editorWorker();
     },
   };

   monaco.editor.defineTheme('light-plus', { ...(lightPlus as monaco.editor.IStandaloneThemeData) });
   monaco.editor.defineTheme('dark-plus', { ...(darkPlus as monaco.editor.IStandaloneThemeData) });

   monaco.editor.setTheme('dark-plus');
   ```
   （`setup.ts:29-44`；`?worker` 导入在 :12-14）
2. `editor-impl` 的 vitest 是 `jsdom` + 只有 `src/__tests__/mapPolyfill.ts` 一个 setup（`packages/libs/editor-impl/vitest.config.ts:19-21`），**没有 `Worker`**。
3. 全仓扫描确认：`packages/libs/editor-impl/src` 与 `packages/apps/editor-dev/src` 下 `.ts/.tsx` 对 `monaco` **零命中**（本次会话执行），即今天没有任何东西把 Monaco 拖进这两个包的测试图。

**推荐写法（类型别名 + 实例字段 + `initialize` 里 await）：**

```ts
export type ICodeMonacoModule = typeof import('@motajs/react-monaco-editor');

// 面板实例字段
private monacoModule: ICodeMonacoModule | undefined = undefined;

// CodePanel.initialize()
this.monacoModule = await import('@motajs/react-monaco-editor');
```

> **不能用 `import type`**：`scripts/verify/coreImportType.js:34` 的模式是 `/^\s*import\s+type\b/`，命中即失败（扫描范围覆盖 `editor-impl/src` **全量含 `__tests__`**，:30）。`type X = typeof import('...')` 不匹配该模式，合法。

**`MonacoModelScope` 的用法与三个坑**（`modelScope.ts`）：

```ts
  get(descriptor: MonacoModelDescriptor): monaco.editor.ITextModel {
    const current = this.models.get(descriptor.id);
    if (current && !current.isDisposed()) {
      if (descriptor.language && current.getLanguageId() !== descriptor.language) {
        monaco.editor.setModelLanguage(current, descriptor.language);
      }
      if (current.getValue() !== descriptor.value) current.setValue(descriptor.value);
      return current;
    }
    const uri = monaco.Uri.parse(descriptor.uri ?? `inmemory://motajs/${encodeURIComponent(descriptor.id)}.js`);
    // ...
  }
```
（`modelScope.ts:16-34`）

- **坑 1：默认 URI 扩展名恒 `.js`**（:25）→ `.tsx` 内容会被 TS worker 当 `.js` 解析、JSX 全红。**必须每次显式传 `uri`**，扩展名与真实文件一致（旧编辑器就是这么做的：`packages/apps/editor/src/Workbench/CodeEditor/index.tsx:156-161`）。
- **坑 2：`retain()` 会毁掉视图状态**（:44-58 → `delete()` :60-69 里 `clearMonacoViewState(model)`）→ 面板生命周期内**不调 `retain`**，只 `get` + `dispose`。
- **坑 3：`get()` 在 `value` 不同时会 `setValue`**（:22）→ 只在「载入文件」时调用，**绝不能在每次渲染时用旧 value 调**（会清掉用户输入与撤销栈）。

**视图状态的自动保存/恢复**（`MonacoEditor/index.tsx:8, 28-37, 55-69`）：

```ts
const viewStates = new WeakMap<monaco.editor.ITextModel, monaco.editor.ICodeEditorViewState>();
// ...
  useWatch(model, (model, prevModel) => {
    if (!editorInstance) return;
    if (prevModel) {
      const viewState = editorInstance.saveViewState();
      if (viewState) {
        viewStates.set(prevModel, viewState);
      }
    }
    if (model) {
      editorInstance.setModel(model);
      editorInstance.restoreViewState(viewStates.get(model) ?? null);
    } else {
      editorInstance.setModel(null);
    }
  });
```

**挂载时写 `data-test-id`**（UI-SPEC 要求 `code-editor` / `code-editor-input`）——**只经 `onMount`，不读全局 `document`**（旧编辑器现成写法，`apps/editor/src/Workbench/CodeEditor/index.tsx:190-226`）：

```ts
    (editor: MonacoEditorInstance) => {
      const domNode = editor.getDomNode() as (HTMLElement & { __motajsMonacoEditor?: MonacoEditorInstance }) | null;
      domNode?.setAttribute('data-test-id', 'code-editor-content');
      const input = domNode?.querySelector('textarea');
      input?.setAttribute('data-test-id', 'code-editor-input');
      const change = editor.onDidChangeModelContent(() => { /* 回传文本给面板 */ });
      // ...
      return () => { change.dispose(); /* ... */ };
    }
```

**格式化 / 诊断 / 主题 / 命令映射（直接用，不自建）：**

```ts
export function getMonacoDiagnostics(model: monacoApi.editor.ITextModel): monacoApi.editor.IMarker[] {
  return monacoApi.editor.getModelMarkers({ resource: model.uri });
}

export async function formatMonacoDocument(editor: monacoApi.editor.IStandaloneCodeEditor): Promise<boolean> {
  const action = editor.getAction('editor.action.formatDocument');
  if (!action?.isSupported()) return false;
  await action.run();
  return true;
}

export const monaco = { ...monacoApi, typescript: monacoTypeScript };
```
（`languageScope.ts:151-160, 180-183`）

**旧编辑器的 6 个 Monaco action id（UI-SPEC 要求同一批）**（`apps/editor/src/Workbench/CodeEditor/index.tsx:251-258`）：

```ts
      'Ctrl-/': 'editor.action.commentLine',
      'Ctrl-B': 'editor.action.revealDefinition',
      'Ctrl-Q': 'editor.action.rename',
      'Ctrl-F': 'actions.find',
      'Ctrl-R': 'editor.action.startFindReplaceAction',
      'Ctrl-D': 'editor.fold',
```

> UI-SPEC 明确**不含** `Ctrl-O`（打开 API 列表）与 `Ctrl-P`（在线插件列表）——旧编辑器的 :259-264 那两项要丢掉。

**`Ctrl+S` 的位置：**UI-SPEC 定「面板根 `onKeyDown`」，**不绑 `window` / `document`**（`document` 被 PORT-02 禁止；`window` 虽已豁免，但绑 `window` 会让非活动标签也响应，与 Q8 相反）。旧编辑器用的是 `editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, ...)`（:216）——**那是备选**，因为 Monaco 的命令只在编辑器聚焦时生效，等价于「只在本面板」；两种都符合契约，计划里选一个写明即可。

---

### 6. 语言映射、JSONC 门禁、片段诊断裁剪（三块纯逻辑）

#### 6.1 `src/code/monaco/language.ts`（纯函数 `extension → language id`）

**No exact analog.** 旧编辑器把判定内联在组件里（`languageFor(next)`，`CodeEditor/index.tsx:155`），未提纯。**照 D-19 写死映射**，模块级查表**必须** `Object.freeze` / `as const`：

```ts
/** 内置扩展名 → Monaco 语言 id；宿主可覆盖 */
export const DEFAULT_LANGUAGE_MAP = Object.freeze({
  ts: 'typescript',
  tsx: 'typescript',
  js: 'javascript',
  jsx: 'javascript',
  json: 'json',
  jsonc: 'json',
});
```

**两个必须写进实现的细节：**
1. `.tsx` / `.jsx` 的 **URI 扩展名必须是带 x 的那个**（语言 id 仍是 `typescript` / `javascript`）；
2. 大小写不敏感（`.TS` 也算），未知扩展名 → `plaintext`，**没扩展名也是 `plaintext`**。

#### 6.2 JSON / JSONC 保存门禁 → 复用 `src/shared/jsonc/tableText.ts`

**Analog:** `packages/libs/editor-impl/src/shared/jsonc/tableText.ts:83-102`

```ts
export function parseTableText(text: string): ITableTextParseResult {
  const whole = attemptStrict(text);

  if (whole.ok) return { status: TableTextParseStatus.Conforming, prefix: '', value: whole.value };

  const markerIndex = text.indexOf(SYSTEM_PREFIX_END_MARKER);

  if (markerIndex !== -1) {
    const prefix = extractSystemPrefix(text, markerIndex);
    const body = attemptStrict(text.slice(prefix.length));

    if (body.ok) return { status: TableTextParseStatus.Conforming, prefix, value: body.value };
  }

  const lenient = attemptLenient(text);

  if (lenient.ok) return { status: TableTextParseStatus.NeedsCommentStrip, prefix: '', value: lenient.value };

  return { status: TableTextParseStatus.Invalid, prefix: '' };
}
```

**判定口径：**只有 `Invalid` 拒绝保存；`Conforming` 与 `NeedsCommentStrip`（json5 宽松 = 允许注释与尾逗号）都放行——正好等于 D-15 的「解析失败才拒绝」。

**若嫌 `parseTableText` 名字带 table 语义**，在接口计划里新增一个 `shared/jsonc` 薄门面（内部复用同一实现），名字进 `INTERFACE-NAME.md`。

#### 6.3 Monaco 侧的 JSON 诊断选项（`initialize()` 里一次性、幂等）

出厂默认（`monaco-editor@0.56.0` 的 `languages/features/json/register.js:31-40`）是 `comments: "error"`、`trailingCommas: "error"`——与本阶段「jsonc 允许注释与尾逗号」相反。推荐设置（**入口是封装库重新导出的 `jsonDefaults`**：`@motajs/react-monaco-editor` 从 `monaco-editor/languages/features/json/register` 转出；`monaco.languages.json` 在 0.56 只是 `{ deprecated: true }` 空壳，**封装库的 `monaco` 导出也没有顶层 `json`**，所以不要写 `monaco.json.jsonDefaults`）：

```ts
jsonDefaults.setDiagnosticsOptions({
  ...jsonDefaults.diagnosticsOptions,
  validate: true,
  allowComments: true,
  comments: 'ignore',
  trailingCommas: 'ignore',
  schemas: [],
  enableSchemaRequest: false,
  schemaRequest: 'ignore',
  schemaValidation: 'ignore',
});
```

**必须在计划的取舍说明里写明这是进程级全局改动**（旧编辑器 schema 视图也共享 `jsonDefaults`；影响是「注释不再报错」，属改善）。**不要**改 `javascriptDefaults`（`setup.ts:78-92` 的 `noSyntaxValidation: true` 是旧脚本条目的前提，见 `src/.../setup.ts` 注释原文）。

#### 6.4 `src/code/monaco/fragment.ts`（纯函数：包裹拼装 + 诊断偏移裁剪）

**No exact analog.** 提案实现（`05-RESEARCH.md` §C3 / 示例 3），**逐字可单测**：

```ts
export interface IFragmentDiagnostic {
  /** 诊断在「拼好文本」里的起始字符偏移 */
  readonly start: number;
  /** 诊断长度（字符数） */
  readonly length: number;
  /** 诊断文案 */
  readonly message: string;
}

export interface IFragmentMarkerSpan {
  /** 相对可见片段文本的起始字符偏移 */
  readonly start: number;
  /** 相对可见片段文本的结束字符偏移 */
  readonly end: number;
  /** 诊断文案 */
  readonly message: string;
}

export function clipDiagnosticsToFragment(
  diagnostics: readonly IFragmentDiagnostic[],
  prefixLength: number,
  fragmentLength: number,
): readonly IFragmentMarkerSpan[] {
  const spans: IFragmentMarkerSpan[] = [];

  for (const diagnostic of diagnostics) {
    const start = Math.max(0, diagnostic.start - prefixLength);
    const end = Math.min(fragmentLength, diagnostic.start + diagnostic.length - prefixLength);

    if (end <= 0 || start >= fragmentLength) continue;

    spans.push({ start, end, message: diagnostic.message });
  }

  return spans;
}
```

**两条铁律（Pitfall 5 / 6）：**
- marker owner 用面板私有常量（如 `'motajs-code'`），别读回别人的 marker 混算；
- **保存永远读 visible model 的 `getValue()`**；check model 只用来算诊断，绝不把拼好的整段写回。

---

### 7. 注入源打开器接缝（`src/react/*` 改，`src/code` 消费）

**Analog（既有打开器形状）:** `src/react/capabilities.ts:54-64`

```ts
export interface ITablePanelOpener {
  /**
   * 打开一个已经设好目标的表格面板
   *
   * 路径**只用于去重**：宿主必须把它原样交给外壳的打开入口，让外壳认出「这份内容已经开在某个标签里」；
   * 宿主不得用它决定打开什么（打开什么仍由 `param` 决定），也不得据此写盘。
   * @param param 打开参数，具体形状由表格面板声明、组合根收窄
   * @param path 要打开的那份内容对应的文件路径，原样交给外壳做去重键
   */
  open(param: Record<string, unknown>, path: string): Promise<void>;
}
```

**要退役的旧接口**（`capabilities.ts:18-25`）：

```ts
export interface ICodeEditorOpener {
  /**
   * 在代码编辑器中打开一份内容并返回编辑结果
   * @param request 打开请求，携带标题与待编辑的整份内容
   * @returns 用户确认后的内容；用户取消时为 null
   */
  open(request: ICodeEditorOpenRequest): Promise<string | null>;
}
```

**旧请求形状**（`react/types.ts:3-8`）：

```ts
export interface ICodeEditorOpenRequest {
  /** 代码编辑器的标题，如字段名或文件名 */
  readonly title: string;
  /** 要在代码编辑器中打开的整份内容 */
  readonly content: string;
}
```

**能力包合成点（唯一要改的一行）**（`CapabilityProvider.tsx:58-67`）：

```ts
  const capabilities: ITableEditorCapabilities = {
    codeEditor: provided?.codeEditor ?? ambient.codeEditor,
    eventEditor: provided?.eventEditor ?? ambient.eventEditor,
    multiSelect: provided?.multiSelect ?? ambient.multiSelect ?? openMultiSelect,
    pointSelect: provided?.pointSelect ?? ambient.pointSelect ?? openPointSelect,
    tablePanel: provided?.tablePanel ?? ambient.tablePanel,
    tablePresets: provided?.tablePresets ?? ambient.tablePresets,
    copy: provided?.copy ?? ambient.copy,
    asset: provided?.asset ?? ambient.asset,
  };
```

**新打开器的语义差别（必须写进计划）：**旧的 `open()` 是**模态等待**（`Promise<string | null>`，拿用户改完的内容）；新的注入源打开器是「开一个标签然后各走各的」，**返回 `void`（或 `Promise<void>`，但不等用户）**，结果走 `onSave` / `onCancel`。**不要两套并存**（NQ-3 推荐直接退役）。

**打开器的组合根实现**（跨能力，必须在 `apps/editor-dev`）——analog 是 `packages/apps/editor-dev/src/demo/tableDemo.ts:132-143`：

```ts
export function createTablePanelOpener(core: EditorCore): ITablePanelOpener {
  return {
    open: async (param: Record<string, unknown>, path: string): Promise<void> => {
      const tabId = core.shellSystem.openBlankTab();

      await core.shellSystem.openPanelInTab(tabId, tablePanelType.id, param, path);
    },
  };
}
```

**注入源版本只差一处：不传第 4 个参数 `path`**（`path` 是去重键，传了第二次打开同一片段就会跳到旧标签，与 D-02 相反；去重语义见 `packages/libs/editor-core/src/shell/shellSystem.ts:840-857`）。

**调用点改写（唯一真正重写的生产逻辑）** `src/table/tablePanel.ts:1396-1427`：

```ts
  async openCurrentViewInCodeEditor(opener: ICodeEditorOpener, columnIndex: number = 0): Promise<void> {
    const column = this.columnAt(columnIndex);
    const target = column.target;

    if (target === null) return;

    const content = serializeTableText(column.data, column.prefix);
    const result = await opener.open({ title: target.dataPath, content });

    if (result === null) return;

    const parsed = parseTableText(result);

    if (parsed.status !== TableTextParseStatus.Conforming || !isRecord(parsed.value)) {
      this.publishError(columnIndex, '内容不是合法的 JSON，未写回。');
      return;
    }

    column.prefix = parsed.prefix;
    column.unsaved = true;

    this.context.addUndoContext(this, {
      type: TableUndoType.Replace,
      data: { columnIndex, path: '', previousValue: column.data, nextValue: parsed.value },
    });
    this.applyData(columnIndex, parsed.value);
  }
```

→ 改成「传 `onSave`，在里面解析 + 写回 + `addUndoContext`；解析失败 `throw`，由面板显示「保存失败：{原因}」」。

**全部调用点（逐行，本次会话核对）：**

| 文件 | 行 | 内容 |
|---|---|---|
| `src/react/capabilities.ts` | 18-25 / 92 | `ICodeEditorOpener` / `ITableEditorCapabilities.codeEditor?` |
| `src/react/types.ts` | 3-8 | `ICodeEditorOpenRequest` |
| `src/react/components/CapabilityProvider.tsx` | 59 | `codeEditor:` 合成 |
| `src/table/tablePanel.ts` | 28 / 253 / 304 / 489-491 / 557 / 628 / 814 / 1396-1427 | import / 视图 props / 回调包装 / 透传 / 核心改写点 |
| `src/table/types.ts` | 1 / 137 | import / `onOpenInCodeEditor?` |
| `src/shared/schemaForm/components/TableGrid.tsx` | 3 / 49 / 77 / 573-578 | `TableGridOpenCodeHandler`、`codeButtonEnabled: capabilities.codeEditor !== undefined` |
| `src/shared/schemaForm/components/TableRow.tsx` | 43 / 147 | 字段级「外部编辑器 = Code」可用判定与调用 |
| `apps/editor-dev/src/demo/devCodeEditor.tsx` | 全文 90 行 | **整文件删除** |
| `apps/editor-dev/src/main.tsx` | 10 / 70-73 | Provider import 与渲染根 |
| `apps/editor-dev/src/__tests__/devHostCodeEditor.test.tsx` | 全文 184 行 | **整文件重写** |
| `apps/editor-dev/src/__tests__/devHostAsset.test.tsx` | 19 / 186 | 包裹根改名 |
| `src/table/__tests__/*`（6 文件） | 见 RESEARCH §B4 表 | 假打开器形状与 `codeEditor.open` 计数断言 |

---

### 8. 开发宿主接线（`apps/editor-dev/src/main.tsx`）

**Analog:** 同文件现有 5 段接线（:30-75）

```tsx
const core = new EditorCore();
const backend = new MemoryBackend();

backend.seed(DEMO_SAMPLE_PATH, DEMO_SAMPLE_CONTENT);
// ... 7 个演示文件
core.shellSystem.registerPanelType(DEMO_PANEL_TYPE);
core.shellSystem.registerPanelType(tablePanelType);
registerDevMenu(core);
registerAssetDemo(core);
registerMapDemo(core, backend);
core.shellSystem.registerPanelType(
  createFileExplorerPanelType({
    listPanelTypes: (): readonly IEditorPanelType[] => core.shellSystem.listPanelTypes(),
    findResourceTab: (path: string) => core.shellSystem.findResourceTab(path),
    openPanel: async (typeId: string, openParam: Record<string, unknown>, path: string): Promise<boolean> => {
      const tabId = core.shellSystem.openBlankTab();
      const opened = await core.shellSystem.openPanelInTab(tabId, typeId, openParam, path);

      if (!opened) await core.shellSystem.closeTab(tabId);

      return opened;
    },
  }),
);

await core.initialize({ fs: backend, maxUndoStep: backend.maxUndoStep, ignore: ['node_modules', '.git'] });

createRoot(document.getElementById('root')!).render(
  createElement(AssetCapabilityProvider, {
    access: core.resourceSystem,
    categories: ASSET_DEMO_CATEGORIES,
    capabilities: { tablePanel: createTablePanelOpener(core), tablePresets: TABLE_PRESETS },
    children: createElement(DevCodeEditorProvider, {
      capabilities: {},
      children: createElement(core.shellSystem.render()),
    }),
  }),
);
```

**代码面板要在这里做的三件事（照同一段形状）：**
1. `core.shellSystem.registerPanelType(createCodePanelType({ extensions?: ... }))` —— **必须在 `render()` 之前**，否则空白标签的类型选择里看不到它；
2. 注入源打开器（新能力）放进能力包，替换 `DevCodeEditorProvider`；
3. `backend.seed(...)` 灌演示源文件——**内容必须是字符串常量**（照 `tableDemo.ts` 的 `export const XXX = ...`），不要往 `src/` 放真实 `.tsx` 演示文件（`editor-dev` 的 `tsconfig.json` 是 `include: ["src"]`，会被 `tsc` 当真实模块编译）。

**演示数据的形状参照：** `E:/github/template/src/content/item.ts`（`item200` / `item201` 两个并列片段 + `// --- SYSTEM ITEM ... --- //` 标记行）。演示菜单入口照 `src/demo/devMenu.ts` 的 `registerDevMenu(core)`。

---

### 9. 测试层：`src/code/__tests__/*` 与 `apps/editor-dev/src/__tests__/*`

**装配 analog（真 `EditorCore` + 内存 FS）：** `packages/libs/editor-impl/src/table/__tests__/fixtures.ts`

```ts
export class FakeFileSystem implements IEditorFileSystem {
  /** 路径到文件内容的映射：文本为 string，二进制为 Uint8Array */
  private readonly content: Map<string, string | Uint8Array> = new Map();
  /** 显式创建的目录路径集合（空目录不在内容映射中体现） */
  private readonly directories: Set<string> = new Set();
  /** 读取 / 写入时应抛错的路径集合 */
  readonly failing: Set<string> = new Set();
  /** 读取 / 写入时应永久挂起的路径集合 */
  readonly hanging: Set<string> = new Set();
  // ...
}

export async function createTableHarness(fs: FakeFileSystem, maxUndoStep: number = 100): Promise<EditorCore> {
  const core = new EditorCore();

  await core.initialize({ fs, maxUndoStep });
  return core;
}
```
（`fixtures.ts:61-69, 235-246`；`token: FakeFileSystem` 的 `seed` / `failing` / `hanging` 正好覆盖代码面板要测的四态。）

**开发宿主的装配 analog（真外壳 + `MemoryBackend`）：** `apps/editor-dev/src/__tests__/devHostCodeEditor.test.tsx:27-56`

```ts
async function createHost(): Promise<EditorCore> {
  const core = new EditorCore();
  const backend = new MemoryBackend();

  backend.seed(TABLE_DEMO_SYSTEM_PREFIX_DATA_PATH, TABLE_DEMO_SYSTEM_PREFIX_DATA);
  backend.seed(TABLE_DEMO_SYSTEM_PREFIX_SCHEMA_PATH, TABLE_DEMO_SAMPLE_SCHEMA);
  core.shellSystem.registerPanelType(tablePanelType);

  await core.initialize({ fs: backend, maxUndoStep: backend.maxUndoStep });
  return core;
}
```

**现有测试 DOM 约定：** `configure({ testIdAttribute: 'data-test-id' })`（`devHostCodeEditor.test.tsx:19`），`afterEach(cleanup)`（:22-24）。

---

## Shared Patterns

### S1. 面板类型工厂（工厂闭包能力 + `Object.freeze` + 不自我装配）

- **来源：** `src/map/mapPanelType.ts:53-86`；`src/explorer/fileExplorerPanelType.ts:31-38`；常量型对照 `src/table/tablePanelType.ts:46-64`
- **适用：** `src/code/codePanelType.ts`
- **要点：** 能力包**只导出面板类型对象**，`install(core)` 之类自装配函数被 ROADMAP 横切约束明确禁止（`mapPanelType.ts:7-8` 的注释原文：「能力包自己在顶层装配，本文件不提供 install」）。

### S2. 面板持状态 + `Store` 发布 + 视图纯渲染

- **来源：** `src/table/tablePanel.ts:2000-2037`（整体替换）、`src/map/mapPanel.ts:664-670`（显式合并）；视图侧 `src/explorer/components/FileExplorerView.tsx:17`（`useStore`）
- **适用：** `CodePanel` + `CodePanelView` / `CodeToolbar` / `CodeStatusBlock`
- **要点：** 视图**不持有构造时副本**；面板换内容时「基线替换 + 草稿作废 + 版本号自增」必须成对（`tablePanel.ts:1138-1140`）。

### S3. 关闭三态 + 两个共享弹窗（不新写 Modal）

- **来源：** `src/shared/panelDialogs/*`（types :6-50 / `PanelCloseDialog.tsx` / `ExternalChangeDialog.tsx`）；挂载方式 `tablePanel.ts:658-678`
- **适用：** 两种模式共用；注入源「不保存关闭」额外回调 `onCancel`
- **要点：** `panel-close-*` / `panel-conflict-*` 的 test id 与文案**不改名**。

### S4. 资源写缓冲（唯一写入口）+ 待写订阅 + 自写回声

- **来源：** `src/table/tablePanel.ts:836-841, 1637-1719, 2039-2063, 2263-2269`；契约 `packages/libs/editor-core/src/resource/types.ts:19-104`；外壳 `panel/types.ts:29-113`
- **适用：** 文件源模式的读、写、flush、discard、外部变化
- **要点：** 脏的第二来源是 `watchPendingChange`；保存成功后**立刻**把基线换成快照；失败**不回退基线**、不丢草稿；`createResource` 只在「删除后重建」时用。

### S5. 能力接缝的单向依赖（`react` 声明 → `code` 消费）

- **来源：** `.dependencyCruiser.cjs` 的 `react-and-shell-must-not-import-capabilities`（禁止 `src/react` / `src/shell` import `code/table/map/asset`）
- **适用：** 新打开器接口必须留在 `src/react/capabilities.ts`，**不能**放到 `src/code` 再让 `react` 反向引用
- **要点：** `src/code` 也不能 import `../table`（`capabilities-must-not-import-each-other`，探针 fixture 就是 `src/code/__boundariesProbe__.ts`，见 `scripts/verify/coreBoundaries.js:66-69`）。要共用的东西下沉到 `src/shared/*`。

### S6. 懒加载重模块（`typeof import()` 取类型）

- **来源：** 本阶段新增；门禁依据 `scripts/verify/coreImportType.js:34`
- **适用：** `CodePanel` 里的 `monacoModule` 字段 + 视图 props
- **要点：** 桶文件 `src/code/index.ts` **不得**把 Monaco 带进 `./code` 的模块图。

### S7. 模块级查表只用 `Object.freeze` / `as const`

- **来源：** `scripts/verify/coreModuleState.js:55-59`（选择器）、`eslint.config.js:165-199`（Block B）；豁免证据 `src/map/constants.ts:1-170`（全部是标量 `export const`）
- **适用：** `DEFAULT_LANGUAGE_MAP`、`DEFAULT_EXTENSIONS`、`MARKER_OWNER`、动作映射表
- **要点：** **可变**容器一律实例字段（模型表、脏标记、timer 句柄、`Store`）。

### S8. 可测的纯函数先于 Monaco

- **来源：** `src/shared/jsonc/tableText.ts`（三段解析 + 85 行测试）
- **适用：** `monaco/language.ts`、`monaco/fragment.ts`
- **理由：** Monaco 在 jsdom 里几乎不可测；把「扩展名 → 语言」「前缀/片段/后缀的偏移映射」提纯后逐例钉住。

---

## 项目代码风格约束（新文件逐条可核对）

> 来源：`AGENTS.md` 的「Code style (MANDATORY)」全文 + `05-RESEARCH.md` 的 P-11…P-22。这些是**评审门禁**（`pnpm lint` 不会全红，但评审会红）。

| # | 约束 | 对本阶段的具体落点 |
|---|---|---|
| 1 | **不用 `import type`**，用普通 `import`；类型再导出用 `export type` | 全部新文件；类型侧只允许 `type X = typeof import('...')` |
| 2 | **第一行必须是 import**（有 import 时）；import 之间**不得有空行或注释**；**不写文件头注释** | 文件级说明写在**所有 import 之后**（`mapPanelType.ts:7-8`、`FileExplorerView.tsx:8-14` 都是这个位置） |
| 3 | **`const enum` + 数字**，成员**大驼峰**、单行 `/** */` 注释 | 视图状态（若引入）；对照 `PanelCloseChoice`（`editor-core/src/panel/types.ts:6`）、`TableTextParseStatus`（`tableText.ts:11-18`） |
| 4 | **所有类必须先有 interface 声明再由类 `implements`** | `ICodePanel`（若引入）或直接 `implements IEditorPanel`（既有面板都直接实现） |
| 5 | **接口成员默认 `readonly`**；**禁止内联对象类型**、**禁止对象联合类型**；props 一律具名 `interface` | `src/code/types.ts` 全部 props / 视图状态；打开参数用**具名接口**而非 `Record` 里的匿名对象 |
| 6 | **可选的函数类型单独开一个 `type` 别名**（除非很短） | `onSave` / `onCancel` 建议类型别名 |
| 7 | **所有方法与成员都必须有 jsDoc**；方法 JSDoc **写在接口源头**（多行 + 逐 `@param`），**实现类不重复**；成员单行 `/** */`；**类/接口/枚举本身不写** jsDoc；**类型别名要写** | `ICodePanelOpener.open` 的 JSDoc 写在 `react/capabilities.ts`；`CodePanel` 的实现方法不重复 |
| 8 | 单行 `//` **只允许三种**：文件级（import 后）、函数内注释、`// TODO:` / `//#region` | 别在类成员/方法前写 `//`（用 jsDoc） |
| 9 | **成员声明写在方法声明之前**；私有方法放在其调用者之前；函数之间空行 | `CodePanel` 字段块 → 构造 → 生命周期 → 私有 helper |
| 10 | 类型：不用非必要 `any`；类成员**显式声明类型**；**绝对禁止连续 `as`**；尽量避免 `as`；尽量不用 `?.`（仅副作用调用与 Required 化） | `domNode?.setAttribute(...)` 属允许的副作用调用 |
| 11 | **不在函数内定义局部函数**；**纯功能函数保持裸函数**（有状态的工厂才用工厂函数/类） | `clipDiagnosticsToFragment` / `languageOf` 是裸函数；`createCodePanelType` 保持工厂（与 `createMapPanelType` 一致，不是类） |
| 12 | 一个文件通常只放一个类；**桶文件一律 `export *`**，**不跨目录深转发** | `src/code/index.ts` 只写 `export * from './types'` / `'./codePanel'` / `'./codePanelType'` / `'./constants'` / `'./components'`（**不含** `monaco/*` 之外的新深路径） |
| 13 | 函数组件**显式返回类型** `ReactElement` | `CodePanelView` / `CodeToolbar` / `CodeAppearancePopover` / `CodeStatusBlock` |
| 14 | 枚举成员**大驼峰**；HTML/CSS 的 id/class **连字符**；代码文件名**小驼峰** | `codePanel.ts` / `codePanelType.ts` / `.ecode-*` |
| 15 | 换行 **LF**；行为关键路径的 `try/catch` 保留（持久化失败隔离、诊断订阅隔离），其余不新增 | 保存失败、诊断计算失败两处 `try/catch` 是允许且必需的 |
| 16 | **重要命名先确认**（`INTERFACE-NAME.md`），格式「它是干什么的 + 名字」 | 面板类型 id / 打开器接口 / 请求字段 / `CodePanelStatus` / test id / CSS 前缀 / 文件名 |

---

## 活门禁对 `editor-impl/src/code` 的具体约束

> 三个脚本都在 CI 的 `lint` job（`.github/workflows/ci.yml`），**`implExports.js` 不在 CI，是归档里程碑的过期产物 —— 本阶段不要修它、也不要把它当门禁**。

| 门禁 | 位置（逐行核对过） | 对 `src/code` 的硬约束 |
|---|---|---|
| `coreBoundaries.js` | `scripts/verify/coreBoundaries.js:46`（cruise 目标 = 两个包的 `src`）、`:66-69`（探针 fixture 固定为 `packages/libs/editor-impl/src/code/__boundariesProbe__.ts`，内容 `import '../table/index';`，必须被拦下）、`:233-250`（真实树 0 error） | ① `src/code` **绝对不能** import `table` / `map` / `asset` / `explorer`（`.dependencyCruiser.cjs` 的 `capabilities-must-not-import-each-other`，`from` 与 `to` 的路径组都含 `code`）；② `src/react` / `src/shell` 不能 import `code`（`react-and-shell-must-not-import-capabilities`）→ 新打开器接口只能声明在 `src/react`、由 `src/code` 消费；③ `src/index.ts` **不要**加 `export * from './code'`（`editor-impl-root-barrel-must-not-import-capabilities`；当前根 barrel 只有 `import './global.css'; export * from './table';`，见 `src/index.ts:1-2`）；④ 无环依赖 |
| `coreModuleState.js` | `scripts/verify/coreModuleState.js:46-59`（扫描范围 + 三条选择器）、`:51-52`（被禁全局，`window` 已豁免） | 模块级 `let` / `var` / `export let`、模块级 `const = new Map/Set/...`、数组字面量、对象字面量 → **error**（含测试）；`Object.freeze({...})` / `as const` 结构性豁免；**Block B 的 `ignores` 覆盖 `src/**/__tests__/**` 与 `src/**/*.test.{ts,tsx}`**（`eslint.config.js:167-171`），所以测试可以写模块级 fixture 表 |
| `coreImportType.js` | `scripts/verify/coreImportType.js:30`（范围 = 两包 `src` 全量**含 `__tests__`**）、`:34`（`/^\s*import\s+type\b/`） | 新旧文件（**含新增测试**）一律不得出现行首 `import type`；类型再导出用 `export type` |
| Block A（PORT-02，`pnpm lint`，无独立脚本） | `eslint.config.js:100-144`（`files: ['packages/libs/{editor-core,editor-impl}/**/*.{ts,tsx}']`）、`:103-122`（`no-restricted-globals`：`fetch` / `document` / `navigator` / `localStorage` / `XMLHttpRequest`）、`:123-130`（`process.env`）、`:133-140`（`import.meta.env`） | 面板**不得**读 `document` / `navigator` / `localStorage` / `fetch` / `XMLHttpRequest` / env；**`window` 已豁免** → 可以用 `window.setTimeout` 做聚焦与防抖。**注意 Block A 没有 `ignores`**，测试文件也受约束。主题只能由宿主设（`setMonacoTheme` 内部读 `document` 是**库**的事，不是 `editor-impl` 的事）。字号不持久化（Q2 的裁定正是被这条逼出来的） |
| `coreEngineNeutral.js` | 只扫 `packages/libs/editor-core/src` | **不约束 `src/code`** |

**跨能力的复用怎么处理：** 需要与表格/地图共用的逻辑，下沉到 `src/shared/*`（`shared` 不受 `capabilities-must-not-import-each-other` 约束；`src/shared/index.ts:1-5` 已是 `export *` 聚合）。

---

## 现有 Monaco 替身 / 重面 mock 的盘点（结论：**`editor-impl` 与 `editor-dev` 里一个都没有**）

| 位置 | 现状 | 本阶段是否要处理 |
|---|---|---|
| `packages/libs/editor-impl/src/**` | 对 `monaco` / `@motajs/react-monaco-editor` **零引用**（本次会话全量 `.ts/.tsx` 扫描） | 否 —— 只要 `src/code` 不静态 import 该库 |
| `packages/apps/editor-dev/src/**` | 同上，零引用 | 否 |
| `packages/libs/react-monaco-editor/lib/modelScope.test.ts` | **唯一**「真 Monaco 在 jsdom 跑通」的先例（`// @vitest-environment jsdom` + `import { MonacoModelScope } from './modelScope'`，:1-20）。它只加载 `monaco-editor/editor/editor.api`，**不加载 `setup.ts`**（无 `?worker` / `setTheme`） | 可参考，但**不构成** `editor-impl` 里可用的替身 |
| `packages/apps/editor/src/Workbench/monacoPreload.test.ts:3-4` | `vi.mock('@motajs/react-monaco-editor', () => ({ preloadMonacoRuntime }))` | **可抄**：按模块 id mock 的先例 |
| `packages/apps/editor/src/Workbench/CodeEditor/__tests__/projectLanguageEnvironment.test.ts:5-11` | `vi.mock('@motajs/react-monaco-editor', () => ({ MonacoLanguageLibraryScope: class {...}, setMonacoTheme: vi.fn() }))` | **可抄**：连类一起替换的写法 |

**因此本阶段要新建替身：** `src/code/__tests__/fakeMonaco.ts`（**测试目录内，不进生产目录**），形状建议为「最小可用的模块替身」：`MonacoEditor` 渲染一个 `<textarea data-test-id>`、`MonacoModelScope` 用纯 `Map<string, {value, language, uri}>` 实现、`formatMonacoDocument` 返回 `true`、`monaco.editor.setModelMarkers` 是 `vi.fn()`。测试里优先**注入**该替身（面板的 `monacoModule` 字段可替换 / `initialize` 接受可选加载器），`vi.mock` 作兜底。

---

## No Analog Found

| File | Role | Data Flow | Reason / 替代来源 |
|---|---|---|---|
| `src/code/monaco/language.ts` | utility | transform | 旧编辑器把判定内联在 `CodeEditor/index.tsx` 的 `languageFor` 里，未提纯；按 D-19 的映射表新写，单测参照 `shared/jsonc/__tests__/tableText.test.ts` |
| `src/code/monaco/fragment.ts` | utility | transform | 仓库无「包裹模板 + 诊断偏移裁剪」先例；按 `05-RESEARCH.md` §C3 / 示例 3 新写 |
| `src/code/__tests__/fakeMonaco.ts` | test helper | — | 两包内无 Monaco 替身（见上节盘点）；形状按本研究 §A2 的建议 |
| `src/code/components/CodeAppearancePopover.tsx` | component | static | 无同形（antd `Popover` + `InputNumber` + `Checkbox`）；视觉/文案照 `05-UI-SPEC.md`「外观浮层」 |

---

## Metadata

**Analog search scope:** `packages/libs/editor-impl/src/{map,table,explorer,react,shared}`、`packages/libs/editor-core/src/{panel,resource}`、`packages/libs/react-monaco-editor/lib`、`packages/apps/editor-dev/src/{,demo,__tests__,backend}`、`packages/apps/editor/src/Workbench/{CodeEditor,monacoPreload.test.ts}`、`scripts/verify/*`、`.dependencyCruiser.cjs`、`eslint.config.js`
**Files scanned:** 32（含 2 个 `package.json`、3 个 verify 脚本、1 个 dependency-cruiser 配置、1 个 eslint 配置）
**Git-tracked verification:** 全部 analog 均经 `git ls-files -- <path>` 确认为受版本控制源码（无 `.gsd/capabilities` 之类 gitignored 镜像路径）
**Pattern extraction date:** 2026-11-10

**研究结论与本文件的对应关系（三处必须落进计划的关键点）：**
1. **懒加载 Monaco**（`src/code` 模块图里不得出现静态 import）→ §5 + S6 + Pitfall「静态 import 拖垮测试」。
2. **`javascriptDefaults` 与 `setup.ts` 一律不动；`typescriptDefaults` 必须在面板 `initialize` 一次性三项全关**，再配合面板自算语法诊断 + 私有 marker owner → §5 / §6.4。原因：0.56 的 `typescriptDefaults` 出厂三项全开，不关它 `.ts/.tsx` 会显示语义 / 类型错误。D-18 的字面（改 `noSyntaxValidation`）在 `javascriptDefaults` 上**不能照做**（会误伤旧脚本条目），在 `typescriptDefaults` 上也不是「打开」而是「关掉」，以满足「只显示语法错误」。
3. **保存 = 写缓冲 + 立刻 flush**（D-24 已取代 D-12 的「不强制立即写盘」）→ §2.7，且 `createResource` 仅用于「删除后重建」（D-26）→ §2.8。
