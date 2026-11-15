# Phase 6 — 接口与命名登记（`06-INTERFACE-NAME.md`）

**状态：Plan 02–14 已确认；Plan 15–23（gap 修复批次）待用户确认。**
**适用范围：Plan 02–Plan 23。**
**优先级：本文件是 Phase 6 全部新名字的唯一来源。`06-UI-SPEC.md` 的 `## Proposed Naming`、各 PLAN 正文与 RESEARCH 里的名字都只是提案；一旦与本文件冲突，以本文件为准。**

怎么用这份文件：

- Plan 02–23 只按本文件已登记的名字写代码；执行中发现缺名时，先补登记并交用户确认，不得自行发明。
- 每个名字后面都有一句「它是干什么的」；方法一律写成 `ClassName.methodName`，裸函数直接写函数名。
- 本文件只登记命名与形状，不含实现；所有 `packages/` 源码改动从 Plan 02 才开始。

---

## 全局命名

| 名字 | 种类 | 用途 |
|------|------|------|
| `@motajs/editor-impl/event` | 包 subpath | 宿主和其他包导入事件编辑能力的唯一入口；映射到文件 `packages/libs/editor-impl/src/event/index.ts`。 |
| `packages/libs/editor-impl/src/event/` | 目录 | 事件编辑器全部代码所在目录：类型、模型、注册表、事件集、面板、组件、样式、测试。 |
| `.eevent-` | CSS 类前缀 | 事件编辑器所有 CSS 类名的统一前缀，与既有 `.emap-` / `.ecode-` / `.etable-` 保持同一种隔离方式。 |
| `event-editor` | 面板类型 id | 外壳注册面板类型、打开标签时使用的稳定字符串键；值由 `EVENT_PANEL_TYPE_ID` 提供。 |
| `事件编辑器` | 面板显示名 | 空白标签类型选择列表和标签标题回退时显示的中文名称；值由 `EVENT_PANEL_NAME` 提供。 |
| `事件 {id}` | 标签标题规则 | `EventPanel.getTitle` 在已选中事件时返回的标题，例如 `事件 custom-1`。 |
| `事件编辑器` | 标签标题回退规则 | `EventPanel.getTitle` 在未选中事件时返回的标题。 |
| `流程` / `数据` / `调用` / `注释` | 内置分类显示标签 | 内置积木的四个搜索分组名，同时用作积木行尾的 Muted 分类后缀。 |
| `@internal` | 内部事件 id 前缀 | 以它开头的事件一律视为内部事件：作者不可新建、不可删除、触发器不可改；值由 `EVENT_INTERNAL_ID_PREFIX` 提供。 |

**命名书写规则（沿用项目代码风格）：**

- 类、接口、类型别名、组件、枚举名用大驼峰；接口名以 `I` 开头（如 `IEventBlockNode`），类名不加前缀（如 `BlockRegistry`）。
- 方法、函数、局部变量用小驼峰；常量用全大写加下划线；`const enum` 成员用大驼峰。
- 只有「字符串本身就是标识」的场合才使用字符串字面量：事件 id、积木 `type` id、参数 / body / value 槽的 schema id。其他状态、类型、分类一律用枚举或 `as const` 映射。
- 文件名沿用现有约定：React 组件文件用大驼峰（`EventPanelView.tsx`），其余 TS 文件用小驼峰（`eventPanel.ts`、`eventSet.ts`），Markdown 用连字符。

---

## 共通契约（Plan 02–14 共享）

### 1. 中立事件模型

中立结构是一棵「通用行块树」：节点只认类型、参数、具名子块、具名值槽和未知块原文，**不编码事件语义**。`if` / `loop` / `return` 的语义全部由注册表里的 schema 描述。

| 名字 | 种类 | 形状与用途 |
|------|------|------------|
| `INeutralEvent` | interface | 一个事件的中立结构：`{ version: number; trigger: string; blocks: readonly IEventBlockNode[] }`；`version` 供将来迁移，`trigger` 是编辑器面向的字符串 id，`blocks` 是根块数组。 |
| `IEventBlockNode` | interface | 一个通用行块：`{ type: string; params: Readonly<Record<string, unknown>>; bodies: Readonly<Record<string, readonly IEventBlockNode[]>>; values: Readonly<Record<string, IEventSlot>>; raw?: unknown }`；`raw` 只给未注册块保留原文，有它时只允许移动 / 删除。 |
| `IEventSlotOfBlocks` | interface | 结构化值槽：`{ kind: EventSlotKind.Blocks; blocks: readonly IEventBlockNode[] }`，用于「返回值」等槽位放子块。 |
| `IEventSlotOfCode` | interface | 手写 JS 值槽：`{ kind: EventSlotKind.Code; code: string }`，是不透明叶子，只保留原文、绝不反向解析。 |
| `IEventSlot` | type 别名 | 值槽的两态联合：`IEventSlotOfBlocks \| IEventSlotOfCode`；模型层解析时会先把两态并存归一为 `Code`。 |
| `IEventFlattenedRow` | interface | 压平后的可见行：`{ node: IEventBlockNode; depth: number; path: EventBlockPath; parentPath: EventBlockPath \| null; indexInParent: number }`；只用于渲染，不是第二份模型。 |
| `EventBlockPath` | type 别名 | 行路径字符串（如 `0.1.2`），表示从根到该节点的下标链；用于选中、插入、移动与 `data-test-id`。 |

### 2. 积木注册表

| 名字 | 种类 | 用途 |
|------|------|------|
| `BlockRegistry` | class | 组合根创建的 per-instance 注册表，`implements IBlockRegistry`；持有 `Map` 字段、提供两级注册与查询，模块级不留任何可变容器。 |
| `IBlockRegistry` | interface | 注册表对外契约，定义五个方法（见下表）；宿主与插件只依赖这个接口。 |
| `IEventBlockParamSchema` | interface | 一个标量参数的说明书：`{ id: string; kind: BlockParamKind; label?: string; defaultValue?: unknown; options?: readonly IEventBlockParamOption[] }`。 |
| `IEventBlockParamOption` | interface | 枚举参数的一个候选值：`{ value: string; label: string }`。 |
| `IEventBlockBodySchema` | interface | 一个具名子块槽的说明书：`{ id: string; label?: string }`，如 `then` / `else` / `body`。 |
| `IEventBlockValueSchema` | interface | 一个值槽的说明书：`{ id: string; label?: string }`，如 `condition` / `value` / `initial`。 |
| `IEventBlockSchema` | interface | 一个积木的完整说明书：`{ type: string; label: string; category?: string; keywords?: readonly string[]; params?: readonly IEventBlockParamSchema[]; bodies?: readonly IEventBlockBodySchema[]; values?: readonly IEventBlockValueSchema[] }`。 |
| `IEventBlockPack` | interface | 一组积木的打包：`{ id: string; version: number; blocks: readonly IEventBlockSchema[] }`；内置块与注入块都走这个形状。 |
| `IEventRegistryDiagnostic` | interface | 一条注册诊断：`{ level: RegistryDiagnosticLevel; code: string; message: string; packId?: string; blockType?: string; input?: string }`。 |
| `IRegisterPackResult` | interface | 注册结果：`{ ok: boolean; diagnostics: readonly IEventRegistryDiagnostic[]; registeredBlockTypes: readonly string[] }`；调用方只读 `ok`，不靠异常判断。 |
| `createBuiltinEventPack()` | 工厂函数 | 返回一套新的内置通用积木 pack（7 个块），每次调用返回新对象 / 新数组，供组合根走同一个 `BlockRegistry.registerPack` 注册。 |

**`IBlockRegistry` 方法：**

| 方法 | 签名 | 用途 |
|------|------|------|
| `IBlockRegistry.registerBlock` | `(schema: IEventBlockSchema) => IRegisterPackResult` | 单块注册，内部转成单块 pack 再走 `registerPack`。 |
| `IBlockRegistry.registerPack` | `(pack: IEventBlockPack) => IRegisterPackResult` | 整包注册；先校验后提交，任何 error 都不写入任何块。 |
| `IBlockRegistry.replacePack` | `(pack: IEventBlockPack) => IRegisterPackResult` | 替换同 id 的旧 pack；替换失败时恢复旧 pack。 |
| `IBlockRegistry.listSchemas` | `() => readonly IEventBlockSchema[]` | 返回当前全部 schema 快照，供渲染与搜索使用。 |
| `IBlockRegistry.getSchema` | `(type: string) => IEventBlockSchema \| undefined` | 按积木 `type` 查 schema；未注册返回 `undefined`，由渲染层做未知积木兜底。 |

### 3. 事件集端口、转译器与只读查询面

| 名字 | 种类 | 用途 |
|------|------|------|
| `IEventSetPort` | interface | 宿主注入的事件集读写端口（宿主 → 编辑器），五个方法见下表；编辑器不假设事件集文件格式。 |
| `IEventSetRecord` | interface | 一条事件集记录：`{ id: string; trigger: string; data: unknown }`；`data` 是宿主真实格式，对编辑器不透明。 |
| `IEventTranslator` | interface | 宿主注入的双向转译器：`toNeutral(record)` 把真实记录变成中立树，`toReal(neutral)` 把中立树变成真实格式。 |
| `IEventTranslateResult<T>` | interface | 转译结果：`{ ok: boolean; diagnostics: readonly IEventTranslateDiagnostic[]; value?: T }`；失败不抛异常。 |
| `IEventTranslateDiagnostic` | interface | 一条转译诊断：`{ code: string; message: string; path?: string }`。 |
| `IEventCatalog` | interface | 编辑器对外的只读查询面：`list()` 返回全部事件元信息，`getMeta(id)` 返回单条或 `null`。 |
| `createEventCatalog(port)` | 工厂函数 | 用事件集端口组装一个只读查询面；查询面只调用端口、不写端口。 |
| `IEventMeta` | interface | 一条事件元信息：`{ id: string; trigger: string; isInternal: boolean }`；`isInternal` 由 id 前缀派生，不存进宿主数据。 |

**`IEventSetPort` 方法（签名唯一权威，Plan 03 / 05 / 06 / 10 不得改写）：**

