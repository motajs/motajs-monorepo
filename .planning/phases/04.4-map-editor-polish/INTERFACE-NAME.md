# Phase 04.4 — 接口与命名提案 / 地图编辑器细节收尾

**Status: 已确认**

> **这份文件是什么：** 本阶段在写任何源码之前，先把要用到的全部对外名称摊开给用户确认。本文所有名称（组件名、文件名、接口名、类型名、枚举成员、方法名、视图字段、CSS 类名、`data-test-id`、偏好字段、宿主能力、测试文件名）**都是提案**，只有用户用文字确认后，才允许落进代码、后续计划或配置。
>
> **本文不改任何源码：** 只新增本文件；`packages/**` 一个字节都不动。
>
> **读法：** 先读「全局约定」，再按 `## Plan 02` 到 `## Plan 08` 一节一个计划看「名称 / 种类 / 文件位置 / 用途」四列表。每个 props 或视图字段成员单独占一行。最后看 F1–F10、接口层补充取舍、两张 test id 表与待确认清单。

**Scope:** Plan 02…08 会新建 / 改动的全部对外名称，以及研究点名、留给接口计划拍板的十二组契约结论。前序阶段已锁定的名称（`IMapDocument` / `IMapLayer` / `IMapSummary` / `IMapEditorCapabilities` / `IMapPanelViewState` / `MapUndoType` / `MapDialogKind` / `MapPanel` / `MapToolbar` / `MapCanvas` 等）不重复登记，只登记它们的**新增或删除成员**。

---

## 全局约定（先读这一节）

| # | 约定 | 具体口径 |
|---|------|----------|
| G1 | 方法引用 | 一律 `类名.方法名` 或 `接口名.方法名`（例如 `MapPanel.persistMapList`、`IMapEditorCapabilities.saveMapList`）；只有**自由函数**写裸名（例如 `reindexLayers`、`moveItem`、`resolveCanvasBox`）。禁止出现裸方法名。 |
| G2 | 接口成员只读 | 接口成员**默认 `readonly`**；只有外部确实需要直接修改的才非 `readonly`。本阶段没有例外：所有新 props / 视图状态 / 偏好模型成员一律 `readonly`。 |
| G3 | 枚举形态 | 一律 `const enum` + **数字**成员 + **大驼峰**成员名；不用字符串枚举、不用全大写成员。本阶段新增 `MapRailPage`，并给 `MapUndoType` / `MapDialogKind` 各追加一个成员。 |
| G4 | 类型导入 | **禁止 `import type`**；类型再导出用 `export type`。 |
| G5 | 文件头注释 | **不写文件头注释**。文件级说明写在 import 之后、正式代码之前；桶文件不写注释。 |
| G6 | 桶文件 | 一律 `export *`，**不跨目录深路径转发**；`map/model/index.ts` 只按既有格式各加一行。 |
| G7 | 不用字符串做键 | 状态 / 页面 / 种类一律用枚举；只有路径、`data-test-id`、偏好文件里的字符串值、日志 id 才用字符串字面量。 |
| G8 | 对象类型 | **禁止内联对象类型**；props / 复合形状一律单独声明 `interface`；**禁止对象联合类型**，拆成具名接口。 |
| G9 | 纯函数与类 | 纯功能函数保持裸函数（`reindexLayers` / `normalizeLayerOrder` / `moveItem` / `resolveCanvasBox` / `normalizeRailPreferences` / `serializeRailPreferences` / `toRailPageText` / `parseRailPage`）；只有有状态的东西才写成类并先声明 `interface` 再 `implements`。 |
| G10 | 文件命名与换行 | 代码文件名小驼峰（`mapRailPreference.test.ts` 等测试文件名沿用既有 `xxx.test.ts` / `xxx.test.tsx`）；Markdown 文件名连字符（本文件 `INTERFACE-NAME.md`）；全部新文件 LF。 |
| G11 | JSDoc 口径 | 类 / 接口 / 枚举本身不写 JSDoc；`type` 别名要写；方法 JSDoc 写在**接口源头**、多行、逐参数 `@param`；实现类不重复。 |
| G12 | 视图状态单一来源 | 所有可渲染状态进 `IMapPanelViewState`；组件不持有构造时的一次性副本，也不把可渲染状态放进组件 `useState`（行内改名草稿与拖拽临时态除外，它们是纯交互态）。 |
| G13 | 能力注入即权限 | 面板不碰文件系统；宿主能力全部经 `IMapEditorCapabilities`；未注入的能力对应入口禁用，面板方法仍有第二道判断。 |
| G14 | 不新增依赖 | 本阶段不新增任何运行时依赖；图标一律内联 SVG 16px、`currentColor`。 |

---

## Plan 02 — 图层结构编辑与层序

**这个计划要做什么：** 把图层的新增 / 删除 / 改名 / 排序收成「数组顺序唯一权威」的纯模型函数，`zIndex` 一律按下标 × 10 重算，面板只负责编排与撤销登记；同时把渲染层与工具栏从「读 `zIndex`」改成「读数组下标」。

| 名称 | 种类 | 文件位置 | 用途 |
|------|------|----------|------|
| `model/layers.ts` | 新文件 | `packages/libs/editor-impl/src/map/model/layers.ts` | 存放图层结构编辑与层序归一化的纯函数；不读文件、不碰 React / Pixi，可独立单测。 |
| `model/list.ts` | 新文件 | `packages/libs/editor-impl/src/map/model/list.ts` | 存放与具体模型无关的数组移动辅助函数，供地图列表与图层列表共用。 |
| `reindexLayers` | 自由函数，`(layers: readonly IMapLayer[]) => readonly IMapLayer[]` | 同上 `model/layers.ts` | 按数组顺序重算整列 `zIndex`（下标 × 10），返回新数组；不改顺序、不复制 `cells`，只复制图层对象。 |
| `normalizeLayerOrder` | 自由函数，`(document: IMapDocument) => INormalizedLayerOrder` | 同上 | 文档接收边界统一调用：外部 `zIndex` 与数组位置不一致时按数组重算，并用 `hadMismatch` 报告是否发生过不一致。 |
| `INormalizedLayerOrder` | interface（成员 `readonly document` / `readonly hadMismatch`） | 同上 | `normalizeLayerOrder` 的返回形状：归一化后的文档 + 是否发现过 `zIndex` 不一致。 |
| `INormalizedLayerOrder.document` | interface 成员，`IMapDocument` | 同上 | 归一化后的中立文档；调用方拿它替换当前文档。 |
| `INormalizedLayerOrder.hadMismatch` | interface 成员，`boolean` | 同上 | 这次归一化是否真的改过 `zIndex`；为真时调用方最多记一条警告。 |
| `addLayerToDocument` | 自由函数，`(document, name) => IMapDocument` | 同上 | 在数组末尾（最上层）追加一个图层，并整列重算 `zIndex`；不改其它图层对象。 |
| `removeLayerFromDocument` | 自由函数，`(document, layerId) => IMapDocument` | 同上 | 删除指定图层并整列重算 `zIndex`；找不到目标时返回同一引用，让调用方短路。 |
| `renameLayerInDocument` | 自由函数，`(document, layerId, name) => IMapDocument` | 同上 | 只改目标图层的 `name`（生成新图层对象），不动 `id` / `cells` / 顺序。 |
| `moveLayerInDocument` | 自由函数，`(document, from, to) => IMapDocument` | 同上 | 按数组下标移动图层并整列重算 `zIndex`；越界夹取，原地移动返回同一引用。 |
| `canRemoveLayer` | 自由函数，`(document: IMapDocument) => boolean` | 同上 | 「至少保留一层」的唯一判据：图层数大于 1 才可删；模型测试、面板命令与视图禁用共用它，避免三处各写一遍。 |
| `resolveNextLayerId` | 自由函数，`(layers: readonly IMapLayer[]) => string` | 同上 | 生成新图层 id：`layer-{当前最大序号 + 1}`；删除后再新增不得复用仍在使用的 id。 |
| `moveItem` | 泛型自由函数，`<T>(items: readonly T[], from: number, to: number) => readonly T[]` | 同上 `model/list.ts` | 泛型数组移动：越界下标夹取，原地移动返回同一引用；地图排序、图层排序与键盘重排共用。 |
| `IMapLayersUndoData` | interface（成员 `mapId` / `before` / `after` / `beforeCurrentLayerId` / `afterCurrentLayerId`） | `packages/libs/editor-impl/src/map/types.ts` | 图层结构编辑的撤销载荷：整段图层快照 + 改动前后的当前层标识。 |
| `IMapLayersUndoData.mapId` | interface 成员，`string` | 同上 | 这条撤销记录属于哪张地图；回放时与当前文档 id 不一致就直接返回。 |
| `IMapLayersUndoData.before` | interface 成员，`readonly IMapLayer[]` | 同上 | 改动前的整段图层数组；未变图层共享对象引用。 |
| `IMapLayersUndoData.after` | interface 成员，`readonly IMapLayer[]` | 同上 | 改动后的整段图层数组；撤销与重做在 before / after 之间切换。 |
| `IMapLayersUndoData.beforeCurrentLayerId` | interface 成员，`string` 或 `undefined` | 同上 | 改动前的当前层标识；撤销时一并恢复。 |
| `IMapLayersUndoData.afterCurrentLayerId` | interface 成员，`string` 或 `undefined` | 同上 | 改动后的当前层标识；重做时一并恢复。 |
| `MapUndoType.Layers` | 枚举成员（**追加在末尾，不改既有数值**） | `packages/libs/editor-impl/src/map/types.ts` | 标记「一笔图层结构编辑」的撤销记录类型；既有 `Cells` / `Property` / `Barrier` 的数值保持不变。 |
| `MapPanel.moveLayer` | 方法，`(layerId: string, to: number) => void` | `packages/libs/editor-impl/src/map/mapPanel.ts` | 把指定图层移动到目标下标：调用 `moveLayerInDocument`、登记一条 `MapUndoType.Layers`、发布新文档与脏状态。 |
| `MapPanel.addLayer` | 方法（**保留方法名**，方法体改为纯文档编辑），`(name: string) => Promise<void>` | 同上 | 在数组末尾新增图层并重算 `zIndex`；不再调用宿主能力、不再 `saveMapData`，属于文档内编辑而非退役。 |
| `MapPanel.removeLayer` | 方法，`(layerId: string) => void` | 同上 | 删除图层、重算 `zIndex`、登记撤销；删的不是当前层时**不改** `currentLayerId`，删的是当前层时切到相邻层。 |
| `MapPanel.renameLayer` | 方法，`(layerId: string, name: string) => string 或 null` | 同上 | 校验并改名；返回 `null` 表示成功，返回字符串表示错误文案（空名 / 重名），由视图显示在行内。 |
| `MapPanel.applyLayersUndo` | 私有方法，`(context: IUndoContext<unknown>, reverse: boolean) => void` | 同上 | 回放 `MapUndoType.Layers`：恢复 `layers` 与 `currentLayerId` 并一起发布；`mapId` 不匹配时直接返回。 |
| `IMapEditorCapabilities.addLayer` | 既有可选能力（**删除**） | `packages/libs/editor-impl/src/map/types.ts` | 图层新增改为文档内编辑后不再需要宿主加层；删除声明，宿主适配器同步移除实现。 |
| `nameLastLayer` | 既有私有自由函数（**删除**） | `packages/libs/editor-impl/src/map/mapPanel.ts` | 只被旧 `MapPanel.addLayer` 使用；随宿主能力退役一并删除。 |
| `MapBarrierAction.AddLayer` | 既有枚举成员（**删除**） | 同上 | 新增图层不再是不可撤销屏障，改为一条普通撤销记录；该屏障成员不再使用。 |
| `toMapDocument` 的 `zIndex` | 既有函数改造 | `packages/apps/editor-dev/src/backend/mapFiles.ts` | 把 `zIndex: position` 改成 `zIndex: position * 10`，让适配器输出的层序与数组下标一致。 |
| `createMapCapabilities` 返回对象 | 既有对象改造 | 同上 | 从返回对象里移除 `addLayer`，并新增 Plan 03 的 `saveMapList` / `deleteMap`。 |
| `console.warn('motajs:map:zIndex-mismatch', …)` | 警告通道（字符串 id + 控制台调用） | `packages/libs/editor-impl/src/map/mapPanel.ts` | `normalizeLayerOrder` 报告不一致时，在四个文档接收边界各记一次；每次加载最多一条，不进用户可见提示行，也不改 `@motajs/editor-core` 的 `messages.ts`。 |
| `model.layers.test.ts` | 测试文件（新建） | `packages/libs/editor-impl/src/map/__tests__/` | 钉住 `reindexLayers` / 四个结构编辑函数 / `canRemoveLayer` / `resolveNextLayerId` / `normalizeLayerOrder` 与 `moveItem` 的边界语义。 |
| `mapLayerEdits.test.tsx` | 面板测试（新建） | 同上 | 钉住「图层新增 / 删除 / 改名 / 排序都是文档内编辑、各登记一条可撤销记录、不调用宿主 `saveMapData`」。 |

