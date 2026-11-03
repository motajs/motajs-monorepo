---
quick_id: 261103-kxo
slug: map-path-reporting
date: 2026-11-03
files_modified:
  - packages/libs/editor-impl/src/map/types.ts
  - packages/libs/editor-impl/src/map/mapPanel.ts
  - packages/libs/editor-impl/src/map/__tests__/mapTabReuse.test.tsx
  - packages/apps/editor-dev/src/backend/mapFiles.ts
autonomous: true
requirements: []
---

<objective>
修掉观察项 O-7：地图面板在自己的下拉选择器里换了一张地图之后，没有告诉外壳「我现在显示的是哪张图」，于是外壳仍把旧地图的文件路径记在这个标签名下——从资源管理器再点旧地图时，外壳只会把这个标签切到前台，可标签里显示的却是新地图；旧地图从此再也打不开。

要做的事只有一件：把表格面板在 `04.3-23` 里已经用过的那套做法照搬到地图面板——只要面板当前显示的图变了，就调用 `IEditorPanelContext.reportResourcePaths` 把「现在显示的那一张图」整份报给外壳（一张图 = 一个元素的数组，什么都没加载 = 空数组）。不做重构，不改保存时机，不改界面。

**一个绕不开的接口补充（执行前必须由用户确认名字）：** 地图面板只知道地图标识（例如 `tower`），不知道它的文件路径（例如 `content/map/tower.json`），而外壳的路径登记是按文件路径比对的（资源管理器也是拿文件路径来查重）。现有能力里只有「路径 → 标识」的 `IMapEditorCapabilities.resolveMapPath`，没有反向。为了不把面板逼去猜目录，本计划提议新增一个可选的、与它配对的能力方法 `IMapEditorCapabilities.resolveMapFilePath(mapId: string): string | null`（由宿主注入，语义是 `resolveMapPath` 的反向）。这是本计划唯一的新名字；按项目规则，用户确认后再执行 Task 1。若用户不接受这个名字，替代方案是把文件路径放进 `IMapSummary` / `IMapPanelTarget`（复用已有字段名 `dataPath`），但改动面更大。

Purpose: 让「面板内部换图」和「从资源管理器打开地图」对同一张图使用同一个路径登记键，消除「点 M1 得到 M2、M1 再也打不开」的错位。
Output: 地图面板换图 / 新建地图后自报当前地图路径；三组先红后绿的回归测试；宿主侧反向解析实现。
</objective>

<tasks>