| 方法 | 签名 | 用途 |
|------|------|------|
| `IEventSetPort.list` | `() => Promise<readonly IEventSetRecord[]>` | 列出事件集里的全部事件记录。 |
| `IEventSetPort.read` | `(id: string) => Promise<IEventSetRecord \| null>` | 读一条事件；不存在返回 `null`，读失败才 reject。 |
| `IEventSetPort.write` | `(record: IEventSetRecord) => Promise<void>` | 覆盖写一条已有事件；单参 record，id 在 record 上。 |
| `IEventSetPort.create` | `(record: IEventSetRecord) => Promise<void>` | 新建一条事件；单参 record，id 在 record 上。 |
| `IEventSetPort.remove` | `(id: string) => Promise<void>` | 删除一条事件。 |

**`IEventTranslator` 方法：**

| 方法 | 签名 | 用途 |
|------|------|------|
| `IEventTranslator.toNeutral` | `(record: IEventSetRecord) => IEventTranslateResult<INeutralEvent>` | 打开事件时做一次「真实格式 → 中立树」；失败返回 `ok:false`，不抛。 |
| `IEventTranslator.toReal` | `(neutral: INeutralEvent) => IEventTranslateResult<unknown>` | 保存与只读预览时做「中立树 → 真实格式」；同一棵树两次调用必须逐字相同。 |

### 4. 注入能力

| 名字 | 种类 | 用途 |
|------|------|------|
| `IEventEditorCapabilities` | interface | 事件面板的全部注入能力包：`{ registry: IBlockRegistry; eventSet: IEventSetPort; translator: IEventTranslator; triggers?: readonly IEventTriggerOption[]; copy?: ICopyCapability; pointSelect?: IPointSelectOpener; assetPicker?: IAssetPickerOpener }`；缺省项按 UI-SPEC 降级。 |
| `IEventTriggerOption` | interface | 触发器下拉的一个选项：`{ id: string; label: string; description?: string }`；`id` 写回事件，`label` 只用于显示。 |
| `IPointSelectOpener` | 复用接口 | 已有的坐标选择能力，用于「坐标」参数；本阶段不新造同类接口。 |
| `IAssetPickerOpener` | 复用接口 | 已有的素材选择能力，用于「素材」参数；本阶段不新造同类接口。 |
| `ICopyCapability` | 复用接口 | 已有的剪贴板复制能力，用于真实格式「复制」；`editor-impl` 内禁止使用 `navigator`。 |

### 5. 面板

| 名字 | 种类 | 用途 |
|------|------|------|
| `EventPanel` | class | 事件面板的数据层，`implements IEditorPanel`；持有当前事件、中立树、基线、视图状态与弹窗状态，所有事件集读写只经注入面。 |
| `createEventPanelType(capabilities)` | 工厂函数 | 把能力包闭包进去，返回冻结的 `IEditorPanelType`；不声明 `canOpen` / `createOpenParam`。 |
| `IEventPanelTarget` | interface | 打开参数里的目标：`{ eventId: string }`，告诉面板初始化后打开哪条事件。 |
| `isEventPanelTarget` | 内部谓词（不导出） | 收窄 `openParam.target` 是否为 `IEventPanelTarget`，避免 `as` 断言。 |
| `createEventIcon` | 内部工厂（不导出） | 生成面板类型的内联 SVG 图标，不引入图标依赖。 |
| `IEventPanelViewState` | interface | 面板发布给视图的只读快照，成员见下表；视图只读它，不写它。 |

**`IEventPanelViewState` 成员：**

| 成员 | 类型 | 用途 |
|------|------|------|
| `status` | `EventPanelStatus` | 右侧正文（当前事件）的读取态：加载中 / 就绪 / 读取失败。 |
| `listStatus` | `EventPanelStatus` | 左侧事件列表的独立读取态；打开事件时它保持 `Ready`，不跟着正文闪成加载。 |
| `events` | `readonly IEventMeta[]` | 当前事件列表快照，供左栏渲染与「插入外部事件」候选。 |
| `currentEventId` | `string \| null` | 当前打开的事件 id；`null` 表示尚未选择事件。 |
| `schemas` | `readonly IEventBlockSchema[]` | 注册表 schema 快照，供积木渲染与搜索。 |
| `rows` | `readonly IEventFlattenedRow[]` | 当前中立树压平后的可见行快照；只在树变化时重算。 |
| `trigger` | `string` | 当前事件的触发器字符串 id。 |
| `triggerOptions` | `readonly IEventTriggerOption[]` | 宿主注入的触发器候选清单。 |
| `triggerCatalogAvailable` | `boolean` | 宿主是否提供了触发器清单；`false` 时工具栏触发器降级为只读。 |
| `dirty` | `boolean` | 当前树或触发器相对基线是否有未保存改动。 |
| `saving` | `boolean` | 是否正在保存。 |
| `readonly` | `boolean` | 当前事件是否处于只读态（保留给后续锁定场景，本阶段按 D-12 只用于触发器 / 删除）。 |
| `selectedPath` | `EventBlockPath \| null` | 当前选中的积木行路径；只由 `EventPanel.selectRow` 写入。 |
| `viewMode` | `EventViewMode` | 当前视图：积木 / 中立结构 / 真实格式。 |
| `search` | `IEventSearchState` | 积木搜索弹层状态：开关、查询、分组结果、插入锚点。 |
| `closeDialog` | `IEventCloseDialogState` | 关闭标签三态弹窗状态。 |
| `switchDialog` | `IEventSwitchDialogState` | 切换事件三态弹窗状态。 |
| `deleteDialog` | `IEventDeleteDialogState` | 删除事件确认弹窗状态。 |
| `create` | `IEventCreateState` | 新建事件的内联输入状态。 |
| `notice` | `string \| null` | 面板底部通知行文案；错误文案也走这里。 |
| `textDraft` | `string` | 中立结构文本视图的草稿文本。 |
| `textError` | `string \| null` | 中立结构文本解析失败的原因。 |
| `realText` | `string` | 真实格式只读文本（由 `toReal` 生成）。 |
| `realTextError` | `string \| null` | 真实格式转译失败的原因。 |

**面板子状态与撤销载荷：**

| 名字 | 形状与用途 |
|------|------------|
| `IEventCloseDialogState` | `{ open: boolean; saving: boolean }`：关闭三态弹窗是否打开、是否正在保存。 |
| `IEventSwitchDialogState` | `{ open: boolean; saving: boolean }`：切换事件三态弹窗是否打开、是否正在保存。 |
| `IEventDeleteDialogState` | `{ open: boolean; eventId: string \| null }`：删除确认弹窗状态；`eventId` 是被删事件。 |
| `IEventCreateState` | `{ open: boolean; input: string; error: string \| null }`：新建事件内联输入状态；`input` 只由 `EventPanel.setCreateInput` 写入。 |
| `IEventSearchState` | `{ open: boolean; query: string; groups: readonly IEventSearchGroup[]; anchor: IEventSearchAnchor \| null }`：搜索弹层的完整状态。 |
| `IEventSearchGroup` | `{ key: string; label: string; items: readonly IEventSearchItem[] }`：一个搜索分组（如「流程」）。 |
| `IEventSearchItem` | `{ type: string; label: string; category: string \| null }`：一条搜索结果，`type` 是插入时用的积木 type id。 |
| `IEventSearchAnchor` | `{ kind: EventSearchAnchorKind; targetPath: EventBlockPath \| null }`：插入锚点：选中行之后 / body 末尾 / 值槽。 |
| `IEventUndoData` | `{ eventId: string; before: INeutralEvent; after: INeutralEvent }`：积木类编辑的撤销载荷，用整树前后快照而不是逆操作。 |
| `IEventTriggerUndoData` | `{ eventId: string; before: string; after: string }`：触发器修改的撤销载荷。 |
| `IEventBarrierData` | `{ eventId?: string }`：屏障记录载荷，标记「撤销到此为止」。 |

**`EventPanel` 公开方法（按用途分组）：**

