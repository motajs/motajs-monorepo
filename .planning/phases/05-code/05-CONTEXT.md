# Phase 5: 代码编辑 - Context

**Gathered:** 2026-11-10
**Status:** Ready for planning

<domain>
## Phase Boundary

给编辑器补上「编辑代码」这一块能力，默认实现落在 `editor-impl` 的 `code` 子路径：

1. 一个**代码编辑器面板**，内部只有两块——**文件资源管理器**与 **Monaco**。
2. 面板支持两种模式：
   - **文件源模式**：传入一个文件路径，打开整份文件；本质是「读文件 → 交给注入源 → 保存时写回」的包装。
   - **注入源模式**：传入一段字符串并暴露 `onSave`，保存动作由调用方执行；这是最底层的模式，Monaco 只认它。注入源模式**只允许由其他面板打开**，不自己出现在面板类型选择里。
3. 该能力接入开发宿主，可手动验收「打开文件 → 编辑 → 保存 → 切换文件」，以及「从别的面板打开一个代码片段 → 修改 → 保存回原文件」。

**不在本阶段范围内**：浏览器内工程级 TypeScript 语言服务；服务端 TS 服务、VS Code 打开与双向同步（已作为方案 B / C 记录在延后项）；事件（Blockly）能力；「预览」按钮（属事件能力）；面板布局自定义。

</domain>

<decisions>
## Implementation Decisions

### 一、面板与两种模式

- **D-01:** 代码编辑器是**一个面板、两种模式**。文件资源管理器只在文件源模式出现；Monaco 只接受注入源模式。文件源模式 = 在注入源外面包一层「读文件 / 写文件」，注入源是最底层。 — **Reversibility:** costly —— 反过来拆成两个面板会牵动面板类型注册、所有注入源调用方与开发宿主接线。
- **D-02:** **注入源模式只允许由其他面板打开**，从空白标签的类型选择里看不到它；每次打开都**新开一个面板标签**，标签里只有 Monaco，没有文件资源管理器。
- **D-03:** 新引擎项目是一棵 **TypeScript 源码树**（`src/data` 下是插件 / 钩子 / 事件类，`src/client` 是渲染端，`src/content` 是 jsonc 内容；参考 `E:/github/template/src`，**`src/types` 除外**）。**没有 `.js` 文件，也没有 functions / plugins 这类键值对设计**；旧引擎的「数据文件里存 JS 字符串」思路不作为设计依据。 — **Reversibility:** costly —— 面板若以后要理解某种数据结构，会把引擎耦合带进 `editor-impl`。
- **D-04:** **面板本身不认识任何数据结构，全部由宿主提供**：哪些文件能打开、什么语言、片段属于哪里、怎么包裹，都由注入方给出。这是本阶段的核心边界。
- **D-05:** 代码片段可以被**单独拆出来编辑**：一个文件里可能并列多个可编辑单元（例如 `src/content/item.ts` 里的 `item200` / `item201`），其他面板只把其中一个片段交给注入源，改完由调用方拼回原文件。归属与拼回都由调用方负责，面板不解析文件结构。

### 二、文件源模式的导航与切换

- **D-06:** 文件资源管理器**复用 04.2 的共享文件浏览器**（单目录 + 面包屑，`editor-impl/src/shared/fileBrowser`），不新做一棵项目树。
- **D-07:** 一个代码面板**一次只开一个文件**，不做面板内多标签；点另一个文件就替换当前编辑区。
- **D-08:** 点到**已经在别的标签里打开**的文件时，**跳到那个已有标签**，不在当前面板再开一份。沿用 04.3 D-26 / D-28「一条路径任何时刻最多只有一个编辑者」。
- **D-09:** 代码面板**要作为资源管理器的候选**：用宿主注入的「可打开扩展名」集合判断能否打开，内置默认 `ts / tsx / js / jsx / json / jsonc`，宿主可补充或覆盖。多个候选时仍由用户选（04.2 既有行为）。
- **D-10:** 面板类型**不声明「复用标签」**（不做 `reuseTab`）：每次打开都新开标签，同一文件靠路径去重跳转。

### 三、保存与校验

