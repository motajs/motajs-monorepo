# Phase 6: 事件编辑器 - Research

**Researched:** 2026-11-14
**Domain:** `@motajs/editor-impl/event`（自研缩进树积木编辑器 + 中立事件模型 + 注入式事件集/转译器/积木注册表）
**Confidence:** HIGH（仓库事实全部用 Read 逐行核对）／MEDIUM（产品级取舍仍需用户确认，见 Assumptions Log）

> 本文件是 `gsd-planner` 的唯一研究输入。CONTEXT D-05 已废弃 Blockly，ROADMAP 里「Blockly」字样是历史表述；**以 CONTEXT 为准**。
> 方法引用一律写成 `ClassName.methodName`；本文件不是命名登记表，所有名字仍以 `06-INTERFACE-NAME.md` 为准。

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** 事件编辑器定义**自己的中立事件结构**；宿主注入**双向转译器**：真实格式 → 中立结构（打开时读入），中立结构 → 真实格式（保存/展示时写出）。这与地图编辑器「自有文档模型 + 宿主 `toMapDocument` / `writeMapRecord`」是同一模式。 — **Reversibility:** costly — 中立结构一旦被 schema、面板、测试围绕，改形状会牵动所有积木与转译器。
- **D-02:** **双视图**：中立结构视图**可编辑**（本质是 JSON/JSON5，解析失败拒绝保存并提示）；转译后的真实格式文本**只读**，只走「中立结构 → 真实格式」序列化，供预览与复制。打开已有事件仍需要一次程序化的「真实格式 → 中立结构」读入，但不允许用户编辑真实文本再反解析。写出必须**确定性**——看到的就是会写入的。
- **D-03:** 表达式用**「返回值」类型块**：表达式本身是一个子事件，也可以直接手写文本、视为 JS 代码。手写 JS 是**不透明叶子**，只保留原文，**绝不反向解析回表达式积木**。多行手写 JS 用展开/弹层承载；编辑器只保存文本，不求值、不做沙箱。 — **Reversibility:** costly — 中立模型与 schema 需要为此预留「结构化表达式 / 原始文本」两种形态。
- **D-04:** 编辑器负责「一个事件」的**脚本正文 + 触发器**；id、名称等元数据归事件集。事件没有「名字」概念，展示时只显示 id。
- **D-05:** **抛弃 Blockly，自研缩进树编辑器**：一行一个块，缩进表示子块，Monaco 风格；允许上下拖动，并要**实时插入预览动画**（优于旧地图编辑器做法）。理由：Blockly 长脚本（约 500+ 块）存在嵌套导致的卡顿，且旧交互没有明显优势；自研让自定义块语法、解析、序列化都更简单。 — **Reversibility:** costly — 整个编辑器的渲染、交互、测试都围绕这个形态，换回 Blockly 等于重写。
- **D-06:** 事件 `event` 子路径内置**一套与引擎无关的通用控制块**（条件 / 循环 / 变量 / 返回值 / 文本 / 注释）；领域积木（如给道具、地图控制）由使用方注入。
- **D-07:** 积木说明书是**受类型约束的 TS 对象**。暴露一个**注册表对象**（由组合根创建并注入，非模块级单例），提供两级接口：`registerBlock(schema)` 与 `registerPack({ id, version, blocks })`；**内置通用块也走同一注册接口**；注册返回带诊断的结果，失败回滚，不直接抛异常；未注册的块类型有 `unknown` 兜底并保留原文。本阶段不做 JSON 积木包，但接口形状允许以后由宿主读 JSON 后调用同一个 `registerPack`。 — **Reversibility:** costly — 这是对外能力接口，改签名会牵动所有宿主与插件。
- **D-08:** 事件编辑器放在 **`editor-impl` 新增的 `event` 子路径**，与 `table` / `map` / `code` 并列；`editor-core` 继续保持「只有骨架、无具体能力」。通用行块控件作为 `event` 子路径的内部模块。 — **Reversibility:** costly — 改包/子路径会影响 `package.json` exports、边界门禁与所有宿主 import。
- **D-09:** 提供**可复用编辑组件 + 专用面板**：组件可被其他面板内嵌；面板用于独立编辑，包含**事件列表 + 新建/删除 + 编辑**。与代码面板「组件 + 面板」一致。
- **D-10:** 表格字段里存的字符串是**事件 id**，不是事件本体；事件内容集中在一个由宿主维护的**「事件集」**里（自定义事件、地图事件等都在其中）。编辑器**不假设事件集文件的格式**，读写经注入接口。
- **D-11:** 事件集接口提供：**读写单个事件 + 列表 + 新建/删除**。转译器只负责「单个事件的真实数据 ↔ 中立积木树」；事件集的组织与落盘归宿主。
- **D-12:** **id 命名规则归发起方**，不是事件编辑器。例如地图编辑器为图块生成 `@internal/x-y-floor-layer-mode` 这类 id，连同默认内容与触发器一起交给事件编辑器；本阶段不做 id 生成器注入。事件编辑器允许作者**新建/删除自己的事件**，但 `@internal` 开头的事件一律视为内部事件：作者不可新建/删除，触发器不可改；**只有作者自定义事件允许改触发器**。「用内部事件还是引用已有作者事件」的选择界面由**调用方**负责。
- **D-13:** 事件能力/系统对外暴露**只读查询面**：列出事件、取单个事件元信息（至少 id、触发器/类型），供未来的表格展示事件列表与触发器、地图按点显示事件类型。它与宿主注入的「事件集接口」方向相反：前者是编辑器对外，后者是宿主对编辑器。具体形状由接口计划确定。
- **D-14:** **本阶段只做事件编辑器本身**：开发宿主演示与只读查询面必做；**不改表格接缝（`IEventEditorOpener` 保持现状）、不改地图、不删旧 Blockly**；面板整合、表格/地图接线留给后续专门的收尾阶段。
- **D-15:** 首版必做增强：**积木搜索**、**交互注入（地图选点 / 素材选择）**。
- **D-16:** **推迟**：语法诊断。
- **D-17:** **不需要**：自定义积木管理——作者可以直接新建一个自己的事件，再用「插入外部事件」调用它。
- **D-18:** **明确不做**：运行时预览。按用户判断，在新编辑器与新引擎中它可能本来就没有价值。
- **D-19:** **流程约束**：按项目规矩，本阶段第一个计划必须是接口与命名计划——所有新接口 / 类型 / 文件 / 方法 / 面板类型 id / `data-test-id` 先写入 `06-INTERFACE-NAME.md` 并经用户确认，之后才允许实现；不得把接口设计与实现放进同一个计划。

### the agent's Discretion

- 中立结构的具体形状（建议是一棵通用行块树：节点带类型、参数、子节点；不直接编码事件语义）——由接口计划定。
- 注册表、事件集接口、查询面、转译器的具体方法名与参数形状——由接口计划定并登记。
- 触发器的编辑形式（下拉还是专门行）与触发器文案来源（注入枚举/文案）。
- 双视图的默认显示哪个、切换方式。
- 拖拽插入预览的具体动画参数、行高、缩进宽度、块配色、参数内联方式——风格细节后续再讨论。
- 通用控制块具体包含哪些、分类如何组织。
- 撤销/重做如何与核心 `UndoSystem` 接入。
- 开发宿主如何种演示事件集、如何提供演示入口。
- 未讨论项：工作区视口/会话记忆、触摸与无障碍——本阶段默认不做，确需时再补。

### Deferred Ideas (OUT OF SCOPE)

#### 后续阶段

- **面板整合收尾阶段**（用户明确计划）：表格事件字段接线（展示 id 列表 + 触发器、新建/删除、点击打开）、地图按点显示事件类型标记、旧的 `IEventEditorOpener` 接缝改造、把各面板与新事件能力接通。
- **文本编辑方式**：输入文本自动形成块（本阶段不做，但行模型为其预留）。
- **语法诊断**：不合法事件与手写 JS 的错误提示（本阶段推迟）。
- **JSON 积木包**：可随工程文件分发、动态加载的积木包（本阶段只预留接口形状）。
- **id 生成器注入**：本阶段不做，命名规则留在发起方。
- **工作区视口/会话记忆**、触摸与无障碍：本阶段默认不做。

#### 明确不做（不是推迟）

- **运行时预览**：用户判断在新编辑器和新引擎中可能没有价值。
- **旧 Blockly 事件编辑器**：不删除、不替换；本阶段只做新的。
- **自定义积木管理**：不需要——用「自定义事件 + 插入外部事件」覆盖复用需求。
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| EVENT-01 | 用户可编辑事件脚本（ROADMAP 旧措辞「Blockly」；CONTEXT D-05 已改为自研缩进树） | Q1 中立模型与确定性序列化；Q2 注册表契约；Q3 事件集/转译器接缝与新引擎数据模型；Q4 缩进树渲染与拖拽；Q5 撤销/保存/关闭；Q6 测试与门禁；Q7 包接线；Q8 UI-SPEC 开放项 |
</phase_requirements>

## Project Constraints (from AGENTS.md)

以下指令对本阶段有强制力，计划必须逐条可核对：

| # | 约束 | 对本阶段的落点 |
|---|------|----------------|
| A-1 | 先接口、后实现；第一阶段第一批计划只做接口/命名 | Plan 1 只产出 `06-INTERFACE-NAME.md` + 类型/常量声明，零行为；实现从 Plan 2 起 |
| A-2 | 重要命名（文件名/接口/方法/类型/包/导出符号）先登记并经用户确认 | 中立节点、注册表、事件集、转译器、查询面、面板类型 id、CSS 前缀、全部 `data-test-id` 都要进登记表 |
| A-3 | 类上的方法写成 `ClassName.methodName` | 计划/注释/评审里写 `EventPanel.save`、`BlockRegistry.registerPack` 这种形式 |
| A-4 | 不用 `import type`（`coreImportType` 门禁同向） | 事件子路径所有文件用普通 import；类型再导出用 `export type` |
| A-5 | 桶文件只用 `export *`，不做跨目录深转发 | `src/event/index.ts` 只 `export * from './types'` 等同层路径 |
| A-6 | 模块无副作用；无模块级可变绑定/容器 | 注册表是类实例；内置 schema 用工厂函数返回；常量表用 `Object.freeze` / `as const` |
| A-7 | 类成员显式类型、接口成员默认 `readonly`、禁止连续 `as`、禁止内联对象类型 | 中立节点/注册表/事件集/视图 props 全部具名 interface |
| A-8 | 枚举用 `const enum` + 数字、成员大驼峰；不用字符串做键或特殊标识 | `EventUndoType`、`EventViewMode`、`EventPanelStatus`、`BlockParamKind`、`EventSlotKind` 全按此；字符串只用于事件 id / 注册的块 type id / schema 参数 id |
| A-9 | 注释规范：类/接口/枚举本身不写 jsDoc；类型别名要写；方法 JSDoc 写在接口源头；单行 `//` 只允许文件级、函数内、`// TODO:` / `#region` | 计划里的代码骨架要符合；实现类不重复接口 JSDoc |
| A-10 | 纯函数保持裸函数；只有有状态工厂才用类 | 序列化/规范化/树操作是裸函数；`createEventPanelType` 是工厂函数（照 `createMapPanelType`） |
| A-11 | 联网命令必须走代理 `http://127.0.0.1:7890` | 本阶段不新增依赖；若确需 `pnpm install`/`pnpm add` 必须带代理 |
| A-12 | 每个 plan 执行前纯文字简报并等批准；执行后汇报 ①②；所有代码编辑在子代理完成 | 计划书不得写「编排器直接改文件」 |
| A-13 | 说人话：先结论、再细节，少堆接口名 | 计划/简报/SUMMARY 适用 |

## Summary

**第一，`event` 是一棵「通用行块树」，不是事件语义树。** 中立节点只认 `type + params + bodies + values + raw`；`if/loop/return` 的语义全部由 schema 描述，编辑器不硬编码。这样 D-03 的「结构化表达式 / 手写 JS 两态」可以落在统一的 value-slot 上，未知积木也能靠 `raw` 原样透传。中立文本用**规范化 JSON** 写出（稳定键序、2 空格、LF），解析允许 JSON5（与 `parseTableText` 的严格→宽松两段式一致），确定性由纯函数保证并单测。

**第二，所有接缝都是「宿主注入、编辑器只声明」：** 事件集端口（宿主→编辑器）、双向转译器（真实格式 ↔ 中立树）、积木注册表（组合根创建、per-instance）、触发器清单、选点/素材/复制能力。编辑器不读文件、不 import 引擎、不执行用户脚本。新引擎的事件体是 `Statement[]`，其中 `Expression` 是**函数**而不是 JSON（`[VERIFIED: E:/github/template/node_modules/anon-tokyo/dist/index.d.ts:91]` → `export declare type Expression = (env: Scope) => any;`），所以「真实格式」不能假设是纯 JSON；它是一段由宿主转译器负责的文本。模板工程**没有事件集样例**：`src/content` 下没有事件体文件，地图的 `"events": {}` 全空，`"startEvent": "game-start"` 指向一个不存在的事件 id（`[VERIFIED: E:/github/template/src/content/core.jsonc:23]`）。因此演示宿主必须自己定义一套演示事件集格式。

**第三，缩进树可行，但第一版必须做两个取舍：** 不虚拟化（500+ 行），但**只给当前行/弹层挂载重控件**，其余行用文本 chip，否则 500 个 antd `Select` 会拖垮首屏；拖拽用 Pointer Events + `setPointerCapture`，自己按行中点算插入位置、按 16px 吸附算深度，并用 `transform` 做让位动画。地图的 `MapListPage` 是扁平、定高、无层级的先例，可复用它的指针测试方法（`getBoundingClientRect` 打桩、`PointerEvent = MouseEvent`），但**不能照搬**它的插入模型。**全局 Ctrl+Z 监听在 `window` 上且不判断事件目标**（`[VERIFIED: packages/libs/editor-core/src/shell/shellSystem.ts:376-390]`），所以中立结构文本域里按 Ctrl+Z 会触发整棵树的撤销——这一点必须显式处理（见 Q8 / A-10）。