| 方法 | 用途 |
|------|------|
| `EventPanel.setTarget` | 记录打开参数里的目标事件 id，`initialize` 时优先打开它。 |
| `EventPanel.initialize` | 幂等初始化：发布 schema / 触发器清单，读事件列表，按目标打开第一条事件。 |
| `EventPanel.openEvent` | 打开一个事件：读端口、转译、规范化、发布树与基线；脏时先走切换三态。 |
| `EventPanel.save` | 显式保存：无脏短路，转译失败拒绝保存，成功把当前树设为基线。 |
| `EventPanel.isDirty` | 比较当前树 / 触发器与基线的规范化结果，得出是否有未保存改动。 |
| `EventPanel.setStatus` | `status` 的唯一写入点。 |
| `EventPanel.setListStatus` | `listStatus` 的唯一写入点。 |
| `EventPanel.publishSchemas` | 发布 `schemas` 快照。 |
| `EventPanel.publishTriggerCatalog` | 发布 `triggerOptions` 与 `triggerCatalogAvailable`，是这两个字段的唯一写入点。 |
| `EventPanel.selectRow` | `selectedPath` 的唯一写入点；行点击与插入后选中都经它。 |
| `EventPanel.setParam` | 提交一个标量参数，产出新树并登记撤销。 |
| `EventPanel.setValue` | 提交一个值槽（结构化子块或手写 JS），产出新树并登记撤销。 |
| `EventPanel.pickPoint` | 调用注入的坐标选择能力，把结果写回参数。 |
| `EventPanel.pickAsset` | 调用注入的素材选择能力，把结果写回参数。 |
| `EventPanel.openSearch` | 打开积木搜索并设置插入锚点。 |
| `EventPanel.setSearchQuery` | 更新搜索查询并重算分组结果。 |
| `EventPanel.insertBlock` | 按当前锚点插入一个积木，使用 schema 默认参数并选中新块。 |
| `EventPanel.moveBlock` | 移动一个积木子树到目标下标 / 深度。 |
| `EventPanel.deleteBlock` | 删除一个积木（含子树），并登记一条撤销。 |
| `EventPanel.setTrigger` | 修改当前事件触发器；内部事件拒绝。 |
| `EventPanel.retryLoad` | 正文读取失败后的重试：重新打开当前事件或第一条事件。 |
| `EventPanel.refreshEventList` | 重新读事件列表，只改 `listStatus`，用于切入、新建、删除后的刷新与列表重试。 |
| `EventPanel.beginCreate` | 打开新建事件的内联输入。 |
| `EventPanel.setCreateInput` | 写入新建输入并重算校验错误；`create.input` 的唯一写入点。 |
| `EventPanel.cancelCreate` | 取消新建，关闭内联输入并清空状态。 |
| `EventPanel.confirmCreate` | 校验 id、写端口、刷新列表并打开新事件。 |
| `EventPanel.requestDelete` | 请求删除事件；内部事件直接拒绝并提示。 |
| `EventPanel.confirmDelete` | 执行删除、刷新列表、选中下一项或进入未选择空态。 |
| `EventPanel.applyTextDraft` | 解析中立结构文本草稿并替换积木树；失败保留文本。 |
| `EventPanel.revertTextDraft` | 丢弃文本草稿，从当前树重新序列化。 |
| `EventPanel.copyRealText` | 经注入的 `ICopyCapability.copyText` 复制真实格式文本。 |
| `EventPanel.retryTranslate` | 重新执行 `toReal`，用于真实格式转译失败后的重试。 |
| `EventPanel.setViewMode` | 切换三视图并执行相应的序列化 / 转译 / 草稿应用规则。 |
| `EventPanel.resolveSwitch` | 结算切换事件三态弹窗的挂起 Promise。 |
| `EventPanel.resolveClose` | 结算关闭标签三态弹窗的挂起 Promise。 |
| `EventPanel.getTitle` | 返回 `事件 {id}` 或 `事件编辑器`。 |
| `EventPanel.render` | 返回构造期缓存的视图组件。 |
| `EventPanel.onRequestClose` | 脏时弹关闭三态并返回 `PanelCloseChoice`；干净时直接返回 `Save`。 |
| `EventPanel.onDiscard` | 重置基线、清弹窗，使 `dispose` 的兜底保存成为空操作。 |
| `EventPanel.onSwitchIn` | 切入时刷新事件列表。 |
| `EventPanel.onSwitchOut` | 切走时自动保存，这是面板唯一的自动落盘点。 |
| `EventPanel.dispose` | 释放监听与未决弹窗，兜底保存。 |
| `EventPanel.undo` | 按 `EventUndoType` 分派撤销并重算树 / 行 / 脏状态。 |
| `EventPanel.redo` | 按 `EventUndoType` 分派重做并重算树 / 行 / 脏状态。 |
| `EventPanel.onFocus` | 满足 `IEditorPanel` 的焦点钩子；本阶段空实现。 |
| `EventPanel.onBlur` | 满足 `IEditorPanel` 的失焦钩子；本阶段空实现。 |
| `EventPanel.onUpdateResource` | 满足 `IEditorPanel` 的资源更新钩子；事件集不是路径资源，本阶段空实现。 |
| `EventPanel.recordEdit` | 私有：登记一条 `{ type, data: { eventId, before, after } }` 撤销记录。 |
| `EventPanel.registerBarrier` | 私有：登记一条 `barrier: true` 的撤销屏障。 |

**面板状态与接线回调（重点）：**

| 名字 | 归属 | 用途 |
|------|------|------|
| `listStatus` | `IEventPanelViewState` 成员 | 左侧事件列表的独立读取态，与正文 `status` 分离；打开事件不会把它翻成加载中。 |
| `EventPanel.setListStatus` | 方法 | `listStatus` 的唯一写入点；`initialize` / `refreshEventList` 经它产生列表的加载 → 就绪 / 失败。 |
| `EventPanel.retryLoad` | 方法 | 正文读取失败后的重试入口；视图的 `event-retry` 经 `onRetryLoad` 到达它。 |
| `EventPanel.refreshEventList` | 方法 | 列表刷新与列表读取失败重试的入口；视图的 `event-list-retry` 经 `onRetryList` 到达它。 |
| `onRetryLoad` | `IEventPanelViewProps` 可选回调 | 正文读取重试；由面板缓存组件注入 `() => { void this.retryLoad(); }`。 |
| `onRetryList` | `IEventPanelViewProps` 可选回调 | 列表读取重试；由面板缓存组件注入 `() => { void this.refreshEventList(); }`。 |
| `onMoveBlock` | 视图 props 键 | 视图唯一的「拖动 / 键盘重排」出口，签名 `(fromPath, index, depth) => void`；由面板缓存组件注入，视图不得直接调用 `EventPanel`。 |
| `onInsertBlock` | 视图 props 键 | 视图唯一的「搜索 / 选择后插入」出口，签名 `(type) => void`；由面板缓存组件注入，视图不得直接调用 `EventPanel`。 |
| `onSetTrigger` | 视图 props 键 | 工具栏唯一的「写回触发器」出口，签名 `(trigger) => void`；由面板缓存组件注入，视图不得直接调用 `EventPanel`。 |

### 6. 组件与 props

| 组件 | 文件 | 用途 |
|------|------|------|
| `EventPanelView` | `components/EventPanelView.tsx` | 专用面板根视图：工具栏 + 左侧事件列表 + 可复用编辑区；订阅面板 Store 快照。 |
| `EventToolbar` | `components/EventToolbar.tsx` | 顶部工具栏：事件 id、触发器下拉、未保存标记、保存按钮。 |
| `EventList` | `components/EventList.tsx` | 左侧事件列表：四态、分组、新建入口、重试。 |
| `EventListItem` | `components/EventListItem.tsx` | 事件列表的一行：id、触发器标签、内部事件锁、删除按钮。 |
| `EventCreateRow` | `components/EventCreateRow.tsx` | 新建事件的内联输入行：预填 `event-{n}`、校验与错误提示。 |
| `EventEditorView` | `components/EventEditorView.tsx` | 可复用编辑组件（不含事件列表）：工具栏 + 视图条 + 内容区，对外纯 props。 |
| `BlockTree` | `components/BlockTree.tsx` | 积木树：压平行渲染、折叠、拖拽、键盘重排、唯一滚动容器。 |
| `BlockRow` | `components/BlockRow.tsx` | 一行积木：拖拽手柄、折叠箭头、名称、参数区、值槽、行尾操作。 |
| `BlockParam` | `components/BlockParam.tsx` | 一个参数的控件：按 `BlockParamKind` 分派到十种输入形态。 |
| `BlockSearchPopover` | `components/BlockSearchPopover.tsx` | 积木搜索弹层：过滤、分组、键盘选择、空结果。 |
| `BlockCodePopover` | `components/BlockCodePopover.tsx` | 手写 JS 弹层：多行文本、确定 / 取消，只保存原文。 |
| `EventTextView` | `components/EventTextView.tsx` | 中立结构可编辑文本视图：草稿、应用、还原、解析错误条。 |
| `EventRealTextView` | `components/EventRealTextView.tsx` | 真实格式只读视图：`<pre>` + 复制 + 转译失败状态。 |
| `EventSwitchDialog` | `components/EventSwitchDialog.tsx` | 切换事件的未保存三态弹窗（独立于共享关闭弹窗）。 |
| `EventDeleteDialog` | `components/EventDeleteDialog.tsx` | 删除事件的二次确认弹窗。 |
| `EventStatusBlock` | `components/EventStatusBlock.tsx` | 可复用状态块：标题 + 原因 + 可选重试按钮。 |

**组件 props 接口（Plan 02 一次写死，Plan 06–13 只消费、不回改）：**

| 接口 | 必填成员 | 可选成员与用途 |
|------|----------|----------------|
| `IEventPanelViewProps` | `store`、`onSave`、`onOpenEvent`、`onParamChange`、`onSelectRow` | 其余 27 个回调全部可选：`onValueChange`、`onPickPoint`、`onPickAsset`、`onOpenSearch`、`onSearchQueryChange`、`onCloseSearch`、`onInsertBlock`、`onMoveBlock`、`onDeleteBlock`、`onSetTrigger`、`onBeginCreate`、`onChangeCreateInput`、`onConfirmCreate`、`onCancelCreate`、`onRequestDelete`、`onConfirmDelete`、`onCancelDelete`、`onResolveSwitch`、`onResolveClose`、`onTextChange`、`onApplyText`、`onRevertText`、`onCopyRealText`、`onRetryTranslate`、`onSetViewMode`、`onRetryLoad`、`onRetryList`；未注入时对应控件禁用或不渲染。 |
| `IEventEditorViewProps` | `store`、`onSave`、`onParamChange`、`onSelectRow` | 与面板视图相同的编辑回调，去掉事件列表相关九项（`onOpenEvent` / `onBeginCreate` / `onChangeCreateInput` / `onConfirmCreate` / `onCancelCreate` / `onRequestDelete` / `onConfirmDelete` / `onCancelDelete` / `onRetryList`），保留 `onRetryLoad`；另有三个可选派生 props：`value`（外部传入的中立事件）、`rows`（外部传入的可见行）、`schemas`（外部传入的 schema 快照）。 |
| `IEventToolbarProps` | `id`、`trigger`、`triggerOptions`、`triggerCatalogAvailable`、`readonly`、`dirty`、`saving`、`onSetTrigger`、`onSave` | `onRetry`（保留给工具栏级重试，本阶段不使用）。 |
| `IEventListProps` | `status`、`events`、`currentEventId`、`create`、`onOpenEvent`、`onBeginCreate`、`onChangeCreateInput`、`onConfirmCreate`、`onCancelCreate`、`onRequestDelete` | `onRetry`（列表读取重试；由 `props.onRetryList` 提供，未提供时不渲染重试按钮）。 |
| `IEventListItemProps` | `meta`、`selected`、`onOpen`、`onRequestDelete` | 无。 |
| `IEventCreateRowProps` | `state`、`onChangeInput`、`onConfirm`、`onCancel` | 无。 |
| `IBlockTreeProps` | `rows`、`schemas`、`onParamChange` | `selectedPath`、`onSelectRow`、`onValueChange`、`onPickPoint`、`onPickAsset`、`onOpenSearch`、`onMoveBlock`、`onDeleteBlock`。 |
| `IBlockRowProps` | `row`、`schema`、`onParamChange` | `selected`、`expanded`、`collapsedCount`、`onSelectRow`、`onToggleCollapse`、`onValueChange`、`onPickPoint`、`onPickAsset`、`onOpenSearch`、`onOpenCode`、`onDeleteBlock`（Plan 12 才挂删除按钮，未注入时不渲染）、`schemas`（结构化值槽递归渲染子块用的 schema 快照；缺省时子块按未知块兜底）。 |
| `IBlockParamProps` | `path`、`param`、`value`、`onChange` | `onPickPoint`、`onPickAsset`（能力未注入时按钮禁用）、`events`（事件引用参数的候选列表）。 |
| `IBlockSearchPopoverProps` | `open`、`query`、`groups`、`anchor`、`onQueryChange`、`onPick`、`onClose` | 无。 |
| `IBlockCodePopoverProps` | `open`、`initialText`、`onConfirm`、`onCancel` | 无。 |
| `IEventTextViewProps` | `text`、`error`、`onChange`、`onApply`、`onRevert` | 无。 |
| `IEventRealTextViewProps` | `text`、`error`、`copyAvailable`、`onCopy`、`onRetry` | 无。 |
| `IEventSwitchDialogProps` | `state`、`onResolve` | 无。 |
| `IEventDeleteDialogProps` | `state`、`onConfirm`、`onCancel` | 无。 |
| `IEventStatusBlockProps` | `testId`、`heading` | `reason`、`onRetry`。 |

