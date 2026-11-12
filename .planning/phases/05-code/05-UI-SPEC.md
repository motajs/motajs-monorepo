---
phase: "5"
slug: "code"
status: approved
shadcn_initialized: false
preset: none
created: "2026-11-10"
reviewed_at: "2026-11-10"
---

# Phase 5 — UI Design Contract / 代码编辑（Monaco 面板）

> 本文件是「代码编辑」能力的视觉与交互契约。由 gsd-ui-researcher 生成，gsd-ui-checker 校验。
>
> **范围。** 本契约只覆盖本阶段**新增的一个界面表面**：`editor-impl` 的代码编辑器面板，以及它内部两种模式
> （文件源模式 / 注入源模式）的布局、状态、工具栏、文案、焦点与测试标识。它同时规定该面板**接入**既有
> 共享组件（文件浏览器、关闭三态弹窗、外部变化冲突弹窗）时的可见形态，但**不重画**这些共享组件。
>
> **不重复的部分。** 外壳（菜单行 / 标签行 / 内容区）属 Phase 1；文件浏览器属 04.2；关闭三态与冲突弹窗属 04.2；
> 资源写缓冲（「正在等待保存，请勿关闭页面或浏览器」提示）属 04.3。本契约只约束本阶段**新增**的表面，
> 以及它**挂载**到这些既有能力上的形态。
>
> **命名提示（项目规则，MANDATORY）。** 本文出现的所有**新**代码标识——面板类型 id / 显示名、组件名、文件名、
> CSS 类名、props 名、接口成员名、`data-test-id`——都只是**工作名 / 提案**，**不是已锁定契约**。任何重要命名必须
> 先写入 `.planning/phases/05-code/INTERFACE-NAME.md` 并经用户确认，才可落进代码、计划或配置。本文锁定的是
> **角色、布局、视觉令牌、文案与交互结果**。方法引用一律写 `类名.方法名`，自由函数写裸名。
>
> **无新依赖。** 本阶段不新增任何 UI 库 / 图标库 / 样式方案：组件库仍是 `antd@6.2.1`（`editor-impl` 的
> peerDependency），样式仍是同目录普通 CSS + `--editor-*` 变量，图标只用**自包含内联 SVG（16px，
> `currentColor`）**。Monaco 直接复用 `@motajs/react-monaco-editor`（D-17），不自己再包一层。

---

## Design System

| 项 | 值 |
|----|----|
| Tool | none（无 shadcn —— 这是基于 antd 的库包 `@motajs/editor-impl`） |
| Preset | 不适用 |
| 组件库 | **antd 6.2.1** —— `packages/libs/editor-impl/package.json` 已声明为 `peerDependency`（catalog 固定） |
| 图标库 | **无** —— `editor-impl` 未声明 `@ant-design/icons` / `lucide-react`。本阶段需要的图形一律用内联 SVG 16×16 |
| 字体 | UI 继承宿主 `font-family`（面板与弹窗不自行声明）；**编辑器内容**用 `"SFMono-Regular", Consolas, monospace` |
| 代码编辑器 | **`@motajs/react-monaco-editor` 1.0.0**（`MonacoEditor` / `MonacoModelScope` / `formatMonacoDocument` / `monaco`），主题 `light-plus` / `dark-plus` 随 `document.documentElement.dataset.monacoTheme` 切换（D-17） |
| 样式层 | 同目录普通 CSS（`*.css`），`package.json` 的 `sideEffects: ["./src/**/*.css"]` 已保留新样式表，`src/global.d.ts` 已声明 `*.css` —— **无需配套工程改动** |

**为什么没有 shadcn（已裁定，非待定）。** `editor-impl` 是工作区库，peer 栈由里程碑约束固定（antd + editor-core +
pixi.js + react）；前序阶段已把样式锁定为「antd 组件 + 局部 CSS」，不引入 PandaCSS / Tailwind / 新运行时依赖。
本项目无 `components.json`，本轮**不再重复询问**该门禁。

**为什么不用 PandaCSS。** 编辑器应用 `packages/apps/editor` 用 PandaCSS，但 `editor-impl` 的既有能力
（表格 `etable-*`、地图 `emap-*`、资源管理器 `efx-*`、共享浏览器 `efb-*`、共享弹窗 `edlg-*`）全部是普通 CSS；
本阶段沿用同一套约定，**不引入第二套样式系统**。

---

## Component Inventory

Enumerated by `node -e "const m=require('antd'); console.log(Object.keys(m).length)"` — 75 个具名导出 — antd@6.2.1 — 2026-11-10.
Resolved by `node -p "require('antd/package.json').version"` — antd@6.2.1 — 2026-11-10.

> 上述命令均在 `packages/libs/editor-impl` 目录下执行（`antd` 从该包解析）。`@motajs/react-monaco-editor` 的解析版本为
> `1.0.0`（`node -p "require('./packages/libs/react-monaco-editor/package.json').version"`）。
>
> 下表是**非穷尽**的「本阶段会用到的组件」清单，**绝不是封闭白名单**。`antd` 导出的任何组件（75 个具名导出）都可使用；
> 清单之外查组件是**正常路径**，不是例外。`gsd-ui-checker` 仅在**缺失**上面这行 provenance 时报告为缺陷。

| 组件 | 引入路径 | 何时使用 |
|------|----------|----------|
| `Button` | `antd` | 工具栏的「保存」「格式化」「常用命令」「外观」；空态 / 错误态的「重试」 |
| `Dropdown` | `antd` | 「常用命令」下拉菜单（`menu={{ items, onClick }}`，与 `TableToolbar` / `MapToolbar` 同写法） |
| `Popover` | `antd` | 「外观」设置浮层（字号 + 加粗） |
| `InputNumber` | `antd` | 外观浮层内的字号输入（`min=10 max=32 precision=0`，宽度 80px） |
| `Checkbox` | `antd` | 外观浮层内的「字体加粗」 |
| `Spin` | `antd` | 文件读取中（`size="small"`）、保存中（跟随保存按钮 `loading`） |
| `Tooltip` | `antd` | 仅用于禁用按钮的原因揭示（`格式化` / `保存`）；有 `title` 属性优先的地方不重复加 |
| `Modal` | `antd` | **不新写**；关闭三态与外部变化冲突复用 `shared/panelDialogs` 的受控 `Modal` |
| `MonacoEditor` | `@motajs/react-monaco-editor` | 编辑器本体（唯一接受注入源模式的组件，D-01） |
| `formatMonacoDocument` / `monaco` | `@motajs/react-monaco-editor` | 「格式化」动作与 `Ctrl/Cmd+S` 命令注册、marker 读取 |

**复用的既有样式族（不新建）：**

| 样式族 | 位置 | 本阶段用途 |
|--------|------|-----------|
| `.efb-*` | `src/shared/fileBrowser/file-browser.css` | 文件源模式左栏的整棵浏览器（工具栏、面包屑、列表、四态），**原样复用，零改动** |
| `.edlg-*` / `.eimodal-footer` / `.eimodal-error` | `src/shared/panelDialogs/panel-dialogs.css`、`src/react/modal.css` | 关闭三态与冲突弹窗（原样复用） |
| `--editor-*` 变量 | 外壳 `shell.css` 的字面量 fallback | 面板所有着色（不设置主题） |

**图标注。** 本阶段只新增两个图形，均为**内联 SVG 16×16、`stroke="currentColor"`、`aria-hidden`**：齿轮（外观设置按钮）与
文档（面板类型图标，供空白标签的类型选择与资源管理器候选使用）。**不**新增图标库依赖；文件浏览器内部的行内图标沿用其现状（无）。

---

## Spacing Scale

声明值（**仅为 4 的倍数**）：

| 令牌 | 值 | 本阶段用途 |
|------|----|-----------|
| xs | 4px | 工具栏内元素间距的补充；面包屑分隔符两侧；通知行上下内边距 |
| sm | 8px | 工具栏左右内边距（`0 8px`）、工具栏元素间距（`gap: 8px`）、通知行左右内边距（`4px 8px`）、左栏内边距、弹窗页脚按钮间距 |
| md | 16px | 外观浮层内部块间距；空态标题与说明之间 |
| lg | 24px | 空态 / 错误态内容内边距（上下左右 24px） |
| xl | 32px | 面板工具栏行高、文件浏览器工具栏行高 |
| 2xl | 48px | 保留（本阶段未用） |
| 3xl | 64px | 保留（本阶段未用） |

**组件尺寸（均为 4 的倍数）：**

