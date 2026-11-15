---
phase: 06-event-editor
plan: 17
subsystem: event-editor-model
tags: [event-editor, neutral-tree, path-model, value-slot, flatten, drag]

# Dependency graph
requires:
  - phase: 06-event-editor
    provides: "Plan 16 identity-based move relocation and node-count conservation"
provides:
  - "Path grammar with #slot steps: 0#value.0 and nested 0#value.0#initial.0"
  - "Slot-aware find / locate / update / remove / flatten / move in model/tree.ts"
  - "Slot escapes %25 / %23 / %2E with strict decode"
  - "Value-slot drop region rejected; moving out of a slot is legal"
affects: [06-18, 06-19, 06-20, 06-21, 06-22, 06-23]

actuals:
  tokens: 7000
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "One parsed step list drives find / locate / update / remove / flatten"
    - "Body children render before value-slot children; slot rows use absolute #slot paths"
    - "Drop lines inside a non-empty slot region resolve to null"

key-files:
  created: []
  modified:
    - packages/libs/editor-impl/src/event/model/tree.ts
    - packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts

key-decisions:
  - "Encode slot ids as %25 → %23 → %2E in that order; decode accepts only those three sequences and returns null otherwise"
  - "IEventContainerRef is one internal interface with optional bodyId / slotId (repo code style forbids inline object unions) instead of an anonymous union type alias"
  - "Value-slot children are flattened after body children so the visual row order stays body-first"
  - "A drop line whose target container is the value-slot region returns null; slot filling stays search / handwritten-code only"

patterns-established:
  - "Path steps: IEventIndexStep / IEventSlotStep / IEventPathStep, parsed once and shared by every path operation"
  - "formatEventBlockPath(parentPath, container, index) is the single path-composition source"
  - "findEventNodePath uses an explicit stack and formatEventBlockPath, including slot children"

requirements-completed: [EVENT-01]

coverage:
  - id: D1
    description: "Value-slot children are addressable by absolute path: find / setEventParam / setEventValue / removeEventBlock hit 0#value.0, nested slots write the inner slot, and escaped ids resolve."
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts#值槽路径（6 条）"
        status: pass
    human_judgment: false
  - id: D2
    description: "flattenEventTree emits value-slot children as visible rows with path 0#value.0, depth +1, parentPath 0 and slot-local indexInParent."
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts#值槽压平 > 压平包含值槽子块"
        status: pass
    human_judgment: false
  - id: D3
    description: "Moves treat the value-slot region as an invalid drop target, allow moving a slot child out to root or a body, and keep node counts conserved when dropping into a slot child's body."
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts#值槽移动（3 条）"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx + blockSearch.test.tsx（56 条）"
        status: pass
    human_judgment: false

duration: 12min
completed: 2026-11-15
status: complete
---

# Phase 06 Plan 17: Value-Slot Path Model Summary

**Value-slot children now have absolute `0#value.0` paths, so find / edit / delete / flatten / move all hit the slot node instead of the root or an outer slot.**

## Performance

- **Duration:** 12 min
- **Started:** 2026-11-15T15:37:00Z
- **Completed:** 2026-11-15T15:49:00Z
- **Tasks:** 3
- **Files modified:** 2

## Accomplishments

- Path grammar accepts `#<escaped slot id>` steps, with `%` → `%25`, `#` → `%23`, `.` → `%2E`; invalid shapes and invalid escapes return `null`.
- `findEventBlock` / `locateEventBlock` / `updateNodeAtPath` / `removeNodeAtPath` / `setEventParam` / `setEventValue` / `removeEventBlock` traverse `values[*].blocks`; nested slots write the inner slot and `Code` slots are never converted to `Blocks`.
- `flattenEventTree` emits body children first, then value-slot children (`0#value.0`, `0#value.0#initial.0`), with parent path, +1 depth and slot-local `indexInParent`.
- `findEventNodePath` returns slot-aware absolute paths by identity, so moving a root block into a slot child's body inserts into the correct container with node count conserved.
- `canDropEventBlock` rejects drop lines whose target is the value-slot region; `moveEventBlock` treats those as a no-op while still allowing moves out of a slot.

## Task Commits

Each task was committed atomically:

1. **Task 1: failing value-slot model cases** - `36cea773` (test)
2. **Task 2: path steps + find / locate / update / remove** - `2dbd9496` (feat)
3. **Task 3: slot-aware flatten + move** - `623e31fc` (feat)

**Plan metadata:** pending (docs: complete plan)

## Files Created/Modified

- `packages/libs/editor-impl/src/event/model/tree.ts` — path step parsing, slot escape/format helpers, slot-aware find/locate/update/remove/flatten/move, slot drop rejection.
- `packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts` — `returnBlock` fixture, `countNodes` now includes slot children, three new describe groups (值槽路径 6 / 值槽压平 1 / 值槽移动 3).

## Decisions Made

- Escape order is `%` → `%25` first, then `#` → `%23`, then `.` → `%2E`; decode only accepts those three sequences so a hand-written `%41` is rejected rather than silently normalized.
- `IEventContainerRef` is a single internal interface with optional `bodyId` / `slotId`, because the repository code style forbids inline object unions and adding unregistered helper interface names was undesirable.
- The drop-line rule counts direct child rows at the target depth: if a non-empty slot region exists and the line is at/after the first slot child, the target is the slot and resolves to `null`.
- `findEventNodePath` was reimplemented with its own explicit stack and `formatEventBlockPath`, replacing Plan 16's body-only composition.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Test node counter had to include value-slot children**
- **Found during:** Task 1 (failing value-slot model cases)
- **Issue:** The existing `countNodes` helper only walked `bodies`; the new move test expects 3 nodes for `return → value slot → loop → body text`, so the helper would report 2 and never prove node conservation.
- **Fix:** Extended `countNodes` to push structured value-slot children, matching `countEventNodes` in the model.
- **Files modified:** `packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts`
- **Verification:** `值槽移动 > 把块拖进值槽内子块的 body 不丢节点` passes with `countNodes(next) === 3`.
- **Committed in:** `36cea773`

**2. [Rule 3 - Blocking] `IEventContainerRef` implemented as one interface instead of an anonymous union alias**
- **Found during:** Task 2 (path steps)
- **Issue:** The naming register records `IEventContainerRef` as a union type alias of three inline object shapes; the repository code style forbids inline object types and object unions, and adding three unregistered helper interface names would violate the naming gate.
- **Fix:** Used one internal interface with `kind: 'root' | 'body' | 'slot'` plus optional `bodyId` / `slotId`. Name and purpose match the register; the shape is the minimal style-compliant equivalent.
- **Files modified:** `packages/libs/editor-impl/src/event/model/tree.ts`
- **Verification:** `pnpm --filter @motajs/editor-impl typecheck`, eslint, and all model tests pass.
- **Committed in:** `2dbd9496`

---

**Total deviations:** 2 auto-fixed (2 blocking)
**Impact on plan:** Both are implementation-shape corrections required by the existing test helper and repository style; no scope expansion and no behavior change in the exported API.

## Issues Encountered

- The `值槽移动 > 落点是值槽容器时不合法且移动为空操作` case was already green before Task 3, as the plan anticipated; after `resolveMoveTarget` changed it remains green as the regression guard.
- `flattenEventTree` now includes value-slot rows while `BlockRow` still renders slot children recursively. This is the expected interim state; Plan 18 removes `SlotRowList` and renders slot children only through the main flattened tree. All existing event tests (230) still pass because current fixtures with non-empty slots are not rendered through `BlockTree`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- CR-02's model root cause is fixed: Plan 18 can pass `0#value.0`-style absolute paths from `ValueSlot` to `BlockRow` and expect writes to hit the slot child.
- Plan 20 can rely on `flattenEventTree` producing slot rows; `resolveEventInsertAnchor` still needs its own slot handling for `AfterRow` / `ValueSlot` anchors.
- Temporary duplicate rendering of non-empty structured slots in `BlockRow` disappears with Plan 18; no production fixture currently exercises it in tests.

---
*Phase: 06-event-editor*
*Completed: 2026-11-15*

## Self-Check: PASSED

- `packages/libs/editor-impl/src/event/model/tree.ts` — FOUND
- `packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts` — FOUND
- Commits `36cea773`, `2dbd9496`, `623e31fc` — FOUND
