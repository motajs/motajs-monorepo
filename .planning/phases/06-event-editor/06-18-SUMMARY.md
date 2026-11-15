---
phase: 06-event-editor
plan: 18
subsystem: ui
tags: [react, vitest, event-editor, value-slot, block-tree]

# Dependency graph
requires:
  - phase: 06-event-editor
    provides: "Plan 17 value-slot absolute paths (0#value.0) in flatten/find/update/remove/move"
provides:
  - "Value-slot children rendered as ordinary main-tree rows with unique data-test-id"
  - "Value-slot row delete / collapse / param write / insert-selection behaviour"
  - "moveBlock selection remap by node identity (WR-07)"
affects: [06-event-editor]

# Actuals (#2632) — chars/4 over the realized diff
actuals:
  tokens: 5648
  tasks: 3
  commits: 3
plan_head_before: 6fe711f98f1c03c8c99b4d6cf63ef37d785a9f30

tech-stack:
  added: []
  patterns:
    - "One renderer owns a subtree: main BlockTree renders value-slot rows, BlockRow never recurses"
    - "Selection is remapped by node identity, never by stale path string"

key-files:
  created: []
  modified:
    - packages/libs/editor-impl/src/event/components/BlockRow.tsx
    - packages/libs/editor-impl/src/event/components/BlockTree.tsx
    - packages/libs/editor-impl/src/event/eventPanel.ts
    - packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx
    - packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx
    - packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx
    - packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx

key-decisions:
  - "BlockRow no longer renders slot.blocks; non-empty Blocks slots return null so the main tree is the single owner of every row (T-06-18-02)"
  - "Empty-body add-child button carries bodyId in its test id and anchor; the row + keeps the old id"
  - "insertBlock selects the new block by node identity after flatten, which yields 0#value.0 for slot inserts (IN-05)"
  - "moveBlock records the moved node before the move and remaps the selection by identity plus relative suffix, clearing it when the node is gone (WR-07)"
  - "schemas / events props stay on IBlockRowProps as registered, but BlockRow no longer uses them to render children"

patterns-established:
  - "Value-slot two-state semantics unchanged: Code stays an opaque leaf, never parsed back (D-03)"
  - "Collapse hides value-slot descendants through the `#` path prefix; countDescendants naturally includes them"

requirements-completed: [EVENT-01]

coverage:
  - id: D1
    description: "Structured value-slot children render as ordinary main-tree rows with unique data-test-id and collapse with their parent"
    requirement: "EVENT-01"
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx#值槽子块按绝对路径渲染且 test id 唯一"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx#折叠含值槽子块的父行时槽内子行一起隐藏并计入数量"
        status: pass
    human_judgment: false
  - id: D2
    description: "Editing, deleting, inserting and moving value-slot children targets the correct node and keeps selection on it"
    requirement: "EVENT-01"
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx#改值槽子块参数只改子块"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx#嵌套值槽手写代码只写内层槽"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx#插入到值槽后选中新块"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx#删除值槽子块后撤销恢复槽内容"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#移动后选中跟随被移动节点"
        status: pass
    human_judgment: false

duration: 13min
completed: 2026-11-16
status: complete
---

# Phase 6 Plan 18: Value-slot UI layer Summary

**Value-slot children are now ordinary main-tree rows (`0#value.0`): they edit, delete, insert, move and collapse against the correct node, and the panel keeps selection on the moved block.**

## Performance

- **Duration:** 13 min
- **Started:** 2026-11-15T23:58:59+08:00
- **Completed:** 2026-11-16T00:11:44+08:00
- **Tasks:** 3
- **Files modified:** 7

## Accomplishments
- Removed `SlotRowList` recursion; `BlockRow` no longer flattens or renders `slot.blocks`, so the same value-slot child is no longer rendered twice (CR-02 UI symptom gone).
- Non-empty `Blocks` slots return `null`; the empty slot keeps the dashed container with 「选择积木」/「手写代码」, and the choose anchor now carries `slotId`.
- `hasChildren` counts non-empty value slots, so a return block with only a value slot gets a collapse toggle; `isHidden` hides `#` descendants and the collapsed count includes them.
- `insertBlock` selects the new node by identity, so value-slot insertion selects `0#value.0` instead of the parent (IN-05).
- `deleteBlock` clears selection when a value-slot descendant is selected; `moveBlock` remaps selection by node identity (WR-07).
- Empty-body add-child test id now includes the body id and its anchor carries `bodyId`.

