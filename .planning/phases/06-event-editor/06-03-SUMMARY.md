---
phase: 06-event-editor
plan: 03
subsystem: event-model
tags: [typescript, vitest, json5, tree, normalization, serialization, validation]

requires:
  - phase: 06-event-editor
    provides: event types, constants, subpath export and dependency boundaries (Plan 02)
provides:
  - Pure-function event tree model (flatten/find/insert/remove/move/setParam/setValue/canDrop)
  - Deterministic neutral-event normalization, serialization and JSON/JSON5 parsing
  - Event id / trigger / param validation with readable reasons
  - Shared event test fixtures (schemas, fake port, fake translator, large tree, dual-state sample)
affects: [06-04, 06-05, 06-06, 06-07, 06-08, 06-09, 06-10, 06-12, 06-14]

actuals:
  tokens: 13370
  tasks: 3
  commits: 6
plan_head_before: d4482b5643ae8ca05c0e789bf87cd4b3222e5401

tech-stack:
  added: []
  patterns:
    - Bare pure functions returning new trees with structural sharing
    - Explicit-stack tree flattening and subtree traversal (no whole-tree recursion)
    - Fixed-key-order normalization with null-prototype maps for unsafe-key safety
    - Strict JSON first, JSON5 fallback, result objects instead of thrown parse errors

key-files:
  created:
    - packages/libs/editor-impl/src/event/__tests__/fixtures.ts
    - packages/libs/editor-impl/src/event/model/tree.ts
    - packages/libs/editor-impl/src/event/model/normalize.ts
    - packages/libs/editor-impl/src/event/model/serialize.ts
    - packages/libs/editor-impl/src/event/model/validation.ts
    - packages/libs/editor-impl/src/event/model/index.ts
    - packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts
    - packages/libs/editor-impl/src/event/__tests__/model.normalize.test.ts
    - packages/libs/editor-impl/src/event/__tests__/model.serialize.test.ts
    - packages/libs/editor-impl/src/event/__tests__/model.validation.test.ts
  modified: []

key-decisions:
  - "normalizeNeutralEvent throws readable Error on invalid input; parseNeutralEvent catches and returns ok:false"
  - "Nested params/bodies/values keys are sorted alphabetically because normalize receives no schema at this layer"
  - "Path segments index a node's body children concatenated in declaration order, keeping `0.1.2` paths unique with multiple bodies"
  - "insertEventBlock takes positional (blocks, node, parentPath, bodyId, index); null bodyId falls back to the first body"
  - "moveEventBlock resolves destination from flattened index + depth, decrements same-container indices after removal, and returns the original array for no-ops/invalid drops"

patterns-established:
  - "Pure model layer: no DOM, no React, no registry imports, no eval/new Function"
  - "All tree edits return new arrays; only nodes on the edited path are cloned"
  - "Dangerous input (unsafe keys, non-finite numbers, over-limit size/depth) is rejected before it reaches the UI"

requirements-completed: [EVENT-01]

coverage:
  - id: D1
    description: "Shared event test fixtures: schemas, fake port, fake translator, 500-block tree and dual-state sample"
    requirement: "EVENT-01"
    verification:
      - kind: other
        ref: "pnpm --filter @motajs/editor-impl typecheck"
        status: pass
    human_judgment: false
  - id: D2
    description: "Tree flatten/find/insert/remove/move/setParam/setValue/canDrop with 500-block no-overflow coverage"
    requirement: "EVENT-01"
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Deterministic normalize, strict JSON/JSON5 parse and event id/trigger/param validation"
    requirement: "EVENT-01"
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/model.normalize.test.ts"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/model.serialize.test.ts"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/model.validation.test.ts"
        status: pass
    human_judgment: false

duration: 18min
completed: 2026-11-14
status: complete
---

# Phase 6 Plan 03: Event Model Layer Summary

**Pure-function neutral event tree model with explicit-stack flattening, structural-sharing edits, deterministic normalization, strict JSON/JSON5 round-trip, and readable id/param validation**

## Performance

- **Duration:** 18 min
- **Started:** 2026-11-14T23:19:00+08:00
- **Completed:** 2026-11-14T23:37:00+08:00
- **Tasks:** 3
- **Files modified:** 10 created

## Accomplishments

- Tree operations work on immutable arrays; only the edited path is cloned, so sibling references stay stable.
- `flattenEventTree` walks with an explicit stack and returns 500 rows for the 500-block fixture without call-stack growth.
- `canDropEventBlock` rejects dropping a parent into its own subtree, cross-level hangs and out-of-range indices; `moveEventBlock` returns the original array for invalid drops and no-ops.
- Normalization rebuilds top-level (`version, trigger, blocks`) and node (`type, params, bodies, values, raw`) key order, sorts nested keys, filters `__proto__` / `constructor` / `prototype` through null-prototype maps, rejects `NaN` / `Infinity` recursively, and enforces `EVENT_MAX_BLOCKS` / `EVENT_MAX_DEPTH`.
- Serialization emits strict JSON with 2 spaces, LF and no trailing newline; parsing tries strict JSON then JSON5 and never throws.
- Validation covers empty / whitespace / `@internal` / duplicate ids plus trigger shape and param kind/finite checks.

## Task Commits

Each task was committed atomically; Tasks 2 and 3 followed RED → GREEN.

1. **Task 1: shared event test fixtures** - `e57ad669` (feat)
2. **Task 2 RED: failing tree tests + stubs** - `2e87d747` (test)
3. **Task 2 GREEN: implement tree operations** - `3478421d` (feat)
4. **Task 3 RED: failing normalize/serialize/validation tests + stubs** - `9cd6214c` (test)
5. **Task 3 GREEN: implement normalize/serialize/validation** - `7cea0d96` (feat)
6. **Refactor: format model sources** - `a96e204f` (style)