- **D-11:** 两种模式都是**显式保存**：点保存或 `Ctrl+S` 才写；编辑过程中不自动保存。
- **D-12 [informational]:** （已被 D-24 取代，不再单独跟踪）文件源模式的保存**写入 04.3 的资源写缓冲**，随后由切标签 / 关标签 / 失焦 / 5 秒统一落盘；不在点击保存时强制立即写盘。
- **D-13:** 注入源模式的保存**调用调用方给出的 `onSave`**；`onSave` 返回前编辑器显示保存中，失败时保留内容并提示，不关闭标签。
- **D-14:** 关闭标签时两种模式都走 **04.2 的三态**（保存并关闭 / 不保存关闭 / 取消）。注入源模式选「不保存关闭」时，必须**回调调用方一个「已取消」信号**，避免调用方一直等待。 — **Reversibility:** reversible —— 可改回只允许「保存并关闭 / 取消」。
- **D-15:** 保存前**只拦结构化数据**：`json` / `jsonc` 解析失败时拒绝保存并提示；TypeScript 代码即使有语法错误也允许保存（与 VS Code 一致）。

### 四、Monaco 与语言能力

- **D-16:** 本阶段**不做 TypeScript 语言服务**，只做高亮 + 语法检查；跨文件类型错误由作者自己用 `tsc` / VS Code 把关。 — **Reversibility:** reversible —— 以后可通过注入语言能力再补。
- **D-17:** **直接依赖 `@motajs/react-monaco-editor`**（主题、中文、`MonacoModelScope`、跳转、格式化、工具函数都复用），不自己再包一层，也不把 Monaco 做成宿主注入。 — **Reversibility:** costly —— 改成宿主注入会改动包边界与所有宿主的接入契约。
- **D-18:** 该库默认关闭了 JS/TS 的语法与语义校验；代码面板要**重新打开语法校验、保持语义校验关闭**（`noSyntaxValidation: false`、`noSemanticValidation: true`），避免误报类型错误。
- **D-19:** 语言映射**内置默认 + 宿主可补**：`ts / tsx → typescript`、`js / jsx → javascript`、`json / jsonc → json`（允许注释），其余按纯文本。
- **D-20:** **注入源的语法检查由调用方提供「包裹方式」**（前缀 / 后缀 / 完整包裹模板）。编辑器拼好后再交给 Monaco 检查，并**只显示落在片段范围内的错误**；调用方不给包裹方式时，注入源只做高亮、不报错。
- **D-21:** 代码面板工具栏 = **保存 / 格式化 / 常用命令下拉 / 字号与加粗设置**。不做「确认 / 取消 / 应用」（由标签与三态关闭代替），不做「预览」（属事件能力，Phase 6）。

### 五、与既有能力的整合

- **D-22:** 旧的 `ICodeEditorOpener`（表格字段的文本弹窗）**并入注入源面板**：表格等面板的「在代码编辑器中打开」改为新开一个注入源标签。开发宿主里那个 antd 文本框实现退役。 — **Reversibility:** costly —— 需要改所有调用点与开发宿主适配器，且旧接口是对外能力。
- **D-23:** 注入源面板的「打开」沿用 04.2 的面板打开器模式：由**顶层注入能力**，能力包只导出面板类型对象，不自行装配进 core（ROADMAP 横切约束）。

### the agent's Discretion

- 所有新接口 / 类型 / 文件 / 方法 / 面板类型 id / `data-test-id` 的命名：先写入本阶段 `INTERFACE-NAME.md` 并经用户确认后才落盘（项目规矩）。
- 注入源打开请求的具体形状（字段名、`onSave` 的参数与返回）、「已取消」信号怎么表达。
- 文件资源管理器的起始目录、为空时的呈现、错误态呈现。
- 语法错误的具体呈现样式（波浪线颜色 / 错误计数位置）。
- 开发宿主的演示文件、注入源片段的演示入口。
- Monaco 在 jsdom 测试中的替身策略。

</decisions>

<canonical_refs>
## Canonical References

**下游 agent 在规划或实现前必须读这些。**

### 里程碑与需求

