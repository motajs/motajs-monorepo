# Phase 04.4.1 — 后续批次接口与命名登记（I–L）

**Status: 已确认（2026-11-09，对话确认）**

> 这份文件是本批（I–L）全部新增 / 修改 / 删除名字的唯一来源；15–18 各计划只允许照抄这里的名字，不得改名或另造同义形状。
>
> 本文全部名字已于 2026-11-09 由用户逐条对话确认，确认来源记为「用户对话确认」；确认内容包括三项 UAT 追加事项要用的全部命名。本文只做登记，不改任何源码：`packages/**` 一个字节都不动。

---

## 全局约定

本批真正用到的五条约定（与 `INTERFACE-NAME.md`、`INTERFACE-NAME-FOLLOWUP.md` 完全一致）：

1. **方法引用：** 一律写 `类名.方法名` 或 `接口名.方法名`；只有自由函数写裸名。
2. **接口成员只读：** 接口成员默认 `readonly`。
3. **枚举形态：** 若有枚举，一律 `const enum` + 数字成员 + 大驼峰成员名。
4. **类型导入：** 禁止 `import type`；类型再导出用 `export type`。
5. **文件头注释：** 不写文件头注释；文件级说明写在 import 之后、正式代码之前。

---

## I｜宿主默认可配置的地图尺寸

本节把「新建地图默认多大」从写死的常量改成由宿主任意配置：宿主不配置时行为与现在完全一致，配置了就按配置建图。单张新建与批量新建读同一份配置。

| 名称 | 种类 | 位置 | 用途 |
|------|------|------|------|
| `IMapDefaultSize` | 新接口，四个只读数字成员 `width` / `height` / `cellWidth` / `cellHeight` | `packages/libs/editor-impl/src/map/types.ts` | 描述「宿主给编辑器的一套默认建图尺寸」：宽、高是格子数，格宽、格高是像素；四个成员彼此独立，允许只配其中一部分。 |
| `IMapEditorCapabilities.defaultMapSize?` | 新可选成员（`IMapDefaultSize`） | `packages/libs/editor-impl/src/map/types.ts` | 宿主向编辑器注入默认建图尺寸的入口；缺省时编辑器按 32 / 32 / 32 / 32 兜底，行为与现在一致。 |
| `IMapCapabilityOptions.defaultMapSize?` | 新可选成员（`IMapDefaultSize`） | `packages/apps/editor-dev/src/backend/mapFiles.ts` | 演示宿主的适配层选项：接收同一份默认尺寸并原样透传给 `IMapEditorCapabilities.defaultMapSize`，保证「弹窗预填」与「写盘」读的是同一份配置。 |
| `MAP_DEFAULT_CELL_WIDTH` | 新模块级不变常量，值 32 | `packages/libs/editor-impl/src/map/constants.ts` | 宿主没有配置默认格宽时的兜底像素值；只在缺省路径使用，不替代文档自带的格尺寸。 |
| `MAP_DEFAULT_CELL_HEIGHT` | 新模块级不变常量，值 32 | `packages/libs/editor-impl/src/map/constants.ts` | 宿主没有配置默认格高时的兜底像素值；与 `MAP_DEFAULT_CELL_WIDTH` 成对出现。 |
| `IMapNewDialogProps.defaults?` | 新可选 props 成员（`IMapDefaultSize`） | `packages/libs/editor-impl/src/map/components/dialogs/MapNewDialog.tsx` | 单张新建弹窗据此预填宽度与高度；未传时退回现有常量默认值，弹窗不再把常量当作唯一来源。 |
| `IMapBatchNewDialogProps.defaults?` | 新可选 props 成员（`IMapDefaultSize`） | `packages/libs/editor-impl/src/map/components/dialogs/MapBatchNewDialog.tsx` | 批量新建弹窗据此预填宽、高、格宽、格高四个值；四个输入框都保持可编辑。 |
| `IMapPanelViewProps.mapDefaults?` | 新可选 props 成员（`IMapDefaultSize`） | `packages/libs/editor-impl/src/map/components/MapPanelView.tsx` | 面板把宿主默认尺寸下发给两个弹窗；视图只转发，不自己读常量。 |
| `createNewRecord` | 修改的宿主私有函数（调用口径） | `packages/apps/editor-dev/src/backend/mapFiles.ts` | 单张新建也按宿主默认值写入格宽 / 格高（此前单张路径不传格尺寸、直接吃 `MAP_CELL_SIZE` 兜底）；批量路径继续接收整批共用的格宽 / 格高。 |

