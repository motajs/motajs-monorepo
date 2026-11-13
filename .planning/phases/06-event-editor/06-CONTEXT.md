# Phase 6: 事件编辑器 - Context

**Gathered:** 2026-11-13
**Status:** Ready for planning

<domain>
## Phase Boundary

在 `editor-impl` 新增 `event` 子路径，做出**事件编辑器本身**：一套可复用的「一行一块、缩进为子块」的积木编辑器（组件 + 专用面板），配套中立事件模型、注入式转译器、积木注册表、事件集接口，以及供未来表格/地图使用的只读查询面；并接入开发宿主做人工验收。

**明确不在本阶段**（详见 `<deferred>` / `<decisions>`）：

- 不改表格、不改地图、不动旧 Blockly；面板整合留给后续专门阶段。
- 不做运行时预览。
- 不做语法诊断、自定义积木管理、JSON 积木包动态加载、文本自动成块。
- 不要求新编辑器与旧 Blockly 的交互/外观一致；旧编辑器保留。

</domain>

<decisions>
## Implementation Decisions

### 一、事件数据与转译

- **D-01:** 事件编辑器定义**自己的中立事件结构**；宿主注入**双向转译器**：真实格式 → 中立结构（打开时读入），中立结构 → 真实格式（保存/展示时写出）。这与地图编辑器「自有文档模型 + 宿主 `toMapDocument` / `writeMapRecord`」是同一模式。 — **Reversibility:** costly — 中立结构一旦被 schema、面板、测试围绕，改形状会牵动所有积木与转译器。

- **D-02:** **双视图**：中立结构视图**可编辑**（本质是 JSON/JSON5，解析失败拒绝保存并提示）；转译后的真实格式文本**只读**，只走「中立结构 → 真实格式」序列化，供预览与复制。打开已有事件仍需要一次程序化的「真实格式 → 中立结构」读入，但不允许用户编辑真实文本再反解析。写出必须**确定性**——看到的就是会写入的。

- **D-03:** 表达式用**「返回值」类型块**：表达式本身是一个子事件，也可以直接手写文本、视为 JS 代码。手写 JS 是**不透明叶子**，只保留原文，**绝不反向解析回表达式积木**。多行手写 JS 用展开/弹层承载；编辑器只保存文本，不求值、不做沙箱。 — **Reversibility:** costly — 中立模型与 schema 需要为此预留「结构化表达式 / 原始文本」两种形态。

- **D-04:** 编辑器负责「一个事件」的**脚本正文 + 触发器**；id、名称等元数据归事件集。事件没有「名字」概念，展示时只显示 id。

### 二、积木编辑器（自研，不用 Blockly）

- **D-05:** **抛弃 Blockly，自研缩进树编辑器**：一行一个块，缩进表示子块，Monaco 风格；允许上下拖动，并要**实时插入预览动画**（优于旧地图编辑器做法）。理由：Blockly 长脚本（约 500+ 块）存在嵌套导致的卡顿，且旧交互没有明显优势；自研让自定义块语法、解析、序列化都更简单。 — **Reversibility:** costly — 整个编辑器的渲染、交互、测试都围绕这个形态，换回 Blockly 等于重写。

- **D-06:** 事件 `event` 子路径内置**一套与引擎无关的通用控制块**（条件 / 循环 / 变量 / 返回值 / 文本 / 注释）；领域积木（如给道具、地图控制）由使用方注入。

- **D-07:** 积木说明书是**受类型约束的 TS 对象**。暴露一个**注册表对象**（由组合根创建并注入，非模块级单例），提供两级接口：`registerBlock(schema)` 与 `registerPack({ id, version, blocks })`；**内置通用块也走同一注册接口**；注册返回带诊断的结果，失败回滚，不直接抛异常；未注册的块类型有 `unknown` 兜底并保留原文。本阶段不做 JSON 积木包，但接口形状允许以后由宿主读 JSON 后调用同一个 `registerPack`。 — **Reversibility:** costly — 这是对外能力接口，改签名会牵动所有宿主与插件。

### 三、归属与装配

- **D-08:** 事件编辑器放在 **`editor-impl` 新增的 `event` 子路径**，与 `table` / `map` / `code` 并列；`editor-core` 继续保持「只有骨架、无具体能力」。通用行块控件作为 `event` 子路径的内部模块。 — **Reversibility:** costly — 改包/子路径会影响 `package.json` exports、边界门禁与所有宿主 import。

- **D-09:** 提供**可复用编辑组件 + 专用面板**：组件可被其他面板内嵌；面板用于独立编辑，包含**事件列表 + 新建/删除 + 编辑**。与代码面板「组件 + 面板」一致。

### 四、事件集与接缝

- **D-10:** 表格字段里存的字符串是**事件 id**，不是事件本体；事件内容集中在一个由宿主维护的**「事件集」**里（自定义事件、地图事件等都在其中）。编辑器**不假设事件集文件的格式**，读写经注入接口。