**实现口径（写死）：**

- 图层结构编辑一律走 `model/layers.ts` 的纯函数；面板不自己拼数组、不自己算 `zIndex`。
- `MapPanel.removeLayer` 的「至少保留一层」判断用 `canRemoveLayer(document)`；视图的禁用只是第二道门，权威在面板方法。
- 渲染模型与工具栏不再读 `zIndex`：`renderModel` 直接按 `document.layers` 迭代，`layerOpacity` 用数组下标比较；工具栏的 `hasLayerAbove` 用 `findIndex` 后的下标比较。
- `addLayer` 方法名保留（视图接线不动），但语义从「宿主加层」变成「文档内加层」；不要把它登记成 `MapBarrierAction.AddLayer`。

---

## Plan 03 — 地图列表域与宿主能力

**这个计划要做什么：** 把「地图列表顺序 / 改名 / 删除」做成独立的宿主保存域：两个新能力 `saveMapList` / `deleteMap`，面板侧串行化写回、统一失败重试入口、删除确认弹窗状态，全部不碰地图数据文件。

| 名称 | 种类 | 文件位置 | 用途 |
|------|------|----------|------|
| `IMapEditorCapabilities.saveMapList` | 可选接口方法，`(summaries: readonly IMapSummary[]) => Promise<void>` | `packages/libs/editor-impl/src/map/types.ts` | 把整份地图清单（顺序 + 显示名）写回宿主自己的清单文件；只写清单，不碰任何地图数据文件。 |
| `IMapEditorCapabilities.deleteMap` | 可选接口方法，`(mapId: string) => Promise<void>` | 同上 | 删除一张地图（宿主自己解析文件路径并删文件、从清单移除）；不可撤销，失败整体抛错。 |
| `MapPanel.persistMapList` | 方法，`(summaries: readonly IMapSummary[]) => Promise<boolean>` | `packages/libs/editor-impl/src/map/mapPanel.ts` | 列表写回的唯一入口：先乐观更新 `summaries`，再串行调用 `IMapEditorCapabilities.saveMapList`；失败时保留乐观顺序并发布错误，等用户重试；返回本次写回是否成功（写链需要该结果）。名称未变，仅返回类型由 `Promise<void>` 收紧为 `Promise<boolean>`。 |
| `MapPanel.writeMapList` | 私有方法，`(summaries: readonly IMapSummary[], token: number) => Promise<boolean>` | 同上 | 真正执行一次清单写回并处理失败发布；由 `MapPanel.persistMapList` 的写链调用，不对外暴露。名称未变，仅返回类型由 `Promise<void>` 收紧为 `Promise<boolean>` 并新增 `token` 参数（旧写回晚兑现时不覆盖新状态）。 |
| `mapListWriteChain` | 私有实例字段，`Promise<void>` | 同上 | 列表写回的串行链：后一次写回挂在前一次之后，保证快速连续排序按序落盘。 |
| `mapListWriteToken` | 私有实例字段，`number` | 同上 | 列表写回的「最新一次」令牌：旧写回完成时若令牌已过期，不覆盖更新的内存状态。 |
| `MapPanel.reorderMaps` | 方法，`(from: number, to: number) => void` | 同上 | 地图排序：用 `moveItem` 重排 `summaries`，再经 `MapPanel.persistMapList` 写回；原地不动时不写盘。 |
| `MapPanel.renameMap` | 方法，`(mapId: string, name: string) => string 或 null` | 同上 | 地图改名：只改 `summaries` 里对应项的 `name`（`id` 不变），校验空名 / 重名后写回；返回 `null` 表示成功，字符串表示行内错误文案。 |
| `MapPanel.requestDeleteMap` | 方法，`(mapId: string) => void` | 同上 | 打开删除确认弹窗：设置 `deleteTargetId` 与 `MapDialogKind.Delete`，清空 `deleteError`。 |
| `MapPanel.cancelDeleteMap` | 方法，`() => void` | 同上 | 关闭删除确认弹窗：清掉 `deleteTargetId` / `deleteError` / `deleting`，回到无弹窗状态。 |
| `MapPanel.confirmDeleteMap` | 方法，`() => Promise<void>` | 同上 | 执行删除：置 `deleting`，调用宿主 `IMapEditorCapabilities.deleteMap`，成功后从 `summaries` 移除、切到相邻地图并关弹窗；失败保持弹窗并写 `deleteError`。 |
| `MapPanel.retryLastFailure` | 方法，`() => void` | 同上 | 统一失败重试入口：优先重试挂起的列表写回（`pendingMapList`），否则走 `MapPanel.save`；不新增第二个提示行 / 保存按钮 / 未保存标记。 |
| `IMapPanelViewState.pendingMapList` | 视图状态字段，`readonly IMapSummary[]` 或 `undefined` | `packages/libs/editor-impl/src/map/types.ts` | 写回失败后仍挂起、等待重试的清单快照；没有失败时为 `undefined`。 |
| `IMapPanelViewState.deleteTargetId` | 视图状态字段，`readonly string` 或 `undefined` | 同上 | 删除确认弹窗当前指向哪张地图；`undefined` 表示没有待删目标。 |
| `IMapPanelViewState.deleting` | 视图状态字段，`readonly boolean`（**必填**） | 同上 | 删除请求是否进行中；构造初始状态必须写 `deleting: false`，弹窗据此禁用两个按钮并显示「删除中…」。 |
| `IMapPanelViewState.deleteError` | 视图状态字段，`readonly string` 或 `undefined` | 同上 | 删除失败原因；弹窗内显示「删除失败：{原因}」并保持打开。 |
| `MapDialogKind.Delete` | 枚举成员（追加在末尾，不改既有数值） | `packages/libs/editor-impl/src/map/types.ts` | 表示删除地图确认弹窗；沿用既有 `MapDialogKind` 模式，不新开 `listDialog` 字段。 |
| `IMapPanelViewProps.onRetryFailure` | props 成员，`() => void` | `packages/libs/editor-impl/src/map/components/MapPanelView.tsx` | 提示行「重试」统一接到 `MapPanel.retryLastFailure`；不再让列表写回失败后的重试误去保存地图数据。 |
| `IMapPanelViewProps.canSaveMapList` | props 成员，`boolean` | 同上 | 宿主是否注入了 `saveMapList`；地图页的改名 / 排序按钮据此禁用。 |
| `IMapPanelViewProps.canDeleteMap` | props 成员，`boolean` | 同上 | 宿主是否注入了 `deleteMap`；地图页的删除按钮据此禁用。 |
| `writeSummaries`（复用） | 既有私有函数（复用，不改签名） | `packages/apps/editor-dev/src/backend/mapFiles.ts` | `saveMapList` 的实现直接复用它写 `.list.jsonc`；不新增第二套清单序列化。 |
| `mapFiles` 的 `deleteMap` | 适配器方法（新增） | 同上 | 先 `mapFilePath(mapId)` 做路径安全校验，再删地图文件、把过滤后的清单写回；先写清单再删文件的顺序与失败回滚语义写死在计划里。 |
| `mapListDomain.test.tsx` | 测试文件（新建） | `packages/libs/editor-impl/src/map/__tests__/` | 钉住「只排序 / 改名时只调 `saveMapList`、不调 `saveMapData`、不进撤销栈、`isDirty` 为假」与串行写回、失败重试路由、删除顺序。 |

**实现口径（写死）：**

- 列表写回**不进** `MapPanel.save()`，不改 `document` / `dataBaseline` / `unsaved` / 撤销栈。
- 删除顺序固定为「确认 → `await deleteMap(id)` 成功 → 清 `document` / `dataBaseline` / `currentLayerId` → `openMap(相邻地图)`」；删除当前图有未保存改动时直接丢弃，不调 `MapPanel.save`。
- `deleting` 是必填布尔，三处测试视图状态工厂与构造初始状态都要补 `deleting: false`。
- `IMapPanelViewProps.canSaveMapList` / `canDeleteMap` 由构造里 `capabilities.saveMapList !== undefined` / `deleteMap !== undefined` 算出，供地图页推导 `canRename` / `canReorder` / `canDelete`。

---

## Plan 04 — 左侧栏偏好与视图状态

**这个计划要做什么：** 把左侧栏的宽度、当前页、折叠状态做成可跨会话记住的偏好：三个视图字段、一个页面枚举、一组常量、四个纯函数，以及面板侧的读写与预览方法。