**Primary recommendation:** `event` 子路径 = 纯函数模型层（树操作 + 规范化序列化 + 注册表校验）+ 一个无状态视图层（Store 快照驱动）+ 一个 `EventPanel` 数据层（实现 `IEditorPanel`）+ `createEventPanelType(capabilities)` 工厂；开发宿主用一个内存事件集 + 演示转译器接上，先跑通「打开 → 搭积木 → 保存 → 重开」与「中立文本/真实格式」两条链路，再补拖拽动画与搜索。

## Research Answers (Q1–Q8)

### Q1. 中立事件模型 + 序列化

**结论：通用行块树（generic block tree），节点不编码事件语义。** 这与 CONTEXT「the agent's Discretion」的第一条建议一致，也能同时满足 D-03 的两种表达式形态和 D-07 的 unknown 兜底。

推荐形状（接口计划确认后落地；这里只给约束，不给最终命名）：

```ts
// 仅供研究说明，名字以 06-INTERFACE-NAME.md 为准
interface IEventBlockNode {
  /** 注册表里的块类型 id */
  readonly type: string;
  /** 标量参数；键是 schema 声明的参数 id */
  readonly params: Readonly<Record<string, unknown>>;
  /** 具名 body（then / else / body …）；键是 schema 声明的 body id */
  readonly bodies: Readonly<Record<string, readonly IEventBlockNode[]>>;
  /** 具名 value 槽（condition / value …）；键是 schema 声明的值槽 id */
  readonly values: Readonly<Record<string, IEventSlot>>;
  /** 未注册块的原样载荷；有它就只允许移动/删除，不允许改参数 */
  readonly raw?: unknown;
}

interface IEventSlotOfBlocks {
  readonly kind: EventSlotKind.Blocks;
  readonly blocks: readonly IEventBlockNode[];
}

interface IEventSlotOfCode {
  readonly kind: EventSlotKind.Code;
  /** 不透明叶子：只保留原文，绝不反向解析 */
  readonly code: string;
}

type IEventSlot = IEventSlotOfBlocks | IEventSlotOfCode;

interface INeutralEvent {
  /** 中立结构版本，供将来迁移 */
  readonly version: number;
  /** 宿主注入的触发器 id；真实触发器值由事件记录单独保留 */
  readonly trigger: string;
  readonly blocks: readonly IEventBlockNode[];
}
```

要点：

1. **为什么不是「语义事件树」**：D-01 要求中立结构不依赖引擎；如果节点直接叫 `setBlock` / `insertEvents`，通用控制块与领域积木就会分裂成两套模型。通用节点 + schema 才能让内置块与注入块走同一条渲染/搜索/序列化路径（D-06）。
2. **具名键 vs 数组槽**：`bodies` / `values` 用字符串键是「参数 id / 槽 id」这一类字符串本身，符合项目「只有字符串 id 才允许字符串字面量」的例外；**不要**用数组下标表达 body，否则 schema 一改顺序就静默错位。键的**书写顺序**不参与语义，由规范化器统一排序。
3. **`raw` 是 unknown 的唯一逃生口**：未注册节点必须能原样写回。转译器遇到 `raw` 时直接发回原始载荷，只允许位置变化；UI 只显示 `type` + 参数 JSON 摘要（UI-SPEC §4.6）。
4. **两态表达式**：`values.condition` 既可以是 `{ kind: Blocks, blocks: [...] }`（结构化）也可以是 `{ kind: Code, code: '...' }`（手写 JS）。二者互斥；同时存在时以 `Code` 为准（UI-SPEC §4.5），但**模型层应在解析时归一**，不要把这个歧义带到渲染层。
5. **触发器不进中立树**：`INeutralEvent.trigger` 是字符串 id，但真实触发器值（新引擎是 `EventTrigger` 数字枚举）必须由事件记录原样保留；转译器只改它被用户改过的那一个字段。否则「未知触发器」无法原样写回。

**序列化与确定性**

- 写出格式：严格 JSON、2 空格缩进、LF、无尾随换行（与 `serializeTableText` 的 `JSON.stringify(value, null, 2)` 同源，`[VERIFIED: packages/libs/editor-impl/src/shared/jsonc/tableText.ts:110-114]` → `const body = JSON.stringify(value, null, 2) ?? '';`）。
- 读入格式：先严格 `JSON.parse`，失败再 `JSON5.parse`（与 `parseTableText` 的两段式一致，`[VERIFIED: packages/libs/editor-impl/src/shared/jsonc/tableText.ts:63-101]`）。
- **规范化键序**：规范化器重建对象，按固定顺序写顶层（`version, trigger, blocks`）、节点（`type, params, bodies, values, raw`），参数/body/value 键按 schema 声明顺序、schema 未声明的剩余键按字母序。`JSON.stringify` 只保证插入顺序，**不保证**调用方传来的对象顺序一致；不规范化就无法通过「同一棵树两种构造顺序 → 同一文本」的测试。
- **数字**：只允许有限数；`NaN` / `Infinity` 在 UI 的 `InputNumber` 层与规范化层双层拒绝（UI-SPEC §4.2）。
- **不安全键**：解析出的 `params` / `bodies` / `values` / `raw` 必须过滤 `__proto__` / `constructor` / `prototype`。仓库已有同一套先例：`[VERIFIED: packages/libs/editor-impl/src/asset/model/assetDefaults.ts:29]` → `return key === '__proto__' || key === 'constructor' || key === 'prototype';`。
- **不变量**：`serialize(parse(serialize(x))) === serialize(x)`；`parse(serialize(x))` 与 `x` 在规范化后深等。这两条是 Q6 的核心单测。

**与地图先例的关系**：`IMapDocument` 是「编辑器自有文档模型」的现成形状（`[VERIFIED: packages/libs/editor-impl/src/map/types.ts:353-370]` → `export interface IMapDocument { ... readonly layers: readonly IMapLayer[]; ... }`），宿主侧 `toMapDocument` / `applyMapDataSection` / `writeMapRecord` 是「双向搬运 + 只替换自己那一块」的现成分工（`[VERIFIED: packages/apps/editor-dev/src/backend/mapFiles.ts:564-597]`、`[VERIFIED: packages/apps/editor-dev/src/backend/mapFiles.ts:609-634]`、`[VERIFIED: packages/apps/editor-dev/src/backend/mapFiles.ts:436-441]`）。事件编辑器照此分工：编辑器只产出中立事件，宿主只替换事件集里的一个条目。

### Q2. 积木 schema + 注册表

**结论：注册表是组合根创建的类实例；`registerBlock` 是 `registerPack` 的单块语法糖；整包先校验后提交，任何 error 都不落任何块。**

必须抄的契约形状（旧注册表已验证过这套「诊断 + 回滚」）：

- `RegistryDiagnostic`: `level: 'error' | 'warning'` + `code` + `message` + `packId?` + `blockType?` + `input?`（`[VERIFIED: packages/apps/editor/src/blockly/registry/types.ts:182-189]`）。
- `RegisterPackResult`: `ok` + `diagnostics` + `registeredBlockTypes`（`[VERIFIED: packages/apps/editor/src/blockly/registry/types.ts:195-199]`）。
- `BlocklyBlockPack`: `id` + `version` + `blocks` (+ `categories?`)（`[VERIFIED: packages/apps/editor/src/blockly/registry/types.ts:167-172]`）。
- 旧 `BlockRegistry.registerPack` 先 `validatePack`，有 error 直接 `return { ok: false, diagnostics, registeredBlockTypes: [] }`，**不做任何写入**（`[VERIFIED: packages/apps/editor/src/blockly/registry/index.ts:544-578]`）。
- 旧 `replacePack` 在替换失败时用旧 pack 回滚（`[VERIFIED: packages/apps/editor/src/blockly/registry/index.ts:592-599]` → `if (!result.ok && previous) this.registerPack(previous.pack, previous.options);`）。

新注册表要求：

1. **per-instance**：`Map` 字段放在类实例里；模块级只允许 `Object.freeze(...)` / `as const` / 工厂函数。`coreModuleState` 门禁对 `packages/libs/{editor-core,editor-impl}/**` 生产源码禁用模块级 `let`/`var` 和「`const` + 数组/对象/Map/Set」；`Object.freeze({...})` 与 `{...} as const` 是结构性豁免（`[VERIFIED: eslint.config.js:154-180]` 的选择器；`[VERIFIED: scripts/verify/coreModuleState.js:56-60]`）。
2. **内置块也走同一接口**：`createBuiltinBlocks()` 返回 schema 数组，注册表构造/初始化时调用 `BlockRegistry.registerPack({ id, version, blocks: createBuiltinBlocks() })`。这样内置块与注入了同一张表、同一个搜索、同一条渲染路径（D-06）。

   建议内置 pack（分类只用于搜索分组与 Muted 后缀，不用颜色）：

   | 分类 | type id（提案） | 名称 | 参数 | body / value 槽 |
   |------|----------------|------|------|-----------------|
   | 流程 | `control.if` | 条件 | — | `condition` value；`then` body；`else` body |
   | 流程 | `control.loop` | 循环 | — | `condition` value；`body` body |
   | 流程 | `control.return` | 返回值 | — | `value` value |
   | 数据 | `data.variable` | 变量 | `name`（短文本）、`initial`（可选 value） | — |
   | 数据 | `data.text` | 文本 | `text`（短文本/长文本） | — |
   | 调用 | `call.externalEvent` | 插入外部事件 | `eventId`（事件选择，可搜索） | — |
   | 注释 | `comment.note` | 注释 | `text`（长文本，斜体 Muted） | — |

   `control.if` 的 `condition` 槽与 `control.return` 的 `value` 槽都必须支持「结构化子块 / 手写 JS」两态；`data.variable` 的 `initial` 是可选 value 槽。内置块的 `type id` 是字符串 id（属于「字符串本身」例外），不是 UI 文案。
3. **两级接口**：`registerBlock(schema)` 内部转成单块 pack 再走 `registerPack`（旧 `BlockRegistry.register` 的做法，`[VERIFIED: packages/apps/editor/src/blockly/registry/index.ts:529-540]`）。
4. **诊断不抛异常**：所有失败（重名、pack id/version 非法、schema 字段缺失、参数 kind 未知、默认值类型不符、body/value 槽重名）都进 diagnostics；调用方读 `ok`。
5. **原子性**：validate 阶段只读不写；commit 阶段才写 maps。`replacePack` 失败恢复旧 pack。
6. **未知块兜底**：注册表只管「查 schema」；渲染层查不到就按 unknown 渲染；转译器**不依赖注册表**，`raw` 直接透传。否则插件卸载后旧事件会丢数据。
7. **参数 kind**：UI-SPEC 只列了 bool / enum / number / 短文本 / 长文本-代码 / 坐标 / 素材；演示需要的领域块还有**数组/对象参数**（`ObjectMoveStep[]`）和**数字或字符串联合**（`tile: number | string`）。接口计划需要补一个「原始值（JSON/文本）」kind，渲染为代码 chip + 弹层，值以字符串或已解析 JSON 保存，由宿主转译器决定语义。这是本阶段必须显式决定的一项。

### Q3. 事件集端口 + 转译器 + 新引擎事件模型

**方向：**

```
宿主（组合根）
  ├─ IEventSetPort（宿主→编辑器）：list / read / write / create / remove
  ├─ IEventTranslator（宿主注入）：real → neutral（打开时一次）/ neutral → real（保存与只读预览）
  ├─ 触发器清单（宿主注入）：{ id, label, description? }[]
  └─ 能力：copy / pointSelect / assetPicker（复用现有接口）

编辑器（editor-impl/event）
  ├─ 中立树 + 规范化（纯函数）
  ├─ BlockRegistry（组合根创建，注入）
  ├─ 面板/组件（只碰注入面）
  └─ IEventCatalog（编辑器对外的只读查询面，由 createEventCatalog(port) 或宿主实现）
```

**事件集记录**建议包含 `{ id, trigger, data }`：

- `id` 字符串，规则由发起方决定；编辑器只校验「非空、无空白、不以 `@internal` 开头、不重复」（UI-SPEC 文案）。
- `trigger` 是宿主的**真实值**（新引擎是数字枚举），必须原样保留；目录只用于显示 label。
- `data` 是转译器的输入/输出（宿主真实格式，编辑器不解释）。

**端口方法**：`list()` / `read(id)` / `write(id, record)` / `create(id, record)` / `remove(id)`。失败用 rejected Promise（与 `IMapEditorCapabilities` 的宿主能力一致）；读不到返回 `null`，不要用异常区分「不存在」与「读失败」（`IMapEditorCapabilities.openMap` 用 reject，`IMapListResult.missingIds` 用集合表达缺失，可参考其取舍，`[VERIFIED: packages/libs/editor-impl/src/map/types.ts:470-508]`）。

**转译器**：`toNeutral(record)` 与 `toReal(neutral)` 各返回一个带 `ok` / `diagnostics` / `value` 的结果对象；不要抛异常，也不要在编辑器内 `try/catch` 兜底（宿主自己决定错误文案）。`toReal` 必须是确定性纯函数：同一中立树两次调用输出逐字相同（D-02「看到的就是会写入的」）。

**新引擎事实（HIGH）：**