- `.planning/ROADMAP.md` §Phase 5 —— 目标与三条成功判据；§Cross-cutting Constraints —— 能力须接入开发宿主、能力包只导出面板类型对象。
- `.planning/REQUIREMENTS.md` —— `CODE-01`（用户可编辑代码 / Monaco）。
- `.planning/PROJECT.md` —— 引擎无关、core 不读文件、引擎相关数据经注册钩子注入。

### 新引擎结构（本阶段的设计依据）

- `E:/github/template/src` —— 新引擎项目结构；**排除 `src/types`**。
  - `E:/github/template/src/data/plugin/*` —— 数据端插件以类实现（`DataShopPlugin`、`list.ts` 汇总）。
  - `E:/github/template/src/data/hook/*` —— 钩子类。
  - `E:/github/template/src/data/event/*` —— 事件类与注册表（Phase 6 相关）。
  - `E:/github/template/src/client/*` —— 渲染端源码。
  - `E:/github/template/src/content/item.ts` —— 一个文件里并列多个效果（`item200` / `item201`），是「片段单独拆出来编辑」的真实例子。
  - `E:/github/template/src/content/*.jsonc` —— 内容配置；`jsonc` 解析与保存拦截的依据。

### 既有架构与契约（只读，本阶段不改）

- `packages/libs/editor-core/src/panel/types.ts` —— `IEditorPanel`（`onRequestClose` / `onDiscard` / `onSwitchOut` / `onResourceChange`）、`IEditorPanelType`（`canOpen` / `createOpenParam` / `reuseTab`）、`PanelCloseChoice`。
- `packages/libs/editor-core/src/resource/resourceSystem.ts` —— 写缓冲、`flushResource`、`discardPendingResource`、`watchPendingChange`。
- `.planning/phases/04.3-resource-write-buffer/04.3-CONTEXT.md` —— **D-01…D-08**（写缓冲与 flush 触发点）、**D-26 / D-28 / D-29**（一条路径一个编辑者）、**D-30 / D-31 / D-32 / D-33**（面板自报路径、复用标签）。
- `.planning/phases/04.2-panel-content-decoupling/04.2-CONTEXT.md` —— 面板 / 组件分层、关闭三态、外部变化冲突。
- `.planning/phases/04.4.1-uat/04.4.1-CONTEXT.md` —— D-01（多开但同一目标跳到已有标签）、D-09（范围边界）。

### 要复用与要替换的现有实现

- `packages/libs/editor-impl/src/react/capabilities.ts` —— `ICodeEditorOpener`（本阶段要并入注入源面板）、`ITablePanelOpener`（面板打开器模式参考）。
- `packages/libs/editor-impl/src/react/types.ts` —— `ICodeEditorOpenRequest`（现为 `title + content`，是注入源请求的起点）。
- `packages/libs/editor-impl/src/react/components/CapabilityProvider.tsx` —— 能力注入与 `codeEditor` 合成。
- `packages/apps/editor-dev/src/demo/devCodeEditor.tsx` —— 开发宿主现有的 antd 文本框实现（本阶段退役）。
- `packages/apps/editor-dev/src/__tests__/devHostCodeEditor.test.tsx` —— 既有端到端断言（迁移依据）。
- `packages/libs/editor-impl/src/shared/fileBrowser/` —— 共享文件浏览器（单目录 + 面包屑 + 四态）。
- `packages/libs/editor-impl/src/explorer/` —— 资源管理器面板与候选弹窗（`canOpen` 候选机制参考）。
- `packages/libs/editor-impl/src/map/mapPanelType.ts` —— 面板类型工厂 + `canOpen` / `createOpenParam` 的接法参考。
- `packages/libs/editor-impl/src/table/tablePanel.ts` —— 关闭三态、未保存来源、缓冲 flush 的现成做法。

### Monaco 封装库

- `packages/libs/react-monaco-editor/lib/index.ts` —— 导出面（`MonacoEditor`、`MonacoModelScope`、`formatMonacoDocument`、`revealMonacoPosition`、`monaco` 等）。
- `packages/libs/react-monaco-editor/lib/setup.ts` —— 主题、worker 装配、以及**默认关闭语法的校验**（本阶段要重新打开语法校验）。
- `packages/libs/react-monaco-editor/lib/languageScope.ts` —— `MonacoLanguageLibraryScope`、语义着色、格式化、markers。

