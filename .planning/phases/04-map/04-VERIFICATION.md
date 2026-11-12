---
phase: "4"
status: passed
human_needed: false
verified_at: "2026-11-12T18:47:36Z"
score: "4/4"
covered_files:
  - ".planning/REQUIREMENTS.md"
  - ".planning/phases/04-map/04-01-PLAN.md"
  - ".planning/phases/04-map/04-01-SUMMARY.md"
  - ".planning/phases/04-map/04-02-PLAN.md"
  - ".planning/phases/04-map/04-02-SUMMARY.md"
  - ".planning/phases/04-map/04-03-PLAN.md"
  - ".planning/phases/04-map/04-03-SUMMARY.md"
  - ".planning/phases/04-map/04-04-PLAN.md"
  - ".planning/phases/04-map/04-04-SUMMARY.md"
  - ".planning/phases/04-map/04-05-PLAN.md"
  - ".planning/phases/04-map/04-05-SUMMARY.md"
  - ".planning/phases/04-map/04-06-PLAN.md"
  - ".planning/phases/04-map/04-06-SUMMARY.md"
  - ".planning/phases/04-map/04-07-PLAN.md"
  - ".planning/phases/04-map/04-07-SUMMARY.md"
  - ".planning/phases/04-map/04-08-PLAN.md"
  - ".planning/phases/04-map/04-08-SUMMARY.md"
  - ".planning/phases/04-map/04-09-PLAN.md"
  - ".planning/phases/04-map/04-09-SUMMARY.md"
  - ".planning/phases/04-map/04-10-PLAN.md"
  - ".planning/phases/04-map/04-10-SUMMARY.md"
  - ".planning/phases/04-map/04-11-PLAN.md"
  - ".planning/phases/04-map/04-11-SUMMARY.md"
  - ".planning/phases/04-map/04-12-PLAN.md"
  - ".planning/phases/04-map/04-12-SUMMARY.md"
  - ".planning/phases/04-map/04-13-PLAN.md"
  - ".planning/phases/04-map/04-13-SUMMARY.md"
  - ".planning/phases/04-map/04-14-PLAN.md"
  - ".planning/phases/04-map/04-15-PLAN.md"
  - ".planning/phases/04-map/04-15-SUMMARY.md"
  - ".planning/phases/04-map/04-16-PLAN.md"
  - ".planning/phases/04-map/04-16-SUMMARY.md"
  - ".planning/phases/04-map/04-17-PLAN.md"
  - ".planning/phases/04-map/04-17-SUMMARY.md"
  - "packages/apps/editor-dev/src/backend/mapFiles.ts"
  - "packages/apps/editor-dev/src/backend/tileCatalog.ts"
  - "packages/apps/editor-dev/src/demo/mapDemo.ts"
  - "packages/libs/editor-impl/src/map/components/MapCanvas.tsx"
  - "packages/libs/editor-impl/src/map/components/MapFavoriteBar.tsx"
  - "packages/libs/editor-impl/src/map/components/MapMaterialPanel.tsx"
  - "packages/libs/editor-impl/src/map/components/MapPanelView.tsx"
  - "packages/libs/editor-impl/src/map/components/MapSurface.tsx"
  - "packages/libs/editor-impl/src/map/components/MapToolbar.tsx"
  - "packages/libs/editor-impl/src/map/constants.ts"
  - "packages/libs/editor-impl/src/map/index.ts"
  - "packages/libs/editor-impl/src/map/mapPanel.ts"
  - "packages/libs/editor-impl/src/map/mapPanelType.ts"
  - "packages/libs/editor-impl/src/map/model/brush.ts"
  - "packages/libs/editor-impl/src/map/model/clipboard.ts"
  - "packages/libs/editor-impl/src/map/model/document.ts"
  - "packages/libs/editor-impl/src/map/model/layers.ts"
  - "packages/libs/editor-impl/src/map/model/passability.ts"
  - "packages/libs/editor-impl/src/map/model/renderModel.ts"
  - "packages/libs/editor-impl/src/map/types.ts"