| 元素 | 尺寸 |
|------|------|
| 面板工具栏行高 | 32px（`flex: 0 0 32px`，与地图 / 表格 / 浏览器工具栏同高） |
| 通知行 | 最小高度 24px，`padding: 4px 8px`（按 4 的倍数取值，比同族 `.etable-notice` 略高） |
| 文件源模式左栏宽度 | `flex: 0 1 240px; min-width: 200px; max-width: 240px`（面板变窄时可收缩到 200px，**不换行、不折叠**） |
| 左栏内边距 | 8px（与资源管理器 `efx-body` 一致，避免 1px 外框贴边） |
| 文件浏览器行高 / 工具栏 | 28px / 32px（继承，**不改**） |
| 外观浮层宽度 | 200px；字号输入框宽度 80px（比旧编辑器略窄，按 4 的倍数取值） |
| Monaco 容器 | 由 flex 填满，`min-height: 0`（不写死像素） |
| 焦点环 | 2px 内描边（`outline-offset: -2px`，不改变布局） |

Exceptions: 无。本阶段**没有触摸表面**，所有控件沿用桌面紧凑密度；上表全部为 4 的倍数。

**尺寸行为（明确）：**

- **工具栏永不换行、永不变成两行。** 它是单行 flex；空间不足时只有**路径标签**收缩并省略（`flex: 1 1 auto; min-width: 0`），
  按钮保持完整宽度。这一点**故意区别于**地图工具栏（`.emap-toolbar-edit-row` 允许换行）。
- **左栏只收缩到 200px，不折叠成图标栏。** 面板宽度低于约 480px 时仍保持左右并排；超出可用宽度时由右栏（Monaco）
  继续收缩到 0，编辑器自身出现横向滚动，面板**不产生整页滚动**。
- **唯一滚动容器**：左栏的浏览器列表、Monaco 自己的编辑区。面板根、工具栏、通知行、左右栏容器一律 `overflow: hidden`。

---

## Typography

**恰好 4 个字号 / 2 个字重**。UI 字体族继承宿主（面板与弹窗不声明）。

| 角色 | 字号 | 字重 | 行高 | 用途 |
|------|------|------|------|------|
| Display | 16px | 600 | 1.2 | 关闭三态 / 外部变化冲突弹窗标题（antd `Modal` 标题，默认即 16/600） |
| Heading | 14px | 600 | 1.3 | 空态 / 错误态 / 文件已删除态的标题 |
| Body | 13px | 400 | 1.5 | 工具栏按钮文字、路径标签、通知行、文件浏览器行、弹窗正文 |
| Label | 12px | 400 | 1.4 | 「未保存」「片段编辑」「只读」标记；工具栏辅助文字；空态说明；错误提示 |

字重：正文 / 标签一律 **regular（400）**，标题一律 **semibold（600）**，无其它字重。

**编辑器内容字体（独立轴，不计入上面 4 个 UI 字号）：**

- 字体族固定 `"SFMono-Regular", Consolas, monospace`。
- 默认 **14px / 400**（沿用旧编辑器 `DEFAULT_FONT_SIZE = 14`）。
- 外观设置可在 **10–32 的整数**之间调字号，并可切换加粗（加粗时字重为 `bold`）；两个值只作用于 Monaco 内容。
- 该轴**不属于** UI 设计令牌，因此不违反「恰好 4 个字号 / 2 个字重」；实现不得把 10–32 中的任一值当成新的 UI 字号令牌。

文本行为（穷尽）：

- **路径标签**（文件源模式工具栏）：单行省略（`white-space: nowrap; overflow: hidden; text-overflow: ellipsis`），元素 `title` 为完整路径。
- **通知行**：单行省略，元素 `title` 为完整文本（错误原因过长时不撑高工具栏区）。
- **空态 / 错误态 / 删除态说明**：允许换行（`white-space: normal`），`overflow-wrap: anywhere`，居中。
- **弹窗正文**：允许换行；错误原因用 `overflow-wrap: anywhere` 防撑破弹窗（继承 `.edlg-text`）。
- 行号、当前行、选区等由 Monaco 主题决定，本契约不覆盖。

> 密度注：与表格 / 地图 / 素材 / 资源管理器一致地采用 **Body 13 / Label 12**，贴合现有编辑器的紧凑工具界面。

---

## Color

**浅色为本契约基准。** 新表面**复用外壳的 CSS 变量**（`--editor-*`），以字面量作 fallback 消费，因此主题与外壳自动一致。

| 角色 | 值 | 用途 |
|------|----|------|
| Dominant (60%) | `#ffffff`（`var(--editor-surface, #ffffff)`） | 面板表面（Monaco 之外）、文件浏览器列表底、弹窗正文底 |
| Secondary (30%) | `#f5f6f8`（`var(--editor-bg, #f5f6f8)`）+ `#ffffff`（`var(--editor-toolbar-bg, #ffffff)`） | 面板底衬、工具栏底色、左栏底衬、行悬停底（`rgba(0,0,0,0.04)`） |
| Accent (10%) | `#1677ff`（`var(--editor-accent, #1677ff)`） | **保留 —— 见下方清单** |
| Destructive | `#cf1322`（文字）+ antd `danger` 令牌（按钮） | **保留 —— 见下方清单** |

**Accent 保留给（穷尽）：**

1. 工具栏**「保存」**主按钮（`type="primary"`）—— 本阶段唯一的主按钮。
2. 所有可交互元素的 `:focus-visible` **2px 内描边**（工具栏按钮、文件浏览器行、弹窗按钮）。
3. 文件浏览器**当前目录段**的文字色（继承，不新设）。

Accent **绝不**用于：默认文字、分隔线、工具栏底色、通知行、普通按钮、错误提示、路径标签。

**Destructive 保留给（穷尽）：**

1. 通知行的**保存失败 / JSON 解析失败 / 格式化失败 / 切换被拒 / 文件已删除**文字（`#cf1322`）。
2. 关闭三态弹窗的**「不保存关闭」**按钮（antd `danger`，继承）。
3. 冲突弹窗的**「放弃我的改动并刷新」**按钮（antd `danger`，继承）。
4. 关闭三态弹窗内的**「保存失败：{原因}」**错误行（`#cf1322`，继承）。
5. 文件浏览器**错误行**文字（`#cf1322`，继承）。

Destructive **绝不**用于：普通行、路径标签、主按钮、未保存标记、工具栏按钮。

**支撑中性色（取自外壳令牌集）：**

| 令牌 | 值 | 用途 |
|------|----|------|
| `--editor-fg` | `#202124` | 工具栏按钮文字、路径标签、弹窗正文、空态标题 |
| `--editor-muted` | `#656d76` | 「未保存」标记、辅助说明、通知行的普通状态、空态说明 |
| `--editor-border` | `#d0d7de` | 工具栏下边框、左栏右分割线、文件浏览器外框 |
| `--editor-selected` | `#dbeafe` | 文件浏览器行悬停 / 候选行悬停（继承） |
| `--editor-surface` | `#ffffff` | 编辑器区与列表底 |
| `--editor-bg` | `#f5f6f8` | 面板底衬 |
| `--editor-toolbar-bg` | `#ffffff` | 工具栏与左栏底色 |

**Monaco 主题面（明确排除在 60/30/10 之外）：**

- Monaco 的编辑区背景、行号、当前行、选区、语法着色全部来自 `light-plus` / `dark-plus` 主题。
- 主题由宿主经代码面板能力 `ICodeEditorCapabilities.theme` 注入（**缺省浅色**），面板在初始化时调用封装库的 `setMonacoTheme` 应用一次；面板不读 DOM、不提供主题开关；封装库默认主题不改。
- 因此编辑器区的颜色**不参与**本面板的 60/30/10 配色统计；面板外壳（工具栏 / 左栏 / 通知行 / 空态）严格按上表着色。

**深色变体（宿主覆盖，与外壳同组，面板只读变量）：** `--editor-bg #242424`、`--editor-surface #303035`、
`--editor-toolbar-bg #2b2b30`、`--editor-fg #d4d4d4`、`--editor-muted #9da5b4`、`--editor-border #4b4b52`、
`--editor-selected #163a5f`。新表面**不设置主题**，只读取变量；行悬停的 `rgba(0,0,0,0.04)` 在深色下改为
`rgba(255,255,255,0.06)`（由宿主主题切换时一并覆盖）。

---

## Copywriting Contract

全部文案为**简体中文**，与现有编辑器一致。