- **D-11:** 事件集接口提供：**读写单个事件 + 列表 + 新建/删除**。转译器只负责「单个事件的真实数据 ↔ 中立积木树」；事件集的组织与落盘归宿主。

- **D-12:** **id 命名规则归发起方**，不是事件编辑器。例如地图编辑器为图块生成 `@internal/x-y-floor-layer-mode` 这类 id，连同默认内容与触发器一起交给事件编辑器；本阶段不做 id 生成器注入。事件编辑器允许作者**新建/删除自己的事件**，但 `@internal` 开头的事件一律视为内部事件：作者不可新建/删除，触发器不可改；**只有作者自定义事件允许改触发器**。「用内部事件还是引用已有作者事件」的选择界面由**调用方**负责。

- **D-13:** 事件能力/系统对外暴露**只读查询面**：列出事件、取单个事件元信息（至少 id、触发器/类型），供未来的表格展示事件列表与触发器、地图按点显示事件类型。它与宿主注入的「事件集接口」方向相反：前者是编辑器对外，后者是宿主对编辑器。具体形状由接口计划确定。

### 五、范围与取舍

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

</decisions>

<canonical_refs>
## Canonical References

**下游 agent 在规划或实现前必须读这些。**

### 里程碑与需求

- `.planning/ROADMAP.md` §Phase 6 —— 目标与三条成功判据；§Cross-cutting Constraints（能力须接入开发宿主、能力包只导出对象、不自我装配）。
- `.planning/REQUIREMENTS.md` —— `EVENT-01`（用户可编辑事件脚本 / Blockly）。
- `.planning/PROJECT.md` —— 引擎无关、core 不读文件、引擎相关数据经注册钩子注入；Blockly 事件编辑器归入 code 能力的旧表述。

### 既有模式与参照

- `packages/libs/editor-impl/src/map/types.ts` —— `IMapDocument`：编辑器自有文档模型参照。
- `packages/apps/editor-dev/src/backend/mapFiles.ts` —— `toMapDocument` / `writeMapRecord`：宿主双向转译参照。
- `packages/libs/editor-impl/src/code/codePanelType.ts` —— 面板类型工厂 + 能力闭包注入的现成形状。
- `packages/libs/editor-impl/src/react/capabilities.ts` —— `IEventEditorOpener`（现有接缝，本阶段**不改**）。
- `packages/libs/editor-impl/src/shared/schemaForm/components/TableRow.tsx` —— 表格事件字段的现有调用点（本阶段**不改**）。
- `packages/libs/editor-impl/src/react/components/CapabilityProvider.tsx` —— 能力注入与合成点。
- `packages/libs/editor-impl/package.json` —— 需新增 `./event` 子路径。
- `packages/apps/editor-dev/src/main.tsx` —— 开发宿主接线点；现有 `createCodePanelType` / 能力注入写法。
- `packages/apps/editor-dev/src/demo/codeDemo.ts` —— 演示种子、演示菜单、打开器的现成形状。

### 新引擎事件模型

- `E:/github/template/src/data/event/*` —— 新引擎事件与内置事件函数。
- `E:/github/template/src/node_modules/@user/data-common/src/event/types.ts` —— `EventTrigger` 枚举与 `IGameEvent`（`rawEvent: Statement[]` + `trigger`）。
- `E:/github/template/src/node_modules/@user/data-common/src/store/types.ts` §`IMapRawData` —— `events` 按图层/位置/优先级存事件 id 的结构。
- `E:/github/template/node_modules/anon-tokyo/dist/index.d.ts` —— `Statement` / `Expression` / `BuiltInFunction`。

### 旧编辑器（行为参照，不照搬）

- `packages/apps/editor/src/Workbench/EventsEditor/index.tsx` —— 旧事件编辑器的浮层、双栏（Blockly + 源码）、工具栏。
- `packages/apps/editor/src/blockly/registry/index.ts` —— 旧的注册表 / pack / 诊断回滚（`registerPack`）先例。
- `packages/apps/editor/src/blockly/registry/types.ts` —— 旧的声明式 schema / event mapping / interaction 形状（只作参考，不沿用格式）。
- `packages/apps/editor/src/blockly/schemas/` —— 旧积木分类与入口块（数量与范围参考）。
- `packages/apps/editor/src/blockly/parser/eventToState.ts` —— 旧「事件数据 ↔ Blockly State」双向转换（理解难点，不照搬）。

### 门禁与工程约定

- `scripts/verify/coreBoundaries.js` —— core / impl 边界（新增 `editor-impl/src/event` 时需确认探针路径）。
- `scripts/verify/coreModuleState.js` —— 模块级状态限制（注册表必须 per-instance）。
- `scripts/verify/coreImportType.js` —— 禁止 `import type`。
- `.planning/phases/06-event-editor/06-DISCUSSION-LOG.md` —— 本次讨论的完整问答记录（仅供人看，不作为实现依据）。

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets

- **面板类型工厂**（`map/mapPanelType.ts`、`code/codePanelType.ts`）：`createXxxPanelType(capabilities)` 闭包注入、`Object.freeze`、`canOpen` / `createOpenParam` 齐备；事件面板照此形状。
- **能力 Provider**（`react/components/CapabilityProvider.tsx`）：已有多个能力的合成逻辑；事件能力可沿用「顶层注入、缺省降级」。
- **面板关闭三态与未保存来源**（`table/tablePanel.ts`、`shared/panelDialogs`）：独立事件面板可直接复用。
- **地图的自有文档模型 + 宿主转译**：`IMapDocument` / `toMapDocument` / `writeMapRecord` 是「中立结构 + 注入转译器」的现成先例。
- **旧注册表的诊断 + 回滚**（`blockly/registry/index.ts` 的 `registerPack`）：失败返回诊断、恢复上一个 pack，可复用这个契约形状。

### Established Patterns

- **能力包只导出对象 / 工厂，不自我装配进 core**，由组合根注册（ROADMAP 横切约束）。
- **无模块级状态**：注册表、事件集接口都由组合根创建并按实例注入（`coreModuleState` 门禁）。
- **先接口后实现**：第一个计划必须是接口 / 命名计划，命名经 `INTERFACE-NAME.md` 确认。
- **面板/组件只碰上下文与注入能力**，不直接读文件、不导入宿主或引擎代码。
- **双视图 / 保存语义**：显式保存；脏状态阻止切走；关闭三态（保存并关闭 / 不保存关闭 / 取消）。

### Integration Points

- `packages/libs/editor-impl/src/event/` —— 新建目录：行块模型、渲染、拖拽、schema 注册表、转译器接口、事件集接口、查询面、面板/组件、样式、测试。
- `packages/libs/editor-impl/package.json` —— 新增 `./event` 子路径。
- `packages/apps/editor-dev/src/main.tsx` + `src/demo/` —— 注册事件面板类型、注入演示 schema / 转译器 / 事件集、加演示菜单。
- `packages/apps/editor-dev/src/backend/memoryBackend.ts` —— 演示事件集可借内存后端或直接内存对象；注意事件集不是文件资源，除非宿主自行映射。
- `scripts/verify/coreBoundaries.js` —— 可能需把 `editor-impl/src/event` 纳入探针路径。

</code_context>

<specifics>
## Specific Ideas

- 「事件并不是一个数据结构里面直接存全部的事件数据，而是会有一个『事件集』的文件，里面包含了所有的事件，包括自定义的事件还有地图上的事件等，这个字符串是这个事件在事件集中的 id。」
- 「以 `@internal` 开头的一律视为内部事件，也不允许修改触发器，仅作者自定义的事件才允许改。」
- 「地图上某点的事件，应该也允许选择使用内部事件还是选一个自己已经写好的事件，不能全部假设使用内部事件。」
- 「这个规则不应该由事件编辑器提供，而是其他面板提供的……现阶段可以先做成不允许注入的，并不会产生什么影响。」
- 「我建议这一阶段先把事件编辑器本身做完，不做外部接线，不改表格，不改地图，否则内容太大。后面还需要专门的收尾阶段用于把各个面板整合等。」
- 「自定义积木管理其实不存在这个需求，因为你永远可以自定义一个自己的事件，然后用『插入外部事件』的功能调用之。」
- 「预览这个功能在新编辑器和新引擎中可能也没有做的价值。」
- 「一行是一个块，允许上下拖动（这个应该是需要做好动画的，不能像之前地图编辑器里面那样了，需要实时渲染插入预览，不过应该不算非常复杂），子块就是缩进。」
- 「表达式应该也不算复杂，可以专门提供一个『返回值』的语法块……也允许手动输入文本，直接视为 js 代码就行了，新引擎也是允许这种设计方式的。」

</specifics>

<deferred>
## Deferred Ideas

### 后续阶段

- **面板整合收尾阶段**（用户明确计划）：表格事件字段接线（展示 id 列表 + 触发器、新建/删除、点击打开）、地图按点显示事件类型标记、旧的 `IEventEditorOpener` 接缝改造、把各面板与新事件能力接通。
- **文本编辑方式**：输入文本自动形成块（本阶段不做，但行模型为其预留）。
- **语法诊断**：不合法事件与手写 JS 的错误提示（本阶段推迟）。
- **JSON 积木包**：可随工程文件分发、动态加载的积木包（本阶段只预留接口形状）。
- **id 生成器注入**：本阶段不做，命名规则留在发起方。
- **工作区视口/会话记忆**、触摸与无障碍：本阶段默认不做。

### 明确不做（不是推迟）

- **运行时预览**：用户判断在新编辑器与新引擎中可能没有价值。
- **旧 Blockly 事件编辑器**：不删除、不替换；本阶段只做新的。
- **自定义积木管理**：不需要——用「自定义事件 + 插入外部事件」覆盖复用需求。

</deferred>

---

*Phase: 6-事件编辑器*
*Context gathered: 2026-11-13*