### 7. 纯模型函数与测试夹具

| 名字 | 文件 | 用途 |
|------|------|------|
| `flattenEventTree` | `model/tree.ts` | 用显式栈把中立树压平成可见行，产出 `IEventFlattenedRow[]`。 |
| `findEventBlock` | `model/tree.ts` | 按路径找到单个节点。 |
| `findEventSubtree` | `model/tree.ts` | 按路径取出整棵子树。 |
| `insertEventBlock` | `model/tree.ts` | 在根末尾 / 指定行之后 / 指定 body 末尾插入一块，返回新树。 |
| `removeEventBlock` | `model/tree.ts` | 删除一个节点及其子树，返回新树。 |
| `moveEventBlock` | `model/tree.ts` | 把一个子树移动到目标下标 / 深度，返回新树。 |
| `setEventParam` | `model/tree.ts` | 修改一个标量参数，返回新树。 |
| `setEventValue` | `model/tree.ts` | 修改一个值槽，返回新树。 |
| `canDropEventBlock` | `model/tree.ts` | 判断落点是否合法：拒绝拖进自身子树、隔层悬挂、越界下标。 |
| `normalizeNeutralEvent` | `model/normalize.ts` | 按固定键序重建中立树，过滤不安全键、拒绝非有限数、执行规模上限。 |
| `serializeNeutralEvent` | `model/serialize.ts` | 输出严格 JSON（2 空格、LF、无尾随换行），保证同一棵树写出同一文本。 |
| `parseNeutralEvent` | `model/serialize.ts` | 先严格 `JSON.parse`，再 `JSON5.parse`；失败返回 `ok:false`，不抛。 |
| `validateEventId` | `model/validation.ts` | 校验事件 id：非空、无空白、不以 `@internal` 开头、不重复；返回可读原因。 |
| `validateEventTrigger` | `model/validation.ts` | 校验触发器字符串 id 的形状；非法时返回可读原因。 |
| `validateEventParamValue` | `model/validation.ts` | 校验一个参数值是否符合 schema（含有限数与类型）；非法时返回可读原因。 |
| `computeEventDropTarget` | `model/drag.ts` | 根据指针坐标与各行实测高度算出插入下标、目标深度、插入线位置与是否合法。 |
| `resolveEventDropDepth` | `model/drag.ts` | 把指针横坐标按 16px 吸附换算成目标深度。 |
| `filterEventBlockSchemas` | `model/search.ts` | 按名称 / 类型 id / 关键字过滤 schema，大小写不敏感。 |
| `groupEventSearchItems` | `model/search.ts` | 把过滤结果按分类分组，保持「流程 / 数据 / 调用 / 注释」在前。 |
| `highlightEventSearchLabel` | `model/search.ts` | 把标签按查询切成 `{ text, matched }[]` 片段数组，绝不返回 HTML。 |
| `resolveEventInsertAnchor` | `model/search.ts` | 把「选中行之后 / body 末尾 / 值槽」锚点换算成插入路径与下标。 |
| `parseEventBlockPath` | `model/tree.ts`（内部） | 把 `0.1.2` 路径字符串拆成下标数组；不导出。 |
| `isUnsafeKey` | `model/normalize.ts`（内部） | 判断 `__proto__` / `constructor` / `prototype` 三个不安全键；不导出。 |
| `cloneAndNormalizeNode` | `model/normalize.ts`（内部） | 递归克隆并规范化一个节点；不导出。 |
| `EVENT_TEST_SCHEMAS` | `__tests__/fixtures.ts` | 覆盖七种内置块与一个 `Json` 参数块的测试 schema 常量。 |
| `createFakeEventSetPort` | `__tests__/fixtures.ts` | 内存事件集端口替身，签名与 `IEventSetPort` 完全一致，可模拟写失败。 |
| `createFakeTranslator` | `__tests__/fixtures.ts` | 确定性演示转译器替身，带可切换失败开关。 |
| `createLargeEventTree` | `__tests__/fixtures.ts` | 生成指定数量（含 500）的顺序 / 嵌套块，用于压平与性能用例。 |
| `createSampleNeutralEvent` | `__tests__/fixtures.ts` | 返回含「结构化表达式」与「手写 JS」两态值槽的固定样本。 |
| `createRawCarryingNeutralEvent` | `__tests__/fixtures.eventSet.ts` | 返回含未知块 `raw` 的中立事件样本，专供 `raw` 透传测试。 |

### 8. 常量

| 名字 | 值 | 用途 |
|------|----|------|
| `EVENT_PANEL_TYPE_ID` | `'event-editor'` | 面板类型 id。 |
| `EVENT_PANEL_NAME` | `'事件编辑器'` | 面板显示名。 |
| `EVENT_INTERNAL_ID_PREFIX` | `'@internal'` | 内部事件 id 前缀；`isInternal` 由它派生。 |
| `EVENT_NEUTRAL_VERSION` | `1` | 中立结构当前版本号。 |
| `EVENT_INDENT_STEP` | `16` | 每级缩进的像素数，也用于水平拖拽吸附。 |
| `EVENT_ROW_MIN_HEIGHT` | `24` | 积木行最小高度。 |
| `EVENT_DRAG_TRANSITION_MS` | `120` | 拖拽让位动画时长。 |
| `EVENT_AUTO_SCROLL_EDGE` | `24` | 自动滚动的上下感应边缘宽度。 |
| `EVENT_AUTO_SCROLL_STEP` | `8` | 自动滚动每帧的像素数。 |
| `EVENT_MAX_BLOCKS` | `5000` | 单个事件允许的最大块数，超出由规范化拒绝。 |
| `EVENT_MAX_TEXT_LENGTH` | `2_000_000` | 中立结构文本的最大长度，超出由解析拒绝。 |
| `EVENT_MAX_DEPTH` | `200` | 中立树的最大嵌套深度，超出由规范化拒绝。 |
| `EVENT_BUILTIN_CATEGORIES` | `Object.freeze(['流程', '数据', '调用', '注释'])` | 内置积木分类的显示顺序。 |

### 9. 枚举（连成员一起登记）

**`EventPanelStatus`**（右侧正文与左侧列表共用的读取态）：

| 成员 | 用途 |
|------|------|
| `Loading` | 正在读取事件 / 事件列表。 |
| `Ready` | 读取成功，可以渲染树或列表。 |
| `Error` | 读取失败，显示错误与重试入口。 |

**`EventViewMode`**（主区视图）：

| 成员 | 用途 |
|------|------|
| `Blocks` | 积木树视图，默认视图。 |
| `Neutral` | 中立结构可编辑文本视图。 |
| `Real` | 真实格式只读文本视图。 |

**`EventUndoType`**（撤销记录类型）：

| 成员 | 用途 |
|------|------|
| `Insert` | 插入积木的撤销记录。 |
| `Delete` | 删除积木（含子树）的撤销记录。 |
| `Move` | 拖动 / 键盘重排的撤销记录。 |
| `Param` | 参数提交的撤销记录。 |
| `Code` | 手写 JS 确定的撤销记录。 |
| `ReplaceTree` | 中立结构文本「应用到积木」的撤销记录。 |
| `Trigger` | 触发器修改的撤销记录。 |
| `Barrier` | 不可撤销屏障：新建 / 删除 / 切换事件后登记，撤销碰到即停。 |

**`BlockParamKind`**（十种参数控件）：

| 成员 | 用途 |
|------|------|
| `Bool` | 布尔参数，渲染为复选框，勾选即提交。 |
| `Enum` | 枚举参数，渲染为小按钮 + 下拉选择。 |
| `Number` | 数字参数，渲染为窄数字输入框，拒绝非有限数。 |
| `Text` | 短文本参数，渲染为可点击编辑的 chip。 |
| `Code` | 长文本 / 手写 JS / 注释参数，渲染为代码 chip + 弹层。 |
| `Point` | 坐标参数，渲染为 `(x, y)` chip + 选点按钮。 |
| `Asset` | 素材参数，渲染为素材 chip + 素材选择按钮。 |
| `EventRef` | 单个事件引用参数，渲染为可搜索事件下拉。 |
| `EventRefList` | 事件引用列表参数，渲染为多选事件下拉。 |
| `Json` | 原始 JSON / 对象参数，渲染为代码 chip + 弹层，值按原文保存。 |

**`EventSlotKind`**（值槽两态）：

| 成员 | 用途 |
|------|------|
| `Blocks` | 值槽里是结构化子块。 |
| `Code` | 值槽里是手写 JS 原文。 |

**`EventSearchAnchorKind`**（搜索插入锚点）：

| 成员 | 用途 |
|------|------|
| `AfterRow` | 插入到选中行之后、与选中行同深度；无选中时追加根末尾。 |
| `BodyEnd` | 插入到指定 body 的末尾。 |
| `ValueSlot` | 插入到指定值槽里。 |

**`RegistryDiagnosticLevel`**（注册诊断级别）：