| 名称 | 种类 | 文件位置 | 用途 |
|------|------|----------|------|
| `MAP_LAYOUT_PREFS_PATH` | 模块级不变常量，`'.editor/map-layout.json'` | `packages/libs/editor-impl/src/map/constants.ts` | 左侧栏偏好文件的相对项目根路径；与 `.editor/map-tiles.json` 同目录、同机制。 |
| `MAP_LAYOUT_PREFS_WIDTH_KEY` | 模块级不变常量，`'railWidth'` | 同上 | 偏好文件里「面板宽度」的字段名。 |
| `MAP_LAYOUT_PREFS_PAGE_KEY` | 模块级不变常量，`'railPage'` | 同上 | 偏好文件里「当前选中页」的字段名。 |
| `MAP_LAYOUT_PREFS_COLLAPSED_KEY` | 模块级不变常量，`'railCollapsed'` | 同上 | 偏好文件里「是否折叠」的字段名。 |
| `MAP_RAIL_WIDTH_DEFAULT` | 模块级不变常量，`320` | 同上 | 面板默认宽度（像素）；首次进入或偏好读取失败时使用。 |
| `MAP_RAIL_WIDTH_MIN` | 模块级不变常量，`240` | 同上 | 面板最小宽度（像素）；拖动与读取越界都夹到这里。 |
| `MAP_RAIL_WIDTH_MAX` | 模块级不变常量，`480` | 同上 | 面板最大宽度（像素）；与旧属性抽屉最大宽度一致。 |
| `MapRailPage` | `const enum`（数字成员） | `packages/libs/editor-impl/src/map/types.ts` | 左侧栏三个页面；内存里用数字，文件里再映射成字符串。 |
| `MapRailPage.Properties` | 枚举成员，数字 | 同上 | 属性页。 |
| `MapRailPage.Maps` | 枚举成员，数字 | 同上 | 地图管理页。 |
| `MapRailPage.Layers` | 枚举成员，数字 | 同上 | 图层管理页。 |
| `IRailPreferences` | interface（成员 `width` / `page` / `collapsed`，全部 `readonly`） | `packages/libs/editor-impl/src/map/model/railPreferences.ts` | 左侧栏偏好的内存形状；读写与归一化都围绕它。 |
| `IRailPreferences.width` | interface 成员，`number` | 同上 | 面板宽度（像素，240–480）；只影响渲染，不进保存域。 |
| `IRailPreferences.page` | interface 成员，`MapRailPage` | 同上 | 当前选中的页面。 |
| `IRailPreferences.collapsed` | interface 成员，`boolean` | 同上 | 面板是否折叠。 |
| `normalizeRailPreferences` | 自由函数，`(raw: unknown) => IRailPreferences` | 同上 | 任意输入 → 合法偏好，绝不抛错：数值型越界夹到 240–480，缺失 / 非数 / 非法页面值回退默认（320 / 属性 / 展开）。 |
| `serializeRailPreferences` | 自由函数，`(preferences: IRailPreferences) => Record<string, unknown>` | 同上 | 只按白名单字段序列化，用 `Object.create(null)` 防原型污染；字段名取三个 `MAP_LAYOUT_PREFS_*_KEY` 常量。 |
| `toRailPageText` | 自由函数，`(page: MapRailPage) => string` | 同上 | 把内存枚举映射成偏好文件里的字符串（`'properties'` / `'maps'` / `'layers'`）。 |
| `parseRailPage` | 自由函数，`(text: unknown) => MapRailPage 或 undefined` | 同上 | 把偏好文件里的字符串解析回枚举；无法识别时返回 `undefined`，由 `normalizeRailPreferences` 统一回退到属性页。名称未变，仅返回类型比原表描述更明确（回退动作不在本函数内）。 |
| `IMapPanelViewState.railWidth` | 视图状态字段，`readonly number`（必填） | `packages/libs/editor-impl/src/map/types.ts` | 左侧栏内容面板宽度（像素）；拖动中实时变化，`pointerup` 才写回偏好。 |
| `IMapPanelViewState.railPage` | 视图状态字段，`readonly MapRailPage`（必填） | 同上 | 当前选中的左侧栏页；切换页时同步写回偏好。 |
| `IMapPanelViewState.railCollapsed` | 视图状态字段，`readonly boolean`（必填） | 同上 | 左侧栏是否折叠；折叠时面板不挂载，图标条常驻。 |
| `MapPanel.loadRailPreferences` | 方法，`() => Promise<void>` | `packages/libs/editor-impl/src/map/mapPanel.ts` | 面板首次挂载时读一次偏好；文件缺失 / 解析失败 / 字段不合法一律静默回退默认值，不发布错误、不阻塞打开。 |
| `MapPanel.saveRailPreferences` | 方法，`() => Promise<void>` | 同上 | 偏好写回的**唯一写盘点**：把当前三项状态序列化后写进 `.editor/map-layout.json`；写失败静默忽略。 |
| `MapPanel.setRailWidth` | 方法，`(width: number) => void` | 同上 | 只预览：改内存偏好与视图，**绝不写盘**；拖动过程中每帧调用。 |
| `MapPanel.setRailPage` | 方法，`(page: MapRailPage) => void` | 同上 | 切页：设置当前页，并把 `railCollapsed` 置假（D-02：折叠态点任一入口即展开），随后写回一次。 |
| `MapPanel.setRailCollapsed` | 方法，`(collapsed: boolean) => void` | 同上 | 折叠 / 展开：改视图状态并写回一次；折叠由图标条底部按钮触发。 |
| `MapPanel.handleRailPreferencesChange` | 私有方法，`(kind: EditorFileChangeKind) => Promise<void>` | 同上 | 外部改动偏好文件时重读，避免多标签互相覆盖；删除事件走同一重读路径。 |
| `MapPanel.railToken` | 私有实例字段，`number` | 同上 | 重读偏好的序号：迟到的读取结果不覆盖更新的状态。 |
| `mapRailPreference.test.ts` | 测试文件（新建） | `packages/libs/editor-impl/src/map/__tests__/` | 钉住「缺文件 / 坏文件 / 越界 → 默认或夹取」「写入失败静默」「拖动只预览、松手才写一次」。 |

**实现口径（写死）：**

- 偏好读取失败**静默**回退默认值（320 / 属性 / 展开），不发布 `error`、不进错误态、不阻塞面板打开；这与图块偏好的 `recentStatus = Error` 语义相反。
- 宽度越界语义以本节为准：**数值型越界 → 夹到 240–480；缺失 / 非数 / 非本阶段页面值 → 回退默认**。UI-SPEC 第 314 行「回退默认」与「夹取」两句的冲突由本条裁定。
- `MapPanel.setRailWidth` 只改内存与视图；`MapPanel.saveRailPreferences` 是唯一写盘点（`pointerup` / 键盘每次调整 / 切页 / 折叠各一次）。
- 偏好读写不占用地图保存域：不改 `document`、不改 `unsaved`、不进撤销栈；`resource.write` 只是排进 04.3 的 5 秒写缓冲，测试只能断言「写了一次」。

---

## Plan 05 — 左侧栏外壳与属性页

**这个计划要做什么：** 用 `MapRail`（图标条 + 可折叠面板）替换右侧属性抽屉，把抽屉正文原样搬进 `MapPropertiesPage`，并接上可用宽度扣除、入口禁用与测试标识迁移。

| 名称 | 种类 | 文件位置 | 用途 |
|------|------|----------|------|
| `MapRail.tsx` | 新文件 | `packages/libs/editor-impl/src/map/components/MapRail.tsx` | 左侧栏外壳：最左图标条 + 可折叠内容面板；作为 `.emap-columns` 的第一个子项插入。 |
| `MapPropertiesPage.tsx` | 新文件 | `packages/libs/editor-impl/src/map/components/MapPropertiesPage.tsx` | 属性页：把 `MapPropertiesDrawer` 正文的加载 / 失败 / 无目标 / 就绪四态原样搬入左侧栏。 |
| `MapRail` | 组件 | 同上 `MapRail.tsx` | 图标条与内容面板的外层组件；状态全部来自 props（由面板视图状态发布），自己不读文件、不持文档。 |
| `MapPropertiesPage` | 组件 | 同上 `MapPropertiesPage.tsx` | 属性页组件；页头标题「属性」且没有动作按钮，主体复用 `TableGrid formMode`。 |
| `MapRailPanel` | 提案组件名（**不单独建组件**） | 不落地 | 折叠面板就是 `MapRail` 内部的 `div.emap-rail-panel` 加 `content` 槽位；单独组件只会包一层 children、没有行为，故不实现。 |
| `IMapRailProps` | props interface | `packages/libs/editor-impl/src/map/components/MapRail.tsx` | `MapRail` 的全部输入：三个视图值、属性入口可用性、当前页内容与五个回调。 |
| `IMapRailProps.page` | props 成员，`MapRailPage` | 同上 | 当前选中的页面；决定哪个入口高亮、`content` 槽位显示哪一页。 |
| `IMapRailProps.collapsed` | props 成员，`boolean` | 同上 | 面板是否折叠；为真时只渲染图标条、不挂载内容面板。 |
| `IMapRailProps.width` | props 成员，`number` | 同上 | 内容面板宽度（像素）；由内联样式给出，不写进 CSS 常量。 |
| `IMapRailProps.canOpenProperties` | props 成员，`boolean` | 同上 | 「属性」入口是否可用；为假时入口禁用并给「当前项目未提供地图属性配置。」。 |
| `IMapRailProps.content` | props 成员，`ReactElement` 或 `null` | 同上 | 当前页内容；地图 / 图层页尚未接入时允许 `null`，外壳不因此改接口。 |
| `IMapRailProps.onSelectPage` | props 回调，`(page: MapRailPage) => void` | 同上 | 点图标条入口：折叠时展开并切到该页，已展开时只切页；点当前页不折叠。 |
| `IMapRailProps.onCollapse` | props 回调，`() => void` | 同上 | 点图标条底部「收起侧栏」：折叠面板，焦点回到图标条当前页入口。 |
| `IMapRailProps.onWidthChange` | props 回调，`(width: number) => void` | 同上 | 拖动缩放手柄过程中的实时预览；只改内存，不写盘。 |
| `IMapRailProps.onWidthCommit` | props 回调，`(width: number) => void` | 同上 | 松手或键盘调整结束时提交一次宽度；写一次偏好。 |
| `IMapPropertiesPageProps` | props interface | `packages/libs/editor-impl/src/map/components/MapPropertiesPage.tsx` | 属性页的全部输入：属性域状态、表单行、错误、字段提交与重试。 |
| `IMapPropertiesPageProps.status` | props 成员，`TablePanelStatus` | 同上 | 属性域状态；决定渲染加载中 / 失败 / 无目标 / 就绪四种形态。 |
| `IMapPropertiesPageProps.rows` | props 成员，`readonly ITableRowNode[]` | 同上 | 属性表单的行树；就绪时交给 `TableGrid`。 |
| `IMapPropertiesPageProps.error` | props 成员，`string` 或 `undefined` | 同上 | 属性读取失败原因；失败态显示并作为「重试」的 title。 |
| `IMapPropertiesPageProps.onChange` | props 回调，`(path: string, value: unknown) => void` | 同上 | 字段提交：把字段路径与值交给面板，由面板按域保存。 |
| `IMapPropertiesPageProps.onRetry` | props 回调，`() => void` | 同上 | 属性读取失败时的重试入口。 |
| `.emap-rail` | CSS 类名 | `packages/libs/editor-impl/src/map/map.css` | 左侧栏最外层容器的类；作为 `.emap-columns` 的第一个 flex 子项。 |
| `.emap-rail-bar` | CSS 类名 | 同上 | 图标条：固定 40px 宽、纵排、底色 `--editor-bg`、右边 1px 分隔线。 |
| `.emap-rail-tab` | CSS 类名 | 同上 | 图标条上的入口按钮（32×32 命中区、内部 16px SVG）。 |
| `.emap-rail-tab.is-current` | CSS 修饰类 | 同上 | 当前页入口：accent 图标 + 2px 左侧指示条 + `aria-current="page"`。 |
| `.emap-rail-collapse` | CSS 类名 | 同上 | 图标条底部「收起侧栏」按钮；面板折叠时隐藏。 |
| `.emap-rail-panel` | CSS 类名 | 同上 | 内容面板容器（竖向 flex、页头 + 主体、右边 1px 分隔线、宽度由内联样式给出）。 |
| `.emap-rail-page` | CSS 类名 | 同上 | 每个页面根的类；页面自己带 32px 页头与唯一滚动主体。 |
| `.emap-rail-header` | CSS 类名 | 同上 | 页面页头：32px 行高、标题 14/600、右侧动作按钮；每页恰好一个。 |
| `.emap-rail-resize` | CSS 类名 | 同上 | 缩放手柄：可见 4px、命中 8px、`cursor: col-resize`；只在展开时渲染。 |
| `map-rail` | `data-test-id` | `MapRail.tsx` | 左侧栏根（图标条 + 面板）。 |
| `map-rail-bar` | `data-test-id` | 同上 | 图标条。 |
| `map-rail-tab-properties` | `data-test-id` | 同上 | 「属性」入口按钮；工具栏旧 `map-properties` 删除后属性入口只剩它。 |
| `map-rail-tab-maps` | `data-test-id` | 同上 | 「地图」入口按钮。 |
| `map-rail-tab-layers` | `data-test-id` | 同上 | 「图层」入口按钮。 |
| `map-rail-collapse` | `data-test-id` | 同上 | 图标条底部收起按钮。 |
| `map-rail-resize` | `data-test-id` | 同上 | 缩放手柄。 |
| `map-rail-panel` | `data-test-id` | 同上 | 内容面板。 |
| `map-rail-page-properties` | `data-test-id` | `MapPropertiesPage.tsx` | 属性页根元素；由 `MapPropertiesPage` 自己提供。 |
| `map-rail-properties` | `data-test-id` | 同上 | 属性表单容器（沿用 `.emap-properties` / `.emap-properties-body` 两层）。 |
| `map-rail-properties-loading` | `data-test-id` | 同上 | 属性加载态；由旧 `map-properties-loading` 迁移而来。 |
| `map-rail-properties-error` | `data-test-id` | 同上 | 属性失败态；由旧 `map-properties-error` 迁移而来。 |
| `MapPropertiesDrawer.tsx` | 既有文件（**删除**） | `packages/libs/editor-impl/src/map/components/MapPropertiesDrawer.tsx` | 属性抽屉整体移除，属性页取代；不得保留空壳组件。 |
| `IMapPanelViewProps.onOpenProperties` | 既有 props 成员（**删除**） | `packages/libs/editor-impl/src/map/components/MapPanelView.tsx` | 抽屉专用打开回调；属性改由图标条进入后不再需要。 |
| `IMapPanelViewProps.onCloseProperties` | 既有 props 成员（**删除**） | 同上 | 抽屉专用关闭回调；同上一并删除。 |
| `IMapPanelViewState.propertiesOpen` | 既有视图字段（**删除**） | `packages/libs/editor-impl/src/map/types.ts` | 抽屉开关状态；抽屉删除后不再存在，不得留下未使用字段。 |
| `MapPanel.openProperties` | 既有方法（**删除抽屉语义**） | `packages/libs/editor-impl/src/map/mapPanel.ts` | 打开抽屉的语义删除；属性页改由 `MapPanel.openPropertiesPage` 按需读取。 |
| `MapPanel.closeProperties` | 既有方法（**删除**） | 同上 | 关闭抽屉的语义随抽屉一并移除。 |
| 工具栏 `data-test-id="map-properties"` | 既有测试标识（**删除**） | `packages/libs/editor-impl/src/map/components/MapToolbar.tsx` | 工具栏「地图属性」按钮删除；不得保留空壳元素或隐藏按钮。 |
| `MapPanel.openPropertiesPage` | 方法，`() => void` | `packages/libs/editor-impl/src/map/mapPanel.ts` | 打开地图 / 创建地图 / 切到属性页 / `initialize` 时按需读一次属性，使默认或恢复的属性页在地图打开后直接显示属性。 |
| `IMapPanelViewProps.onSelectRailPage` | props 回调，`(page: MapRailPage) => void` | `packages/libs/editor-impl/src/map/components/MapPanelView.tsx` | 视图把「点了哪个左侧栏入口」上报给面板，接 `MapPanel.setRailPage`。 |
| `IMapPanelViewProps.onCollapseRail` | props 回调，`(collapsed: boolean) => void` | 同上 | 视图把折叠 / 展开上报给面板，接 `MapPanel.setRailCollapsed`。 |
| `IMapPanelViewProps.onRailWidthChange` | props 回调，`(width: number) => void` | 同上 | 拖动中的实时预览，接 `MapPanel.setRailWidth`。 |
| `IMapPanelViewProps.onRailWidthCommit` | props 回调，`(width: number) => void` | 同上 | 松手 / 键盘调整的写回，接 `MapPanel.saveRailPreferences` 前的最终宽度。 |
| `IMapPanelViewProps.canOpenProperties` | props 成员，`boolean` | 同上 | 宿主是否注入属性能力；决定「属性」入口是否禁用。 |
| 可用宽度口径 | 布局规则（非新符号） | `packages/libs/editor-impl/src/map/components/MapPanelView.tsx` | 量 `.emap-columns` 的宽度后，展开且非窄布局时减去「`railWidth` + 1」；折叠或窄布局不减。素材区宽度仍只由 `resolveMapLayout` 给出。 |
| `mapView.rail.test.tsx` | 测试文件（新建） | `packages/libs/editor-impl/src/map/__tests__/` | 钉住三个入口 / 默认属性页 / 折叠后不渲染 / 点入口展开到该页 / 宽度拖动夹取 240–480 与写回一次。 |

