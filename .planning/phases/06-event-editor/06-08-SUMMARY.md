---
phase: 06-event-editor
plan: 08
subsystem: ui
tags: [react, pointer-events, drag-reorder, keyboard, aria-live, weakmap, vitest]

requires:
  - phase: 06-event-editor
    provides: Plan 07 full block editing surface, flatten/move tree model, BlockTree/BlockRow components
provides:
  - Pure event-tree drag geometry and drop legality in model/drag.ts
  - Pointer drag from handle with pointer capture, measured row heights, insertion line, give-way animation and rAF auto-scroll
  - Stable per-instance row keys from a WeakMap, never path
  - Keyboard reorder (ArrowUp/Down, Home/End, Alt+ArrowRight/Left) with aria-live announcement
  - EventPanel.moveBlock plus the full three-hop onMoveBlock wiring through EventPanelView
affects: [06-12-undo, 06-13-styles, 06-verify]

actuals:
  tokens: 14342
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "Pure drop geometry function consuming pointer coordinates and measured row heights"
    - "Pointer capture on the scroll container with container-level move/up/cancel handlers"
    - "Per-instance WeakMap React keys for drag-stable row identity"
    - "Chained requestAnimationFrame auto-scroll cancelled on up/cancel/unmount"

key-files:
  created:
    - packages/libs/editor-impl/src/event/model/drag.ts
    - packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx
  modified:
    - packages/libs/editor-impl/src/event/model/index.ts
    - packages/libs/editor-impl/src/event/components/BlockTree.tsx
    - packages/libs/editor-impl/src/event/components/BlockRow.tsx
    - packages/libs/editor-impl/src/event/components/EventPanelView.tsx
    - packages/libs/editor-impl/src/event/eventPanel.ts
    - packages/libs/editor-impl/src/event/types.ts
    - .planning/phases/06-event-editor/06-INTERFACE-NAME.md

key-decisions:
  - "computeEventDropTarget reconstructs root blocks from depth-0 rows and reuses canDropEventBlock, so legality stays in one model function"
  - "Pointer-up no-op detection calls moveEventBlock and compares array identity, so invalid/in-place drops never reach onMoveBlock"
  - "Added optional drag props to IBlockRowProps (dragging, shiftOffset, dragHintId, onDragHandlePointerDown, onDragHandleKeyDown) and registered them in 06-INTERFACE-NAME.md"
  - "Announcement N is the moved subtree's 1-based flattened row index and depth+1 level, computed by re-flattening the moved tree"

patterns-established:
  - "Row height is measured via data-test-id lookup at drag start; 24/28px is never assumed"
  - "Insertion line is absolutely positioned in content coordinates using cumulative measured heights"
  - "Give-way shift is translateY(±subtreeHeight) on other rows only; the dragged subtree stays in place at opacity 0.4"

requirements-completed: [EVENT-01]

coverage:
  - id: D1
    description: "Pure drag geometry resolves insert index by row midpoints, snaps depth by 16px, and rejects self-subtree/suspension/out-of-range"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx#拖拽几何纯函数"
        status: pass
    human_judgment: false
  - id: D2
    description: "Pointer drag from the handle shows a 40% opacity row, insertion line, give-way translate and cancels auto-scroll on unmount"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx#指针拖动"
        status: pass
    human_judgment: false
  - id: D3
    description: "Keyboard reorder covers ArrowUp/Down, Home/End, Alt+ArrowRight/Left, skips out-of-range, and updates aria-live"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx#键盘重排"
        status: pass
    human_judgment: false
  - id: D4
    description: "A drag through panel.render()'s cached view reaches EventPanel.moveBlock, and panel.save() writes the reordered blocks back to the event-set port"
    requirement: EVENT-01
    verification:
      - kind: integration
        ref: "packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx#真实面板拖动"
        status: pass
    human_judgment: false

duration: 18min
completed: 2026-11-15
status: complete
---

# Phase 6 Plan 08: Drag reorder, insertion preview, keyboard reorder Summary

**Indented event tree now supports pointer drag reorder with live insert preview, give-way animation and auto-scroll, plus keyboard reorder wired end-to-end into the real panel's save path.**

## Performance

- **Duration:** 18 min
- **Started:** 2026-11-15T07:15:00Z (approx)
- **Completed:** 2026-11-15T07:33:00Z (approx)
- **Tasks:** 3
- **Files modified:** 9

## Accomplishments
- `computeEventDropTarget` / `resolveEventDropDepth` are pure, DOM-free geometry functions that reuse `canDropEventBlock` for legality.
- Dragging from the handle captures the pointer, measures real row heights, renders a 2px insertion line and shifts other rows with `translateY`; invalid drops turn the line Muted and writing is skipped.
- Auto-scroll runs on a chained `requestAnimationFrame` and is cancelled on pointer up, pointer cancel and unmount.
- Rows use stable `WeakMap` keys, so a drag no longer re-mounts inputs or loses focus.
- Keyboard reorder covers same-level swap, first/last, indent and outdent, announces via `aria-live`, and a real-panel test proves drag → `EventPanel.moveBlock` → `save()` → port order change.

## Task Commits

Each task was committed atomically:

1. **Task 1: pure drag geometry** - `478076f8` (feat)
2. **Task 2: pointer drag + insertion preview + auto-scroll** - `f570c649` (feat)
3. **Task 3: keyboard reorder + EventPanel.moveBlock wiring** - `72c39c7e` (feat)