- `EventTrigger` 是 11 个成员的 const enum，数值从 `None` 到 `OnAfterChangeFloor`（`[VERIFIED: E:/github/template/src/node_modules/@user/data-common/src/event/types.ts:7-30]`，成员名逐字：`None, OnTouch, OnEnter, OnLeave, OnBeforeBattle, OnAfterBattle, OnBeforeOpenDoor, OnAfterOpenDoor, OnAfterGetItem, OnBeforeChangeFloor, OnAfterChangeFloor`）。
- 事件对象是 `IReadonlyGameEvent` / `IGameEvent`，核心字段 `readonly rawEvent: Statement[];` 与 `readonly trigger: EventTrigger;`，可写方法 `setRaw(raw: Statement[]): void;` / `setTrigger(trigger: EventTrigger): void;`（`[VERIFIED: E:/github/template/src/node_modules/@user/data-common/src/event/types.ts:32-44]`、`[VERIFIED: E:/github/template/src/node_modules/@user/data-common/src/event/types.ts:58-73]`）。
- `Statement` 是 9 种语句的联合，`StatementType` 是数字枚举 `Expression = 0, Call = 1, Return = 2, If = 3, Switch = 4, Loop = 5, Break = 6, Continue = 7, Block = 8, Exit = 9, FunctionDeclare = 10`（`[VERIFIED: E:/github/template/node_modules/anon-tokyo/dist/index.d.ts:213-227]`）。
- `Expression` 是函数：`export declare type Expression = (env: Scope) => any;`（`[VERIFIED: E:/github/template/node_modules/anon-tokyo/dist/index.d.ts:91]`）。**所以真实事件体不是纯 JSON**——表达式只能以源码/函数存在。演示宿主若要用 JSON 表达真实格式，必须把表达式降级成手写 JS 文本或干脆不用表达式。
- 地图按点存事件 id：`readonly events: Record<number, Record<number, Record<number, string>>>;`，注释逐字为「外层键为图层纵深，中层键为图块位置索引，内层键为事件优先级」（`[VERIFIED: E:/github/template/packages-user/data-common/src/store/types.ts:274-275]`）。
- 模板内置了 7 个事件函数：`EventSetBlock` / `EventMoveBlock` / `EventRemoveBlock` / `EventMoveHero` / `EventStepHero` / `EventInsertEvents` / `EventInsertEvent`（`[VERIFIED: E:/github/template/src/data/event/registrations.ts:9-23]`），名字分别是 `setBlock` / `moveBlock` / `removeBlock` / `moveHero` / `stepHero` / `insertEvents` / `insertEvent`（例如 `[VERIFIED: E:/github/template/src/data/event/event.ts:47]` → `name: string = 'insertEvent';`）。这 7 个正好是演示领域块的来源。
- 参数形状：`ISetBlockEventParam { x, y, tile: number | string }`、`IMoveBlockEventParam { x, y, steps: readonly ObjectMoveStep[], keepEvent?, safe? }`、`IRemoveBlockEventParam { x, y, dynamic? }`、`IMoveHeroEventParam { steps }`、`IStepHeroEventParam {}`、`IInsertEventsEventParam { ids: readonly string[] }`、`IInsertEventEventParam = Statement[]`（`[VERIFIED: E:/github/template/src/data/event/types.ts:6-64]`）。
- **演示领域块的参数映射（接口计划必须决定）：**
  - `setBlock` 的 `tile: number | string` 不能用纯 `number` kind；用 `text` kind + 宿主转译器按「能转数字就转数字」处理，或新增 `numberOrText` kind。
  - `moveBlock` / `moveHero` 的 `steps: ObjectMoveStep[]` 在 UI-SPEC 的参数种类里没有对应项；演示可用 `json`/`code` kind（多行弹层，宿主 `JSON.parse`）承载，或本阶段先不把这两个块放进演示 pack。
  - `insertEvents` 的 `ids: string[]` 需要「事件 id 列表」参数；UI-SPEC 只给了单选 `Select`。演示可用逗号分隔文本，或新增 `eventIdList` kind（推荐后者，接口计划登记）。
  - `insertEvent` 的 `Statement[]` 就是「手写 JS / 原始语句」叶子；用 `code` kind，宿主原样放进真实数据。
- **事件集样例缺口**：`src/content` 下只有 `maps/`、`texture/`、`audio/`、`animation/`、`font/`、`defaults/` 与若干 `.jsonc` 表；没有事件体文件（目录枚举）。所有地图文件的 `"events"` 都是 `{}`（例如 `[VERIFIED: E:/github/template/src/content/maps/empty.jsonc:180]` → `"events": {},`），而 `"startEvent": "game-start"` 只出现在 core 配置里（`[VERIFIED: E:/github/template/src/content/core.jsonc:23]`），模板里没有任何 `game-start` 的定义。**没有可参考的真实事件集格式**，这是宿主演示必须自造的部分，也是最大不确定性（见 Open Questions）。

**只读查询面（D-13）**：建议 `createEventCatalog(port)` 返回 `{ list(): Promise<readonly IEventMeta[]>; getMeta(id): Promise<IEventMeta | null> }`。这样宿主不必再写一遍；查询面与事件集端口方向相反，但共享同一份宿主数据。`IEventMeta` 至少 `{ id, trigger }`，`isInternal` 可由 id 前缀派生（不在宿主数据里存）。

### Q4. 缩进树编辑器的实现可行性

**结论：可行；难点不在「一行一块」，而在「稳定 key + 变行高 + 拖拽让位 + 500 行性能」。**

1. **渲染**：把树按前序压平成可见行（`{ node, depth, path, parentPath, indexInParent }`），折叠状态只影响压平（不写模型、不进撤销）。每行 `padding-left: depth * 16 + 8`，缩进引导线用伪元素或绝对定位的 1px 竖线。单一滚动容器就是树容器本身。
2. **稳定 key**：React key 不能用 `path`（拖动后全变、动画被打断）。建议在面板/视图里维护一个**会话级** `WeakMap<object, string>` 给节点分配稳定 id（不序列化）；或在节点上带一个不参与序列化的 `nodeKey`。这是拖拽 `transform` 让位动画能工作的前提。
3. **变行高**：UI-SPEC 允许 24px / 28px 两种行高（带内联控件 28px）。拖动开始时缓存每行 `getBoundingClientRect().height`（或 `offsetHeight`），插入线位置用累计高度算，不要假设固定行高。
4. **拖拽**：沿用 `MapListPage` 的指针模型——手柄 `pointerdown` 时 `setPointerCapture`（`[VERIFIED: packages/libs/editor-impl/src/map/components/MapListPage.tsx:197-201]` → `listRef.current?.setPointerCapture?.(event.pointerId);`），容器上监听 `pointermove` / `pointerup` / `pointercancel`。Pointer capture 的语义由规范保证：捕获后事件重定向到捕获元素；`pointerup` / `pointercancel` 会隐式释放（`[CITED: developer.mozilla.org/en-US/docs/Web/API/Pointer_events]`）。**与 `MapListPage` 的差异**：地图列表是扁平、固定 32px、无深度、无自动滚动、无让位动画；事件树有嵌套子树、水平吸附深度、自动滚动、变行高、非法落点。
5. **落点合法性（必须在纯函数里测）**：
   - 插入下标不能落在被拖子树内部（含自身）。
   - 目标深度 ≤ 插入点前一个兄弟的深度 + 1（不能隔层悬挂）。
   - 目标深度 ≥ 0，且不能超过「该位置允许的最大深度」。
   - 非法落点：插入线变 Muted、松手取消、不写模型（UI-SPEC §4.3）。
6. **让位动画**：拖动行保持原位 + `opacity: 0.4`；其余行按「被拖子树高度」做 `translateY(±h)`，`transition: transform 120ms ease-out`。被拖子树高度 = 拖动开始时缓存的子树总高；插入线随目标深度水平移动。`prefers-reduced-motion: reduce` 时只保留插入线。
7. **自动滚动**：指针进入滚动容器上下 24px 时，`requestAnimationFrame` 每帧滚 8px；`pointerup` / `pointercancel` / 组件卸载必须 `cancelAnimationFrame`。
8. **键盘重排**：手柄上 `↑/↓`（同级交换）、`Home/End`（同级首尾）、`Alt+→`（缩进为上一个兄弟的最后一个子块）、`Alt+←`（提升一级）。每次移动一条撤销；`aria-live` 播报。`MapListPage` 的键盘重排是直接调用 `props.onReorderMaps`（`[VERIFIED: packages/libs/editor-impl/src/map/components/MapListPage.tsx:273-289]`），可参考「越界/原地不动不写」的守卫。
9. **500+ 不虚拟化的可行性**：真正的成本是「每行都挂 antd `Select`/`InputNumber`」。建议**默认只渲染只读 chip**，仅当前选中行（或打开的下拉/弹层）挂载重控件；这与 UI-SPEC 的交互一致（枚举是「小按钮 + 点击才开 Select」、数字/短文本是「点击才变输入」）。这样 500 行仍是一个 DOM 节点/行，滚动容器单一，符合 UI-SPEC §9。若实测仍卡，再在后续阶段做虚拟化，不改行高/缩进/拖拽契约。
10. **jsdom 限制**：没有布局、没有 `PointerEvent`、没有 `setPointerCapture` 实现。现有测试用 `Object.defineProperty(window, 'PointerEvent', { ... value: MouseEvent })` 顶替（`[VERIFIED: packages/libs/editor-impl/src/map/__tests__/mapView.listdrag.test.tsx:131-135]`），并用 `getBoundingClientRect` 打桩造行矩形（同文件 52-101 行）。事件树的拖拽测试必须沿用这两招，并额外桩 `requestAnimationFrame`（或避免在测试里触发自动滚动）。

### Q5. 撤销/重做 + 保存/关闭语义

**撤销：接 `IEditorPanelContext.addUndoContext`，不新增第二套历史。**

- 契约：`addUndoContext(undo: IUndoable, context: IUndoContext<unknown>): void;`（`[VERIFIED: packages/libs/editor-core/src/panel/types.ts:120]`）。
- `IUndoContext` 有 `type` / `data` / `barrier?`，`barrier` 的含义逐字是「标记这条记录是不可撤销的屏障：撤销碰到即停，不跳过它」（`[VERIFIED: packages/libs/editor-core/src/undo/types.ts:3-10]`）。
- `UndoSystem.addUndoContext` 在 `maxUndoStep <= 0` 时直接返回；压栈后清空 redo（`[VERIFIED: packages/libs/editor-core/src/undo/undoSystem.ts:28-38]`）；`undo()` 遇到 `context.barrier === true` 时调用 `onUndoBlocked` 并返回 false（`[VERIFIED: packages/libs/editor-core/src/undo/undoSystem.ts:40-55]`）。
- 地图先例：`registerBarrier` 就是 `this.context.addUndoContext(this, { type: MapUndoType.Barrier, data, barrier: true });`（`[VERIFIED: packages/libs/editor-impl/src/map/mapPanel.ts:2379-2385]`）。
- 地图的 `undo` / `redo` 按 type 分派到 `applyCellUndo` / `applyPropertyUndo` / `applyLayersUndo`（`[VERIFIED: packages/libs/editor-impl/src/map/mapPanel.ts:2658-2668]`）。事件面板照此：`EventPanel.undo` / `EventPanel.redo` 按 `EventUndoType` 分派。

建议的 `EventUndoType`（数字 const enum，接口计划确认）：

| 成员 | 可撤销动作 | 载荷要点 |
|------|------------|----------|
| `Insert` | 插入积木（搜索/空树/body `+`） | `eventId` + 新根树（或 before/after 根树） |
| `Delete` | 删除积木（含子树） | `eventId` + before/after 根树 |
| `Move` | 拖动、键盘重排 | `eventId` + before/after 根树 |
| `Param` | 参数提交（布尔一次、数字/文本失焦或回车一次） | `eventId` + before/after 根树 |
| `Code` | 手写 JS 弹层「确定」 | `eventId` + before/after 根树 |
| `ReplaceTree` | 中立文本「应用到积木」 | `eventId` + before/after 根树 |
| `Trigger` | 触发器修改 | `eventId` + before/after 触发器值 |

**实现策略：整棵中立树 before/after 快照。** 每次编辑都是不可变替换，`undo`/`redo` 只把根树设回 before/after；不需要为每种操作写逆操作。500 块级别的树快照是可接受的内存成本，且最不容易出错。只有参数编辑要注意「一次提交 = 一条撤销」，不能在每次 keystroke 登记。

**不可撤销（登记屏障，不登记普通记录）：**

- 新建事件 / 删除事件：事件集变化，不是当前树的变化。登记 `barrier: true`，否则用户在新事件里按 Ctrl+Z 会把上一个事件的编辑撤掉。
- 切换事件：同一原因。切换前若有未保存改动，先走面板内三态；保存/丢弃完成后再登记屏障。
- 保存本身：不改树。
- 视图切换、折叠、选中、搜索、弹层开关：会话状态，不进撤销。

**防御性守卫**：每条撤销记录的 `data` 里带 `eventId`；`EventPanel.undo`/`EventPanel.redo` 发现 `eventId !== 当前事件 id` 时不套用（地图先例也是「回放时与当前文档 id 不一致就直接返回」，`[VERIFIED: packages/libs/editor-impl/src/map/types.ts:753-764]` 的 `IMapLayersUndoData` 注释）。屏障是主防线，id 守卫是第二道。

**保存 / 关闭：外壳契约与 UI-SPEC 的差异（重要）**