**实现口径（写死）：**

- `IMapRailProps` **不接收 `narrow`**：窄布局由面板既有的 `.emap-panel.is-narrow` 类经 CSS 驱动，外壳不另拿一个布局布尔。
- `MapRail` **自己不渲染页头**：每个页面根用 `.emap-rail-page` + 32px `.emap-rail-header`，每页恰好一个页头。
- `map-rail-page-maps` / `map-rail-page-layers` 不由本计划提供，分别由 Plan 06 / Plan 08 的页面根元素提供。
- 属性入口不可用时只禁用并给 tooltip，不渲染空属性页；属性页的 `NoTarget` 要显式渲染「尚未打开地图 / 打开一张地图后，这里会显示它的属性。」整块空态，不是 `return null`。

---

## Plan 06 — 地图管理页与共用行

**这个计划要做什么：** 做出地图管理页：页头「新建地图」+ 列表（当前行高亮、点击打开、内联改名、拖拽排序、删除确认），并抽出地图页与图层页共用的行组件 `MapListRow`。

| 名称 | 种类 | 文件位置 | 用途 |
|------|------|----------|------|
| `MapListRow.tsx` | 新文件 | `packages/libs/editor-impl/src/map/components/MapListRow.tsx` | 两页共用的「可排序 / 可改名 / 可删除」行组件；行本身不持列表、不持文档。 |
| `MapListPage.tsx` | 新文件 | `packages/libs/editor-impl/src/map/components/MapListPage.tsx` | 地图管理页：页头 32px、工具栏、列表（唯一滚动区）与四种非就绪态。 |
| `MapListDeleteDialog.tsx` | 新文件 | `packages/libs/editor-impl/src/map/components/MapListDeleteDialog.tsx` | 删除地图确认弹窗：受控 `Modal`，宽度 420px，危险按钮。 |
| `MapListRow` | 组件 | 同上 `MapListRow.tsx` | 行骨架：拖拽手柄 → 标题区按钮 → 铅笔 → 垃圾桶；同一组件换前缀复用于图层页。 |
| `MapListPage` | 组件 | 同上 `MapListPage.tsx` | 地图管理页组件；持有页面级 `editingId`（同一时刻只允许一行改名）。 |
| `MapListDeleteDialog` | 组件 | 同上 `MapListDeleteDialog.tsx` | 删除确认弹窗组件；自己不执行删除，只把确认 / 取消上报给面板。 |
| `IMapListRowProps` | props interface | `packages/libs/editor-impl/src/map/components/MapListRow.tsx` | 共用行的全部输入：行内容、当前态、编辑态、禁用态、测试前缀与七个回调。 |
| `IMapListRowProps.id` | props 成员，`string` | 同上 | 行标识；用于拼 `data-test-id` 与回传回调。 |
| `IMapListRowProps.title` | props 成员，`string` | 同上 | 主名称：地图页是 `title`，图层页是图层名；单行省略，行 `title` 属性用它。 |
| `IMapListRowProps.secondary` | props 成员，`string` 或 `undefined` | 同上 | 副名称小字：地图页传 `floorId`，图层页不传；为空时不渲染第二段。 |
| `IMapListRowProps.current` | props 成员，`boolean` | 同上 | 是否当前行；当前行加浅蓝底 + 2px accent 左侧条，点击无操作。 |
| `IMapListRowProps.editing` | props 成员，`boolean` | 同上 | 是否处于内联改名态；为真时标题位置换成 `Input`，行高可增至 48px。 |
| `IMapListRowProps.disabled` | props 成员，`boolean` | 同上 | 整行是否禁用（如拖拽期间其它行不可点、未打开地图时的禁用态）。 |
| `IMapListRowProps.dragging` | props 成员，`boolean`（可选，缺省 `false`） | 同上 | 该行是否正被拖动；为真时行加 `.is-dragging`（`opacity: 0.4`）并把视觉隐藏的拖动说明挂到 `aria-describedby`。Plan 06 为拖拽视觉与无障碍补的字段，Plan 08 不传。名称未变。 |
| `IMapListRowProps.nameTestId` | props 成员，`boolean`（可选，缺省 `false`） | 同上 | 名称元素的 id 后缀用哪一个：为真（图层页）用 `name`（`map-layer-name-{id}`），为假或缺省（地图页）用 `title`（`map-list-title-{id}`）。名称未变，仅类型由初稿的 `'name' \| 'title'` 字面量联合收敛为布尔。 |
| `IMapListRowProps.testIdPrefix` | props 成员，`string`（默认 `'map-list'`） | 同上 | 测试 id 前缀：地图页 `map-list`，图层页 `map-layer`；`{prefix}-row-{id}` / `{prefix}-rename-input` / `{prefix}-rename-error` 都随它变。 |
| `IMapListRowProps.renameDisabled` | props 成员，`boolean` | 同上 | 改名按钮是否禁用（宿主未注入 `saveMapList` 时）。 |
| `IMapListRowProps.renameDisabledTitle` | props 成员，`string` | 同上 | 改名禁用时的 `title` / tooltip 文案。 |
| `IMapListRowProps.dragDisabled` | props 成员，`boolean` | 同上 | 拖拽手柄是否禁用（宿主未注入 `saveMapList` 时）。 |
| `IMapListRowProps.dragDisabledTitle` | props 成员，`string` | 同上 | 拖拽禁用时的 `title` / tooltip 文案。 |
| `IMapListRowProps.deleteDisabled` | props 成员，`boolean` | 同上 | 删除按钮是否禁用（地图页缺 `deleteMap`；图层页只剩一层）。 |
| `IMapListRowProps.deleteDisabledTitle` | props 成员，`string` | 同上 | 删除禁用时的 `title` / `aria-label` 文案；图层页用「至少保留一个图层，无法删除。」。 |
| `IMapListRowProps.onActivate` | props 回调，`() => void` | 同上 | 单击标题区：地图页打开地图，图层页切换当前层。 |
| `IMapListRowProps.onStartRename` | props 回调，`() => void` | 同上 | 点铅笔或双击标题：请求进入内联改名。 |
| `IMapListRowProps.onRequestDelete` | props 回调，`() => void` | 同上 | 点垃圾桶：地图页请求打开确认弹窗，图层页直接删除。 |
| `IMapListRowProps.onCommitRename` | props 回调，`(name: string) => boolean` | 同上 | 提交改名；返回真表示成功、可以退出编辑态，返回假表示保持编辑态并显示错误。 |
| `IMapListRowProps.onCancelRename` | props 回调，`() => void` | 同上 | Esc 取消改名：恢复原值、不写任何东西。 |
| `IMapListRowProps.onDragHandlePointerDown` | props 回调，`(event: React.PointerEvent<HTMLElement>) => void` | 同上 | 拖拽手柄按下：只从这里发起拖动，行标题点击不触发。 |
| `IMapListRowProps.onDragHandleKeyDown` | props 回调，`(event: React.KeyboardEvent<HTMLElement>) => void` | 同上 | 手柄键盘重排：↑ / ↓ 每次一行，Home / End 到首尾。 |
| `IMapListPageProps` | props interface | `packages/libs/editor-impl/src/map/components/MapListPage.tsx` | 地图页的全部输入：面板状态、清单、当前地图、能力可用性与六个回调。 |
| `IMapListPageProps.status` | props 成员，`MapPanelStatus` | 同上 | 面板状态；决定渲染加载中 / 读取失败 / 空态 / 就绪列表。 |
| `IMapListPageProps.summaries` | props 成员，`readonly IMapSummary[]` | 同上 | 宿主返回的地图清单；数组顺序就是游戏内顺序。 |
| `IMapListPageProps.listError` | props 成员，`string` 或 `undefined` | 同上 | 清单读取失败原因；错误态显示并作为「重试」的 title。 |
| `IMapListPageProps.currentMapId` | props 成员，`string` 或 `undefined` | 同上 | 当前打开的地图标识；用于高亮当前行，未打开时不硬造高亮。 |
| `IMapListPageProps.canCreateMap` | props 成员，`boolean` | 同上 | 宿主是否支持新建地图；决定页头「新建地图」是否禁用。 |
| `IMapListPageProps.canRename` | props 成员，`boolean` | 同上 | 改名是否可用（宿主注入了 `saveMapList`）；传给行的 `renameDisabled`。 |
| `IMapListPageProps.canReorder` | props 成员，`boolean` | 同上 | 排序是否可用（宿主注入了 `saveMapList`）；传给行的 `dragDisabled`。 |
| `IMapListPageProps.canDelete` | props 成员，`boolean` | 同上 | 删除是否可用（宿主注入了 `deleteMap`）；传给行的 `deleteDisabled`。 |
| `IMapListPageProps.onCreate` | props 回调，`() => void` | 同上 | 点页头「新建地图」：打开既有 `MapNewDialog`。 |
| `IMapListPageProps.onSelectMap` | props 回调，`(mapId: string) => void` | 同上 | 点行标题：打开该地图；当前行点击无操作。 |
| `IMapListPageProps.onRenameMap` | props 回调，`(mapId: string, name: string) => string 或 null` | 同上 | 提交地图改名；返回 `null` 成功，字符串为行内错误。 |
| `IMapListPageProps.onReorderMaps` | props 回调，`(from: number, to: number) => void` | 同上 | 拖拽 / 键盘排序：把起止下标交给面板写回列表域。 |
| `IMapListPageProps.onRequestDelete` | props 回调，`(mapId: string) => void` | 同上 | 点垃圾桶：请求打开删除确认弹窗。 |
| `IMapListPageProps.onRetryList` | props 回调，`() => void` | 同上 | 清单读取失败时的重试：**只重读地图清单**，接 `MapPanel.loadSummaries`，不复用 `MapPanel.onRetry` 的「重开目标地图」语义。 |
| `IMapListDeleteDialogProps` | props interface | `packages/libs/editor-impl/src/map/components/MapListDeleteDialog.tsx` | 删除确认弹窗的全部输入：开关、目标、脏标记、进行中、错误与两个回调。 |
| `IMapListDeleteDialogProps.open` | props 成员，`boolean` | 同上 | 弹窗是否打开；由 `MapDialogKind.Delete` 与 `deleteTargetId` 共同决定。 |
| `IMapListDeleteDialogProps.target` | props 成员，`IMapSummary` 或 `undefined` | 同上 | 待删除的地图；用于正文「将删除地图「{title}」（{floorId}）…」。 |
| `IMapListDeleteDialogProps.dirty` | props 成员，`boolean` | 同上 | 目标是否是当前打开且有未保存改动的地图；为真时正文追加「当前地图还有未保存的改动，会一并丢弃。」。 |
| `IMapListDeleteDialogProps.deleting` | props 成员，`boolean` | 同上 | 删除是否进行中；为真时两个按钮禁用、主按钮文字变「删除中…」、弹窗不关闭。 |
| `IMapListDeleteDialogProps.error` | props 成员，`string` 或 `undefined` | 同上 | 删除失败原因；非空时正文下方显示「删除失败：{原因}」并保持弹窗打开。 |
| `IMapListDeleteDialogProps.onConfirm` | props 回调，`() => void` | 同上 | 点「删除」：请求面板执行删除。 |
| `IMapListDeleteDialogProps.onCancel` | props 回调，`() => void` | 同上 | 点「取消」或 Esc：关闭弹窗、不改任何数据。 |
| `.emap-map-list` | CSS 类名 | `packages/libs/editor-impl/src/map/map.css` | 地图页根容器。 |
| `.emap-map-list-toolbar` | CSS 类名 | 同上 | 地图页页头（32px，标题 + 新建按钮）。 |
| `.emap-map-list-body` | CSS 类名 | 同上 | 列表容器（唯一滚动区）。 |
| `.emap-map-list-row` | CSS 类名 | 同上 | 列表行（32px、flex、gap 4px、padding 0 8px）。 |
| `.emap-map-list-row.is-current` | CSS 修饰类 | 同上 | 当前行：浅蓝底 + 2px accent 左侧条。 |
| `.emap-map-list-row.is-dragging` | CSS 修饰类 | 同上 | 拖动中的行：`opacity: 0.4`。 |
| `.emap-map-list-row.is-editing` | CSS 修饰类 | 同上 | 改名中的行：允许行高增至 48px 容纳行内错误。 |
| `.emap-map-list-drag` | CSS 类名 | 同上 | 拖拽手柄槽（24px，图形 16px 居中）。 |
| `.emap-map-list-title` | CSS 类名 | 同上 | 行主名称（13/400、单行省略）。 |
| `.emap-map-list-floorid` | CSS 类名 | 同上 | 行内 `floorId` 小字（12/400、`--editor-muted`、间距 4px）。 |
| `.emap-map-list-action` | CSS 类名 | 同上 | 行内动作按钮（24×24 命中区、图形 16px、间距 4px）。 |
| `.emap-map-list-error` | CSS 类名 | 同上 | 行内改名校验错误（12px、`--emap-danger-fg`）。 |
| `.emap-map-list-insert` | CSS 类名 | 同上 | 拖拽落点指示线（2px accent 横线）。 |
| `map-list` | `data-test-id` | `MapListPage.tsx` | 地图列表容器。 |
| `map-list-add` | `data-test-id` | 同上 | 页头「新建地图」。 |
| `map-list-row-{id}` | `data-test-id` | `MapListRow.tsx` | 单行；`{id}` 是地图标识。 |
| `map-list-title-{id}` | `data-test-id` | 同上 | 行内主名称。 |
| `map-list-floorid-{id}` | `data-test-id` | 同上 | 行内 `floorId` 小字。 |
| `map-list-rename-{id}` | `data-test-id` | 同上 | 行内重命名按钮。 |
| `map-list-delete-{id}` | `data-test-id` | 同上 | 行内删除按钮。 |
| `map-list-drag-{id}` | `data-test-id` | 同上 | 行内拖拽手柄。 |
| `map-list-rename-input` | `data-test-id` | 同上 | 内联改名输入框。 |
| `map-list-rename-error` | `data-test-id` | 同上 | 内联改名错误行。 |
| `map-list-loading` | `data-test-id` | `MapListPage.tsx` | 清单读取中。 |
| `map-list-empty` | `data-test-id` | 同上 | 项目无地图空态。 |
| `map-list-error` | `data-test-id` | 同上 | 清单读取失败。 |
| `map-list-retry` | `data-test-id` | 同上 | 清单读取失败的重试按钮。 |
| `map-list-delete-dialog` | `data-test-id` | `MapListDeleteDialog.tsx` | 删除确认弹窗根。 |
| `map-list-delete-confirm` | `data-test-id` | 同上 | 弹窗「删除」按钮。 |
| `map-list-delete-cancel` | `data-test-id` | 同上 | 弹窗「取消」按钮。 |
| `map-list-delete-error` | `data-test-id` | 同上 | 弹窗内删除失败错误行。 |
| `map-rail-page-maps` | `data-test-id` | `MapListPage.tsx` | 地图页根元素；由 `MapListPage` 的最外层提供。 |
| `editingId` | 页面组件内部状态，`string` 或 `undefined` | `MapListPage.tsx` / `MapLayerListPage.tsx` | 同一时刻只允许一行处于改名态；进入另一行前先提交当前行，成功才切换。 |
| `IMapPanelViewProps.onRenameMap` | props 回调，`(mapId: string, name: string) => string 或 null` | `packages/libs/editor-impl/src/map/components/MapPanelView.tsx` | 视图把地图改名交给面板（`MapPanel.renameMap`），返回行内错误或 `null`。 |
| `IMapPanelViewProps.onReorderMaps` | props 回调，`(from: number, to: number) => void` | 同上 | 视图把地图排序交给面板（`MapPanel.reorderMaps`）。 |
| `IMapPanelViewProps.onRequestDeleteMap` | props 回调，`(mapId: string) => void` | 同上 | 视图请求删除地图（`MapPanel.requestDeleteMap`）。 |
| `IMapPanelViewProps.onConfirmDeleteMap` | props 回调，`() => void` | 同上 | 删除弹窗确认（`MapPanel.confirmDeleteMap`）。 |
| `IMapPanelViewProps.onCancelDeleteMap` | props 回调，`() => void` | 同上 | 删除弹窗取消（`MapPanel.cancelDeleteMap`）。 |
| `IMapPanelViewProps.onRetryList` | props 回调，`() => void` | 同上 | 列表读取失败的重试，只接 `MapPanel.loadSummaries`；不得复用 `MapPanel.onRetry`。 |
| `mapView.maplist.test.tsx` | 测试文件（新建） | `packages/libs/editor-impl/src/map/__tests__/` | 钉住地图页四态、当前行高亮、点击打开、删除确认 / 进行中 / 失败、页头按钮禁用。 |
| `mapView.inlineRename.test.tsx` | 测试文件（新建） | 同上 | 钉住 Enter / blur 提交、Esc 取消、空 / 重名行内错误、同一时刻只一行编辑。 |
| `mapView.listdrag.test.tsx` | 测试文件（新建） | 同上 | 钉住手柄发起、插入线、松手顺序、键盘 ↑↓ Home End、原地不写盘。 |

