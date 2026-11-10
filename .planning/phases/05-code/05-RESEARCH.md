# Phase 5: 代码编辑（Monaco）— 研究

**Researched:** 2026-11-10
**Domain:** `@motajs/editor-impl` 的代码编辑能力（Monaco 托管、面板双模式、写缓冲保存、开发宿主接入）
**Confidence:** MEDIUM-HIGH（仓库内事实全部读过源码；Monaco 运行时在 jsdom 下的具体表现未实测，已标 `[ASSUMED]` 并给出可证伪步骤）

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** 代码编辑器是**一个面板、两种模式**。文件资源管理器只在文件源模式出现；Monaco 只接受注入源模式。文件源模式 = 在注入源外面包一层「读文件 / 写文件」，注入源是最底层。 — **Reversibility:** costly —— 反过来拆成两个面板会牵动面板类型注册、所有注入源调用方与开发宿主接线。
- **D-02:** **注入源模式只允许由其他面板打开**，从空白标签的类型选择里看不到它；每次打开都**新开一个面板标签**，标签里只有 Monaco，没有文件资源管理器。
- **D-03:** 新引擎项目是一棵 **TypeScript 源码树**（`src/data` 下是插件 / 钩子 / 事件类，`src/client` 是渲染端，`src/content` 是 jsonc 内容；参考 `E:/github/template/src`，**`src/types` 除外**）。**没有 `.js` 文件，也没有 functions / plugins 这类键值对设计**；旧引擎的「数据文件里存 JS 字符串」思路不作为设计依据。 — **Reversibility:** costly —— 面板若以后要理解某种数据结构，会把引擎耦合带进 `editor-impl`。
- **D-04:** **面板本身不认识任何数据结构，全部由宿主提供**：哪些文件能打开、什么语言、片段属于哪里、怎么包裹，都由注入方给出。这是本阶段的核心边界。
- **D-05:** 代码片段可以被**单独拆出来编辑**：一个文件里可能并列多个可编辑单元（例如 `src/content/item.ts` 里的 `item200` / `item201`），其他面板只把其中一个片段交给注入源，改完由调用方拼回原文件。归属与拼回都由调用方负责，面板不解析文件结构。
- **D-06:** 文件资源管理器**复用 04.2 的共享文件浏览器**（单目录 + 面包屑，`editor-impl/src/shared/fileBrowser`），不新做一棵项目树。
- **D-07:** 一个代码面板**一次只开一个文件**，不做面板内多标签；点另一个文件就替换当前编辑区。
- **D-08:** 点到**已经在别的标签里打开**的文件时，**跳到那个已有标签**，不在当前面板再开一份。沿用 04.3 D-26 / D-28「一条路径任何时刻最多只有一个编辑者」。
- **D-09:** 代码面板**要作为资源管理器的候选**：用宿主注入的「可打开扩展名」集合判断能否打开，内置默认 `ts / tsx / js / jsx / json / jsonc`，宿主可补充或覆盖。多个候选时仍由用户选（04.2 既有行为）。
- **D-10:** 面板类型**不声明「复用标签」**（不做 `reuseTab`）：每次打开都新开标签，同一文件靠路径去重跳转。
- **D-11:** 两种模式都是**显式保存**：点保存或 `Ctrl+S` 才写；编辑过程中不自动保存。
- **D-12:** 文件源模式的保存**写入 04.3 的资源写缓冲**，随后由切标签 / 关标签 / 失焦 / 5 秒统一落盘；不在点击保存时强制立即写盘。
- **D-13:** 注入源模式的保存**调用调用方给出的 `onSave`**；`onSave` 返回前编辑器显示保存中，失败时保留内容并提示，不关闭标签。
- **D-14:** 关闭标签时两种模式都走 **04.2 的三态**（保存并关闭 / 不保存关闭 / 取消）。注入源模式选「不保存关闭」时，必须**回调调用方一个「已取消」信号**，避免调用方一直等待。 — **Reversibility:** reversible —— 可改回只允许「保存并关闭 / 取消」。
- **D-15:** 保存前**只拦结构化数据**：`json` / `jsonc` 解析失败时拒绝保存并提示；TypeScript 代码即使有语法错误也允许保存（与 VS Code 一致）。
- **D-16:** 本阶段**不做 TypeScript 语言服务**，只做高亮 + 语法检查；跨文件类型错误由作者自己用 `tsc` / VS Code 把关。 — **Reversibility:** reversible —— 以后可通过注入语言能力再补。
- **D-17:** **直接依赖 `@motajs/react-monaco-editor`**（主题、中文、`MonacoModelScope`、跳转、格式化、工具函数都复用），不自己再包一层，也不把 Monaco 做成宿主注入。 — **Reversibility:** costly —— 改成宿主注入会改动包边界与所有宿主的接入契约。
- **D-18:** 该库默认关闭了 JS/TS 的语法与语义校验；代码面板要**重新打开语法校验、保持语义校验关闭**（`noSyntaxValidation: false`、`noSemanticValidation: true`），避免误报类型错误。
- **D-19:** 语言映射**内置默认 + 宿主可补**：`ts / tsx → typescript`、`js / jsx → javascript`、`json / jsonc → json`（允许注释），其余按纯文本。
- **D-20:** **注入源的语法检查由调用方提供「包裹方式」**（前缀 / 后缀 / 完整包裹模板）。编辑器拼好后再交给 Monaco 检查，并**只显示落在片段范围内的错误**；调用方不给包裹方式时，注入源只做高亮、不报错。
- **D-21:** 代码面板工具栏 = **保存 / 格式化 / 常用命令下拉 / 字号与加粗设置**。不做「确认 / 取消 / 应用」（由标签与三态关闭代替），不做「预览」（属事件能力，Phase 6）。
- **D-22:** 旧的 `ICodeEditorOpener`（表格字段的文本弹窗）**并入注入源面板**：表格等面板的「在代码编辑器中打开」改为新开一个注入源标签。开发宿主里那个 antd 文本框实现退役。 — **Reversibility:** costly —— 需要改所有调用点与开发宿主适配器，且旧接口是对外能力。
- **D-23:** 注入源面板的「打开」沿用 04.2 的面板打开器模式：由**顶层注入能力**，能力包只导出面板类型对象，不自行装配进 core（ROADMAP 横切约束）。

### the agent's Discretion

- 所有新接口 / 类型 / 文件 / 方法 / 面板类型 id / `data-test-id` 的命名：先写入本阶段 `INTERFACE-NAME.md` 并经用户确认后才落盘（项目规矩）。
- 注入源打开请求的具体形状（字段名、`onSave` 的参数与返回）、「已取消」信号怎么表达。
- 文件资源管理器的起始目录、为空时的呈现、错误态呈现。
- 语法错误的具体呈现样式（波浪线颜色 / 错误计数位置）。
- 开发宿主的演示文件、注入源片段的演示入口。
- Monaco 在 jsdom 测试中的替身策略。

### Deferred Ideas (OUT OF SCOPE)

- **方案 B —— 可插拔 IDE 桥（Vite 插件，无扩展）**：本阶段只**预留接口**（IDE 桥作为可注入能力，默认无实现），不实现插件。
- **方案 C —— 服务端 TS 服务 + VS Code 扩展 + 双向同步**：属更后面的独立阶段。
- **浏览器内工程级 TS 语言服务**：需要把项目源码 + 全部依赖 `.d.ts` + `tsconfig` 预先快照塞进 Monaco 的 TS worker，明确不做。
- **「默认在 VS Code 打开」checkbox**：依赖服务端可用性检测，纯浏览器做不到。
- **「预览」按钮**（状态栏预览）：属事件能力，Phase 6。
- **面板内多标签**：本阶段明确一个面板一次只开一个文件。
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| CODE-01 | 用户可编辑代码（Monaco） | ①Monaco 如何进入 `editor-impl` 而不污染测试与主包（§A）；②双模式面板如何接 `IEditorPanelType` / `IEditorPanel` / 资源写缓冲（§B / §D）；③语言映射与「语法开、语义关」如何在不改动全局默认的前提下实现（§C）；④开发宿主如何注册面板类型、注入打开器、补演示文件使三条成功判据可手工验收（§E） |
</phase_requirements>

## Project Constraints (from AGENTS.md)

> 以下为 `AGENTS.md` 中**会影响本阶段规划与实现**的可执行指令（原文语义，未改写）。计划必须逐条可核对。

### 流程门禁（最高优先级）

| # | 指令 | 对本阶段的影响 |
|---|------|---------------|
| P-1 | 计划执行前必须得到**字面为「可以执行」四个字**的指示；其它任何表达（「继续」「执行」「approve」「--auto」）都不算。**实施层**（接口与关键设计已定稿）可按「区间批准」连续执行 | 本阶段第一个计划是**接口/命名**计划，属「接口层」→ 必须逐计划等「可以执行」 |
| P-2 | 每个计划执行前必须以**纯文字**简报（plan id / 目标 / 大致内容与要解决的问题 / 验证方式），然后结束本轮等回复；**不得**用提问工具问「是否批准」 | 规划的 `Plans` 列表里每个计划都要能被这样简报 |
| P-3 | 每个计划执行完毕后必须汇报「①执行情况（结果/验证证据/偏差/提交）②下一个计划本身」，再等批准 | 每份 SUMMARY 需含 verify 命令与输出证据 |
| P-4 | UAT 反馈 / 手工验收发现的问题，必须先**复述 + 问是否还有补充 + 等「可以开始规划」授权**，不得直接开始规划 | 本阶段 §E3 的手工验收结论出来后，不能立刻排修复计划 |
| P-5 | 所有代码编辑与计划规划**必须在子代理中完成**（`gsd-executor` / `gsd-planner` / …）；编排器只简报、派发、验收、汇报 | 计划书里不要出现「编排器直接改文件」类任务 |
| P-6 | 执行任何 GSD 流程前必须先加载对应 skill；没有加载就开始执行视为流程未执行 | — |

### 命名与接口

| # | 指令 | 对本阶段的影响 |
|---|------|---------------|
| P-7 | **重要命名**（文件名 / 接口名 / 方法名 / 函数名 / 类型名 / 包名 / 导出符号）必须先写入 `.planning/phases/05-code/INTERFACE-NAME.md` 并经用户确认，才能进代码 / 计划 / 配置。每个条目要说明**它是干什么的**（只给名字不算报告）。局部变量豁免 | 面板类型 id、`ICodePanelOpener`（或它的最终名）、注入源请求字段、`CodePanelStatus`、`data-test-id`、CSS 前缀、`src/code/*` 文件名全部要先登记 |
| P-8 | 类上的方法一律写 `ClassName.methodName`，禁止裸方法名；自由函数写裸名；对象字面量的方法写 `symbol.member` | 计划 / 文档 / 注释里写 `CodePanel.save`、`ShellSystem.openPanelInTab` 这种形式 |
| P-9 | **先接口、后实现**：每个阶段第一批计划专门做接口定义；严禁把「接口设计与定义」和「具体实现」放进同一个计划 | 本阶段计划 1 只能是 `INTERFACE-NAME.md` + 类型声明（零行为），实现从计划 2 起 |
| P-10 | 提问之前必须先用**平实语言详述问题**（相关代码/机制现状、为什么要决策、每个选项是什么意思），因为用户不熟悉本项目内部 | §D3 / §F 里标「需确认」的问题，问的时候要带上这段解释 |

### 代码风格（本项目适用部分）

| # | 指令 | 对本阶段的影响 |
|---|------|---------------|
| P-11 | 模块**无副作用**：只有函数 / 类 / 常量声明，不写导出变量、不写顶层可执行代码 | 语言映射表用 `Object.freeze({...})`；`jsonDefaults.setDiagnosticsOptions(...)` 只能放在 `CodePanel.initialize()` 里 |
| P-12 | **不使用 `import type`**（用普通 import；类型再导出用 `export type`） | 与 `coreImportType` 门禁同向；`typeof import('...')` 是允许的写法 |
| P-13 | 第一行必须是 import（有 import 时）；**import 之间不得有空行或注释**；注释只允许出现在所有 import 之后；**不写文件头注释** | — |
| P-14 | 命名：变量/成员/方法/函数小驼峰；类/接口/类型/命名空间/泛型/枚举/组件大驼峰；**枚举成员大驼峰**；不变常量全大写+下划线；需被 `implements` 的接口用 `I` 前缀；代码文件名小驼峰；CSS 的 id/class 用连字符 | `IEditorPanel` 实现类照旧；新接口 `ICodePanelOpener` 之类 |
| P-15 | **枚举用 `const enum` + 数字**，成员大驼峰、单行 `/** */` 注释；不用字符串枚举（除非使用处要求字符串） | 若引入视图状态枚举，照 `TablePanelStatus` / `MapPanelStatus` 的做法 |
| P-16 | **不用字符串当键或特殊标识**（事件名、状态名等）用枚举；只有真正表示字符串本身（路径、id）时才用字符串字面量 | Monaco action id 是 Monaco 的对外契约，属「字符串本身」，可直接用 |
| P-17 | 类型：不用非必要 `any`；**类成员必须显式声明类型**；**绝对禁止连续 `as`**；尽量避免 `as`；接口成员**默认 `readonly`**；可选参数超过两个改对象参数；**禁止内联对象类型与「对象联合类型」**；**所有类必须先有 interface 声明再由类 `implements`** | `CodePanel` 必须有对应 `ICodePanel`（或直接 `implements IEditorPanel` —— 既有面板就是直接实现 `IEditorPanel`，可沿用） |
| P-18 | 注释：**类 / 接口 / 枚举本身不写 jsDoc**；**类型别名要写**；**方法 JSDoc 写在接口源头**（多行块 + 逐参数 `@param`），实现类不重复；成员用单行 jsDoc；**单行 `//` 只允许**文件级说明（import 之后）、函数内注释、`// TODO:` / `//#region` | 计划里的代码骨架要符合这条，否则 `pnpm lint` 不会红但评审会红 |
| P-19 | 结构：**成员声明写在方法声明之前**；私有方法放在其调用者之前；函数之间空行；长文件可用 `#region` / `#endregion` | — |
| P-20 | 其他：**尽量不用 `?.`**（只允许副作用调用与 Required 化两种）；对象判空用 `!obj`、字面量判空用 `!isNil(value)`；**不在函数内定义局部函数**（需要时改成类）；**纯功能函数保持裸函数**（只有有状态的工厂才改成类）；不做单变量对象解构；不把对象上的函数赋给临时变量；**一个文件通常只放一个类**；空字面量用 `undefined`、空对象用 `null`、空数组用 `[]`；严格遵循 ESLint 不允许报错 | `clipDiagnosticsToFragment` 这类是裸函数；`createCodePanelType` 是有状态工厂 → 保持工厂函数（与 `createMapPanelType` 一致，不是类） |
| P-21 | **桶文件一律 `export *`**，不逐个列名；**不要写 `export * from './xxx/yyy'`（跨目录深转发）** | `src/code/index.ts` 只写 `export * from './types'` 等同层路径 |
| P-22 | 换行用 **LF**；保留行为关键路径的 `try/catch`（撤销回滚、持久化失败隔离、诊断订阅隔离），其余不新增 | 诊断计算与动态 import 需要 `try/catch`（失败降级为「无 marker」） |

### 网络

| # | 指令 | 对本阶段的影响 |
|---|------|---------------|
| P-23 | 任何联网命令（`pnpm add` / `pnpm install` / `git fetch` …）必须走代理 `http://127.0.0.1:7890` | 新增 workspace 依赖时按 §Standard Stack 的安装命令执行 |

## Summary

三条硬结论先摆在这里，planning 可以直接按它们排计划。

**第一，Monaco 只能以「懒加载的外部模块」身份进入 `editor-impl`，不能在模块顶层静态 import。** `@motajs/react-monaco-editor/lib/setup.ts` 在**模块求值期**就执行 `monaco.editor.defineTheme(...)`、`monaco.editor.setTheme('dark-plus')`、`self.MonacoEnvironment = {...}`，并静态引入 4 个 `?worker` / `?url` 资源（[VERIFIED: packages/libs/react-monaco-editor/lib/setup.ts:29-44]）。`editor-impl` 的 vitest 是 `jsdom` 环境、setup 只有 `src/__tests__/mapPolyfill.ts`（Map.getOrInsert / ResizeObserver / innerWidth 三个桩，[VERIFIED: packages/libs/editor-impl/src/__tests__/mapPolyfill.ts:35-61]），没有任何 Worker / canvas 布局能力；一旦面板模块静态 import 该库，所有**间接** import 面板的测试都会被 Monaco 拖进来。因此本阶段的面板必须把「Monaco 表面」做成运行时 `await import('@motajs/react-monaco-editor')` 取到的对象，并把它当 prop 交给视图——测试只要 `vi.mock` 这一个模块 id 即可，甚至可以不 mock（注入假表面）。