兜底与取用规则：

- 宿主不配置 `defaultMapSize` 时，宽度 32、高度 32、格宽 32、格高 32；单张新建与批量新建都回到这套值，与当前行为完一致。
- 宿主只配置其中一部分字段时，未配置的字段单独回落到 32，不把整份配置判为无效。
- 单张新建与批量新建读取同一份 `IMapEditorCapabilities.defaultMapSize`；宿主写盘读取同一份 `IMapCapabilityOptions.defaultMapSize`，两端不各持一份。
- 单张新建弹窗只预填宽度与高度，格尺寸由宿主在写盘时套用；批量新建弹窗四个值都可改，用户不改就按预填值建图。
- `maxMapSize` 仍然生效：默认尺寸若超过上限，弹窗仍在提交前报错。

---

## J｜可交互按钮禁止选中文本

本节是一条产品级全局样式：所有可交互按钮不再能被拖选文本，避免点按钮时出现蓝色选区。规则的唯一实体放在 `editor-impl` 的 `global.css`，两个宿主各自加载同一份文件，不复制规则体。

| 名称 | 种类 | 用途 |
|------|------|------|
| `packages/libs/editor-impl/src/global.css` | 新建文件：规则的唯一实体 | 写一条文档级 `user-select: none` 规则，命中 `button` 与常见 ARIA 交互角色；因为 antd 弹窗挂在 body 上，规则必须是文档级，不能用 `.editor-shell` 子树选择器。 |
| `packages/libs/editor-impl/src/index.ts` | 修改：包根入口 | 第一行加 `import './global.css';`，原有 `export * from './table';` 保留；`editor` 应用只要执行包根就自动加载这份样式。 |
| `packages/apps/editor-dev/src/main.tsx` | 修改：dev 宿主入口 | 在 import 区加副作用导入 `import '@motajs/editor-impl';`（包根，不是子路径），让 dev 宿主加载同一份文件。 |
| `packages/libs/editor-impl/src/__tests__/globalStyles.test.ts` | 新建测试文件 | 断言规则存在、两个入口都指向同一份文件、输入类元素不被命中。 |

覆盖范围：外壳、地图、表格、资源管理器，以及 antd 弹窗里的按钮——弹窗虽然是 portal 到 body，但规则是文档级的，因此同样覆盖。

排除范围：输入类元素（`input` / `textarea` / `select` / `contenteditable` 及其子节点）不被这条规则命中，用户仍可在输入框里正常选中文字；排除项用 `user-select: text` 还原，避免以后误扩。

为什么放在 `editor-impl`：

- 这是产品级公共行为，不是某个应用的局部样式；`editor-impl` 是编辑器的默认实现，正式 `editor` 应用与调试用的 `editor-dev` 都依赖它。
- 规则只写在包根、并在包根导入一次，两处宿主自然加载同一份文件，不会各写一份规则体，也不会出现「改了一处、漏了另一处」。

为什么不能放 `editor-core`：

- `editor-core` 不得引用 antd 的类名（例如 `.ant-segmented-item` / `.ant-tabs-tab`），那会把核心绑定到某个具体 UI 库。
- 库级的子树规则又盖不到 portal 到 body 的弹窗，规则会漏掉弹窗按钮。

为什么不放在 `editor-dev`：

- `editor-dev` 只是调试壳；规则放进去后，正式 `editor` 应用就拿不到这条行为，导致两套宿主表现不一致。

