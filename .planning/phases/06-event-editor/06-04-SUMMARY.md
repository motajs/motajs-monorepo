---
phase: 06-event-editor
plan: 04
subsystem: event-registry
tags: [typescript, vitest, registry, validation, atomic-commit, builtin-blocks]

requires:
  - phase: 06-event-editor
    provides: event types, constants, subpath export and dependency boundaries (Plan 02)
  - phase: 06-event-editor
    provides: model-layer param validation and shared test fixtures (Plan 03)
provides:
  - Per-instance BlockRegistry with two-level registration, diagnostics and atomic failure
  - replacePack rollback semantics and single-block registerBlock sugar
  - createBuiltinEventPack factory with 7 engine-neutral built-in blocks
  - Registry barrel and event root barrel exporting BlockRegistry / createBuiltinEventPack
affects: [06-05, 06-06, 06-07, 06-08, 06-09, 06-10, 06-12, 06-14]

actuals:
  tokens: 6713
  tasks: 2
  commits: 3
plan_head_before: c06a1bc61d4ab8627373e100345a837e4dbf3700

tech-stack:
  added: []
  patterns:
    - Validate-then-commit registry: validation is read-only, maps are written only after zero errors
    - Per-instance Map fields; no module-level mutable containers
    - Diagnostics objects instead of thrown errors; caller reads `ok`
    - Factory-returned built-in pack (fresh objects/arrays per call)

key-files:
  created:
    - packages/libs/editor-impl/src/event/registry/registry.ts
    - packages/libs/editor-impl/src/event/registry/builtin.ts
    - packages/libs/editor-impl/src/event/registry/index.ts
    - packages/libs/editor-impl/src/event/__tests__/registry.test.ts
  modified:
    - packages/libs/editor-impl/src/event/index.ts

key-decisions:
  - "registerPack rejects an already-registered pack id with `pack.duplicate-id`; replacePack is the only in-place override path"
  - "replacePack validates before removing the previous pack, so a failed replacement never mutates state (stronger than remove-then-restore)"
  - "Default-value validation reuses validateEventParamValue from the model layer instead of duplicating param-kind rules"
  - "Pack size is capped by EVENT_MAX_BLOCKS; empty/non-array blocks, empty id and non-positive version are errors"
  - "Built-in pack id is `builtin:event-generic`, version 1; every createBuiltinEventPack() call returns new objects and arrays"

patterns-established:
  - "Registry never throws: every failure returns { ok:false, diagnostics, registeredBlockTypes: [] } and leaves maps untouched"
  - "Built-in and injected blocks share one registration/query path"
  - "Registry only looks up schemas; translators do not depend on it (unknown blocks can pass through)"

requirements-completed: [EVENT-01]

coverage:
  - id: D1
    description: "BlockRegistry with registerBlock/registerPack/replacePack/listSchemas/getSchema, diagnostics and atomic rollback"
    requirement: "EVENT-01"
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/registry.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "createBuiltinEventPack factory exposing 7 engine-neutral built-in blocks through the same registerPack path"
    requirement: "EVENT-01"
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/registry.test.ts"
        status: pass
    human_judgment: false

duration: 15min
completed: 2026-11-14
status: complete
---

# Phase 6 Plan 04: Event Block Registry Summary

**Per-instance block registry with validate-then-commit atomicity, replacePack rollback, and a factory-built 7-block generic pack registered through the same public path**

## Performance

- **Duration:** 15 min
- **Started:** 2026-11-14T23:44:00+08:00
- **Completed:** 2026-11-14T23:59:00+08:00
- **Tasks:** 2
- **Files modified:** 5 (4 created, 1 modified)

## Accomplishments

- `BlockRegistry` keeps its schema and pack maps on the instance; nothing mutable lives at module scope.
- Every failure (duplicate type, invalid pack id/version/blocks, unknown param kind, duplicate param/body/value id, default-value type mismatch) becomes a diagnostic and returns `{ ok:false, diagnostics, registeredBlockTypes: [] }`.
- Validation is read-only and runs before any map write; the tests assert `listSchemas()` is unchanged after every failure.
- `replacePack` validates against the same id before removing the old pack, so a failed replacement leaves the previous pack fully usable.
- `createBuiltinEventPack()` registers `control.if` / `control.loop` / `control.return` / `data.variable` / `data.text` / `call.externalEvent` / `comment.note` through the ordinary `registerPack` path, and returns fresh objects and arrays on each call.
- Root event barrel now exposes `BlockRegistry` and `createBuiltinEventPack`.