| 元素 | 文案 |
|------|------|
| Primary CTA | **「保存」** —— 工具栏唯一主按钮（`type="primary"`）。文件行的点击本身就是「打开」，不额外加「打开」按钮。 |
| Empty state（文件源，未选文件） | **标题：**「尚未选择文件」**说明：**「在左侧文件列表中点击一个文件开始编辑。」 |
| Loading state（读取文件） | **「正在读取文件…」**（带 `Spin size="small"`） |
| Error state（读取文件失败） | **标题：**「文件读取失败」**说明：**「请稍后重试。」 + **「重试」** 按钮；失败原因放标题的 `title` 属性（不在正文里铺开） |
| Deleted state（文件被外部删除且无未保存改动） | **标题：**「文件已被删除」**说明：**「这个文件已不在项目中，请从左侧选择其他文件。」 |
| Destructive confirmation（关闭标签，两种模式共用） | 复用 04.2 定稿：**标题：**「有未保存的改动」**正文：**「当前面板还有未保存的改动。关闭前要保存吗？」**按钮：**「取消」·「不保存关闭」·「保存并关闭」 |
| Destructive confirmation（外部修改冲突，文件源模式） | 复用 04.2 定稿：**标题：**「文件已被外部修改」**正文：**「这个文件在编辑器之外被修改了，你还有未保存的改动。」/「刷新会丢弃你的改动；保留则下次保存会覆盖外部内容。」**按钮：**「放弃我的改动并刷新」·「保留我的改动，下次保存覆盖」 |

其余固定文案（声明以便实现时不被临时臆造）：

| 场景 | 文案 |
|------|------|
| 面板类型显示名（空白标签的类型选择 / 资源管理器候选） | **「代码编辑器」**（工作名） |
| 标签页名（文件源，已打开文件） | 当前文件**文件名**（basename，如 `item.ts`）；未打开文件时回退面板类型名 |
| 标签页名（注入源） | 调用方给出的 `title`（如 `item200`） |
| 工具栏按钮 | **「保存」·「格式化」·「常用命令」·「外观」** |
| 「常用命令」下拉菜单项 | **「注释当前行（Ctrl+/）」·「跳转到定义（Ctrl+B）」·「重命名符号（Ctrl+Q）」·「查找（Ctrl+F）」·「查找并替换（Ctrl+R）」·「折叠或展开块（Ctrl+D）」** |
| 外观浮层 | **「字号」** + 数字框；**「字体加粗」** checkbox |
| 外观按钮的可访问名 / `title` | **「编辑器外观设置」** |
| 未保存标记 | **「未保存」** |
| 通知行 · 保存中 | **「正在保存…」** |
| 通知行 · 保存成功 | **「已保存」** |
| 通知行 · 保存失败 | **「保存失败：{原因}」** |
| 通知行 · JSON 解析失败（拒绝保存） | **「JSON 解析失败，无法保存：{原因}」** |
| 通知行 · 格式化失败 | **「格式化失败：{原因}」** |
| 通知行 · 有改动时切换文件被拒 | **「当前文件有未保存的改动，请先保存后再切换文件。」** |
| 通知行 · 文件被删除 | **「这个文件已被删除，当前内容无法保存。」** |
| 格式化禁用原因（`title` / `Tooltip`） | **「纯文本无法格式化。」** |
| 注入源模式标记 | **「片段编辑」**（Label 12，muted） |
| 注入源只读标记（调用方未给 `onSave` 的防御情形） | **「只读」**（Label 12，muted） |
| 关闭弹窗保存中 | 主按钮文字变为 **「正在保存…」**（带 `Spin`，另两个按钮禁用）—— 继承 |
| 关闭弹窗保存失败 | 弹窗内错误行 **「保存失败：{原因}」**（弹窗保持打开、标签保持打开）—— 继承 |
| 注入源「取消」信号 | **无用户可见文案**：选「不保存关闭」后标签立即关闭，不弹 toast；取消信号只回调调用方 |

**文案语气：** 陈述结果、给出下一步；不使用感叹号堆叠；错误文案必须同时说明「发生了什么」与「可以怎么做」。所有路径、
文件名、面板名都以 React 文本节点渲染，**绝不** `dangerouslySetInnerHTML`（XSS 缓解）。

**菜单项快捷键说明：** 菜单项文字里的快捷键是**提示**，实际执行一律走 Monaco 的 action（`editor.action.*` / `actions.find`），
不自行实现编辑器命令。快捷键在 macOS 上同样以 `Ctrl` 显示（沿用旧编辑器的文案口径），不写 `Cmd`。

---

## 布局契约（两种模式）

> 面板根填满外壳内容区：`width: 100%; height: 100%; min-width: 0; min-height: 0; overflow: hidden`。
> **外壳已经提供标签栏，本面板内部不再画任何标签栏**（D-07：一个面板一次只开一个文件）。

### 共用结构（两种模式共有）

```
┌──────────────────────────────────────────────────────────────┐
│ 面板工具栏 32px                                               │
│ [保存] [格式化] [常用命令▾]  路径…         [未保存] [⚙ 外观]   │
├──────────────────────────────────────────────────────────────┤
│ 通知行 24px（常驻预留；空时占位，不占额外高度）                  │
├──────────────────────────────────────────────────────────────┤
│ 模式主体（文件源：左栏 + 编辑器；注入源：只有编辑器）            │
└──────────────────────────────────────────────────────────────┘
```

- 面板根类名提案 `.ecode-panel`；根元素 `role="region"`、`aria-label="代码编辑器"`、`tabIndex={-1}`（仅用于接住键盘快捷键，
  **不画**默认聚焦框：`:focus` / `:focus-visible { outline: none }`，与 `.emap-panel` 同口径）。
- 工具栏 `.ecode-toolbar`：`flex: 0 0 32px; height: 32px; padding: 0 8px; display: flex; align-items: center; gap: 8px;
  overflow: hidden; white-space: nowrap; border-bottom: 1px solid var(--editor-border);
  background: var(--editor-toolbar-bg);`
- 通知行 `.ecode-notice`：`flex: 0 0 auto; min-height: 24px; padding: 4px 8px; font-size: 12px; line-height: 1.4;
  color: var(--editor-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`。错误态追加
  `.ecode-notice-error { color: #cf1322 }`。**常驻预留**（无文案时也占 24px），避免保存提示出现 / 消失时编辑器跳动。
- 主体行 `.ecode-body`：`flex: 1 1 auto; display: flex; flex-direction: row; min-width: 0; min-height: 0; overflow: hidden;`。

### 文件源模式

```
┌──────────────────────────────────────────────────────────────┐
│ 工具栏 32px：[保存] [格式化] [常用命令▾]  content/item.ts …     │
├──────────────────────────────────────────────────────────────┤
│ 通知行 24px                                                   │
├───────────────────┬──────────────────────────────────────────┤
│ 左栏 240px（可到 200）│ Monaco（填满剩余宽度；自身滚动）           │
│  ┌───────────────┐│                                          │
│  │ 浏览器 32px 栏 ││                                          │
│  ├───────────────┤│                                          │
│  │ 单目录列表      ││                                          │
│  │ （唯一滚动区）  ││                                          │
│  └───────────────┘│                                          │
└───────────────────┴──────────────────────────────────────────┘
```

- 左栏 `.ecode-side`：`flex: 0 1 240px; min-width: 200px; max-width: 240px; display: flex; padding: 8px;
  border-right: 1px solid var(--editor-border); background: var(--editor-bg);`
  - 内部直接渲染共享 `FileBrowser`（`testIdPrefix` 提案 `code-browser`），**零改动**：它自带 32px 工具栏（面包屑 + 重载）、
    列表、四态（加载 / 空 / 错误 / 有内容）。
  - 左栏**不新增**任何按钮、搜索框、树形展开或右键菜单；导航形态就是「单目录 + 面包屑 + `..`」。
  - **目录切换时**：左栏内容替换，右栏当前文件**不变**（浏览与编辑相互独立）。
- 右栏 `.ecode-main`：`flex: 1 1 auto; display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden;`
  - 有文件：`.ecode-editor-surface { flex: 1 1 auto; min-height: 0; }` 内放 `MonacoEditor`（`style={{ width:'100%', height:'100%' }}`）。
  - 无文件 / 加载中 / 读取失败 / 已删除：右栏渲染对应的**居中状态块**（见下），编辑器**不挂载**。
- **初始目录**：项目根（空串 `''`），与资源管理器一致；打开器给出的目标文件不改变浏览器初始目录（浏览器恒从根开始，
  用户自己导航到文件所在目录）。这是一处默认取舍，见 §Open Questions Q5。
