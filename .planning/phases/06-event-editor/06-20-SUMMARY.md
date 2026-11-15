---
phase: 06-event-editor
plan: 20
subsystem: event-editor
tags: [event, block-search, insert-anchor, value-slot]

# Dependency graph
requires:
  - phase: 06-event-editor
    provides: block search popover, three insert anchors, and value-slot child rendering from plans 09 / 17 / 18
provides:
  - "Search insert lands in the body or value slot the user actually clicked (WR-03)"
  - "Empty-body add buttons carry unique test ids (event-block-add-child-{path}-{bodyId})"
  - "Value-slot child reinsert from the view-bar search returns to the same slot"
affects: [06-event-editor, event-editor follow-up phases]

actuals:
  tokens: 2700
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Anchor carries the concrete container id (bodyId / slotId); the resolver validates it exists and only then falls back to the old first-empty heuristic"

key-files:
  created: []
  modified:
    - packages/libs/editor-impl/src/event/model/search.ts
    - packages/libs/editor-impl/src/event/components/BlockRow.tsx
    - packages/libs/editor-impl/src/event/eventPanel.ts
    - packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx

key-decisions:
  - "resolveEventInsertAnchor takes optional bodyId / slotId after targetPath so every existing call site keeps compiling and keeps the old fallback."
  - "An anchor id is only honoured when it exists in the target node (Object key membership); missing or stale ids fall back to first-empty body / slot."
  - "AfterRow on a value-slot child returns { bodyId: null, slotId, index: slot length } instead of null, so search insert is no longer a silent no-op."
  - "The row tail + carries the last non-empty body id; empty-body buttons already carried their own body id and test id since plan 18."

requirements-completed: [EVENT-01]

coverage:
  - id: D1
    description: "With control.if then and else both empty, clicking the then add-child button inserts into then and leaves else empty (and symmetrically for else)."
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx#then 与 else 都为空时点 then 下的按钮插入 then"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx#then 与 else 都为空时点 else 下的按钮插入 else"
        status: pass
    human_judgment: false
  - id: D2
    description: "Two empty bodies expose distinct add-child containers with test ids event-block-add-child-0-then / -0-else."
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx#两个空 body 的添加按钮 test id 互不相同"
        status: pass
    human_judgment: false
  - id: D3
    description: "Selecting a value-slot child and inserting from the view-bar search appends into that same value slot instead of doing nothing."
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx#选中值槽子块后从视图条搜索插入回同一槽"
        status: pass
    human_judgment: false

duration: 14min
completed: 2026-11-16
status: complete
---

# Phase 6 Plan 20: Search Insert Hits the Clicked Body / Value Slot Summary

**Block search insertion now lands in the body or value slot the user clicked, instead of guessing the first empty container — closing WR-03.**

## Performance

- **Duration:** ~14 min
- **Started:** 2026-11-16T00:31:00+08:00
- **Completed:** 2026-11-16T00:45:00+08:00
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- The insert anchor now carries the concrete container: empty-body add buttons pass `bodyId`, the row tail `+` passes the last non-empty body id, and the value-slot 「选择积木」 passes `slotId` (plan 18 had already added `bodyId` / `slotId` to the type and the empty-body buttons).
- `resolveEventInsertAnchor` accepts optional `bodyId` / `slotId` after `targetPath`; it honours them only when they exist in the target node and otherwise keeps the previous 「first empty body / first empty slot → last body / first slot」 behaviour, so no call site regressed.
- New `findSlotIdOfChild` lets an `AfterRow` anchor on a value-slot child resolve to that slot; previously it returned `null` and 「搜索积木」 silently did nothing.
- `EventPanel.insertBlock` forwards `anchor.bodyId` / `anchor.slotId`; the insert branches themselves were not touched.

## Task Commits

Each task was committed atomically:

1. **Task 1: failing search insert anchor cases** - `246b10e7` (test)
2. **Task 2: insert search results into the clicked body or value slot** - `fd9b9c13` (fix)

**Plan metadata:** committed with the SUMMARY (docs: complete plan)

## Files Created/Modified

- `packages/libs/editor-impl/src/event/model/search.ts` - new `findSlotIdOfChild`; `resolveEventInsertAnchor` gained `bodyId` / `slotId` parameters with validated preference and the value-slot `AfterRow` branch.
- `packages/libs/editor-impl/src/event/components/BlockRow.tsx` - `filledBodies` / `tailBodyId`; the tail `+` anchor now carries a real body id.
- `packages/libs/editor-impl/src/event/eventPanel.ts` - `insertBlock` forwards `anchor.bodyId` / `anchor.slotId`.
- `packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx` - four new cases (then insert, else insert, distinct test ids, value-slot child reinsert).

## Decisions Made

