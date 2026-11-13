---
phase: "06"
slug: "event-editor"
status: approved
reviewed_at: "2026-11-13"
shadcn_initialized: false
preset: none
created: "2026-11-13"
---

# Phase 06 — UI Design Contract：事件编辑器

> 本文件是 Phase 6「事件编辑器」的视觉与交互契约。由 `gsd-ui-researcher` 从 `06-CONTEXT.md`、`06-DISCUSSION-LOG.md`、`REQUIREMENTS.md` 与现有 `editor-impl` 代码约定推导，供 `gsd-ui-checker`、`gsd-planner`、`gsd-executor` 使用。
>
> 范围：只做事件编辑器本身（CONTEXT D-14）。不改表格、不改地图、不替换旧 Blockly、不做运行时预览、不做语法诊断。

---

## Design System

| Property | Value |
|----------|-------|
| Tool | manual（无 shadcn；沿用项目既有 Ant Design 6.2.1） |
| Preset | not applicable |
| Component library | Ant Design 6.2.1（`antd`） |
| Icon library | 内联 SVG（16px，`currentColor`，`aria-hidden`）；不新增图标依赖 |
| Font | UI 继承宿主字体；代码 / 事件 id / 积木行使用系统等宽栈 |

**shadcn gate 结论（有意偏离自动初始化）：** 仓库没有 `components.json`，但本阶段约束明确禁止引入新的设计系统或更换 UI 库；项目既有组件库是 Ant Design 6.2.1，样式通过普通 CSS 文件 + `--editor-*` CSS 变量落地（`code.css`、`map.css`、`file-browser.css` 均为同一模式）。因此**不初始化 shadcn**，Registry Safety 门禁不适用。

**样式落点：**
- 新增 `packages/libs/editor-impl/src/event/event.css`；`package.json` 的 `sideEffects` 已覆盖 `./src/**/*.css`，直接 `import '../event.css'` 即可。
- 类名一律使用事件前缀（提案 `.eevent-`，见「Proposed Naming」），颜色**只读** `var(--editor-*, 字面量 fallback)`，不得写死浅色背景。
- `editor-impl` 不能依赖长格式编辑器 app 的样式；`--editor-*` 变量由宿主（dev host / 产品宿主）在 `:root` 或 `:root[data-editor-theme='dark']` 提供，fallback 取浅色值。

---

## Component Inventory

Enumerated by `node -e "const m=require('antd'); console.log(Object.keys(m).length)"`（在 `packages/libs/editor-impl` 下运行）— 75 top-level exports（组件 + 辅助） — antd@6.2.1 — 2026-11-13.

> 本表是**非穷尽**的已知可用子集，不是封闭白名单；`antd` 的 75 个顶层导出全部可用。执行器需要表外组件时应直接检查 `antd` 导出，而不是认为不可用。`Input.TextArea` 是 `Input` 的静态成员，不是独立的顶层导出。

| Component | Import path | Notes |
|-----------|-------------|-------|
| Button | `antd` | 工具栏、行操作、对话框按钮；统一 `size="small"` + `autoInsertSpace={false}` |
| Input | `antd` | 事件 id 内联输入、积木搜索、短文本参数 |
| Input.TextArea | `antd` | 中立结构文本视图、手写 JS 弹层；等宽字体由 CSS 控制 |
| InputNumber | `antd` | 数字参数；宽度 64px，失焦 / 回车提交 |
| Select | `antd` | 枚举参数、触发器、插入外部事件的事件选择 |
| Checkbox | `antd` | 布尔参数、多选类参数 |
| Segmented | `antd` | 视图切换（积木 / 中立结构 / 真实格式） |
| Popover | `antd` | 积木搜索弹层、手写 JS 弹层 |
| Modal | `antd` | 删除事件确认、切换事件三态确认 |
| Spin | `antd` | 列表 / 事件加载、保存中 |
| Tooltip | `antd` | 禁用原因、图标按钮说明 |
| Space | `antd` | 对话框页脚、紧凑按钮组（可选） |

**禁止事项：** 不新增 `@ant-design/icons` 依赖（`editor-impl/package.json` 当前没有它）；工具栏图标用内联 SVG。不引入 Tailwind、CSS-in-JS、PandaCSS 或任何新组件库。

---

## Spacing Scale

Declared values（4 的倍数）：

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | 参数标签与控件、图标与文字、行内微间距 |
| sm | 8px | 工具栏内边距、行内边距、侧栏内边距、弹层内边距 |
| md | 16px | 区块间距、缩进步长、空态内边距 |
| lg | 24px | 列表与编辑器分区、对话框内边距、图标按钮尺寸 |
| xl | 32px | 面板工具栏 / 视图条高度、状态块内边距 |
| 2xl | 48px | 大区块分隔（本阶段基本不用） |
| 3xl | 64px | 页面级间距（本阶段基本不用） |

**Spacing exceptions（间距值仍为 4 的倍数）：**
- 12px：文本视图 / 弹层内边距（不在 8 点阶梯内，但符合 4 的倍数）。
- 24px：积木行最小高度、图标按钮边长、事件列表行高度。
- 28px：带内联控件的积木行最小高度。
- 32px：面板工具栏、视图条、状态块局部高度。
- 16px：每一级缩进步长。
- 220–240px：事件列表侧栏宽度。
- 320px：积木搜索弹层宽度；420px：手写 JS 弹层与对话框宽度。

**非间距的描边宽度：** 1px 用于边框与缩进引导线，2px 用于选中左条与拖拽插入线；它们是描边而不是布局间距，不参与 4 的倍数规则。

---

## Typography

| Role | Size | Weight | Line Height |
|------|------|--------|-------------|
| Body | 13px | 400 | 1.5 |
| Label | 12px | 400 | 1.4 |
| Heading | 14px | 600 | 1.3 |
| Display | 16px | 600 | 1.2 |

**规则：**
- 只允许以上 4 个字号与 2 个字重（400 / 600）。不得引入 500、700 或 11px / 15px 等中间值。
- 积木名称使用 Body 字号 13px + 600；事件 id、积木类型 id、真实格式文本、手写 JS 使用 Body 字号 + 等宽栈。
- 对话框标题沿用 antd 默认 16px / 600；空态 / 状态块标题使用 Display 16px / 600。
- 正文行高 1.5；标题行高 1.2–1.3；积木行以固定行高（24px / 28px）为准，不再叠加 1.5 倍行高。
- UI 字体族继承宿主（`Roboto, "PingFang SC", "Microsoft YaHei", sans-serif`），面板根不设置新的字体族。
- 等宽栈固定为 `"SFMono-Regular", Consolas, monospace`，与 `code/components/CodePanelView.tsx` 的 `MONACO_FONT_FAMILY` 一致。