| 成员 | 用途 |
|------|------|
| `Error` | 阻断注册：整包不落任何块。 |
| `Warning` | 不阻断注册：只提示，仍可继续。 |

### 10. `data-test-id` 全表

以下为 UI-SPEC 提案清单 + 本阶段补齐项（`event-block-insert`、`event-list-retry` 等）；执行时必须逐字使用，不得改名。

| `data-test-id` | 用途 |
|----------------|------|
| `event-panel` | 面板根节点。 |
| `event-toolbar` | 顶部工具栏。 |
| `event-side` | 左侧事件列表侧栏。 |
| `event-list` | 就绪态的事件列表容器。 |
| `event-list-group-{custom\|internal}` | 事件列表分组（自定义 / 内部）。 |
| `event-list-item-{id}` | 事件列表的一行。 |
| `event-create` | 「新建事件」按钮。 |
| `event-create-input` | 新建事件的内联输入框。 |
| `event-create-error` | 新建事件的校验错误文案。 |
| `event-delete-{id}` | 某一行的删除按钮。 |
| `event-delete-confirm` | 删除确认弹窗的「删除」按钮。 |
| `event-delete-cancel` | 删除确认弹窗的「取消」按钮。 |
| `event-empty` | 未选择事件时的面板空态。 |
| `event-list-empty` | 事件列表空态。 |
| `event-list-loading` | 事件列表加载态。 |
| `event-list-error` | 事件列表读取失败态。 |
| `event-list-retry` | 事件列表读取失败后的重试按钮。 |
| `event-loading` | 正文（当前事件）加载态。 |
| `event-error` | 正文读取失败态。 |
| `event-retry` | 正文读取失败后的重试按钮。 |
| `event-trigger` | 触发器下拉。 |
| `event-trigger-readonly` | 触发器只读文本（无清单或内部事件）。 |
| `event-unsaved` | 「未保存」标记。 |
| `event-save` | 「保存」按钮。 |
| `event-notice` | 面板底部通知行。 |
| `event-view-toggle` | 三视图切换控件。 |
| `event-block-search` | 「搜索积木」按钮。 |
| `event-block-search-input` | 搜索弹层的输入框。 |
| `event-block-search-item-{type}` | 搜索弹层里的一条结果。 |
| `event-block-search-empty` | 搜索无结果提示。 |
| `event-block-tree` | 积木树根节点（唯一滚动容器）。 |
| `event-block-tree-empty` | 积木树空态。 |
| `event-block-row-{path}` | 一行积木。 |
| `event-block-drag-{path}` | 一行的拖拽手柄。 |
| `event-block-delete-{path}` | 一行的「删除积木」按钮。 |
| `event-block-add-child-{path}` | 一行的「添加子块」按钮。 |
| `event-block-toggle-{path}` | 一行的折叠 / 展开箭头。 |
| `event-block-param-{path}-{name}` | 一行里的一个参数控件。 |
| `event-block-unknown-{path}` | 未注册积木的只读叶子行。 |
| `event-block-insert` | 拖拽插入指示线。 |
| `event-block-announce` | 键盘重排后的 `aria-live="polite"` 播报元素。 |
| `event-code-popover` | 手写 JS 弹层。 |
| `event-code-input` | 手写 JS 弹层的文本域。 |
| `event-code-confirm` | 手写 JS 弹层的「确定」。 |
| `event-code-cancel` | 手写 JS 弹层的「取消」。 |
| `event-text-editor` | 中立结构文本域。 |
| `event-text-apply` | 「应用到积木」按钮。 |
| `event-text-revert` | 「还原文本」按钮。 |
| `event-text-error` | 中立结构解析错误条。 |
| `event-real-text` | 真实格式只读 `<pre>`。 |
| `event-copy` | 真实格式「复制」按钮。 |
| `event-translate-error` | 真实格式转译失败状态块。 |
| `event-translate-retry` | 真实格式转译失败后的重试按钮。 |
| `event-switch-dialog` | 切换事件三态弹窗。 |
| `event-switch-save` | 切换弹窗的「保存并切换」。 |
| `event-switch-discard` | 切换弹窗的「不保存切换」。 |
| `event-switch-cancel` | 切换弹窗的「取消」。 |

### 11. 修改文件（非新增代码目录）

| 文件 | 改动 | 用途 |
|------|------|------|
| `packages/libs/editor-impl/package.json` | `exports` 增加 `"./event": "./src/event/index.ts"`（放在 `./explorer` 与 `./shell` 之间） | 让宿主能按 subpath 导入事件能力；不新增依赖。 |
| `.dependencyCruiser.cjs` | 把 `event` 加入根 barrel 规则、`react`/`shell` 规则、能力互斥规则、`resources`/`edit` 规则的目录列表 | 让「event 不得 import 其他能力 / 其他能力不得 import event」由机器保证。 |

---

## Plan 02

**性质：只做声明（零行为）。** 只写类型、常量、包导出映射与依赖边界规则，不写任何函数体或运行时逻辑。

| 文件 | 用途 |
|------|------|
| `packages/libs/editor-impl/src/event/types.ts` | 全部中立模型、注册表、事件集、转译器、查询面、能力、面板视图状态、组件 props、撤销载荷的类型声明。 |
| `packages/libs/editor-impl/src/event/constants.ts` | 全部 `EVENT_*` 常量与内置分类标签。 |
| `packages/libs/editor-impl/src/event/index.ts` | 同层桶文件，只 `export * from './types'` 与 `'./constants'`。 |
| `packages/libs/editor-impl/package.json` | 新增 `./event` subpath 映射。 |
| `.dependencyCruiser.cjs` | 四条能力规则加入 `event`。 |

本计划登记的名字（用途见「共通契约」）：`INeutralEvent`、`IEventBlockNode`、`IEventSlotOfBlocks`、`IEventSlotOfCode`、`IEventSlot`、`IEventFlattenedRow`、`EventBlockPath`、`IBlockRegistry`、`IEventBlockParamOption`、`IEventBlockParamSchema`、`IEventBlockBodySchema`、`IEventBlockValueSchema`、`IEventBlockSchema`、`IEventBlockPack`、`IEventRegistryDiagnostic`、`IRegisterPackResult`、`IEventSetPort`、`IEventSetRecord`、`IEventTranslator`、`IEventTranslateResult`、`IEventTranslateDiagnostic`、`IEventCatalog`、`IEventMeta`、`IEventEditorCapabilities`、`IEventTriggerOption`、`IEventPanelTarget`、`IEventPanelViewState`、`IEventCloseDialogState`、`IEventSwitchDialogState`、`IEventDeleteDialogState`、`IEventCreateState`、`IEventSearchState`、`IEventSearchItem`、`IEventSearchGroup`、`IEventSearchAnchor`、`IEventUndoData`、`IEventTriggerUndoData`、`IEventBarrierData`、全部组件 props 接口、`EventPanelStatus`、`EventViewMode`、`EventUndoType`、`BlockParamKind`、`EventSlotKind`、`EventSearchAnchorKind`、`RegistryDiagnosticLevel`，以及全部 `EVENT_*` 常量。`IPointSelectOpener` / `IAssetPickerOpener` / `ICopyCapability` 从 `../react/capabilities` 复用，不新造。

---

## Plan 03

**性质：做实现 + 做测试。** 实现纯函数模型层并写四份模型测试；不改任何视图或面板。

| 文件 | 用途 |
|------|------|
| `packages/libs/editor-impl/src/event/model/tree.ts` | 树操作与路径解析：压平、查找、插入、删除、移动、改参数、改值槽、落点合法性。 |
| `packages/libs/editor-impl/src/event/model/normalize.ts` | 键序规范化、不安全键过滤、非有限数拒绝、规模上限。 |
| `packages/libs/editor-impl/src/event/model/serialize.ts` | 确定性 JSON 写出与 JSON / JSON5 两段式读入。 |
| `packages/libs/editor-impl/src/event/model/validation.ts` | 事件 id、触发器、参数值校验。 |
| `packages/libs/editor-impl/src/event/model/index.ts` | 模型层桶文件，只做同层 `export *`。 |
| `packages/libs/editor-impl/src/event/__tests__/fixtures.ts` | 共享测试夹具：schema、假端口、假转译器、大树、两态样本。 |
| `packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts` | 树操作与 500 块压平测试。 |
| `packages/libs/editor-impl/src/event/__tests__/model.normalize.test.ts` | 确定性、不安全键、非有限数、上限测试。 |
| `packages/libs/editor-impl/src/event/__tests__/model.serialize.test.ts` | JSON / JSON5 往返与失败不抛测试。 |
| `packages/libs/editor-impl/src/event/__tests__/model.validation.test.ts` | 事件 id / 触发器 / 参数值校验测试。 |

本计划新增的名字：`flattenEventTree`、`findEventBlock`、`findEventSubtree`、`insertEventBlock`、`removeEventBlock`、`moveEventBlock`、`setEventParam`、`setEventValue`、`canDropEventBlock`、`parseEventBlockPath`（内部）、`normalizeNeutralEvent`、`isUnsafeKey`（内部）、`cloneAndNormalizeNode`（内部）、`serializeNeutralEvent`、`parseNeutralEvent`、`validateEventId`、`validateEventTrigger`、`validateEventParamValue`、`EVENT_TEST_SCHEMAS`、`createFakeEventSetPort`、`createFakeTranslator`、`createLargeEventTree`、`createSampleNeutralEvent`。每个名字的用途见「共通契约」第 7 节。

**实现期补充（Plan 03 执行时新增，已登记待确认；不改变设计方向）：**

| 名字 | 用途 |
|------|------|
| `IEventParseResult` | `parseNeutralEvent` 的返回形状：成功带 `value`、失败带可读 `error`；用具名接口避免内联对象类型。 |
| `IEventValidationResult` | `validateEventId` / `validateEventTrigger` / `validateEventParamValue` 的返回形状：`ok` + 可读原因。 |
| `IFakeEventSetPort` | 测试夹具 `createFakeEventSetPort` 的返回类型；`IEventSetPort` 的测试替身接口。 |
| `IFakeTranslator` | 测试夹具 `createFakeTranslator` 的返回类型；`IEventTranslator` 的测试替身接口。 |