## Task Commits

Each task was committed atomically:

1. **Task 1: failing value-slot cases** - `1ee5bf24` (test)
2. **Task 2: BlockRow / BlockTree value-slot rendering** - `60c205de` (feat)
3. **Task 3: panel writes / selection** - `0a65221a` (feat)

**Plan metadata:** _(docs commit follows this summary)_

## Files Created/Modified
- `packages/libs/editor-impl/src/event/components/BlockRow.tsx` - deleted `SlotRowList`/`ISlotRowListProps`; non-empty Blocks slot returns null; `hasChildren` includes value slots; empty-body id/anchor carry body id.
- `packages/libs/editor-impl/src/event/components/BlockTree.tsx` - `isHidden` also matches `#` value-slot descendants.
- `packages/libs/editor-impl/src/event/eventPanel.ts` - `insertBlock` identity selection; `deleteBlock` `#` selection clearing; `moveBlock` identity remap.
- `packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx` - value-slot absolute path, delete, collapse-count cases.
- `packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx` - slot param edit, nested slot code, insert selection cases.
- `packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx` - delete slot child then undo restores slot.
- `packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx` - move selection remap (WR-07).

## Decisions Made
- The main tree is the single owner of value-slot rows; `BlockRow` returns `null` for non-empty structured slots (threat T-06-18-02).
- Keep `schemas` / `events` on `IBlockRowProps` (registered in Plan 15) even though `BlockRow` no longer renders children from them.
- Selection is always recovered from the new flattened rows by object identity, never by reusing the old path string.

## Deviations from Plan

### Test-design adjustments (no production-code deviation)

**1. Nested-slot test scoped by slot container, not `within(row)`**
- **Found during:** Task 1 (nested value-slot case)
- **Issue:** `ValueSlot` is rendered as a sibling of the row `<div>`, so `within(screen.getByTestId('event-block-row-0#value.0'))` cannot see the nested slot's 「手写代码」 button. Also `control.return` declares only the `value` slot, so a nested `control.return` with an `initial` slot would not render that slot.
- **Fix:** Used `data.variable` (which declares `initial`) as the nested block and scoped the click to its unique slot container `event-block-value-0#value.0-initial`. This still targets the main-tree inner row; the recursive copy would have had id `event-block-value-0-initial`.
- **Files modified:** `blockSearch.test.tsx`
- **Committed in:** `1ee5bf24` (Task 1)

**2. Delete case uses a controlled wrapper**
- **Found during:** Task 1 (delete case)
- **Issue:** `BlockTree` in isolation has no rows state; the plan allows a controlled test wrapper.
- **Fix:** Added a small `DeletableTree` wrapper that recomputes rows via `removeEventBlock`.
- **Files modified:** `blockTree.test.tsx`
- **Committed in:** `1ee5bf24` (Task 1)

**3. RED count was 3, not the illustrative 4–5**
- **Found during:** Task 1
- **Issue:** Plan 17 already routes absolute `0#value.0` writes, so the slot param / nested slot / delete / undo cases were green before the UI fix; only the duplicate-row, missing-toggle and insert-selection cases failed.
- **Fix:** Kept the green cases as regression guards. RED still met the acceptance bar of at least three failures, and all seven turn green after Tasks 2–3.
- **Committed in:** `1ee5bf24` (Task 1)

---

**Total deviations:** 3 test-design adjustments (0 production-code deviations)
**Impact on plan:** No scope creep; production behaviour matches the plan exactly.

## Issues Encountered
- None.

## Known Stubs
- None. Non-empty structured slots returning `null` is the intended hand-off to the main tree, not a stub.

## Threat Flags
- None. No new network, auth, file-access or schema surface was introduced.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Value-slot UI is complete; the remaining search-anchor body/slot distinction belongs to Plan 20.
- `pnpm --filter @motajs/editor-impl typecheck` and `node scripts/verify/coreModuleState.js` both pass.

## Self-Check: PASSED

- `packages/libs/editor-impl/src/event/components/BlockRow.tsx` exists and contains no `SlotRowList`.
- `packages/libs/editor-impl/src/event/eventPanel.ts` contains identity-based insert/move selection.
- Commits `1ee5bf24`, `60c205de`, `0a65221a` exist on the branch.

---
*Phase: 06-event-editor*
*Completed: 2026-11-16*