- **左栏与右栏之间不是可拖拽分隔条**：宽度固定 240px（可收缩到 200px），本阶段不做 resize handle。

### 注入源模式

```
┌──────────────────────────────────────────────────────────────┐
│ 工具栏 32px：[保存] [格式化] [常用命令▾]      [片段编辑] [⚙ 外观]│
├──────────────────────────────────────────────────────────────┤
│ 通知行 24px                                                   │
├──────────────────────────────────────────────────────────────┤
│ Monaco（填满整个主体；自身滚动）                                │
└──────────────────────────────────────────────────────────────┘
```

- **没有左栏、没有文件浏览器**（D-02）；主体行只有一个孩子。
- 工具栏的**路径标签位置改放模式标记**：有 `onSave` → 「片段编辑」；无 `onSave`（防御）→ 「只读」。
- 只读态：Monaco `readOnly: true`；「保存」「格式化」「常用命令」全部 `disabled`；外观设置仍可用。
- 注入源模式**只允许由其他面板打开**，不出现在空白标签的类型选择里；每次打开都**新开一个标签**（D-02 / D-10）。

### 右栏状态块（文件源，未挂载编辑器时）

统一结构：`.ecode-state`（`flex: 1 1 auto; display: flex; flex-direction: column; align-items: center;
justify-content: center; gap: 8px; padding: 24px; text-align: center; background: var(--editor-surface);`）。

| 状态 | 内容（上 → 下） |
|------|-----------------|
| 未选文件 | Heading **「尚未选择文件」** + Label **「在左侧文件列表中点击一个文件开始编辑。」**；无按钮 |
| 读取中 | `Spin size="small"` + Label **「正在读取文件…」** |
| 读取失败 | Heading **「文件读取失败」**（`title` = 失败原因）+ Label **「请稍后重试。」** + `Button size="small"` **「重试」** |
| 文件已删除 | Heading **「文件已被删除」** + Label **「这个文件已不在项目中，请从左侧选择其他文件。」**；无按钮（关闭标签即离开） |

---

## 工具栏契约

### 组成与顺序（文件源模式，左 → 右）

| # | 元素 | 形式 | 禁用条件 | `data-test-id`（提案） |
|---|------|------|----------|------------------------|
| 1 | **保存** | `Button type="primary" size="small" autoInsertSpace={false}`；保存中 `loading` + 文字「保存中…」 | 未保存为假 / 保存中 / 读取失败 / 未选文件 / 文件已删除 | `code-save` |
| 2 | **格式化** | `Button size="small"` | 无编辑器 / 纯文本语言 / 保存中 / 只读 | `code-format` |
| 3 | **常用命令** | `Button size="small"` 包 `Dropdown`（下箭头用内联 SVG 或 CSS 三角） | 无编辑器 / 只读 | `code-commands` |
| 4 | 路径标签 | `<span class="ecode-path">` Body 13/400，muted，单行省略，`title` = 完整路径 | ——（不交互） | `code-path` |
| 5 | 弹性占位 | `.ecode-toolbar-spacer { flex: 1 1 auto; min-width: 8px }` | —— | —— |
| 6 | **未保存** | `<span class="ecode-unsaved">` Label 12/400，muted | 仅在**脏**时渲染（保存中也保留） | `code-unsaved` |
| 7 | **外观** | `Button size="small"` + 内联 SVG 齿轮 16×16；`aria-label` / `title` =「编辑器外观设置」；包 `Popover`（`placement="bottomRight"`） | 始终可用 | `code-appearance` |

### 注入源模式的差异

- 去掉第 4 项（路径标签），把第 6 项位置放**模式标记**：`[片段编辑]`（或只读时 `[只读]`），Label 12/400，muted，`data-test-id="code-mode"`。
- 其余 1 / 2 / 3 / 5 / 7 项完全一致。

### 禁用态与原因揭示

- 禁用原因优先用 **`title` 属性**；需要更明确时用 `Tooltip` 包裹（`Tooltip` 的 `title` 与按钮 `title` 二选一，不重复）。
- 「保存」禁用时的 `title`：未脏 → **「没有需要保存的改动。」**；未选文件 → **「请先选择一个文件。」**；
  读取失败 / 已删除 / 只读 → 用对应状态的说明（复用上表文案）。禁用原因**不进入**通知行。
- 「格式化」禁用时的 `title`：纯文本 → **「纯文本无法格式化。」**；其余情况不给 `title`（无编辑器 / 保存中 / 只读是显然的）。

### 常用命令下拉菜单

- `Dropdown` 的 `trigger={['click']}`；`menu.items` 六项（见 Copywriting Contract），每项 `label` 用 `<span data-test-id="code-command-{key}">` 包住，
  `key` 提案：`comment` / `definition` / `rename` / `find` / `replace` / `fold`。
- 点击项后菜单关闭并执行对应 Monaco action；**不**在面板侧自行实现这些编辑逻辑。
- 禁用项（编辑器未就绪 / 只读）用菜单项自带的 `disabled`，**不隐藏**项（用户应能看到能力存在）。
- 菜单**不做**分组、不做搜索、不加图标（保持与 `TableToolbar` 的「更多」下拉同一视觉语言）。
- 旧的「打开 API 列表（Ctrl+O）」「打开在线插件列表（Ctrl+P）」**不属于本阶段**：新引擎项目是 TypeScript 源码树，没有那两项目标
  （D-03），且它们依赖旧引擎的文档 / 插件站点。契约明确**不含**这两项。

### 外观浮层

- `Popover` 内容宽度 200px，`display: grid; gap: 16px;`，两块：
  1. `<label>` **「字号」** + `InputNumber size="small" min={10} max={32} precision={0}`（宽度 80px）；
  2. `Checkbox` **「字体加粗」**。
- 两块都是**立即生效**（`onChange` 即更新 Monaco 的 `fontSize` / `fontWeight`），没有「应用」按钮。
- 字号取值越界 / 清空时保留上一个合法值（不写非法值给 Monaco）；非整数按四舍五入取整。
- 浮层关闭方式：点击外部 / Esc（antd `Popover` 默认行为）；**Esc 只关浮层，不关标签、不丢弃改动**。

---

## 状态总表（穷尽）

> 「脏」= 编辑器内容 ≠ 最近一次保存基线，**或**该路径在 04.3 写缓冲里仍有待写内容（`watchPendingChange` 的列表包含它）。
> 两个来源任一成立都显示「未保存」并启用保存。