---

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `#f5f6f8`（`--editor-bg`） | 面板背景、文本视图外围、只读真实格式文本底色 |
| Secondary (30%) | `#ffffff`（`--editor-toolbar-bg` / `--editor-surface`） | 工具栏、事件列表侧栏、积木编辑器与可编辑文本视图表面 |
| Accent (10%) | `#1677ff`（字面量 fallback；宿主若扩展 `--editor-accent` 则优先读取）+ `#dbeafe`（`--editor-selected`） | 见下方「Accent reserved for」 |
| Destructive | `#cf1322` | 删除事件按钮、解析失败 / 读取失败文案、错误边框 |
| Warning（补充状态色） | `#d46b08` | 未知积木左条、未保存标记、非阻断提示 |
| Border / guide | `#d0d7de`（`--editor-border`）/ `#d8dee4`（`--editor-grid`） | 1px 边框、缩进引导线、分隔线 |
| Muted | `#656d76`（`--editor-muted`） | 参数标签、触发器副标题、禁用文案、事件 id 的次要说明 |

**Accent reserved for（仅限以下元素）：**
1. 事件列表 / 积木行的选中左侧 2px 竖条。
2. 拖拽插入指示线（2px）。
3. `:focus-visible` 焦点环（2px，`outline-offset: -2px`）。
4. 主按钮（`type="primary"`）与 `Segmented` 当前项指示。
5. 积木搜索命中关键字的高亮。
6. 事件列表当前项背景 `--editor-selected`（淡蓝，不是主强调色）。

**不得把 accent 用于：** 积木分类配色、普通正文、图标默认色、所有可交互元素的通用描边。

**深色主题：** 所有背景 / 前景 / 边框必须经 `--editor-*` 变量（fallback 为浅色值）；深色值由宿主在 `:root[data-editor-theme='dark']` 提供（见 `packages/apps/editor/src/css/editor.css`）。**例外：** 半透明 hover 覆盖层 `rgba(0,0,0,0.04)` 允许直接使用；若深色主题下不可见，执行器可改用宿主提供的 `--editor-hover`（若有）或 `rgba(255,255,255,0.06)`，但不得改动全局 token。`#cf1322` 与 `#d46b08` 作为状态色在两种主题下沿用既有做法；若对比度不足，执行器只能在事件 CSS 内用变量覆盖，不得改动全局 token。

**60 / 30 / 10 口径：** 面板大面积是 `--editor-bg` 与 `--editor-surface`；工具栏 / 侧栏是 `--editor-toolbar-bg`；accent 只出现在选中、拖拽、焦点、主按钮与搜索高亮，占比远低于 10%。不新增装饰性大色块。

---

## Layout Contract

### 专用面板（独立标签）

```text
┌────────────────────────────────────────────────────────────────────────┐
│ 事件编辑器 · custom-1   触发器 [进入地图 ▾]     未保存   [保存]          │ 32px 工具栏
├───────────────────┬────────────────────────────────────────────────────┤
│ 事件         [+]  │ [积木] [中立结构] [真实格式]        [搜索积木]      │ 32px 视图条
│ ─ 自定义          │ ┌────────────────────────────────────────────────┐ │
│ ▸ custom-1        │ │ ⠿ ▾ 显示文字   文本 [你好]                     │ │
│ ▸ custom-2        │ │ ⠿ ▾ 条件       表达式 [返回值 …]               │ │
│ ─ 内部            │ │      ⠿ 播放声音  素材 [bgm-1] [▶]              │ │
│ 🔒 @internal/x-y  │ │ ⠿ 插入外部事件 [custom-3]                      │ │
│                   │ └────────────────────────────────────────────────┘ │
└───────────────────┴────────────────────────────────────────────────────┘
```

- 面板根：`display:flex; flex-direction:column; width/height:100%; overflow:hidden`；`role="region"`、`aria-label="事件编辑器"`、`tabIndex={-1}`、`data-test-id="event-panel"`。
- 顶部工具栏：固定 32px，`padding: 0 8px`，`gap: 8px`，底边框 1px；左侧事件 id（等宽，单行省略，`title` 显示完整 id），中间触发器控件，右侧未保存标记与保存按钮。窄宽度时优先压缩 id，其次隐藏触发器标签文字，保存按钮永不换行。
- 主体：`display:flex; flex:1 1 auto; min-height:0; overflow:hidden`。
- 左侧事件列表侧栏：`flex: 0 0 220px; max-width: 240px; min-width: 200px`；右侧 1px 边框；内部为「头部 32px + 列表唯一滚动区」。
- 右侧主区：`display:flex; flex-direction:column; flex:1 1 auto; min-width:0; min-height:0; overflow:hidden`。
- 主区视图条：固定 32px，左侧 `Segmented`（积木 / 中立结构 / 真实格式），右侧「搜索积木」按钮（积木模式）或「复制」按钮（真实格式模式）；中立结构模式的「应用到积木 / 还原文本」放在视图条右侧。
- 内容区：三种视图各自占用剩余全部高度；**唯一滚动容器**是积木树 / 文本视图自身。面板根、工具栏、视图条一律 `overflow:hidden`。
- 通知行（可选）：24px 高，位于视图条与内容区之间，用于「未保存」「保存失败」「解析失败」等短提示；错误态用 Destructive，非错误态用 Muted。

### 可复用编辑组件（被其他面板内嵌）

- 组件只渲染「工具栏 + 视图条 + 内容区」，**不包含左侧事件列表**；事件列表、新建 / 删除、事件集读写归专用面板（CONTEXT D-09）。
- 组件不接触路径、不读文件、不导入宿主或引擎代码；事件集、转译器、积木注册表、交互能力全部经 props / 注入能力传入。
- 组件在容器内必须能独立工作：宽度小于 560px 时允许视图条换行，但积木树与文本视图仍保持单一滚动容器；不假设自己占满整个标签。

---

## Interaction Contract

### 1. 事件列表（专用面板）

