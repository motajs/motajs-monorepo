---
phase: 06-event-editor
plan: 21
subsystem: event-editor
tags: [event, toolbar, keyboard, copywriting, gap-closure]

# Dependency graph
requires:
  - phase: 06-event-editor
    provides: textError on the panel view state (plan 15), internal-trigger guard (plan 19), search insert anchors (plan 20)
provides:
  - "Save button reports four disable reasons including the illegal neutral text draft (WR-13)"
  - "Event list keyboard navigation: ArrowUp / ArrowDown / Delete / Enter over the ordered event ids"
  - "Empty-state and event-load error copy match the Copywriting Contract exactly"
affects: [06-event-editor, event-editor follow-up phases]

actuals:
  tokens: 4214
  tasks: 3
  commits: 3
  plan_head_before: 855213a5f3512dd8cc44ec98231d46eb2112589a

tech-stack:
  added: []
  patterns:
    - "List selection stays the single current event id; keyboard handlers derive order from the rendered grouping instead of introducing a second selection store"
    - "Keyboard handling is delegated on the list container, with row-level Enter kept and container-level Enter guarded by target === currentTarget"

key-files:
  created: []
  modified:
    - packages/libs/editor-impl/src/event/components/EventToolbar.tsx
    - packages/libs/editor-impl/src/event/components/EventEditorView.tsx
    - packages/libs/editor-impl/src/event/components/EventList.tsx
    - packages/libs/editor-impl/src/event/components/EventListItem.tsx
    - packages/libs/editor-impl/src/event/eventPanel.ts
    - packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx

key-decisions:
  - "resolveSaveDisabledReason takes hasInvalidTextDraft after dirty and before the no-dirty check, so the title is the illegal-draft sentence whenever textError is present."
  - "hasInvalidTextDraft is Boolean(props.textError); textError is only set by a failed apply on the current draft and cleared on any draft change, so no extra dirty comparison is needed."
  - "collectEventIds mirrors the rendered order (custom first, internal after) and resolveAdjacentEventId returns null for out-of-range or unknown ids, so keyboard navigation cannot jump to an invisible row."
  - "Delete is rejected in the list for ids starting with the internal prefix, before onRequestDelete is called (T-06-21-01); the panel keeps its existing second gate."
  - "Container-level Enter only acts when event.target === event.currentTarget, so row-level Enter does not double-fire and arrow-move + Enter is not a dead key."
  - "stripEventLoadErrorPrefix removes only the leading 事件读取失败： and keeps the rest, so the notice line stays complete and the error block does not repeat its own heading."

requirements-completed: [EVENT-01]

coverage:
  - id: D1
    description: "Save is disabled with title 结构文本存在未应用且非法的修改。 when the neutral draft has an unapplied parse error, and remains enabled for a dirty draft without errors."
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#非法文本草稿时禁用保存并给出原因"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#无文本错误时脏改动可保存"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#无脏改动时禁用保存并给出原因"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#保存中禁用保存并显示正在保存"
        status: pass
    human_judgment: false
  - id: D2
    description: "The event list handles ArrowUp / ArrowDown / Delete / Enter; Enter on the container opens the current id, Delete on an internal event is a no-op, and aria-activedescendant points at the current row."
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#列表键盘 ↓ 打开下一个事件"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#列表键盘 ↑ 打开上一个事件"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#列表键盘 Delete 删除作者事件"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#列表键盘 Delete 对内部事件无动作"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#列表键盘 Enter 打开当前事件"
        status: pass
    human_judgment: false
  - id: D3
    description: "The unselected empty state body reads exactly 在左侧选择一个事件，或点击上方的 + 创建。"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#未选择事件时显示契约空态正文"
        status: pass
    human_judgment: false
  - id: D4
    description: "On a body read failure the error reason drops the 事件读取失败： prefix and ends with 。请稍后重试，或选择其他事件。; the notice line keeps the full sentence."
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#读取失败时错误原因去掉标题前缀并保留重试后缀"
        status: pass
    human_judgment: false

duration: 5h29min
completed: 2026-11-16
status: complete
---

# Phase 6 Plan 21: Save Disable, List Keyboard, and Copywriting Align Summary