- Optional parameters instead of a new object parameter: keeps the existing eight pure-function call sites (and their assertions) source-compatible, which the plan explicitly asked for.
- Anchor ids are trusted only after an existence check on the target node (`bodyIds.includes` / `slotIds.includes`), matching threat T-06-20-01; an unknown id silently degrades to the old heuristic rather than writing into a wrong container.
- `AfterRow` on a value-slot child returns `index = slot length` (the panel appends) so the returned location reads as "end of that slot".
- The tail `+` stays guarded by `showTailAdd && tailBodyId !== null`, so the id can never be `undefined` at the click site.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The plan's "click the else button" case could not fail before the fix**
- **Found during:** Task 1 (RED run)
- **Issue:** `normalizeNeutralEvent` stores body keys sorted (`Object.keys(input).sort()`), so the pre-fix heuristic's "first empty body" is `else`, while `BlockRow` renders the empty-body buttons in schema order (`then` first). Clicking the *second* (else) button therefore already landed in `else`, so the case passed without any fix and did not reproduce WR-03.
- **Fix:** Split it into two cases in the same suite — click the `then` button (fails before the fix: block landed in `else`) and click the `else` button (guards the other direction). The `then` case is the real RED reproduction.
- **Files modified:** `blockSearch.test.tsx`
- **Verification:** RED run showed `expected [] to have a length of 1` on `bodies.then`; both cases pass after the fix.
- **Committed in:** `246b10e7`

**2. [Rule 3 - Blocking] The value-slot case failed with a fixture error instead of an assertion**
- **Found during:** Task 1 (RED run)
- **Issue:** Because the pre-fix path was a no-op, `save()` never wrote, so `port.read(...).data` still held the initial object and `JSON.parse(String(data))` threw `SyntaxError: "[object Object]" is not valid JSON` — a fixture/type error, which the task's `fails_when` explicitly excludes.
- **Fix:** Assert the rendered row `event-block-row-0#value.1` exists before saving, so the pre-fix failure is a plain assertion (`expected null not to be null`).
- **Files modified:** `blockSearch.test.tsx`
- **Verification:** RED run failed with that assertion; green after the fix.
- **Committed in:** `246b10e7`

**3. [Rule 2 - Missing Critical] Prettier violation in `eventPanel.ts` closed while editing the file**
- **Found during:** Task 2 (`prettier --check` on the touched files)
- **Issue:** `pnpm exec prettier --check` flagged `eventPanel.ts` and `search.ts`. The `eventPanel.ts` finding is the `deleteBlock` guard line that plan 19 recorded as a deferred pre-existing lint finding; `search.ts` was flagged because of my own new return block.
- **Fix:** Ran `prettier --write` on both files, which normalised the `deleteBlock` guard and my new return block. Formatting only; no behaviour change.
- **Files modified:** `search.ts`, `eventPanel.ts`
- **Verification:** `prettier --check` on all four touched files now passes; ESLint on the same four files exits 0.
- **Committed in:** `fd9b9c13`

### Clarifications

- The plan's Task 1 asked for exactly three cases; the suite now has four because the else-direction case alone could not fail (deviation 1). All four are in the same `真实面板插入` group and cover the plan's must-have truths.
- `slotLength` in the `AfterRow` slot branch is defensive: the row was found inside that slot, so the slot must be a `Blocks` slot; the fallback `0` never triggers in practice.

---

**Total deviations:** 3 auto-fixed (1 bug, 1 blocking, 1 missing critical)
**Impact on plan:** No scope creep. Two deviations were needed to make the RED phase genuinely red; the third is a formatting-only fix that also clears the deferred finding from plan 19.

## Issues Encountered

- The alphabetical body-key normalisation is what hid WR-03 behind a coincidentally-correct else insert; this is why the fix must compare ids rather than rely on iteration order.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- WR-03 is closed: all three search insert anchors resolve to the clicked container, and the fallback heuristic still covers anchor-less callers.
- Remaining review items for this phase (WR-04/05/06, CR-01/02 etc.) are handled by other gap plans.

## Verification Evidence

- `pnpm --filter @motajs/editor-impl exec vitest run src/event/__tests__/blockSearch.test.tsx` → 42 passed.
- `pnpm --filter @motajs/editor-impl exec vitest run src/event` → 15 files / 246 tests passed.
- `pnpm --filter @motajs/editor-impl typecheck` → exit 0 (`tsc -b`).
- `node scripts/verify/coreModuleState.js` → exit 0, all assertions passed.
- `pnpm exec eslint` on the four touched files → exit 0.
- `pnpm exec prettier --check` on the four touched files → all matched files use Prettier code style.

---
*Phase: 06-event-editor*
*Completed: 2026-11-16*

## Self-Check: PASSED

- FOUND: `packages/libs/editor-impl/src/event/model/search.ts`
- FOUND: `packages/libs/editor-impl/src/event/components/BlockRow.tsx`
- FOUND: `packages/libs/editor-impl/src/event/eventPanel.ts`
- FOUND: `packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx`
- FOUND: `.planning/phases/06-event-editor/06-20-SUMMARY.md`
- FOUND: `246b10e7`, `fd9b9c13`