<task type="auto">
  <name>Task 1: 声明反向解析能力并写出三条先红的回归测试</name>
  <files>
    packages/libs/editor-impl/src/map/types.ts
    packages/libs/editor-impl/src/map/__tests__/mapTabReuse.test.tsx
  </files>
  <read_first>
    - packages/libs/editor-impl/src/map/types.ts（`IMapEditorCapabilities.resolveMapPath` 的调用约定与 JSDoc 写法，第 465-476 行）
    - packages/libs/editor-impl/src/map/__tests__/mapTabReuse.test.tsx（现有 `createCapabilities`、`registerMapType`、`openMapInTab`、`openMapInBlankTab`、`mapTabs` 与三条复用用例）
    - packages/libs/editor-impl/src/map/__tests__/fixtures.ts（`createMapDocument`、`createMapHarness`、`FakeFileSystem`）
    - packages/libs/editor-impl/src/map/mapPanel.ts（`openMap` 第 1494-1563 行、`createMap` 第 864-951 行、`setMap` 第 1457-1460 行）
    - .planning/phases/04.3-resource-write-buffer/INTERFACE-NAME.md 的 `## Plan 22`（`reportResourcePaths` 的整份替换 / 空数组清空语义）
    - AGENTS.md（命名先确认；不用 `import type`；不用 `?.` 做能力调用；单行注释与 JSDoc 规范）
  </read_first>
  <action>
    在 `packages/libs/editor-impl/src/map/types.ts` 的 `IMapEditorCapabilities` 里、紧挨 `resolveMapPath` 之后新增一个可选方法 `resolveMapFilePath?(mapId: string): string | null`，JSDoc 必须写清：它是 `resolveMapPath` 的反向——把地图标识解析成项目内相对路径（相对项目根、以 `/` 分隔、无前导斜线）；找不到对应文件时返回 `null`；调用约定同样是先判 `capabilities.resolveMapFilePath === undefined`，命中「未注入」分支就按「无法解析」处理，早退之后直接调用、不要先用 `?.` 再用断言抹平 undefined。只加声明，不改任何实现。

    在 `mapTabReuse.test.tsx` 里给本文件的 `createCapabilities` 补一个 `resolveMapFilePath: (mapId: string): string | null => 变量值由模板串 content/map/ + mapId + .json 拼出`（与文件顶部已有的 `MAP_ONE_PATH` / `MAP_TWO_PATH` 常量保持一致），让测试宿主的「标识 → 路径」与「路径 → 标识」互为反向。不要改动既有三条复用用例的断言。

    新增一个 `describe('地图面板自报当前地图路径')`，至少三条用例，全部经真实 `EditorCore` + 真实 `createMapPanelType`，用本文件已有的 `openMapInTab` / `openMapInBlankTab` / `mapTabs` / `waitFor` 辅助：

    (a)「换图后从资源管理器打开旧地图会重建旧地图」：在首个标签用 `MAP_ONE` + `MAP_ONE_PATH` 打开面板，等 `created[0]` 的 `document.id === MAP_ONE`；调用 `await created[0].openMap(MAP_TWO)`（这正是选择器 `onSelectMap` 在第 491-493 行调用的同一个方法），等 `created[0]` 显示 `MAP_TWO`；再用 `openMapInBlankTab(system, type, MAP_ONE, MAP_ONE_PATH)` 打开旧地图。断言 `opened === true`、`mapTabs(system)` 仍只有 1 个、`created.length === 2`、`created[1]['document']?.id === MAP_ONE`。当前代码会把这次打开判成「已开在手里」而只切前台，因此 `created.length` 停在 1、标签仍显示 M2 —— 这条必须先红。

    (b)「换图后打开当前地图只聚焦本标签」：同上先打开 M1 再 `await created[0].openMap(MAP_TWO)`；然后用 `openMapInBlankTab(system, type, MAP_TWO, MAP_TWO_PATH)` 打开 M2。断言 `opened === true`、`mapTabs(system)` 只有 1 个、`created.length === 1`（M2 已成为本标签登记的路径，只切前台、不重建实例）。当前代码会因找不到 M2 的登记而走复用重建，`created.length` 变成 2 —— 这条必须先红。

    (c)「换图失败后本标签的路径登记为空」：能力里让 `openMap` 对 `MAP_TWO` 抛错、对 `MAP_ONE` 正常返回；打开 M1 后 `await created[0].openMap(MAP_TWO)`（面板内部吞掉错误并进入错误态）。断言该标签在 `system.shellSystem['tabPaths']` 里没有登记（`get(tabId)?.size ?? 0` 为 0），再用 `openMapInBlankTab(system, type, MAP_ONE, MAP_ONE_PATH)` 打开 M1，断言 `created.length === 2` 且 `created[1]['document']?.id === MAP_ONE`。当前代码会把 M1 的旧登记留着，于是复用/聚焦到那张已空的标签，`created.length` 停在 1 —— 这条必须先红。

    本任务只写声明与测试，绝不修改 `mapPanel.ts` 的运行时行为：三条用例必须因为「面板没有上报路径」而红，而不是因为编译或模块加载错误而红。
  </action>
  <verify>
    <automated>node -e "const cp=require('child_process');const r=cp.spawnSync('pnpm --filter @motajs/editor-impl exec vitest run src/map/__tests__/mapTabReuse.test.tsx',{shell:true,encoding:'utf8'});const out=(r.stdout||'')+(r.stderr||'');if(r.status===0){console.error('expected the three new cases to fail before implementation');process.exit(1)}for(const n of ['换图后从资源管理器打开旧地图会重建旧地图','换图后打开当前地图只聚焦本标签','换图失败后本标签的路径登记为空']){if(out.includes(n)===false){console.error('missing red case: '+n);process.exit(1)}}console.log('RED OK')"</automated>
    <fails_when>vitest 退出码为 0（三条新用例在没有任何实现时就通过，说明它们没有钉住 O-7）；输出里缺少三条用例名中的任意一条（文件没加载起来 / 用例没写进去）；或 `packages/libs/editor-impl/src/map/types.ts` 里仍找不到 `resolveMapFilePath`。</fails_when>
  </verify>
  <done>`IMapEditorCapabilities.resolveMapFilePath` 已声明（含反向语义 JSDoc）；`mapTabReuse.test.tsx` 的能力替身提供它与 `resolveMapPath` 互逆；新增三条用例存在且因「换图后没有上报路径」而红；`mapPanel.ts` 运行时零改动。</done>