| # | 状态 | 触发 | 可见呈现 | 保存按钮 | 未保存标记 |
|---|------|------|----------|----------|------------|
| 1 | **未选文件** | 文件源模式打开后尚未点文件；或打开参数无路径 | 左栏浏览器正常可导航；右栏「尚未选择文件」状态块；工具栏路径标签为空、格式化 / 常用命令禁用 | 禁用 | 不显示 |
| 2 | **读取中** | 点了文件 / 打开参数带路径，正在 `requestResource` | 右栏 `Spin` +「正在读取文件…」；左栏仍可导航；工具栏路径标签立即显示目标路径 | 禁用 | 不显示 |
| 3 | **读取失败** | 文件不存在或读取抛错 | 右栏「文件读取失败」+「重试」；路径标签保留（便于定位）；重试重新走状态 2 | 禁用 | 不显示 |
| 4 | **就绪 · 干净** | 文件已读入，内容 = 基线，缓冲里无该路径 | Monaco 可编辑，语法检查生效；通知行空白；路径标签显示完整路径 | 禁用 | 不显示 |
| 5 | **就绪 · 未保存** | 用户改动内容，或内容已写入缓冲尚未落盘 | 同上；通知行空白；工具栏右侧出现「未保存」 | **启用** | **显示** |
| 6 | **保存中** | 点保存 / `Ctrl+S` / 关闭三态点「保存并关闭」 | 保存按钮 `loading` +「保存中…」；格式化禁用；内容**仍可编辑**（保存用快照） | 禁用（loading） | 保留 |
| 7 | **保存成功** | 写缓冲接受 / `onSave` resolve | 通知行「已保存」；「未保存」消失；焦点回到 Monaco；**不关闭标签、不弹 toast** | 禁用（已干净） | 消失 |
| 8 | **保存失败** | 写缓冲 flush 失败 / `onSave` reject | 通知行红字「保存失败：{原因}」；内容保留、标签保持打开；「未保存」保留；按钮恢复可用 | 启用 | 保留 |
| 9 | **JSON 解析失败（拒绝保存）** | 语言为 `json` 且保存前解析失败（D-15） | 通知行红字「JSON 解析失败，无法保存：{原因}」；**不写入**、不改基线、不关标签；Monaco 的 marker 不作为门禁依据 | 启用 | 保留 |
| 10 | **外部修改 · 干净** | `onResourceChange` 报当前文件被修改，本地无脏改动 | **静默重读**并替换内容；保留光标 / 滚动位置（Monaco 视图状态）；不弹框、不弹 toast | 禁用 | 不显示 |
| 11 | **外部修改 · 有改动** | 同上，但本地脏 | 弹**外部变化冲突弹窗**（04.2 共享组件，默认文案）；两个选项都不关标签 | 保持可用（弹窗打开期间底层不可点，由遮罩承担） | 保留 |
| 12 | **文件被删除 · 干净** | `onResourceChange` 报删除，本地无脏改动 | 右栏切「文件已被删除」状态块（编辑器卸载）；左栏 `reloadToken` 递增，被删文件行消失 | 禁用 | 不显示 |
| 13 | **文件被删除 · 有改动** | 同上，但本地脏 | 弹**外部变化冲突弹窗**；选「放弃我的改动并刷新」→ 进入状态 12；选「保留我的改动，下次保存覆盖」→ 留在编辑器，保存时按原路径重建文件（见 Q3） | 保持可用 | 保留 |
| 14 | **注入源 · 草稿** | 调用方打开，给了内容与 `onSave` | 只有 Monaco + 工具栏；模式标记「片段编辑」；内容可编辑；**调用方的原文件在保存前不变**（草稿语义） | 脏时启用 | 脏时显示 |
| 15 | **注入源 · 只读** | 调用方未给 `onSave`（防御） | 模式标记「只读」；Monaco `readOnly`；保存 / 格式化 / 常用命令禁用；外观可用 | 禁用 | 不显示 |
| 16 | **注入源 · 保存** | 点保存 / `Ctrl+S` / 关闭三态「保存并关闭」 | 与状态 6 / 7 / 8 相同，只是落点是调用方的 `onSave`；失败保留内容并提示，**不关闭标签**（D-13） | 同 6–8 | 同 6–8 |
| 17 | **注入源 · 取消** | 关闭三态选「不保存关闭」 | 标签立即关闭；**回调调用方一个「已取消」信号**；无 toast、无二次确认；调用方自行决定后续（D-14） | —— | —— |
| 18 | **关闭三态弹窗** | 有脏改动时用户点标签 ✕（两种模式） | 复用 04.2 `PanelCloseDialog` 原样：标题 / 正文 / 三个按钮 / 保存中 / 保存失败行 | —— | —— |
| 19 | **文件已在别处打开** | 文件源模式点了另一个标签已持有的路径 | **不切换本面板内容**；调用 `context.focusResourceTab(path)`，成功则那个标签变为活动标签；无提示、无 toast（D-08） | 不变 | 不变 |
| 20 | **有改动时切换文件** | 文件源模式在脏状态下点了另一个文件 | **默认阻止切换**：右栏内容不变，通知行红字「当前文件有未保存的改动，请先保存后再切换文件。」；用户保存后可再点 | 仍可用 | 保持显示 |
| 21 | **纯文本文件** | 语言映射落到 `plaintext` | Monaco 只做纯文本；格式化按钮禁用并给「纯文本无法格式化。」；语法检查关（没有语言服务） | 正常可用 | 正常 |
| 22 | **TypeScript 语法错误** | `ts/tsx/js/jsx` 内容有语法错误 | Monaco 显示波浪线（语法检查开、语义检查关，D-18）；**保存不被阻止**（D-15）；不显示「错误数量」徽标 | **可用** | 按改动显示 |
| 23 | **注入源 · 片段语法错误** | 调用方给了包裹模板（D-20） | 只显示**落在片段范围内**的 marker；包裹部分（前缀 / 后缀）的错误不显示；不给包裹模板时只高亮、不报错 | 正常可用 | 按改动显示 |

**状态互斥与优先级（实现口径）：**

1. 读取失败 / 文件已删除 **优先于** 脏标记：这两种状态下编辑器卸载（或只读），保存禁用。
2. 保存中 **不阻塞** 编辑：用户继续输入仍算脏；保存成功只把「保存时快照」设为基线，之后的新改动继续显示「未保存」
   （与地图面板 `MapPanel.save` 的「快照即基线」同口径）。
3. 冲突弹窗打开时，`hasPendingConflict` 为真；状态 11 / 13 期间**不再**处理同一次外部变化（一次变化只处理一次）。
4. 通知行是**单一槽位**：同一时刻只显示一条；新的结果覆盖旧文案（不做堆叠、不做历史）。

---

## 文件源模式：打开、切换与外部变化

### 打开

- 打开参数带路径 → 进入状态 2，读取完成后进入 4。
- 打开参数不带路径（从空白标签的类型选择打开）→ 状态 1；左栏浏览器恒从项目根开始。
- 打开时**先**调用 `context.focusResourceTab(path)`（去重）：若为真，说明别的标签已持有该路径，外壳已发起切换；
  本面板**不**继续读取（避免两份编辑者，D-08 / 04.3 D-26）。若为假，才读取。
- 读取成功后立即 `context.reportResourcePaths([path])`，让外壳登记本标签持有该路径；换文件时用新路径**整份替换**登记；
  未选文件时上报空数组。

### 切换文件

- 点左栏文件行：
  - 若该路径**已在别的标签打开** → 见状态 19（跳转，不改本面板）。
  - 若本面板**干净** → 直接读取新文件并替换编辑区（状态 2 → 4）。
  - 若本面板**脏** → 状态 20（默认阻止 + 通知行提示）。
- 同一路径重复点击当前文件：**不重读**、不换模型、不重置光标（无可见变化）。
- 切换成功后：`reportResourcePaths` 更新登记；Monaco 模型切换保留每个模型的视图状态（`MonacoEditor` 自带
  `WeakMap<model, viewState>`），但**焦点必须回到编辑器**。

### 外部变化（`IEditorPanel.onResourceChange`）

- 变化路径 ≠ 当前文件 → 仅让左栏浏览器 `reloadToken++`（被删文件行消失 / 新文件出现），**不碰编辑器**。
- 变化路径 = 当前文件：
  - 无脏改动 → 状态 10（静默重读，保留视图状态）。
  - 有脏改动 → 状态 11（冲突弹窗）。「放弃我的改动并刷新」→ 丢弃草稿、重读；「保留我的改动，下次保存覆盖」→
    保持草稿，把基线更新为外部内容，使下次保存覆盖它。
  - 删除 → 状态 12 / 13。
- **自写回声**：自己保存产生的变化不得触发重读 / 冲突（由资源层 50ms 合并通知与回声抑制承担，本面板只按「内容未变」跳过）。

### 关闭与丢弃

- 点标签 ✕ 且脏 → 04.2 关闭三态。三态的落点：
  - `保存并关闭` → 走本面板保存；成功才 `PanelCloseChoice.Save`；失败弹窗内显示「保存失败：{原因}」并保持打开。
  - `不保存关闭` → 文件源：`context.discardPendingResource(path)` 清掉该路径待写内容，再返回 `PanelCloseChoice.Discard`；
    注入源：同样返回 `Discard`，并由面板**回调调用方的取消信号**。
  - `取消` → `PanelCloseChoice.Cancel`，标签与内容都不变。
- 切走标签（`onSwitchOut`）→ 04.3 的写盘触发点；本面板不弹框、不询问，失败只在通知行提示（不抛给外壳）。

---

## 注入源模式契约（可见部分）

> 这里只锁定**用户看得见**的部分；请求字段名 / 回调签名 / 「已取消」信号的具体形状属命名与接口计划（见 §待确认命名）。

### 可见输入

| 输入 | 可见结果 |
|------|----------|
| 标题（`title`） | 标签页名 |
| 内容（初始字符串） | Monaco 初始内容；若无包裹模板，只做高亮 |
| 语言（可选，缺省按扩展名 / 默认映射） | 决定高亮与语法检查；也决定保存前的结构化门禁（`json`） |
| 包裹模板（可选，前缀 / 后缀 / 完整模板） | 语法检查在「前缀 + 片段 + 后缀」拼好的文本上运行，**只显示落在片段范围内的错误** |
| `onSave`（可选，防御） | 提供 → 保存调用它，面板显示保存中 / 成功 / 失败；未提供 → 只读态 |

### 保存流程（可见）