- 头部：左侧「事件」Heading 14px / 600 + 右侧 `+` 新建按钮（24×24，`Tooltip="新建事件"`，`aria-label="新建事件"`，`data-test-id="event-create"`）。
- 分组：`自定义` 在前、`内部` 在后；分组标题 12px Muted，非粘性。空分组不渲染标题。
- 行：最小 28px，`padding: 0 8px`，`gap: 4px`；左侧可选 `🔒`（内部事件）或 `▸` 当前标记；事件 id 等宽 13px 单行省略（`title` 完整 id）；右侧触发器标签 12px Muted，单行省略。内部事件用自定义 `.eevent-tag`（Muted 背景 + 1px 边框 + 12px 文字），不使用 antd `Tag` 的默认彩色。
- 选中行：`background: var(--editor-selected)` + 左侧 2px accent 竖条；hover 行用 `rgba(0,0,0,0.04)`；`:focus-visible` 用 2px accent 焦点环。
- 删除：行 hover / focus / 选中时在行尾显示 24×24 垃圾桶按钮（`data-test-id="event-delete-{id}"`，`aria-label="删除事件"`）；内部事件显示锁图标且不可点（`title="内部事件不能删除。"`）。删除必须二次确认（Modal 420px，见 Copywriting）。
- 新建：点击 `+` 在列表顶部插入一行内联输入（antd `Input size="small"`，`aria-label="事件 id"`，`data-test-id="event-create-input"`），默认预填第一个未占用的 `event-{n}` 并全选；Enter 确认，Escape / 失焦取消。校验：非空、无空白、不以 `@internal` 开头、不与现有事件重复；错误用红色 12px 文案显示在该行下方，不关闭输入。
- 列表状态：加载中（`Spin` + 「正在加载事件…」）、读取失败（「事件列表读取失败」+ 重试按钮）、空列表（「还没有任何事件」+「点击上方的 + 新建第一个事件。」）、就绪。只有就绪态挂列表容器。
- 键盘：`↑` / `↓` 移动选中，`Enter` 打开，`Delete` 对作者事件触发删除确认。内部事件 `Delete` 无动作。

### 2. 事件选择与未保存保护

- 切换到另一个事件时若当前事件未保存：弹出三态 Modal（420px，视觉与共享 `PanelCloseDialog` 一致）：标题「有未保存的改动」，正文「当前事件还有未保存的改动。切换前要保存吗？」，按钮「取消 / 不保存切换 / 保存并切换」。
- 「保存并切换」：先保存；失败则停留在当前事件并显示错误，不切换；成功后才切换。
- 「不保存切换」：丢弃当前草稿并切换。
- 「取消」：关闭弹窗，保持当前事件与焦点。
- 删除当前事件时不再额外弹保存确认：删除确认本身就意味着丢弃；确认后直接删除并选中下一项（没有下一项则进入「尚未选择事件」空态）。
- 关闭标签：复用外壳的关闭三态（`onBeforeClose` + 共享 `PanelCloseDialog`），文案沿用「保存并关闭 / 不保存关闭 / 取消」；面板只提供 `isDirty` / `save` 语义，不自己画关闭弹窗。
- 视图切换（积木 / 中立结构 / 真实格式）不丢编辑；见第 5 节。

### 3. 顶部工具栏：事件 id、触发器、保存

- 事件 id：等宽 13px，单行省略，`title` 完整 id；不可重命名（id 归事件集 / 发起方）。
- 触发器：标签「触发器」12px Muted + antd `Select size="small"`，宽度 160–200px；选项来自注入的触发器清单（`{ id, label, description? }[]`），显示 label、写回 id。
  - 当前触发器不在清单中：显示 `(未知触发器) {原值}`，仍允许从清单重选。
  - 宿主未提供触发器清单：渲染只读文本（原值）+ `title="宿主未提供触发器清单，无法修改触发器。"`。
  - 内部事件：渲染只读标签 + 锁图标 + `title="内部事件的触发器不可修改。"`。
- 未保存标记：12px Warning 色文字「未保存」；保存中显示 `Spin size="small"` + 「正在保存…」；保存成功清除标记；保存失败用 Destructive 文字显示原因。
- 保存按钮：`Button type="primary" size="small"`，文案「保存」；禁用条件：没有未保存改动、正在保存、只读、结构文本存在未应用且非法的修改。禁用原因只放 `title`，不进入通知行。
- 主按钮的 `:focus-visible` 用 2px accent 焦点环。

### 4. 积木树（主编辑面）

#### 4.1 行与缩进

- 树容器：`role="tree"`，`aria-label="积木"`，`data-test-id="event-block-tree"`；唯一滚动容器，`padding: 8px 0`。空态节点使用 `data-test-id="event-block-tree-empty"`。
- 每一行：`role="treeitem"`、`aria-level={depth+1}`、`aria-selected`、容器块额外 `aria-expanded`；`min-height: 24px`（带内联控件时 28px），`padding-right: 8px`，`padding-left: depth * 16 + 8px`。
- 行内顺序：拖拽手柄（24×24，仅 hover / focus / 选中时可见，`cursor: grab`，`aria-label="拖动积木"`）→ 折叠箭头（容器块，16×16，`aria-label="折叠子块 / 展开子块"`）→ 积木名称（13px / 600）→ 参数区（`gap: 8px`）→ 行尾操作（添加子块 / 删除，24×24，选中或 hover 时显示，`aria-label` 分别为「添加子块」「删除积木」）。
- 缩进引导线：每一级在 `depth * 16 + 8px` 处画 1px `--editor-grid` 竖线，从父行底部延伸到子块结束；仅视觉引导，不拦截指针。
- 选中行：`background: var(--editor-selected)` + 左侧 2px accent 竖条；hover：`rgba(0,0,0,0.04)`；`:focus-visible`：2px accent 焦点环。
- 子块：直接渲染在父行下方，缩进 +16px；父行与子块之间不留额外间距（行高即间距）。
- 空 body：显示 24px 高的虚线按钮「添加子块」（`border: 1px dashed var(--editor-border)`，Muted 文字），点击打开积木搜索，插入位置限定为该 body 的末尾。
- 折叠：有子块的容器块可折叠；折叠后行尾显示 Muted 12px「已折叠 {n} 个子块」。默认展开。折叠状态只属于视图，不写进模型、不进撤销。
- 空树：内容区居中显示 Display「这个事件还没有积木」+ Label「点击「添加积木」插入第一块。」+ 一个「添加积木」按钮（`type="primary"`）。

#### 4.2 内联参数

- 每个参数由 12px Muted 标签 + 控件组成；参数之间 8px，标签与控件之间 4px。
- 布尔：16px antd `Checkbox`，常驻可见；勾选 / 取消即提交一次编辑（一次撤销）。
- 枚举：显示当前选项 label 的小按钮 + 下拉箭头；点击打开 antd `Select`（`size="small"`，`open` 受控），选中即提交。
- 数字：antd `InputNumber size="small"`，宽度 64px；失焦 / Enter 提交，Escape 还原；非有限值时保持输入并标红，不写模型。
- 短文本：默认显示只读 chip（13px，最大宽度 120px，单行省略，`title` 完整值）；单击变 antd `Input size="small"`，失焦 / Enter 提交，Escape 取消。空字符串提交为空字符串，不转成 `null`，除非 schema 明确允许空值。
- 长文本 / 手写 JS：显示 `代码` chip（等宽 12px + `{ }` 图标）；点击打开手写 JS 弹层（见 4.4）。chip 上显示首行文本，最大 160px，单行省略。
- 坐标交互：显示 `(x, y)` chip + 十字准星按钮（16×16 内联 SVG，`aria-label="选择坐标"`）；点击调用注入的选点能力；成功后写回绑定的 x / y 字段并提交一次编辑。能力缺失时按钮禁用，`title="宿主未提供选点能力。"`。
- 素材交互：显示当前素材 id / 名称 chip + 图片按钮（16×16 内联 SVG，`aria-label="选择素材"`）；点击调用注入的素材选择能力；多选结果用 `, ` 连接写回；能力缺失时禁用，`title="宿主未提供素材选择能力。"`。
- 参数标签优先用 schema 的 label；缺失时显示原始 key（等宽 12px）。内置块使用中文 label。