**实现口径（写死）：**

- 行不是嵌套按钮：外层普通容器，标题区自己是一个 `<button>`，手柄与两个动作按钮是它的兄弟节点。
- 内联改名的三个入口（Enter / blur / 另一个按钮）走同一个 `commit()`；`commit()` 返回 `boolean`，父级只在真时切 `editingId`。
- 删除地图弹窗的正文是说明文字（脏图时追加一句），不是输入框；主按钮 `danger`，进行中文字「删除中…」，失败在正文下方显示「删除失败：{原因}」。
- `onRetryList` 只重读地图清单；不要接 `MapPanel.onRetry`（那是「重开目标地图」）。

---

## Plan 07 — K-01 取整不变式

**这个计划要做什么：** 修「地图区比例在特定倍率下出现不该有的滚动条」：把滚动盒、占位层与外框的宽高向上取整成整数，画布本体保持精确小数；用纯函数把 31 档倍率的算术不变式锁死。

| 名称 | 种类 | 文件位置 | 用途 |
|------|------|----------|------|
| `model/canvasBox.ts` | 新文件 | `packages/libs/editor-impl/src/map/model/canvasBox.ts` | 存放滚动盒取整的纯函数；只吃数值、不读 DOM，可对 31 档逐档单测。 |
| `resolveCanvasBox` | 自由函数，`(canvasWidth: number, canvasHeight: number, contentWidth: number, contentHeight: number) => ICanvasBox` | 同上 | 吃「画布宽高 + 内容宽高」，返回四个向上取整的整数，供外框 / 滚动盒 / 占位层使用。 |
| `ICanvasBox` | interface（成员 `regionWidth` / `regionHeight` / `viewportWidth` / `viewportHeight` / `spacerWidth` / `spacerHeight`） | 同上 | 取整后的盒子尺寸；每个成员都是整数像素。 |
| `ICanvasBox.regionWidth` | interface 成员，`number` | 同上 | 地图区外框宽 = `ceil(canvasWidth) + ruler`。 |
| `ICanvasBox.regionHeight` | interface 成员，`number` | 同上 | 地图区外框高 = `ceil(canvasHeight) + ruler`。 |
| `ICanvasBox.viewportWidth` | interface 成员，`number` | 同上 | 滚动视口宽 = `ceil(canvasWidth)`。 |
| `ICanvasBox.viewportHeight` | interface 成员，`number` | 同上 | 滚动视口高 = `ceil(canvasHeight)`。 |
| `ICanvasBox.spacerWidth` | interface 成员，`number` | 同上 | 占位层宽 = `ceil(contentWidth)`。 |
| `ICanvasBox.spacerHeight` | interface 成员，`number` | 同上 | 占位层高 = `ceil(contentHeight)`。 |
| `MapCanvas` 的取整落点 | 既有组件改造 | `packages/libs/editor-impl/src/map/components/MapCanvas.tsx` | 外框、滚动视口与占位层的宽高改用 `resolveCanvasBox` 的结果；画布本体保持 `32 × zoom` 的精确小数宽高。 |
| `model.canvasBox.test.ts` | 测试文件（新建） | `packages/libs/editor-impl/src/map/__tests__/` | 对 0.5–2 共 31 档断言「取整后的盒子 ≥ 内容」；文档更大时内容仍更大，允许滚动。 |
| 人工验收项 | 验收清单（非代码符号） | 本阶段 SUMMARY / UAT | 0.5–2 共 31 档都不得出现多余滚动条；窄窗口 / 大地图仍可滚动。jsdom 不做布局，真实滚动条只能人工浏览器验收。 |