**The event toolbar now disables save on an illegal neutral text draft, the event list is fully keyboard operable, and the empty-state / read-failure copy matches the UI-SPEC contract — closing WR-13.**

## Performance

- **Duration:** ~5h29m wall clock (started 2026-11-16T00:50+08:00, completed 2026-11-16T14:20+08:00)
- **Tasks:** 3
- **Files modified:** 6
- **Commits:** 3 (plus the metadata commit carrying this SUMMARY)

## Accomplishments

- `resolveSaveDisabledReason(saving, dirty, hasInvalidTextDraft)` reports, in order, 「正在保存，请稍候。」 → 「结构文本存在未应用且非法的修改。」 → 「没有未保存的改动。」; `EventEditorView` passes `state.textError` into the toolbar and the toolbar uses `Boolean(props.textError)`.
- `EventList` gained `collectEventIds` (custom first, internal after — same order as rendering) and `resolveAdjacentEventId`; the list container is now `tabIndex={0}` with `aria-label="事件列表"`, `aria-activedescendant` pointing at `event-list-item-{id}`, and a delegated `onKeyDown` for `ArrowUp` / `ArrowDown` / `Delete` / `Enter`.
- `Delete` on an internal event is a no-op at the list layer; `Enter` on the container only fires when the event target is the container itself, so row-level Enter and arrow-move-then-Enter both work without double-firing.
- `EventListItem` now carries `id="event-list-item-{id}"` so the container's `aria-activedescendant` resolves to a real element.
- Empty state body changed to `在左侧选择一个事件，或点击上方的 + 创建。`, matching the Copywriting Contract verbatim.
- `EventPanel.openEvent` read failures now publish `事件读取失败：{原因}。请稍后重试，或选择其他事件。`; the error block strips only the leading `事件读取失败：` so the heading is not repeated and the retry suffix stays.

## Task Commits

Each task was committed atomically:

1. **Task 1: disable save on invalid neutral text draft** — `a2d956e4` (feat)
2. **Task 2: add keyboard navigation to the event list** — `6e41d8a1` (feat)
3. **Task 3: align empty-state and event-load error copy with the contract** — `fb84a63e` (fix)

**Plan metadata:** committed with this SUMMARY (docs: complete plan)

## Files Created/Modified

- `packages/libs/editor-impl/src/event/components/EventToolbar.tsx` — third disable reason; `hasInvalidTextDraft` from `props.textError`.
- `packages/libs/editor-impl/src/event/components/EventEditorView.tsx` — passes `state.textError`; adds `stripEventLoadErrorPrefix` + fallback copy; empty-state body updated.
- `packages/libs/editor-impl/src/event/components/EventList.tsx` — `collectEventIds`, `resolveAdjacentEventId`, container focus/keyboard handling and `aria-activedescendant`.
- `packages/libs/editor-impl/src/event/components/EventListItem.tsx` — row `id` for `aria-activedescendant`.
- `packages/libs/editor-impl/src/event/eventPanel.ts` — `openEvent` failure notice carries the contract retry suffix.
- `packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx` — two save-disable cases, five keyboard cases, empty-state and error-reason cases; `renderToolbar` gained an optional `textError` and `createHarness` omits the open target when there is none.

## Decisions Made

- The illegal-draft reason is ordered before the no-dirty reason, matching the plan's stated sequence; since `textError` can only exist alongside a differing draft, this never hides a real save path.
- Keyboard order comes from the same filter used for rendering, so no second selection state was introduced — the current event id remains the only selection.
- Unknown / out-of-range current ids resolve to `null` (no action) rather than clamping to the first row, avoiding a surprise jump on an empty list (T-06-21-03).
- Container-level `Enter` is guarded by `event.target === event.currentTarget`; without the guard, arrow-key focus on the container would produce a dead key, and with it the row handler stays the single owner of row Enter.
- The error block reuses the notice text instead of the panel storing a second copy; only the redundant heading prefix is stripped at render time.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Empty-records harness could not reach the empty state**
- **Found during:** Task 3 (writing the empty-state case)
- **Issue:** `createHarness` always passed `{ target: { eventId: options.records[0]?.id ?? '' } }`. With no records that target is an empty string, which `isEventPanelTarget` accepts, so `initialize` called `openEvent('')`, failed with 「事件不存在」 and rendered the error block instead of `event-empty`.
- **Fix:** Compute `targetEventId` first and pass `{}` when it is `undefined`; every existing harness with records keeps the same target.
- **Files modified:** `packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx`
- **Verification:** the empty-state case now asserts the contract body on `event-empty`.
- **Committed in:** `fb84a63e`

