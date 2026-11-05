---
quick_id: 261105-m2x
slug: 40px-41px
date: 2026-11-05
status: complete
subsystem: editor-impl / map panel
tags: [map-panel, rail-bar, available-width, layout, 40px]
key-files:
  created: []
  modified:
    - packages/libs/editor-impl/src/map/components/MapPanelView.tsx
    - packages/libs/editor-impl/src/map/__tests__/mapView.layout.test.tsx
    - packages/libs/editor-impl/src/map/__tests__/mapView.rail.test.tsx
key-decisions:
  - "RAIL_BAR_WIDTH stays a non-exported module constant in MapPanelView.tsx, so no new public name needs user confirmation."
  - "Tests read the bar width from map.css via ?inline instead of copying 40, so a CSS/constant drift turns the regression red."
  - "Collapsed now subtracts only the bar (the content panel unmounts but the bar remains); narrow still subtracts nothing."
commits:
  - 005dea8 test(261105-m2x): include the 40px rail bar in width expectations
  - 4e66c1c fix(261105-m2x): subtract the 40px rail bar from canvas width
plan_head_before: eaa1770a23d4f721699c1d43a74b46b158ce8b5a
actuals:
  tokens: 4200
  tasks: 2
  commits: 2
duration: ~20 min
completed: 2026-11-05
---

# Quick 261105: 左侧栏 40px 图标条补进地图区可用宽度

**地图区可用宽度不再漏掉左侧栏那条 40px 图标条：展开时扣「图标条 + 内容面板 + 1px 边框」，折叠时只扣图标条，窄布局不扣；地图不再被挤出面板、右边不再被裁掉。**

## Accomplishments

- 在 `MapPanelView.tsx` 模块级新增**不导出**常量 `RAIL_BAR_WIDTH = 40`，JSDoc 写明它与 `map.css` 的 `.emap-rail-bar` 同源。
- 偏移改为三态：`narrow ? 0 : RAIL_BAR_WIDTH + (railCollapsed ? 0 : railWidth + 1)`；偏移表达式里没有第二个裸 40。
- `mapView.layout.test.tsx` 新增 `readRailBarWidth()`，从 `map.css?inline` 解析图标条宽度；四条既有宽度用例统一改口径（1200 → 403、2000 → 1203，600 / 300 结果不变）。
- 新增两条回归用例：展开态「图标条 + 地图区 + 素材区恰好铺满 1200」，折叠态「地图区正好比整列窄 40px」。
- `mapView.rail.test.tsx` 的展开 / 折叠用例改名为 `展开时扣除图标条与面板、折叠时只扣图标条` 并改期望，新增窄布局守护用例（`is-narrow` 且素材区无内联宽度）。
- 两条文件先红（实际 443 / 764，期望 403 / 724），修复后全绿；`src/map` 全量 42 文件 / 717 测试通过。

## Task Commits

1. **Task 1: 把宽度期望与 40px 回归用例改为三态新口径（先红）** — `005dea8` (test)
2. **Task 2: 在偏移公式里补上 40px 图标条，三态只写一处常量** — `4e66c1c` (fix)

## Red Evidence (before the fix, commit `005dea8`)

Task 1's exact verify command printed `RED OK`, and the failure diff was the expected 40px shift, not a compile / load error:

```
Tests  5 failed | 60 passed (65)
FAIL  面板实测宽度 1200 扣除侧栏后右栏 403        expected '443px' to be '403px'
FAIL  面板实测宽度 2000 扣除侧栏后右栏 1203       expected '1243px' to be '1203px'
FAIL  展开侧栏时画布区不超出可用宽度（含 40px 图标条）  expected '443px' to be '403px'
FAIL  折叠侧栏时只扣 40px 图标条                 expected '764px' to be '724px'
FAIL  展开时扣除图标条与面板、折叠时只扣图标条      expected '443px' to be '403px'
```

## Verify Outputs (after the fix, commit `4e66c1c`)

Plan's exact Task 2 command ended with `GREEN OK`; per-command results:

```
>> pnpm --filter @motajs/editor-impl exec vitest run src/map/__tests__/mapView.layout.test.tsx src/map/__tests__/mapView.rail.test.tsx
   Test Files  2 passed (2)
        Tests  65 passed (65)          exit 0

>> pnpm --filter @motajs/editor-impl exec vitest run src/map
   Test Files  42 passed (42)
        Tests  717 passed (717)        exit 0

>> pnpm --filter @motajs/editor-impl typecheck          exit 0
>> pnpm --filter @motajs/editor-dev typecheck           exit 0

>> pnpm exec prettier --check <three changed files>
   All matched files use Prettier code style!        exit 0
```

Layout numbers confirmed by the assertions: expanded 1200 − (40 + 320 + 1) = 839 → palette 403; collapsed 1200 − 40 = 1160 → palette 724.

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

- `pnpm exec eslint` on the three changed files reports pre-existing errors only (unused `EditorCore` import and `document.*` accesses in `mapView.rail.test.tsx`, plus `@stylistic/multiline-ternary` on the untouched `railContent` ternary in `MapPanelView.tsx`). All sit on lines this plan did not modify; left untouched per the scope boundary. No new lint finding comes from the added lines.
- jsdom prints its usual `getComputedStyle` / canvas `getContext` "Not implemented" noise during the map suite; it is pre-existing and the run still exits 0.

## State Files

`STATE.md`, `ROADMAP.md`, `REQUIREMENTS.md` and every `PLAN.md` were **not** modified, per the execution contract.

---

*Quick task: 261105-m2x-40px-41px*
*Completed: 2026-11-05*

## Self-Check: PASSED

- SUMMARY.md exists on disk.
- Commits `005dea8`, `4e66c1c` exist in history.
- Changed files are committed; only the environment-owned `.gsd/dispatch-isolation-sentinel.json` remains modified.