**实现口径（写死）：**

- 只改 `MapCanvas.tsx` 的 DOM 尺寸，不改 `resolveMapLayout` 的数学口径（改模型宽度会影响可见列数与 Pixi 渲染尺寸）。
- 画布本体保持小数宽高；只让滚动盒与占位层向上取整。
- 自动化只能证明「取整后的盒子 ≥ 内容」这一算术不变式；真实滚动条必须在真实浏览器逐档验收。

---

## Plan 08 — 图层管理页与工具栏显示

**这个计划要做什么：** 做出图层管理页（顺序底层在前、当前层高亮、至少保留一层、删除 / 改名 / 排序），复用 `MapListRow`；同时把工具栏地图选择器改成显示 `title` + `floorId`，图层切换条与图层页同序，并退役 `canAddLayer`。

| 名称 | 种类 | 文件位置 | 用途 |
|------|------|----------|------|
| `MapLayerListPage.tsx` | 新文件 | `packages/libs/editor-impl/src/map/components/MapLayerListPage.tsx` | 图层管理页：页头「图层」+「新增图层」，列表复用 `MapListRow`。 |
| `MapLayerListPage` | 组件 | 同上 | 图层页组件；数据来自已打开文档的 `layers`，顺序底层在前。 |
| `IMapLayerListPageProps` | props interface | 同上 | 图层页的全部输入：当前文档、当前层标识与五个回调。 |
| `IMapLayerListPageProps.document` | props 成员，`IMapDocument` 或 `undefined` | 同上 | 当前打开的地图文档；为 `undefined` 时显示「尚未打开地图」空态。 |
| `IMapLayerListPageProps.currentLayerId` | props 成员，`string` 或 `undefined` | 同上 | 当前层标识；用于高亮当前行。 |
| `IMapLayerListPageProps.onRenameLayer` | props 回调，`(layerId: string, name: string) => string 或 null` | 同上 | 提交图层改名；返回 `null` 成功，字符串为行内错误。 |
| `IMapLayerListPageProps.onSelectLayer` | props 回调，`(layerId: string) => void` | 同上 | 单击行：切换当前层；当前行点击无操作。 |
| `IMapLayerListPageProps.onReorderLayers` | props 回调，`(from: number, to: number) => void` | 同上 | 拖拽 / 键盘排序：把起止下标交给面板；面板按 `from` 取出图层再调 `MapPanel.moveLayer(layer.id, to)`。 |
| `IMapLayerListPageProps.onRequestDeleteLayer` | props 回调，`(layerId: string) => void` | 同上 | 点垃圾桶：立即删除（可撤销）；只剩一层时按钮禁用。 |
| `IMapLayerListPageProps.onStartAddLayer` | props 回调，`() => void` | 同上 | 点页头「新增图层」：打开既有 `MapLayerDialog`。 |
| `.emap-layer-list` | CSS 类名 | `packages/libs/editor-impl/src/map/map.css` | 图层页根容器。 |
| `.emap-layer-list-toolbar` | CSS 类名 | 同上 | 图层页页头（32px，标题 + 新增按钮）。 |
| `.emap-layer-list-body` | CSS 类名 | 同上 | 图层页列表容器（唯一滚动区）。 |
| `.emap-layer-list-name` | CSS 类名 | 同上 | 图层名称（单行省略 + `title`）。 |
| `.emap-layer-list-action` | CSS 类名 | 同上 | 行内动作按钮（与地图页同一套尺寸）。 |
| `.emap-layer-list-error` | CSS 类名 | 同上 | 行内改名校验错误。 |
| `.emap-layer-list-insert` | CSS 类名 | 同上 | 拖拽落点指示线。 |
| 行级类名收敛 | CSS 复用说明（非新符号） | 同上 | 行级仍用共享的 `.emap-map-list-row`（含 `.is-current` / `.is-dragging` / `.is-editing`）：两页是同一个 `MapListRow` 组件，只有一套行级 DOM 样式，这是对 UI-SPEC `emap-layer-list-*` 行级类名的有意收敛。 |
| `map-rail-page-layers` | `data-test-id` | `MapLayerListPage.tsx` | 图层页根元素；由 `MapLayerListPage` 的最外层提供。 |
| `map-layer-list` | `data-test-id` | 同上 | 图层列表容器。 |
| `map-layer-list-add` | `data-test-id` | 同上 | 图层面板页头「新增图层」；**与工具栏既有 `map-layer-add` 区分，两个 id 不得相同**。 |
| `map-layer-row-{layerId}` | `data-test-id` | `MapListRow.tsx`（复用，前缀 `map-layer`） | 图层单行。 |
| `map-layer-name-{layerId}` | `data-test-id` | 同上 | 行内图层名。 |
| `map-layer-rename-{layerId}` | `data-test-id` | 同上 | 行内重命名按钮。 |
| `map-layer-delete-{layerId}` | `data-test-id` | 同上 | 行内删除按钮。 |
| `map-layer-drag-{layerId}` | `data-test-id` | 同上 | 行内拖拽手柄。 |
| `map-layer-rename-input` | `data-test-id` | 同上 | 图层内联改名输入框。 |
| `map-layer-rename-error` | `data-test-id` | 同上 | 图层内联改名错误行。 |
| `map-layer-empty` | `data-test-id` | `MapLayerListPage.tsx` | 「该地图没有图层」空态。 |
| `map-layer-no-map` | `data-test-id` | 同上 | 「尚未打开地图」空态。 |
| `map-layer-add` | `data-test-id`（既有，**保留**） | `packages/libs/editor-impl/src/map/components/MapToolbar.tsx` | 工具栏「新增图层」按钮；与 `map-layer-list-add` 是两个不同 id。 |
| `map-toolbar-select-label` | `data-test-id` | 同上 | 地图选择器选中值容器（含 `title` + 小字 `floorId`）。 |
| `map-toolbar-option-{id}` | `data-test-id` | 同上 | 地图下拉选项（含 `title` + 小字 `floorId`）。 |
| 工具栏 `hasLayerAbove` 判定 | 既有逻辑改造（非新符号） | 同上 | 改为按数组下标：`currentIndex >= 0 && currentIndex < layers.length - 1`，不再比较 `zIndex`。 |
| `IMapToolbarProps.canAddLayer` | 既有 props 成员（**删除**） | 同上 | 新增图层不再依赖宿主能力；只要有打开的文档就可用。 |
| `IMapPanelViewProps.canAddLayer` | 既有 props 成员（**删除**） | `packages/libs/editor-impl/src/map/components/MapPanelView.tsx` | 同上，随 `canAddLayer` 一并退役。 |
| `MapListRow` 的复用 props | 复用说明（非新符号） | `packages/libs/editor-impl/src/map/components/MapListRow.tsx` | 同一行组件换 `testIdPrefix` / `nameTestId` / `deleteDisabled` / `deleteDisabledTitle` 复用于图层页；`{prefix}-rename-input` / `{prefix}-rename-error` 也随前缀变。 |
| 「至少保留一层」唯一判据 | 规则（复用 `canRemoveLayer`） | `packages/libs/editor-impl/src/map/components/MapLayerListPage.tsx` | 当且仅当 `canRemoveLayer(document)` 为假时该行删除按钮禁用；模型测试、面板命令与视图共用同一判据。 |
| 面板排序接线 | 接线规则（非新符号） | `packages/libs/editor-impl/src/map/mapPanel.ts` | 按 `from` 取下标的图层，再调 `MapPanel.moveLayer(layer.id, to)`；**不是**把下标直接当 `layerId`。 |
| 禁用文案「打开一张地图后才能新增图层。」 | 逐字文案 | `MapLayerListPage.tsx` / `MapToolbar.tsx` | 未打开地图时「新增图层」禁用并给此 `title` / `aria-label`；不是「当前项目不支持」。 |
| `IMapPanelViewProps.onRenameLayer` | props 回调，`(layerId: string, name: string) => string 或 null` | `packages/libs/editor-impl/src/map/components/MapPanelView.tsx` | 视图把图层改名交给面板（`MapPanel.renameLayer`）。 |
| `IMapPanelViewProps.onReorderLayers` | props 回调，`(from: number, to: number) => void` | 同上 | 视图把图层排序交给面板。 |
| `IMapPanelViewProps.onRequestDeleteLayer` | props 回调，`(layerId: string) => void` | 同上 | 视图请求删除图层（`MapPanel.removeLayer`）。 |
| `IMapPanelViewProps.onStartAddLayer` | props 回调，`() => void` | 同上 | 视图请求打开「新增图层」弹窗。 |
| `mapView.layerlist.test.tsx` | 测试文件（新建） | `packages/libs/editor-impl/src/map/__tests__/` | 钉住底层在前、当前层高亮、只剩一层禁用删除、删当前层切相邻、无地图空态与新增禁用文案。 |