**第二，「语法开、语义关」不能照 D-18 的字面去改 `javascriptDefaults`，但必须在面板 `initialize` 里一次性把 `typescriptDefaults` 的三项诊断关掉。** `setup.ts` 把 `javascriptDefaults` 的三项全关是有原因的（脚本条目是函数表达式，整份文件解析会误报，[VERIFIED: packages/libs/react-monaco-editor/lib/setup.ts:78-92]）；而 `typescriptDefaults` 仓库里没有任何人配置过，Monaco 0.56 的出厂默认是三项全开（`noSemanticValidation: false` / `noSyntaxValidation: false`，[VERIFIED: node_modules/.pnpm/monaco-editor@0.56.0/node_modules/monaco-editor/esm/vs/languages/features/typescript/register.js:200-205]），也就是说「类型用 typescript 语言」会**默认打开语义校验**，与 D-16 / D-18 正好相反。最终机制（NQ-2 / R1）：**面板自己向 worker 要 `getSyntacticDiagnostics` 并自己发布 `CODE_MARKER_OWNER` 的 marker**，同时在面板 `initialize` 一次性、幂等地把 `typescriptDefaults` 的三项诊断全关，让内置 `DiagnosticsAdapter` 不再发布 marker。隔离依据：旧编辑器只用 `javascript` / `json` / `plaintext` 模型（`apps/editor/src/Workbench/CodeEditor` 的 `EditorLanguage`），`javascriptDefaults` 与 `setup.ts` 完全不动。附带好处：`editor-impl` 完全不需要碰 `javascriptDefaults`，旧编辑器依赖默认关闭这一前提不会被打断；注入源的「只显示片段范围内的错误」也自然可做（字符偏移减去前缀长度即可）。

**第三，保存路径要分成「进缓冲」与「落盘」两件事；D-12 与 UI-SPEC 状态 8 的冲突已由 CONTEXT D-24 裁定为「写缓冲 + 立刻 flush」。** `IResource.write()` 的实现是 `store.writeContent` → `buffer.schedule(path, data)`（5 秒防抖）+ 写缓存 + 50ms 合并通知（[VERIFIED: packages/libs/editor-core/src/resource/resource.ts:22-24；packages/libs/editor-core/src/resource/resourceSystem.ts `async writeContent`；packages/libs/editor-core/src/resource/writeBuffer.ts:11]）。D-12 原明确说点保存**不强制立即落盘**，那么「保存失败」只可能来自 `write()` 本身抛错；「写缓冲 flush 失败」（UI-SPEC 状态 8 的措辞）在面板侧根本观察不到。表格面板的做法相反——`saveDocument` 在 `write()` 之后显式 `flushResource`（[VERIFIED: packages/libs/editor-impl/src/table/tablePanel.ts:1709-1718]）。**裁定（CONTEXT D-24，取代 D-12 的「不强制立即写盘」）：与表格一致——保存写缓冲后立刻 flush。** 详见 §D3 与 §F 的 NQ-1（均已标注裁定）。

**Primary recommendation:** 一个 `code` 面板类型 + 一个 `CodePanel` 数据层 + 一个「Monaco 表面」注入位；Monaco 懒加载、诊断自己算、保存走 `resource.write()`；注入源打开器（新能力）由组合根实现为「开空白标签 → `openPanelInTab(tabId, 'code', param)`」；旧 `ICodeEditorOpener` 整体退役并把它在表格里的两个调用点改成新打开器 + `onSave` 回写。

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| 文件选择与目录浏览（文件源模式左栏） | **面板（editor-impl `src/code`）** | 共享组件 `shared/fileBrowser` | `FileBrowser` 只渲染、不碰文件系统（[VERIFIED: packages/libs/editor-impl/src/shared/fileBrowser/types.ts:8-33]），读目录必须经 `IEditorPanelContext.listDirectory`（[VERIFIED: packages/libs/editor-core/src/panel/types.ts:63]） |
| 读写项目文件 / 进写缓冲 / 落盘 | **editor-core 资源层** | 面板只调 `resource.write` / `context.flushResource` / `context.discardPendingResource` | 写缓冲是「按路径的唯一写入口」，5 秒防抖与 50ms 合并由 core 统一负责（[VERIFIED: packages/libs/editor-core/src/resource/writeBuffer.ts:11]） |
| 路径去重（一条路径一个编辑者） | **面板（editor-impl `src/code`）** | editor-core 外壳（`focusResourceTab` / `reportResourcePaths`） | 外壳只维护登记表，**先问后读**的决定在面板（[VERIFIED: packages/libs/editor-core/src/shell/shellSystem.ts:689-708]） |
| 关闭三态与切出走盘 | **editor-core 外壳** | 面板实现 `onRequestClose` / `onDiscard` / `onSwitchOut` | 外壳在关闭前先激活标签并 await 三态（[VERIFIED: packages/libs/editor-core/src/panel/types.ts:133-150, 208-222]） |
| Monaco 实例、模型、视图状态 | **`@motajs/react-monaco-editor`（第三方包装库）** | 面板只持有 model 与 editor 引用 | D-17 锁定「直接依赖、不自己再包一层」 |
| 「语法开、语义关」与片段范围过滤 | **面板（editor-impl `src/code`）** | Monaco TS/JS worker（`getSyntacticDiagnostics`） | `javascriptDefaults` 是旧编辑器的进程级前提，不能动；面板自算语法 marker + 一次性关掉 `typescriptDefaults` 的三项诊断，才可满足 D-16 / D-18 / D-20 |
| JSON/JSONC 保存门禁 | **面板（editor-impl `src/code`）** | `shared/jsonc` 的 `parseTableText` 或 `json5` | D-15 只允许结构化数据在解析失败时拒绝保存 |
| 注入源 `onSave` 回写、片段归属与拼回 | **调用方面板（表格 / 素材 / …）** | 代码面板只回调 | D-05 / D-23：面板不解析文件结构、不认识数据结构 |
| 面板类型注册、能力注入、演示数据 | **组合根（`apps/editor-dev`）** | — | ROADMAP 横切约束：能力包只导出面板类型对象，不自行装配 |

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@motajs/react-monaco-editor` | `1.0.0`（workspace） | Monaco 包装：`MonacoEditor` / `MonacoModelScope` / `formatMonacoDocument` / `getMonacoDiagnostics` / `monaco` / 主题 / 中文 | D-17 锁定；旧编辑器 `CodeEditor`、`ScriptsWorkspace` 已全部经它工作，行为参照现成 |
| `monaco-editor` | `0.56.0`（catalog 固定） | 编辑器本体、TS/JS worker、JSON 语言服务 | 已是 `editor-impl` 的 `peerDependency`（[VERIFIED: packages/libs/editor-impl/package.json:31]）与 `devDependency`（:63），无需新增声明 |
| `antd` | `6.2.1`（catalog，peer） | `Button` / `Dropdown` / `Popover` / `InputNumber` / `Checkbox` / `Spin` / `Tooltip` / `Modal` | UI-SPEC 已裁定，且 `editor-impl` 全部既有面板都用它 |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@tanstack/store` | `0.8.0`（已声明 dependency） | 面板 → 视图的单向状态订阅 | 面板视图状态一律走 `Store`（与 `TablePanel` / `MapPanel` / `AssetPanel` / `FileExplorerPanel` 同形） |
| `json5` | `2.2.3`（已声明 dependency，[VERIFIED: packages/libs/editor-impl/package.json:48]） | `.jsonc` 宽松解析（注释 + 尾逗号） | JSON 保存门禁；`shared/jsonc/tableText.ts` 已在用（[VERIFIED: packages/libs/editor-impl/src/shared/jsonc/tableText.ts:1,97-99]） |
| `@motajs/editor-core` | workspace | `IEditorPanel` / `IEditorPanelType` / `IEditorPanelContext` / `EditorFileChangeKind` | 已是 dependency（[VERIFIED: packages/libs/editor-impl/package.json:42]） |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `@motajs/react-monaco-editor` | 直接用 `monaco-editor` 自己写 30 行封装 | 要重做主题 JSON、中文、模型作用域、视图状态缓存、TextMate 语法——**明确否决**（D-17） |
| 懒加载 `await import(...)` | 顶层静态 import + 每个测试 `vi.mock` | 静态 import 会把 24.9 MB 源码（含 9.08 MB `typescriptServices.js`）拖进每个**间接**引用 `src/code` 的测试与 dev 主包；懒加载是零成本的默认解 |
| 面板自算诊断 + 只关 `typescriptDefaults` 三项 | 改 `javascriptDefaults` / 把校验重新打开 | `javascriptDefaults` 会被同页其他消费者共享；旧编辑器的脚本条目就靠 `noSyntaxValidation: true` 才不误报（[VERIFIED: packages/libs/react-monaco-editor/lib/setup.ts:79-82]）。`typescriptDefaults` 只被本面板的 `.ts/.tsx` 模型使用，关掉它是让「只显示语法错误」成立的必需步骤（D-16 / D-18 的意图） |

**Installation:**

```bash
# 不新增任何外部依赖。只新增一条 workspace 依赖（见下），需走本地代理安装：
set HTTP_PROXY=http://127.0.0.1:7890
set HTTPS_PROXY=http://127.0.0.1:7890
pnpm --filter @motajs/editor-impl add "@motajs/react-monaco-editor@workspace:*"
```

> 如果编排器选择手改 `package.json` 而不跑 `pnpm add`，必须随后跑一次 `pnpm install --offline`（或走代理）让 `node_modules` 里的软链存在，否则 `tsc -b` 与 vite 都会解析不到该包。`editor-dev` 不需要声明它（`vi.mock` 只按字符串匹配；Vite 会从 `editor-impl` 自己的 `node_modules` 解析到它）。

**Version verification（本次会话实测）：**

| 包 | 命令 | 结果 |
|----|------|------|
| `monaco-editor` | `pnpm-workspace.yaml` catalog | `monaco-editor: 0.56.0`；`node_modules/.pnpm` 下唯一目录 `monaco-editor@0.56.0` |
| `@motajs/react-monaco-editor` | 读 `package.json` | `"version": "1.0.0"`，`exports["."] = "./lib/index.ts"` |
| `antd` | catalog + UI-SPEC 已核 | `antd: 6.2.1` |
| `json5` | catalog + editor-impl 依赖 | `json5: 2.2.3` |

## Package Legitimacy Audit

> 本阶段**不安装任何来自公共 registry 的新包**。唯一新增的依赖是工作区内的 `@motajs/react-monaco-editor`（`workspace:*`），它不经过 registry，因此不适用「slopsquat / 低下载量 / postinstall 脚本」这一套审查。

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| `@motajs/react-monaco-editor` | **workspace（非 registry）** | 本仓库 | — | 本仓库 `packages/libs/react-monaco-editor` | OK（workspace 包，不进 registry 审查） | Approved as `dependencies: workspace:*` |
| `monaco-editor` | npm（**已有**，不新增） | 长期维护（Microsoft） | 极高 | `github.com/microsoft/monaco-editor` | OK（既有 peer + dev） | 不改动 |
| `json5` | npm（**已有**，不新增） | 长期维护 | 极高 | `github.com/json5/json5` | OK（既有 dependency） | 不改动 |

**Packages removed due to `SLOP` verdict:** none
**Packages flagged as suspicious `[SUS]`:** none

## Architecture Patterns

### System Architecture Diagram

```
                    ┌─────────────────────────── 组合根 apps/editor-dev/src/main.tsx ───────────────────────────┐
                    │  registerPanelType(createCodePanelType({...}))                                        │
                    │  注入 codePanelOpener（新能力）→ 供表格等面板「在代码编辑器中打开」                        │
                    │  seed 演示源码 / jsonc 文件                                                             │
                    └───────────────────────────────────┬───────────────────────────────────────────────────┘
                                                        │ 注册
┌───────────────────────────────────────────────────────▼──────────────────────────────────────────────────┐
│ editor-core ShellSystem                                                                                  │
│   openPanelInTab(tabId, 'code', openParam, path?)                                                        │
│     ├─ 路径去重：findTabByPath(path) → 已有标签则 activateTab 并返回（本次不建实例、不写盘）                 │
│     ├─ 复用：type.reuseTab !== true → 永不复用（D-10）                                                     │
│     ├─ 旧实例切出：await onSwitchOut()（这是唯一的落盘点）                                                  │
│     └─ createInstance() → new CodePanel(param) → initialize() → 挂 React 子树                             │
└───────────────────────────────────────────────────────┬──────────────────────────────────────────────────┘
                                                        │
                          ┌─────────────────────────────▼──────────────────────────────┐
                          │ CodePanel（数据层，实例字段持全部状态）                        │
                          │  openParam：{ target: { path } } 或 { fragment: {...} }        │
                          │  ├─ 文件源：listDirectory / requestResource / resource.write   │
                          │  ├─ 注入源：only 字符串 + onSave + 可选包裹模板                  │
                          │  ├─ 诊断：worker.getSyntacticDiagnostics(uri) → 过滤 → marker   │
                          │  └─ 关闭：onRequestClose / onDiscard / onSwitchOut               │
                          └───────────────┬───────────────────────────────┬──────────────┘
                                          │ Store<ICodePanelViewState>    │ await import()
                          ┌───────────────▼──────────────┐   ┌────────────▼─────────────────────────────┐
                          │ CodePanelView（纯 props/Store）│   │ Monaco 表面（@motajs/react-monaco-editor）│
                          │  工具栏 / 通知行 / 左栏 / 状态块 │   │  MonacoEditor + MonacoModelScope          │
                          │  PanelCloseDialog             │   │  formatMonacoDocument / monaco / markers  │
                          │  ExternalChangeDialog         │   └──────────────────────────────────────────┘
                          │  FileBrowser（仅文件源）        │
                          └───────────────────────────────┘
                                          │
                          ┌───────────────▼──────────────────────────────────────────────────────────┐
                          │ editor-core 资源层：WriteBuffer（5s 防抖 / 50ms 合并通知 / flush / discard） │
                          └──────────────────────────────────────────────────────────────────────────┘
```

数据流要点（按一次「打开文件 → 改 → 保存 → 切走」走一遍）：

1. 用户点左栏文件 → `context.focusResourceTab(path)`；返回真表示别的标签已持有，本面板**什么都不做**（D-08）。
2. 返回假 → `context.requestResource(path)` → `resource.request()` 取原文 → 建/取 Monaco model → `reportResourcePaths([path])`。
3. 用户改动 → 视图把新文本回传面板 → 面板与 `baselineText` 比较得出「脏」。
4. 点保存 → `resource.write(text)`（进缓冲）→ 基线换成刚写出的文本 → 视图发「已保存」。
5. 切标签 / 关标签 / 页面失焦 / 5 秒 → 资源层统一 flush（D-12）。
6. 资源层 50ms 合并通知 → 面板 `onResourceChange` → 与基线比较：相同即自写回声，跳过；不同且干净 → 静默重读；不同且脏 → 冲突弹窗。

### Recommended Project Structure

```
packages/libs/editor-impl/src/code/
├── constants.ts            # 面板类型 id / 显示名 / 内置扩展名表 / 内置语言映射 / 默认字号
├── types.ts                # ICodePanelTarget / ICodeFragmentRequest / 注入源请求 / 视图状态 / 组件 props
├── codePanel.ts            # CodePanel（数据层，实现 IEditorPanel）
├── codePanelType.ts        # createCodePanelType(capabilities)（工厂，形状照 createMapPanelType）
├── code.css                # .ecode-* 新增样式
├── index.ts                # ./code 子路径桶（export *）
├── components/
│   ├── CodePanelView.tsx   # 工具栏 / 通知行 / 左右栏 / 状态块
│   ├── CodeToolbar.tsx     # 保存 / 格式化 / 常用命令 / 外观
│   ├── CodeAppearancePopover.tsx
│   ├── CodeStatusBlock.tsx # 未选文件 / 读取中 / 读取失败 / 已删除
│   └── index.ts
├── monaco/
│   ├── language.ts         # 扩展名 → 语言 id（纯函数，可单测）
│   ├── fragment.ts         # 包裹拼装 + 诊断偏移映射（纯函数，可单测）
│   └── (运行时动态 import 的取用点写在 codePanel.ts 里，不单独建静态模块)
└── __tests__/
    ├── language.test.ts
    ├── fragment.test.ts
    ├── codePanelType.test.ts
    ├── codePanel.test.tsx
    └── codePanel.modes.test.tsx
```

> **为什么 `language.ts` / `fragment.ts` 要独立成纯函数模块**：Monaco 相关的行为在 jsdom 里几乎不可测，但「扩展名 → 语言」「前缀+片段+后缀的诊断偏移映射」是本阶段最容易写错的两块逻辑，提成纯函数后能在不加载 Monaco 的前提下被逐个用例钉住。

### Pattern 1: 面板类型工厂（可注入能力，冻结返回）

**What:** 面板类型是 `Object.freeze({...})` 的常量对象；需要注入能力时用工厂函数闭包进来。
**When to use:** 代码面板需要宿主注入「可打开扩展名」与「注入源打开器」，所以走工厂（照 `createMapPanelType` / `createAssetPanelType` / `createFileExplorerPanelType`），不像 `tablePanelType` 那样直接导出常量。
**Example:**

```ts
// Source: packages/libs/editor-impl/src/map/mapPanelType.ts:53-86（同形照抄）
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
    canOpen: (path: string): boolean => { ... },
    createOpenParam: (path: string): Record<string, unknown> => { ... },
  });
}
```

**代码面板要照抄的四件事**（逐条对应上面那段）：`Object.freeze`；`create` 里同步造面板并把 `openParam.target` 收窄后应用；`canOpen` / `createOpenParam` **必须成对声明**（否则不会成为资源管理器候选，[VERIFIED: packages/libs/editor-impl/src/explorer/fileExplorerPanel.ts:18-22]）；**不声明 `reuseTab`**（D-10）。