### 旧编辑器（行为参照，不照搬结构）

- `packages/apps/editor/src/Workbench/CodeEditor/index.tsx` —— 旧代码编辑器：语言判定、格式化、语法检查、`Ctrl+S`、常用命令映射、外观设置。
- `packages/apps/editor/src/Workbench/CodeEditor/CodeEditorContext.tsx` —— 旧的「打开请求」形状（`contextId` / `initialValue` / `onConfirm` / `onCancel`）。
- `packages/apps/editor/src/Workbench/ScriptsWorkspace/index.tsx` —— 旧的多文档编辑工作区（**仅作行为参考**；其「函数 / 插件条目」模型在新引擎中不存在）。
- `packages/apps/editor/src/Workbench/ScriptsWorkspace/validation.ts` —— acorn 结构诊断与格式化（**旧引擎专用**，新引擎不沿用）。

### 门禁与工程约定

- `scripts/verify/coreBoundaries.js` —— core / impl 边界（含 `editor-impl/src/code` 的探针路径）。
- `scripts/verify/coreModuleState.js` —— 模块级状态限制。
- `scripts/verify/coreImportType.js` —— 禁止 `import type`。
- `packages/libs/editor-impl/package.json` —— 已声明 `./code` 子路径（目标文件尚不存在，本阶段创建）。

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets

- **共享文件浏览器**（`editor-impl/src/shared/fileBrowser`）：单目录 + 面包屑 + 四态 + 可换 test id 前缀，文件源模式的左侧直接用它。
- **面板类型工厂模式**（`map/mapPanelType.ts`）：`createXxxPanelType(capabilities)` 闭包注入能力、`Object.freeze`、`canOpen` / `createOpenParam` 齐备，代码面板照抄这个形状。
- **关闭三态与未保存来源**（`table/tablePanel.ts`、`shared/panelDialogs`）：现成的 `onRequestClose` / `onDiscard` / 「正在保存…」态。
- **写缓冲 API**（`editor-core` 资源层）：`flushResource` / `discardPendingResource` / `watchPendingChange`，文件源保存直接接。
- **Monaco 封装库**：模型作用域、主题、中文、跳转、格式化、markers 都是现成的；本阶段只需重新打开语法校验。
- **能力 Provider**（`react/CapabilityProvider.tsx`）：已有 `codeEditor` 合成逻辑，可平滑改成注入源打开器。

### Established Patterns

- **面板只碰上下文、不碰文件系统**：一律经 `IEditorPanelContext.requestResource / listDirectory / flushResource`。
- **一条路径一个编辑者**：路径去重由外壳负责，面板换目标后要上报当前显示的路径集合。
- **先接口后实现**：本阶段第一个计划必须是接口 / 命名计划，命名经 `INTERFACE-NAME.md` 确认。
- **能力包不自我装配**：只导出面板类型对象，由顶层注册。
- **面板视图状态单一来源**：可渲染状态进 store，视图不持有构造时副本（地图 / 表格的共同做法）。

### Integration Points

- `editor-impl/src/code/` —— 新建目录，包含面板、面板类型工厂、注入源请求与打开器、视图组件、样式、测试。
- `editor-impl/package.json` —— `./code` 子路径已存在，需把目标文件补上。
- `editor-impl/src/react/capabilities.ts` —— `ICodeEditorOpener` 的替换 / 收敛点。
- `editor-impl/src/shared/fileBrowser/` —— 文件源模式的导航来源。
- `editor-core` 外壳 —— 关闭三态、切出落盘、路径去重、资源管理器候选。
- `apps/editor-dev/src/main.tsx` —— 注册代码面板类型、注入打开器与语言映射、准备演示文件与片段。
- `apps/editor-dev/src/backend/memoryBackend.ts` —— 演示用的内存文件系统。

</code_context>

<specifics>
## Specific Ideas