---

## Plan 04

**性质：做实现 + 做测试。** 实现注册表与内置 pack，并写注册 / 回滚 / 内置块测试。

| 文件 | 用途 |
|------|------|
| `packages/libs/editor-impl/src/event/registry/registry.ts` | `BlockRegistry` 类：两级注册、校验、原子提交、替换回滚、查询。 |
| `packages/libs/editor-impl/src/event/registry/builtin.ts` | `createBuiltinEventPack()`：7 个内置通用块的工厂。 |
| `packages/libs/editor-impl/src/event/registry/index.ts` | 注册表桶文件，只做同层 `export *`。 |
| `packages/libs/editor-impl/src/event/index.ts` | 追加 `export * from './registry';`。 |
| `packages/libs/editor-impl/src/event/__tests__/registry.test.ts` | 注册 / 替换 / 回滚 / 内置 pack 测试。 |

本计划新增的名字：`BlockRegistry`、`createBuiltinEventPack`，以及 7 个内置块的 `type` id 与槽位 id：

| 名字 | 用途 |
|------|------|
| `control.if` | 「条件」块的 type id：`condition` 值槽 + `then` / `else` 两个 body。 |
| `control.loop` | 「循环」块的 type id：`condition` 值槽 + `body`。 |
| `control.return` | 「返回值」块的 type id：`value` 值槽。 |
| `data.variable` | 「变量」块的 type id：`name` 短文本参数 + `initial` 可选值槽。 |
| `data.text` | 「文本」块的 type id：`text` 短文本参数。 |
| `call.externalEvent` | 「插入外部事件」块的 type id：`eventId` 的事件引用参数。 |
| `comment.note` | 「注释」块的 type id：`text` 的 `Code` 参数。 |
| `condition` / `then` / `else` / `body` / `value` / `name` / `initial` / `text` / `eventId` | 上述内置块使用的参数 / body / value 槽 schema id；只有字符串 id 本身才使用字面量。 |

---

## Plan 05

**性质：做实现（只读查询面）+ 做测试（端口与转译器契约）。** 不新增真实转译器，只固定契约。

| 文件 | 用途 |
|------|------|
| `packages/libs/editor-impl/src/event/eventSet.ts` | `createEventCatalog(port)` 只读查询面。 |
| `packages/libs/editor-impl/src/event/__tests__/eventSet.test.ts` | 查询面与端口契约测试。 |
| `packages/libs/editor-impl/src/event/__tests__/translator.test.ts` | 转译器确定性 / `raw` 透传 / 失败不抛契约测试。 |
| `packages/libs/editor-impl/src/event/__tests__/fixtures.eventSet.ts` | 含 `raw` 的样本夹具，避免改动共享 `fixtures.ts`。 |

本计划新增的名字：`createEventCatalog`（用端口组装只读查询面）、`createRawCarryingNeutralEvent`（返回含未知块 `raw` 的中立事件样本，专供透传测试）。`IEventSetPort` / `IEventTranslator` / `IEventCatalog` / `IEventMeta` 是 Plan 02 已登记的类型，本计划只消费。

---

## Plan 06

**性质：做实现 + 做测试（第一条端到端 tracer 竖切）。** 从开发宿主打开面板 → 渲染树 → 改布尔参数 → 保存 → 重开读回。

| 文件 | 用途 |
|------|------|
| `packages/libs/editor-impl/src/event/eventPanel.ts` | 最小 `EventPanel` 数据层：initialize / openEvent / save / setParam / 状态发布 / 生命周期空实现。 |
| `packages/libs/editor-impl/src/event/eventPanelType.ts` | `createEventPanelType(capabilities)` 与内联 SVG 图标。 |
| `packages/libs/editor-impl/src/event/components/EventPanelView.tsx` | 最小面板视图：工具栏 + 列表 + 积木树。 |
| `packages/libs/editor-impl/src/event/components/BlockTree.tsx` | 最小积木树：按行渲染、缩进、布尔参数。 |
| `packages/libs/editor-impl/src/event/components/index.ts` | 组件桶文件，只做同层 `export *`。 |
| `packages/libs/editor-impl/src/event/index.ts` | 追加 `./components`、`./eventSet`、`./eventPanel`、`./eventPanelType` 导出。 |
| `packages/libs/editor-impl/src/event/__tests__/eventPanelType.test.ts` | 面板类型 id / name / icon / 无 `canOpen` / 无 `createOpenParam` 测试。 |
| `packages/apps/editor-dev/src/demo/eventDemo.ts` | 演示事件集、演示转译器、演示块、能力包、菜单注册。 |
| `packages/apps/editor-dev/src/main.tsx` | 组合根：创建注册表、注册 pack、注册面板类型、调用演示注册。 |
| `packages/apps/editor-dev/src/__tests__/devHostEvent.test.tsx` | tracer 端到端测试。 |

本计划新增的名字：`EventPanel`、`createEventPanelType`、`isEventPanelTarget`（内部）、`createEventIcon`（内部）、`EventPanelView`、`BlockTree`，以及开发宿主侧：

| 名字 | 用途 |
|------|------|
| `createDemoTranslator` | 返回演示用双向转译器；真实格式只是 demo JSON，文件头注明 demo only。 |
| `createDemoBlocks` | 返回演示领域块 pack（本计划至少 `demo.toggle`）。 |
| `createEventDemoCapabilities` | 组装 `IEventEditorCapabilities`（注册表、事件集端口、转译器、可选能力）。 |
| `registerEventDemo` | 在开发宿主注册「打开事件编辑器（演示）」菜单项。 |
| `EVENT_DEMO_MENU_ID` | 演示菜单项的稳定 id。 |
| `EVENT_DEMO_MENU_TITLE` | 演示菜单项显示文案「打开事件编辑器（演示）」。 |
| `custom-1` | 演示作者事件 id，含 `control.if` 与 `demo.toggle`。 |
| `@internal/demo` | 演示内部事件 id，用于内部事件锁定验收。 |
| `demo.toggle` | 演示领域块的 type id，带一个 `enabled` 布尔参数。 |

**实现期补充（Plan 06 执行时新增，已登记待确认；不改变设计方向）：**

| 名字 | 用途 |
|------|------|
| `createDemoEventPort` | 开发宿主演示用内存事件集端口工厂：每次调用返回一份独立的演示事件集（含 `custom-1` 与 `@internal/demo`），供组合根注入 `IEventSetPort`。 |

另：`registerEventDemo` 的返回值定为装配好的 `IEventEditorCapabilities`，供组合根紧接着注册事件面板类型；菜单注册职责不变。

---

## Plan 07

**性质：做实现 + 做测试。** 把最小树扩展为完整行块编辑面：十种参数控件、行组件、值槽两态、未知块兜底、手写 JS 弹层。

| 文件 | 用途 |
|------|------|
| `packages/libs/editor-impl/src/event/components/BlockParam.tsx` | 十种参数控件分派。 |
| `packages/libs/editor-impl/src/event/components/BlockRow.tsx` | 一行积木：手柄、折叠、名称、参数、值槽、未知块。 |
| `packages/libs/editor-impl/src/event/components/BlockCodePopover.tsx` | 手写 JS / 注释弹层。 |
| `packages/libs/editor-impl/src/event/components/BlockTree.tsx` | 改为逐行渲染 `BlockRow`、折叠集合、空树 / 空 body。 |
| `packages/libs/editor-impl/src/event/components/EventPanelView.tsx` | 接上参数 / 值槽 / 选点 / 素材 / 搜索占位回调。 |
| `packages/libs/editor-impl/src/event/components/index.ts` | 追加组件导出。 |
| `packages/libs/editor-impl/src/event/eventPanel.ts` | 增加 `setValue` / `pickPoint` / `pickAsset` / `openSearch`（占位）。 |
| `packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx` | 行 / 缩进 / 折叠 / 参数 chip / 未知块 / 空树 / 提交测试。 |

本计划新增的名字：`BlockParam`、`BlockRow`、`BlockCodePopover`、`EventPanel.setValue`、`EventPanel.pickPoint`、`EventPanel.pickAsset`、`EventPanel.openSearch`（先只发布「打开」态，Plan 09 补结果与插入）。组件 props 已由 Plan 02 登记，本计划只消费。

---

## Plan 08

**性质：做实现 + 做测试。** 上下拖动重排、实时插入预览、让位动画、自动滚动、键盘重排。

| 文件 | 用途 |
|------|------|
| `packages/libs/editor-impl/src/event/model/drag.ts` | 拖拽几何与落点合法性纯函数。 |
| `packages/libs/editor-impl/src/event/model/index.ts` | 追加 `export * from './drag';`。 |
| `packages/libs/editor-impl/src/event/components/BlockTree.tsx` | 指针捕获、插入线、让位、自动滚动、键盘重排、稳定 key。 |
| `packages/libs/editor-impl/src/event/components/BlockRow.tsx` | 拖拽手柄与拖动中的行类名。 |
| `packages/libs/editor-impl/src/event/components/EventPanelView.tsx` | 把 `onMoveBlock` 下传 `BlockTree`。 |
| `packages/libs/editor-impl/src/event/eventPanel.ts` | `moveBlock` 与缓存组件的 `onMoveBlock` 注入。 |
| `packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx` | 纯几何、指针拖动、键盘重排、真实面板拖动用例。 |

本计划新增的名字：`computeEventDropTarget`、`resolveEventDropDepth`、`EventPanel.moveBlock`。`event-block-insert` / `eevent-block-insert` / `eevent-block-dragging` / `eevent-block-shifting` 也在本计划首次挂载（样式由 Plan 13 提供）。

**实现期补充（Plan 08 执行时新增，已登记待确认；不改变设计方向）：**