#### 4.3 拖拽重排与实时插入预览

- 只从拖拽手柄发起；指针按下时在树容器上 `setPointerCapture`，行本身保持原位、`opacity: 0.4`。
- 拖动中：
  - 垂直：按指针与各行中点的关系计算插入下标。
  - 水平：把指针 x 相对树左内边距按 16px 吸附，得到目标深度（0 到「插入点允许的最大深度」）；插入线的左偏移 = `目标深度 * 16 + 8px`。水平吸附是「缩进即结构」的直接反馈。
  - 插入线：2px accent 横线，绝对定位，不占行高；不合法落点（把父块拖进自己的子树）时线变 Muted，松开取消。
  - 实时预览：未拖动行用 `transform: translateY(±行高)` 让出空位，`transition: transform 120ms ease-out`；插入线随目标深度水平移动，同样 120ms。`prefers-reduced-motion: reduce` 时关闭位移动画，只保留插入线。
  - 自动滚动：指针进入滚动容器上下 24px 边缘时，每帧滚动 8px。
- 松开：把被拖行及其整个子树插入到目标下标 / 深度；原地或取消不写模型。每次成功拖动是一条撤销。
- 取消：Escape、`pointercancel`、松手在非法落点 → 行回到原位（120ms），插入线消失，不写模型。
- 键盘（焦点在拖拽手柄时）：
  - `↑` / `↓`：与上一个 / 下一个同级兄弟交换。
  - `Home` / `End`：移动到同级第一个 / 最后一个。
  - `Alt+→`：缩进为上一个兄弟的最后一个子块；`Alt+←`：提升一级（成为父块的下一个兄弟）。
  - 每次移动后用 `aria-live="polite"` 播报「已移动到第 {n} 项，第 {depth+1} 级」。
- 拖动中行尾的 `aria-describedby` 指向视觉隐藏说明：「正在拖动，使用上下方向键可移动，Escape 取消。」

#### 4.4 手写 JS 弹层（不透明叶子）

- 触发：`代码` chip、空返回值槽的「手写代码」按钮、或类型为 `expression` 且选择「手写代码」的槽位。
- 载体：antd `Popover`（点击触发，`placement="bottomLeft"`），宽度 420px，最大高度 60vh，`padding: 8px`；标题「编辑代码」Heading 14px / 600。
- 内容：antd `Input.TextArea`，等宽 13px / 1.5，`autoSize={{ minRows: 8, maxRows: 16 }}`，`placeholder="// 直接输入 JavaScript 代码"`；下方 12px Muted 提示「Ctrl+Enter 确定，Escape 取消」。
- 按钮：「取消」+「确定」（`type="primary"`）；`Ctrl/Cmd+Enter` 确定，`Escape` 取消。
- 内容只作为原始文本保存，不求值、不语法高亮、不反向解析回积木；空文本允许（表示空表达式），但 chip 显示「空代码」Muted 文案。
- 关闭弹层不自动提交；只有「确定」才写模型并标记脏。

#### 4.5 表达式 / 返回值槽

- 内置「返回值」块是容器块，固定显示名「返回值」；其 `value` 槽渲染为缩进 +16px 的子行。
- 槽内已有结构化表达式：渲染普通积木子树，父行参数区显示「返回值：」+ 子块名称的 Muted 摘要。
- 槽内是手写 JS：渲染为一行叶子，左侧 `{ }` 图标 + 首行代码（等宽 13px，单行省略）+ `代码` chip；点击打开 4.4 弹层。
- 空槽：渲染虚线容器，两个 24px 按钮「选择积木」与「手写代码」。前者打开积木搜索（只列可返回值块），后者打开 4.4 弹层。
- 手写 JS 叶子不再展开子块；若原始数据里同时有子块，以手写文本为准，子块在模型中被忽略（由转译器 / 解析层决定，UI 只显示文本）。

#### 4.6 未知积木兜底

- 未注册类型渲染为**单个只读叶子行**，不展开子块、不允许参数编辑、不允许添加子块。
- 视觉：左侧 2px Warning `#d46b08` 竖条；名称「未知积木」600 + 类型 id 等宽 Muted；下方或行内 Muted 12px「未注册，内容按原文保留。」。
- 参数摘要：把原始参数按 `key=value` JSON 字符串拼接成一行，最大 240px，单行省略，`title` 显示完整 JSON。
- 允许选中、拖动、删除；删除走统一撤销，可从撤销恢复原文。
- 不把未知积木标成 Destructive 红色；它是「保留原文」的 Warning 状态，不是错误。

### 5. 双视图：中立结构（可编辑）/ 真实格式（只读）

主区视图条使用 antd `Segmented size="small"`，三个选项：`积木` / `中立结构` / `真实格式`。默认 `积木`。三个选项共享同一个中立事件模型；D-02 的「双视图」指后两项文本视图，`积木` 是中立结构的结构化编辑面。

#### 5.1 中立结构（可编辑文本）

- 全高 antd `Input.TextArea`，等宽 13px / 1.5，`padding: 12px`，`background: var(--editor-surface)`，1px `--editor-border` 边框，4px 圆角；`resize: vertical` 可选，默认 `none`。
- 文本内容是中立结构的 JSON / JSON5 序列化（由事件子路径的纯函数决定）；打开该视图时从当前积木树序列化，不缓存旧文本。
- 视图条右侧两个按钮：「应用到积木」（`type="primary"`，`data-test-id="event-text-apply"`）与「还原文本」（`data-test-id="event-text-revert"`）。
- 「应用到积木」：解析成功 → 替换积木树、标记脏（内容有变化时）、切回积木视图；解析失败 → 顶部显示错误条（Destructive），保留文本，不替换树，按钮保持可用以便再次尝试。
- 「还原文本」：丢弃文本草稿，重新从当前积木树序列化。
- 主工具栏「保存」：若文本草稿有未应用修改，先执行「应用到积木」；解析失败则拒绝保存并显示错误。这样不会出现「文本改了但保存的是旧树」。
- 错误条文案见 Copywriting；错误条固定在文本视图顶部，不覆盖文本。
- 该视图下不显示拖拽 / 搜索 / 参数控件；只有文本编辑与两个按钮。