</task>

<task type="auto">
  <name>Task 2: 让地图面板在换图 / 新建后自报当前地图路径，并在宿主侧实现反向解析</name>
  <files>
    packages/libs/editor-impl/src/map/mapPanel.ts
    packages/apps/editor-dev/src/backend/mapFiles.ts
  </files>
  <read_first>
    - packages/libs/editor-impl/src/map/mapPanel.ts（`openMap` 第 1494-1563 行、`createMap` 第 864-951 行、`setMap` 第 1457-1460 行、`dispose` 第 1852-1859 行、`refreshOpenedMap` 第 692-719 行、`applyExternalMapDocument` 第 2047-2084 行）
    - packages/libs/editor-impl/src/table/tablePanel.ts 的 `TablePanel.reportVisiblePaths`（第 1082-1094 行，本计划照搬的形状）
    - packages/libs/editor-core/src/panel/types.ts（`IEditorPanelContext.reportResourcePaths` 第 103-113 行：整份替换、空数组清空）
    - packages/apps/editor-dev/src/backend/mapFiles.ts（`mapFilePath` 第 365-374 行、`createMapCapabilities` 返回值第 677-688 行）
    - packages/libs/editor-impl/src/map/__tests__/mapTabReuse.test.tsx（Task 1 的三条用例）
  </read_first>
  <action>
    在 `MapPanel` 里新增一个私有方法 `MapPanel.reportVisiblePaths(): void`，形状照搬 `TablePanel.reportVisiblePaths`：先判 `this.capabilities.resolveMapFilePath === undefined`，未注入时直接返回（完全不改变既有宿主的行为）；否则按当前 `this.document` 取路径——有文档时调用 `this.capabilities.resolveMapFilePath(this.document.id)`，得到 `null` 或空串就当作「没有可见资源」，最后调用 `this.context.reportResourcePaths(...)`：有路径传单元素数组，没路径传空数组。JSDoc 写明「地图面板一次只显示一张图，因此集合是零个或一个元素；整份替换、空数组等于清空登记」。

    把 `MapPanel.reportVisiblePaths` 接到所有「当前显示的图真的变了」的入口，且只接这些入口：
    1. `MapPanel.openMap` 开始清空旧内容处（`this.document = undefined` 之后）：调用一次，上报空数组，覆盖「切图途中」和「新图加载失败」两种无图状态。
    2. `MapPanel.openMap` 成功处（`this.document = document` 与 `currentLayerId` 赋值之后）：调用一次，上报新图路径。
    3. `MapPanel.openMap` 的「文档不完整」提前返回分支与 `catch` 分支：各调用一次（此时 `document` 仍是 undefined，等价于上报空数组），保证加载失败不会留下旧登记。
    4. `MapPanel.createMap` 成功处（`this.document = document` 之后）：调用一次，上报新建地图的路径。新建地图不会走 `openMap`，所以必须单独接。

    **明确不接的入口（都不改变「当前显示哪张图」，或由外壳自行清理）：** `MapPanel.setMap`（它只转调 `openMap`，由上面的 1/2 覆盖）；`MapPanel.refreshOpenedMap`（重读同一标识，路径不变）；`MapPanel.applyExternalMapDocument` / `MapPanel.discardExternalChange`（外部变化重载同一标识，路径不变）；`MapPanel.addLayer`（同一张图加一层）；`MapPanel.undo` / `MapPanel.redo` 里的 `applyCellUndo` / `applyPropertyUndo`（同一张图）；`MapPanel.onSwitchIn`（内部只调 `refreshOpenedMap`）；`MapPanel.dispose`（外壳 `discardTab` 已经会 `forgetTabPath`，无需重复）。不做任何其他行为改动。

    在 `packages/apps/editor-dev/src/backend/mapFiles.ts` 的 `createMapCapabilities` 返回对象里补 `resolveMapFilePath: mapFilePath`，让开发宿主的「标识 ↔ 路径」互为反向（`mapFilePath` 已是第 370 行的既有函数，签名兼容；宿主只会传入合法标识）。不要改动 `.list.jsonc` 的读写、`resolveMapPath`、保存路径或任何其他地图能力。

    遵守项目风格：不加 `import type`、不加顶层副作用、不新增运行时依赖、不为能力调用使用 `?.`（先判 `undefined` 再直接调用）。
  </action>
  <verify>
    <automated>node -e "const cp=require('child_process');const cmds=['pnpm --filter @motajs/editor-impl exec vitest run src/map/__tests__/mapTabReuse.test.tsx','pnpm --filter @motajs/editor-impl typecheck','pnpm --filter @motajs/editor-dev typecheck','pnpm --filter @motajs/editor-impl test','node scripts/verify/coreBoundaries.js','node scripts/verify/coreImportType.js'];for(const c of cmds){console.log('>> '+c);const r=cp.spawnSync(c,{stdio:'inherit',shell:true});if(r.status!==0){console.error('FAILED: '+c);process.exit(1)}}console.log('GATES OK')"</automated>
    <fails_when>Task 1 的三条用例仍红；`editor-impl` 或 `editor-dev` 的 `typecheck` 非 0（例如能力方法没接线、`mapFilePath` 签名不兼容）；`pnpm --filter @motajs/editor-impl test` 全量出现任何失败（`map` 以外的既有用例回归）；`coreBoundaries.js` 或 `coreImportType.js` 非 0；或实现里对 `openMap` 以外的「同图重载」入口也做了上报（会造成无谓的登记抖动）。
    </fails_when>
  </verify>
  <done>三条回归用例转绿；`MapPanel.reportVisiblePaths` 只在 `openMap`（开始 / 成功 / 失败）与 `createMap`（成功）上报，且只在宿主注入 `resolveMapFilePath` 时生效；开发宿主提供 `resolveMapFilePath`；两条结构门禁（`coreBoundaries.js` / `coreImportType.js`）与两包 typecheck 全绿；除路径上报外无行为变化。</done>