| 名字 | 用途 |
|------|------|
| `IEventDropTarget` | `computeEventDropTarget` 的返回形状：`{ index, depth, top, valid }`，用具名接口避免内联对象类型。 |
| `onDragHandlePointerDown` | `IBlockRowProps` 新增可选回调：手柄指针按下时把事件与该行路径交回 `BlockTree`。 |
| `onDragHandleKeyDown` | `IBlockRowProps` 新增可选回调：手柄键盘重排时把事件与该行路径交回 `BlockTree`。 |
| `dragging` | `IBlockRowProps` 新增可选布尔：该行正在被拖动，行以 40% 不透明度并挂 `eevent-block-dragging`。 |
| `shiftOffset` | `IBlockRowProps` 新增可选数字：让位位移像素，非零时挂 `eevent-block-shifting` 并用 `translateY` 位移。 |
| `dragHintId` | `IBlockRowProps` 新增可选字符串：拖动中该行 `aria-describedby` 指向的隐藏说明元素 id。 |
| `event-block-announce` | 键盘重排后的 `aria-live="polite"` 播报元素 `data-test-id`。 |

---

## Plan 09

**性质：做实现 + 做测试。** 积木搜索：过滤、分组、键盘选择、从不同锚点插入。

| 文件 | 用途 |
|------|------|
| `packages/libs/editor-impl/src/event/model/search.ts` | 搜索过滤、分组、高亮片段、插入锚点纯函数。 |
| `packages/libs/editor-impl/src/event/model/index.ts` | 追加 `export * from './search';`。 |
| `packages/libs/editor-impl/src/event/components/BlockSearchPopover.tsx` | 搜索弹层组件。 |
| `packages/libs/editor-impl/src/event/components/BlockTree.tsx` | 五类搜索入口接到 `onOpenSearch`。 |
| `packages/libs/editor-impl/src/event/components/EventPanelView.tsx` | 搜索按钮与弹层挂载。 |
| `packages/libs/editor-impl/src/event/components/index.ts` | 追加组件导出。 |
| `packages/libs/editor-impl/src/event/eventPanel.ts` | `openSearch` 完整实现、`setSearchQuery`、`insertBlock`。 |
| `packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx` | 纯函数、组件、真实面板插入用例。 |

本计划新增的名字：`filterEventBlockSchemas`、`groupEventSearchItems`、`highlightEventSearchLabel`、`resolveEventInsertAnchor`、`BlockSearchPopover`、`EventPanel.setSearchQuery`、`EventPanel.insertBlock`；`EventPanel.openSearch` 在本计划补齐完整实现（名字沿用 Plan 07）。

---

## Plan 10

**性质：做实现 + 做测试。** 完整事件列表、新建 / 删除、工具栏、触发器、保存、关闭三态、切换三态、内部事件锁定。

| 文件 | 用途 |
|------|------|
| `packages/libs/editor-impl/src/event/components/EventToolbar.tsx` | 工具栏：id、触发器、未保存、保存。 |
| `packages/libs/editor-impl/src/event/components/EventList.tsx` | 事件列表四态、分组、新建按钮、列表重试。 |
| `packages/libs/editor-impl/src/event/components/EventListItem.tsx` | 列表行：id、触发器标签、内部锁、删除按钮。 |
| `packages/libs/editor-impl/src/event/components/EventCreateRow.tsx` | 新建事件内联输入与校验。 |
| `packages/libs/editor-impl/src/event/components/EventDeleteDialog.tsx` | 删除确认弹窗。 |
| `packages/libs/editor-impl/src/event/components/EventSwitchDialog.tsx` | 切换事件三态弹窗。 |
| `packages/libs/editor-impl/src/event/components/EventPanelView.tsx` | 组合工具栏 / 列表 / 内容区，挂载三个对话框。 |
| `packages/libs/editor-impl/src/event/components/index.ts` | 追加组件导出。 |
| `packages/libs/editor-impl/src/event/eventPanel.ts` | 触发器、列表刷新、新建 / 删除、关闭 / 切换三态、重试。 |
| `packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx` | 工具栏 / 列表 / 新建 / 删除 / 重试 / 触发器接线测试。 |
| `packages/libs/editor-impl/src/event/__tests__/eventPanelSwitch.test.tsx` | 切换三态 / 关闭三态 / 保存失败测试。 |

本计划新增的名字：`EventToolbar`、`EventList`、`EventListItem`、`EventCreateRow`、`EventDeleteDialog`、`EventSwitchDialog`，以及面板方法 `EventPanel.setTrigger`、`EventPanel.retryLoad`、`EventPanel.publishTriggerCatalog`、`EventPanel.refreshEventList`、`EventPanel.beginCreate`、`EventPanel.setCreateInput`、`EventPanel.cancelCreate`、`EventPanel.confirmCreate`、`EventPanel.requestDelete`、`EventPanel.confirmDelete`、`EventPanel.cancelDelete`（关闭删除确认框，对应 `onCancelDelete`）、`EventPanel.resolveSwitch`、`EventPanel.resolveClose`。`EventPanel.onRequestClose` / `EventPanel.onDiscard` / `EventPanel.onSwitchIn` / `EventPanel.onSwitchOut` / `EventPanel.dispose` 的完整实现也落在本计划。私有发布点 `EventPanel.publishCreate`（`create` 状态的唯一写入路径）不导出。

---

## Plan 11

**性质：做实现 + 做测试。** 双视图（中立结构可编辑 / 真实格式只读）、三视图切换、可复用 `EventEditorView` 抽取。

| 文件 | 用途 |
|------|------|
| `packages/libs/editor-impl/src/event/components/EventTextView.tsx` | 中立结构可编辑文本视图。 |
| `packages/libs/editor-impl/src/event/components/EventRealTextView.tsx` | 真实格式只读视图 + 复制。 |
| `packages/libs/editor-impl/src/event/components/EventEditorView.tsx` | 不含事件列表的可复用编辑组件。 |
| `packages/libs/editor-impl/src/event/components/EventStatusBlock.tsx` | 可复用状态块（标题 + 原因 + 重试）。 |
| `packages/libs/editor-impl/src/event/components/EventPanelView.tsx` | 重构为 `EventList` + `EventEditorView` 组合。 |
| `packages/libs/editor-impl/src/event/components/index.ts` | 追加组件导出。 |
| `packages/libs/editor-impl/src/event/eventPanel.ts` | 文本草稿 / 应用 / 还原 / 复制 / 转译重试 / 视图切换。 |
| `packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx` | 应用 / 还原 / 解析失败 / 复制 / 转译失败 / 三视图测试。 |

本计划新增的名字：`EventTextView`、`EventRealTextView`、`EventEditorView`、`EventStatusBlock`，以及面板方法 `EventPanel.applyTextDraft`、`EventPanel.revertTextDraft`、`EventPanel.copyRealText`、`EventPanel.retryTranslate`、`EventPanel.setViewMode`。CSS 类 `eevent-text` / `eevent-text-readonly` / `eevent-state` 在本计划首次挂载。

---

## Plan 12

**性质：做实现 + 做测试。** 接入外壳统一撤销 / 重做：整树快照、按类型分派、屏障与跨事件守卫，并补齐行尾删除积木。

| 文件 | 用途 |
|------|------|
| `packages/libs/editor-impl/src/event/eventPanel.ts` | `recordEdit` / `deleteBlock` / `registerBarrier` 与真实 `undo` / `redo` 分派。 |
| `packages/libs/editor-impl/src/event/components/BlockRow.tsx` | 行尾「删除积木」按钮。 |
| `packages/libs/editor-impl/src/event/components/BlockTree.tsx` | 透传 `onDeleteBlock`。 |
| `packages/libs/editor-impl/src/event/components/EventEditorView.tsx` | 透传 `onDeleteBlock`。 |
| `packages/libs/editor-impl/src/event/components/EventPanelView.tsx` | 透传 `onDeleteBlock`。 |
| `packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx` | 七类撤销 / 屏障 / 跨事件守卫测试。 |

本计划新增的名字：`EventPanel.recordEdit`（私有）、`EventPanel.deleteBlock`、`EventPanel.registerBarrier`（私有）；`EventPanel.undo` / `EventPanel.redo` 从 Plan 06 的空方法体在原位替换为真实分派，名字不变。

---

## Plan 13

**性质：做实现 + 做测试（界面与宿主收口）。** 补齐 `.eevent-*` 样式、把开发宿主演示做全、扩展端到端测试。

| 文件 | 用途 |
|------|------|
| `packages/libs/editor-impl/src/event/event.css` | 全部 `.eevent-*` 样式：布局、颜色、排版、交互态、reduced motion。 |
| `packages/libs/editor-impl/src/event/components/EventPanelView.tsx` | 第一行 `import '../event.css';`；若校验发现漏挂类名则回补。 |
| `packages/apps/editor-dev/src/demo/eventDemo.ts` | 演示做全：内部事件、双视图、复制 / 选点 / 素材能力、三个领域块、两个菜单。 |
| `packages/apps/editor-dev/src/main.tsx` | 保持既有注册并接上完整演示。 |
| `packages/apps/editor-dev/src/__tests__/devHostEvent.test.tsx` | 编辑 → 保存 → 重开 / 内部锁定 / 三视图 / 复制可用性 / 关键 test id。 |

本计划新增的 CSS 类：`eevent-panel`、`eevent-toolbar`、`eevent-side`、`eevent-list`、`eevent-list-row`、`eevent-list-group`、`eevent-tag`、`eevent-main`、`eevent-viewbar`、`eevent-tree`、`eevent-block-row`、`eevent-block-param`、`eevent-block-insert`、`eevent-block-dragging`、`eevent-block-shifting`、`eevent-block-unknown`、`eevent-text`、`eevent-text-readonly`、`eevent-state`、`eevent-notice`（统一以 `.eevent-` 前缀书写）。本计划新增的演示名字：`custom-2`（第二条作者事件）、`custom-callable`（「插入外部事件」候选作者事件）、`@internal/demo-map`（演示菜单打开的内部地图事件）、`demo.moveTo`（坐标 + 数字演示块）、`demo.playAsset`（素材演示块）、`EVENT_DEMO_INTERNAL_MENU_ID` 与 `EVENT_DEMO_INTERNAL_MENU_TITLE`（「打开内部事件（演示）」菜单项）。Plan 06 已登记的 `custom-1` / `@internal/demo` / `demo.toggle` 继续保留。

---

## Plan 14

**性质：做收口（含全量测试门禁）。** 不改 `packages/` 源码，只回填验证矩阵、交付人工验收清单与收口报告。

