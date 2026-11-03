---
quick_id: 261103-kxo
slug: map-path-reporting
date: 2026-11-03
status: complete
subsystem: editor-impl / map panel
tags: [reportResourcePaths, tab-paths, map-panel, O-7]
key-files:
  created: []
  modified:
    - packages/libs/editor-impl/src/map/types.ts
    - packages/libs/editor-impl/src/map/mapPanel.ts
    - packages/libs/editor-impl/src/map/__tests__/mapTabReuse.test.tsx
    - packages/apps/editor-dev/src/backend/mapFiles.ts
key-decisions:
  - "Reuse the shipped reporting path: IMapEditorCapabilities.resolveMapFilePath is optional and the panel returns early when it is absent, so existing hosts keep today's behaviour."
  - "Report an empty set on switch start / invalid document / failure instead of guessing a path, so a failed switch cannot leave a stale registration."
commits:
  - 5ff8574 test(quick): declare map file path lookup and add three red cases
  - ef1c6c7 test(quick): cover hosts without reverse map path lookup
  - 5f6fdf5 fix(map): report the visible map path whenever the map changes
duration: ~35 min
completed: 2026-11-03
---

# Quick 261103: 地图面板换图后自报当前地图路径

**地图面板换图 / 新建地图后把「当前显示的那张图」整份报给外壳，旧地图路径随之释放，O-7 的「点旧地图却停在新地图标签、旧地图再也打不开」被消除。**

## Accomplishments

- 新增可选能力 `IMapEditorCapabilities.resolveMapFilePath(mapId)`，是现有 `resolveMapPath` 的反向；JSDoc 写清路径格式、`null` 语义与「先判 `undefined` 再直接调用」的约定。
- 新增私有方法 `MapPanel.reportVisiblePaths`，整份替换（一张图一个元素，什么都没加载 / 解析不到就是空数组），宿主未注入时直接返回。
- 只在四个真正换图的点调用：`MapPanel.openMap` 的开始清空处、成功处、文档不完整提前返回、`catch`；以及 `MapPanel.createMap` 成功处。同图重载 / 外部变更 / 加层 / 撤销重做 / 切出 / 释放均未改动。
- 开发宿主 `createMapCapabilities` 补上 `resolveMapFilePath: mapFilePath`，与 `resolveMapPath` 互为反向。
- 三条回归用例先红后绿；另加一条「宿主未注入反向解析」的降级用例。

## Task Commits

1. **Task 1: 声明反向解析能力并写出三条先红的回归测试** — `5ff8574` (test)
2. **Task 2（测试补充）: 覆盖未注入反向解析的宿主** — `ef1c6c7` (test)
3. **Task 2: 面板换图 / 新建后自报路径，开发宿主实现反向解析** — `5f6fdf5` (fix)

## Red Evidence (before the fix)

`pnpm --filter @motajs/editor-impl exec vitest run src/map/__tests__/mapTabReuse.test.tsx` at commit `5ff8574`:

```
Tests  3 failed | 3 passed (6)
FAIL  换图后从资源管理器打开旧地图会重建旧地图  expected [...] to have a length of 2 but got 1
FAIL  换图后打开当前地图只聚焦本标签            expected [...] to have a length of 1 but got 2
FAIL  换图失败后本标签的路径登记为空            expected 1 to be +0
```

All three failed because the panel never updated the shell registration, not because of a compile / module error.

## Verify Outputs (after the fix, commit `5f6fdf5`)

Plan's exact Task 2 command ended with:

```
>> pnpm --filter @motajs/editor-impl exec vitest run src/map/__tests__/mapTabReuse.test.tsx
   Test Files  1 passed (1)
        Tests  7 passed (7)
>> pnpm --filter @motajs/editor-impl typecheck        (exit 0)
>> pnpm --filter @motajs/editor-dev typecheck         (exit 0)
>> pnpm --filter @motajs/editor-impl test
   Test Files  103 passed (103)
        Tests  1197 passed (1197)
>> node scripts/verify/coreBoundaries.js              (exit 0)
>> node scripts/verify/coreImportType.js              (exit 0)
GATES OK
```

Additionally, per the execution rules: `pnpm --filter @motajs/editor-dev test` → `13 passed (13)`, `111 passed (111)`.

## Deviations from Plan

**1. [Rule 1 - Bug] Test read `system.shellSystem['tabPaths']` failed typecheck (TS7053)**
- **Found during:** Task 2 verification (editor-impl typecheck).
- **Issue:** `system.shellSystem` is typed `IShellSystem`, which does not declare the private `tabPaths` field, so string-index access is an implicit `any` error.
- **Fix:** Read it through `Reflect.get` into an explicitly typed `Map<string, ReadonlySet<string>>` local (the project already uses `Reflect` to reach shell internals in `shellTabReuse.test.ts`).
- **Files modified:** `packages/libs/editor-impl/src/map/__tests__/mapTabReuse.test.tsx`
- **Verification:** `pnpm --filter @motajs/editor-impl typecheck` exit 0.
- **Committed in:** `ef1c6c7`

**2. [Rule 2 - Missing Critical] Added the graceful-degradation test**
- **Found during:** Task 2, per the execution contract's requirement to cover hosts without `resolveMapFilePath`.
- **Issue:** The plan's three cases all inject the new capability; nothing pinned the "absent capability → no report, no crash" branch.
- **Fix:** Added a fourth case that deletes `resolveMapFilePath`, switches maps, and asserts the document still switches while the registration keeps its opening value.
- **Files modified:** `packages/libs/editor-impl/src/map/__tests__/mapTabReuse.test.tsx`
- **Verification:** included in the 7/7 passing run.
- **Committed in:** `ef1c6c7`

**3. [Process] Accidentally corrupted the test file's UTF-8 during an edit; restored and re-applied**
- **Found during:** Task 2 verification.
- **Issue:** A PowerShell `Get-Content`/`Set-Content` roundtrip decoded the UTF-8 file as ANSI (and added a BOM), mojibaking every Chinese comment/string.
- **Fix:** Restored the file from the Task 1 commit with `git checkout -- <file>` and re-applied the two edits with the edit tool; verified the file starts with `imp` (no BOM) and LF endings.
- **Impact:** No behavioural effect; the final diff is 32 insertions / 1 deletion in the test file.
- **Committed in:** recovered content is `ef1c6c7`.

## Issues Encountered

None affecting behaviour. The `mapView.canvas` known flake did not appear in this run.

## Excluded Entry Points (verified untouched)

`MapPanel.setMap` (delegates to `openMap`), `MapPanel.refreshOpenedMap`, `MapPanel.applyExternalMapDocument`, `MapPanel.discardExternalChange`, `MapPanel.addLayer`, `MapPanel.undo` / `MapPanel.redo`, `MapPanel.onSwitchIn`, `MapPanel.dispose`, `MapPanel.handleMapFileChange` — all unchanged, because none of them changes which map is displayed.

## State Files

`STATE.md`, `ROADMAP.md`, `REQUIREMENTS.md`, `PROJECT.md` and every `PLAN.md` were **not** modified, per the execution contract.

---

*Quick task: 261103-map-path-reporting*
*Completed: 2026-11-03*

## Self-Check: PASSED

- SUMMARY.md exists on disk.
- Commits `5ff8574`, `ef1c6c7`, `5f6fdf5` exist in history.
- No test or source file left uncommitted (only the environment-owned `.gsd/dispatch-isolation-sentinel.json` remains modified).