- 外壳在**切换标签**时只调用 `IEditorPanel.onSwitchOut`，其契约逐字为「这是此面板**唯一的落盘点**……实现必须在返回前把未保存改动全部写完。不允许弹确认框、也不允许把「是否保存」交给用户决定」（`[VERIFIED: packages/libs/editor-core/src/panel/types.ts:217-225]`）。地图的实现就是 `async onSwitchOut(): Promise<void> { await this.save(); }`（`[VERIFIED: packages/libs/editor-impl/src/map/mapPanel.ts:2702-2707]`）。
- 外壳在**用户关闭标签**时优先调用 `IEditorPanel.onRequestClose`，返回三态 `PanelCloseChoice`（`[VERIFIED: packages/libs/editor-core/src/panel/types.ts:6-13]`，成员逐字为 `Save`、`Discard`、`Cancel`；钩子在 `[VERIFIED: packages/libs/editor-core/src/panel/types.ts:133-142]` → `onRequestClose?(): Promise<PanelCloseChoice>;`）。
- UI-SPEC §2 写的是「复用外壳的关闭三态（`onBeforeClose` + 共享 `PanelCloseDialog`）」。**`onBeforeClose` 是旧语义**，外壳优先 `onRequestClose`；计划应写 `onRequestClose`，不要写 `onBeforeClose`。
- `onDiscard` 的契约是「面板据此清掉内存里的脏状态，使 `IEditorPanel.dispose` 的兜底保存成为空操作」（`[VERIFIED: packages/libs/editor-core/src/panel/types.ts:144-150]`）；地图实现为重置基线（`[VERIFIED: packages/libs/editor-impl/src/map/mapPanel.ts:949-957]`）。
- **面板内切换事件**不是外壳的标签切换，所以可以（也必须）自己弹三态。UI-SPEC §2 的文案与共享 `PanelCloseDialog` 的固定文案不同：共享弹窗标题是「有未保存的改动」，正文是「当前面板还有未保存的改动。关闭前要保存吗？」（`[VERIFIED: packages/libs/editor-impl/src/shared/panelDialogs/PanelCloseDialog.tsx:22]`、同文件 82 行），按钮是「取消 / 不保存关闭 / 保存并关闭」。**两个选择**：(a) 新建 `EventSwitchDialog`（UI-SPEC 提案名），复刻 `.edlg-*` 样式；(b) 给共享 `PanelCloseDialog` 增加可选文案 props（向后兼容，但会动共享组件）。研究推荐 (a)，避免影响表格/地图既有测试；接口计划确认。
- 保存成功后必须把当前树设为新基线并清「未保存」；保存失败保留脏状态与草稿，错误进通知行（UI-SPEC §8）。
- 只读真实格式视图的「复制」必须走注入的 `ICopyCapability.copyText`；`navigator` 在 `editor-impl` 内被门禁禁用（见 Q6），不能用 `navigator.clipboard` 兜底。

### Q6. 测试策略与必须保持绿色的结构门禁

**测试框架（现有，不需新增依赖）**

- `editor-impl`：Vitest 4，`jsdom`，`include: ['src/**/*.test.{ts,tsx}']`，`setupFiles: ['src/__tests__/mapPolyfill.ts']`，`css: true`，React 插件带 `babel-plugin-react-compiler`（`[VERIFIED: packages/libs/editor-impl/vitest.config.ts:6-27]`）。
- `editor-dev`：Vitest，`jsdom`，`testTimeout: 15000`，`setupFiles: ['src/__tests__/mapPolyfill.ts']`（`[VERIFIED: packages/apps/editor-dev/vitest.config.ts]`）。
- 常用命令：`pnpm --filter @motajs/editor-impl test`、`pnpm --filter @motajs/editor-dev test`、`pnpm --filter @motajs/editor-impl typecheck`、`pnpm --filter @motajs/editor-dev typecheck`。
- 组件测试用 `@testing-library/react` + `configure({ testIdAttribute: 'data-test-id' })`（地图/代码/开发宿主测试都这么做，例如 `[VERIFIED: packages/libs/editor-impl/src/map/__tests__/mapView.listdrag.test.tsx:6]`）。

**测试分层**

| 层 | 测什么 | 关键点 |
|----|--------|--------|
| 纯函数 | 树操作（插入/删除/移动/改参数/压平/查找）、规范化、事件 id 校验、schema 校验 | 不渲染、不碰 DOM；表驱动；确定性 |
| 注册表 | 重复 type、pack 元数据非法、未知参数 kind、默认值类型不符、整包回滚、`replacePack` 恢复、内置 pack | 断言 `ok` + `diagnostics`；断言失败后注册表状态未变 |
| 转译器契约 | 演示转译器的 `toNeutral` / `toReal` 往返、`toReal` 两次输出逐字相同、`raw` 透传 | 用一个固定 fixture；不做「任意真实格式」的承诺 |
| 组件 | `BlockTree` 渲染/折叠/参数提交/搜索/unknown/表达式槽、拖拽、键盘重排 | 拖拽用矩形打桩 + `PointerEvent = MouseEvent`；`document` 在 `editor-impl` 内被禁，测试用 `screen` / `container.ownerDocument` |
| 面板 | 事件列表四态、新建/删除、未保存切换三态、保存成功/失败、关闭三态、三视图切换、文本应用/还原/解析失败、复制成功/失败/无能力 | 用假端口 + 假转译器；不碰真实文件 |
| 开发宿主 | 注册面板类型 → 打开 → 编辑 → 保存 → 重开读回；内部事件锁定；中立文本→树→真实文本 | 复用 `MemoryBackend`；真实 `createEventPanelType` |

**拖拽测试的具体做法（已验证的 map 先例）**

- `Object.defineProperty(window, 'PointerEvent', { configurable: true, writable: true, value: MouseEvent });`（`[VERIFIED: packages/libs/editor-impl/src/map/__tests__/mapView.listdrag.test.tsx:131-135]`）。
- `vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(...)` 按 `data-test-id` 返回递增矩形（同文件 52-101 行）。
- `fireEvent.pointerDown/editMove/pointerUp`；断言插入线出现/消失、`onReorder` 调用一次、原地不动不写、拖出取消。

**不需要 `fakeMonaco`**：事件子路径不加载 Monaco（A-04）；`editor-dev/src/__tests__/fakeMonaco.tsx` 只服务代码面板测试。事件树的替身是「假事件集端口 + 假转译器 + 假 schema」，放在 `src/event/__tests__/fixtures.ts`。
- 事件树额外需要：子树整体移动、非法落点（父块拖进自己的子树）、水平深度吸附、`pointercancel` 取消、键盘重排。

**结构门禁（必须全绿）**

| 门禁 | 扫描范围 | 对 `event` 的结论 |
|------|----------|------------------|
| `node scripts/verify/coreBoundaries.js` | cruise `packages/libs/editor-core/src` + `packages/libs/editor-impl/src` 全树 | **无需加探针路径**；新目录自动被扫描（`[VERIFIED: scripts/verify/coreBoundaries.js:45-47]` → `const CORE_LIBS = ['packages/libs/editor-core/src', 'packages/libs/editor-impl/src'];`）。它还会做「能力互斥」「底层不触达真实文件系统」「PKG-03 负极性」等真实 fixture 断言（同脚本 52-99 行）。当前依赖规则 `.dependencyCruiser.cjs` 的能力目录列表是 `code|table|map|asset|explorer`，**不含 `event`**（`[VERIFIED: .dependencyCruiser.cjs:54-61]`）——建议在实现计划里把 `event` 补进 from/to 列表，否则「event 不得 import 其他能力」与「其他能力不得 import event」都没有机器保证。 |
| `node scripts/verify/coreModuleState.js` | `packages/libs/editor-core/src` + `packages/libs/editor-impl/src`，含测试文件（Block A 不禁测试） | 新目录自动覆盖（`[VERIFIED: scripts/verify/coreModuleState.js:46-47]` → `const CORE_LIBS = ['packages/libs/editor-core/src', 'packages/libs/editor-impl/src'];`）。禁用全局逐字为 `['fetch', 'document', 'navigator', 'localStorage', 'XMLHttpRequest']`（`[VERIFIED: scripts/verify/coreModuleState.js:52]`）。**测试里也不能写 `document`**，用 `screen` / `ownerDocument`。Block B 的模块状态规则对 `editor-impl` 生产源码生效（`[VERIFIED: eslint.config.js:165-195]`、`[VERIFIED: scripts/verify/coreModuleState.js:54-59]`）。 |
| `node scripts/verify/coreImportType.js` | 两个包的 `src` 全树 | 新目录自动覆盖；禁止 `import type`。 |
| `node scripts/verify/coreEngineNeutral.js` | **只扫 `packages/libs/editor-core/src`** | 与 `event` 无关；`editor-impl` 是默认实现，本来就可以用 `tower/floor/autotile` 这类词（`[VERIFIED: scripts/verify/coreEngineNeutral.js:49]` → `const CORE_LIBS = ['packages/libs/editor-core/src'];`）。**不要**把 `event` 加进这个门禁。 |
| `node scripts/verify/implExports.js` | `editor-impl/package.json` exports + `02-.../subpathStatus.json` | **当前已经是红的，且被 04.2-12 明确排除**：`EXPECTED_SUBPATHS` 是 8 项，不含 `./explorer`；`subpathStatus.json` 不存在（`[VERIFIED: scripts/verify/implExports.js:45, 155-162]`；`[VERIFIED: .planning/phases/04.2-panel-content-decoupling/04.2-12-SUMMARY.md:180]`）。不要把 `implExports` 当作本阶段的绿色验收门禁；`./event` 的 exports 由 `typecheck` + 宿主 import + 边界 cruise 覆盖即可。若要修复它，需要同一计划同时补 `./explorer` 与 `subpathStatus.json`，属额外范围。 |
| `pnpm lint` / `pnpm format:check` / `pnpm typecheck` | 全仓 | 必须 exit 0。 |

**其他必须保持的行为**：`pnpm --filter @motajs/editor-impl test` 与 `pnpm --filter @motajs/editor-dev test` 全绿；`IEventEditorOpener` 与表格事件字段的现有测试不得回归（本阶段不改它们，D-14）。

### Q7. 包接线

1. `packages/libs/editor-impl/package.json` 的 `exports` 当前是 9 项（`"."`, `"./code"`, `"./table"`, `"./shared"`, `"./map"`, `"./asset"`, `"./explorer"`, `"./shell"`, `"./react"`）（`[VERIFIED: packages/libs/editor-impl/package.json:10-20]`）。新增一行：`"./event": "./src/event/index.ts"`。放在 `./explorer` 与 `./shell` 之间即可（顺序无语义）。
2. `sideEffects` 已经是 `["./src/**/*.css"]`（`[VERIFIED: packages/libs/editor-impl/package.json:6-8]`），所以 `event.css` 直接 `import '../event.css'` 就会被保留。**CSS 的导入位置按现有约定**：由渲染组件导入，而不是面板类或桶文件。先例：`MapPanelView.tsx` 第 1 行 `import '../map.css';`（`[VERIFIED: packages/libs/editor-impl/src/map/components/MapPanelView.tsx:1]`）、`CodePanelView.tsx` 第 8 行 `import '../code.css';`、`FileBrowser.tsx` 第 5 行 `import './file-browser.css';`。
3. 依赖：`antd` 已是 `peerDependencies` + `devDependencies`（`[VERIFIED: packages/libs/editor-impl/package.json:28, 61]`）；`json5` 已是 `dependencies`（`[VERIFIED: packages/libs/editor-impl/package.json:49]`）；`@tanstack/store` / `@tanstack/react-store` 已是 `dependencies`（同文件 44-45）。**不需要新增任何依赖**。`@ant-design/icons` 不存在，也不要新增（UI-SPEC A-02 / §Component Inventory）。
4. `src/event/index.ts` 只做同层 `export *`：`./types`、`./constants`、`./model`、`./registry`、`./components`、`./eventPanel`、`./eventPanelType`。不要从 `../react` 或 `../shared` 深转发（AGENTS A-5）。
5. **能力复用的 import 方向**：`IPointSelectOpener` / `IAssetPickerOpener` / `ICopyCapability` 都在 `src/react/capabilities.ts`（`[VERIFIED: packages/libs/editor-impl/src/react/capabilities.ts:57-93]`）；`react` 是共享接缝层，能力子路径可以 import 它（`react-and-shell-must-not-import-capabilities` 只禁止反方向，`[VERIFIED: .dependencyCruiser.cjs:46-51]`）。**`event` 不要 import `table` / `map` / `code`**；拖拽、状态块、弹窗等通用件如果确实要共享，放进 `shared`（但本阶段能不抽就不抽，避免动其他能力）。
6. **开发宿主接线**（`packages/apps/editor-dev/src/main.tsx`）：
   - 在顶层创建 `const eventRegistry = new BlockRegistry();`（组合根拥有，per-instance）。
   - `eventRegistry.registerPack({ id: 'demo', version: 1, blocks: createDemoBlocks() })`；内置块由 `event` 子路径的 `createBuiltinEventPack()` 提供。
   - `const eventDemo = registerEventDemo(core, backend, eventRegistry)`（新建 `src/demo/eventDemo.ts`，返回 `{ capabilities, seed, menus }` 或直接完成注册）。
   - `core.shellSystem.registerPanelType(createEventPanelType(eventDemo.capabilities));`。
   - 演示菜单项：注册一个「打开事件编辑器（演示事件）」的 `registerMenuItem`，通过 `core.shellSystem.openBlankTab()` + `openPanelInTab(tabId, EVENT_PANEL_TYPE_ID, { target: { eventId } })` 打开；再注册一个「模拟外部修改事件集」的菜单项（可选，A-07 本阶段不做冲突）。
   - `seedEventDemo(backend)` 往 `MemoryBackend` 写演示事件集（JSONC/JSON 均可，宿主自己定义）；内部事件 `@internal/...` 也种一条，用于验收锁定。
   - 面板类型**不要**声明 `canOpen` / `createOpenParam`：事件集不是路径资源，资源管理器不应把它列为候选；它只出现在「空白标签类型选择」与演示菜单里（`IEditorPanelType.canOpen?` / `createOpenParam?` 都是可选的，`[VERIFIED: packages/libs/editor-core/src/panel/types.ts:282-300]`）。
7. 开发宿主 `package.json` 已有 `@motajs/editor-impl`、`antd`、`react`、`vitest`、`jsdom`、`@testing-library/react`（`[VERIFIED: packages/apps/editor-dev/package.json]`），无需新增。

### Q8. UI-SPEC 开放问题 A-01…A-16 的代码侧结论