covered_digest: "v1:sha256:41863fe757d6dd76bc52224a331a6f11fbf01bcd0662f487418fa974c8586966"
---

# Phase 4：地图编辑 — 验证报告

**Phase Goal（ROADMAP）：** 用户可编辑地图（层 / 块 / 通行性）。
**需求：** MAP-01（通行性按 2026-10-20 用户决定改为只读叠加层，见 `04-CONTEXT.md` D-13 / D-23）。
**验证时间：** 2026-11-12T18:47:36Z
**结论：** **通过（passed）**。四条 ROADMAP 验收判据在当前代码里全部成立；本次重新跑了地图模块测试、地图端到端测试、三个包的相关测试与四条结构门禁，均为绿。人工验收不是“待办”——它已在 Phase 04.1 与 04.4.1 完成并留档，本轮只核对证据来源，不补造新的 UAT。

---

## 目标与判据

ROADMAP §Phase 4 的四条 Success Criteria 是本次验证的合同，逐条对照当前代码：

| # | 判据 | 结论 | 本次复核依据 |
|---|------|------|--------------|
| 1 | 用户可打开地图并查看层 / 块 / 通行性 | ✓ 通过 | 面板类型可开、`MapPanel.openMap` 经宿主取中立文档、渲染模型按层出格；`devHostMap` 端到端在真实开发宿主里打开并显示 |
| 2 | 用户可绘制 / 擦除块并切换层，编辑即时反映 | ✓ 通过 | 画布手势 → `MapPanel.commitCells` → 不可变写回 → 视图立即发布；擦除格选择空图块（编号 0）；切层取消进行中的笔画 |
| 3 | 用户可查看**只读**的通行性叠加层，地图上不可单独编辑 | ✓ 通过 | `computePassabilityMarks` 只读推导四方向不可通行；叠加层只改视图状态，不置脏、不进撤销；代码里没有任何“写通行性”的入口 |
| 4 | 地图编辑经统一命令 / 撤销路径，可撤销、可重做 | ✓ 通过 | 每笔登记一条 `IUndoContext`（Cells / Layers / Property），`MapPanel.undo` / `MapPanel.redo` 统一回放；测试实际执行 `undo()` / `redo()` 验证 |

**Score：4/4 判据通过。** 这里没有“行为存在但未验证”的条目：4 条判据都有对应的自动化行为测试证据（见下）。

---

## MAP-01 证据

> 全部为**当前代码**（`HEAD` = `61c72cfb`）的核对结果，不是照抄 SUMMARY。

### 1）地图面板类型与打开地图

- `packages/libs/editor-impl/package.json:15` — `"./map": "./src/map/index.ts"`，地图能力只有一个对外出口。
- `packages/libs/editor-impl/src/map/mapPanelType.ts:53-68` — `createMapPanelType(capabilities)` 返回冻结的面板类型；`create` 时若打开参数带 `{ target: { mapId } }` 就调用 `MapPanel.setMap`。
- `mapPanelType.ts:70-85` — `canOpen` / `createOpenParam` 只在宿主注入 `resolveMapPath` 时认领路径；未注入则不认领（宿主边界干净）。
- `packages/libs/editor-impl/src/map/mapPanel.ts:2263` — `openMap(mapId)`；`:2301` 经 `capabilities.openMap(mapId)` 取得中立文档，面板不接触真实文件系统。
- `packages/libs/editor-impl/src/map/mapPanel.ts:2263-2280`（打开成功路径）— 文档校验后取第一层为当前层并发布就绪态；有未保存改动时先 `save()` 再换图。
- `packages/apps/editor-dev/src/demo/mapDemo.ts:776-791` — 开发宿主注入能力并 `core.shellSystem.registerPanelType(createMapPanelType(capabilities))`；`packages/apps/editor-dev/src/main.tsx:14,43,52` 在启动时种演示数据并注册地图。
- 行为证据：`packages/apps/editor-dev/src/__tests__/devHostMap.test.tsx:263-408`（本次 7/7 通过）在真实外壳 + 开发宿主里打开地图、画格、切层、加层、改属性、保存、关闭、重开。

### 2）查看层 / 块（渲染）

