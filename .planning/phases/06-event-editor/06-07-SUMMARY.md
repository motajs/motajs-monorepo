---
phase: 06-event-editor
plan: 07
subsystem: ui
tags: [react, antd, blockly-alternative, tree, inline-params, js-popover]

# Dependency graph
requires:
  - phase: 06-event-editor
    provides: tracer block tree, neutral event model, block registry, event panel data layer
provides:
  - ten inline block parameter controls dispatched by BlockParamKind
  - row-level block rendering with fold, indent guides, empty-body placeholders
  - raw JS / comment popover that saves text only on confirm
  - structured / code / empty value slots
  - panel callbacks for value, point, asset, and placeholder search
  - component test covering rows, fold, chips, unknown fallback, empty tree, guards
affects: [06-08 drag, 06-09 search, 06-10 panel, 06-11 views, 06-13 styles]

actuals:
  tokens: 12508
  tasks: 3
  commits: 4
  plan_head_before: df8193b3

tech-stack:
  added: []
  patterns: [exhaustive const-enum switch, injected capability degradation, view-local fold set]

key-files:
  created:
    - packages/libs/editor-impl/src/event/components/BlockParam.tsx
    - packages/libs/editor-impl/src/event/components/BlockRow.tsx
    - packages/libs/editor-impl/src/event/components/BlockCodePopover.tsx
    - packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx
  modified:
    - packages/libs/editor-impl/src/event/components/BlockTree.tsx
    - packages/libs/editor-impl/src/event/components/EventPanelView.tsx
    - packages/libs/editor-impl/src/event/eventPanel.ts
    - packages/libs/editor-impl/src/event/components/index.ts
    - packages/libs/editor-impl/src/event/types.ts

key-decisions:
  - "BlockCodePopover created in Task 1 because BlockParam's Code/Json kinds import it and the task must typecheck atomically."
  - "IBlockRowProps/IBlockTreeProps gained optional schemas and events so nested value slots resolve schemas and EventRef shows author events."
  - "Value-slot Blocks render via a recursive SlotRowList in BlockRow to avoid a BlockRow/BlockTree import cycle."

patterns-established:
  - "Each param kind is its own control component; BlockParam's switch assigns to never so a missing kind fails tsc."
  - "Non-finite numbers are rejected in both UI (status=error, no submit) and model (setEventParam)."
  - "Capabilities are optional: missing point/asset/search renders a disabled button with a title, never a global fallback."

requirements-completed: [EVENT-01]

coverage:
  - id: D1
    description: "Ten inline parameter controls (bool, enum, number, text, code, point, asset, event ref, event-ref list, JSON)"
    requirement: EVENT-01
    verification:
      - kind: automated_ui
        ref: "packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx#布尔参数提交一次"
        status: pass
      - kind: automated_ui
        ref: "packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx#非有限数字不写入模型"
        status: pass
      - kind: other
        ref: "pnpm --filter @motajs/editor-impl typecheck"
        status: pass
    human_judgment: false
  - id: D2
    description: "Row rendering with fold, indentation guides, empty-body add-child placeholder"
    requirement: EVENT-01
    verification:
      - kind: automated_ui
        ref: "packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx#按深度渲染行与缩进"
        status: pass
      - kind: automated_ui
        ref: "packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx#折叠与展开切换子行并显示折叠数量"
        status: pass
    human_judgment: false
  - id: D3
    description: "Unknown block fallback keeps raw data and shows warning note plus JSON summary"
    requirement: EVENT-01
    verification:
      - kind: automated_ui
        ref: "packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx#未知块按原文只读兜底"
        status: pass
    human_judgment: false
  - id: D4
    description: "Raw JS / comment popover commits only on 确定; empty code chip shows 空代码"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "pnpm --filter @motajs/editor-impl typecheck"
        status: pass
    human_judgment: true
    rationale: "Confirm-only commit and Escape/Ctrl+Enter keys need a manual interaction check; no automated key-event test was added in this plan."
  - id: D5
    description: "EventPanel setValue/pickPoint/pickAsset/openSearch wired through EventPanelView into BlockTree"
    requirement: EVENT-01
    verification: []
    human_judgment: true
    rationale: "Panel-level callback wiring is exercised by later panel integration plans; this plan verifies compile and component-level rendering only."

duration: 20min
completed: 2026-11-15
status: complete
---

# Phase 6 Plan 07: Full Row-Block Editing Surface Summary

**Ten inline parameter controls, foldable row tree, raw-JS popover, and two-state value slots with safe unknown-block fallback**

## Performance

- **Duration:** ~20 min
- **Started:** 2026-11-15T06:36Z (approx)
- **Completed:** 2026-11-15T06:56:41Z
- **Tasks:** 3
- **Files modified:** 9

## Accomplishments