**Plan metadata:** _(this SUMMARY commit)_

## Files Created/Modified
- `packages/libs/editor-impl/src/event/model/drag.ts` - pure drop geometry and depth snapping
- `packages/libs/editor-impl/src/event/model/index.ts` - export `./drag`
- `packages/libs/editor-impl/src/event/components/BlockTree.tsx` - pointer capture, measured heights, insert line, give-way, auto-scroll, keyboard, stable keys
- `packages/libs/editor-impl/src/event/components/BlockRow.tsx` - drag handle pointer/key handlers, dragging/shifting classes, opacity and translate
- `packages/libs/editor-impl/src/event/components/EventPanelView.tsx` - pass `onMoveBlock` through
- `packages/libs/editor-impl/src/event/eventPanel.ts` - `EventPanel.moveBlock` and cached props injection
- `packages/libs/editor-impl/src/event/types.ts` - optional drag props on `IBlockRowProps`
- `packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx` - geometry, pointer, keyboard and real-panel tests
- `.planning/phases/06-event-editor/06-INTERFACE-NAME.md` - registered Plan 08 additions

## Decisions Made
- Legality stays in `canDropEventBlock`; `drag.ts` reconstructs root blocks from depth-0 rows and calls it instead of duplicating rules.
- Pointer-up uses `moveEventBlock(...) === blocks` to detect no-op/invalid, so `onMoveBlock` fires exactly once only for a real move.
- Added drag props to `IBlockRowProps` and registered them (Plan 07 precedent) rather than imperative DOM class toggling.
- `aria-live` position `n` is computed by re-flattening the moved tree and locating the dragged node by identity.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Added drag props to `IBlockRowProps` and React event imports in `types.ts`**
- **Found during:** Task 2 (pointer drag)
- **Issue:** `BlockRow` needs to receive pointer/key handlers and dragging/shift state; the Plan 02 interface did not contain them, and plan `files_modified` omitted `types.ts`.
- **Fix:** Added optional `dragging`, `shiftOffset`, `dragHintId`, `onDragHandlePointerDown`, `onDragHandleKeyDown` members and registered them in `06-INTERFACE-NAME.md` under a Plan 08 "实现期补充" table.
- **Files modified:** `packages/libs/editor-impl/src/event/types.ts`, `.planning/phases/06-event-editor/06-INTERFACE-NAME.md`
- **Verification:** `pnpm --filter @motajs/editor-impl typecheck` passes; `blockDrag.test.tsx` passes.
- **Committed in:** `f570c649` / `72c39c7e`

**2. [Rule 1 - Bug] Prettier/ESLint formatting of touched files**
- **Found during:** Task 3 verification
- **Issue:** New code and several pre-existing lines in touched files failed `prettier/prettier` and `@stylistic/multiline-ternary`; an auto-fix loop between the two rules appeared on the `dragDescription` ternary.
- **Fix:** Ran `eslint --fix`, replaced the ternary with a typed `let` + `if`, then re-ran ESLint to exit 0.
- **Files modified:** `BlockRow.tsx`, `BlockTree.tsx`, `blockDrag.test.tsx`
- **Verification:** Scoped ESLint exits 0; typecheck exits 0; 20 tests pass.
- **Committed in:** `72c39c7e`

**3. [Rule 1 - Bug] Test narrowing from `IEditorPanel` to `EventPanel`**
- **Found during:** Task 3 (real-panel test)
- **Issue:** `IEditorPanelType.create` is typed to return `IEditorPanel`, which has no `save()`, so the real-panel test failed `tsc`.
- **Fix:** Narrow with `instanceof EventPanel` (no `as`) before calling `initialize()` / `save()`.
- **Files modified:** `packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx`
- **Verification:** typecheck exits 0; real-panel test passes.
- **Committed in:** `72c39c7e`

---

**Total deviations:** 3 auto-fixed (1 blocking, 2 bug)
**Impact on plan:** The interface addition was required to wire drag without imperative DOM mutation and was registered like Plan 07. Formatting and type narrowing are non-behavioral. No scope creep.

## Issues Encountered
- `runAutoScrollFrame` must be declared before `startAutoScroll` and kept in a ref-based chain; cleanup cancels the pending frame. Verified by the unmount test.
- `getBoundingClientRect` is stubbed per `data-test-id` in tests because jsdom reports zero-size rects; variable heights (28/24/28) were exercised in the pure geometry suite.

## Known Stubs
- Undo record for the move is not written yet; `EventPanel.undo` is still an empty implementation and wiring is deferred to Plan 12, as the plan states.

## Next Phase Readiness
- Drag and keyboard reorder are functional and tested; Plan 13 only needs to supply `.eevent-block-insert`, `.eevent-block-dragging`, `.eevent-block-shifting` and `prefers-reduced-motion` CSS.
- Plan 12 can record an `EventUndoType.Move` entry from `EventPanel.moveBlock` using the existing before/after tree snapshot strategy.

---
*Phase: 06-event-editor*
*Completed: 2026-11-15*

## Self-Check: PASSED

- drag.ts, blockDrag.test.tsx and this SUMMARY exist.
- commits 478076f8, f570c649 and 72c39c7e exist.