### Pattern 2: 面板持状态 + Store 发布 + 视图纯渲染

**What:** 面板类持有全部可变状态（实例字段），把「视图要的可渲染快照」`store.setState(...)` 出去；视图组件只 `useStore(store)`。
**When to use:** 本阶段所有需要跨「面板 / 视图」共享的状态（路径、状态机、脏、通知行、弹窗开关）。
**Example:**

```ts
// Source: packages/libs/editor-impl/src/table/tablePanel.ts:2010-2037（publish 的整体替换语义）
private publish(columnIndex: number, status: TablePanelStatus, message?: string, error?: string): void {
  const column = this.columnAt(columnIndex);
  const target = column.target;
  ...
  column.store.setState({ status, content: this.publishedDocument(columnIndex), ..., unsaved: ..., ...emptyState });
}
```

> 注意 `@tanstack/store` 的 `setState` 是**整体替换**，不是合并；每次 `publish` 必须把全部字段写全（`TablePanel` 用对象展开一次给全）。

### Pattern 3: 注入源打开器（组合根实现，能力包只声明）

**What:** 能力包声明一个 `open(request): Promise<void>` 的接口；组合根实现为「开空白标签 + `openPanelInTab`」。
**When to use:** 表格「在代码编辑器中打开」、日后素材管理器「编辑道具效果」。
**Example:**

```ts
// Source: packages/apps/editor-dev/src/demo/tableDemo.ts:141-149（表格面板打开器的现成形状）
export function createTablePanelOpener(core: EditorCore): ITablePanelOpener {
  return {
    open: async (param: Record<string, unknown>, path: string): Promise<void> => {
      const tabId = core.shellSystem.openBlankTab();
      await core.shellSystem.openPanelInTab(tabId, tablePanelType.id, param, path);
    },
  };
}
```

**与表格打开器的唯一差别**：注入源不绑定文件路径，所以**不要传第 4 个参数 `path`**——传了会让外壳把它当成「这条路径已被本标签持有」，同一片段再开一次就会被去重跳到旧标签（而这正是 D-02 说的「每次打开都新开一个标签」要避免的）。

### Pattern 4: 懒加载外部重模块（把 Monaco 挡在测试与主包之外）

**What:** 面板类在 `initialize()` 里 `await import('@motajs/react-monaco-editor')`，把模块对象存进实例字段，再作为 prop 交给视图；类型侧用 `typeof import('...')` 取模块类型（不是 `import type` 语句，合法且不产生运行时边）。
**When to use:** 任何会拖入 Worker / wasm / 数 MB 编译器的第三方 UI 依赖。
**Example:**

```ts
// 提案写法（本阶段新增）；关键点：type 别名用 import() 类型而不是 import type 语句
export type ICodeMonacoModule = typeof import('@motajs/react-monaco-editor');

// 面板实例字段
private monacoModule: ICodeMonacoModule | undefined = undefined;

// CodePanel.initialize()
this.monacoModule = await import('@motajs/react-monaco-editor');
```

**为什么不能写成 `import type`**：`scripts/verify/coreImportType.js` 逐行匹配 `/^\s*import\s+type\b/`，命中即失败（[VERIFIED: scripts/verify/coreImportType.js:34]）；而 `type X = typeof import('...')` 不在匹配范围内。

### Anti-Patterns to Avoid

- **在 `src/code/*` 模块顶层 `import '@motajs/react-monaco-editor'`**：会把 `?worker` / `?url` / `setTheme` 带进每个测试与 dev 主包（详见 §A）。
- **改 `javascriptDefaults` 的 `noSyntaxValidation`**：旧编辑器的脚本条目依赖它是 `true`（[VERIFIED: packages/libs/react-monaco-editor/lib/setup.ts:79-82]），改了会让「整份文件当 JS 解析」的误报重新出现。
- **用 `MonacoModelScope.retain(...)` 做「切文件时只留当前模型」**：`retain` 会对不在集合里的模型排一次删除，而删除会 `clearMonacoViewState(model)`（[VERIFIED: packages/libs/react-monaco-editor/lib/modelScope.ts:44-69]），切回来视图状态就没了——与 UI-SPEC「保留每个模型的视图状态」冲突。
- **在非活动标签上绑 `window` 键盘监听**：会跨标签抢快捷键，且与「只在本面板根接住键盘」的 UI-SPEC 契约相反。
- **面板自己解析文件结构 / 拼回片段**：违反 D-04 / D-05，也违反 `capabilities-must-not-import-each-other`（见下）。
- **把 `src/code` 装配成 `install(core)` 之类自装配函数**：ROADMAP 横切约束明确禁止。

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| 目录浏览 + 面包屑 + 四态 | 自己写文件列表 / 面包屑 | `shared/fileBrowser` 的 `FileBrowser`（`testIdPrefix` 可换） | 已有 304 行测试与四态覆盖；表格 / 资源管理器都在用（[VERIFIED: packages/libs/editor-impl/src/shared/fileBrowser/FileBrowser.tsx:45-293]） |
| 关闭三态弹窗 | 自己写 Modal | `shared/panelDialogs` 的 `PanelCloseDialog` | 文案、`saving` 态、错误行、`data-test-id` 全部已定稿（[VERIFIED: packages/libs/editor-impl/src/shared/panelDialogs/PanelCloseDialog.tsx:16-86]） |
| 外部变化冲突弹窗 | 自己写 | `shared/panelDialogs` 的 `ExternalChangeDialog` | 同上（表格 / 地图 / 素材共用） |
| Monaco 模型与视图状态管理 | 自己 Maintain `Map<path, ITextModel>` + 手存 viewState | `MonacoModelScope` + `MonacoEditor`（自带 `WeakMap<model, viewState>`） | 视图状态保存 / 恢复已在组件里实现（[VERIFIED: packages/libs/react-monaco-editor/lib/MonacoEditor/index.tsx:8,28-37,55-69]） |
| 格式化 | 自己接 prettier / JSON.stringify | `formatMonacoDocument(editor)` | 走 Monaco 的 `editor.action.formatDocument`，TS/JSON 各自的 provider 已在（[VERIFIED: packages/libs/react-monaco-editor/lib/languageScope.ts:155-160]） |
| 「注释 / 跳转定义 / 重命名 / 查找 / 折叠」 | 自己实现编辑逻辑 | Monaco action id（`editor.action.commentLine` 等） | 旧编辑器已把这 6 个 action 映射定稿（[VERIFIED: packages/apps/editor/src/Workbench/CodeEditor/index.tsx:251-258]） |
| JSONC 解析（注释 + 尾逗号） | 自己写容错 JSON parser | `shared/jsonc` 的 `parseTableText`，或直接用 `json5` | `parseTableText` 已把「严格 → 去系统前缀 → json5 宽松」三段分类做好并有测试（[VERIFIED: packages/libs/editor-impl/src/shared/jsonc/tableText.ts:83-102]） |
| 写盘时机 / 防抖 / 合并通知 | 面板内自己 debounce | editor-core 的 `WriteBuffer`（5s 防抖、50ms 合并、flush / discard） | 跨面板统一，且 `beforeunload`、切标签、关标签的落盘点都在 core |

**关键洞察：** 本阶段真正要新写的只有「面板状态机 + 语言/诊断映射 + 工具栏」，其余全部是接线。任何试图自建 Monaco 封装、自建写盘时机、自建弹窗的做法都会立刻与既有 5 个面板的做法分叉。

## §A — Monaco 如何在 `editor-impl` 里托管（研究问题 1）

### A1. `setup.ts` 到底在模块求值期做了什么（逐条）

`packages/libs/react-monaco-editor/lib/setup.ts` 的顶层语句（顺序即执行顺序）：

| 行 | 顶层副作用 | 在 jsdom 里的后果 |
|----|-----------|------------------|
| 1 | `import './localization/zh-cn'` | 需要确认该文件是否触碰 DOM（见 A2 待测项） |
| 5 | `import 'monaco-editor/internal/common/workers'` | 注册 editor 贡献与单例服务 |
| 6 | `import * as monaco from 'monaco-editor/editor/editor.api'` | 引入整个 editor 核心图（0.56 的 `esm/vs` 共 24.9 MB 源码 / 1234 个 js 文件，实际按需打包） |
| 8-10 | 注册 javascript / typescript 语言定义、json 语言特性 | — |
| 12-14 | `import editorWorker from '...?worker'` ×3 | Vite 把 `?worker` 转成「需要 `new Worker(...)` 的模块」；jsdom 无 `Worker` 全局 |
| 16-20 | 主题 / 语法 JSON | 纯数据 |
| 22 | `import onigasmURL from 'onigasm/lib/onigasm.wasm?url'` | 生成 URL 字符串（惰性） |
| **29-35** | **`self.MonacoEnvironment = { getWorker(...) {...} }`** | jsdom 有 `self`，赋值本身不炸；`getWorker` 只在真正建 worker 时调用 |
| **37-42** | **`monaco.editor.defineTheme('light-plus' / 'dark-plus')`** | 走 ThemeService，需要 `document` |
| **44** | **`monaco.editor.setTheme('dark-plus')`** | 同上；这是最可能直接抛错的顶层调用 |
| 46-64 | `new Registry(...)` / `once(loadWASM)` | 惰性 |
| 66-93 | `configureJavascript`（`once`，只在 `initializeMonaco()` 里跑） | 不会在 import 时执行 |

[VERIFIED: packages/libs/react-monaco-editor/lib/setup.ts:1-134]

### A2. 结论：为什么本阶段必须懒加载，以及测试怎么写

**结论 1：`editor-impl` 的 `src/code` 模块图里不能出现 `@motajs/react-monaco-editor` 的静态 import。**

- `editor-impl` 的 vitest 是 `environment: 'jsdom'`，`setupFiles: ['src/__tests__/mapPolyfill.ts']`（[VERIFIED: packages/libs/editor-impl/vitest.config.ts:1-21]），该 setup 只做三件事：`Map.getOrInsert`、`Map.getOrInsertComputed`、`ResizeObserver` 空桩、`window.innerWidth = 0`（[VERIFIED: packages/libs/editor-impl/src/__tests__/mapPolyfill.ts:35-61]）。**没有** `Worker`、`matchMedia`、canvas 度量、`IntersectionObserver`。
- `setTheme` 在 jsdom 里是否抛错，本次会话**没有实测**（`[ASSUMED]`）。但这不重要：即便它恰好不抛，Monaco 也无法在 jsdom 里真正创建编辑器（需要布局度量），所以**任何依赖真 Monaco 的测试都不可靠**。
- 一旦静态 import，`src/code/index.ts` 桶会把 Monaco 带进「所有 import 了 `./code` 的东西」，包括未来任何只想要 `CODE_PANEL_TYPE_ID` 常量的测试。

**结论 2：测试替身策略 = 「注入 Monaco 表面」优先，`vi.mock` 兜底。**

推荐做法（推荐度最高，因为它连 `vi.mock` 都不需要）：

1. `CodePanel` 在 `initialize()` 里 `await import('@motajs/react-monaco-editor')`，把结果存进实例字段；
2. 该字段以 prop 形式交给 `CodePanelView`（形如 `readonly monaco?: ICodeMonacoModule`）；
3. 面板测试直接 `const panel = new CodePanel(param); await panel.initialize();` 之后，**把 `panel.monacoModule` 换成一个测试替身对象**（或让 `initialize` 接受一个可选的「模块加载器」注入点，由测试传入假模块）——面板逻辑（脏判定、保存、切换、冲突）全部可测，因为它们在调 Monaco 之前就已经决定好了；
4. 需要断言「视图真的把文本交给 Monaco」时，`vi.mock('@motajs/react-monaco-editor', ...)` 一次即可，Vitest 的 mock 会同时拦下静态与**动态** `import()`（这是 Vitest 按模块 id 的 mock 语义，`[ASSUMED]` 但在本仓库已有先例：`packages/apps/editor/src/Workbench/CodeEditor/__tests__/projectLanguageEnvironment.test.ts:5-11` 与 `packages/apps/editor/src/Workbench/monacoPreload.test.ts:4` 都用 `vi.mock('@motajs/react-monaco-editor', ...)` 替代真 Monaco）。

**关于「哪些现有测试需要同样处理」——答案是「今天一个都不需要，但要新建一批必须遵守的约束」：**

| 现有测试 | 现状 | 本阶段是否需要处理 |
|---------|------|------------------|
| `editor-impl` 全部 118 个测试文件 | 全仓扫描 `packages/libs/editor-impl/src` 与 `packages/apps/editor-dev/src`，**`monaco` 零匹配**（本次会话执行的全量扫描） | **否**（只要 `src/code` 不静态 import Monaco） |
| `editor-dev` 全部 13 个测试文件 | 同上，零匹配 | **否**（同上） |
| 新增的 `src/code/__tests__/*.test.tsx` | — | **是**：必须用 A2 的注入/`vi.mock` 策略 |
| `editor-dev` 里「打开代码面板」的集成测试 | 新增 | **是**：必须 `vi.mock('@motajs/react-monaco-editor', ...)` 或注入假表面 |

`[VERIFIED: 本次会话对 packages/libs/editor-impl/src 与 packages/apps/editor-dev/src 全量 *.ts/*.tsx 执行 "monaco" 关键字扫描，0 命中]`

**结论 3：`vitest.config.ts` 不需要新增 `server.deps.inline` 或 `alias`。** 因为测试永远不加载真 Monaco，无需为它准备 transform 配置。（如果未来有人想在测试里跑真 Monaco，那时才需要 `optimizeDeps`/`ssr.noExternal` 与一批 jsdom 桩，本阶段明确不做。）

### A3. `@motajs/react-monaco-editor` 该声明成 dependency 还是 peer

**结论：`dependencies`，与 `@motajs/editor-core` 并列。**

证据与理由：

1. 它是**工作区内部库**，不是宿主必须去重的单例。项目里同类的 workspace 库（`@motajs/editor-core`）就是 `"@motajs/editor-core": "workspace:*"` 放在 `dependencies`（[VERIFIED: packages/libs/editor-impl/package.json:42]）。
2. D-17 已裁定「直接依赖该库、不把 Monaco 做成宿主注入」——既然不是宿主注入，就没有理由用 peer 逼宿主声明它。
3. `implExports.js` 会把 8 个单例库（含 `monaco-editor`）从 `editor` 与 `editor-impl` 两个消费方解析并要求唯一 realpath（[VERIFIED: scripts/verify/implExports.js:61,276-296]）。把 `@motajs/react-monaco-editor` 放 `dependencies` 不会影响这条（它断言的是 `monaco-editor` 等 8 个名字，不含该 workspace 库）。
4. `monaco-editor` 仍是 `peerDependencies`（已有），保持不动：真正的「必须单副本」的是 Monaco 本身（同一份 `monaco-editor` 实例才共享 theme / model 注册表）。

### A4. `scripts/verify/implExports.js` 是不是活跃门禁？——不是，是过期产物

三条独立证据：

1. **CI 不跑它。** `.github/workflows/ci.yml` 逐个 `node scripts/verify/xxx.js` 列出了 `coreBoundaries` / `coreModuleState` / `editorShims` / `coreEngineNeutral` / `coreImportType` / `coreExports` / `corePandaClass` / `coreReactCompiler` / `editorArtifactAssets`——**没有 `implExports`**（[VERIFIED: .github/workflows/ci.yml:33-41,63,110-116]）。根 `package.json` 的 scripts 里也只有 `lint` / `format` / `test` / `typecheck` / `build`，不含任何 verify 脚本（[VERIFIED: package.json:9-17]）。
2. **它读的文件已经不存在。** 它从 `.planning/phases/02-package-boundary-build-scaffolding/subpathStatus.json` 读状态（[VERIFIED: scripts/verify/implExports.js:36-42]），而该目录在本仓库**不存在**（本次会话 `Test-Path ".planning/phases/02-package-boundary-build-scaffolding"` → `False`），文件已被搬到 `.planning/milestones/archived-20261009-phases/02-package-boundary-build-scaffolding/subpathStatus.json`。
3. **它对当前 `package.json` 事实错误。** 它断言「恰好八个 subpath」且列表里**没有 `./explorer`**（[VERIFIED: scripts/verify/implExports.js:45]），而当前 `exports` 有**九个**键，包含 `./explorer`（[VERIFIED: packages/libs/editor-impl/package.json:10-20]）。另外它断言 `peerDependencies` 恰好九个名字，当前恰好也是九个，但 `./code` / `./shell` 的**目标文件不存在**（`packages/libs/editor-impl/src/shell/` 目录本次会话 `Test-Path` → `False`），按它自己的规则会直接判 `exports["/shell"] 指向的目标在磁盘上不存在`。

**给计划的处置建议（不要在本阶段顺手修它）：**

- **不要**把 `implExports.js` 加回门禁，也不要在本阶段「顺便更新它」——它属于已归档里程碑的产物，更新它等于给归档阶段做维护。
- `./shell` 悬空子路径是**既有事实**（不是本阶段引入的），本阶段只需让 `./code` 落地；是否删掉 `./shell` 应由用户另行决定（涉及包边界，属方向决策）。
- 若用户希望恢复这条门禁，那应当是一个独立的小计划：先把脚本改成读活的 `subpathStatus.json`（或改为直接以 `package.json` 为准），再决定 `./shell` 的去留。