#### 5.2 真实格式（只读）

- 只读 `<pre>`，等宽 13px / 1.5，`padding: 12px`，`background: var(--editor-bg)`，1px 边框，`white-space: pre`，`tab-size: 2`，唯一滚动容器。
- 内容由「中立结构 → 真实格式」注入转译器生成；每次切换到该视图时重新生成，看到的就是会写入的内容（确定性）。
- 视图条右侧「复制」按钮（`Button size="small"`，`data-test-id="event-copy"`）：
  - 有复制能力：点击调用注入的 `copyText`；成功后按钮文案 2 秒内变「已复制」，然后恢复「复制」；失败时按钮文案变「复制失败」2 秒，并在通知行显示原因。
  - 无复制能力：按钮禁用，`title="宿主未提供复制能力。"`；**不得**回退到 `navigator.clipboard`（`coreModuleState.js` 在 `editor-impl/src` 内禁用 `navigator` 全局）。
- 转译失败：内容区显示状态块「无法生成真实格式文本」+ 原因 + 重试按钮；复制按钮禁用。

#### 5.3 视图切换与脏状态

- 从积木切到中立结构：序列化当前树；从积木切到真实格式：先确保树是最新的，再转译。
- 从中立结构切到积木 / 真实格式：若有未应用文本草稿，先按「保存」同样的规则尝试应用；失败则停留在中立结构并显示错误，不丢文本。
- 从真实格式切回：直接重算，无草稿。
- 视图选择只属于面板 / 组件会话状态，不持久化，不进撤销。

### 6. 积木搜索

- 入口：视图条的「搜索积木」按钮（积木模式）、空树「添加积木」按钮、容器块行尾 `+`、空 body「添加子块」、返回值槽「选择积木」。
- 载体：antd `Popover`（点击触发），宽度 320px，最大高度 360px，`padding: 8px`；顶部 antd `Input size="small"`，`autoFocus`，`placeholder="搜索积木…"`，`data-test-id="event-block-search-input"`。
- 结果：按分类分组（`流程` / `数据` / `调用` / `注释`，以及注入 pack 的分类）；每项显示积木名称（13px）、类型 id（12px 等宽 Muted）、分类（12px Muted）；匹配名称、类型 id、别名 / 关键字。
- 交互：`↑` / `↓` 移动高亮，`Enter` 插入，`Escape` 关闭；鼠标点击插入。命中关键字用 accent 高亮（仅文字背景，不改变整行颜色）。
- 空结果：「没有匹配的积木。」（12px Muted，居中，最小高度 96px）。
- 插入位置：
  - 从「搜索积木」/「添加积木」打开：插入到当前选中行之后、与选中行同深度；没有选中行时追加到根节点末尾。
  - 从容器块 `+` / 空 body「添加子块」打开：插入到该 body 末尾（作为子块）。
  - 从返回值槽「选择积木」打开：只列可返回值块，插入到该槽。
- 插入后选中新块，滚动到可见；一次插入是一条撤销。
- 插入的块使用 schema 默认参数；未提供的参数显示为空 chip（不是 `undefined` 文本）。

### 7. 内置通用控制块（UI 文案层）

事件子路径内置一套与引擎无关的通用块；UI 只负责标签与分类，具体 schema 归接口计划。

| 分类 | 建议块 | UI 标签 | 说明 |
|------|--------|---------|------|
| 流程 | 条件 | 条件 | 条件表达式 + 成立 / 否则两个 body |
| 流程 | 循环 | 循环 | 循环条件 + body |
| 流程 | 返回 | 返回值 | 一个 value 槽（结构化表达式或手写 JS） |
| 数据 | 变量 | 变量 | 变量名 + 可选初始值 |
| 数据 | 文本 | 文本 | 字符串字面量 |
| 调用 | 外部事件 | 插入外部事件 | 事件 id 选择（作者事件；可搜索） |
| 注释 | 注释 | 注释 | 单行 / 多行注释，Muted 斜体显示 |

- 分类只用于搜索分组与行的 Muted 后缀，**不使用分类色**。
- 「插入外部事件」的事件选择：antd `Select`（可搜索），选项显示 `id` + 触发器 label；内部事件是否可选由接口计划决定，UI 默认只列作者事件；无事件时显示「没有可插入的事件。」并禁用。
- 注释块渲染为 `// ` 前缀 + Muted 斜体文本；多行注释在行内显示首行，点击展开为 4.4 同款弹层（标题「编辑注释」）。
- 内置块与注入块走同一注册 / 搜索 / 行渲染路径；UI 不为内置块保留特殊 DOM 分支（除「返回值」的 value 槽与「注释」的展示样式）。

### 8. 撤销 / 重做、保存与错误

- 撤销 / 重做依赖外壳统一 `UndoSystem` 与既有快捷键（Ctrl/Cmd+Z、Ctrl/Cmd+Shift+Z、Ctrl+Y）；事件编辑器**不新增**工具栏撤销按钮，也不在面板内重新绑定全局快捷键。
- 可撤销：积木插入 / 删除 / 移动 / 参数修改、手写 JS 修改、结构文本「应用到积木」、触发器修改。
- 不可撤销：新建事件、删除事件、保存本身。删除事件走二次确认。
- 保存：显式保存；保存成功后把当前模型设为基线并清除「未保存」。保存失败保留脏状态并在通知行显示原因，不关闭面板。
- 解析 / 转译失败：只影响当前视图与保存，不破坏已加载的树；错误文案必须给出下一步（「修正后才能保存」「请稍后重试」「选择其他事件」）。

### 9. 空态、加载、错误、部分与溢出