**2. [Rule 2 - Missing Critical] Prettier violations in the newly written lines**
- **Found during:** Task 3 (eslint over the six touched files)
- **Issue:** `aria-activedescendant` in `EventList.tsx` and one test line broke the 120-column Prettier layout, so `prettier/prettier` failed.
- **Fix:** `eslint --fix` on the two files (formatting only, no behaviour change).
- **Files modified:** `EventList.tsx`, `eventPanel.test.tsx`
- **Verification:** `pnpm exec prettier --check` and `pnpm exec eslint` on all six touched files exit 0.
- **Committed in:** `fb84a63e`

### Known Differences (intentionally out of scope)

- UI-SPEC §3 also asks for the save-failure notice to render in Destructive styling; the plan explicitly excludes it from this gap, so it is not implemented and remains a styling follow-up.

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 missing critical)
**Impact on plan:** No scope creep. Both deviations were required to make the new cases genuinely test the contract.

## Issues Encountered

- The test file's harness had silently encoded "always has an open target"; the empty-state case exposed it. Fixed at the helper rather than by rendering fragments, so the panel (not the view) remains the subject under test.

## Threat Surface Scan

| Threat ID | Disposition | Mitigation implemented |
|-----------|-------------|------------------------|
| T-06-21-01 | mitigate | List `Delete` rejects ids with the internal prefix before calling `onRequestDelete`; panel-level rejection already exists as a second gate. |
| T-06-21-02 | mitigate | Disable titles are asserted verbatim for saving / illegal draft / no dirty. |
| T-06-21-03 | mitigate | `resolveAdjacentEventId` returns `null` when the current id is absent or the move goes out of range, so no action is taken. |
| T-06-21-SC | accept | No dependency installed. |

No new network, auth, file-access or schema surface was introduced.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- WR-13 is closed: the four save-disable reasons, list keyboard behavior, empty-state copy and error-reason dedupe all match UI-SPEC §1 / §3 and the Copywriting Contract.
- Remaining review items (save-failure Destructive styling, and the other WR / CR entries) are handled by other gap plans.

## Verification Evidence

- `pnpm --filter @motajs/editor-impl exec vitest run src/event/__tests__/eventPanel.test.tsx -t "保存按钮禁用"` → 5 passed (23 skipped).
- `pnpm --filter @motajs/editor-impl exec vitest run src/event/__tests__/eventPanel.test.tsx -t "键盘"` → 5 passed (28 skipped).
- `pnpm --filter @motajs/editor-impl exec vitest run src/event/__tests__/eventPanel.test.tsx` → 35 passed.
- `pnpm --filter @motajs/editor-impl exec vitest run src/event` → 15 files / 255 tests passed.
- `pnpm --filter @motajs/editor-impl typecheck` → exit 0 (`tsc -b`).
- `node scripts/verify/coreModuleState.js` → exit 0, all assertions passed.
- `pnpm exec eslint` and `pnpm exec prettier --check` on the six touched files → exit 0.

---
*Phase: 06-event-editor*
*Completed: 2026-11-16*

## Self-Check: PASSED

- FOUND: `packages/libs/editor-impl/src/event/components/EventToolbar.tsx`
- FOUND: `packages/libs/editor-impl/src/event/components/EventEditorView.tsx`
- FOUND: `packages/libs/editor-impl/src/event/components/EventList.tsx`
- FOUND: `packages/libs/editor-impl/src/event/components/EventListItem.tsx`
- FOUND: `packages/libs/editor-impl/src/event/eventPanel.ts`
- FOUND: `packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx`
- FOUND: `a2d956e4`, `6e41d8a1`, `fb84a63e`
