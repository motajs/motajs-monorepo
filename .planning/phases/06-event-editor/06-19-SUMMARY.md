---
phase: 06-event-editor
plan: 19
subsystem: event-editor
tags: [event, neutral-text, trigger-guard, internal-events]

# Dependency graph
requires:
  - phase: 06-event-editor
    provides: neutral text apply/revert, dual view, save path, and internal event prefix handling from plans 11-18
provides:
  - "@internal event triggers stay immutable when neutral text is applied or an internal event is saved"
affects: [06-event-editor, event-editor follow-up phases]

actuals:
  tokens: 1952
  tasks: 2
  commits: 3

tech-stack:
  added: []
  patterns:
    - "Guard a rewritten field at the single text-apply chokepoint and again at the save chokepoint"

key-files:
  created: []
  modified:
    - packages/libs/editor-impl/src/event/eventPanel.ts
    - packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx

key-decisions:
  - "Internal detection uses only EVENT_INTERNAL_ID_PREFIX via EventPanel.isInternalEvent; no model field added."
  - "applyTextDraftCore returns a private result object so applyTextDraft can keep the guard notice instead of overwriting it with '已应用到积木'."
  - "Save-guard notice follows the plan's regression assertion (内部事件触发器不可修改，已拒绝保存)."

requirements-completed: [EVENT-01]

coverage:
  - id: D1
    description: "Applying neutral text on an @internal event keeps the original trigger, notices the rejection, and leaves the draft/baseline consistent (also when switching straight to the real view)."
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx#应用内部事件文本时保留原触发器并提示不可修改"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx#切到真实格式时保留内部事件原触发器"
        status: pass
    human_judgment: false
  - id: D2
    description: "Saving can never write a trigger that differs from the baseline for an @internal event; the port record keeps the original trigger."
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx#保存后端口记录触发器不变"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx#保存守卫直接拒绝被改写的内部触发器"
        status: pass
    human_judgment: false

duration: 10min
completed: 2026-11-16
status: complete
---

# Phase 6 Plan 19: Internal Event Trigger Guard Summary

**`@internal` event triggers now stay immutable through neutral-text apply, view switching, and save, closing CR-03.**

## Performance

- **Duration:** ~10 min
- **Started:** 2026-11-16T00:19:00+08:00
- **Completed:** 2026-11-16T00:28:30+08:00
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments

- `applyTextDraftCore` now replaces a parsed trigger with the current trigger for `@internal` events, publishes 「内部事件触发器不可修改，已按原触发器应用。」, and re-serializes `textBaseline` / `textDraft` / `rows` / `trigger` / `dirty` from the corrected tree so no rejected trigger remains in the draft.
- `save()` gained a second guard: an internal event whose tree trigger differs from the baseline is refused with 「内部事件触发器不可修改，已拒绝保存。」 and returns `false` without touching the port.
- Four regression cases cover apply, neutral→real switch, save-after-apply, and the direct save guard; the RED run failed case 1 with `trigger === 'on-leave'` before the fix.

## Task Commits

Each task was committed atomically:

1. **Task 1: failing internal event trigger guard cases** - `1ae25275` (test)
2. **Task 1 follow-up: wire direct save-guard case through the store** - `8e09019d` (test)
3. **Task 2: keep internal event triggers immutable in text apply and save** - `a8abee94` (fix)

**Plan metadata:** committed with the SUMMARY (docs: complete plan)

_Note: TDD task produced a RED test commit, a small test-harness fix commit, then the implementation commit._

## Files Created/Modified

- `packages/libs/editor-impl/src/event/eventPanel.ts` - internal trigger guard in `applyTextDraftCore`, `isInternalEvent` helper, save-time trigger guard, notice constants, and a private `ITextApplyResult`.
- `packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx` - `内部事件触发器守卫` suite with the four CR-03 cases plus `triggerChangedDraft` helper.

## Decisions Made

- Used only `EVENT_INTERNAL_ID_PREFIX` (via `EventPanel.isInternalEvent`) for internal detection; no model field and no host data.
- Changed `applyTextDraftCore` to return a private `ITextApplyResult` (`ok`, `triggerRejected`) so the apply path can preserve the guard notice while `save()` and `setViewMode()` only read `.ok`.
- Did not add unconditional `validateEventTrigger`; IN-02 stays out of scope, so stored empty triggers are unaffected.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Test wired a non-existent `textDraft` panel field**
- **Found during:** Task 2 typecheck (`tsc -b`)
- **Issue:** The plan's direct save-guard case assigned `harness.panel['textDraft']`, but `textDraft` lives on `store.state`, not `EventPanel`; typecheck failed with TS7053.
- **Fix:** Published the draft through `harness.panel['publish']({ textDraft })` and kept `textBaseline` as the real private field.
- **Files modified:** `eventPanelText.test.tsx`
- **Verification:** typecheck passes; all four guard cases pass.
- **Committed in:** `8e09019d`

### Clarifications

- The plan's prose used 「内部事件的触发器不可修改，已拒绝保存。」 while its regression assertion used 「内部事件触发器不可修改，已拒绝保存」. The implementation follows the assertion text so the test and message are consistent.
- `applyTextDraftCore` return type changed from `boolean` to a private `ITextApplyResult`; this is an implementation detail needed to keep the guard notice and is not a public API change.

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** No scope creep; the guard behaves exactly as specified.

## Issues Encountered

None beyond the test-field wiring caught by typecheck.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- CR-03 is closed; internal event triggers are immutable on every editor path.
- One pre-existing lint finding remains in `eventPanel.ts` (`deleteBlock`), outside this plan's changed lines; left untouched per scope boundary. Recorded here as deferred.

## Verification Evidence

- `pnpm --filter @motajs/editor-impl exec vitest run src/event/__tests__/eventPanelText.test.tsx` — 21 passed.
- `pnpm --filter @motajs/editor-impl typecheck` — passed (`tsc -b`).
- `node scripts/verify/coreModuleState.js` — all assertions passed.
- ESLint on `eventPanelText.test.tsx` — clean.

---
*Phase: 06-event-editor*
*Completed: 2026-11-16*

## Self-Check: PASSED

- FOUND: `packages/libs/editor-impl/src/event/eventPanel.ts`
- FOUND: `packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx`
- FOUND: `.planning/phases/06-event-editor/06-19-SUMMARY.md`
- FOUND: `1ae25275`, `8e09019d`, `a8abee94`