| # | 结论 | 依据 |
|---|------|------|
| A-01 | **成立**：不初始化 shadcn；antd 6.2.1 + `--editor-*` 变量是既有模式。 | `editor-impl` 的 `package.json` 有 `antd` peer；`map.css`/`code.css` 都是普通 CSS + 变量。 |
| A-02 | **成立**：无 `@ant-design/icons`；用内联 SVG。 | `[VERIFIED: packages/libs/editor-impl/package.json:41-52]` 依赖列表没有它。 |
| A-03 | **成立**：`navigator`、`document`、`fetch`、`localStorage`、`XMLHttpRequest` 都被禁；复制必须注入。 | `[VERIFIED: scripts/verify/coreModuleState.js:52]`。 |
| A-04 | **成立**：文本视图用 antd `Input.TextArea` + `<pre>`，不加载 Monaco；无新依赖。 | antd 已是 peer；`monaco-editor` 是 peer 但事件子路径不 import 即可。 |
| A-05 | **成立**：Pointer Events + `setPointerCapture`；jsdom 测试用 `MouseEvent` 顶替。 | `[VERIFIED: packages/libs/editor-impl/src/map/components/MapListPage.tsx:197-201]`；`[VERIFIED: packages/libs/editor-impl/src/map/__tests__/mapView.listdrag.test.tsx:131-135]`；规范见 `[CITED: developer.mozilla.org/en-US/docs/Web/API/Pointer_events]`。 |
| A-06 | **开放（产品）**：`event-{n}` 预填谁生成。建议编辑器只做「预填建议 + 唯一性校验」，最终 id 由用户输入；不做 id 生成器注入（D-12）。 | 需要用户确认。 |
| A-07 | **可落地**：不做外部冲突；`initialize` 与 `onSwitchIn` 刷新列表；新建/删除后刷新。 | `IEditorPanel.onSwitchIn` 存在（`[VERIFIED: packages/libs/editor-core/src/panel/types.ts:208-215]`）。 |
| A-08 | **可落地**：不虚拟化；用「只读 chip + 当前行挂载重控件」控制 500 行成本。 | 设计建议，`[ASSUMED]` 性能数字。 |
| A-09 | **开放（产品）**：是否加事件列表筛选框；本阶段建议不做。 | 需要用户确认。 |
| A-10 | **已定位**：外壳在 `window` 上监听 Ctrl/Cmd+Z，且**没有判断事件目标**（`[VERIFIED: packages/libs/editor-core/src/shell/shellSystem.ts:376-390]`）。因此文本域内 Ctrl+Z 会撤销整棵树。建议：在 `Input.TextArea` / `<pre>` 的 `onKeyDown` 里对 Ctrl/Cmd+Z / Shift+Z / Y 调 `event.stopPropagation()`，让文本控件走原生撤销；积木视图不拦截。 | 是否允许「文本视图原生撤销」需要用户确认；若不拦截，需在 UI 上说明。 |
| A-11 | **开放（产品）**：窄容器侧栏不折叠；保持 200px 最小宽。 | 需要用户确认。 |
| A-12 | **成立**：分类不用颜色，只用 Muted 后缀与搜索分组。 | UI-SPEC 已定；无代码阻碍。 |
| A-13 | **开放（产品）**：「插入外部事件」是否允许选 `@internal`。建议只列作者事件（与 D-12「内部事件由调用方决定」一致），接口保留「可插入范围」选项。 | 需要用户确认。 |
| A-14 | **开放（语义）**：内部事件允许改正文、禁止改触发器与删除。按 D-12 字面成立；若用户意图是「完全只读」需修订。 | 需要用户确认。 |
| A-15 | **成立**：三选项 `Segmented`（积木 / 中立结构 / 真实格式）可行。antd 6 的 `Segmented` 支持受控 `value` + `onChange`，`size` 为 `small`（24px）。 | `[CITED: ant.design/components/segmented]`（API 表：`value` / `onChange` / `size`）。 |
| A-16 | **成立**：只做基本 role/aria、焦点环、手柄键盘重排；完整 WCAG/roving tabindex/触摸不在本阶段。 | 范围声明。 |

**额外修正（UI-SPEC 与代码不一致，计划必须按代码写）**

- UI-SPEC §2 / §8 说的 `onBeforeClose` → 实际应实现 `IEditorPanel.onRequestClose`（外壳优先它，`[VERIFIED: packages/libs/editor-core/src/panel/types.ts:133-142]`）。
- UI-SPEC §2 的「关闭三态复用共享 `PanelCloseDialog`」→ 共享弹窗文案固定为「当前面板…」「保存并关闭 / 不保存关闭 / 取消」；**事件切换**的文案不同，建议独立组件。
- UI-SPEC §3 的「保存按钮禁用条件包含结构文本存在未应用且非法的修改」→ 需要面板同时持有「文本草稿 + 解析结果」，不能用受控 textarea 的即时值直接判断；状态设计要预留 `textDraft` / `textError`。

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|--------------|----------------|-----------|
| 事件集读写 / 新建 / 删除 | **Host（组合根）** | — | D-10 / D-11；编辑器不假设格式、不落盘 |
| 真实格式 ↔ 中立树转译 | **Host（注入的转译器）** | 编辑器只调用 | D-01；引擎语义不能进 `editor-impl/src/event` |
| 触发器清单 / 显示文案 | **Host** | 编辑器渲染 | 新引擎 `EventTrigger` 是引擎枚举，编辑器不能 import |
| 中立树模型 / 树操作 / 规范化序列化 | **`editor-impl/src/event`（纯函数）** | — | D-01；可单测、无 DOM |
| 积木 schema 注册表 | **`editor-impl/src/event`（类，组合根创建）** | 宿主/插件调用登记接口 | D-07；per-instance，无模块级单例 |
| 行块渲染 / 折叠 / 参数 UI / 搜索 / 拖拽 | **`editor-impl/src/event/components`** | — | D-05 / D-09；纯 props + Store |
| 面板数据层 / 撤销 / 脏状态 / 保存 | **`editor-impl/src/event/eventPanel.ts`** | 外壳 `UndoSystem` | D-09；实现 `IEditorPanel` |
| 面板类型注册 | **Host（组合根）** | — | ROADMAP 横切约束；能力包导出工厂，不自我装配 |
| 选点 / 素材 / 复制 | **Host（注入能力）** | 编辑器中转 | D-15；`document` / `navigator` 被禁 |
| 只读查询面 | **`editor-impl/src/event`（工厂）** | 宿主数据 | D-13；未来表格/地图消费 |

## Standard Stack

**本阶段不引入任何新的第三方库。** 全部使用仓库已有依赖：

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| TypeScript | 5.9.3（根 catalog） | 类型与实现 | 全仓统一 |
| React | 19.2.3 / 19.3.0（catalog） | 视图 | 既有面板都是 React |
| antd | 6.2.1（catalog） | Button / Input / InputNumber / Select / Checkbox / Segmented / Popover / Modal / Spin / Tooltip | `editor-impl` 的既有 UI 库，已声明 peer（`[VERIFIED: packages/libs/editor-impl/package.json:28]`） |
| `@tanstack/store` + `@tanstack/react-store` | catalog | 面板状态 → 视图快照 | 地图/代码面板同款（`MapPanelView` 用 `useStore`，`[VERIFIED: packages/libs/editor-impl/src/map/components/MapPanelView.tsx:2, 614]`） |
| `json5` | catalog | 中立结构宽松解析 | 已在 dependencies（`[VERIFIED: packages/libs/editor-impl/package.json:49]`），`shared/jsonc` 已用它 |
| Vitest + jsdom + @testing-library/react | catalog / 4.0.x / 26.1.0 | 单测与组件测试 | 既有测试栈 |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@motajs/editor-core` | workspace:* | `IEditorPanel` / `IEditorPanelType` / `IUndoContext` / `PanelCloseChoice` | 面板与撤销 |
| `@motajs/editor-impl/react` | workspace | `IPointSelectOpener` / `IAssetPickerOpener` / `ICopyCapability` | 交互注入 |
| `@motajs/editor-impl/shared` | workspace | `parseTableText` / `serializeTableText` / `PanelCloseDialog` | 解析约定、关闭弹窗样式 |
| `es-toolkit` | catalog | 深比较/工具 | 仅在确有必要时；不要为了 `isEqual` 引入新包 |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| 自研缩进树 | Blockly | D-05 已否决；500+ 块卡顿、旧交互无优势 |
| antd `Input.TextArea` 文本视图 | Monaco | A-04 已定；事件子路径不加载 Monaco，避免把 worker 拖进 jsdom |
| `navigator.clipboard` | 注入 `ICopyCapability` | `navigator` 被 `coreModuleState` 禁；注入是唯一合规路径 |
| 新增 `zod` / `ajv` 校验中立树 | 手写 normalize + 显式类型守卫 | `ajv` 已在 dependencies 但用于 JSON Schema 表格；中立树是内部结构，手写校验更轻、错误更可读。除非 schema 很复杂，不要引入第二套校验 |

**Installation:** 无（不新增依赖）。

## Package Legitimacy Audit

> 本阶段不安装任何来自公共 registry 的包。唯一新增的是本仓内的 `src/event` 子路径与 `package.json` 的一行 exports 映射。

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| 无新增 | — | — | — | — | — | 不适用 |

**Packages removed due to `SLOP` verdict:** none
**Packages flagged as suspicious `[SUS]`:** none

## Architecture Patterns

### System Architecture Diagram

```
┌──────────────────────────── 组合根 packages/apps/editor-dev/src/main.tsx ────────────────────────────┐
│  new EditorCore() + MemoryBackend                                                                     │
│  new BlockRegistry()  ── registerPack(内置 pack) ── registerPack(演示领域 pack)                       │
│  createDemoEventSet(backend)  ── list / read / write / create / remove                                │
│  createDemoTranslator()       ── toNeutral / toReal                                                   │
│  createEventPanelType({ registry, eventSet, translator, triggers, copy, pointSelect, asset })         │
│  core.shellSystem.registerPanelType(...)                                                              │
└───────────────────────────────────────────────┬───────────────────────────────────────────────────────┘
                                                │ 用户从空白标签类型选择 / 演示菜单打开
                                                ▼
┌──────────────────────────── editor-core ShellSystem ─────────────────────────────────────────────────┐
│  openPanelInTab(tabId, 'event-editor', openParam?)                                                   │
│    ├─ 创建实例 → EventPanel.initialize() → 读事件列表                                                │
│    ├─ 切换标签 → EventPanel.onSwitchIn()（刷新列表）/ onSwitchOut()（自动保存）                        │
│    └─ 关闭标签 → EventPanel.onRequestClose() → PanelCloseChoice                                      │
└───────────────────────────────────────────────┬───────────────────────────────────────────────────────┘
                                                ▼
┌──────────────────────────── editor-impl/src/event/eventPanel.ts ─────────────────────────────────────┐
│  EventPanel implements IEditorPanel                                                                   │
│  ├─ 持有：当前事件 id、中立树、基线树、触发器、视图模式、文本草稿、脏/保存态、弹层态                  │
│  ├─ 调端口：eventSet.list/read/write/create/remove                                                    │
│  ├─ 调转译：translator.toNeutral / toReal                                                             │
│  ├─ 调注册表：registry.getSchema(type) / listSchemas()                                                │
│  ├─ 撤销：context.addUndoContext(this, { type, data }) + barrier                                      │
│  └─ Store<IEventPanelViewState> ──► render() 返回缓存组件                                             │
└───────────────────────────────────────────────┬───────────────────────────────────────────────────────┘
                                                ▼
┌──────────────────────────── editor-impl/src/event/components/ ───────────────────────────────────────┐
│  EventPanelView：工具栏 + 左侧事件列表 + 视图条 + 内容区（唯一滚动容器）                              │
│  ├─ EventToolbar（id / 触发器 / 未保存 / 保存）                                                       │
│  ├─ EventList（自定义 / 内部分组、新建、删除确认）                                                    │
│  ├─ BlockTree（压平渲染、折叠、参数 chip、搜索、拖拽、键盘）                                          │
│  ├─ EventTextView（中立结构 JSON/JSON5 可编辑）                                                       │
│  ├─ EventRealTextView（只读 <pre> + 复制）                                                            │
│  └─ Popover / Modal（积木搜索、手写 JS、注释、切换事件三态、删除确认）                                │
└───────────────────────────────────────────────┬───────────────────────────────────────────────────────┘
                                                ▼
┌──────────────────────────── 纯函数模型层（无 DOM、无宿主） ──────────────────────────────────────────┐
│  tree.ts（压平/插入/删除/移动/改参数/路径）  normalize.ts（键序/不安全键/有限数）                    │
│  serialize.ts（JSON 写出 / JSON5 读入）      validation.ts（事件 id / 触发器 / 参数）                 │
│  registry.ts（schema 校验 + 诊断 + 原子提交）                                                        │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

数据流（一次「打开事件 → 改 → 保存」）：

1. 用户点事件列表某行 → `EventPanel.openEvent(id)` → 若有脏草稿先弹 `EventSwitchDialog`。
2. `eventSet.read(id)` 取到 `{ id, trigger, data }` → `translator.toNeutral(record)` → 中立树 + 基线。
3. 用户在积木树改参数 / 拖拽 / 搜索插入 → 纯函数返回新树 → `context.addUndoContext` → 发布 Store。
4. 用户点保存（或切走标签）→ 若中立文本有未应用草稿先应用（解析失败则拒绝）→ `translator.toReal(neutral)` → `eventSet.write(id, record)` → 成功后把当前树设为基线。
5. 用户切到「真实格式」→ 每次进入都重新 `toReal`，显示的就是会写入的内容；「复制」走注入的 `ICopyCapability.copyText`。

### Recommended Project Structure