1. 用户点「保存」/ `Ctrl+S` → 若语言为 `json`：先解析；失败 → 状态 9，**不调用** `onSave`。
2. 解析通过 → 按钮进入 `loading` +「保存中…」，通知行「正在保存…」。
3. `onSave` resolve → 通知行「已保存」，基线更新为当前内容，「未保存」消失，焦点回到 Monaco。
4. `onSave` reject → 通知行红字「保存失败：{原因}」；内容保留、标签保持打开（D-13）。

### 成功 / 取消回流（调用方视角，无面板 UI）

- 保存成功：调用方拿到最新文本（或面板通知调用方刷新其源），标签**不自动关闭**（用户可以继续编辑）。
- 「不保存关闭」：面板回调「已取消」信号，标签关闭；**不**再调用 `onSave`。
- 本阶段**不**规定调用方如何拼回原文件（D-05：归属与拼回由调用方负责，面板不解析文件结构）。

---

## 语法检查与保存门禁（可见结果）

| 项 | 契约 |
|----|------|
| JavaScript / TypeScript | 打开**语法**检查、关闭**语义**检查与建议诊断（`noSyntaxValidation: false`、`noSemanticValidation: true`、`noSuggestionDiagnostics: true`，D-18）；波浪线来自 Monaco，不由面板手绘 |
| JSON / JSONC | 语言用 `json` 且**允许注释**（`allowComments: true`，尾逗号按 JSONC 容忍）；marker 只做提示，**保存门禁是解析**，不是 marker |
| 纯文本 | 无语法检查、无波浪线、「格式化」禁用 |
| 语言映射（内置默认，宿主可补 / 覆盖） | `ts / tsx → typescript`、`js / jsx → javascript`、`json / jsonc → json`，其余 `plaintext`（D-19） |
| 保存门禁 | **只有**语言为 `json` 的文件在解析失败时拒绝保存（D-15）；TypeScript 有语法错误**照样保存** |
| 错误计数 UI | **没有**。不在工具栏 / 状态栏显示错误数量、不在通知行汇总 marker；用户直接看编辑器里的波浪线 |
| 注入源范围过滤 | 有包裹模板时，只显示落在片段行范围内的 marker；无模板时**不显示**任何 marker（只高亮，D-20） |
| TypeScript 类型错误 | **不显示**（D-16）；跨文件类型由作者的 `tsc` / VS Code 把关 |

---

## 键盘、焦点与无障碍

### 快捷键

| 按键 | 行为 | 备注 |
|------|------|------|
| `Ctrl/Cmd + S` | 保存当前内容 | 在**面板根元素的 `onKeyDown`** 上处理（`ctrlKey || metaKey` 且 `key === 's'`）；命中即 `preventDefault`。**不绑 `document` / `window`**（与 04.2 / `coreModuleState` 门禁口径一致），事件从 Monaco 的 textarea 冒泡到面板根即可命中 |
| `Esc` | 只关闭当前打开的浮层 / 下拉 / 弹窗 | 面板**不**在根上处理 Esc；**绝不**因 Esc 关闭标签或丢弃改动 |
| 其他 | 全部交给 Monaco | 不覆盖、不拦截；`Ctrl+Z` 等撤销/重做是 Monaco 模型级撤销，**不**进 04.3 的资源撤销 |

**`Ctrl+S` 的无操作情形：** 无可保存内容（未选文件 / 加载中 / 只读 / 已干净 / 保存中）时**静默无操作**，不弹提示。
**JSON 解析失败时**：`Ctrl+S` 与点保存表现一致（状态 9）。

### 焦点

| 时机 | 焦点落点 |
|------|----------|
| 面板打开（文件源，带路径） | 文件读入后，用 `window.setTimeout(..., 0)` 把焦点给 Monaco 的 textarea；同时恢复该文件的视图状态 |
| 面板打开（文件源，无路径） | 焦点落在面板根（`tabIndex={-1}`），用户可用 Tab 或鼠标进入浏览器 |
| 面板打开（注入源） | 立即聚焦 Monaco |
| 切换文件成功 | 聚焦 Monaco；光标回到该文件上次的位置（若没有则第 1 行第 1 列） |
| 保存成功 / 失败 | 焦点保持在 Monaco（通知行只更新文本，**不抢焦点**） |
| 关闭三态 / 冲突弹窗关闭 | antd `Modal` 负责把焦点还给触发元素；若触发元素已不在（如文件行消失），回落到面板根 |
| 点左栏文件行（被拒切换，状态 20） | 焦点保持在左栏被点的行（不跳到编辑器），通知行给出原因 |

### 无障碍

- 面板根：`role="region"` + `aria-label="代码编辑器"`；`tabIndex={-1}`；`:focus` / `:focus-visible` **不画**描边
  （与 `.emap-panel` 一致，避免出现无意义的整块聚焦框）。
- 工具栏所有按钮是真实 `button`（antd `Button`），都有可访问名：保存 =「保存」、格式化 =「格式化」、
  常用命令 =「常用命令」、外观 =「编辑器外观设置」；图标按钮（外观）用 `aria-label` + `title`。
- 「未保存」是纯文本标记，不加 `aria-live`（避免每次输入都播报）；保存结果在通知行播报：
  - 成功：「已保存」用 `role="status"` + `aria-live="polite"`；
  - 失败 / 解析失败：用 `role="alert"`（`aria-live="assertive"`）。
- 通知行在无文案时不渲染 `role`/`aria-live`，只保留高度占位（避免空播报）。
- 状态块（空 / 加载 / 错误 / 已删除）：标题是普通文本，`Spin` 带 `aria-busy` 的容器（`<div aria-busy="true">`）。
- 文件浏览器自身已满足键盘可达（原生 `button` 行、`aria-current="location"` 的当前段），本阶段**不修改**其无障碍行为。
- 所有路径 / 文件名经 React 文本节点渲染，不拼 `innerHTML`。

---

## Test ID Registry

> 约定：kebab-case；路径原样拼在末尾（含 `/` 与 `.`）。**下列所有 `code-*` / `code-browser` 均为提案（待确认命名）。**
> 括号内为复用自既有组件的 id，**不得改名**。

| 表面 | `data-test-id` | 说明 |
|------|----------------|------|
| 面板根 | `code-panel` | 根元素（`role="region"`） |
| 工具栏 | `code-toolbar` | 32px 工具栏 |
| 工具栏 | `code-save` | 保存按钮 |
| 工具栏 | `code-format` | 格式化按钮 |
| 工具栏 | `code-commands` | 常用命令触发按钮 |
| 常用命令 | `code-command-{key}` | 菜单项（`comment` / `definition` / `rename` / `find` / `replace` / `fold`），落在 `label` 节点上 |
| 工具栏 | `code-path` | 路径标签（`title` = 完整路径） |
| 工具栏 | `code-mode` | 注入源的模式标记（「片段编辑」/「只读」） |
| 工具栏 | `code-unsaved` | 「未保存」标记 |
| 工具栏 | `code-appearance` | 外观设置触发按钮 |
| 外观浮层 | `code-font-size` | 字号输入框 |
| 外观浮层 | `code-font-bold` | 「字体加粗」checkbox |
| 通知行 | `code-notice` | 通知行容器；错误态加 `data-state="error"` |
| 主体 | `code-body` | 左右栏容器 |
| 左栏 | `code-side` | 文件浏览器容器 |
| 左栏 | `code-browser` | `FileBrowser` 根（`testIdPrefix="code-browser"`） |
| 左栏 | `code-browser-toolbar` / `code-browser-current` / `code-browser-crumb-root` / `code-browser-crumb-{path}` / `code-browser-reload` / `code-browser-up` / `code-browser-entry-{path}` / `code-browser-loading` / `code-browser-empty` / `code-browser-error` / `code-browser-retry` | 浏览器内部 id（由 `testIdPrefix` 生成，**形状不变**） |
| 右栏 | `code-editor` | Monaco 容器（挂载时把 `data-test-id` 写到 Monaco 的 DOM 节点） |
| 右栏 | `code-editor-input` | Monaco 的 textarea（挂载时设置，供键盘 / 输入测试） |
| 右栏 | `code-empty` / `code-empty-title` | 未选文件状态块 |
| 右栏 | `code-loading` | 读取中状态块 |
| 右栏 | `code-error` / `code-error-retry` | 读取失败状态块与「重试」 |
| 右栏 | `code-deleted` | 文件已删除状态块 |
| 关闭弹窗 | `panel-close-dialog` / `-save` / `-discard` / `-cancel` / `-error` | **复用既有，不改名** |
| 冲突弹窗 | `panel-conflict-dialog` / `-discard` / `-keep` | **复用既有，不改名** |

