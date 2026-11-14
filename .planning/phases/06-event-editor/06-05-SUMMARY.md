---
phase: 06-event-editor
plan: 05
subsystem: event-set
tags: [typescript, vitest, event-set, read-only-catalog, translator-contract, raw-passthrough]

requires:
  - phase: 06-event-editor
    provides: IEventSetPort / IEventSetRecord / IEventMeta / IEventCatalog / IEventTranslator types and EVENT_INTERNAL_ID_PREFIX (Plan 02)
  - phase: 06-event-editor
    provides: createFakeEventSetPort / createFakeTranslator / createSampleNeutralEvent shared fixtures (Plan 03)
provides:
  - createEventCatalog(port) read-only query surface mapping records to IEventMeta
  - isInternal derived strictly from EVENT_INTERNAL_ID_PREFIX; never stored in host data
  - Port contract pinned by tests (single-arg write/create, read null for missing, rejection propagation)
  - Translator contract pinned by tests (byte-identical toReal, verbatim raw passthrough, non-throwing failures)
affects: [06-06, 06-07, 06-08, 06-09, 06-10, 06-12, 06-13, 06-14]

actuals:
  tokens: 2640
  tasks: 2
  commits: 3
plan_head_before: 8f9e2795de0b870961d7e790f183d2cb949e5f8a

tech-stack:
  added: []
  patterns:
    - Bare factory function `createEventCatalog(port)` returning an object literal; no class, no module state
    - Query surface re-reads the port on every call; no caching, no writes
    - Internal-event detection is prefix-derived at read time, not persisted
    - Contract tests use shared fakes; new raw fixture lives in a separate file to avoid same-wave churn

key-files:
  created:
    - packages/libs/editor-impl/src/event/eventSet.ts
    - packages/libs/editor-impl/src/event/__tests__/eventSet.test.ts
    - packages/libs/editor-impl/src/event/__tests__/translator.test.ts
    - packages/libs/editor-impl/src/event/__tests__/fixtures.eventSet.ts
  modified: []

key-decisions:
  - "createEventCatalog maps only `{ id, trigger }` from host records and derives `isInternal` from the id prefix; `data` stays opaque and untouched."
  - "Port rejections propagate unchanged — the catalog has no try/catch, matching the host-capability convention."
  - "Raw passthrough is asserted by parsing the fake translator's JSON output and deep-equalling the unknown block's `raw`, proving the payload survives translation."
  - "The raw-carrying sample lives in `fixtures.eventSet.ts`; shared `fixtures.ts` is untouched to avoid same-wave conflict with Plan 04."

patterns-established:
  - "Read-only catalog: host owns read/write, editor reads `list()`/`getMeta()` only."
  - "Missing-vs-failed split: `read` null means missing; rejected promise means transport failure."
  - "Translator failures are data (`{ ok:false, diagnostics }`), never thrown."

requirements-completed: [EVENT-01]

coverage:
  - id: D1
    description: "Read-only event catalog: list/getMeta map host records to IEventMeta, derive isInternal from @internal prefix, return null for missing ids, and propagate port rejections."
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventSet.test.ts (14 tests)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Translator contract: toNeutral success, byte-identical toReal, verbatim raw passthrough, and non-throwing ok:false failures with non-empty diagnostics."
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/translator.test.ts (5 tests)"
        status: pass
    human_judgment: false

duration: 6min
completed: 2026-11-15
status: complete
---

# Phase 6 Plan 5: Read-only event catalog and translator contract Summary

**Host-owned read/write port behind a read-only catalog plus a deterministic, non-throwing bidirectional translator contract — all pinned by 19 passing tests.**

## Performance

- **Duration:** ~6 min
- **Started:** 2026-11-15T00:05:00Z (approx)
- **Completed:** 2026-11-15T00:10:40Z (approx)
- **Tasks:** 2
- **Files modified:** 4 created, 0 modified

## Accomplishments
- `createEventCatalog(port)` gives the editor a read-only query surface: `list()` maps host records to `IEventMeta`, `getMeta(id)` returns `null` for missing ids, and every call re-reads the port (no cache, no writes).
- `isInternal` is derived strictly from `EVENT_INTERNAL_ID_PREFIX` at read time, so it never leaks into host-stored event data.
- Port rejections propagate untouched — the catalog contains no `try/catch`, keeping "missing" (`null`) distinct from "read failed" (rejection).
- Translator contract is fixed: `toNeutral` returns the neutral tree, `toReal` is byte-identical across two calls, unknown-block `raw` survives verbatim, and both directions return `{ ok:false, diagnostics }` without throwing.
- Test fixtures for raw payloads live in `fixtures.eventSet.ts`, leaving the shared `fixtures.ts` byte-for-byte unchanged for the same-wave Plan 04.

## Task Commits

Each task was committed atomically:

1. **Task 1 (RED): failing event catalog and port contract tests** - `4a9f906f` (test)
2. **Task 1 (GREEN): implement read-only event catalog** - `373acd40` (feat)
3. **Task 2: pin translator determinism and raw passthrough** - `236fad38` (test)

**Plan metadata:** commit created after this SUMMARY is written (docs: complete plan)

_Note: Task 1 is `tdd="true"`; the RED commit precedes its GREEN commit._

## Files Created/Modified
- `packages/libs/editor-impl/src/event/eventSet.ts` — `createEventCatalog` bare factory; prefix-derived `isInternal`, null on missing, passthrough rejection.
- `packages/libs/editor-impl/src/event/__tests__/eventSet.test.ts` — 14 tests: internal/author `isInternal`, missing-null, rejection propagation, read-only, re-read, and single-arg `write`/`create`/`remove` port contract.
- `packages/libs/editor-impl/src/event/__tests__/translator.test.ts` — 5 tests: `toNeutral` success, byte-identical `toReal`, raw passthrough, non-throwing failures.
- `packages/libs/editor-impl/src/event/__tests__/fixtures.eventSet.ts` — `createRawCarryingNeutralEvent` sample with an unknown block's `raw`.

## Decisions Made
- The catalog maps only `{ id, trigger }`; `data` is never inspected, matching the "editor does not assume event-set format" prohibition (D-10).
- `isInternal` is computed on read from the prefix rather than persisted, so host data stays clean.
- No module-level state and no class: the factory returns a fresh object literal per call (project style A-10).
- Raw preservation is verified by parsing the fake translator's JSON output and deep-equalling `raw`, so the test proves the payload survives rather than merely re-checking `JSON.stringify`.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- The RED run failed at module resolution (`Failed to resolve import "../eventSet"`) because the implementation did not yet exist. This is the expected first failure for a new module in a `tdd="true"` task; `workflow.tdd_mode` is `false` in this repo, so no formal RED-evidence gate applied. GREEN immediately followed and passed.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- `createEventCatalog` is ready to be re-exported by Plan 06's `src/event/index.ts` barrel (`export * from './eventSet'`), which this plan intentionally did not touch.
- `EventPanel` (Plan 06 onward) can rely on: read-only querying, `null` for missing events, propagated rejections, deterministic `toReal`, and raw passthrough.
- No blockers.

---
*Phase: 06-event-editor*
*Completed: 2026-11-15*

## Self-Check: PASSED

- All 4 created source/test files exist on disk.
- All 3 task commits (`4a9f906f`, `373acd40`, `236fad38`) exist in git history.
- `src/event/index.ts` and shared `__tests__/fixtures.ts` have zero diff against the plan head.