- `BlockParam` exhaustively dispatches all ten `BlockParamKind` controls; missing a case fails `tsc`.
- `BlockRow` renders rows, fold arrow, indentation guides, params, value slots, and unknown-block fallback with JSON summary.
- `BlockCodePopover` keeps raw JavaScript/comment text opaque and commits only on 确定.
- `BlockTree` becomes the single scroll container with view-local fold state, `已折叠 {n} 个子块`, empty tree CTA, and empty-body add-child placeholders.
- `EventPanel` now has `setValue`, `pickPoint`, `pickAsset`, and placeholder `openSearch`, wired through `EventPanelView`.
- `blockTree.test.tsx` covers rows/indent, fold, param chip, unknown block, empty tree, bool single submit, and non-finite number rejection.

## Task Commits

1. **Task 1: BlockParam + BlockRow** - `665b1a61` (feat)
2. **Task 2: full BlockTree** - `f0c7417d` (feat)
3. **Task 3: panel callbacks + tests** - `9475c679` (feat)
4. **Task 3 follow-up: thread author events** - `51f20f8e` (fix)

## Files Created/Modified

- `BlockParam.tsx` - ten parameter controls, capability downgrade, label fallback
- `BlockRow.tsx` - row, fold, guides, params, value slots, unknown fallback
- `BlockCodePopover.tsx` - raw JS textarea popover, confirm-only commit
- `BlockTree.tsx` - flattened-row rendering, fold set, empty states
- `EventPanelView.tsx` - forwards value/point/asset/search/events
- `eventPanel.ts` - `setValue`, `pickPoint`, `pickAsset`, `openSearch`
- `types.ts` - optional `schemas` / `events` on block row/tree props
- `index.ts` - component barrel exports
- `blockTree.test.tsx` - component behavior tests

## Decisions Made

- `BlockCodePopover` was created in Task 1 so `BlockParam` compiles atomically; Task 2 then wired it into value slots.
- Nested structured value-slot rows are rendered by a recursive `SlotRowList` inside `BlockRow`, avoiding a `BlockRow` ↔ `BlockTree` import cycle.
- `schemas` and `events` were added as optional props because Plan 02's prop registry lacked them, yet nested slots and EventRef need them.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Created BlockCodePopover in Task 1**
- **Found during:** Task 1 (`BlockParam` Code/Json kinds)
- **Issue:** `BlockParam` must import and render `BlockCodePopover`, but the file was scheduled for Task 2; Task 1 could not typecheck.
- **Fix:** Implemented the full popover contract in Task 1; Task 2 reused it for value slots.
- **Files modified:** `BlockCodePopover.tsx`, `BlockParam.tsx`
- **Committed in:** `665b1a61`

**2. [Rule 3 - Blocking] Added optional `schemas` to block row props**
- **Found during:** Task 2 (structured value slots)
- **Issue:** `IBlockRowProps` had no schema snapshot, so nested `Blocks` slots could only render unknown blocks.
- **Fix:** Added `schemas?: readonly IEventBlockSchema[]` to `IBlockRowProps`; `BlockTree` passes its snapshot.
- **Files modified:** `types.ts`, `BlockRow.tsx`, `BlockTree.tsx`
- **Committed in:** `665b1a61` / `f0c7417d`

**3. [Rule 2 - Missing Critical] Threaded author event list into EventRef params**
- **Found during:** Task 3 (panel wiring)
- **Issue:** `EventRef`/`EventRefList` always rendered the disabled「没有可插入的事件。」state because no event list reached `BlockParam`.
- **Fix:** Added optional `events` to `IBlockTreeProps`/`IBlockRowProps`, passed `state.events` from `EventPanelView` through `BlockTree` and `BlockRow`.
- **Files modified:** `types.ts`, `BlockTree.tsx`, `BlockRow.tsx`, `EventPanelView.tsx`
- **Committed in:** `51f20f8e`

**4. [Process] Value slots and full BlockTree landed in earlier task commits**
- **Found during:** Task 1 / Task 2 sequencing
- **Issue:** `BlockRow` naturally renders value slots and `BlockTree` was rewritten alongside it, so the Task 1/2 commit boundaries shifted from the plan.
- **Fix:** Committed value slots with Task 1 and the full tree with Task 2; Task 3 added panel wiring and tests. All work is present and atomic per commit.
- **Impact:** No functional gap; per-task commit boundaries differ from the plan text.

---

**Total deviations:** 3 auto-fixed (2 blocking, 1 missing critical) + 1 process note
**Impact on plan:** All deviations were necessary for atomic compilation or required behavior; no scope creep.

## Issues Encountered

- The neutral model's path scheme only traverses `bodies`, not `values`. Nested structured value-slot rows therefore use relative paths and are not yet addressable by `setEventParam`/`setEventValue`; later plans should extend flattening/path resolution if nested slot editing is required.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Ready for Plan 08 (drag reorder) to add pointer handling to `BlockRow`'s drag handle placeholder.
- Plan 09 (search) can replace the placeholder `EventPanel.openSearch` and wire `选择积木`/`添加积木`/`添加子块`.
- Plan 13 should style `eevent-tree`, chips, guides, dashed empty slots, and fold arrows.

---
*Phase: 06-event-editor*
*Completed: 2026-11-15*

## Self-Check: PASSED

All created files and task commits were verified on disk.