**实现口径（写死）：**

- 图层列表与工具栏图层切换条统一「底层在前」（数组顺序），两处顺序一致，不做反转。
- `map-layer-list-add`（图层面板页头）与 `map-layer-add`（工具栏）是两个不同 id；同一面板里必须唯一。
- 行级类名复用 `.emap-map-list-row` 是有意收敛，理由写在上面「行级类名收敛」一行；不要为图层页再复制一套行级 CSS。
- 拖拽排序按 `from` 取下标的图层再调 `MapPanel.moveLayer(layer.id, to)`，不要把下标当 `layerId`。

---

## UI-SPEC F1–F10 待确认取舍

> 这十项来自 UI-SPEC 的 `## Flagged Decisions`，每项都涉及用户可见行为或命名。默认值与备选照原文抄录，不改写。

| # | 问题 | 本文默认 | 备选 | 约束哪个 Plan |
|---|------|----------|------|----------------|
| F1 | 左侧栏默认宽度 / 最小 / 最大 | **320 / 240 / 480px**（320 与右侧素材区基准一致，480 与旧属性抽屉一致） | 280 / 240 / 420；或 360 / 280 / 480 | Plan 04（常量与夹取）、Plan 05（布局） |
| F2 | 窄布局（<900px）左侧栏形态 | **顶部横带**：图标条转 40px 高横排，面板通栏 `max-height: 40%` | 保持竖排并把面板夹到 240px；或窄屏强制折叠 | Plan 05（外壳）、Plan 08（布局验收） |
| F3 | 图层删除是否需要二次确认 | **不需要**（可撤销，D-15）；只对地图删除确认 | 图层删除也弹确认（与地图一致，但两层弹窗会增加噪音） | Plan 08（图层页）、Plan 06（地图删除确认） |
| F4 | 内联改名失焦行为 | **失焦即确认**（与 04.3 表格字段 blur / 回车确认一致） | 失焦取消（更保守，但与表格字段手感不一致） | Plan 06（共用行） |
| F5 | 收起侧栏的控件位置 | **图标条底部**一个 32×32 收起按钮；点当前页图标不折叠 | 点当前页图标折叠（易误触）；页头放收起按钮 | Plan 05（外壳） |
| F6 | 偏好文件路径与字段名 | **`.editor/map-layout.json`**，字段 `railWidth` / `railPage` / `railCollapsed` | 并入现有 `.editor/map-tiles.json`；或 `.editor/map-ui.json` | Plan 04（常量 / 读写） |
| F7 | 地图页 / 图层页页头按钮文案 | **「新建地图」/「新增图层」**（完全沿用既有文案） | 统一成「新增地图」/「新增图层」 | Plan 06（地图页）、Plan 08（图层页） |
| F8 | 拖拽入口 | **仅左侧 24px 手柄**发起拖动（行本身点击是打开 / 切换） | 整行可拖（更容易误触打开）；手柄放右侧 | Plan 06（共用行）、Plan 08（图层页） |
| F9 | 新增图层是否保留弹窗 | **保留既有 `MapLayerDialog`**（360px，只收名字），确认后本地插入 | 直接插入并立刻进入内联改名（少一次弹窗，但改动了既有交互） | Plan 08（图层页） |
| F10 | 命名：`MapRail` / `MapRailPanel` / `MapPropertiesPage` / `MapListPage` / `MapLayerListPage` / `MapListRow` / `MapListDeleteDialog` / `emap-rail-` / `emap-map-list-` / `emap-layer-list-` / 全部 `data-test-id` | **如上（提案）**；`MapRailPanel` **不单独建组件**（折叠面板由 `MapRail` 内部的 `div.emap-rail-panel` 与 `content` 槽位承担，单独组件只包一层 children、没有行为） | 全部须经 `INTERFACE-NAME.md` 逐项确认后才写进代码 | Plan 05 / 06 / 08 |

### F10 展开（一行一个名字）

| 名称 | 种类 | 约束哪个 Plan | 用途 |
|------|------|----------------|------|
| `MapRail` | 组件 | Plan 05 | 左侧栏外壳（图标条 + 可折叠面板）。 |
| `MapRailPanel` | 提案组件名（不落地） | Plan 05 | 不单独建组件；折叠面板由 `MapRail` 内部的 `div.emap-rail-panel` 与 `content` 槽位承担。 |
| `MapPropertiesPage` | 组件 | Plan 05 | 属性页。 |
| `MapListPage` | 组件 | Plan 06 | 地图管理页。 |
| `MapLayerListPage` | 组件 | Plan 08 | 图层管理页。 |
| `MapListRow` | 组件 | Plan 06 / 08 | 两页共用的可排序 / 可改名 / 可删除行。 |
| `MapListDeleteDialog` | 组件 | Plan 06 | 删除地图确认弹窗。 |
| `emap-rail-` | CSS 类前缀 | Plan 05 | 左侧栏外壳与三页面的样式族前缀。 |
| `emap-map-list-` | CSS 类前缀 | Plan 06 | 地图页的样式族前缀。 |
| `emap-layer-list-` | CSS 类前缀 | Plan 08 | 图层页的样式族前缀（行级类名与地图页共用 `.emap-map-list-row`）。 |
| 全部 `data-test-id` | 测试标识 | Plan 05 / 06 / 08 | 见下方 `## Test ID Registry（全量）`；全部为提案值。 |

---

## 接口层补充取舍

> 这十二条是研究点名、留给接口计划拍板的结论。每条先给结论，再给一句理由。

1. **可用宽度口径：** 量 `.emap-columns` 的宽度后，减去「展开且非窄布局时的 `railWidth` + 1」；折叠或窄布局不减。素材区宽度仍只由 `resolveMapLayout` 给出，不引入第二个宽度来源。理由：左栏占据地图区可用宽度；不扣会让画布被整块裁掉（研究 Pitfall 1 / H4）。
2. **列表写回失败的重试入口：** 统一为 `MapPanel.retryLastFailure`（优先重试挂起的列表写回 `pendingMapList`，否则走 `MapPanel.save`），不新增第二个提示行、第二个保存按钮、第二个未保存标记。理由：提示行「重试」原本接 `onSave`，列表失败若直接复用它会让用户误去保存地图数据。
3. **删除地图弹窗状态：** 沿用 `MapDialogKind` 模式，新增成员 `Delete`；目标与进行中 / 失败原因放视图状态 `deleteTargetId` / `deleting` / `deleteError`，不新开 `listDialog` 字段。理由：与既有 New / Layer 两个受控弹窗保持同一形态，`deleting` 必填并在构造初始状态写 `false`。
4. **zIndex 不一致的警告通道：** `console.warn('motajs:map:zIndex-mismatch', …)`，只在四个文档接收边界（打开 / 刷新 / 新建 / 外部变化）各记一次，每次加载最多一条；不进用户可见提示行，也不为一条日志去改 `@motajs/editor-core` 的 `messages.ts`。理由：editor-impl 目前没有 logger 注入，`logger.warn` 需要先新增封闭 id，属于扩大范围。
5. **新图层 id：** `layer-{当前最大序号 + 1}`，由 `resolveNextLayerId` 统一生成；删除后再新增不得复用仍在使用的 id。理由：稳定 id 是 React key 与撤销载荷的锚点，复用会让撤销串层。
6. **`IMapSummary.name` / `IMapSummary.id` 不改名：** UI 文案里的 `title` / `floorId` 是显示层用词，模型层继续用 `name` / `id`，避免牵动适配器、测试与宿主。理由：D-16 只要求概念区分，不要求字段改名。
7. **侧栏偏好文件独立于 `map-tiles.json`：** 使用 `MAP_LAYOUT_PREFS_PATH = '.editor/map-layout.json'` 与三个字段常量；宽度越界语义取「数值型越界 → 夹到 240–480；缺失 / 非数 / 非本阶段页面值 → 回退默认」。理由：UI-SPEC 第 314 行「回退默认」与「夹取」两句冲突，以本条为准。
8. **图层删除无二次确认、地图删除必须确认：** 地图删除是不可撤销的宿主操作，图层删除走统一撤销栈。理由：可撤销的操作再加弹窗只会增加噪音（F3）。
9. **地图改名只改列表域（`summaries`）：** 不改 `document.name`、不改文件、不改 `floorId`，避免两套真相。理由：`isMapDataDirty` 不比 `name`，改 `document.name` 会产生「界面新名、磁盘旧名」而不报错。
10. **列表能力的界面禁用：** `IMapPanelViewProps.canSaveMapList` / `IMapPanelViewProps.canDeleteMap` 由构造里 `capabilities.saveMapList !== undefined` / `deleteMap !== undefined` 算出；地图页的 `canRename` / `canReorder` 取前者，`canDelete` 取后者；面板方法仍各自有第二道能力判断。理由：能力注入即权限，视图禁用不是权威。
11. **列表写回的串行化：** `MapPanel.persistMapList` 用「写链 `mapListWriteChain` + 最新 token `mapListWriteToken`」保证快速连续排序按序写回、旧结果不覆盖新状态；不引入第二个保存按钮。理由：并发写回会让最终落盘顺序取决于网络 / IO 完成顺序。
12. **侧栏宽度的预览与写回分离：** `MapPanel.setRailWidth` 只改内存与视图（拖动中每帧调用），`MapPanel.saveRailPreferences` 是唯一写盘点（`pointerup` / 键盘每次调整各一次）；`MapPanel.setRailPage` 切页时同时把 `railCollapsed` 置假（D-02）。理由：每帧写盘会把写缓冲打爆，而崩溃恢复不需要中间宽度。

---

## 界面文案（逐字）

> 以下文案从 UI-SPEC 的 `## Copywriting Contract` 原样抄录；实现时不得改写。