```
packages/libs/editor-impl/src/event/
├── constants.ts              # 面板类型 id、显示名、事件前缀、视图模式文案、搜索分类
├── types.ts                  # 中立节点/槽/事件、schema、诊断、注册表、事件集端口、转译器、查询面、视图状态、props
├── model/
│   ├── tree.ts               # 纯函数：压平、插入、删除、移动、重排、路径、子树查找
│   ├── normalize.ts          # 键序规范化、不安全键过滤、有限数校验
│   ├── serialize.ts          # 中立结构 JSON 写出 / JSON5 读入
│   ├── validation.ts         # 事件 id、触发器、参数值校验
│   └── index.ts
├── registry/
│   ├── registry.ts           # BlockRegistry 类：registerBlock / registerPack / replacePack / 查询
│   ├── builtin.ts            # createBuiltinEventPack()（条件/循环/变量/返回值/文本/注释/插入外部事件）
│   └── index.ts
├── eventSet.ts               # 事件集端口类型 + createEventCatalog(port) 只读查询面
├── eventPanel.ts             # EventPanel 数据层（implements IEditorPanel）
├── eventPanelType.ts         # createEventPanelType(capabilities) + 内联 SVG 图标
├── event.css                 # .eevent-*（UI-SPEC 提案前缀）
├── index.ts                  # 同层 export *
├── components/
│   ├── EventPanelView.tsx    # 面板根：工具栏 + 事件列表 + 视图条 + 内容区
│   ├── EventToolbar.tsx
│   ├── EventList.tsx
│   ├── EventListItem.tsx
│   ├── EventCreateRow.tsx
│   ├── EventEditorView.tsx   # 可复用组件（工具栏 + 视图条 + 内容区，不含列表）
│   ├── BlockTree.tsx
│   ├── BlockRow.tsx
│   ├── BlockParam.tsx
│   ├── BlockSearchPopover.tsx
│   ├── BlockCodePopover.tsx
│   ├── EventTextView.tsx
│   ├── EventRealTextView.tsx
│   ├── EventSwitchDialog.tsx
│   ├── EventDeleteDialog.tsx
│   ├── EventStatusBlock.tsx
│   └── index.ts
└── __tests__/
    ├── fixtures.ts           # 假端口 / 假转译器 / 测试用 schema
    ├── model.tree.test.ts
    ├── model.normalize.test.ts
    ├── model.serialize.test.ts
    ├── model.validation.test.ts
    ├── registry.test.ts
    ├── eventSet.test.ts
    ├── translator.test.ts
    ├── blockTree.test.tsx
    ├── blockDrag.test.tsx
    ├── blockSearch.test.tsx
    ├── eventPanel.test.tsx
    ├── eventPanelText.test.tsx
    ├── eventPanelSwitch.test.tsx
    └── eventPanelType.test.ts
```

### Pattern 1: 面板类型工厂（照 `createCodePanelType` / `createMapPanelType`）

**What:** 能力包只导出工厂，组合根把宿主能力闭包进去，返回冻结的面板类型对象。
**Why:** ROADMAP 横切约束「能力包只导出对象，不自我装配进 core」。
**Verified shape:** `export function createCodePanelType(capabilities: ICodeEditorCapabilities): IEditorPanelType {` + `return Object.freeze({ id: CODE_PANEL_TYPE_ID, name: CODE_PANEL_NAME, icon: createCodeIcon(), create: ... })`（`[VERIFIED: packages/libs/editor-impl/src/code/codePanelType.ts:54-62]`）。地图同样冻结（`[VERIFIED: packages/libs/editor-impl/src/map/mapPanelType.ts:53-55]` → `export function createMapPanelType(capabilities: IMapEditorCapabilities): IEditorPanelType {` / `return Object.freeze({` / `id: MAP_PANEL_TYPE_ID,`）。

### Pattern 2: 面板数据层 + Store 快照

**What:** `EventPanel` 持有全部可变状态，`publish` 合并进 `Store<IEventPanelViewState>`；`render()` 返回构造期缓存一次的组件。
**Verified shape:** `this.component = () => createElement(CodePanelView, { store: this.store, ... });` 与 `render(): FC { return this.component; }`（`[VERIFIED: packages/libs/editor-impl/src/code/codePanel.ts:193-195]`、`[VERIFIED: packages/libs/editor-impl/src/code/codePanel.ts:1162-1164]`）。

### Pattern 3: 撤销记录 + 屏障

**What:** 每次可逆编辑登记一条 `{ type, data }`；事件切换 / 新建 / 删除登记 `barrier: true`。
**Verified shape:** `this.context.addUndoContext(this, { type: MapUndoType.Barrier, data, barrier: true });`（`[VERIFIED: packages/libs/editor-impl/src/map/mapPanel.ts:2384]`）；`IUndoContext.barrier` 注释逐字「标记这条记录是不可撤销的屏障：撤销碰到即停，不跳过它」（`[VERIFIED: packages/libs/editor-core/src/undo/types.ts:9]`）。

### Pattern 4: 关闭三态

**What:** `onRequestClose()` 在脏时返回一个挂起的 Promise，由弹窗按钮 `resolve(PanelCloseChoice.*)` 结算。
**Verified shape:** 地图的 `onRequestClose` 打开弹窗并 `return new Promise<PanelCloseChoice>((resolve) => { this.closeDialogResolve = resolve; });`（`[VERIFIED: packages/libs/editor-impl/src/map/mapPanel.ts:938-947]`）；共享 `PanelCloseDialog` 只接展示态与 `onChoose`（`[VERIFIED: packages/libs/editor-impl/src/shared/panelDialogs/types.ts:6-18]`）。
**事件切换**用独立 `EventSwitchDialog`（文案不同，见 Q5）。

### Pattern 5: 指针拖拽（参照 `MapListPage`，按 Q4 扩展）

**What:** 手柄按下时捕获指针；容器上移动/松开；插入线绝对定位；非法/原地不写。
**Verified shape:** `listRef.current?.setPointerCapture?.(event.pointerId);`（`[VERIFIED: packages/libs/editor-impl/src/map/components/MapListPage.tsx:200]`）；容器同时监听 `onPointerMove` / `onPointerUp` / `onPointerCancel`（`[VERIFIED: packages/libs/editor-impl/src/map/components/MapListPage.tsx:311-314]`）；插入线是 `.emap-map-list-insert`（`[VERIFIED: packages/libs/editor-impl/src/map/components/MapListPage.tsx:347]`）。
**差异：** 事件树需要子树、深度、变行高、自动滚动、`transform` 让位；这些都要新增，不能照搬扁平列表的 `insertTop` 算法。

### Pattern 6: 注入能力（复用现有接口）

**What:** 事件编辑器需要选点 / 素材 / 复制时，复用 `react` 子路径的既有接口，不新造一套：
- `IPointSelectOpener.open(request: IPointSelectOpenRequest): Promise<IPointSelectResult | null>;`（`[VERIFIED: packages/libs/editor-impl/src/react/capabilities.ts:57-64]`）
- `IAssetPickerOpener.open(request: IAssetPickerOpenRequest): Promise<IAssetPickerResult | null>;`（`[VERIFIED: packages/libs/editor-impl/src/react/capabilities.ts:86-93]`）
- `ICopyCapability.copyText(text: string): Promise<void>;`（`[VERIFIED: packages/libs/editor-impl/src/react/capabilities.ts:78-84]`）

### Anti-Patterns to Avoid

- **在 `editor-impl/src/event` 里 import 引擎类型**（`EventTrigger` / `Statement` / `IGameEvent`）：直接违反 D-01 与边界方向；触发器/语句由宿主转译器解释。
- **做模块级注册表单例**：`coreModuleState` 会红；而且多宿主/多实例会互相污染。
- **把「真实格式」当 JSON 反解析**：D-02 明确禁止；真实格式只读，且新引擎的 `Expression` 根本不是 JSON。
- **用 `path` 当 React key**：拖动后所有 key 变化，让位动画失效、输入框失焦。
- **在每次 keystroke 登记撤销**：数字/短文本必须在失焦或 Enter 时提交一次。
- **用 `navigator.clipboard` 兜底**：门禁禁止 `navigator`；必须注入 `ICopyCapability`。
- **把 `PanelCloseDialog` 直接拿来做事件切换**：文案不匹配；要么独立组件，要么扩 props（并迁移测试）。
- **在 `event` 里 import `table` / `map` / `code`**：破坏能力互斥；共享件放 `shared` 或复制最小实现。

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| 撤销/重做 | 自己的历史栈 | `context.addUndoContext` + `UndoSystem` | 外壳已统一 Ctrl+Z / 重做、上限、屏障；自建会与表格/地图打架 |
| 关闭三态 | 自己的 Modal 逻辑 | `PanelCloseChoice` + 共享 `PanelCloseDialog`（或同款） | 外壳已定义语义；地图/表格/代码都这么做 |
| JSONC/JSON5 解析 | 手写宽松解析器 | `parseTableText` 的两段式（strict → JSON5）或直接 `json5` | 仓库已有统一解析结论；`json5` 已在依赖 |
| 选点/素材选择弹窗 | 再写一套 picker | `IPointSelectOpener` / `IAssetPickerOpener`（或 `CapabilityProvider` 的默认实现） | 已有 `PointPickerModal` / `MultiSelectModal` / `AssetCapabilityProvider` |
| 剪贴板 | `navigator.clipboard` | 注入 `ICopyCapability` | 门禁禁用 `navigator` |
| 指针捕获 | 自己监听全局 mousemove | `setPointerCapture` + `pointermove` / `pointerup` / `pointercancel` | 规范保证捕获期间事件重定向，避免丢事件 |
| 预览/执行用户脚本 | `eval` / `new Function` | **不执行**，只存文本 | D-03 明确不求值、不沙箱；安全 |
| 面板类型注册 | 包内 `install(core)` | 组合根 `registerPanelType(createEventPanelType(...))` | ROADMAP 横切约束 |

**Key insight:** 本阶段的复杂度集中在「树模型 + 拖拽几何 + 撤销语义」，不集中在基础设施；凡是外壳/共享层已有的（撤销、关闭、解析、能力接口、弹窗），一律复用。

## Common Pitfalls

### Pitfall 1: 全局 Ctrl+Z 抢走文本域的撤销

**What goes wrong:** 用户在中立结构 textarea 里按 Ctrl+Z，整棵积木树被撤销，文本没变。
**Why:** 外壳在 `window` 上监听 keydown，且不判断 `event.target`（`[VERIFIED: packages/libs/editor-core/src/shell/shellSystem.ts:376-390]`）。
**How to avoid:** 文本视图的 `onKeyDown` 对 Ctrl/Cmd+Z / Shift+Z / Y 调 `event.stopPropagation()`；积木视图不拦截。是否这样做需用户确认（A-10）。
**Warning signs:** 文本域撤销后树变化、文本不变。

### Pitfall 2: 在 `editor-impl` 里写 `document` / `navigator`

**What goes wrong:** `pnpm lint` / `coreModuleState` 直接红，测试文件也红。
**Why:** Block A 的 `no-restricted-globals` 覆盖两包全部 `.ts/.tsx`，包括 `src/**/__tests__/**`（`[VERIFIED: eslint.config.js:101]`、`[VERIFIED: scripts/verify/coreModuleState.js:52]`）。
**How to avoid:** 组件里用 `ref.current.ownerDocument`、RTL 的 `screen` / `container`；复制走注入；不用 `document.querySelector`。
**Warning signs:** `no-restricted-globals` 报错。

### Pitfall 3: 模块级常量容器

**What goes wrong:** `const BUILTIN_BLOCKS = [...]` 或 `const registry = new BlockRegistry()` 触发 `no-restricted-syntax`。
**Why:** 模块状态门禁只豁免 `Object.freeze(...)` / `as const`（`[VERIFIED: eslint.config.js:183-188]`）。
**How to avoid:** 内置块用 `createBuiltinEventPack()` 工厂函数返回；注册表由组合根 `new`；常量表 `Object.freeze([...])`。
**Warning signs:** `core 生产源码不得有模块级可变容器`。

### Pitfall 4: 路径 key 打断拖拽动画

**What goes wrong:** 拖动后行组件全部重挂，`transform` 过渡不生效、正在编辑的输入框失焦。
**Why:** 路径（`0.1.2`）在移动后必然变化。
**How to avoid:** 会话级 `WeakMap<node, string>` 分配稳定 key；或节点带不序列化的 `nodeKey`。
**Warning signs:** 拖动时行闪烁、输入框丢失焦点。

### Pitfall 5: 假设固定行高

**What goes wrong:** 插入线位置偏移、让位距离不对。
**Why:** UI-SPEC 允许 24px / 28px 两种行高，且参数 chip 可能换行。
**How to avoid:** 拖动开始时测量每行实际高度并缓存；插入线用累计高度。
**Warning signs:** 插入线落在两行之间但高亮行不对。

### Pitfall 6: 撤销跨事件污染

**What goes wrong:** 切到事件 B 后按 Ctrl+Z，事件 A 的编辑被撤销（或 B 的树被写成 A 的内容）。
**Why:** `UndoSystem` 是全局栈，不区分面板/事件。
**How to avoid:** 切换/新建/删除事件时登记 `barrier: true`；撤销载荷带 `eventId` 并在不匹配时跳过。
**Warning signs:** 切换事件后第一次撤销无效或改错事件。

### Pitfall 7: 未知积木丢数据

**What goes wrong:** 插件卸载后旧事件里的块被渲染成空行，保存后原载荷消失。
**Why:** 中立节点没有 `raw` 逃生口，或转译器依赖注册表。
**How to avoid:** 未知节点保留 `raw`；转译器遇到 `raw` 原样写回；UI 只读显示但允许移动/删除。
**Warning signs:** 保存前后真实格式的未知块字段消失。

### Pitfall 8: 把真实格式当 JSON

**What goes wrong:** 演示转译器写出「看起来像新引擎事件」的 JSON，但真实引擎的 `Expression` 是函数，导进引擎会失败。
**Why:** `[VERIFIED: E:/github/template/node_modules/anon-tokyo/dist/index.d.ts:91]` → `export declare type Expression = (env: Scope) => any;`。
**How to avoid:** 明确演示格式只是演示；真实格式由真正宿主实现；文档里写清楚「编辑器不承诺真实格式是 JSON」。
**Warning signs:** 有人拿演示 JSON 当引擎契约。

### Pitfall 9: 以为模板里有事件集样例

**What goes wrong:** 计划假设「按模板的事件集格式读写」，实现时找不到文件。
**Why:** `src/content` 没有事件体文件；地图 `events` 全空；`startEvent` 指向不存在的 `game-start`。
**How to avoid:** 演示宿主自造格式并在 `06-INTERFACE-NAME.md` / CONTEXT 的 Discretion 里登记；不要把它写成新引擎契约。
**Warning signs:** 搜索 `game-start` 只找到 core 配置。