---

## K｜跨面板「已打开」提示

本节让资源管理器在把文件交给另一种面板打开时，先看看这个文件是不是已经开在别的面板里；如果是，就弹一条提示告诉用户「已经在某个面板打开，已自动跳转」。

| 名称 | 种类 | 用途 |
|------|------|------|
| `IEditorResourceTabOwner` | 新接口（`packages/libs/editor-core/src/shell/types.ts`） | 只读 `tabId` 与 `typeId` 两个成员：描述「哪个标签、以什么面板类型持有这条路径」。 |
| `IShellSystem.findResourceTab` | 新接口方法（`packages/libs/editor-core/src/shell/types.ts`） | 只读查询：路径归一后返回持有该路径的标签与面板类型，没有则返回 null；不改变活动标签、不写盘。 |
| `ShellSystem.findResourceTab` | 新实现方法（`packages/libs/editor-core/src/shell/shellSystem.ts`） | 复用已有的 `findTabByPath` 反查与 `normalizeResourcePath` 归一，不另造一套路径规则。 |
| `IFileExplorerCapabilities.findResourceTab?` | 新可选注入项（`packages/libs/editor-impl/src/explorer/types.ts`） | 资源管理器注入面上的可选查询能力；宿主不注入时资源管理器行为与现在完全一致、不弹提示。 |
| `formatOpenElsewhereMessage` | 新自由函数 | 把面板显示名套进固定文案「此文件已在「{name}」中打开，已自动跳转」，保证提示文字只有一处来源。 |
| `FileExplorerPanel.openWith` | 修改的私有方法 | 打开前查询持有者，只有「持有者类型 ≠ 被选类型」才弹 antd `message.info`；提示只是副作用，真正的打开仍交宿主能力。 |

为什么不能避免新增 core API（必要性论证）：

- `ShellSystem.openPanelInTab` 命中已有标签时只返回真 / 假，调用方无法知道「这次打开到底是新建了一个面板，还是切到了已有标签」，更不知道持有者是哪种面板。
- `IShellSystem.listTabs` 只给出每个标签的 `id` / `typeId` / `instanceId`，既不暴露每个标签登记了哪些路径，也不暴露当前活动标签，无法据此反查「谁持有了这条路径」。
- `IEditorPanelContext.focusResourceTab` 只返回布尔，而且它自己就会切换到持有者，调用方既拿不到持有者的面板类型，也无法在切换之前判断类型是否相同。
- 因此宿主和资源管理器都无法在「不改 core」的前提下知道「持有者是什么面板类型」。替代方案是把 `openPanelInTab` 的返回值改成更富的对象，但那会破坏既有大量调用点，代价更大；所以选择一个只读查询方法，并明确它是本批唯一新增的 `editor-core` 公共 API。

触发规则：

- 只有「持有者类型 ≠ 被选类型」才弹提示；同一种面板重复打开同一文件不弹，维持静默跳转。
- 文件只有单一候选时通常不会出现跨类型持有者，因此以「多候选」为典型场景；但判定本身只看「持有者类型是否不同」，不靠候选数量去猜。
- 检测发生在打开之前，提示只出现在打开成功之后；去重行为不变，仍然只有一个标签持有该路径，不会新开另一种面板的实例。

---

## L｜取代关系与文件形状

本节记录计划层面的取代关系，以及 14–18 各计划会新建或修改哪些文件。

| 名称 | 种类 | 用途 |
|------|------|------|
| `04.4.1-13-PLAN.md` | 修改的计划文件 | frontmatter 加 `status: superseded`，正文顶部注明验收清单由 18 取代；文件本身保留。 |
| `04.4.1-18-PLAN.md` | 新建的收口计划 | 取代 13 的收口计划：跑全量验证、跨计划闸门，并给出 I / J / K 的新人工验收清单。 |
| `04.4.1-18-SUMMARY.md` | 新建的收口报告 | 全量验证结果、I–L 跨计划闸门与三组新人工验收清单。 |
| `INTERFACE-NAME-FOLLOWUP-2.md` | 本登记文件 | 本批 I–L 的唯一名字来源；只做登记，不改源码。 |