- `packages/libs/editor-impl/src/map/components/MapPanelView.tsx:499-509` — 把文档、当前层、不透明度、视口、大地图、缩放、通行度标记一起交给 `buildMapRenderModel`。
- `packages/libs/editor-impl/src/map/model/renderModel.ts:656` — `buildMapRenderModel` 产出可见格（按数组顺序、`zIndex` 与不透明度、网格线、预览 / 框选 / 悬停）。
- `MapPanelView.tsx:522-544` — 渲染模型传给 `MapCanvas`；`MapCanvas` 再把模型交给 `MapSurface` 的 Pixi 场景。
- `packages/libs/editor-impl/src/map/components/MapSurface.tsx:974` — 场景绘制入口（背景 / 图块 / 预览 / 框选 / 通行度按固定顺序叠放）。

### 3）绘制 / 擦除 / 切层

- `packages/libs/editor-impl/src/map/components/MapCanvas.tsx:378-412` — `beginPaint`：填充模式一次提交、矩形模式松手提交、线模式按路径累积；`:466` 左键按下开始笔画；`:686-689` 绑定 pointer 事件。
- `MapCanvas.tsx:546` / `:550` — 松手时用 `buildRectWrites` / `buildStrokeWrites` 生成写入，**一笔只提交一次**。
- `packages/libs/editor-impl/src/map/model/brush.ts:59,87,110` — 线 / 矩形 / 填充三种写入几何（填充为四邻域连通）。
- `packages/libs/editor-impl/src/map/model/document.ts:41,74` — `collectNetCellChanges` 合并净变化，`applyCellChanges` 按层不可变写回。
- `packages/libs/editor-impl/src/map/mapPanel.ts:2394-2426` — `commitCells`：目录为空直接返回（不落笔、不置脏、不登记撤销）；否则写文档 + 登记撤销 + 发布新视图 + 重算通行度 + 记录“最近使用”。
- 擦除：`mapPanel.ts:1662-1674` `selectFavoriteSlot(0)` → `createEmptyPaletteSelection()`（`tiles: [0]`）；`MapFavoriteBar.tsx:206-229` 提供“擦除（数字键 1）”格；画布沿用同一条绘制路径写 0。
- 切层：`mapPanel.ts:1919-1925` `selectLayer` 校验层存在、取消进行中的笔画 / 框选 / 预览、保留剪贴板，再重算通行度；`MapToolbar.tsx:491-493` 的图层下拉与 `MapLayerListPage` 的层行都调用它。
- 行为证据：`mapView.canvas.test.tsx:815-844`（切换图层时取消笔画、保留剪贴板、松手不再登记撤销）；`devHostMap.test.tsx:310-375`（在两层与新增层各画一格并保存）。

### 4）只读通行性叠加层

- `packages/libs/editor-impl/src/map/model/passability.ts:99-136` — `computePassabilityMarks`：只输出“不可通行”的方向；空格（0）、未知编号、普通层上的 `onlyEventLayer` 图块都不输出；返回新数组，**不修改文档**。
- `passability.ts:29-31` — 判定规则：`pass.out[dir] === false || pass.in[dir] === false` 即该方向不可通行。
- `passability.ts:40-46` — 四个方向各一种颜色；`:82-87` 叠加层覆盖整个视口；`:54-71` 箭头 / 箭头头部尺寸。
- `packages/libs/editor-impl/src/map/mapPanel.ts:1778-1794` — `refreshPassMarks`：开关关闭或无文档时发布空数组；否则按当前层重算。**只改视图状态，不置脏、不进撤销。**
- `mapPanel.ts:1931-1934` — `setPassabilityVisible`；`MapToolbar.tsx:300-305` 的“显示通行度”开关调用它。
- `MapPanelView.tsx:508` → `MapCanvas` → `MapSurface.tsx:632-660` — `drawPassMarks` 先铺 0.7 纯黑蒙版，再按标记画四色箭头；大地图小格降级为红点（`renderModel.ts:500-555`）。
- **不可编辑的证据**：全仓地图代码只有 `setPassabilityVisible(value)` 这一个通行性入口，没有写 `pass` / 通行性的命令、撤销类型或 0 写入以外的编辑路径。
- 行为证据：`model.passability.test.ts:108-214`（空格 / 全通 / 四向全阻 / 单方向 / 事件层）；`mapView.canvas.test.tsx:934-964`（点“显示通行度”后标记进入渲染模型，关闭后清零，文档引用不变、`unsaved === false`、未登记撤销）；`:598-624`（大地图小格降级红点）。