### Pitfall 10: 把 `implExports.js` 当验收门禁

**What goes wrong:** 计划要求它 exit 0，但它当前就因为 `./explorer` 与缺失的 `subpathStatus.json` 是红的。
**Why:** `[VERIFIED: scripts/verify/implExports.js:45]` 只列 8 个 subpath；`[VERIFIED: .planning/phases/04.2-panel-content-decoupling/04.2-12-SUMMARY.md:180]` 明确记录该门禁本期已红并排除。
**How to avoid:** 本阶段验收用四个结构门禁 + typecheck + test + lint + format；`implExports` 的修复另立计划或明确排除。
**Warning signs:** 计划里出现 `node scripts/verify/implExports.js` 作为 must-pass。

### Pitfall 11: 500 行 × antd 重控件

**What goes wrong:** 打开 500 块事件时首屏卡 1–3 秒，滚动掉帧。
**Why:** 每行挂 `Select` / `InputNumber` / `Popover` 的成本远高于文本 chip。
**How to avoid:** 默认只读 chip，当前行/打开的弹层才挂重控件；不虚拟化也可行。
**Warning signs:** React Profiler 里 500 个 `Select` 同时 commit。

### Pitfall 12: 非法落点没拦住

**What goes wrong:** 父块被拖进自己的子树，树变成环 / 渲染栈溢出。
**Why:** 只按中点算下标的扁平算法不考虑子树归属。
**How to avoid:** 纯函数 `canDrop(tree, dragPath, targetIndex, targetDepth)`；测试覆盖「拖进自己子树」「隔层悬挂」「拖到根前」。
**Warning signs:** 拖动后树节点数量变多或递归爆栈。

### Pitfall 13: 在 DOM 移动后立即 `setPointerCapture`

**What goes wrong:** 捕获丢目标，拖动中断。
**Why:** 规范建议在 DOM 移动**之后**再 `setPointerCapture`（`[CITED: developer.mozilla.org/en-US/docs/Web/API/Pointer_events]`）。
**How to avoid:** 拖动期间不要移动被拖行 DOM；让位用 `transform`，不重排 DOM。
**Warning signs:** 拖到一半事件不再来了。

### Pitfall 14: JSON5 解析带来的原型污染

**What goes wrong:** 中立文本里的 `__proto__` 被 merge 进参数对象。
**Why:** `JSON5.parse` 会产出 `__proto__` 自有属性；后续 `Object.assign` / 展开可能污染。
**How to avoid:** 规范化时过滤 `__proto__` / `constructor` / `prototype`（仓库先例：`[VERIFIED: packages/libs/editor-impl/src/asset/model/assetDefaults.ts:29]`）。
**Warning signs:** 对象上出现意外属性。

## Code Examples

> 以下都是**骨架**，新名字待 `06-INTERFACE-NAME.md` 确认。带 `[VERIFIED]` 的行是仓库既有写法，照抄；其余新代码标记 `[ASSUMED]`。

### 面板类型工厂（照既有工厂）

```ts
// [VERIFIED: packages/libs/editor-impl/src/map/mapPanelType.ts:53-55] 的冻结形状
return Object.freeze({
  id: EVENT_PANEL_TYPE_ID,
  name: EVENT_PANEL_NAME,
  icon: createEventIcon(),
  create: (param: IEditorPanelFactoryParam): EventPanel => new EventPanel(param, capabilities),
});
```

### 撤销登记 + 屏障

```ts
// [VERIFIED: packages/libs/editor-impl/src/map/mapPanel.ts:2384] 的屏障写法
this.context.addUndoContext(this, { type: EventUndoType.Barrier, data, barrier: true });

// [VERIFIED: packages/libs/editor-core/src/panel/types.ts:120] 的签名
// addUndoContext(panel: IEditorPanel, context: IUndoContext<unknown>): void;
```

### 关闭三态（照地图）

```ts
// [VERIFIED: packages/libs/editor-impl/src/map/mapPanel.ts:938-947] 的形状
async onRequestClose(): Promise<PanelCloseChoice> {
  if (!this.isDirty()) return PanelCloseChoice.Save;

  this.publish({ closeDialog: { open: true } });

  return new Promise<PanelCloseChoice>((resolve) => {
    this.closeDialogResolve = resolve;
  });
}
```

### 指针捕获（照地图）

```ts
// [VERIFIED: packages/libs/editor-impl/src/map/components/MapListPage.tsx:197-201]
const handleDragPointerDown = (event: PointerEvent<HTMLElement>, path: string): void => {
  listRef.current?.setPointerCapture?.(event.pointerId);
  setDrag({ from: path, target: path, depth: depthOf(path), cancelled: false });
};
```

### 规范化序列化（新代码，`[ASSUMED]`）

```ts
// [ASSUMED] 纯函数；键序由 normalize 固定，JSON.stringify 只负责输出
export function serializeNeutralEvent(event: INeutralEvent): string {
  return JSON.stringify(normalizeNeutralEvent(event), null, 2);
}

export function parseNeutralEvent(text: string): INeutralEvent | null {
  try {
    return normalizeNeutralEvent(JSON.parse(text));
  } catch {
    try {
      return normalizeNeutralEvent(JSON5.parse(text));
    } catch {
      return null;
    }
  }
}
```

### 注册表原子提交（新代码，`[ASSUMED]`）