### 文件形状（14–18）

| 文件 | 计划 | 新建 / 修改 | 用途 |
|------|------|-------------|------|
| `.planning/phases/04.4.1-uat/INTERFACE-NAME-FOLLOWUP-2.md` | 14 | 新建 | 本登记表。 |
| `packages/libs/editor-impl/src/map/constants.ts` | 15 | 修改 | 新增 `MAP_DEFAULT_CELL_WIDTH` / `MAP_DEFAULT_CELL_HEIGHT`，保留既有默认宽高常量。 |
| `packages/libs/editor-impl/src/map/types.ts` | 15 | 修改 | 新增 `IMapDefaultSize` 与 `IMapEditorCapabilities.defaultMapSize?`。 |
| `packages/libs/editor-impl/src/map/mapPanel.ts` | 15 | 修改 | 把默认尺寸从能力层透传到视图，单张新建按默认值建图。 |
| `packages/libs/editor-impl/src/map/components/MapPanelView.tsx` | 15 | 修改 | 新增 `IMapPanelViewProps.mapDefaults?`，下发给两个弹窗。 |
| `packages/libs/editor-impl/src/map/components/dialogs/MapNewDialog.tsx` | 15 | 修改 | 新增 `IMapNewDialogProps.defaults?`，预填宽高。 |
| `packages/libs/editor-impl/src/map/components/dialogs/MapBatchNewDialog.tsx` | 15 | 修改 | 新增 `IMapBatchNewDialogProps.defaults?`，预填四个值。 |
| `packages/libs/editor-impl/src/map/__tests__/mapDialogs.test.tsx` | 15 | 修改 | 断言配置态与未配置态的弹窗默认值。 |
| `packages/apps/editor-dev/src/backend/mapFiles.ts` | 14 / 15 / 17 | 修改 | 新增 `IMapCapabilityOptions.defaultMapSize?`；`createNewRecord` 调用口径改变；提供 `findResourceTab` 注入。 |
| `packages/apps/editor-dev/src/backend/__tests__/mapFiles.test.ts` | 15 | 修改 | 断言宿主默认尺寸的透传与写盘。 |
| `packages/libs/editor-impl/src/global.css` | 16 | 新建 | 按钮禁选规则的唯一实体。 |
| `packages/libs/editor-impl/src/index.ts` | 16 | 修改 | 包根导入该样式，供 `editor` 应用加载。 |
| `packages/apps/editor-dev/src/main.tsx` | 16 / 17 | 修改 | 入口副作用导入 `@motajs/editor-impl`；注入 `findResourceTab` 能力。 |
| `packages/libs/editor-impl/src/__tests__/globalStyles.test.ts` | 16 | 新建 | 断言规则、两个加载点与排除项。 |
| `packages/libs/editor-impl/src/map/components/MapListRow.tsx` | 16 | 修改 | 如有需要只补语义 role，规则体仍在 `global.css`。 |
| `packages/libs/editor-impl/src/shared/fileBrowser/FileBrowser.tsx` | 16 | 修改 | 同上，只补语义 role。 |
| `packages/libs/editor-core/src/shell/types.ts` | 17 | 修改 | 新增 `IEditorResourceTabOwner` 与 `IShellSystem.findResourceTab`。 |
| `packages/libs/editor-core/src/shell/shellSystem.ts` | 17 | 修改 | 新增 `ShellSystem.findResourceTab`，复用既有归一与反查。 |
| `packages/libs/editor-core/src/shell/__tests__/shellPathDedupe.test.ts` | 17 | 修改 | 断言查询是只读、归一命中、无持有者返回 null。 |
| `packages/libs/editor-impl/src/explorer/types.ts` | 17 | 修改 | 新增 `IFileExplorerCapabilities.findResourceTab?`。 |
| `packages/libs/editor-impl/src/explorer/fileExplorerPanel.ts` | 17 | 修改 | 修改 `FileExplorerPanel.openWith`，跨类型时弹提示。 |
| `packages/libs/editor-impl/src/explorer/__tests__/explorerPanel.test.tsx` | 17 | 修改 | 断言跨类型提示、同类型静默、降级路径。 |
| `packages/apps/editor-dev/src/__tests__/devHostExplorer.test.tsx` | 17 | 修改 | 断言宿主注入、跨类型提示且不新开标签。 |
| `.planning/phases/04.4.1-uat/04.4.1-13-PLAN.md` | 18 | 修改 | 标记 `status: superseded`，指向 18。 |
| `.planning/phases/04.4.1-uat/04.4.1-18-PLAN.md` | 18 | 修改 | 取代 13 的收口计划。 |
| `.planning/phases/04.4.1-uat/04.4.1-18-SUMMARY.md` | 18 | 新建 | 全量验证与三组新人工验收清单。 |