### 5）统一撤销 / 重做

- `packages/libs/editor-impl/src/map/mapPanel.ts:350` — `export class MapPanel implements IEditorPanel, IMapPanel`。
- `mapPanel.ts:2413-2416` — 每个净变化登记一条 `MapUndoType.Cells`；`:1213-1220,1269-1277,1319-1327,1361-1369,1409-1417` 登记图层操作；`:2541-2548,2563-2565` 登记属性操作；`:2384` 不可逆操作用屏障。
- `mapPanel.ts:2658-2667` — `undo` / `redo` 依次回放 Cells / Property / Layers，`applyCellUndo`（`:697`）、`applyPropertyUndo`（`:728`）、`applyLayersUndo`（`:770`）都按“反向 = 用 before 还原”实现。
- 行为证据：`mapPanel.test.tsx:297-347`（一笔三格只登记一条撤销；`undo()` 后回原值且变干净；`redo()` 后写回并重新变脏）；`mapView.layerlist.test.tsx:401-406`、`mapProperties.test.tsx:232-252` 也实际执行了撤销 / 重做。

---

## 04-14 取代核对

`04-14-PLAN.md` 于 2026-11-12 标为 `status: superseded`（提交 `61c72cfb`）。它的三个任务逐条核对如下：

| 任务 | 计划要求 | 当前事实 | 判定 |
|------|----------|----------|------|
| Task 1：终态桶文件 + 边界门禁 | `packages/libs/editor-impl/src/map/index.ts` 按 `types → constants → model → components → mapPanel → mapPanelType` 六个 `export *`；根 `src/index.ts` 只导出 `./table` | `src/map/index.ts:1-6` 正是这六行且顺序一致；根 `src/index.ts` 只有 `import './global.css'` + `export * from './table'` | ✓ 目标已成立（无需再执行） |
| Task 2：三个包 + 四条门禁整验 | 三包 test / typecheck 全绿，四条结构门禁全绿 | 本次重新跑了三包相关测试（core 27 文件 / 216 例、impl 136 文件 / 1588 例、dev 13 文件 / 154 例）与四条门禁（全部 exit 0）；此前 `04.4.1-18`、`05-12`、`05.1-07` 各自也跑过同一批门禁 | ✓ 已被后续阶段覆盖，本轮复现 |
| Task 3：开发宿主 10 步人工验收 | 按 `04-UI-SPEC` 旧 10 步逐条记录 | 旧 10 步针对 **04.1 之前**的旧界面；该界面已被 04.1 / 04.4 改版替换。现行界面的逐条判据是 `04.1-31` 的 U-01…U-35 与 `04.4.1-18` 的 I / J / K + N-1 / N-2 | ✓ 已被取代（见“人工验收来源”） |

**结论：** 04-14 的三项任务分别是“已在代码里成立”“已被后续门禁覆盖”“验收对象已被替换”，因此 `superseded` 的处置是准确的，Phase 4 不存在“少执行一个计划就缺一块功能”的情况。`04-14` 没有 SUMMARY，也没有被伪造成通过。

---

## 机器门禁复核

> 以下为本轮（2026-11-12）实际执行的命令与结果，不是引用既有 SUMMARY。