```ts
// [ASSUMED] 形状照 [VERIFIED: packages/apps/editor/src/blockly/registry/index.ts:544-578]
registerPack(pack: IEventBlockPack): IRegisterPackResult {
  const diagnostics = this.validatePack(pack);

  if (diagnostics.some((item) => item.level === RegisterDiagnosticLevel.Error)) {
    return { ok: false, diagnostics, registeredBlockTypes: [] };
  }

  // commit：此时才写 maps
  return { ok: true, diagnostics, registeredBlockTypes: this.commitPack(pack) };
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| 旧 Blockly 事件编辑器（`packages/apps/editor/src/Workbench/EventsEditor`） | 自研缩进树 + 中立树 + 注入转译 | Phase 6（D-05，2026-11-13） | 旧编辑器保留不删；新能力独立，后续再整合 |
| 旧注册表的声明式 Blockly schema + event mapping | 受类型约束的 TS schema + 通用行块树 | Phase 6（D-07） | 不复用旧格式；只复用「诊断 + 回滚」契约 |
| 事件体直接是 Blockly JSON / 旧 JSON5 | 新引擎 `Statement[]`（表达式是函数） | 新引擎 | 真实格式只能由宿主转译器产生；编辑器不假设 JSON |

**Deprecated/outdated:**

- `IEventEditorOpener` 的「传入整份内容字符串、返回字符串」语义：本阶段**保持现状**（D-14），但新面板不经过它；后续整合阶段再改造。
- `IEditorPanel.onBeforeClose`：旧语义；新代码用 `onRequestClose`。
- `implExports.js` 的 8-subpath 期望：已知过期（缺 `./explorer`），不要作为本阶段门禁。

## Assumptions Log

> 以下都是**未经用户确认**的取舍。计划/discuss 必须显式处理，不得静默当成锁定决策。

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | 中立结构是「通用行块树」，不是语义树 | Q1 | 形状一旦被 schema/测试围绕，改动牵动全部积木与转译器（D-01 已标 costly） |
| A2 | 规范化输出用严格 JSON、2 空格、LF、无尾随换行 | Q1 | 与宿主既有 `.jsonc` 风格不一致时需改序列化器与所有 golden 测试 |
| A3 | `bodies` / `values` 用字符串键（schema id） | Q1 | 若用户要求数组槽，接口与序列化都要改 |
| A4 | 触发器在事件记录里原样保留真实值 | Q3 | 若只存字符串 id，未知触发器保存后会丢原值 |
| A5 | 演示事件集用宿主自定义 JSON/JSONC；不冒充新引擎格式 | Q3 / Pitfall 9 | 若被当成引擎契约，后续真实宿主接入要重写 |
| A6 | 事件切换用独立 `EventSwitchDialog`，不改共享 `PanelCloseDialog` | Q5 / Q8 | 若扩共享组件，表格/地图测试可能受影响 |
| A7 | 文本视图拦截 Ctrl+Z（`stopPropagation`）走原生撤销 | Q8 A-10 | 若不拦截，用户会看到「文本没撤销、树被撤销」 |
| A8 | 500+ 不虚拟化，靠「只读 chip + 当前行挂重控件」控成本 | Q4 | 实测仍卡时需后续虚拟化，但不改契约 |
| A9 | 拖拽行高按实测缓存，不假设 24/28 固定 | Q4 / Pitfall 5 | 插入线偏移 |
| A10 | 内部事件允许改正文、禁止改触发器/删除 | Q8 A-14 | 若用户意图是完全只读，需改权限校验 |
| A11 | 「插入外部事件」默认只列作者事件 | Q8 A-13 | 若允许内部事件，选择器范围要变 |
| A12 | 事件 id 由用户输入，编辑器只给 `event-{n}` 预填建议 | Q8 A-06 | 若要求编辑器生成并保证唯一，需新增生成器/冲突处理 |
| A13 | 本阶段不做事件列表筛选框 / 侧栏折叠 | Q8 A-09 / A-11 | 事件很多时体验差，但属后续增强 |
| A14 | `implExports.js` 不作为本阶段验收门禁 | Q6 | 若强行要求绿，需额外修 `./explorer` 与 `subpathStatus.json` |
| A15 | 演示转译器用 JSON 表达 `setBlock` 等简单块，表达式只用手写 JS 文本 | Q3 / Pitfall 8 | 若演示要覆盖表达式结构化，需要更复杂的演示格式 |

## Open Questions (RESOLVED)

> 以下 8 条均已被后续计划采纳为确定做法；`RESOLVED:` 行说明采纳到哪份计划，事实内容未改动。

1. **新引擎事件集的真实格式是什么？**
   - What we know: 事件体是 `Statement[]`，表达式是函数；模板没有事件集样例；地图只存事件 id。
   - What's unclear: 真实工程里事件体写在哪个文件、用什么语法（TS 源码 / JSON / 自定义 DSL）。
   - Recommendation: 本阶段不承诺；演示格式由开发宿主自定义并在文档里标「demo only」。真实接入留给后续宿主阶段。
   - RESOLVED: 采纳为「演示转译器 + demo only」契约，由 Plan 05（转译器契约测试）与 Plan 06 / 13（开发宿主演示转译器）落地。

2. **「插入外部事件」是否允许 `@internal`？**
   - What we know: D-12 说内部事件由调用方决定；UI-SPEC 默认只列作者事件。
   - What's unclear: 产品语义。
   - Recommendation: 默认只列作者事件；接口留一个「可插入范围」选项，后续可开。
   - RESOLVED: 采纳「默认只列作者事件」，由 Plan 04（`call.externalEvent` 内置块）与 Plan 07（EventRef 控件只列作者事件）落地；范围选项留作后续扩展，不在本阶段实现。

3. **内部事件是否完全只读？**
   - What we know: D-12 字面是「不可新建/删除、触发器不可改」。
   - What's unclear: 正文是否可改。
   - Recommendation: 按字面允许改正文；若用户要求完全只读，改一处权限校验即可。
   - RESOLVED: 采纳 D-12 字面——内部事件不可新建 / 不可删除 / 触发器不可改、正文仍可编辑；由 Plan 10（锁定）与 Plan 13（演示验收）落地。

4. **事件 id 谁生成？**
   - What we know: D-12 不做 id 生成器注入。
   - What's unclear: 新建事件时是用户输入还是编辑器生成 `event-{n}`。
   - Recommendation: 编辑器预填 `event-{n}`、用户可改、提交时校验唯一。
   - RESOLVED: 采纳编辑器预填 + 提交校验，由 Plan 10（`EventCreateRow` / `validateEventId`）落地；不做 id 生成器注入（与 D-12 一致）。

5. **文本视图的 Ctrl+Z 语义**
   - What we know: 外壳全局监听且不判目标。
   - What's unclear: 用户是否接受「文本域原生撤销」。
   - Recommendation: 拦截并走原生撤销；若用户要求「文本改动也进树撤销」，则改为「应用后一次撤销」。
   - RESOLVED: 采纳「文本域拦截 Ctrl+Z 走原生撤销、应用后才进树撤销」，由 Plan 11（`EventTextView` / `onKeyDown`）落地；按 flagged assumption 记录。

6. **500+ 块的真实性能目标**
   - What we know: D-05 的动机是旧 Blockly 卡顿。
   - What's unclear: 目标帧率/首屏时间。
   - Recommendation: 先按不虚拟化 + 懒挂控件实现；用 500 块 fixture 做手工验收，再决定是否虚拟化。
   - RESOLVED: 采纳「不虚拟化 + 500 块 fixture 手工验收」，由 Plan 03（`createLargeEventTree`）与 Plan 14（UAT 第 2 条）落地。

7. **`--editor-accent` / `--editor-hover` 是否由产品宿主定义？**
   - What we know: `editor-impl` 的 CSS 已经用 `var(--editor-accent, #1677ff)`（`[VERIFIED: packages/libs/editor-impl/src/map/map.css:369-370]`、`[VERIFIED: packages/libs/editor-impl/src/code/code.css:41]`）与 `var(--editor-hover, rgba(0, 0, 0, 0.04))`（`[VERIFIED: packages/libs/editor-impl/src/shared/fileBrowser/file-browser.css:113]`）；`packages/apps/editor/src/css/editor.css` 只定义了 8 个变量，不含这两个（`[VERIFIED: packages/apps/editor/src/css/editor.css:5-23]`）。
   - What's unclear: 产品宿主是否补。
   - Recommendation: 一律带 fallback，不假设存在。
   - RESOLVED: 采纳「一律 `var(--editor-*, fallback)`，不假设宿主定义」，由 Plan 13（`event.css`）落地。

8. **可复用组件是否要暴露 `Store` 还是纯 props？**
   - What we know: 面板视图用 `Store` + `useStore`；嵌入式组件可能不想依赖 Store。
   - Recommendation: 组件对外用纯 props（`value` + `onChange`），面板内部再用 Store 包一层；接口计划确认。
   - RESOLVED: 采纳「`EventEditorView` 对外纯 props、面板内部用 Store」，由 Plan 02（props 接口）与 Plan 11（`EventEditorView` 抽取）落地；接口层命名在 Plan 01 确认。

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | 构建 / 测试 | ✓ | 仓库要求 `>=18`，CI 用 24 | — |
| pnpm | workspace | ✓ | `engines.pnpm: ">=12.5.1"` | — |
| Vitest | 单测/组件测试 | ✓ | editor-impl catalog `^4.0.16` | — |
| jsdom | DOM 测试 | ✓ | `26.1.0`（editor-impl devDeps） | — |
| `@testing-library/react` | 组件测试 | ✓ | `16.3.2` | — |
| antd | UI | ✓ | catalog `6.x`（peer + dev） | — |
| `json5` | 中立文本解析 | ✓ | catalog（dependencies） | 严格 JSON 先试；失败再报错 |
| `@tanstack/store` / `@tanstack/react-store` | 面板状态 | ✓ | catalog（dependencies） | 可用 React state 降级，但不建议 |
| 浏览器（手工验收） | 开发宿主 | ✓ | 现代浏览器 | — |
| 网络 | 不需要 | — | — | — |

**Missing dependencies with no fallback:** 无。
**Missing dependencies with fallback:** 无（不新增依赖）。

## Validation Architecture

> `workflow.nyquist_validation` 为 `true`（`[VERIFIED: .planning/config.json]` → `"nyquist_validation": true`），本节必须保留。

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 4（`editor-impl` catalog `^4.0.16`；`editor-dev` 同） |
| Config file | `packages/libs/editor-impl/vitest.config.ts`（jsdom + `mapPolyfill` + `css: true`）；`packages/apps/editor-dev/vitest.config.ts`（jsdom + `mapPolyfill` + `testTimeout: 15000`） |
| Quick run command | `pnpm --filter @motajs/editor-impl test` / `pnpm --filter @motajs/editor-dev test` |
| Full suite command | `pnpm test`（递归全包） |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| EVENT-01 | 中立树压平 / 插入 / 删除 / 移动 / 改参数 / 路径与子树查找 | unit | `pnpm --filter @motajs/editor-impl exec vitest run src/event/__tests__/model.tree.test.ts` | ❌ Wave 0 |
| EVENT-01 | 规范化：键序稳定、不安全键过滤、非有限数拒绝 | unit | `... run src/event/__tests__/model.normalize.test.ts` | ❌ Wave 0 |
| EVENT-01 | 中立结构序列化确定性 + JSON/JSON5 往返 | unit | `... run src/event/__tests__/model.serialize.test.ts` | ❌ Wave 0 |
| EVENT-01 | 事件 id / 触发器 / 参数值校验 | unit | `... run src/event/__tests__/model.validation.test.ts` | ❌ Wave 0 |
| EVENT-01 | 注册表：重复 type / 非法 pack / 未知参数 kind / 原子回滚 / `replacePack` 恢复 / 内置 pack | unit | `... run src/event/__tests__/registry.test.ts` | ❌ Wave 0 |
| EVENT-01 | 事件集端口契约 + 只读查询面（列表 / 元信息 / 缺失 id） | unit | `... run src/event/__tests__/eventSet.test.ts` | ❌ Wave 0 |
| EVENT-01 | 演示转译器：`toNeutral` / `toReal` 往返、`toReal` 两次逐字相同、`raw` 透传 | unit | `... run src/event/__tests__/translator.test.ts` | ❌ Wave 0 |
| EVENT-01 | 积木树渲染：行/缩进/折叠/参数 chip/unknown/表达式槽 | component | `... run src/event/__tests__/blockTree.test.tsx` | ❌ Wave 0 |
| EVENT-01 | 拖拽：插入线、让位、非法落点、取消、键盘重排 | component | `... run src/event/__tests__/blockDrag.test.tsx` | ❌ Wave 0 |
| EVENT-01 | 积木搜索：入口、过滤、分组、空结果、插入位置 | component | `... run src/event/__tests__/blockSearch.test.tsx` | ❌ Wave 0 |
| EVENT-01 | 面板：列表四态 + 新建/删除 + 保存成功/失败 + 关闭三态 | integration | `... run src/event/__tests__/eventPanel.test.tsx` | ❌ Wave 0 |
| EVENT-01 | 双视图：中立文本应用/还原/解析失败；真实格式只读/复制/无能力 | integration | `... run src/event/__tests__/eventPanelText.test.tsx` | ❌ Wave 0 |
| EVENT-01 | 未保存切换三态：保存并切换 / 不保存切换 / 取消 | integration | `... run src/event/__tests__/eventPanelSwitch.test.tsx` | ❌ Wave 0 |
| EVENT-01 | 面板类型：id / name / icon / `create` / 无 `canOpen` / 无 `createOpenParam` | unit | `... run src/event/__tests__/eventPanelType.test.ts` | ❌ Wave 0 |
| EVENT-01 | 开发宿主：注册 → 打开 → 编辑 → 保存 → 重开读回；内部事件锁定；双视图 | integration（editor-dev） | `pnpm --filter @motajs/editor-dev exec vitest run src/__tests__/devHostEvent.test.tsx` | ❌ Wave 0 |
| EVENT-01 | 三条成功判据的人工验收 | manual | `pnpm --filter @motajs/editor-dev dev`（127.0.0.1:1056） | ❌ |

### Sampling Rate

- **Per task commit:** `pnpm --filter @motajs/editor-impl test`（改开发宿主时加 `pnpm --filter @motajs/editor-dev test`）。
- **Per wave merge:** `pnpm test && pnpm typecheck && pnpm lint && node scripts/verify/coreBoundaries.js && node scripts/verify/coreModuleState.js && node scripts/verify/coreImportType.js && node scripts/verify/coreEngineNeutral.js`。
- **Phase gate:** 上面四门禁 + 三包 test/typecheck + `pnpm format:check` 全绿；不回归既有表格/地图/代码/素材行为。

### Wave 0 Gaps

- [ ] `src/event/__tests__/fixtures.ts` — 假事件集端口 / 假转译器 / 测试用 schema / 500 块 fixture。
- [ ] `src/event/__tests__/model.tree.test.ts` — 覆盖 EVENT-01 的树操作。
- [ ] `src/event/__tests__/model.normalize.test.ts` — 覆盖确定性。
- [ ] `src/event/__tests__/model.serialize.test.ts` — 覆盖 JSON/JSON5 往返。
- [ ] `src/event/__tests__/model.validation.test.ts` — 覆盖事件 id / 参数校验。
- [ ] `src/event/__tests__/registry.test.ts` — 覆盖诊断 + 回滚。
- [ ] `src/event/__tests__/eventSet.test.ts` — 覆盖端口与查询面。
- [ ] `src/event/__tests__/translator.test.ts` — 覆盖演示转译器契约。
- [ ] `src/event/__tests__/blockTree.test.tsx` — 覆盖渲染与折叠。
- [ ] `src/event/__tests__/blockDrag.test.tsx` — 覆盖拖拽（需要矩形打桩 + PointerEvent 顶替 + rAF 桩）。
- [ ] `src/event/__tests__/blockSearch.test.tsx` — 覆盖搜索。
- [ ] `src/event/__tests__/eventPanel.test.tsx` — 覆盖面板主链路。
- [ ] `src/event/__tests__/eventPanelText.test.tsx` — 覆盖双视图。
- [ ] `src/event/__tests__/eventPanelSwitch.test.tsx` — 覆盖未保存切换。
- [ ] `src/event/__tests__/eventPanelType.test.ts` — 覆盖面板类型。
- [ ] `packages/apps/editor-dev/src/__tests__/devHostEvent.test.tsx` — 覆盖开发宿主端到端。
- [ ] 无框架缺口：Vitest / jsdom / RTL 都已在 `editor-impl` devDependencies；不新增测试依赖。

## Security Domain

> `security_enforcement` 为 `true`、`security_asvs_level` 为 1（`[VERIFIED: .planning/config.json]`）。本阶段是纯前端编辑器能力，无网络、无认证、无服务端。

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | 不适用 |
| V3 Session Management | no | 不适用 |
| V4 Access Control | no（本阶段无文件/资源访问） | 事件集端口由宿主注入；`@internal` 锁定是产品规则，不是 ASVS 访问控制 |
| V5 Input Validation | **yes** | 事件 id 校验、中立 JSON/JSON5 解析 + 形状校验、参数类型/有限数校验、不安全键过滤 |
| V6 Cryptography | no | 不适用 |

### Known Threat Patterns for `editor-impl/event`

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| 原型污染（中立文本里的 `__proto__` / `constructor` / `prototype`） | Tampering | 规范化时过滤不安全键；仓库先例 `[VERIFIED: packages/libs/editor-impl/src/asset/model/assetDefaults.ts:29]` |
| XSS（把用户文本当 HTML 注入） | Tampering / Info disclosure | 全部走 React 文本节点；**禁止** `dangerouslySetInnerHTML`；未知块参数以文本显示 |
| 执行用户脚本（`eval` / `new Function`） | Elevation | D-03 明确「只保存文本，不求值、不做沙箱」；代码里不得出现 `eval` / `new Function` |
| 剪贴板权限/兼容性 | Info disclosure | 只走注入的 `ICopyCapability`；不可用时禁用按钮；不回退 `navigator.clipboard` |
| 超大中立文本 / 超深树导致 UI 冻结 | Denial of service | 解析后做规模上限（建议：块数 / 文本长度软上限）+ 迭代遍历（避免递归爆栈）；具体阈值由接口计划定 |
| 事件 id 注入到宿主文件路径 | Tampering | 编辑器不碰路径；事件集端口由宿主校验；编辑器只做字符串规则校验 |

## Sources

### Primary (HIGH confidence)

本仓库源码（本次会话用 Read 逐行核对，引用给出行号）：

- `packages/libs/editor-core/src/panel/types.ts`（`IEditorPanel` / `IEditorPanelType` / `IEditorPanelContext` / `PanelCloseChoice`）
- `packages/libs/editor-core/src/undo/{types.ts,undoSystem.ts}`（`IUndoContext.barrier` / `addUndoContext` / `undo`）
- `packages/libs/editor-core/src/shell/shellSystem.ts`（全局撤销快捷键 / `onSwitchOut` 调用）
- `packages/libs/editor-impl/src/{map/code/asset/explorer,shared,react}/**`（面板工厂、关闭三态、Store、能力接口、JSONC、PanelCloseDialog）
- `packages/libs/editor-impl/package.json`（exports / peer / dependencies）
- `packages/apps/editor-dev/src/{main.tsx,backend/mapFiles.ts,demo/*}`（组合根、宿主转译、演示注入）
- `packages/apps/editor/src/blockly/registry/{index.ts,types.ts}`（诊断 + 回滚先例，只作参考）
- `packages/libs/editor-impl/src/map/__tests__/mapView.listdrag.test.tsx`（指针测试先例）
- `scripts/verify/{coreBoundaries.js,coreModuleState.js,coreImportType.js,coreEngineNeutral.js,implExports.js}` 与 `.dependencyCruiser.cjs`、`eslint.config.js`
- `E:/github/template/src/node_modules/@user/data-common/src/event/{types.ts,event.ts}`（`EventTrigger` / `IGameEvent`）
- `E:/github/template/node_modules/anon-tokyo/dist/index.d.ts`（`Statement` / `Expression` / `StatementType`）
- `E:/github/template/packages-user/data-common/src/store/types.ts`（`IMapRawData.events`）
- `E:/github/template/src/data/event/{types.ts,registrations.ts,event.ts}`（7 个内置事件函数与参数）
- `E:/github/template/src/content/{core.jsonc,maps/*.jsonc}`（事件集缺口证据）

### Secondary (seam 分类为 LOW；仅作旁证，不作为关键依据)

> `gsd-tools query classify-confidence --provider websearch` 与 `--provider webfetch` 本次都返回 `LOW`。下列来源只用来旁证仓库已有做法，不单独支撑任何关键结论；指针行为的真正依据是 `MapListPage` 与 `mapView.listdrag.test.tsx` 的现有实现。

- [MDN: Pointer events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events) — pointer capture / `pointercancel` / 隐式释放 / DOM 移动后捕获。
- [MDN: Element.setPointerCapture()](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture) — `pointerId`、`NotFoundError`、释放语义。
- [MDN: pointercancel](https://developer.mozilla.org/en-US/docs/Web/API/Element/pointercancel_event) — 浏览器取消场景。
- [Ant Design: Segmented](https://ant.design/components/segmented) — 受控 `value` / `onChange` / `size` / `SegmentedItemType`。

### Tertiary (LOW confidence)

- 无。本文所有实现建议要么来自仓库先例，要么标为 `[ASSUMED]` 并列进 Assumptions Log。

## Metadata

**Confidence breakdown:**

- Standard stack: HIGH — 全部依赖已在 `editor-impl/package.json`，无新增；版本从 catalog/现有文件读取。
- Architecture: HIGH — 面板/撤销/关闭/能力接口/注册表回滚都有仓库先例；新中立模型的具体字段名仍待命名确认。
- Pitfalls: HIGH（代码可验证部分）／MEDIUM（性能与拖拽手感部分，需手工验收）。
- New engine event model: HIGH（类型与枚举逐字核对）／LOW（事件集真实文件格式，模板无样例）。
- Web 旁证: LOW（seam `classify-confidence` 对 `websearch` / `webfetch` 返回 `LOW`）。

**Research date:** 2026-11-14
**Valid until:** 2026-12-14（30 天；仓库内约定稳定，新引擎事件集格式可能在后续宿主阶段变化）