---

## 确认清单

确认发生在 2026-11-09 的对话中，来源为「用户对话确认」；下表「用户结论」逐行为「确认」。

| 名称 | 所属节 | 用途 | 用户结论 |
|------|--------|------|----------|
| `IMapDefaultSize` | I | 宿主默认建图尺寸的接口 | 确认 |
| `IMapEditorCapabilities.defaultMapSize?` | I | 宿主注入默认尺寸的能力入口 | 确认 |
| `IMapCapabilityOptions.defaultMapSize?` | I | 演示宿主接收并透传默认尺寸 | 确认 |
| `MAP_DEFAULT_CELL_WIDTH` | I | 未配置时的默认格宽 32 | 确认 |
| `MAP_DEFAULT_CELL_HEIGHT` | I | 未配置时的默认格高 32 | 确认 |
| `IMapNewDialogProps.defaults?` | I | 单张新建弹窗预填宽高 | 确认 |
| `IMapBatchNewDialogProps.defaults?` | I | 批量新建弹窗预填四个值 | 确认 |
| `IMapPanelViewProps.mapDefaults?` | I | 面板把默认尺寸下发给弹窗 | 确认 |
| `createNewRecord` | I | 单张新建按默认值写格尺寸 | 确认 |
| `packages/libs/editor-impl/src/global.css` | J | 按钮禁选规则的唯一实体 | 确认 |
| `packages/libs/editor-impl/src/index.ts` | J | 包根导入该样式 | 确认 |
| `packages/apps/editor-dev/src/main.tsx` | J | 入口副作用导入同一份样式 | 确认 |
| `packages/libs/editor-impl/src/__tests__/globalStyles.test.ts` | J | 断言规则与两个加载点 | 确认 |
| `IEditorResourceTabOwner` | K | 持有路径的标签与面板类型 | 确认 |
| `IShellSystem.findResourceTab` | K | core 只读查询接口 | 确认 |
| `ShellSystem.findResourceTab` | K | 只读查询实现 | 确认 |
| `IFileExplorerCapabilities.findResourceTab?` | K | 资源管理器可选查询注入项 | 确认 |
| `formatOpenElsewhereMessage` | K | 统一生成跨面板提示文案 | 确认 |
| `FileExplorerPanel.openWith` | K | 跨类型打开时弹提示 | 确认 |
| `04.4.1-13-PLAN.md` | L | 标记 superseded | 确认 |
| `04.4.1-18-PLAN.md` | L | 取代 13 的收口计划 | 确认 |
| `04.4.1-18-SUMMARY.md` | L | 全量验证与新人工验收清单 | 确认 |
| `INTERFACE-NAME-FOLLOWUP-2.md` | L | 本批唯一名字来源 | 确认 |

---

本文状态为「已确认（2026-11-09，对话确认）」；15–18 引用名字时以本表为准。