**Plan metadata:** committed after this summary (docs: complete plan)

## TDD Gate Compliance

| Gate | Commit | Evidence |
|------|--------|----------|
| Task 2 RED | `2e87d747` | 18 tests ran, 10 failed on assertions (e.g. `expected [] to have a length of 4`) |
| Task 2 GREEN | `3478421d` | 18/18 pass |
| Task 3 RED | `9cd6214c` | 28 tests ran, 23 failed on assertions/undefined reads from stubs |
| Task 3 GREEN | `7cea0d96` | 28/28 pass |
| Refactor | `a96e204f` | Prettier formatting only; four model files still pass 46/46 |

## Files Created/Modified

- `packages/libs/editor-impl/src/event/__tests__/fixtures.ts` — test schemas, fake event-set port, fake translator, large tree, dual-state sample
- `packages/libs/editor-impl/src/event/model/tree.ts` — flatten, find, subtree, insert, remove, move, set param/value, drop legality
- `packages/libs/editor-impl/src/event/model/normalize.ts` — key order, unsafe-key filter, non-finite rejection, size/depth limits
- `packages/libs/editor-impl/src/event/model/serialize.ts` — deterministic JSON writer, strict/JSON5 parser
- `packages/libs/editor-impl/src/event/model/validation.ts` — event id, trigger and param value validation
- `packages/libs/editor-impl/src/event/model/index.ts` — same-layer `export *`
- `packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts` — 18 tree tests
- `packages/libs/editor-impl/src/event/__tests__/model.normalize.test.ts` — 10 normalization tests
- `packages/libs/editor-impl/src/event/__tests__/model.serialize.test.ts` — 7 serialization tests
- `packages/libs/editor-impl/src/event/__tests__/model.validation.test.ts` — 11 validation tests

## Decisions Made

- `normalizeNeutralEvent` throws a readable `Error`; it returns `INeutralEvent` directly so Plan 06 can call it inline. `parseNeutralEvent` catches that error and turns it into `ok:false`.
- Nested map keys are sorted alphabetically rather than by schema declaration order, because the model layer has no registry/schema input. This keeps two construction orders byte-identical.
- Path segments index a node's body children concatenated in declaration order. With multiple bodies (`then` / `else`) this keeps the numeric `0.1.2` path unique while `indexInParent` stays the index inside the owning body.
- `insertEventBlock` is positional: `(blocks, node, parentPath, bodyId, index)`; a null `bodyId` falls back to the first body, and negative/oversized indices append.
- `moveEventBlock(blocks, fromPath, toIndex, toDepth)` derives the destination container from flattened rows, adjusts the destination index after removing the source, and returns the original array for invalid drops or no-ops.

## Deviations from Plan

### Naming additions (not registered in `06-INTERFACE-NAME.md`)

**1. [Rule 2 - Missing critical type names] Added result/port interfaces required by the plan's stated shapes**

- **Found during:** Task 1 and Task 3
- **Issue:** The plan specifies return shapes (`{ ok, value?, error? }` and `{ ok, reason }`) and fake port/translator behavior, but registers no interface names for them. The project style forbids inline object types and requires named interfaces.
- **Fix:** Added `IFakeEventSetPort`, `IFakeTranslator` (fixtures), `IEventParseResult` (serialize), `IEventValidationResult` (validation).
- **Impact:** These are exported types consumed by later plans. They should be appended to the Plan 03 naming registry before Plan 04+ relies on them.
- **Verification:** `pnpm --filter @motajs/editor-impl typecheck` passes.

**2. [Rule 2 - Missing behavior] Chose throw-on-invalid for `normalizeNeutralEvent`**

- **Found during:** Task 3
- **Issue:** The plan allows either `ok:false` or a recognizable thrown error for invalid normalization; it did not fix the choice.
- **Fix:** `normalizeNeutralEvent` throws; `parseNeutralEvent` catches and returns `ok:false` so the external parse boundary never throws.
- **Verification:** normalization tests assert `toThrow()`; serialization tests assert `parse` never throws.

**3. [Rule 2 - Determinism] Sorted nested keys instead of schema order**

- **Found during:** Task 3
- **Issue:** RESEARCH suggests schema declaration order for params/bodies/values, but `normalizeNeutralEvent` has no schema parameter.
- **Fix:** Sort nested keys alphabetically so the determinism invariant holds at this layer. A later layer may still display them in schema order.
- **Verification:** test “参数与 body 的键按字母序排列” and two-construction-order test pass.

**Total deviations:** 3 auto-fixed (type naming, normalization error channel, nested key ordering)
**Impact on plan:** No behavioral scope creep; all changes are required to compile under project style and to keep the determinism/never-throw contracts testable.

## Issues Encountered

- RED-phase stubs were required under `model/*.ts` so the failing tests fail on behavior assertions rather than module-load errors. GREEN replaced them fully; no stubs remain.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 04 (registry) can import `EVENT_TEST_SCHEMAS`, `createFakeEventSetPort` and `createFakeTranslator`.
- Plans 06–12 can treat `model/tree.ts` as the only tree mutation path and `model/normalize.ts` + `model/serialize.ts` as the only text normalization/round-trip path.
- Verified gates: 46/46 model tests, `typecheck`, `coreModuleState`, `coreImportType`, `coreBoundaries`.

## Self-Check: PASSED

- All 10 deliverable files exist.
- All 6 plan commits exist: `e57ad669`, `2e87d747`, `3478421d`, `9cd6214c`, `7cea0d96`, `a96e204f`.

---
*Phase: 06-event-editor*
*Completed: 2026-11-14*