| # | 命令 | 结果 | 说明 |
|---|------|------|------|
| 1 | `pnpm --filter @motajs/editor-impl exec vitest run src/map` | **50 文件 / 854 例通过，exit 0** | 地图模块全量测试（模型 / 面板 / 组件 / 端到端 tracer） |
| 2 | `pnpm --filter @motajs/editor-impl test` | **136 文件 / 1588 例通过，exit 0** | impl 全量（含表格 / 素材 / 代码能力回归） |
| 3 | `pnpm --filter @motajs/editor-core test` | **27 文件 / 216 例通过，exit 0** | core 全量（外壳 / 撤销 / 资源层） |
| 4 | `pnpm --filter @motajs/editor-dev test` | **13 文件 / 154 例通过，exit 0** | dev 全量（含地图端到端） |
| 5 | `pnpm --filter @motajs/editor-dev exec vitest run src/__tests__/devHostMap.test.tsx` | **1 文件 / 7 例通过，exit 0** | 地图端到端点名复跑 |
| 6 | `pnpm --filter @motajs/editor-impl typecheck` | **exit 0**（`tsc -b` 无 `error TS`） | 地图模块与包内其他能力同包编译 |
| 7 | `node scripts/verify/coreEngineNeutral.js` | exit 0 — 29 个生产文件、0 条引擎标识违规 | 四条结构门禁之一 |
| 8 | `node scripts/verify/coreModuleState.js` | exit 0 — 378 文件、受限规则 0 条 | 四条结构门禁之一 |
| 9 | `node scripts/verify/coreImportType.js` | exit 0 — 378 文件、`import type` 0 条 | 四条结构门禁之一 |
| 10 | `node scripts/verify/coreBoundaries.js` | exit 0 — 449 模块 / 1555 依赖、error 0、warn 0；能力互斥与方向性两极性成立 | 四条结构门禁之一；数字与 `05.1-07` 的留档完全一致 |

**未在本轮重跑、但已有留档的：** `editor-core` / `editor-dev` 的 `typecheck`、`pnpm lint`、`pnpm format:check`。它们的最近一次全绿记录在 `04.4.1-18`（2026-11-09：三包 1800 例、lint 0 error / 222 warning、format 通过、两条门禁 exit 0）与 `05.1-07`（2026-11-12：12 条门禁全 exit 0）。本轮新增的三包测试与四条门禁均为绿，与这些留档一致。

**反模式扫描：** 对 `packages/libs/editor-impl/src/map/**`（非测试）与三个开发宿主地图文件做 `TBD` / `FIXME` / `XXX` / `TODO` 词边界扫描，**0 命中**。`createPlaceholder` 是“缺图时的占位图块渲染”，不是未实现桩；`addLayerToDocument` 只是名字里含 `TODO` 子串。没有硬编码空数据或 `return null` 桩。

---

## 人工验收来源

Phase 4 的人工验收**不待办**。它分两次、在后续阶段完成，证据如下（本轮没有补造任何新的 UAT）：

| 来源 | 日期 | 覆盖内容 | 结论 |
|------|------|----------|------|
| `.planning/phases/04.1-map-render-layout/04.1-31-SUMMARY.md`（U-01…U-35 表） | 2026-10-27 | 现行地图界面的 35 条人工判据：布局、每图格尺寸、缩放、自动元件、Tileset、收藏拖拽、大地图缩略、通行度蒙版与四色箭头、属性抽屉、面板键盘、标尺等 | 35 条全部通过（U-33 / U-34 仅为用户口头确认，SUMMARY 如实标注“无仓库正文”） |
| 同上，`## G-04-1 / G-04-2 / G-04-3 收口` | 2026-10-27 | Phase 4 自身 `04-UAT.md` 留下的三个问题：演示图集整片红、通行度红十字、属性抽屉塌陷 | 三个全部收口（`04.1-06` / `04.1-10` + `04.1-21` / `04.1-14`） |
| `.planning/phases/04.4.1-uat/04.4.1-18-SUMMARY.md`（I / J / K + N 清单） | 2026-11-09 | 新建地图默认尺寸（I-1…I-4）、按钮禁止选中文本（J）、跨面板“已打开”提示（K）、23 个回归 test id 与 A–H 行为不变（N） | 用户逐项操作后回复 **“pass”**，结论列已记录 |
| `.planning/ROADMAP.md:914`（04.4 收口说明） | 2026-11-09 | 04.4-09 的收口任务被 04.4.1 取代并收口 | 阶段置 Complete |
| 用户声明（经编排器转达） | 2026-11-12 | 用户确认 Phase 4 完成 | 作为本次阶段收口的最终人工输入 |