| 场景 | 文案 |
|------|------|
| 图标条入口 tooltip / `aria-label` | 「属性」·「地图」·「图层」 |
| 属性入口不可用 | 「当前项目未提供地图属性配置。」 |
| 侧栏收起按钮 | 「收起侧栏」 |
| 缩放手柄 `aria-label` / `title` | 「调整侧栏宽度」 |
| 页头标题 | 「属性」·「地图」·「图层」 |
| 地图页页头按钮 | 「新建地图」 |
| 图层页页头按钮 | 「新增图层」 |
| 地图页无地图空态 | 「项目中还没有地图」/「点击「新建地图」创建第一张地图。」 |
| 地图清单读取中 | 「正在读取地图清单…」 |
| 地图清单读取失败 | 「地图清单读取失败」/「请稍后重试。」/「重试」 |
| 图层页未打开地图 | 「尚未打开地图」/「打开一张地图后，这里会列出它的图层。」 |
| 图层页无图层 | 「该地图没有图层」 |
| 属性页未打开地图 | 「尚未打开地图」/「打开一张地图后，这里会显示它的属性。」 |
| 属性加载中 | 「正在加载地图属性…」 |
| 属性加载失败 | 「地图属性加载失败」/「请稍后重试。」/「重试」 |
| 地图改名校验 | 「请输入地图名称。」/「名称已存在。」 |
| 图层改名校验 | 「请输入图层名称。」/「图层名称已存在。」 |
| 删除地图确认标题 | 「删除地图」 |
| 删除地图确认正文 | 「将删除地图「{title}」（{floorId}）及其全部图层数据，且无法撤销。是否继续？」 |
| 删除当前脏图追加句 | 「当前地图还有未保存的改动，会一并丢弃。」 |
| 删除地图按钮 | 「删除」/「取消」 |
| 删除进行中 | 「删除中…」 |
| 删除失败 | 「删除失败：{原因}」 |
| 至少保留一层禁用提示 | 「至少保留一个图层，无法删除。」 |
| 未打开地图时新增图层 | 「打开一张地图后才能新增图层。」 |
| 行内动作 `aria-label` | 「重命名」/「删除」 |
| 删除地图行内标题 | 「删除地图「{title}」」 |
| 删除图层行内标题 | 「删除图层「{name}」」 |
| 拖拽手柄 `aria-label` / `title` | 「拖动调整顺序」 |
| 地图选择器占位 | 「暂无地图」 |
| 地图选择器选中值 | 「{title}」+ 小字「{floorId}」；控件 `title` 为「{title}（{floorId}）」 |

---

## Test ID Registry（全量）

> 约定：kebab-case；`{id}` = 地图标识（`floorId`），`{layerId}` = 图层标识。全部为提案值。

| 表面 | `data-test-id` | 说明 |
|------|----------------|------|
| 左侧栏 | `map-rail` | 左侧栏根（图标条 + 面板）。 |
| 左侧栏 | `map-rail-bar` | 图标条。 |
| 左侧栏 | `map-rail-tab-properties` / `map-rail-tab-maps` / `map-rail-tab-layers` | 三个入口按钮。 |
| 左侧栏 | `map-rail-collapse` | 收起按钮。 |
| 左侧栏 | `map-rail-resize` | 缩放手柄。 |
| 左侧栏 | `map-rail-panel` | 内容面板。 |
| 左侧栏 | `map-rail-page-properties` | 属性页根，由 `MapPropertiesPage` 提供。 |
| 左侧栏 | `map-rail-page-maps` | 地图页根，由 `MapListPage` 提供。 |
| 左侧栏 | `map-rail-page-layers` | 图层页根，由 `MapLayerListPage` 提供。 |
| 属性页 | `map-rail-properties` | 属性表单容器。 |
| 属性页 | `map-rail-properties-loading` / `map-rail-properties-error` | 加载 / 失败态（由旧 `map-properties-loading` / `map-properties-error` 迁移）。 |
| 地图页 | `map-list` | 列表容器。 |
| 地图页 | `map-list-add` | 页头「新建地图」。 |
| 地图页 | `map-list-row-{id}` | 单行。 |
| 地图页 | `map-list-title-{id}` / `map-list-floorid-{id}` | 行内两段文本。 |
| 地图页 | `map-list-rename-{id}` / `map-list-delete-{id}` / `map-list-drag-{id}` | 行内动作。 |
| 地图页 | `map-list-rename-input` / `map-list-rename-error` | 内联改名输入与错误。 |
| 地图页 | `map-list-loading` / `map-list-empty` / `map-list-error` / `map-list-retry` | 四种非就绪态。 |
| 地图页 | `map-list-delete-dialog` / `map-list-delete-confirm` / `map-list-delete-cancel` / `map-list-delete-error` | 删除确认。 |
| 图层页 | `map-layer-list` | 列表容器。 |
| 图层页 | `map-layer-list-add` | 图层面板页头「新增图层」（与工具栏 `map-layer-add` 是两个不同 id）。 |
| 图层页 | `map-layer-row-{layerId}` | 单行。 |
| 图层页 | `map-layer-name-{layerId}` | 行内名称。 |
| 图层页 | `map-layer-rename-{layerId}` / `map-layer-delete-{layerId}` / `map-layer-drag-{layerId}` | 行内动作。 |
| 图层页 | `map-layer-rename-input` / `map-layer-rename-error` | 内联改名输入与错误。 |
| 图层页 | `map-layer-empty` / `map-layer-no-map` | 无图层 / 未打开地图。 |
| 工具栏 | `map-toolbar-select-label` | 选择器选中值容器（含 `title` + `floorId`）。 |
| 工具栏 | `map-toolbar-option-{id}` | 下拉选项（含 `title` + `floorId`）。 |

**唯一性约束：** 同一个 `data-test-id` 只允许对应一个渲染点。两处最容易撞车的已分开：工具栏加层按钮 `map-layer-add` 与图层面板页头 `map-layer-list-add`；工具栏地图属性入口 `map-properties` 被删除后，属性入口只剩 `map-rail-tab-properties`。

---

## 本阶段删除的既有标识

| 标识 | 归属 | 迁移目标 |
|------|------|----------|
| `map-properties` | 工具栏「地图属性」按钮 | 删除；属性入口改为 `map-rail-tab-properties` |
| `map-properties-drawer` | 属性抽屉根 | 删除；改为 `map-rail-page-properties` / `map-rail-properties` |
| `map-properties-loading` | 抽屉加载态 | 迁移到 `map-rail-properties-loading` |
| `map-properties-error` | 抽屉失败态 | 迁移到 `map-rail-properties-error` |

**不得保留空壳元素：** 删除的按钮、抽屉与 test id 必须一并移除，不得留下隐藏节点、空容器或仅在测试里存在的占位元素。

---

## 必须保持不变的既有标识

以下 23 个标识是 Plan 09 的回归闸门；本阶段任何改动都不得删除或改名：

`map-panel`、`map-toolbar`、`map-select`、`map-new`、`map-save`、`map-unsaved`、`map-cell-size`、`map-layer-mode`、`map-layer-add`、`map-layer-opacity`、`map-brush-mode`、`map-passability`、`map-bigmap`、`map-view-menu`、`map-viewport-size`、`map-columns`、`map-main`、`map-sidebar`、`map-bottom`、`map-notice`、`map-loading`、`map-error`、`map-retry`。

> 逐条核对时以本行为准；Plan 09 的收口核对把本表当作回归闸门清单。

---

## 待用户确认的清单

请逐条回复确认或指出要改的名字 / 取舍：

1. **Plan 02 图层结构编辑：** 新文件 `model/layers.ts` / `model/list.ts`；纯函数 `reindexLayers` / `normalizeLayerOrder` / `addLayerToDocument` / `removeLayerFromDocument` / `renameLayerInDocument` / `moveLayerInDocument` / `canRemoveLayer` / `resolveNextLayerId` / `moveItem`；类型 `IMapLayersUndoData` / `INormalizedLayerOrder`；枚举成员 `MapUndoType.Layers`；面板方法 `MapPanel.moveLayer` / `MapPanel.addLayer` / `MapPanel.removeLayer` / `MapPanel.renameLayer` / `MapPanel.applyLayersUndo`。
2. **Plan 03 地图列表域：** 宿主能力 `IMapEditorCapabilities.saveMapList` / `IMapEditorCapabilities.deleteMap`；面板方法 `MapPanel.persistMapList` / `MapPanel.reorderMaps` / `MapPanel.renameMap` / `MapPanel.requestDeleteMap` / `MapPanel.cancelDeleteMap` / `MapPanel.confirmDeleteMap` / `MapPanel.retryLastFailure`；视图字段 `pendingMapList` / `deleteTargetId` / `deleting` / `deleteError`；枚举成员 `MapDialogKind.Delete`。
3. **Plan 04 左侧栏偏好：** 常量 `MAP_LAYOUT_PREFS_PATH` / `MAP_RAIL_WIDTH_DEFAULT` / `MAP_RAIL_WIDTH_MIN` / `MAP_RAIL_WIDTH_MAX`；枚举 `MapRailPage`；模型 `IRailPreferences` / `normalizeRailPreferences` / `serializeRailPreferences` / `toRailPageText` / `parseRailPage`；视图字段 `railWidth` / `railPage` / `railCollapsed`；面板方法 `MapPanel.loadRailPreferences` / `MapPanel.saveRailPreferences` / `MapPanel.setRailWidth` / `MapPanel.setRailPage` / `MapPanel.setRailCollapsed` / `MapPanel.handleRailPreferencesChange`。
4. **Plan 05 左侧栏与属性页：** 组件 `MapRail` / `MapPropertiesPage`；props `IMapRailProps` / `IMapPropertiesPageProps`；`MapRailPanel` 不单独建组件；CSS 前缀 `.emap-rail-*`；全部属性页 test id 迁移。
5. **Plan 06 地图页与共用行：** 组件 `MapListRow` / `MapListPage` / `MapListDeleteDialog`；props `IMapListRowProps` / `IMapListPageProps` / `IMapListDeleteDialogProps`；CSS 前缀 `.emap-map-list-*`；地图页全部 test id。
6. **Plan 07 K-01：** 纯函数 `resolveCanvasBox` 与接口 `ICanvasBox`；取整落点只在外框 / 滚动盒 / 占位层。
7. **Plan 08 图层页与工具栏：** 组件 `MapLayerListPage`；props `IMapLayerListPageProps`；CSS 前缀 `.emap-layer-list-*`（行级复用 `.emap-map-list-row`）；图层页 test id；工具栏 `map-toolbar-select-label` / `map-toolbar-option-{id}`；退役 `canAddLayer`。
8. **F1–F10：** 默认宽度 320/240/480、窄布局顶部横带、图层删除不确认、失焦即确认、收起按钮在图标条底部、偏好 `.editor/map-layout.json` 与三个字段、页头文案「新建地图」/「新增图层」、仅左侧 24px 手柄拖拽、保留 `MapLayerDialog`、F10 全部命名。
9. **十二条接口层补充取舍：** 左栏宽度从可用宽度扣除、统一重试 `MapPanel.retryLastFailure`、`MapDialogKind.Delete` + `deleteTargetId`、`console.warn` 警告通道、`layer-{最大序号+1}`、`IMapSummary` 字段名不改、偏好文件独立、图层删除不确认 / 地图删除确认、改名只改列表域、能力禁用口径、列表写回串行化、宽度预览与写回分离。
10. **两张 test id 表：** 删除的 4 个既有标识迁移目标；必须保持不变的 23 个回归闸门。

---

## 确认状态

**已确认：2026-11-04**

用户回复原文：「确认（全部按提案，无任何名字或取舍需要修改）」。

- **确认范围：** 无条件确认。全文所有提案名称、F1–F10 十项取舍（含各自的默认值）与十二条接口层补充取舍，全部按本文原文接受；没有任何一项被改名，也没有任何一项取舍被调整。
- **最终名称：** 与 `## Plan 02` … `## Plan 08` 各节「名称」列逐项一致；`MapRailPanel` 维持「不单独建组件」的结论。全文不存在「原名 → 现名」的改动行。
- **后续约束：** Plan 02…08 只允许落地本文件已确认的名称，不得自行发明同义形状；Plan 09 的收口核对以「必须保持不变的既有标识」表作为回归闸门。