- 面板级空态：未选择事件 →「尚未选择事件」+「在左侧选择一个事件，或点击上方的 + 创建。」；无任何事件 →「还没有任何事件」+「点击上方的 + 新建第一个事件。」。
- 事件加载：`Spin` +「正在读取事件…」；失败：「事件读取失败」+ 原因 + 重试。
- 积木树空态：见 4.1。
- 文本视图溢出：自身滚动，不撑破面板；超长单行在真实格式视图横向滚动，在中立结构视图由 `Input.TextArea` 自动换行。
- 长事件 id：所有位置单行省略 + `title`；不在行内换行。
- 大量积木（500+）：首版全部渲染，不虚拟化；滚动容器必须是单一元素。若实测卡顿，虚拟化作为后续优化，不改变本契约的行高 / 缩进 / 拖拽语义。
- 窄容器：小于 560px 时视图条允许换行；事件列表侧栏保持 200px 最小宽，不自动隐藏（隐藏 / 折叠入口作为后续增强）。

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| Primary CTA | 新建事件 |
| Empty state heading（未选事件） | 尚未选择事件 |
| Empty state body（未选事件） | 在左侧选择一个事件，或点击上方的 + 创建。 |
| Empty state heading（无事件） | 还没有任何事件 |
| Empty state body（无事件） | 点击上方的 + 新建第一个事件。 |
| Event list loading | 正在加载事件… |
| Event list error | 事件列表读取失败 |
| Event list retry | 重试 |
| Event loading | 正在读取事件… |
| Event error | 事件读取失败：{原因}。请稍后重试，或选择其他事件。 |
| Event save error | 保存失败：{原因}。修改仍保留在面板中。 |
| Unsaved marker | 未保存 |
| Saving | 正在保存… |
| Save button | 保存 |
| Destructive confirmation（删除事件） | 确定要删除事件「{id}」吗？删除后无法恢复。 |
| Destructive confirm button | 删除 |
| Delete cancel button | 取消 |
| Delete disabled（内部事件） | 内部事件不能删除。 |
| Create event placeholder | 事件 id |
| Create event empty error | 请输入事件 id。 |
| Create event internal error | 事件 id 不能以 @internal 开头。 |
| Create event duplicate error | 事件 id 已存在。 |
| Trigger label | 触发器 |
| Trigger internal hint | 内部事件的触发器不可修改。 |
| Trigger catalog missing | 宿主未提供触发器清单，无法修改触发器。 |
| Trigger unknown option | (未知触发器) {原值} |
| View toggle labels | 积木 / 中立结构 / 真实格式 |
| Block tree empty heading | 这个事件还没有积木 |
| Block tree empty body | 点击「添加积木」插入第一块。 |
| Add block button | 添加积木 |
| Add child button | 添加子块 |
| Collapse child blocks | 折叠子块 |
| Expand child blocks | 展开子块 |
| Collapsed count | 已折叠 {n} 个子块 |
| Block search placeholder | 搜索积木… |
| Block search empty | 没有匹配的积木。 |
| Block search shortcut hint | ↑↓ 选择，Enter 插入，Esc 关闭 |
| Unknown block label | 未知积木：{type} |
| Unknown block note | 未注册，内容按原文保留。 |
| Raw JS chip | 代码 |
| Raw JS empty chip | 空代码 |
| Raw JS popover title | 编辑代码 |
| Raw JS placeholder | // 直接输入 JavaScript 代码 |
| Raw JS hint | Ctrl+Enter 确定，Escape 取消 |
| Return value label | 返回值 |
| Return value choose block | 选择积木 |
| Return value write code | 手写代码 |
| Comment popover title | 编辑注释 |
| Text view apply | 应用到积木 |
| Text view revert | 还原文本 |
| Text parse error | 结构文本无法解析：{原因}。修正后才能应用到积木。 |
| Text apply success | 已应用到积木 |
| Real format copy | 复制 |
| Real format copied | 已复制 |
| Real format copy failed | 复制失败 |
| Real format copy unavailable | 宿主未提供复制能力。 |
| Real format translate error | 无法生成真实格式文本：{原因}。 |
| Real format retry | 重试 |
| Switch event dialog title | 有未保存的改动 |
| Switch event dialog body | 当前事件还有未保存的改动。切换前要保存吗？ |
| Switch event save | 保存并切换 |
| Switch event discard | 不保存切换 |
| Switch event cancel | 取消 |
| Drag hint（aria） | 正在拖动，使用上下方向键可移动，Escape 取消。 |
| Keyboard move announcement | 已移动到第 {n} 项，第 {depth+1} 级 |
| Trigger select placeholder | 选择触发器 |
| External event select placeholder | 选择要插入的事件 |
| External event empty | 没有可插入的事件。 |

---

## UI Considerations

> 由 post-verification 状态覆盖探针（`ui-consideration-probe.cjs`）生成。元素分类经用户确认补入列表 / 树 / 弹层 / 静态内容；59 项适用状态全部按现有 UI-SPEC 契约解析为 `resolved`（explicit）。非适用的项在结论里写明「不适用」及原因，不静默丢弃。

Applicable state considerations resolved: 59/59 (explicit)。