| 文件 | 用途 |
|------|------|
| `.planning/phases/06-event-editor/06-VALIDATION.md` | 回填 Plan / Wave / Task、置 `status: validated` / `nyquist_compliant: true` / `wave_0_complete: true`。 |
| `.planning/phases/06-event-editor/06-UAT.md` | 三条人工验收清单（打开 → 编辑 → 保存 → 重开；500+ 块；内部事件锁定）。 |
| `.planning/phases/06-event-editor/06-14-SUMMARY.md` | 本阶段产出清单、Source audit、EVENT-01 追溯、未做 / 已知限制、偏差与建议。 |

本计划不新增代码名字；它汇总并核对本文件登记过的全部名字、文件、CSS 类、`data-test-id`、包 subpath 与面板标识。

---

## Plan 15

**性质：接口与命名收口（gap 修复批次 Plan 15–23 的命名门禁）。** 只改类型形状、路径语法与登记表，不实现任何行为；为让 typecheck 保持绿色，同时做与删除 `readonly` 死字段相关的最小机械删改。

本计划只做接口：本文件登记的路径解析 / 拼装、移动目标换算、搜索锚点解析、保存禁用第四条、列表键盘导航、JSON 参数与面板一致性等行为，分别由 Plan 16–23 实现，Plan 15 只落类型、注释、登记表与机械删改。

本计划登记的改动与新增名字如下（**均待用户确认**）：

### 1. 路径语法扩展（Plan 17 实现，Plan 15 只登记语法）

| 名字 | 种类 | 用途 / 形状 |
|------|------|-------------|
| 值槽路径段 | 语法 | `EventBlockPath` 增加「值槽段」：`#<转义后的值槽 id>`，如 `0#value.0`、`0#value.0#inner.1`。`#slotId` 表示进入该节点的具名值槽（必须是 `EventSlotKind.Blocks`），其后必须紧跟一个数字段表示槽内子块下标。 |
| 值槽路径转义 | 语法 | 值槽 id 写入路径前，把 `%` → `%25`、`#` → `%23`、`.` → `%2E`；因此路径可以按 `.` 与 `#` 无歧义拆分。 |
| `IEventIndexStep` | 内部 interface | 路径步骤：`{ kind: 'index'; index: number }`，表示在合并 body 序列或值槽数组里取一个子块。 |
| `IEventSlotStep` | 内部 interface | 路径步骤：`{ kind: 'slot'; slotId: string }`，表示进入一个具名值槽。 |
| `IEventPathStep` | 内部 type 别名 | `IEventIndexStep \| IEventSlotStep`，路径解析后的步骤联合。 |
| `IEventContainerRef` | 内部 type 别名 | 容器引用：`{ kind: 'root' }` / `{ kind: 'body'; bodyId: string }` / `{ kind: 'slot'; slotId: string }`，供更新 / 删除 / 插入沿路径重建节点。 |
| `parseEventBlockPath` | 内部函数（签名改变） | 返回 `readonly IEventPathStep[] \| null`；非法路径（首段是值槽、值槽段后没有数字段、非法转义）返回 `null`。 |
| `encodeEventSlotPathSegment` | 内部函数 | 把值槽 id 转义成 `#` 段的载荷。 |
| `decodeEventSlotPathSegment` | 内部函数 | 把路径里的值槽段还原成值槽 id。 |
| `formatEventBlockPath` | 内部函数 | 拼绝对路径：根 `a`、body 子块 `a.b`、值槽子块 `a#slot.b`。 |

### 2. 移动与计数（Plan 16 实现）

| 名字 | 种类 | 用途 |
|------|------|------|
| `countEventNodes` | 内部函数 | 用显式栈统计整棵中立树的节点数（含值槽子块），用于移动后「节点守恒」兜底。 |
| `findEventNodePath` | 内部函数 | 按**对象身份**在树里找回某个节点当前的绝对路径；找不到返回 `null`。Plan 16 先只按 body 规则拼路径；Plan 17 起改用 `formatEventBlockPath`，遍历 body 与值槽子块并拼出含 `#<转义 slotId>` 段的绝对路径。 |
| `resolveMoveTarget` | 内部函数（返回形状改变） | 不再返回「移除前的目标路径」，改为返回 `{ parent: IEventBlockNode \| null; parentPath: EventBlockPath \| null; bodyId: string \| null; index: number }`；`parent` 为 `null` 表示根层。`parentPath` 保留压平行的绝对路径，用于「按身份找回失败时」的兜底定位（祖先路径不因删除其内部节点而改变）。 |

### 3. 搜索锚点（Plan 20 实现）

| 名字 | 种类 | 用途 |
|------|------|------|
| `IEventSearchAnchor.bodyId` | 可选字段 | `BodyEnd` 锚点显式携带用户点击的 body id；缺省时才回退到「第一个空 body」的旧启发式。 |
| `IEventSearchAnchor.slotId` | 可选字段 | `ValueSlot` 锚点显式携带用户点击的值槽 id；缺省时才回退到「第一个空槽」。 |
| `resolveEventInsertAnchor` | 导出函数（签名扩展） | 参数追加两个可选参数 `bodyId?: string`、`slotId?: string`；原有四个参数与调用点保持兼容。 |
| `findSlotIdOfChild` | 内部函数 | 在父节点的值槽表里按对象身份找子块所在的值槽 id；`AfterRow` 锚点落在值槽子块上时用它把插入定位回同一个槽。 |

### 4. 保存按钮与列表键盘（Plan 21 实现）

| 名字 | 种类 | 用途 |
|------|------|------|
| `IEventToolbarProps.textError` | 可选字段 | 中立结构文本当前的解析错误；非空即表示存在「未应用且非法」的结构文本，参与保存禁用判断。 |
| `resolveSaveDisabledReason` | 内部函数（签名改变） | 改为 `(saving: boolean, dirty: boolean, hasInvalidTextDraft: boolean)`；不再有 `readonly` 参数。 |
| `collectEventIds` | 内部函数 | 按「自定义在前、内部在后」的顺序收集当前列表里的事件 id，供键盘导航。 |
| `resolveAdjacentEventId` | 内部函数 | 在有序事件 id 里取当前项的上一个 / 下一个 id；越界返回 `null`。 |
| `stripEventLoadErrorPrefix` | 内部函数 | 去掉通知行文案开头的「事件读取失败：」，避免错误状态块标题与原因重复。 |
| `event-block-add-child-{path}-{bodyId}` | `data-test-id` | 空 body 的「添加子块」按钮 test id；行尾 `+` 继续使用 `event-block-add-child-{path}`，两者不再撞号。 |

### 5. 注册表与参数控件（Plan 22 实现）

| 名字 | 种类 | 用途 |
|------|------|------|
| `pack.invalid-shape` | 诊断码 | `registerPack` / `registerBlock` / `replacePack` 收到 `null` 或非对象时返回的稳定诊断码；`ok` 为 `false`，不抛异常（D-07）。 |
| `IJsonParamParseResult` | 内部 type 别名 | JSON 参数确认时的解析结果：`IJsonParamParseSuccess \| IJsonParamParseFailure`。 |
| `IJsonParamParseSuccess` | 内部 interface | `{ ok: true; value: unknown }`：解析成功后的值。 |
| `IJsonParamParseFailure` | 内部 interface | `{ ok: false; error: string }`：解析失败的可读原因。 |
| `parseJsonParamText` | 内部函数 | 把弹层文本解析成 JSON 值；失败返回可读原因，不抛异常。 |
| `toJsonDisplayText` | 内部函数 | JSON 参数的展示 / 弹层初值：字符串原样，其余用 `JSON.stringify(value, null, 2)`，`undefined` / `null` 为空串。 |
| `event-json-param-error` | `data-test-id` | JSON 参数解析失败时芯片旁的 12px Destructive 错误文案；文案固定为「JSON 解析失败：{原因}。未写入参数。」，弹层保持打开。 |

### 6. 面板一致性（Plan 23 实现）

| 名字 | 种类 | 用途 |
|------|------|------|
| `EventPanel.refreshRealTextIfVisible` | 私有方法 | 仅当 `viewMode === EventViewMode.Real` 时重算 `realText`；撤销 / 重做与触发器写回后调用，保证「看到的就是会写入的」（D-02）。 |

### 7. 删除 / 移除（待确认）

| 名字 | 种类 | 处理 |
|------|------|------|
| `IEventPanelViewState.readonly` | 已导出字段 | **删除**。全仓库没有把整事件置为只读的场景；给 `@internal` 事件置 `true` 会连带禁用保存，违反 D-12「正文可编辑」。 |
| `IEventToolbarProps.readonly` | 已导出字段 | **删除**，与上一条同源；工具栏的「只读无法保存」分支一并删除。 |
| `SlotRowList` | 内部组件 | **删除**。值槽子块改由压平行统一渲染（Plan 18），不再在 `BlockRow` 内递归渲染。 |
| `event-block-value-{path}-{slotId}`（非空结构化槽） | `data-test-id` | 语义收窄：只用于空槽与手写 JS 槽；非空结构化槽的子块改用自己的行 test id。 |

### 8. 新增用户可见文案（待确认）

| 用途 | 文案 |
|------|------|
| 保存禁用原因（非法文本草稿） | 结构文本存在未应用且非法的修改。 |
| 内部事件文本应用提示 | 内部事件的触发器不可修改，已按原触发器应用。 |
| 内部事件保存拒绝 | 内部事件的触发器不可修改，已拒绝保存。 |
| JSON 参数解析失败 | JSON 解析失败：{原因}。未写入参数。 |
| 选点结果非法 | 选点返回的坐标无效，已忽略。 |
| 素材结果非法 | 素材选择返回的数据无效，已忽略。 |
| 不可序列化快照降级 | 事件内容无法序列化，已保留上一份结构文本。 |

---

## 待用户确认的具体选项

请逐节核对后，用纯文字回复以下三种结论之一：

1. **全部可以** — 按本文件执行 Plan 02 起。
2. **大体可以，但有若干名字要改** — 请逐条给出「现名 → 新名」，我更新本文件后再开工。
3. **需要重写某些节** — 请指出要改的节与方向。

确认之前，仓库源码保持零改动（`git status --porcelain` 只允许 `.planning/` 下的新增 / 修改）。