## Task Commits

Each task was committed atomically; Task 1 followed RED → GREEN.

1. **Task 1 RED: failing registry tests** - `91453c6d` (test)
2. **Task 1 GREEN: implement BlockRegistry** - `f77f06c9` (feat)
3. **Task 2: builtin pack + barrels + builtin tests** - `80cb51bf` (feat)

**Plan metadata:** committed after this summary (docs: complete plan)

## TDD Gate Compliance

| Gate | Commit | Evidence |
|------|--------|----------|
| Task 1 RED | `91453c6d` | `registry.test.ts` suite failed to load because `../registry/registry` did not exist (1 failed suite, 0 tests) |
| Task 1 GREEN | `f77f06c9` | 14/14 registry tests pass after implementation |
| Task 2 tests | `80cb51bf` | 18/18 registry + builtin tests pass |

`workflow.tdd_mode` is disabled in project config, so the CLI RED-evidence gate was not enforced. The RED run was a module-resolution failure rather than an assertion-level failure because the plan's TDD task starts from a not-yet-created implementation file.

## Files Created/Modified

- `packages/libs/editor-impl/src/event/registry/registry.ts` — `BlockRegistry`: validation, diagnostics, atomic commit, replace rollback, query
- `packages/libs/editor-impl/src/event/registry/builtin.ts` — `createBuiltinEventPack()` with 7 built-in generic blocks
- `packages/libs/editor-impl/src/event/registry/index.ts` — same-layer barrel (`export *`)
- `packages/libs/editor-impl/src/event/index.ts` — appended `export * from './registry'`
- `packages/libs/editor-impl/src/event/__tests__/registry.test.ts` — 18 tests covering success, every failure class, rollback and builtin pack

## Decisions Made

- `registerPack` treats a repeated pack id as an error (`pack.duplicate-id`) and directs callers to `replacePack`; this prevents accidentally orphaning another pack's block types.
- `replacePack` performs full validation before removing the previous pack. The plan's "回滚" requirement is satisfied more strongly: on failure nothing changes.
- Param default values are checked with the existing `validateEventParamValue` from the model layer, so registry and UI agree on kind rules (finite numbers, string/boolean/point/list shapes).
- A pack may not exceed `EVENT_MAX_BLOCKS`; this is the concrete denial-of-service mitigation for the threat register.
- The built-in pack id `builtin:event-generic` and the diagnostic code strings are internal literals, not exported symbols, so they were not added to `06-INTERFACE-NAME.md`.

## Deviations from Plan

None - behavior matches the plan as written. Two implementation notes:

### Naming / implementation notes

**1. New internal names added without `06-INTERFACE-NAME.md` registration**

- **Found during:** Task 1
- **Names:** `IDiagnosticInit` (module-private helper interface), `createErrorDiagnostic`, `isKnownParamKind` (module-private helpers), diagnostic `code` strings, built-in pack id `builtin:event-generic`.
- **Reason:** None of these are exported or consumed outside `registry/`; the naming register covers exported/important names. All plan-registered names (`BlockRegistry`, `createBuiltinEventPack`, 7 type ids, slot ids) are used verbatim.
- **Verification:** `eslint` passes with no unused exports; `tsc -b` passes.

**2. Test comments added to every `it`**

- **Found during:** Task 1
- **Note:** Existing model tests do not carry per-`it` comments, but the project code style and this plan require a one-line `//` comment before each `it`. The new test file follows the plan.

---

**Total deviations:** 0 behavioral; 2 implementation notes above.
**Impact on plan:** None. No scope creep, no new dependencies, no API changes beyond the registered surface.

## Issues Encountered

- The strict TDD gate could have classified the initial RED run as a load failure. Because `workflow.tdd_mode` is off and the plan's task starts from a missing file, the RED commit was kept as the historical test-first commit and GREEN immediately followed.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 05 can build the event-set port and catalog without touching the registry.
- Plans 06–14 can call `new BlockRegistry()` from the composition root, then `registry.registerPack(createBuiltinEventPack())`, and read schemas via `getSchema` / `listSchemas`.
- Verified gates: 18/18 registry tests, full `@motajs/editor-impl` suite 1652/1652, `typecheck`, `coreModuleState`, `coreBoundaries`, `coreImportType`.

## Self-Check: PASSED

- All 5 deliverable files exist.
- All 3 plan commits exist: `91453c6d`, `f77f06c9`, `80cb51bf`.

---
*Phase: 06-event-editor*
*Completed: 2026-11-14*