</task>

</tasks>

<risks>
- **一个必须由用户先确认的新名字：** `IMapEditorCapabilities.resolveMapFilePath`。地图标识不是文件路径，而外壳是按文件路径登记与查重，现有能力只有单向的 `resolveMapPath`，所以不补一个反向解析就无法把「当前这张图的文件路径」报给外壳。这是本计划唯一的公开接口新增；若用户不接受这个名字，替代方案是把路径随 `IMapSummary` / `IMapPanelTarget` 的 `dataPath` 字段传入（复用已有字段名，但改动面更大、还要宿主逐条填摘要）。
- **未注入反向解析的宿主保持原样：** `reportVisiblePaths` 在 `resolveMapFilePath` 缺省时直接返回，因此老宿主不会因为本计划改变任何行为；代价是那些宿主仍保留 O-7 的错位（与今天一致）。开发宿主会注入，实际使用路径修好。
- **切图途中的短暂空登记：** `openMap` 一开始就上报空数组，加载完成后再上报新路径。两次上报之间若恰好有人从资源管理器打开旧地图，会走「复用重建」而不是「切前台」；这是有意的安全降级，不会丢地图。
- **不改保存时机：** `openMap` 换图前保存、`createMap` 新建前保存、`onSwitchOut` 保存都保持原样；本计划只在文档对象已经换掉之后追加一次纯内存的路径上报。
</risks>