**证据强度说明：** U-33 / U-34 在本轮之前就只有用户口头确认，仓库内无正文；本轮不重复操作、不虚构截图。这一点 04.1-31 已如实写明，本报告沿用该口径。

---

## 已知延后

以下项目**不是** Phase 4 四条判据的一部分，也没有被悄悄丢掉：

| 项目 | 当前状态 | 为什么不算阻断 |
|------|----------|----------------|
| 新建地图 / 新增图层 / 地图属性三条流程的人工验收 | `04.1-31`（2026-10-27）把它们记为“待用户另行验收”；04.4 / 04.4.1 又重做了这三块（默认五层、图层管理页、左侧栏属性页） | **不是 Phase 4 的 Success Criteria**（四条判据是层 / 块 / 通行性 / 撤销）。功能在当前代码中存在且有自动化端到端覆盖：`devHostMap.test.tsx:296-408` 覆盖“加层 + 改属性 + 保存 + 重开”，`mapDialogs.test.tsx` / `mapProperties.test.tsx` 覆盖对话框与属性页；`04.4.1-18` 的 I-1…I-4 已人工验收新建地图的默认尺寸与落盘。残余缺口是“逐条人工清单”而非功能缺失；用户已于 2026-11-12 声明 Phase 4 完成，故记为**已接受的顺延**，不是 BLOCKER。 |
| `04.4-VALIDATION.md` 的 `Approval` 仍写“pending”、两条 Manual-Only 行仍写“Plan 09 Task 2 复验：待用户确认” | 文档滞后 | 该文件属于 Phase 04.4，且 04.4-09 已被 04.4.1-18 取代（`status: superseded`）；`ROADMAP.md:914` 已写明验收并入 04.4.1-18 且用户回复 pass。属**记录滞后**，不影响 Phase 4 判定。 |
| 旧 10 步人工清单中的“未保存确认弹窗” | 04.1-23 按 D-37 删除整套未保存弹窗，改为切走 / 关闭 / 换图自动保存 | **有意行为变更**，由 04.1-31 的 U-08 验收通过；不是回归。 |
| 旧“属性抽屉” | 04.4-05 改为左侧栏属性页，删除抽屉 | **有意改版**，由 `mapProperties.test.tsx`（属性页四态 + 表单提交 + 撤销 / 重做）等自动化测试覆盖；`04.4.1-18` 的 23 个回归 test id 闸门确认界面元素仍在。不是 Phase 4 判据缺口。 |
| `alias` / `zIndex` | `04.1-31` 记为“有意搁置” | 明确不在任何阶段判据内，且 04.4 已把 zIndex 定义为“数组下标 × 10”的派生值；不是 Phase 4 目标。 |
| `packages/apps/editor`（旧应用）的 typecheck | 既有报错，与 Phase 4 无关（记录在 `04.1-map-render-layout/deferred-items.md`） | Phase 4 的合同包是 `editor-core` / `editor-impl` / `editor-dev`，三者本轮均绿。 |

---

## Gaps

**无阻断性缺口（no blockers）。**

- 4/4 条 ROADMAP 判据成立，且每条都有本次或既有的**行为测试**证据，不存在“文件存在但未接线”或“行为未被执行”的条目。
- 四条结构门禁与三包相关测试在本次复核中全部为绿；`map/index.ts` 六行桶与根桶只导出 `./table` 与 `04-14` 的目标完全一致。
- 人工验收已完成并留档（04.1-31 / 04.4.1-18），本轮不新增待人工项，故 `human_needed: false`。
- 已知局限（新建地图 / 新增图层 / 地图属性的逐条人工清单、`04.4-VALIDATION.md` 滞后、alias / zIndex）已在上节逐条登记为**已接受的顺延或文档滞后**，不构成 Phase 4 的阻断项。

---

_Verified: 2026-11-12T18:47:36Z_
_Verifier: gsd-verifier（goal-backward，只读复核；唯一写入文件为本报告）_