**退役的既有 id（本阶段删除可见表面）：** `dev-code-editor` / `dev-code-editor-confirm` / `dev-code-editor-cancel` /
`dev-code-editor-text`（开发宿主的 antd 文本框实现，D-22 退役）。它们**不应**在新面板里复用；对应端到端断言要迁移到
`code-panel` / `code-editor` 等新 id。

---

## Styling Approach（已裁定）

**决定：antd 组件 + 同目录普通 CSS + `@motajs/react-monaco-editor`**（沿用 Phase 2 / 03 / 04 / 04.2 结论）。

| 新增文件（提案名） | 内容 |
|--------------------|------|
| `src/code/code.css` | `.ecode-*`（面板根、工具栏、通知行、左右栏、状态块） |
| `src/code/CodePanel.tsx` / `src/code/CodePanelView.tsx` | 面板数据层与视图（工作名） |
| `src/code/codePanelType.ts` | 面板类型工厂（`createCodePanelType(capabilities)`，照 `createMapPanelType` 的形状） |
| `src/code/index.ts` | `./code` 子路径的桶文件（`package.json` 已声明，目标文件尚不存在） |
| `src/code/types.ts` | 本域接口（视图状态、打开参数、注入源请求） |

- **复用**：`shared/fileBrowser`（`efb-*`）、`shared/panelDialogs`（`edlg-*` + `eimodal-footer/error`）、
  `react-modal` 的页脚 / 错误样式、`--editor-*` 变量。
- **新增**：CSS 类名前缀 `.ecode-`、`data-test-id` 前缀 `code-`、浏览器 `testIdPrefix="code-browser"`。
- 无新增依赖；`package.json` 的 `sideEffects` 已覆盖 `./src/**/*.css`；`src/global.d.ts` 已声明 `*.css`，普通
  `import './code.css'` 可通过 `tsc -b`。
- 面板只通过 `--editor-*` 变量（含字面量 fallback）着色，**不设置主题**。
- 组件写法遵循项目规则：函数组件 + 显式返回类型；**不用** `import type`；**禁止**内联对象类型（props 用 `interface`）；
  `const enum` + 数字 + 大驼峰成员；不写文件头注释；模块无副作用。

### Monaco 选项（可见结果，按此实现）

| 选项 | 值 | 理由 |
|------|----|------|
| `automaticLayout` | `true` | 面板随外壳尺寸变化 |
| `fontFamily` | `"SFMono-Regular", Consolas, monospace` | 与旧编辑器一致 |
| `fontSize` | 外观设置值，缺省 14 | 10–32 整数 |
| `fontWeight` | 加粗时 `'bold'`，否则 `'normal'` | —— |
| `lineNumbers` | `'on'` | —— |
| `minimap.enabled` | `false` | 编辑器面板空间有限，与旧编辑器一致 |
| `wordWrap` | `'on'` | 片段 / jsonc 行较长 |
| `scrollBeyondLastLine` | `false` | —— |
| `semanticHighlighting.enabled` | `true` | 保留语义着色（与语法检查开关无关） |
| `readOnly` | 注入源只读态为 `true`，其余 `false` | —— |

主题不在此列：由宿主通过 `document.documentElement.dataset.monacoTheme` 与 `setMonacoTheme` 控制。

---

## UI Considerations

> 本阶段新表面的 UI 元素 / 状态覆盖（probe 交叉核对）。plan-phase 将每条「✅ 覆盖」提升为 `must_haves.truths` 的纯字符串，
> 每条「🧪 兜底」提升为 `{ statement, verification: backstop }`；不适用的探测项记录原因（不静默丢弃）。空态 / 错误态的
> **文案**见上方 `## Copywriting Contract`，此处只记状态覆盖并**引用**该表，不重复文案。

适用状态考虑已解决：**25 覆盖（23 显式，2 兜底），7 不适用（记录原因），2 未决（见 §Open Questions）**。

> **探针记录（2026-11-10）。** `ui-consideration-probe.cjs` 对 9 个表面（工具栏 / 通知行 / 文件源右栏 / 文件源左栏 /
> 常用命令下拉 / 外观浮层 / 关闭三态弹窗 / 冲突弹窗 / 注入源编辑器区）的运行结果为 **9 个全部 `unclassified`、
> resolved 0**。原因是该探针按英文关键词（form / list / menu / media…）匹配，本文为中文，一个 cue 都没命中——
> 属分类器语言限制，不是界面缺状态。随后由编排器人工核对分类（nav+action / static-content / media /
> list-collection / menu / form），逐项与下表对应，确认无遗漏；用户已确认「保留现有表，补记探针结果」。
> 下表为最终状态覆盖记录。

| 类别 | 元素 | 状态 | 解决 / 原因 |
|------|------|------|-------------|
| empty | 编辑器区（media / static-content） | ✅ 覆盖 | 未选文件时渲染「尚未选择文件」状态块，左栏浏览器仍可导航；不是空白框。 |
| loading | 编辑器区（media / static-content） | ✅ 覆盖 | 读取文件显示 `Spin` +「正在读取文件…」；左栏不被冻结。 |
| error | 编辑器区（media / static-content） | ✅ 覆盖 | 读取失败显示「文件读取失败」+「请稍后重试。」+「重试」。 |
| populated | 编辑器区（media / static-content） | ✅ 覆盖 | 有文件时挂载 Monaco，填满右栏；工具栏保存 / 格式化 / 常用命令可用性按状态表。 |
| partial | 编辑器区（media / static-content） | — 不适用 | 文件读取是原子的（成功 = 全份内容）；不存在「部分内容」态。 |
| overflow | 编辑器区（media / static-content） | ✅ 覆盖 | Monaco 自身滚动；面板根与主体行 `overflow: hidden`，不产生整页滚动。 |
| long-text | 编辑器区（media / static-content） | ✅ 覆盖 | 长行由 Monaco 横向滚动 / `wordWrap: on` 折行；面板不额外截断代码。 |
| zero-one-many | 编辑器区（media / static-content） | ✅ 覆盖 | 一个面板**恒为 0 或 1 个文件**（D-07）；不存在多文档并排。 |
| empty | 文件源左栏（list-collection） | ✅ 覆盖 | 复用浏览器空态「该目录下没有文件」。 |
| loading | 文件源左栏（list-collection） | ✅ 覆盖 | 复用浏览器「正在读取目录…」，面包屑可用。 |
| error | 文件源左栏（list-collection） | ✅ 覆盖 | 复用浏览器「目录读取失败，请稍后重试。」+「重试」。 |
| overflow | 文件源左栏（list-collection） | ✅ 覆盖 | 浏览器列表自身滚动；左栏固定宽度不撑高面板。 |
| long-text | 文件源左栏（list-collection） | ✅ 覆盖 | 行名单行省略 + `title`（继承浏览器行为）。 |
| long-text | 工具栏路径标签（static-content） | ✅ 覆盖 | 单行省略 + `title` 完整路径；按钮永不因路径变长而换行。 |
| overflow | 工具栏（nav） | ✅ 覆盖 | 工具栏单行、`overflow: hidden`；空间不足时只有路径标签收缩。 |
| long-text | 通知行（static-content） | ✅ 覆盖 | 单行省略 + `title` 完整文本；行高固定 24px、不撑高面板。 |
| loading | 通知行（static-content） | ✅ 覆盖 | 保存中显示「正在保存…」；保存按钮同时 `loading`。 |
| error | 通知行（static-content） | ✅ 覆盖 | 保存失败 / JSON 解析失败 / 格式化失败 / 切换被拒 / 文件已删除均以红字呈现（引用文案表）。 |
| loading | 保存按钮（action） | ✅ 覆盖 | `loading` +「保存中…」；期间禁用，其余工具栏保持可见。 |
| error | 保存按钮（action） | ✅ 覆盖 | 失败恢复可用，错误落在通知行；标签不关闭。 |
| long-text | 关闭三态弹窗（form） | 🧪 兜底 | 失败原因过长时换行显示（`overflow-wrap: anywhere`），不撑破 420px 弹窗（继承 04.2）。 |
| long-text | 冲突弹窗（form） | ✅ 覆盖 | 正文两段可换行；路径不进入该弹窗正文。 |
| empty | 冲突弹窗（form） | — 不适用 | 只在「有脏改动 + 外部内容确实变化 / 被删」时出现。 |
| loading | 冲突弹窗（form） | — 不适用 | 弹窗出现前已完成内容比较；用户选择是同步动作。 |
| error | 冲突弹窗（form） | 🧪 兜底 | 读取外部内容失败时不弹本框，改在通知行提示「读取外部改动失败，已保留你的改动」（沿用 04.2 口径）。 |
| empty | 常用命令下拉（menu） | — 不适用 | 菜单项固定 6 项，永远非空（禁用项仍渲染）。 |
| long-text | 常用命令下拉（menu） | ✅ 覆盖 | 菜单项单行；过窄时 antd 菜单自身省略（不改文案）。 |
| zero-one-many | 文件源左栏（list-collection） | ✅ 覆盖 | 0 → 空态；1 与多 → 同一行列表，行高 / 间距不变（中文无单复数）。 |
| long-text | 外观浮层（form） | ✅ 覆盖 | 两个控件固定宽度（200px 浮层）；数值越界回退上一合法值，不显示错误块。 |
| empty | 外观浮层（form） | — 不适用 | 两个控件恒存在，不存在空态。 |
| error | 外观浮层（form） | — 不适用 | 输入非法时静默回退，不弹错误。 |
| loading | 外观浮层（form） | — 不适用 | 纯本地状态，无异步。 |
| zero-one-many | 注入源模式（form / static-content） | ✅ 覆盖 | 恒为 1 份草稿；没有文件列表、没有多文档。 |
| partial | 注入源模式（form / static-content） | ✅ 覆盖 | 草稿在保存前**不落到调用方**（「片段编辑」标记即表达这一点）；保存后才生效。 |