- 用户对形态的原话：「代码编辑器有两种模式，一种是文件源模式，一种是注入源模式……代码编辑器面板包括两个内部组件，一个是文件资源管理器……一个是 monaco-editor 本身，后者只接受注入源模式，文件源模式本质是代码编辑器面板内部包装了一层注入源模式，注入源模式是最底层的模式。」
- 注入源的典型用法：「我需要编辑一个道具的效果时，就从素材管理器里面打开。」——对应 `src/content/item.ts` 里并列的 `item200` / `item201`。
- 宿主形态（影响后续方案，不影响本阶段实现）：编辑器与引擎**共用一个 Vite 服务**；Toolkit 保证作者有足够版本的 Node；编辑器的关键配置与 `editor-core` 要求的接口实现放在 `.editor` 目录；IDE 能力必须**可插拔**，静态宿主下只是没有默认支持。
- 「在 VS Code 打开」在纯浏览器宿主里做不到（拿不到绝对路径、无法检测本机是否装了 VS Code），只能由服务端告诉编辑器。

</specifics>

<deferred>
## Deferred Ideas

### 方案 B —— 可插拔 IDE 桥（Vite 插件，无扩展）

- 形态：一个可插拔 Vite 插件（暂称 `vite-motajs-editor-plugin`），跑在与引擎共用的那个 Vite 服务上，通过 `.editor` 注入能力给编辑器；没有插件的宿主自动降级。
- 能做什么：
  1. 调 `code <绝对路径>`（可带 `--goto 文件:行:列`）在 VS Code 打开当前文件。
  2. `watch` 磁盘文件，把 VS Code 的改动推给浏览器；复用 04.3 的「外部变化 → 脏则提示冲突」规则。
  3. 可选：在 Node 上跑 `tsc` / LanguageService，把诊断回传给编辑器。
- 本阶段只**预留接口**（IDE 桥作为可注入能力，默认无实现），不实现插件。

### 方案 C —— 服务端 TS 服务 + VS Code 扩展 + 双向同步

- 在方案 B 之上增加：一个 VS Code 扩展（WebSocket 连服务端，负责打开并定位、实时应用编辑、同步光标 / 选区），以及服务端完整的 TS 语言服务（诊断 / 补全与项目 `tsc` 同源）。
- 需要协议版本化、扩展分发（市场或 sideload）、多宿主一致性保障。
- 属于更后面的独立阶段。

### 其他明确不做

- **浏览器内工程级 TS 语言服务**：需要把项目源码 + 全部依赖 `.d.ts` + `tsconfig` 预先快照塞进 Monaco 的 TS worker，且注入片段必须由每个调用方提供「归属 + 包裹上下文」；体积、启动耗时与长期维护成本都过高。
- **「默认在 VS Code 打开」checkbox**：依赖方案 B / C 的「服务端可用性检测」，纯浏览器下无法判断。
- **「预览」按钮**（状态栏预览）：属事件能力，Phase 6。
- **面板内多标签**：本阶段明确一个面板一次只开一个文件。

### Reviewed Todos (not folded)

无 —— 本阶段没有匹配的待办项。

</deferred>

## 研究后补充决策（2026-11-10，用户拍板）

> 来源：`05-RESEARCH.md` 的 NQ-1 与 `05-UI-SPEC.md` 的 OQ-Q1 / OQ-Q3。以下三条与 D-01…D-23 同等有效；与旧决策冲突时以本节为准。

- **D-24（取代 D-12 的「不强制立即写盘」）· 保存即落盘：** 文件源模式点「保存」/ `Ctrl+S` 时，内容先写入 04.3 的资源写缓冲，**并立刻 flush 到磁盘**；与表格保存按钮（04.3 D-11）一致。理由：用户点保存的预期是「已经存了」，且 UI-SPEC 状态 8「保存失败」只有在发生真实写盘时才有意义。写入仍必须经过缓冲（不绕过资源层）。
- **D-25 · 有改动时阻止切换文件：** 文件源模式在脏状态下点另一个文件，**不切换**，右栏内容保持不变，通知行给出「当前文件有未保存的改动，请先保存后再切换文件。」；用户保存后可再点。不引入「保存并切换」弹窗，也不自动保存。
- **D-26 · 删除后允许按原路径重建：** 文件被外部删除但本地有改动、用户选择「保留我的改动」时，**保存用 `IEditorPanelContext.createResource` 按原路径重新创建文件**；左栏重读后出现该文件行。禁止静默丢弃草稿。

---

*Phase: 5-代码编辑*
*Context gathered: 2026-11-10*