### A5. 真正约束 `editor-impl/src/code/` 的活跃门禁（三条 verify 脚本 + Block A，逐条给出对本阶段的具体含义）

| 门禁 | 何时跑 | 对本阶段的具体约束 |
|------|--------|------------------|
| `scripts/verify/coreBoundaries.js` | CI `lint` job | ⓐ dependency-cruiser 真实树必须 0 个 error，且 `capabilities-must-not-import-each-other` 把 `code` 与 `table`/`map`/`asset`/`explorer` 完全隔离（[VERIFIED: .dependencyCruiser.cjs 的 `from: '^packages/libs/editor-impl/src/(code\|table\|map\|asset\|explorer)/.+'` + `pathNot: '.../src/$1/.+'`]）→ **`src/code` 绝对不能 import `../table/index`**（脚本会用 `src/code/__boundariesProbe__.ts` 探针验证这条规则会响，[VERIFIED: scripts/verify/coreBoundaries.js:66-69]）；ⓑ `react-and-shell-must-not-import-capabilities` 禁止 `src/react` / `src/shell` import `code/table/map/asset` → **`ICodeEditorOpener` 的替代品不能放在 `src/react/capabilities.ts` 里由 `src/code` 反向提供**，只能是 `src/react` 里声明、`src/code` 消费；ⓒ `editor-impl-root-barrel-must-not-import-capabilities` 禁止 `src/index.ts` import `code` → **`src/index.ts` 不要加 `export * from './code'`**；ⓓ `no-circular` |
| `scripts/verify/coreModuleState.js` | CI `lint` job | 扫 `packages/libs/{editor-core,editor-impl}/**/*.{ts,tsx}`（含测试），**禁止**模块级 `let` / `var` / `export let`，以及模块级 `const` 直接等于 `new Map/Set/WeakMap/WeakSet`、数组字面量、对象字面量（[VERIFIED: eslint.config.js:165-195]）。**`Object.freeze({...})` 与 `{...} as const` 结构性豁免**（`>` 子组合器只匹配直接子节点，[VERIFIED: eslint.config.js:162-164]）→ 本阶段的内置语言映射 / 扩展名表**必须写成 `Object.freeze({...})` 或 `as const`**；一切可变状态（模型表、脏标记、防抖 timer）只能放实例字段 |
| `scripts/verify/coreImportType.js` | CI `lint` job | 两包 `src` 全量（含 `__tests__` 与 `*.test.*`）禁止行首 `import type`（[VERIFIED: scripts/verify/coreImportType.js:30-34]）→ 类型用普通 import（esbuild 会在只用于类型位置时擦除），类型再导出用 `export type` |
| `scripts/verify/coreEngineNeutral.js` | CI `lint` job | **不约束 `src/code`**：它只扫 `packages/libs/editor-core/src`（`const CORE_LIBS = ['packages/libs/editor-core/src'];`，本次会话核实于 `scripts/verify/coreEngineNeutral.js` 第 30 行附近的常量声明），禁的是 `tower` / `floor` / `loc` / `autopass` 等引擎词语。编辑器的「引擎无关」在 `editor-impl` 里由 dependency-cruiser 的 `core-must-not-import-consumers`（禁止 import `packages/apps/editor` / `packages/external/mota-js`）与 PORT-02 共同保证 |
| **Block A（PORT-02）** | CI `lint` job（`pnpm lint`，无独立 verify 脚本） | 扫 `packages/libs/{editor-core,editor-impl}/**/*.{ts,tsx}`（**含测试**），**禁止** `fetch` / `document` / `navigator` / `localStorage` / `XMLHttpRequest` 与 `process.env` / `import.meta.env`（[VERIFIED: eslint.config.js:100-141]）。`window` **已豁免**（[VERIFIED: eslint.config.js:92-94]）→ 面板可以用 `window.setTimeout` 做防抖与聚焦，但**不能**用 `document`；UI-SPEC 的「用 `window.setTimeout(..., 0)` 把焦点给 Monaco」可行，而「读 `document.documentElement.dataset.monacoTheme`」只能由 `@motajs/react-monaco-editor` 或宿主做 |

`coreExports.js`（CI `typecheck` job）与 `coreFsSurface.js` 只扫 `editor-core`，与本阶段无关。

### A6. 包体 / 产物影响量化（为什么懒加载不是可选项）

| 项 | 体积（本机 node_modules 实测） |
|----|------------------------------|
| `monaco-editor@0.56.0` 的 `esm/vs` 全量 | **24,899,182 字节**（1234 个 `.js` 文件） |
| 其中 `languages/features/typescript/lib/typescriptServices.js` | **9,075,748 字节**（ts.worker 里的 TS 编译器） |
| `javascript.tmGrammar.json` | 245,147 字节 |
| `typescript.tmGrammar.json` | 247,666 字节 |
| `onigasm.wasm` | 468,274 字节 |
| `dark_plus.json` / `light_plus.json` | 12,315 / 13,494 字节 |

[VERIFIED: 本次会话对 `node_modules/.pnpm/monaco-editor@0.56.0/node_modules/monaco-editor/esm/vs` 与 `packages/libs/react-monaco-editor/lib/assets/code` 的 `Get-ChildItem ... Length` 统计]

结论：

- **进入产物的是「被 import 的子图」，不是 24.9 MB 全集**。但即便只走 `editor.api` + `MonacoEditor` 这一条路，编辑器主体 + TS worker（9 MB 的 `typescriptServices`）+ JSON worker + onigasm + 2 份 TM grammar 依然是一个**数 MB 级**的 chunk。
- `editor-dev` 今天是**零 Monaco**（见 A2 的扫描结论）。如果静态引入，dev 宿主首屏会多出这个 chunk，`pnpm dev` 冷启动与 `devHost*.test.tsx` 都会变慢。
- **懒加载是必须的**（`await import()` 一次，生成独立 chunk，只在用户真正打开代码面板时才下载）；同时它对测试是「零成本正确」的——测试根本不下载。
- 另一个量化参照：旧编辑器（`packages/apps/editor`）的产物有 20 MiB 原始体积预算与「恰好一个 Monaco `ts.worker`」的硬约束（[VERIFIED: AGENTS.md「Editor artifact: … 20 MiB raw budget, exactly one Monaco `ts.worker`, no css/html workers」]）。这解释了为什么 Monaco 在本仓库一直是「按需加载」策略，不该在 dev 宿主里破例。

---

## §B — 面板双模式接线（研究问题 2）

### B1. `IEditorPanelType` / `IEditorPanel` / `IEditorPanelContext` 的准确契约

**已验证的成员全集**（`packages/libs/editor-core/src/panel/types.ts`）：

- `IEditorPanelType`：`id` / `name` / `icon` / `create: EditorPanelFactory` / `reuseTab?: boolean` / `canOpen?(path)` / `createOpenParam?(path): Record<string, unknown>`（[VERIFIED: types.ts:257-298]）。
- `create` 的入参：`IEditorPanelFactoryParam { readonly context: IEditorPanelContext; readonly instanceId: string; readonly openParam?: Record<string, unknown> }`（[VERIFIED: types.ts:243-252]）——**`openParam` 是不透明的 `Record<string, unknown>`，core 只透传不校验**（JSDoc 原文：「参数形状由面板类型自己解释，`IEditorPanelType.create` 收到的 `openParam` 即此返回值，core 不校验其形状」，[VERIFIED: types.ts:290-296]）。**所以注入源请求放进 `openParam` 是允许的**，已由 `shellSystem.openPanelInTab(tabId, typeId, openParam?, path?)` 的签名与实现确认（[VERIFIED: packages/libs/editor-core/src/shell/shellSystem.ts:823-828]）。
- `IEditorPanel`：`id` / `getTitle?` / `onRequestClose?` / `onDiscard?` / `hasPendingConflict?` / `hasUnsavedChanges?` / `onBeforeClose?` / `initialize` / `dispose` / `render` / `onFocus` / `onBlur` / `onSwitchIn` / `onSwitchOut` / `onResourceChange?` / `onUpdateResource` + `IUndoable`（[VERIFIED: types.ts:123-240]）。
- `IEditorPanelContext`：`requestResource` / `createResource` / `deleteResource` / `moveResource` / `listDirectory` / `flushResource` / `discardPendingResource` / `watchPendingChange` / `focusResourceTab` / `reportResourcePaths` / `addUndoContext`（[VERIFIED: types.ts:29-121]）。
- `PanelCloseChoice`：`Save` / `Discard` / `Cancel`（[VERIFIED: types.ts:6-13]，`const enum` + 数字）。

**一处重要简化：代码面板不需要实现 `hasPendingConflict` / `hasUnsavedChanges`。** 这两个钩子只在「复用标签」分支里被读：外壳的复用判定条件是 `type.reuseTab === true && callerIsBlank`，其中才去看 `hasPendingConflict()`（[VERIFIED: shellSystem.ts:864-880]）与 `hasUnsavedChanges()`（[VERIFIED: shellSystem.ts:907-917]）。D-10 明确代码面板不声明 `reuseTab`，因此这两个钩子永远不会被调用——**照 `tablePanelType` 的做法不实现即可**（`TablePanel` 也确实没有它们；只有 `MapPanel` / `AssetPanel` 因为 `reuseTab: true` 才实现，[VERIFIED: packages/libs/editor-impl/src/map/mapPanel.ts:959-965；packages/libs/editor-impl/src/asset/assetPanel.ts:542-548]）。

### B2. 最近的三个类比对象，代码面板该抄谁

| 类比 | 抄什么 | 不抄什么 |
|------|--------|---------|
| `map/mapPanelType.ts` | 工厂形状：`createXxxPanelType(capabilities)` + `Object.freeze` + `create` 里收窄 `openParam.target` + `canOpen` / `createOpenParam`（[VERIFIED: mapPanelType.ts:53-86]） | 地图的 `resolveMapPath` 语义（代码面板只按扩展名判断，不需要路径解析能力） |
| `table/tablePanel.ts` | 关闭三态（`onRequestClose` → `PanelCloseDialog` → `settleCloseDialog`）、`onDiscard`、`onSwitchOut` 的落盘顺序、`watchPendingChange` 维护「未保存」第二来源、外部变化的「基线比较 → 回声抑制 → 冲突」三段（[VERIFIED: tablePanel.ts:889-1050, 1732-1738, 2047-2063, 2532-2601]） | 多栏（`columns[]`）、schema 派生、`stripConfirmed` 系统前缀——代码面板只有一个文件 |
| `explorer/fileExplorerPanel.ts` + `explorer/fileExplorerPanelType.ts` | 「不声明 `reuseTab`、只导出面板类型、宿主注入 `listPanelTypes` / `openPanel`」的边界形态（[VERIFIED: fileExplorerPanelType.ts:31-38；fileExplorerPanel.ts:42-210]） | 资源管理器**不是**候选（它不声明 `canOpen`），代码面板**要**声明 |

**最终形状（照 `mapPanelType` + `tablePanel` 的关闭机制）：**

```ts
export function createCodePanelType(capabilities: ICodeEditorCapabilities): IEditorPanelType {
  return Object.freeze({
    id: CODE_PANEL_TYPE_ID,                 // 提案 'code'
    name: '代码编辑器',
    icon: createCodeIcon(),                 // 内联 SVG 16×16（UI-SPEC 的文档图标）
    create: (param: IEditorPanelFactoryParam): CodePanel => new CodePanel(param, capabilities),  // 面板自己解释 openParam
    canOpen: (path: string): boolean => capabilities.canOpenPath(path),        // 宿主可覆盖
    createOpenParam: (path: string): Record<string, unknown> => ({ target: { path } }),
    // 不声明 reuseTab（D-10）
  });
}
```

> `create` 里把 `openParam` 的解释放在 `CodePanel` 构造函数（或 `initialize`）而不是工厂里，与 `mapPanelType` 略有差别：因为注入源请求里带**函数**（`onSave`）与可能的**包裹模板**，工厂里做 `isXxx` 收窄只对纯数据有效。两种都行，但「工厂只负责 `new`、面板负责解释」更贴近 `TablePanel` 的做法（`TablePanel` 的目标设置在工厂里，因为它只有纯数据）。**建议：文件源目标在工厂里收窄并 `setTarget`（纯数据），注入源请求整体交给面板（含函数）。**

### B3. 非面板调用方如何打开「注入源模式」面板

三条现状事实：

1. 表格已有的模式是 `ITablePanelOpener { open(param: Record<string, unknown>, path: string): Promise<void> }`——组合根实现为「开空白标签 + `openPanelInTab(tabId, typeId, param, path)`」（[VERIFIED: packages/libs/editor-impl/src/react/capabilities.ts:54-64；packages/apps/editor-dev/src/demo/tableDemo.ts:141-149]）。
2. `path` 参数在 `ITablePanelOpener` 的 JSDoc 里被限定为「**只用于去重**」（[VERIFIED: capabilities.ts:56-62]）。
3. `openPanelInTab` 的第 4 个参数就是去重键，命中已有标签时**直接跳过去、不建实例、不写盘**（[VERIFIED: shellSystem.ts:840-857]）。

**因此注入源打开器的最小契约 = 表格打开器去掉 `path`：**

```ts
export interface ICodePanelOpener {              // 提案名，待 INTERFACE-NAME 确认
  /** 新开一个只含 Monaco 的注入源标签；返回后标签已创建，保存/取消经 request 里的回调回传 */
  open(request: ICodeFragmentOpenRequest): void;
}
```

**推荐它返回 `void` 而不是 `Promise<void>`**，理由：注入源是「草稿」语义（UI-SPEC 状态 14），调用方不需要等它「成功写入」；结果的回传走 `onSave` / 取消信号，不是 `open` 的返回值。这是与 `ICodeEditorOpener.open(...): Promise<string | null>`（阻塞等用户改完）最本质的差别——**旧接口是「模态调用」，新接口是「开一个标签然后各走各的」**。若照抄旧形态（`Promise<string | null>`）就等于把「标签关闭」当成「promise 解决」，会让调用方在用户把标签留着不关的时候一直挂着（D-14 的取消信号就是为了解决这个，但如果返回值就是内容，根本不需要取消信号）——**两套并存会打架，建议只保留回调式**。

若编排器希望保守一点（少改调用点签名），备选是 `open(request): Promise<void>`，但语义同样是「标签已创建」，**不要**让它等待用户操作。

### B4. `ICodeEditorOpener` 的退役面积（精确到行）

| 文件 | 位置 | 内容 | 处置 |
|------|------|------|------|
| `src/react/capabilities.ts` | :18-25 | `ICodeEditorOpener` 接口 | 删除 / 换成新打开器接口 |
| `src/react/capabilities.ts` | :92 | `ITableEditorCapabilities.codeEditor?` | 换成新能力字段名 |
| `src/react/types.ts` | :3-8 | `ICodeEditorOpenRequest { title, content }` | 换成新的注入源请求（或扩字段） |
| `src/react/components/CapabilityProvider.tsx` | :59 | `codeEditor: provided?.codeEditor ?? ambient.codeEditor` | 同步改名 / 换类型 |
| `src/table/tablePanel.ts` | :28 | import `ICodeEditorOpener` | 换新类型 |
| `src/table/tablePanel.ts` | :253 / :304 | 视图 props 的 `onOpenInCodeEditor(columnIndex, opener)` | 换新类型 |
| `src/table/tablePanel.ts` | :489-491 | `onOpenInCodeEditor` 回调包装 | 换新类型 |
| `src/table/tablePanel.ts` | :557 / :628 / :814 | 透传给视图 / `EditableTable` | 换新类型 |
| `src/table/tablePanel.ts` | :1401-1427 | `openCurrentViewInCodeEditor(opener, columnIndex)`：`await opener.open({title, content})` → 解析 → `applyData` | **核心改写点**：改为 `open({...request, onSave: async (text) => {...解析+写回+addUndoContext...}})`，解析失败时 `throw new Error('...')` 让面板显示「保存失败：{原因}」 |
| `src/table/types.ts` | :1 / :137 | import + `onOpenInCodeEditor?(opener: ICodeEditorOpener)` | 换新类型 |
| `src/shared/schemaForm/components/TableGrid.tsx` | :3 / :49 / :77 / :573-577 | `TableGridOpenCodeHandler = (opener: ICodeEditorOpener) => void`、`codeButtonEnabled: capabilities.codeEditor !== undefined` | 换新类型；能力存在性判定改名 |
| `src/shared/schemaForm/components/TableRow.tsx` | :43 / :147 | 字段级「外部编辑器 = Code」的可用判定与调用 | 换新类型 |
| `apps/editor-dev/src/demo/devCodeEditor.tsx` | 全文 90 行 | antd Modal + `Input.TextArea` 的旧实现 | **整文件删除** |
| `apps/editor-dev/src/main.tsx` | :10 / :70-73 | `DevCodeEditorProvider` 的 import 与渲染根 | 换成新的组合根接线 |
| `apps/editor-dev/src/__tests__/devHostCodeEditor.test.tsx` | 全文 184 行 | 4 个用例（注入后可用 / 打开可改可写回 / 取消不写回 / 组合根确实注入） | **整文件迁移**：断言目标从 `dev-code-editor*` 换到 `code-panel` / `code-mode` / `code-save`，并补「两个标签各自独立」的断言（注入源每次新开标签） |
| `apps/editor-dev/src/__tests__/devHostAsset.test.tsx` | :19 / :186 | 用 `DevCodeEditorProvider` 包裹渲染根 | 改包裹根 |