**未决项（见 §Open Questions）：** ①脏状态下切换文件的最终处置（Q1）；②删除文件时「保留我的改动」是否允许按原路径重建（Q3）。

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | none | not applicable —— antd 式库包已否决 shadcn |
| third-party | none | not applicable |

未声明任何第三方注册表，故**不适用**注册表审查门禁。

---

## 范围外（本契约明确不含）

以下内容**不在本阶段**，如要实现须另立契约与决策：

- **面板内多标签 / 多文件并排**（D-07）：一个面板一次只开一个文件，点另一个文件就替换当前编辑区。
- **预览按钮 / 状态栏预览**（D-21）：属事件能力（Phase 6）。
- **TypeScript 语言服务 / 类型诊断 / 补全 / 跨文件跳转**（D-16）：本阶段只有高亮 + 语法检查。
- **VS Code 集成 UI / 「在 VS Code 打开」按钮 / 双向同步 / 服务端 TS 服务**：已作为方案 B / C 记在延后项，本阶段只预留接口、不给任何界面。
- **浏览器内工程级 TS 语言服务**（把依赖 `.d.ts` 与 `tsconfig` 快照塞进 worker）：延后项，明确不做。
- **「默认在 VS Code 打开」checkbox**：依赖服务端可用性检测，纯浏览器做不到。
- **项目树 / 搜索框 / 文件创建 / 重命名 / 删除 / 拖拽 / 右键菜单 / 多选**：左栏只有共享浏览器的「单目录 + 面包屑」。
- **可拖拽的左右分栏**：本阶段左栏固定 240px（可收缩到 200px），不做 resize handle。
- **主题开关 / 配色设置**：Monaco 主题只跟随宿主，面板不提供开关。
- **错误数量徽标 / 问题列表 / 通知堆叠**：通知行单槽位，不汇总 marker。
- **`src/types` 目录与本阶段设计无关**（D-03 明确排除）。
- **调用方如何把片段拼回原文件**（D-05）：属调用方；面板只负责文本编辑与保存回调。

---

## 待确认命名（项目规则：确认后才可落盘）

> 下列全部为**提案**。规划阶段必须先写 `.planning/phases/05-code/INTERFACE-NAME.md` 并经用户确认。

| 类别 | 提案 | 备注 |
|------|------|------|
| 面板类型 | `id: 'code'`、`name: '代码编辑器'`、内联 SVG 文档图标 | 显示名会出现在空白标签的类型选择与资源管理器候选里 |
| CSS 前缀 | `.ecode-`（`ecode-panel` / `ecode-toolbar` / `ecode-notice` / `ecode-body` / `ecode-side` / `ecode-main` / `ecode-state` / `ecode-path` / `ecode-unsaved` / `ecode-toolbar-spacer` / `ecode-notice-error` / `ecode-editor-surface`） | 与 `emap-*` / `efx-*` / `efb-*` / `etable-*` / `edlg-*` 同族 |
| 测试前缀 | `code-`（见 §Test ID Registry）；浏览器 `testIdPrefix="code-browser"` | 全部待确认 |
| 组件 / 文件 | `CodePanel` / `CodePanelView` / `createCodePanelType` / `code.css` / `src/code/index.ts` / `src/code/types.ts` | 工作名 |
| 接口成员 | 注入源请求（标题 / 内容 / 语言 / 包裹模板 / `onSave` / 取消信号）的字段名与回调签名 | 见 §Open Questions Q4 |
| 视图状态 | 是否需要显式枚举（如 Empty / Loading / Error / Ready / Deleted / ReadOnly） | 若引入，枚举成员用大驼峰、`const enum` + 数字 |
| 类型 id | `CodePanelStatus`（若需要） | 与 `TablePanelStatus` / `MapPanelStatus` 同族 |

---

## Open Questions / Assumptions

> 下列细节 CONTEXT.md 与既有代码**没有**定义，本文给出**默认值**以便规划可执行；标注「需确认」的项应在
> `INTERFACE-NAME.md` / 规划阶段向用户确认，**不得**当成已锁定决策。

| # | 问题 | 本文默认 | 备选 / 影响 |
|---|------|----------|-------------|
| **Q1** | **脏状态下切换文件**（点左栏另一个文件）怎么办？ | **阻止切换**：内容不变，通知行红字「当前文件有未保存的改动，请先保存后再切换文件。」（保存后即可切）**已确认（2026-11-10，见 CONTEXT D-25）。** | ①复用关闭三态弹窗（需新增「保存并切换」文案与分支）；②切换前自动写入写缓冲（与 D-11「显式保存」冲突）。已否决 |
| **Q2** | **外观设置（字号 / 加粗）的作用范围** | **面板实例本地状态**，默认 14px / 不加粗；不写盘、不跨标签共享 | 由宿主注入共享设置（需要新的注入面与持久化）；或复用 04.3 之外的配置服务。**需确认** |
| **Q3** | **文件被外部删除但本地有改动**时，「保留我的改动」是否允许保存按原路径**重建文件** | **允许**：保留草稿，保存时按原路径写回（等效重建）；左栏在重读后会出现该文件行。**已确认（2026-11-10，见 CONTEXT D-26）。** | 禁止重建：删除即只读，保存禁用（更保守，但用户无法救回草稿）。已否决 |
| **Q4** | **注入源请求的形状**：字段名、`onSave` 的参数与返回、「已取消」信号怎么表达 | 留待规划 / 命名；本文只锁定可见结果（标签标题、语言、包裹模板、保存中 / 成功 / 失败、取消信号） | 属「the agent's Discretion」（CONTEXT D-… 已列出），但字段名仍需命名确认 |
| **Q5** | **左栏浏览器的初始目录**：项目根，还是打开文件所在目录 | **项目根**（与资源管理器一致；不因打开参数改变） | 打开文件所在目录（需要从路径推导目录并支持「从打开参数定位」）。**需确认** |
| **Q6** | **`json` / `jsonc` 的「结构化数据」判定与解析器** | 由注入的语言映射决定（语言 = `json`）；解析器建议复用 `shared/jsonc`（json5），以便 `.jsonc` 的注释与尾逗号不被误拒 | 若用严格 `JSON.parse`，`.jsonc` 的合法注释会被判失败。**规划阶段定**，本文只锁定「解析失败 → 状态 9」 |
| **Q7** | **文件浏览器是否显示「已在别处打开」的提示** | **不显示**：点已打开的路径直接跳转（D-08），无 toast | 行上加标记 / 点击时提示（都会新增可见表面） |
| **Q8** | **`Ctrl+S` 在非活动标签里是否生效** | 只在本面板根接住键盘事件，非活动标签收不到 | 绑定到 `window`（会与 04.3 / 门禁口径冲突，不建议） |

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS
- [x] Dimension 7 Inventory Provenance: PASS

**Approval:** approved (2026-11-10) — 3 non-blocking recommendations recorded by the checker:
统一「保存中…」/「正在保存…」措辞；Q1 / Q3 在规划阶段前正式定案；可选补一句主视觉锚点。