| Element | State | Resolution (explicit) |
|---------|-------|-----------------------|
| E1 专用面板 | loading | 事件读取中右侧内容区 `Spin` +「正在读取事件…」；左侧列表独立显示列表加载态；保存按钮禁用。§3、§9 |
| E2 事件列表 | loading | 「正在加载事件…」+ `Spin`；只有就绪态挂列表容器。§1、§9 |
| E3 积木树 | loading | 不单独加载；父级事件读取完成后才渲染树，读取期间由 E1 的加载态覆盖。§9 |
| E4 拖拽重排 | loading | 不适用：拖拽是瞬时交互，无异步加载态；拖动中只有 `opacity: 0.4`、插入线与位移预览。§4.3 |
| E5 内联参数 | loading | 不单独加载：参数随积木树一起渲染，父级事件读取态覆盖。§4.2 |
| E6 中立结构文本 | loading | 不单独加载：切换时同步序列化当前树，无异步加载态。§5.1 |
| E7 真实格式文本 | loading | 不适用：转译是同步纯函数，无加载态；失败走 error。§5.2 |
| E8 积木搜索 | loading | 不适用：本阶段搜索数据来自已注册 schema，同步可用。§6 |
| E9 手写 JS 弹层 | loading | 不适用：弹层即时打开，无加载态。§4.4 |
| E11 内置控制块 | loading | 不适用：与注入块同一注册表，随 schema 注册同步可用。§7 |
| E1 专用面板 | error | 事件读取失败：「事件读取失败：{原因}。请稍后重试，或选择其他事件。」+ 重试；保存失败：「保存失败：{原因}。修改仍保留在面板中。」§3、§9 |
| E2 事件列表 | error | 「事件列表读取失败」+ 重试。§1、§9 |
| E3 积木树 | error | 树本身不报错；父级事件读取 / 保存错误覆盖；未知块走 Warning 兜底，不标红。§4.6、§9 |
| E4 拖拽重排 | error | 不适用：非法落点不是错误——插入线变 Muted、松手取消、不写模型，无错误文案。§4.3 |
| E5 内联参数 | error | 数字非有限值保持输入并标红、不写模型；坐标 / 素材能力缺失时按钮禁用 + `title`；不弹错误。§4.2 |
| E6 中立结构文本 | error | 解析失败：顶部错误条「结构文本无法解析：{原因}。修正后才能应用到积木。」保留文本、不替换树；保存时解析失败拒绝保存。§5.1 |
| E7 真实格式文本 | error | 转译失败：状态块「无法生成真实格式文本：{原因}。」+ 重试，复制按钮禁用。§5.2 |
| E8 积木搜索 | error | 不适用：无远端请求；无匹配显示空结果。§6 |
| E9 手写 JS 弹层 | error | 不适用：内容只存原文、不求值、不解析，因此无语法错误态；空文本合法。§4.4 |
| E11 内置控制块 | error | 无单独错误态；「插入外部事件」无事件时显示「没有可插入的事件。」并禁用。§7 |
| E1 专用面板 | overflow | 根 / 工具栏 / 视图条 `overflow:hidden`；唯一滚动容器是内容区；窄于 560px 时视图条换行。§3、§9 |
| E2 事件列表 | overflow | 列表自身唯一滚动；事件 id 与触发器标签单行省略 + `title`。§1、§9 |
| E3 积木树 | overflow | 树是唯一滚动容器（`padding: 8px 0`）；长参数 chip 截断。§4.1、§4.2 |
| E7 真实格式文本 | overflow | 只读 `pre` 自身滚动，超长单行横向滚动，`tab-size: 2`。§5.2、§9 |
| E8 积木搜索 | overflow | Popover 最大高 360px，结果区滚动。§6 |
| E10 未知积木 | overflow | 参数摘要最大 240px、单行省略，`title` 显示完整 JSON。§4.6 |
| E11 内置控制块 | overflow | 注释与长参数按行渲染 / chip 截断；搜索分组滚动。§7 |
| E1 专用面板 | long-text | 事件 id 在所有位置单行省略 + `title`，不换行。§3、§9 |
| E3 积木树 | long-text | 短文本 chip 最大 120px；长文本 / 代码 chip 最大 160px；参数标签缺失时显示原始 key。§4.2 |
| E4 拖拽重排 | long-text | 不适用：无长文本；`aria-live` 播报固定短句。§4.3 |
| E5 内联参数 | long-text | 短文本 chip 120px、代码 chip 160px、数字 64px；Escape 还原。§4.2 |
| E6 中立结构文本 | long-text | `Input.TextArea` 自动换行、自身滚动，不撑破面板。§5.1、§9 |
| E7 真实格式文本 | long-text | `pre` 横向滚动，不换行。§5.2、§9 |
| E8 积木搜索 | long-text | 结果项名称 / 类型 id / 分类按行省略；空结果显示「没有匹配的积木。」§6 |
| E9 手写 JS 弹层 | long-text | `Input.TextArea autoSize` 8–16 行，超出滚动；空文本允许。§4.4 |
| E10 未知积木 | long-text | 类型 id 等宽省略；参数 JSON 240px 截断 + `title`。§4.6 |
| E11 内置控制块 | long-text | 注释显示首行、点击展开弹层；多行注释不撑破行。§7 |
| E2 事件列表 | empty | 「还没有任何事件」+「点击上方的 + 新建第一个事件。」§1、§9 |
| E3 积木树 | empty | 空树「这个事件还没有积木」+「点击「添加积木」插入第一块。」；空 body 显示虚线「添加子块」。§4.1 |
| E5 内联参数 | empty | 未提供参数显示空 chip（不是 `undefined` 文本）。§6 |
| E6 中立结构文本 | empty | 空事件序列化为空结构文本（合法），不设空态占位。§5.1 |
| E8 积木搜索 | empty | 「没有匹配的积木。」居中，最小高度 96px。§6 |
| E9 手写 JS 弹层 | empty | 空代码允许，chip 显示「空代码」。§4.4 |
| E11 内置控制块 | empty | 「插入外部事件」无事件时「没有可插入的事件。」并禁用。§7 |
| E2 事件列表 | populated | 分组「自定义」在前、「内部」在后；行最小 28px，显示事件 id + 触发器标签；内部事件有锁图标与 `.eevent-tag`。§1 |
| E3 积木树 | populated | 正常树按行渲染，缩进 16px / 级；选中 / hover / focus-visible 态；行尾操作按 hover / 选中显示。§4.1 |
| E8 积木搜索 | populated | 结果按 `流程 / 数据 / 调用 / 注释` 与注入 pack 分类分组；每项显示名称、类型 id、分类。§6 |
| E11 内置控制块 | populated | 内置块与注入块同一渲染路径；分类只用于搜索分组与 Muted 后缀，不使用分类色。§7 |
| E2 事件列表 | partial | 触发器缺失时显示 `(未知触发器) {原值}` 或只读；列表仍显示该行。§3 |
| E3 积木树 | partial | 未注册块按原文保留为未知积木叶子，不丢数据；参数缺失显示空 chip。§4.6、§6 |
| E5 内联参数 | partial | 参数标签缺失显示原始 key；schema 未提供默认值显示空 chip。§4.2、§6 |
| E6 中立结构文本 | partial | 结构文本可只含部分字段；应用后按现有模型替换，不自动补默认值。§5.1 |
| E8 积木搜索 | partial | 分类缺失时归入注入包分类或「其他」，仍可搜索与插入。§6、§7 |
| E9 手写 JS 弹层 | partial | 手写 JS 与结构化子块并存时以手写文本为准，子块在模型中被忽略；UI 只显示文本。§4.5 |
| E11 内置控制块 | partial | 依赖的注入能力缺失（触发器清单 / 复制 / 选点 / 素材）时降级为只读或禁用，并给出 `title`。§3、§5.2、§4.2 |
| E2 事件列表 | zero-one-many | 0：空列表文案；1：单行 + 分组标题；多：分组滚动，行高稳定 28px。§1、§9 |
| E3 积木树 | zero-one-many | 0：空树；1：单行；多：缩进树 + 单一滚动容器，首版不虚拟化。§4.1、§9 |
| E8 积木搜索 | zero-one-many | 0：空结果；1：单条；多：分组滚动，`↑` / `↓` 选择。§6 |
| E11 内置控制块 | zero-one-many | 0：无事件可插入时禁用；1 / 多：`Select` 可搜索，显示 id + 触发器 label。§7 |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | none | not required（未初始化 shadcn） |
| third-party | none | not applicable（本阶段不声明任何第三方 registry） |

本阶段不引入任何第三方 registry / block；无需 `shadcn view` 审查。

---

## Proposed Naming（待 `06-INTERFACE-NAME.md` 确认，未锁定）

> 按项目规则，所有类名、组件名、`data-test-id`、文件 / 方法 / 接口名必须在接口计划中登记并经用户确认。以下只是 UI 契约使用的**提案**，执行前以 `06-INTERFACE-NAME.md` 为准。

### CSS