**编码-01 相关的既有断言（必须跟着改，否则红）：**

| 测试文件 | 位置 | 断言内容 | 迁移方向 |
|---------|------|---------|---------|
| `table/__tests__/behaviour.uat.test.tsx` | :139-141 / :164-166 | 用 `{ open: vi.fn(async () => '...') }` 作假打开器，走工具栏改值 | 改为新打开器形状 + 在 `onSave` 里回传 |
| `table/__tests__/duplicatePath.test.tsx` | :337-342 | `panel.openCurrentViewInCodeEditor(codeEditor, 0)` | 同上 |
| `table/__tests__/externalEditor.test.tsx` | :206-350 | 5 处 `codeEditor.open` 调用计数与请求形状断言 | 同上；请求形状换成新 `ICodeFragmentOpenRequest` |
| `table/__tests__/panelSync.uat.test.tsx` | :207-214 | 同上 | 同上 |
| `table/__tests__/schemaMode.test.tsx` | :259-334, :356 | schema 视图的「在代码编辑器中打开」+ 非法 JSON 不写回 + 菜单项 `aria-disabled` | 同上；「非法 JSON 不写回」应改为「`onSave` 抛错 → 面板显示保存失败」 |
| `table/__tests__/integration.test.tsx` | :279 | 只断言菜单项存在 | 无需改（名字不变） |
| `map/__tests__/mapProperties.test.tsx` | :431 | 断言地图面板里没有 `table-open-code` | 无需改 |

**规模估计**：生产源码 9 个文件（约 120 行改动，其中 `openCurrentViewInCodeEditor` 重写约 30 行），测试 6 个文件（约 260 行改动），加 1 个删除 + 1 个整文件重写。这是本阶段最大的单块工作量，且**必须与接口计划同一个波次**——先改接口会导致 `tsc` 全红（`ICodeEditorOpener` 是 `react` 子路径的导出类型）。

### B5. 文件名 / 组件拆分的建议形状

- `codePanel.ts`（数据层，类，实现 `IEditorPanel`）：持状态、算脏、调资源、算诊断、管弹窗。
- `codePanelType.ts`（工厂）：只做 `Object.freeze` 与收窄纯数据。
- `components/CodePanelView.tsx`：吃 `Store` + 回调，渲染工具栏 / 通知行 / 左右栏 / 状态块 / 两个共享弹窗。
- 与 `table` 的差别：`TablePanel` 把视图组件写成 `private readonly component: FC` 并在构造函数里 `createElement(TablePanelView, {...})`（[VERIFIED: tablePanel.ts:797-834]）——代码面板照抄这个「构造函数里造 component」的模式，**不要**把 `render()` 写成返回内联箭头函数（那会每次 `render()` 都造新组件，导致 React 卸载重挂）。

---

## §C — 语言与诊断接线（研究问题 3）

### C1. 「语法开、语义关」的现实（D-18 的字面与真相冲突）

**事实（全部实测自 `monaco-editor@0.56.0` 的已发布源码）：**

| 语言 | 出厂 diagnostics 默认 | 本仓库是否改过 |
|------|---------------------|---------------|
| `javascript` | `{ noSemanticValidation: true, noSyntaxValidation: false, onlyVisible: false }`（[VERIFIED: .../languages/features/typescript/register.js:207-211]） | 是：`setup.ts` 把 `noSyntaxValidation` 也改成 `true`（[VERIFIED: packages/libs/react-monaco-editor/lib/setup.ts:78-92]） |
| `typescript` | `{ noSemanticValidation: false, noSyntaxValidation: false, onlyVisible: false }`（[VERIFIED: .../typescript/register.js:200-205]） | **否**（`setup.ts` 只碰 `javascriptDefaults`） |
| `json` | `{ validate: true, allowComments: true, schemas: [], enableSchemaRequest: false, schemaRequest: "warning", schemaValidation: "warning", comments: "error", trailingCommas: "error" }`（[VERIFIED: .../languages/features/json/register.js:31-40]） | 否 |

**所以：**

- 用 `typescript` 语言 → **语义校验默认是开的**（会出类型错误波浪线），与 D-16 / D-18 相反。
- 用 `javascript` 语言 → 语法与语义**都是关的**，与 D-18 相反。
- 用 `json` 语言 → 注释与尾逗号**默认都被报成 error**（`comments: "error"`、`trailingCommas: "error"`），与「jsonc 允许注释与尾逗号」相反。

**三条可选路线：**

| 路线 | 做法 | 代价 / 风险 |
|------|------|------------|
| **R1（已裁定采用）面板自算诊断** | 面板用 `monaco.typescript.getTypeScriptWorker()` / `getJavaScriptWorker()` 拿 worker，调 `worker(model.uri).getSyntacticDiagnostics(uri)`，自己过滤后 `monaco.editor.setModelMarkers(model, 'motajs-code', markers)`；**同时**在面板 `initialize` 一次性把 `typescriptDefaults` 三项诊断全关（否则内置 `DiagnosticsAdapter` 仍会发布语义 marker，见下方裁定说明） | 需要自己写 ~50 行「诊断 → marker」映射与 300ms 防抖；`javascriptDefaults` 与 `setup.ts` 不碰（旧编辑器只用 javascript / json / plaintext 模型），换来「旧编辑器零回归 + 片段范围过滤天然可做」 |
| R2 改全局默认 | `javascriptDefaults.setDiagnosticsOptions({ noSyntaxValidation: false, noSemanticValidation: true, noSuggestionDiagnostics: true })` + `typescriptDefaults.setDiagnosticsOptions({ noSemanticValidation: true, ... })` | 进程级全局改动；旧编辑器的 `ScriptsWorkspace`（同页共享 `javascriptDefaults`）会把函数表达式当整份文件解析并误报，正是 `setup.ts` 注释里写明要避免的情况 |
| R3 只改 `typescriptDefaults` | 用 `typescript` 语言给 `.ts/.tsx`，只把 `typescriptDefaults.noSemanticValidation` 改 true | 半全局；`js` 仍无语法检查；片段过滤仍无解 |

**裁定（R1 + 关掉 TS 适配器），并把它作为计划的显式决策项。** 关键证据：

- `DiagnosticsAdapter` 的 marker owner 就是语言 id（`editor.setModelMarkers(model, this._selector, ...)`，[VERIFIED: .../typescript/languageFeatures.js:221]），它只在模型**内容变化 500ms 后**与 `defaults.onDidChange` 时重算（[VERIFIED: languageFeatures.js:118-186]）。`javascriptDefaults` 出厂就是「语法开、语义关」，`setup.ts` 又把它三项全关；但 `typescriptDefaults` 出厂三项全开，所以 **`typescript` 模型必须先把它关掉**，否则语义 / 类型 / 建议诊断会与面板自算的语法 marker 同时出现。关掉之后内置适配器不再发布 marker，面板自算的 marker 才独占通道。
- worker 侧 API 是公开的：`getSyntacticDiagnostics(fileName)` / `getSemanticDiagnostics` / `getSuggestionDiagnostics`（[VERIFIED: .../typescript/register.d.ts 的 `interface TypeScriptWorker`]），且 `getTypeScriptWorker()` 返回的工厂会 `withSyncedResources(uris)` 把指定模型同步进 worker（[VERIFIED: .../typescript/workerManager.js `getLanguageServiceWorker(...resources)`]）。
- `getTypeScriptWorker()` 在 `typescript` 语言**尚未被 setup 时**会 reject `"TypeScript not registered!"`（[VERIFIED: .../tsMode.js:22-31]）——它由 `languages.onLanguage('typescript', ...)` 懒注册（[VERIFIED: .../register.js 末尾 `languages.onLanguage("typescript", ...)`]）。**所以顺序必须是「先创建 model（触发 onLanguage）→ await worker」**；或者显式 `monaco.typescript.typescriptDefaults.setEagerModelSync(true)` 再取 worker。这条顺序是个真实的坑（见「常见坑」）。

### C2. JSON / JSONC 的接线

- Monaco 0.56 本仓库只注册了 `json` 一个 JSON 系语言 id（`languages/features/json/register.js` 里 `languages.register({ id: "json", ... })`），**没有 `jsonc`**。所以 D-19 的 `jsonc → json` 映射不是「省事」，而是**唯一可行**。
- `jsonDefaults.setDiagnosticsOptions({...})` 是 JSON 语言服务的公开配置入口（`monaco-editor/languages/features/json/register` 的命名导出 `jsonDefaults`；`monaco.languages.json` 在 0.56 只是 `{ deprecated: true }` 空壳）。**注意入口形状**：`monaco.json.jsonDefaults` 只存在于 `monaco-editor` 包根入口；`@motajs/react-monaco-editor` 的 `monaco` 导出是 `{ ...monacoApi, typescript: monacoTypeScript }`（`languageScope.ts:180`），**没有**顶层 `json`。因此本阶段在封装库 `languageScope.ts` 增加 `import * as monacoJson from 'monaco-editor/languages/features/json/register'` + `export const jsonDefaults = monacoJson.jsonDefaults`，由 `lib/index.ts` 再导出；面板只用 `monacoModule.jsonDefaults`，不直接 import `monaco-editor`。`DiagnosticsOptions` 里有 `allowComments?: boolean`、`comments?: SeverityLevel`、`trailingCommas?: SeverityLevel`（[VERIFIED: .../json/register.d.ts:124-174]）。
- **推荐配置（一次性、幂等、在面板 `initialize()` 里设）**：

```ts
// 让 .jsonc 的注释与尾逗号不报错、也不做 schema 校验（本阶段没有 schema）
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

**代价与边界**：这是对 `jsonDefaults` 的**进程级**改动。本仓库里唯一另一个使用 `json` 语言的地方是旧编辑器 `CodeEditor` 的 schema 视图（[VERIFIED: packages/apps/editor/src/Workbench/CodeEditor/index.tsx:26-27]），它与 `editor-dev` 不在同一页面，且旧编辑器**不加载** `@motajs/editor-impl/code`（`src/index.ts` 不 export `code`，[VERIFIED: packages/libs/editor-impl/src/index.ts:1-2]）。因此实际风险可接受，但**必须在计划里显式写明这是全局改动**，并在 UAT 里检查旧编辑器的 schema 视图注释不再报错（顺带是个改善）。

- **保存门禁**（D-15）不要用 marker 判定。用解析：`parseTableText(text).status !== TableTextParseStatus.Invalid`（[VERIFIED: tableText.ts:83-102]）等价于「严格 JSON 或 json5 至少一个能解析」。三个状态里 `Conforming`（严格 / 带系统前缀）与 `NeedsCommentStrip`（json5 能解析，即允许注释与尾逗号）都应**放行**，只有 `Invalid` 拒绝——语义正好等于 D-15 的「解析失败才拒绝」。
  - 若嫌 `parseTableText` 名字带 table 语义，可在接口计划里新增一个 `shared/jsonc` 的薄门面（如 `parseJsonLikeText`），内部复用同一实现。**命名进 `INTERFACE-NAME.md` 待确认。**

### C3. 注入源的片段范围过滤（D-20）——具体映射

**先澄清一件事：注入源模式的 model 里到底放什么？** 推荐放**只有片段本身**（用户在标签里看到的、能编辑的就是片段），复核用的「拼好文本」放在一个**不可见的检查 model** 里：

```
check model 内容 = prefix + fragment + suffix          （language = typescript/javascript/json）
check 起点偏移   = prefix.length                        （字符数，不是行数）
fragment 长度    = fragment.length
visible model 内容 = fragment
```

**诊断偏移映射（纯函数，可单测）**：

```
对 check model 的每条诊断 d = { start, length }：
  a = d.start - prefix.length
  b = d.start + d.length - prefix.length
  → 若 b <= 0 或 a >= fragment.length     丢弃（落在片段之外）
  → 否则夹到 [0, fragment.length]
  → 用 visible model.getPositionAt(a) / getPositionAt(b) 得到 (line, column)