- 文件：`packages/libs/editor-impl/src/event/event.css`
- 前缀：`.eevent-`（与 `.ecode-` / `.emap-` / `.etable-` / `.efb-` 同风格）
- 关键类名（提案）：`.eevent-panel`、`.eevent-toolbar`、`.eevent-side`、`.eevent-list`、`.eevent-list-row`、`.eevent-list-group`、`.eevent-main`、`.eevent-viewbar`、`.eevent-tree`、`.eevent-block-row`、`.eevent-block-param`、`.eevent-block-insert`、`.eevent-block-dragging`、`.eevent-block-unknown`、`.eevent-text`、`.eevent-text-readonly`、`.eevent-state`、`.eevent-notice`。

### Components（提案）

`EventPanel`、`EventPanelView`、`EventToolbar`、`EventList`、`EventListItem`、`EventCreateRow`、`EventEditor`、`EventEditorView`、`BlockTree`、`BlockRow`、`BlockParam`、`BlockSearchPopover`、`BlockCodePopover`、`EventTextView`、`EventStatusBlock`、`EventSwitchDialog`。

### `data-test-id`（提案）

`event-panel`、`event-toolbar`、`event-side`、`event-list`、`event-list-group-{custom|internal}`、`event-list-item-{id}`、`event-create`、`event-create-input`、`event-create-error`、`event-delete-{id}`、`event-delete-confirm`、`event-delete-cancel`、`event-empty`、`event-list-empty`、`event-list-loading`、`event-list-error`、`event-list-retry`、`event-loading`、`event-error`、`event-retry`、`event-trigger`、`event-trigger-readonly`、`event-unsaved`、`event-save`、`event-notice`、`event-view-toggle`、`event-block-search`、`event-block-search-input`、`event-block-search-item-{type}`、`event-block-search-empty`、`event-block-tree`、`event-block-tree-empty`、`event-block-row-{path}`、`event-block-drag-{path}`、`event-block-delete-{path}`、`event-block-add-child-{path}`、`event-block-toggle-{path}`、`event-block-param-{path}-{name}`、`event-block-unknown-{path}`、`event-code-popover`、`event-code-input`、`event-code-confirm`、`event-code-cancel`、`event-text-editor`、`event-text-apply`、`event-text-revert`、`event-text-error`、`event-real-text`、`event-copy`、`event-translate-error`、`event-translate-retry`、`event-switch-dialog`、`event-switch-save`、`event-switch-discard`、`event-switch-cancel`。

### Panel type / tab title（提案）

- Panel type id：`event-editor`。
- Panel name：`事件编辑器`。
- `getTitle()`：选中事件时为 `事件 {id}`，未选中时为 `事件编辑器`。
- Icon：内联 SVG（16px，堆叠方块 / 对话气泡），沿用 `codePanelType.ts` 的 `createElement('svg', ...)` 写法。

---

## Open Questions & Assumptions

> 以下条目不是已锁定决策；规划 / 执行时必须显式处理，不得静默忽略。

| # | 类型 | 内容 |
|---|------|------|
| A-01 | 假设 | 不初始化 shadcn；沿用 Ant Design 6.2.1 + `--editor-*` CSS 变量。若后续确实要换设计系统，属于独立阶段，不在 Phase 6 处理。 |
| A-02 | 已核实 | `editor-impl/package.json` 没有 `@ant-design/icons` 依赖；本阶段只用内联 SVG，不新增图标包。 |
| A-03 | 已核实 | `coreModuleState.js` 的 `BANNED_GLOBALS` 含 `navigator`、`document`、`fetch`；复制能力必须注入，不能用 `navigator.clipboard` 兜底。 |
| A-04 | 决定 | 文本视图用 antd `Input.TextArea` + `<pre>`，不在事件子路径加载 Monaco。Monaco 仍是 peer dependency，但事件编辑器不需要语法高亮 / 诊断（D-16 推迟诊断）。 |
| A-05 | 假设 | 拖拽用 Pointer Events + `setPointerCapture`（沿用 `MapListPage` 的既有做法），不用 HTML5 drag-and-drop；测试按 map 的做法派发 `MouseEvent('pointerdown')`。 |
| A-06 | 开放 | 作者新建事件的 id 生成规则：UI 预填 `event-{n}`，最终由接口计划决定是编辑器生成还是宿主注入；D-12 明确本阶段不做 id 生成器注入。 |
| A-07 | 假设 | 事件集不是文件资源；本阶段不做外部变化冲突弹窗，事件列表在切入面板 / 新建 / 删除后刷新。若宿主事件集会在面板背后变化，需要后续补冲突处理。 |
| A-08 | 开放 | 500+ 积木首版不虚拟化；若实测卡顿，虚拟化作为后续优化，不改变行高 / 缩进 / 拖拽契约。 |
| A-09 | 开放 | 事件列表在事件很多时是否需要筛选框；本阶段不做，列表自身滚动。 |
| A-10 | 开放 | 文本视图与外壳全局 Ctrl+Z 的冲突：首版依赖外壳撤销语义；若用户在 textarea 内期望原生撤销，需要后续在输入控件内放行快捷键。 |
| A-11 | 开放 | 窄容器（<560px）下事件列表侧栏是否折叠；本阶段保持最小 200px，不自动隐藏。 |
| A-12 | 假设 | 积木分类不使用颜色，只显示 Muted 后缀与搜索分组；避免引入第二套分类调色板。 |
| A-13 | 开放 | 「插入外部事件」是否允许选 `@internal` 事件：UI 默认只列作者事件，最终由接口计划 / 调用方决定。 |
| A-14 | 假设 | 内部事件允许编辑正文、禁止改触发器与删除（严格按 D-12 的措辞）。若实际语义应是内部事件完全只读，需要在接口计划中修订。 |
| A-15 | 开放 | 视图条采用三选项 `积木 / 中立结构 / 真实格式`，其中后两项是 D-02 的双视图、`积木` 是同一中立模型的结构化编辑面。若接口计划希望严格两态，可改为「积木 / 文本」两级切换，但两个文本视图的可编辑 / 只读语义必须保持不变。 |
| A-16 | 范围 | 本契约只包含基本的 `role` / `aria-*`、焦点环与拖拽手柄键盘重排；完整 WCAG、roving tabindex、type-ahead、触摸手势不在本阶段（CONTEXT 的未讨论项）。 |

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: FLAG（final pass 已统一无事件空态文案，未重新检查）
- [x] Dimension 2 Visuals: FLAG（final pass 已补图标按钮 aria-label，未重新检查）
- [x] Dimension 3 Color: FLAG（final pass 已修正 accent fallback 与 hover 例外，未重新检查）
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS
- [x] Dimension 7 Inventory Provenance: PASS

**Approval:** approved (2026-11-13) — 0 BLOCK；3 个 FLAG 在 final pass 处理，未重新检查。