```

**为什么用字符偏移而不是行号**：前缀可能在同一行上（例如 `export const item200: ItemEffect = ` 这种前缀），按行号映射会把列号算错；按字符偏移 + `getPositionAt` 是精确的，而且「前缀长度」是个纯数字，映射函数完全不需要 Monaco 就能测。

**这条路径的代价**：调用方给的包裹模板如果前后缀都不是「独立成行」的，映射本身仍然正确（因为是字符偏移），所以不需要额外限制调用方；**但保存写回时必须只写回可见的片段文本**（`visibleModel.getValue()`），绝不能写回拼好的整段——这是本设计最容易写错的一处。

**没有包裹模板时**：UI-SPEC 说「只高亮、不报错」——即跳过上面整条链路，不发 marker。这在 R1 路线下是自然的（我们本来就不发 marker）。

### C4. `MonacoModelScope` 是否支持「一次一个文件 + 保留每个模型的视图状态」

**机制（实测源码）：**

- `get(descriptor)`：按 `descriptor.id` 复用模型；若给定 `language` 与当前不同则 `setModelLanguage`；**若 `descriptor.value` 与当前内容不同则 `setValue`**（[VERIFIED: modelScope.ts:16-34]）。→ 只在「载入文件」时调用 `get`，绝不能在每次渲染时用旧 value 调（会清掉用户输入与撤销栈）。
- 默认 URI：`monaco.Uri.parse(descriptor.uri ?? \`inmemory://motajs/${encodeURIComponent(descriptor.id)}.js\`)`（[VERIFIED: modelScope.ts:25]）。→ **默认扩展名恒为 `.js`**。这对 TS worker 的语法解析是致命的：`.js` 里的 JSX / TS 语法会被当成非法。**必须显式传 `uri`，扩展名与实际文件一致**（旧编辑器就是这么做的，[VERIFIED: packages/apps/editor/src/Workbench/CodeEditor/index.tsx:156-161] 传了 `.json` / `.js` / `.txt`）。
- `retain(ids)`：对不在集合里的模型排一个 `window.setTimeout`（无延迟）删除；`delete` 里会 `clearMonacoViewState(model)`（[VERIFIED: modelScope.ts:44-69]）。→ **`retain` 会毁掉视图状态**，与 UI-SPEC 的「保留每个模型的视图状态」相反。
- `rename(previousId, next)`：保留内容、删旧建新（丢视图状态）。
- `dispose()`：全部删除。

**结论：支持，但实现方式必须是「面板生命周期内不 retain、只 get + dispose」。**

- 面板实例字段持一个 `MonacoModelScope`；
- 切文件 = `scope.get({ id: path, value, language, uri })`（保留旧模型）；
- `dispose()` = `scope.dispose()`；
- 视图状态由 `MonacoEditor` 内部的 `WeakMap<model, viewState>` 自动保存/恢复（[VERIFIED: MonacoEditor/index.tsx:8,28-37,55-69]），只要模型对象还活着就一直在。

**内存边界**：一个面板标签内打开过的文件数通常是个位数（每次只显示一个文件、切走就换），模型常驻是可接受的；如果以后要长时间开着的面板，再引入「LRU 保留最近 N 个模型」的策略（那时才需要 retain，且要接受丢视图状态）。

### C5. 语言映射与 URI 扩展名（纯函数，先于 Monaco）

```
extension → language id               （D-19，内置默认，宿主可覆盖）
ts, tsx          → 'typescript'       uri 扩展名 .ts / .tsx
js, jsx          → 'javascript'       uri 扩展名 .js / .jsx
json, jsonc      → 'json'             uri 扩展名 .json / .jsonc（同一语言 id）
其他             → 'plaintext'        uri 扩展名 .txt（或原样）
```

**两个必须写进计划的细节：**

1. **`.tsx` / `.jsx` 必须落到「带 x 的扩展名」**，否则 TS worker 不按 JSX 解析，语法诊断会误报。这与「language id 仍是 `typescript` / `javascript`」是两件事：语言 id 决定用哪套 worker 与 tokenizer，URI 扩展名决定 worker 内部如何解析。
2. **`.jsonc` 的 URI 扩展名不影响 `json` 语言行为**（json 语言服务按 content 解析，不按扩展名查 schema，因为我们把 `schemas: []` 清空了），但为了「标题/去重/诊断互不串」的一致性，仍应带真实扩展名。

## §D — 保存路径、写缓冲与关闭三态（研究问题 4）

### D1. 表格 / 地图怎么做的（可直接复用的四段）

| 机制 | 表格的做法 | 代码面板该怎么用 |
|------|-----------|----------------|
| `onRequestClose` | 不脏直接返回 `PanelCloseChoice.Save`；脏则打开 `PanelCloseDialog` 并返回一个 Promise，把 resolve 存进实例字段（[VERIFIED: tablePanel.ts:889-897]） | 照抄；两种模式共用（D-14） |
| 三态结算 | `settleCloseDialog(choice, error?)`：有 error 时弹窗留在屏上并显示「保存失败：…」，无 error 时收起并 resolve（[VERIFIED: tablePanel.ts:931-938]）；`Save` 分支先 `saveAllColumns()`，失败改判 `Cancel`（[VERIFIED: tablePanel.ts:944-960]） | 照抄（只有一个「栏」，所以 `saveAllColumns` 退化成一次 `save`） |
| `onDiscard` | 清空 resolve、收起弹窗、清掉所有脏标记，并逐个 `context.discardPendingResource(path)`（[VERIFIED: tablePanel.ts:906-922]） | 文件源：`discardPendingResource(currentPath)` + 清脏；注入源：**额外回调调用方的取消信号**（D-14） |
| `onSwitchOut` | 逐栏 `saveColumn`，成功才 `markSaved`，**不抛错**（[VERIFIED: tablePanel.ts:1029-1038]） | 照抄：只 `resource.write`（进缓冲），失败走通知行，绝不抛给外壳（[VERIFIED: types.ts:214-222 的 JSDoc：「落盘失败请在面板自己的提示区显示错误，不要抛给外壳去弹窗」]） |
| 「未保存」第二来源 | `initialize()` 里 `context.watchPendingChange(paths => this.refreshPendingWrites(paths))`，把「该路径还在待写」并进 `isColumnDirty`（[VERIFIED: tablePanel.ts:1732-1738, 2047-2063]） | 照抄；这是 D-12 之下唯一能反映「已进缓冲、未落盘」的信号 |
| 自写回声 | 写盘成功后把 `baselineText` 换成刚写出的原文，`onResourceChange` 读到相同原文直接 return（[VERIFIED: tablePanel.ts:1681-1687, 2558]） | 照抄；代码面板更简单：`resource.write(text)` 之后立刻把 `baselineText = text` |

**代码面板的脏判定（三源合一，与 `TablePanel.isColumnDirty` 同口径）：**

```
脏 = 视图最新文本 != baselineText        （本地改动）
   || 当前路径在 watchPendingChange 的待写集合里（已进缓冲、未落盘）
```

（表格还有第三源「组件 ref 自己判脏」，代码面板没有那个对象，不需要。）

### D2. `context.createResource` 是否是「删除后重建」的正确调用（UI-SPEC Q3）

**是，而且 `write()` 做不到。** 实测：

- `writeContent` → `buffer.schedule(id, data)` + `cache.set` + 50ms 通知（[VERIFIED: packages/libs/editor-core/src/resource/resourceSystem.ts 的 `async writeContent`]）。它**不检查文件是否存在**，也不会建索引条目。
- `createResource` → `if (typeof content === 'string') await this.fs.writeFile(id, content)` + `this.index.insert(id, EditorEntryKind.File)` + `this.cache.set(id, content)`，返回新 `Resource`（[VERIFIED: 同文件 `async createResource`]）。**它立刻写盘**（不经缓冲）。
- 表格的写路径在文件不存在时是**静默放弃**：`const resource = await this.context.requestResource(target.dataPath); if (resource === null) return;`（[VERIFIED: tablePanel.ts:2263-2269]）。

**所以「删除后保留改动、保存时按原路径重建」的实现是：**

```
保存时：if (requestResource(path) === null) await context.createResource(path, text)
        else await resource.write(text)
```

代价（写进计划的取舍说明）：`createResource` **立即写盘**，绕过 5 秒缓冲——所以「重建」这一下是同步落盘的，与 D-12「不强制立即写盘」有一处局部不一致。可接受，理由是「重建」本来就必须立刻在文件系统里存在（否则索引里没有这条路径，左侧浏览器看不到）。UI-SPEC 状态 13 的「左栏在重读后会出现该文件行」正是这个前提。

### D3. D-12 与 UI-SPEC 状态 8 的冲突（必须裁定）

| 来源 | 说法 |
|------|------|
| D-12（锁定决策） | 文件源保存「写入 04.3 的资源写缓冲，随后由切标签 / 关标签 / 失焦 / 5 秒统一落盘；**不在点击保存时强制立即写盘**」 |
| UI-SPEC 状态 8 | 「保存失败 \| 写缓冲 flush 失败 \| 通知行红字」 |
| UI-SPEC 状态 7 | 「保存成功 \| **写缓冲接受** / onSave resolve」 |

**冲突点**：不 flush 就观察不到 flush 失败。状态 7 的措辞「写缓冲接受」与 D-12 一致；状态 8 的「flush 失败」与 D-12 矛盾。

**两条可选处置（已裁定：选 B，见 §F 的 NQ-1 与 CONTEXT D-24）：**

- **A（严格照 D-12）**：保存 = `await resource.write(text)`；成功即「已保存」，失败（`write` 抛错，极罕见）才显示「保存失败：{原因}」。flush 失败无面板可见通道（由 04.3 的全局「正在等待保存，请勿关闭页面或浏览器」提示与 `beforeunload` 兜底）。
- **B（照表格的实际做法）**：保存 = `await resource.write(text)` + `await context.flushResource(path)`，于是 flush 失败可以在状态 8 显示。**代价**：与 D-12 的字面相反（等于表格的「保存按钮 = 立刻写盘」）。

~~研究员推荐 **A**~~ **裁定：B。** CONTEXT D-24（「保存即落盘」）取代 D-12 的「不强制立即写盘」——点保存先写资源写缓冲、再立刻 flush，与表格保存按钮一致；写入仍必须经缓冲，不绕过资源层。

### D4. 注入源保存与取消回传（D-13 / D-14）的形状建议

可见结果由 UI-SPEC 锁死（保存中 / 成功 / 失败 / 取消无 toast），**回调形状属命名与接口计划**（CONTEXT 的 agent's Discretion）。研究给出约束而非名字：

- `onSave` 必须能**抛错**（`Promise<void>` 的 reject 携带原因文本），因为 UI-SPEC 状态 16 要求「失败保留内容并提示，不关闭标签」，而唯一的失败原因只能来自调用方。
- 「已取消」信号**不能**用 Promise reject 表达（会被误当成保存失败），必须是独立的回调（例如 `onCancel?: () => void`），或者在请求对象上提供一个 `signal`。研究推荐前者：简单、无 AbortController 语义负担。
- 请求对象里至少要能表达：标题、初始内容、语言（可选）、包裹模板（可选，前缀 / 后缀 / 完整模板三选一）、`onSave`（可选）、`onCancel`（可选）。**字段名全部待 `INTERFACE-NAME.md` 确认。**

### D5. 文件源模式的「切换文件」与「跳到已有标签」的准确顺序

```
点左栏文件 row(path)：
  if (path === currentPath) return                    // 同文件重复点击：不重读、不换模型、不重置光标
  if (dirty) { 通知行红字「当前文件有未保存的改动，请先保存后再切换文件。」; return }   // UI-SPEC 状态 20 / Q1
  if (context.focusResourceTab(path)) return          // 别的标签已持有 → 外壳已发起切换（D-08）
  读文件 → get model → reportResourcePaths([path])
```

**两个容易写错的点：**

1. `focusResourceTab` 必须**在读取之前**调用（UI-SPEC §打开 的原文：「读取成功后立即 `reportResourcePaths`…」且「打开时先调用 `focusResourceTab(path)`」）。表格也是这个顺序（[VERIFIED: tablePanel.ts:1107-1108]）。
2. `reportResourcePaths` 是**整份替换**语义（[VERIFIED: types.ts:103-113]：「整份替换、不合并」），所以换文件时传 `[新路径]` 即可，未选文件时传 `[]`。

---

## §E — 开发宿主接入（研究问题 5）

### E1. 现状（逐文件、逐行）

`packages/apps/editor-dev/src/main.tsx`（75 行）当前做了 7 件事：

1. `new EditorCore()` + `new MemoryBackend()`（:30-31）；
2. `backend.seed(path, content)` 灌 7 个演示文件（:33-39）+ `seedAssetDemo` / `seedMapDemo`（:40-42）；
3. 注册 3 个面板类型：`DEMO_PANEL_TYPE` / `tablePanelType` / `createFileExplorerPanelType({...})`（:43-61）；
4. `registerDevMenu` / `registerAssetDemo` / `registerMapDemo`（:45-47）；
5. `await core.initialize({ fs: backend, maxUndoStep: backend.maxUndoStep, ignore: [...] })`（:63）；
6. 渲染根嵌套：`AssetCapabilityProvider` → `DevCodeEditorProvider` → `core.shellSystem.render()`（:65-74）；
7. 给表格注入 `tablePanel: createTablePanelOpener(core)` 与 `tablePresets: TABLE_PRESETS`（:69）。

[VERIFIED: packages/apps/editor-dev/src/main.tsx:1-75]

`MemoryBackend` 的能力面：`seed` / `watch` / `readFile` / `writeFile` / `readBinary` / `writeBinary` / `listDirectory` / `makeDirectory` / `moveFile` / `deleteFile`，越界（含 `..` 段）拒绝，写入后 `setTimeout(..., 0)` 异步广播变化（[VERIFIED: packages/apps/editor-dev/src/backend/memoryBackend.ts:75-311，广播在 :230-236]）。

### E2. 具体接线（五项）

**(1) 注册代码面板类型**

```ts
import { createCodePanelType } from '@motajs/editor-impl/code';

core.shellSystem.registerPanelType(
  createCodePanelType({
    // 宿主可覆盖内置扩展名集合（D-09）；缺省即 ts/tsx/js/jsx/json/jsonc
    extensions: CODE_DEMO_EXTENSIONS,   // 演示用：内置默认 + 少量补充
  }),
);
```

注册必须在 `core.initialize(...)` **之前或之后都行**（外壳只维护一张 map，`registerPanelType` 不依赖初始化）。但**必须在 `render()` 之前**，否则空白标签的类型选择里看不到它。

**(2) 注入注入源打开器**

```ts
const codePanelOpener: ICodePanelOpener = {
  open: (request): void => {
    const tabId = core.shellSystem.openBlankTab();
    void core.shellSystem.openPanelInTab(tabId, CODE_PANEL_TYPE_ID, { fragment: request });
    //                              ↑ 不传第 4 个参数 path：注入源不参与路径去重
  },
};
```

把它放进 `CapabilityProvider` 的能力包（字段名待确认），表格的「在代码编辑器中打开」就会走它。

**(3) 注入语言映射（可选）**

D-19 说「内置默认 + 宿主可补」。演示宿主**不需要**注入——内置默认已覆盖全部演示文件。**建议演示里不注入**，把「宿主可覆盖」这条留给能力包的单测（传入覆盖表 → 断言生效），这样手工验收的界面与默认行为一致。

**(4) 新增演示文件（让三条成功判据可手工验收）**

| 判据 | 演示文件 | 内容要点 |
|------|---------|---------|
| ① 能打开并编辑代码 | `src/content/item.ts` | 照 `E:/github/template/src/content/item.ts` 的形状：顶部 `type ItemEffect = ...` 的导入、三个 `// --- SYSTEM ITEM ... --- //` 标记行、`export const item200: ItemEffect = {...}` 与 `item201`（[VERIFIED: E:/github/template/src/content/item.ts 全文 28 行]） |
| ② 保存后生效且行为一致 | 同上 + `src/content/item.jsonc` | `.ts` 演示「语法错误也允许保存」；`.jsonc` 演示「带注释与尾逗号 → 解析成功放行」「故意写坏 → 拒绝保存并提示」 |
| ③ 能打开 / 切换代码文件 | 再加一个 `src/data/hook/exampleHook.ts` 与 `src/client/exampleView.tsx` | `.tsx` 专门验「URI 必须带 `.tsx` 否则 JSX 误报」；多个文件用来验切换、视图状态保留、切到已打开文件跳标签 |
| 注入源演示入口 | `src/content/item.ts` 里 `item200` / `item201` 两个片段 | 从**素材/表格面板**之外，最简单可行的入口是开发宿主菜单（`registerDevMenu`）加两项「编辑片段 item200 / item201」，由组合根直接调 opener（演示入口本身属 agent's Discretion） |

**注意**：`editor-dev` 的 `tsconfig.json` 是 `"include": ["src"]`、`"verbatimModuleSyntax": false`、`"erasableSyntaxOnly": false`（[VERIFIED: packages/apps/editor-dev/tsconfig.json:1-9]），且 `vite.config.ts` 只有 `plugins: [react()]`、无 alias（[VERIFIED: packages/apps/editor-dev/vite.config.ts:1-10]）。因此演示文件必须是**内存里的字符串常量**（照 `tableDemo.ts` / `mapDemo.ts` 的做法用 `export const XXX = ...` 存文本，再 `backend.seed(path, text)`），**不要**往 `src/` 里放 `.tsx` 演示文件让 `tsc` 去编译它——那会变成一个真实的 TypeScript 模块，而不是「项目里的一个文件」。

**(5) 退役旧实现**

删 `src/demo/devCodeEditor.tsx`，把 `main.tsx` 的渲染根改成注入新打开器的 Provider；`devHostCodeEditor.test.tsx` 整文件重写（见 §B4）。

### E3. 手工验收清单（对应 ROADMAP 三条成功判据）

1. 打开空白标签 → 类型选择里出现「代码编辑器」→ 打开后左右栏都在，右侧「尚未选择文件」，左侧能导航到 `src/content`。
2. 点 `src/content/item.ts` → 编辑器出现内容（高亮正常、中文界面）→ 改一处 → 工具栏出现「未保存」→ Ctrl+S → 通知行「已保存」→「未保存」消失。
3. 故意写坏一处 TS 语法 → 波浪线出现（语义/类型错误不出现）→ 仍可保存。
4. 点 `src/content/item.jsonc` → 内容带注释与尾逗号且**无红波浪线** → 改成非法 JSON（如删掉一个 `}` 加一个 `,}`）→ 保存 → 通知行「JSON 解析失败，无法保存：…」，文件未被改。
5. 切到 `src/client/exampleView.tsx` → 切回 `item.ts` → 光标/滚动位置被恢复（视图状态）。
6. 在另一个标签里也打开 `item.ts`（从资源管理器面板）→ 回到第一个代码标签点 `item.ts` → 跳到已有标签，本面板内容不变。
7. 从表格面板「更多 → 在代码编辑器中打开」→ **新开一个只有 Monaco 的标签**，标题是数据路径，工具栏显示「片段编辑」→ 改内容 → 保存 → 表格数据被写回（且表格侧「未保存」变为可保存）。
8. 注入源标签点 ✕ 选「不保存关闭」→ 标签立即关闭、无 toast；调用方没有卡住的等待。

---

## §F — UI-SPEC 开放问题 Q1–Q8 的裁定（研究问题 6）

> 每项给出「推荐」+「证据」+「是否需要用户确认」。**标「需确认」的必须在规划前问，不能当成已锁定。**

| # | 问题 | 推荐 | 证据 | 需要用户确认？ |
|---|------|------|------|---------------|
| **Q1** | 脏状态下点另一个文件 | **阻止切换**（通知行红字，保存后可切） | 与 D-11「显式保存」一致；唯一不需要新增弹窗分支、也不需要「切换前自动写缓冲」（那会与 D-11 冲突）的方案。UI-SPEC 状态 20 已按此写好文案 | **需确认**（用户可能在 UAT 时觉得烦；但改法明确：换成复用关闭三态 + 新增「保存并切换」文案） |
| **Q2** | 外观设置（字号 / 加粗）作用范围 | **面板实例本地状态**，默认 14px / 不加粗，不写盘、不跨标签共享 | **不是偏好问题而是硬约束**：`editor-impl` 被 PORT-02 门禁禁止使用 `localStorage`（[VERIFIED: eslint.config.js:114-117]），所以「像旧编辑器那样持久化」（旧实现经 `useConfigItem` 读配置，[VERIFIED: packages/apps/editor/src/Workbench/CodeEditor/useCodeEditorAppearance.ts:1-22]）在本阶段**做不到**；要持久化只能由宿主注入一个设置能力（新增注入面） | **需确认**（「是否接受不持久化」是个产品取舍；不确认也可默认本地态，但要让用户知道刷新后回到 14px） |
| **Q3** | 删除后「保留我的改动」是否允许按原路径重建 | **允许** | `write()` 不建索引条目、文件不存在时 `requestResource` 返回 null（表格因此静默放弃）；`createResource` 才能重建（见 §D2 逐行引用） | **需确认**（这是「能不能救回草稿」的语义，值得一问；推荐允许） |
| **Q4** | 注入源请求的形状 | 见 §D4 的约束清单；字段名进 `INTERFACE-NAME.md` | CONTEXT 已把它放进 agent's Discretion，但项目规矩要求命名先确认 | **需确认（命名）**，形状本身可自行定 |
| **Q5** | 左栏浏览器初始目录 | **项目根（空串 `''`）**，与资源管理器一致；打开参数给出的目标文件**不改变**浏览器初始目录 | `FileBrowser` 的 `directory` 是 props 初值、之后由组件自持（[VERIFIED: FileBrowser.tsx:47]）；资源管理器也从 `''` 开始（[VERIFIED: fileExplorerPanel.ts:131]） | 不需（纯实现取舍；若用户要求「自动定位到目标文件所在目录」则是新增功能，可留到 UAT） |
| **Q6** | `json` / `jsonc` 的解析器 | **复用 `shared/jsonc` 的 `parseTableText`，只把 `Invalid` 视为失败**；或用 `json5` 直接解析 | `parseTableText` 已实现「严格 → 去系统前缀 → json5 宽松」三段分类并有 85 行测试（[VERIFIED: tableText.ts:83-114；packages/libs/editor-impl/src/shared/jsonc/__tests__/tableText.test.ts]）；`json5` 已是依赖 | 不需（实现细节）；**但若新增一个函数名，命名需确认** |
| **Q7** | 浏览器是否显示「已在别处打开」提示 | **不显示**，直接跳转 | 与 D-08 一致；表格面板同样静默（`focusResourceTab` 返回真即 `return`，[VERIFIED: tablePanel.ts:1107-1108]，无 toast） | 不需 |
| **Q8** | `Ctrl+S` 在非活动标签是否生效 | **只在本面板根接住** | UI-SPEC 键盘表已定稿；`editor-core` 的外壳层已有 `window` 级撤销/重做快捷键（D-38 / 02-19），再绑 `window` 的 Ctrl+S 会与「非活动标签不响应」矛盾 | 不需 |

### 本次研究新增的、CONTEXT / UI-SPEC 都没覆盖的问题（见「开放问题 (RESOLVED)」章节）

- **NQ-1（已裁定 → CONTEXT D-24：保存 = 写缓冲 + 立刻 flush）**：D-12 与 UI-SPEC 状态 8 的 flush 语义冲突（§D3）。
- **NQ-2（已裁定 → R1 + 压掉全局 TS 适配器）**：`typescriptDefaults` 语义校验默认开（§C1）——面板自算语法诊断；同时在 `initialize` 一次性关掉 `typescriptDefaults` 三项，否则 `.ts/.tsx` 仍会显示语义错误。
- **NQ-3（已裁定 → 直接退役、不留兼容层）**：`ICodeEditorOpener` 退役是否要保留一个兼容期（两套并存）——D-22 说「并入」，唯一生产调用点都在本仓库，dev 宿主的旧实现本来就要删；留兼容层会让「面板 vs 模态」两种语义长期共存。
- **NQ-4（已裁定 → 本阶段不动）**：`./shell` 悬空 subpath 是否要在本阶段清掉——既有事实，属包边界决策（§A4）。

## Common Pitfalls

### Pitfall 1: 静态 import `@motajs/react-monaco-editor` 把整个测试套件拖下水

**What goes wrong:** `src/code/index.ts` 桶里任何一个文件静态 import 该库，所有 import `@motajs/editor-impl/code`（哪怕只要一个常量）的测试都会执行 `setup.ts` 顶层语句：`import X from '...?worker'`、`self.MonacoEnvironment = ...`、`defineTheme` ×2、`setTheme`。jsdom 无 `Worker`，`setTheme` 需要完整主题服务。
**Why it happens:** `?worker` / `?url` 是 Vite 语法，Vitest 也会走同一套 transform，但 jsdom 没有对应的运行时全局。
**How to avoid:** 面板在 `initialize()` 里 `await import(...)`；视图通过 prop 收这个模块对象；桶文件只 `export *` 面板、面板类型与纯函数（不含 Monaco）。
**Warning signs:** 新增的任意 `src/code/__tests__` 用例开始出现 `Worker is not defined`、`Cannot read properties of undefined (reading 'createElement')`，或该目录下测试耗时突然从毫秒级变成数秒。

### Pitfall 2: `typescriptDefaults` 的语义校验默认是**开**的

**What goes wrong:** 用 `typescript` 语言打开 `.ts`，瞬间满屏「类型不存在」「未使用变量」波浪线，违反 D-16。
**Why it happens:** 仓库只配置过 `javascriptDefaults`（`setup.ts`），`typescriptDefaults` 保持 Monaco 出厂默认 `noSemanticValidation: false`（[VERIFIED: .../typescript/register.js:200-205]）。
**How to avoid:** 走 §C1 的 R1（面板自算诊断），并**在面板 `initialize` 里一次性关掉 `typescriptDefaults` 的三项诊断**，让内置 `DiagnosticsAdapter` 没有机会发布 marker；`javascriptDefaults` 与 `setup.ts` 保持不动（旧编辑器只用 javascript / json / plaintext 模型）。
**Warning signs:** 打开演示 `item.ts` 时 `ItemEffect` 类型标红。

### Pitfall 3: 默认 URI 扩展名恒为 `.js`

**What goes wrong:** `MonacoModelScope.get({ id, value, language })` 不传 `uri` 时，URI 是 `inmemory://motajs/<id>.js`（[VERIFIED: modelScope.ts:25]），TS worker 把 `.tsx` 内容当 `.js` 解析 → JSX 语法全红。
**Why it happens:** 默认值是为旧引擎的「脚本字符串」场景设计的。
**How to avoid:** 每次都传与真实文件一致的 `uri`（`.ts` / `.tsx` / `.js` / `.jsx` / `.json` / `.jsonc`）。
**Warning signs:** 打开 `.tsx` 演示文件时 `<div>` 被标成语法错误；打开 `.ts` 时箭头函数的泛型语法报错。

### Pitfall 4: `MonacoModelScope.retain()` 会顺手清掉视图状态

**What goes wrong:** 为实现「只留当前模型」而调 `retain(new Set([path]))`，切回上一个文件时光标与滚动位置都回到开头。
**Why it happens:** `retain` 对不在集合里的模型排删除，`delete` 里 `clearMonacoViewState(model)`（[VERIFIED: modelScope.ts:44-69]）。
**How to avoid:** 面板生命周期内不调 `retain`；模型常驻，`dispose()` 时整体释放。
**Warning signs:** UAT 第 5 步（切换文件后视图状态）失败。

### Pitfall 5: `getModelMarkers` 的 owner 混淆

**What goes wrong:** 面板想「读出现有错误数量」时读到的是别人（语言服务 / 我们自己）的 marker 混在一起；或者想清掉自己的 marker 结果把语言服务的一起清了。
**Why it happens:** `getMonacoDiagnostics(model)` 返回**该模型全部 owner** 的 marker（`monaco.editor.getModelMarkers({ resource: model.uri })`，[VERIFIED: languageScope.ts:151-153]），没有 owner 过滤参数。
**How to avoid:** 面板只用自己的固定 owner 名（提案 `'motajs-code'`）发 marker；需要筛选时按 `marker.owner === 'motajs-code'` 过滤；UI-SPEC 明确**不显示错误数量**，所以其实不需要读回来。
**Warning signs:** JSON 文件里出现两份重复波浪线。

### Pitfall 6: 注入源保存时把「拼好的整段」写回去

**What goes wrong:** 用 check model 的 `getValue()` 当保存内容，结果 `prefix + fragment + suffix` 被写进调用方的原文件。
**Why it happens:** 检查与编辑共用了一条代码路径。
**How to avoid:** 保存永远读 **visible model** 的 `getValue()`；check model 只读诊断、只写不读内容回传。
**Warning signs:** 调用方拿到的片段文本里出现重复的 `export const item200 = {` 或 `}`。

### Pitfall 7: 把 `path` 传给注入源的 `openPanelInTab`

**What goes wrong:** 第二次打开同一片段时，外壳认为「这条路径已被某个标签持有」，于是把新标签收掉、跳到旧标签——与 D-02「每次打开都新开一个标签」相反。
**Why it happens:** `path` 参数是去重键，不是「我要打开哪个文件」（[VERIFIED: shellSystem.ts:840-857]）。
**How to avoid:** 注入源打开器**不传**第 4 个参数；只有文件源模式才传 `path`。
**Warning signs:** 注入源标签点两次只出现一个。

### Pitfall 8: 在 `src/code` 里 import 表格 / 地图 / 资源管理器

**What goes wrong:** `dependency-cruiser` 的 `capabilities-must-not-import-each-other` 直接 error（`from` 与 `to` 的路径组都含 `code`，[VERIFIED: .dependencyCruiser.cjs 该规则的 `from.path` / `to.path`]），CI `lint` job 变红。
**Why it happens:** 想在代码面板里复用表格的某个工具函数。
**How to avoid:** 需要共用的东西下沉到 `src/shared/*`（`shared` 不受这条规则约束）；代码面板只依赖 `editor-core`、`react` 子路径（声明型）、`shared` 子路径。
**Warning signs:** `coreBoundaries: 真实树 cruise 报告 N 个 error 级违规`。

### Pitfall 9: 用模块级可变容器装语言映射 / 模型表

**What goes wrong:** `export const LANGUAGE_MAP = new Map([...])` 或 `const EXTENSIONS = ['ts', 'tsx']` 会被 `coreModuleState` 的第三条选择器命中（`Program > VariableDeclaration[kind="const"] > VariableDeclarator > :matches(NewExpression[callee.name=/^(Map|Set|WeakMap|WeakSet)$/], ArrayExpression, ObjectExpression)`，[VERIFIED: eslint.config.js:184-187]）。
**Why it happens:** 直觉写法就是字面量。
**How to avoid:** 写 `Object.freeze({...})` 或 `{...} as const`（结构性豁免，[VERIFIED: eslint.config.js:162-164, 187]）；可变状态一律放实例字段。
**Warning signs:** `coreModuleState: 真实树出现 N 条 error 级受限规则消息`。

### Pitfall 10: 在 `editor-impl` 里碰 `document` / `localStorage`

**What goes wrong:** 想 `document.documentElement.dataset.monacoTheme = ...` 或把字号存 `localStorage`，直接被 Block A 拦下（[VERIFIED: eslint.config.js:100-141]）。
**Why it happens:** 旧编辑器就是这么写的（`EditorStore.ts` 用 `window.localStorage`，而那是 app 不是 lib）。
**How to avoid:** 主题由宿主设置；字号用面板本地状态；确实需要跨会话的设置，由宿主注入能力。
**Warning signs:** `pnpm lint` 报 `no-restricted-globals` / `no-restricted-properties`。

### Pitfall 11: 保存中允许继续编辑导致基线错位

**What goes wrong:** 保存期间用户又改了内容，保存成功后把「当前内容」当基线，于是新改动被当成已保存。
**Why it happens:** 保存是异步的（注入源尤其如此）。
**How to avoid:** 保存时**先取快照**，成功只把快照设为基线；之后的新改动继续算脏（UI-SPEC §状态互斥 第 2 条；地图面板 `MapPanel.save` 已是这个口径，[VERIFIED: STATE.md 第 417 行「MapPanel.save 先取文档快照再 await 宿主，成功后把快照设为基线——保存期间的编辑仍然算脏」]）。
**Warning signs:** 连点保存两次后「未保存」提前消失。

### Pitfall 12: 忘记把 `openOptParam` 里的函数当「打开的那一刻」的闭包

**What goes wrong:** 注入源的 `onSave` 捕获了调用方某一时刻的 `columnIndex` / 文档副本，用户之后在表格里切了栏，保存写回错栏。
**Why it happens:** 标签生命周期比调用方的一次操作长得多。
**How to avoid:** 调用方在 `onSave` 里**按路径/标识重新定位**目标（表格侧可传 `dataPath` 并重新查栏），不要闭包捕获索引。
**Warning signs:** 两个表格栏同时开着时，注入源保存写到了另一栏。

---

## Code Examples

### 示例 1：`setup.ts` 里「默认全关」的原文（为什么 D-18 不能字面照做）

```ts
// Source: packages/libs/react-monaco-editor/lib/setup.ts:78-92
defaults.setDiagnosticsOptions({
  // Script entries are stored as function expressions. Monaco parses a model
  // as a whole JS file, where an anonymous function expression would be a
  // false-positive syntax error; consumers provide their expression-aware gate.
  noSyntaxValidation: true,
  // Mota scripts are intentionally open JavaScript. The language service is
  // used for completion, hover, navigation, argument hints and semantic
  // coloring, while Acorn remains the sole correctness gate.
  noSemanticValidation: true,
  // Monaco reports refactor hints (unused locals, "convert constructor to
  // class", etc.) through the same marker channel as diagnostics. ...
  noSuggestionDiagnostics: true,
});
```

### 示例 2：面板自算语法诊断（R1，提案实现）

```ts
// 提案代码；关键 API 均为 monaco-editor@0.56.0 的公开面
import { monaco } from '@motajs/react-monaco-editor';   // ← 必须在动态 import 之后使用，此处仅为示意

/** 面板私有的 marker owner，避免与语言服务互相覆盖 */
const MARKER_OWNER = 'motajs-code';

async function publishSyntaxMarkers(model: monaco.editor.ITextModel, variant: 'typescript' | 'javascript'): Promise<void> {
  const factory =
    variant === 'typescript'
      ? await monaco.typescript.getTypeScriptWorker()
      : await monaco.typescript.getJavaScriptWorker();
  const worker = await factory(model.uri);
  const diagnostics = await worker.getSyntacticDiagnostics(model.uri.toString());
  monaco.editor.setModelMarkers(
    model,
    MARKER_OWNER,
    diagnostics.map((d) => {
      const start = model.getPositionAt(d.start ?? 0);
      const end = model.getPositionAt((d.start ?? 0) + (d.length ?? 1));
      return {
        message: typeof d.messageText === 'string' ? d.messageText : d.messageText.messageText,
        severity: monaco.MarkerSeverity.Error,
        startLineNumber: start.lineNumber,
        startColumn: start.column,
        endLineNumber: end.lineNumber,
        endColumn: end.column,
      };
    }),
  );
}
```

> `getSyntacticDiagnostics` 的返回类型是 `Diagnostic[]`，字段为 `{ start?, length?, messageText }`（[VERIFIED: .../typescript/register.d.ts 的 `interface TypeScriptWorker` 与 `interface Diagnostic`]）。`messageText` 可能是 `string` 或 `DiagnosticMessageChain`（带 `messageText` + `next`），需要降级取首段。

### 示例 3：片段诊断偏移映射（纯函数，可单测）

```ts
/** 一段落在片段之外的诊断（按 check model 的字符偏移给出） */
export interface IFragmentDiagnostic {
  readonly start: number;
  readonly length: number;
  readonly message: string;
}

/** 一段落在可见片段范围内的诊断（字符偏移，相对可见文本） */
export interface IFragmentMarkerSpan {
  readonly start: number;
  readonly end: number;
  readonly message: string;
}

/**
 * 把「拼好文本」上的诊断裁到片段范围内
 * @param diagnostics 检查模型上的诊断，偏移相对 prefix + fragment + suffix
 * @param prefixLength 前缀字符数
 * @param fragmentLength 片段字符数
 * @returns 只保留与片段相交的诊断，偏移改写到相对片段
 */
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

### 示例 4：JSONC 允许注释与尾逗号

```ts
// Source: node_modules/.pnpm/monaco-editor@0.56.0/.../languages/features/json/register.js:31-40（出厂默认）
const diagnosticDefault = {
  validate: true,
  allowComments: true,
  schemas: [],
  enableSchemaRequest: false,
  schemaRequest: "warning",
  schemaValidation: "warning",
  comments: "error",
  trailingCommas: "error"
};
```

```ts
// 本阶段推荐设置（幂等；在 CodePanel.initialize() 里调用一次即可）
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

### 示例 5：`MonacoEditor` 的属性挂钩（`data-test-id` 与 textarea）

```tsx
// Source: packages/apps/editor/src/Workbench/CodeEditor/index.tsx:190-226（旧编辑器的现成做法）
const mount = (editor: MonacoEditorInstance) => {
  const domNode = editor.getDomNode() as HTMLElement | null;
  domNode?.setAttribute('data-test-id', 'code-editor');
  const input = domNode?.querySelector('textarea');
  input?.setAttribute('data-test-id', 'code-editor-input');
  const change = editor.onDidChangeModelContent(() => { /* 回传文本给面板 */ });
  return () => change.dispose();
};
```

这种写法只经 `onMount` 回调，不读全局 `document`，因此不触犯 PORT-02。

### 示例 6：`openPanelInTab` 的去重语义（注入源不要传 path）

```ts
// Source: packages/libs/editor-core/src/shell/shellSystem.ts:840-857
const key = path === undefined ? '' : normalizeResourcePath(path);
if (key !== '') {
  const ownerTabId = this.findTabByPath(key);
  if (ownerTabId === tabId) { await this.activateTab(tabId); return true; }
  if (ownerTabId !== undefined) { await this.dropBlankTab(tabId); await this.activateTab(ownerTabId); return true; }
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| 旧编辑器：一个常驻的 `CodeEditor` 面板（顶栏固定 7 个按钮 + 确认/取消/应用） | 一个面板 + 两种模式；关闭三态替代确认/取消/应用 | 本阶段 | 面板不再是「模态提交」，而是「标签 + 显式保存」 |
| 旧编辑器：`ICodeEditorOpener.open(): Promise<string \| null>`（模态等待） | 注入源标签 + `onSave` / 取消回调 | 本阶段（D-22） | 调用方不再阻塞等待；同一片段可并行开多个标签 |
| 旧编辑器：`ScriptsWorkspace` 里「函数 / 插件条目」的多文档工作区 | 文件源模式（路径）+ 注入源模式（片段） | 本阶段（D-03 新引擎无 functions/plugins） | 删掉整套旧数据模型 |
| `monaco-editor@0.5x` 的 `typescriptDefaults` 默认语义校验开 | 仍是默认开；本阶段靠「面板自算语法诊断 + 在面板 initialize 里关掉 `typescriptDefaults` 三项」满足 D-16 | 本阶段 | `.ts/.tsx` 只显示语法错误；`javascriptDefaults` 仍不动 |
| `implExports.js` 的「恰好 8 个 subpath」 | 实际 9 个（多 `./explorer`）；该脚本已不在 CI | 归档里程碑之后 | 不要把它当成活门禁（§A4） |

**Deprecated / outdated:**
- `implExports.js`：读的文件已移入 `.planning/milestones/archived-20261009-phases/`，且对当前 manifest 事实错误（§A4）。**不要**在本阶段修它。
- `ICodeEditorOpener` + `DevCodeEditorProvider`：本阶段退役。
- `STATE.md:260` 那条「`editor-impl` 对外 subpath 为 `.` / `./code` / `./table` / `./map` / `./asset` / `./shell` / `./react`」是归档阶段的旧记录，**当前实际有 9 个**（多了 `./shared` 与 `./explorer`，[VERIFIED: packages/libs/editor-impl/package.json:10-20]）。

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | 真 Monaco 在 jsdom 里 `setTheme` 会抛错或至少无法创建可用编辑器 | §A2 | 若其实可用，唯一影响是「懒加载」的收益变小（测试仍会慢很多），方案本身仍然正确 |
| A2 | Vitest 的 `vi.mock('@motajs/react-monaco-editor', ...)` 会同时拦下动态 `import()` | §A2 | 若拦不下，测试策略退化为「注入假表面 + 提供 `initialize` 的加载器注入点」——**推荐方案已经覆盖这条，不依赖 A2** |
| A3 | `onigasm.wasm` 的 `?url` 在 Vitest 下不会在 import 期报错 | §A2 | 若报错，同样被「懒加载 + 不 import」规避 |
| A4 | 代码面板不需要 `hasPendingConflict` / `hasUnsavedChanges` | §B1 | 已由 `shellSystem` 源码确认（只在 `reuseTab` 分支读取）；若以后给代码面板加 `reuseTab`，这两个钩子必须补 |
| A5 | 「保存 = 只进缓冲」是用户本意（严格 D-12） | §D3 | 若用户其实想要「点保存立刻落盘」，则改成 B 方案（+2 行），但 D-12 需修订 |
| A6 | 旧编辑器不会与 `editor-dev` 同页加载 `@motajs/editor-impl/code` | §C2 | 若某天两者同页，`jsonDefaults` 的全局改动会同时影响两边（影响是「注释不再报错」，属改善而非破坏） |
| A7 | 演示文件用字符串常量而非真实磁盘文件 | §E2 | 若用户希望在左侧浏览器里看到真实目录结构，仍可用 `MemoryBackend.seed` 造出同样的路径树（差别只是内容来源） |
| A8 | 表格 `onSave` 回写时「解析失败」用 `throw` 表达 | §B4 | 若面板侧把 reject 当成「网络/IO 失败」以外的语义，需要统一措辞 |

## Open Questions (RESOLVED)

> 全部已裁定，结论如下；每条都在下面的正文里标注了「裁定」，执行时以裁定为准（旧的「推荐」只作为当时的过程记录）。

1. **NQ-1（已裁定 → CONTEXT D-24：保存 = 写缓冲 + 立刻 flush）：文件源保存是否立即落盘？**
   - 我们知道：`resource.write()` 只进缓冲（5 秒防抖）；表格是「保存 = 立刻 flush」；D-12 对代码面板明确说「不强制立即写盘」；UI-SPEC 状态 8 又要求能显示「flush 失败」。
   - 不清楚：用户要的到底是「严格 D-12（A 方案）」还是「像表格那样点保存就落盘（B 方案）」。
   - ~~推荐：A 方案（锁定决策优先）~~ **裁定：B 方案。** CONTEXT D-24 取代 D-12 的「不强制立即写盘」——点保存 / `Ctrl+S` 时先写资源写缓冲、**并立刻 flush 到磁盘**；写入仍必须经缓冲（不绕过资源层）。本文档原推荐（最多 5 秒才落盘）作废。
2. **NQ-2（已裁定 → R1 面板自算 + 压掉全局 TS 适配器）：诊断由谁算？**
   - ~~推荐 R1（面板自算）。若编排器选 R2（改全局默认），必须补一条「旧编辑器脚本视图不回归」的验证。~~ **裁定：R1。** 面板向 worker 要 `getSyntacticDiagnostics` 并自己发布 `CODE_MARKER_OWNER` 的 marker；同时因为 0.56 的 `typescriptDefaults` 默认三项全开，必须在面板 `initialize` 里一次性关掉它的三项诊断，否则 `.ts/.tsx` 仍会被全局适配器画出语义错误。隔离依据：旧编辑器只用 `javascript` / `json` / `plaintext` 模型，`javascriptDefaults` 与 `setup.ts` 不动。Plan 08 的 must_haves 与源码扫描门禁按此口径。
3. **NQ-3（已裁定 → 不保留兼容层）：`ICodeEditorOpener` 是否保留兼容层？**
   - ~~推荐不保留~~ **裁定：不保留。** 仓库内 6 个测试 + 9 个源码点一次性改完，比长期维护两套语义便宜；旧接口在 Plan 10 删除，Plan 13 收尾剩余 3 份测试迁移。
4. **NQ-4（已裁定 → 本阶段延后，不做）：`./shell` 悬空 subpath 的去留。**
   - **裁定：延后。** 属包边界决策，不在本阶段。
5. **NQ-5（已裁定 → UAT 前确认，本阶段按 D-05 处理）：注入源面板的「调用方如何知道用户改完了」**
   - **裁定：本阶段按 D-05「调用方负责拼回」处理**，并在 UAT 前向用户确认一次预期：`onSave` 收到文本即拼回；用户不保存就关标签 → 只收到取消信号。**若某个调用方（例如未来的素材管理器）需要「实时预览片段效果」**，那是新需求，本阶段不做。

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | 全部构建 / 测试 | ✓ | 仓库要求 `>=18`，CI 用 24 | — |
| pnpm | 安装 workspace 依赖 | ✓ | `engines.pnpm: ">=12.5.1"` | — |
| `monaco-editor`（node_modules） | 运行时 + 类型 | ✓ | `0.56.0`（`node_modules/.pnpm/monaco-editor@0.56.0`） | — |
| `@motajs/react-monaco-editor`（源码） | 运行时 | ✓（workspace 软链需 `pnpm install` 后才存在） | `1.0.0` | 若 `pnpm install` 不便执行，先手改 `package.json` 再 `pnpm install --offline` |
| 网络（安装 workspace 依赖） | `pnpm add` | 需走代理 | — | 用 `HTTP_PROXY/HTTPS_PROXY=http://127.0.0.1:7890`（项目规矩） |
| Playwright 浏览器 | 不适用于本阶段（无 e2e 新增要求） | — | — | 手工验收在浏览器里做 |

**Missing dependencies with no fallback:** 无。
**Missing dependencies with fallback:** `@motajs/react-monaco-editor` 的软链（未 install 前 `tsc` 会报 `Cannot find module`）→ 走离线 install 或代理 install。

## Validation Architecture

> `workflow.nyquist_validation` 为 `true`（[VERIFIED: .planning/config.json 的 `"nyquist_validation": true`]），本节必需。

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 4（`editor-impl` 用 catalog `^4.0.16`，`editor-dev` 同） |
| Config file | `packages/libs/editor-impl/vitest.config.ts`（jsdom + `mapPolyfill` + `css: true`）、`packages/apps/editor-dev/vitest.config.ts`（jsdom + `mapPolyfill` + `testTimeout: 15000`） |
| Quick run command | `pnpm --filter @motajs/editor-impl test` / `pnpm --filter @motajs/editor-dev test` |
| Full suite command | `pnpm test`（递归全包） |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CODE-01 | 扩展名 → 语言 id（含大小写与未知扩展名） | unit | `pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/language.test.ts` | ❌ Wave 0 |
| CODE-01 | 片段诊断偏移裁剪（相交 / 左侧越界 / 右侧越界 / 整段越界） | unit | `... run src/code/__tests__/fragment.test.ts` | ❌ Wave 0 |
| CODE-01 | `createCodePanelType` 的 `canOpen` / `createOpenParam` / 无 `reuseTab` | unit | `... run src/code/__tests__/codePanelType.test.ts` | ❌ Wave 0 |
| CODE-01 | 文件源：打开 → 脏 → 保存（进缓冲）→ 基线更新 → 再切文件（脏则拒） | integration（jsdom，无 Monaco） | `... run src/code/__tests__/codePanel.test.tsx` | ❌ Wave 0 |
| CODE-01 | 注入源：打开 → 改 → `onSave` 成功 / 失败 / 取消 → 关闭三态三支 | integration | `... run src/code/__tests__/codePanel.modes.test.tsx` | ❌ Wave 0 |
| CODE-01 | 注入源每次新开标签、且不参与路径去重 | integration（真外壳） | 同上（或单独 `codePanel.open.test.tsx`） | ❌ Wave 0 |
| CODE-01 | 表格「在代码编辑器中打开」→ 新打开器 → `onSave` 写回 | integration（改 6 个既有测试） | `pnpm --filter @motajs/editor-impl exec vitest run src/table/__tests__/externalEditor.test.tsx` | ✅（需迁移） |
| CODE-01 | 开发宿主：注册面板 → 打开文件 → 编辑 → 保存 → 读回原文 | integration（`editor-dev`） | `pnpm --filter @motajs/editor-dev exec vitest run src/__tests__/devHostCodeEditor.test.tsx` | ✅（需整文件重写） |
| CODE-01 | 三条成功判据的手工验收 | manual | 见 §E3 清单 | — |

### Sampling Rate

- **Per task commit:** `pnpm --filter @motajs/editor-impl test`（+ 若改了 dev 宿主：`pnpm --filter @motajs/editor-dev test`）
- **Per wave merge:** `pnpm test && pnpm typecheck && pnpm lint && node scripts/verify/coreBoundaries.js && node scripts/verify/coreModuleState.js && node scripts/verify/coreImportType.js && node scripts/verify/coreEngineNeutral.js`
- **Phase gate:** 上面四门禁 + 三包 test/typecheck + `pnpm format:check` 全绿，且 `04.4.1-18` 记录的基线不回归（core 212 例 / impl 1441 例 / dev 147 例，[VERIFIED: .planning/STATE.md:47-50]）

### Wave 0 Gaps

- [ ] `src/code/__tests__/language.test.ts` —— 覆盖扩展名映射（`CODE-01` 的「打开对应代码文件」）
- [ ] `src/code/__tests__/fragment.test.ts` —— 覆盖片段诊断裁剪（D-20）
- [ ] `src/code/__tests__/codePanelType.test.ts` —— 覆盖候选与打开参数
- [ ] `src/code/__tests__/codePanel.test.tsx` —— 文件源主链路
- [ ] `src/code/__tests__/codePanel.modes.test.tsx` —— 注入源主链路
- [ ] 一个可复用的 **Monaco 假表面**（测试用；提案 `src/code/__tests__/fakeMonaco.ts`，**不要**放生产目录）
- [ ] 无新框架需要安装（Vitest / jsdom / @testing-library/react 都已在 `editor-impl` 的 devDependencies）

## Security Domain

> `security_enforcement` 为 `true`，`security_asvs_level` 为 1（[VERIFIED: .planning/config.json]）。本阶段是纯前端编辑器能力，无网络、无认证、无服务端。

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | 编辑器不涉及身份 |
| V3 Session Management | no | 无会话 |
| V4 Access Control | no | 无权限模型；路径越界由注入的 `IEditorFileSystem` 负责（core 从不拼绝对路径） |
| V5 Input Validation | **yes** | ①文件路径一律来自 `IEditorPanelContext.listDirectory` / `openParam`，面板**不拼 `..`**（[VERIFIED: types.ts:282-287 的 `canOpen` 入参约定「不含 `..` 段」]）；②`json`/`jsonc` 保存前必须解析（D-15）；③渲染一律 React 文本节点，**禁止** `dangerouslySetInnerHTML`（UI-SPEC 文案契约已写死） |
| V6 Cryptography | no | 无加密操作（Monaco 的 SHA 相关与 manifest 属旧编辑器产物，本阶段不涉及） |

### Known Threat Patterns for `editor-impl` + Monaco

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| 路径穿越（`../../`）导致写到项目外 | Tampering | 面板只透传外壳给的规范化路径；越界由 `IEditorFileSystem` 拒绝（`MemoryBackend` 的 `assertInBounds`，[VERIFIED: memoryBackend.ts:306-310]） |
| XSS：把用户内容当 HTML 渲染 | Tampering / Info disclosure | 全部经 React 文本节点；Monaco 自己渲染文本不注入 DOM HTML |
| 注入源请求里的 `onSave` 被当成不可信输入执行 | Elevation | `onSave` 由调用方（同进程内的其他面板）提供，非跨信任边界；面板不 eval 内容、不执行用户文本 |
| 恶意片段通过包裹模板逃逸（拿到整份文件内容） | Info disclosure | 包裹模板由调用方提供（同信任域）；面板绝不把「拼好的整段」写回或回传给除调用方之外的人 |
| 超大文件导致页面卡死 | Denial of service | 本阶段**不做**大小上限（与表格 / 地图一致）；若需要，应在 `requestResource` 层统一加，不在代码面板单独加 |
| `data:` / `blob:` 之外的资源加载 | — | 代码面板不加载任何外部资源；Monaco worker 由 `MonacoEnvironment.getWorker` 从打包产物取（`setup.ts:29-35`） |

## Sources

### Primary (HIGH confidence)

- 仓库源码（本次会话用 Read 逐行读过并引用了行号）：
  - `packages/libs/editor-core/src/panel/types.ts`（`IEditorPanelType` / `IEditorPanel` / `IEditorPanelContext` / `PanelCloseChoice`）
  - `packages/libs/editor-core/src/shell/shellSystem.ts`（`openPanelInTab` / `focusResourceTab` / 复用分支 / 切出顺序）
  - `packages/libs/editor-core/src/resource/{resource.ts,resourceSystem.ts,writeBuffer.ts}`（写缓冲与 `createResource`）
  - `packages/libs/editor-impl/src/{react/capabilities.ts,react/types.ts,react/components/CapabilityProvider.tsx}`
  - `packages/libs/editor-impl/src/table/{tablePanel.ts,tablePanelType.ts,types.ts}`
  - `packages/libs/editor-impl/src/map/mapPanelType.ts`、`src/asset/assetPanelType.ts`、`src/explorer/*`
  - `packages/libs/editor-impl/src/shared/{fileBrowser,panelDialogs,jsonc}/*`
  - `packages/libs/react-monaco-editor/lib/{setup.ts,index.ts,modelScope.ts,languageScope.ts,MonacoEditor/index.tsx}`
  - `packages/apps/editor-dev/src/{main.tsx,backend/memoryBackend.ts,demo/tableDemo.ts,demo/devCodeEditor.tsx,demo/devMenu.ts}`
  - `packages/apps/editor/src/Workbench/CodeEditor/{index.tsx,useCodeEditorAppearance.ts,config/commands.ts}`
  - `eslint.config.js`、`.dependencyCruiser.cjs`、`scripts/verify/{coreBoundaries,coreModuleState,coreImportType,implExports}.js`、`.github/workflows/ci.yml`
- `monaco-editor@0.56.0` 的已发布实现（`node_modules/.pnpm/monaco-editor@0.56.0/node_modules/monaco-editor/esm/vs/...`）：
  - `languages/features/typescript/{register.js,register.d.ts,tsMode.js,languageFeatures.js,workerManager.js}`
  - `languages/features/json/{register.js,register.d.ts,jsonMode.js}`
  - `languages/definitions/{typescript,javascript}/register.js`
- 上游设计参考：`E:/github/template/src/content/item.ts`（片段形状与三个 SYSTEM 标记行）

### Secondary (MEDIUM confidence)

- `.planning/phases/05-code/05-CONTEXT.md` / `05-UI-SPEC.md` / `05-DISCUSSION-LOG.md`（用户决策与 UI 契约）
- `.planning/ROADMAP.md` §Phase 5、`.planning/REQUIREMENTS.md`（CODE-01）、`.planning/STATE.md`（基线测试数与历史决策）

### Tertiary (LOW confidence)

- 无外部 WebSearch 来源；本文件所有外部行为都来自**已安装包的实际源码**，而非文档摘要。

## Metadata

**Confidence breakdown:**

- **Standard stack: HIGH** —— 版本全部在 `pnpm-workspace.yaml` 与各 `package.json` 里读到；`monaco-editor` 只有一个副本。
- **Architecture: HIGH** —— 面板契约、外壳去重、写缓冲、关闭三态全部来自源码逐行引用；注入源打开器的最小形状由 `openPanelInTab` 签名决定。
- **Monaco 在 jsdom 的可运行性: LOW（A1/A2/A3 已标 ASSUMED）** —— 本次会话**没有**在 jsdom 里实测真 Monaco；方案已设计成「不依赖它」。
- **Pitfalls: MEDIUM-HIGH** —— 12 条里有 10 条有源码/门禁实证；2 条（保存中编辑、闭包捕获索引）来自同行产品的通用经验，属 `[ASSUMED]` 性质但对本仓库同样成立。

**Research date:** 2026-11-10
**Valid until:** 2026-12-10（Monaco 固定在 0.56.0，`editor-core` / `editor-impl` 契约在本里程碑内不再变动；若升级 Monaco 或改面板契约需重跑本文件 §A / §C）




