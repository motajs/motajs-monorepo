---
phase: 06-event-editor
plan: 09
subsystem: ui
tags: [event-editor, search, antd-popover, pure-functions, tanstack-store]
requires:
  - phase: 06-event-editor
    plan: 08
    provides: flattened rows, pointer/keyboard reorder and the cached EventPanelView component
  - phase: 06-event-editor
    plan: 07
    provides: EventPanel store, BlockTree / BlockRow rendering and the search anchor types
provides:
  - Pure search model: filter / group / highlight fragments / insert-anchor resolution
  - BlockSearchPopover with grouping, keyboard selection, empty state and safe <mark> highlighting
  - EventPanel.openSearch / setSearchQuery / insertBlock wiring and five search entry points
  - 35-case test file covering pure functions, popover behaviour and real-panel insertion
affects: [06-event-editor verification, future event search enhancements]
actuals:
  tokens: 10946
  tasks: 3
  commits: 5
tech-stack:
  added: []
  patterns:
    - "Search reads only IBlockRegistry.listSchemas(); schema is data and never executed"
    - "Highlight returns { text, matched } fragments rendered as React text nodes, never HTML"
    - "View has no panel instance: onPick -> props.onInsertBlock -> cached callback -> EventPanel.insertBlock"
    - "Selected path is written only through EventPanel.selectRow, including after insertion"
key-files:
  created:
    - packages/libs/editor-impl/src/event/model/search.ts
    - packages/libs/editor-impl/src/event/components/BlockSearchPopover.tsx
    - packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx
  modified:
    - packages/libs/editor-impl/src/event/model/index.ts
    - packages/libs/editor-impl/src/event/components/index.ts
    - packages/libs/editor-impl/src/event/components/BlockRow.tsx
    - packages/libs/editor-impl/src/event/components/EventPanelView.tsx
    - packages/libs/editor-impl/src/event/eventPanel.ts
key-decisions:
  - "Missing category groups under 「其他」 per PLAN / UI-SPEC, overriding the older types.ts comment that said 「数据」"
  - "BodyEnd prefers the first empty body, otherwise the last body, so the inline 添加子块 button lands in the empty body it belongs to"
  - "ValueSlot prefers the first unfilled slot and falls back to the first slot; insertion replaces the slot with a Blocks array"
  - "Row-tail + is rendered only when every declared body already has children, avoiding duplicate event-block-add-child-{path} ids"
  - "Value-slot insertion selects the owning row, because slot children have no addressable path in the current flattening"
patterns-established:
  - "Search model stays pure: no DOM, no React, no module-level mutable state"
  - "Search results are recomputed from the registry on every query change, never cached at module level"
  - "Insertion returns no-op when the anchor resolves outside the current rows or the registry has no schema"
requirements-completed: [EVENT-01]
coverage:
  - id: D1
    description: "Filter schemas by label / type id / keywords, group builtin-first with injected and 其他 buckets, split labels into highlight fragments, resolve AfterRow / BodyEnd / ValueSlot anchors"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx#积木搜索过滤 / 分组 / 高亮 / 插入锚点"
        status: pass
    human_judgment: false
  - id: D2
    description: "Block search popover with grouped results, ArrowUp/Down/Enter/Escape, click insert, 没有匹配的积木。 empty state and <mark> highlighting"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx#积木搜索弹层"
        status: pass
    human_judgment: true
    rationale: "Tests pin structure and keyboard behaviour; popover placement, 320px width and highlight contrast need visual acceptance"
  - id: D3
    description: "Insert a block from the view bar, empty tree, container +, empty body and value slot, then save the changed tree to the event set port"
    requirement: EVENT-01
    verification:
      - kind: integration
        ref: "packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx#真实面板插入"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx#选中行之后同深度插入 / body 末尾 / 值槽锚点"
        status: pass
    human_judgment: false
  - id: D4
    description: "Selected block after insertion and dirty state through the real panel"
    requirement: EVENT-01
    verification:
      - kind: integration
        ref: "packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx#从视图条搜索插入到选中行之后"
        status: pass
    human_judgment: false
duration: 14min
completed: 2026-11-15
status: complete
---

# Phase 06 Plan 09: Block Search Summary

**Block search now filters 500+ registered blocks by name / type id / keyword, groups them into 流程 / 数据 / 调用 / 注释 plus injected packs, and inserts a schema-default block at the selected row, a body end or a value slot.**

## Performance

- **Duration:** 14 min
- **Started:** 2026-11-15T07:45:54Z
- **Completed:** 2026-11-15T08:00:07Z
- **Tasks:** 3
- **Files modified:** 8 (3 created, 5 modified)

## Accomplishments

- `model/search.ts` exposes `filterEventBlockSchemas`, `groupEventSearchItems`, `highlightEventSearchLabel` and `resolveEventInsertAnchor`; all pure, DOM-free and module-state-free.
- `BlockSearchPopover` renders grouped results with name / type id / category, supports ↑ / ↓ / Enter / Escape and mouse click, shows 「没有匹配的积木。」 and highlights matches only through `<mark>` around React text nodes.
- `EventPanel.openSearch` now publishes real groups, `EventPanel.setSearchQuery` recomputes them, and `EventPanel.insertBlock` inserts with schema defaults, closes search and selects the new block through `EventPanel.selectRow`.
- All five entries (view-bar search, empty tree, container `+`, empty body, value slot) reach `onOpenSearch` with the right anchor; the view inserts only through `props.onInsertBlock`.

## Task Commits

Each task was committed atomically, with Task 1 split into RED and GREEN:

1. **Task 1 RED: failing pure-model tests** - `d21faf1c` (test)
2. **Task 1 GREEN: pure search model** - `4cae2125` (feat)
3. **Task 2: search popover component** - `8f44a201` (feat)
4. **Task 3: panel insertion wiring and real-panel tests** - `b92ae347` (feat)
5. **Task 3 follow-up: empty-tree entry test** - `ca796a6e` (test)

**Plan metadata:** committed separately as `docs(06-09): complete block search plan`

## Files Created/Modified

- `search.ts` - filter / group / highlight fragments / anchor resolution, all pure.
- `BlockSearchPopover.tsx` - antd Popover content with grouped results, keyboard selection and empty state.
- `eventPanel.ts` - `openSearch` completed, `setSearchQuery`, `insertBlock`, `closeSearch`, `createBlockNode`, three cached view callbacks.
- `EventPanelView.tsx` - 「搜索积木」 toolbar button and conditional `BlockSearchPopover` mount while `state.search.open`.
- `BlockRow.tsx` - row-tail `+` for containers whose bodies all have children, anchored to `BodyEnd`.
- `model/index.ts` / `components/index.ts` - new barrels.
- `blockSearch.test.tsx` - 35 cases: pure functions, popover behaviour, five real-panel insertion positions.

## Decisions Made

- Missing `category` groups under 「其他」 per PLAN and UI-SPEC §6; `types.ts` still carries the older 「数据」 comment and is intentionally untouched in this plan.
- `BodyEnd` prefers the first empty body, then the last body. This makes the inline 「添加子块」 button of `control.if` behave correctly once one body fills up, without adding a body id to the anchor type.
- `ValueSlot` prefers the first unfilled slot and replaces it with `{ kind: Blocks, blocks: [...existing, node] }`.
- The row-tail `+` only renders when every declared body has children so `event-block-add-child-{path}` is never duplicated with the inline empty-body button.
- Value-slot insertion selects the owning row because value-slot children are flattened with local paths and are not addressable by `selectRow`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Added the row-tail `+` in `BlockRow.tsx`**
- **Found during:** Task 3 (entry wiring)
- **Issue:** The plan lists five entries but `files_modified` omitted `BlockRow.tsx`; the container `+` cannot be rendered from `BlockTree.tsx` without breaking the row layout.
- **Fix:** Added a row-tail `+` button that reports `{ kind: BodyEnd, targetPath: row.path }`, rendered only when all declared bodies already have children.
- **Files modified:** `BlockRow.tsx`
- **Verification:** `从容器块加号插入到 body 末尾` passes against the real panel.
- **Committed in:** `b92ae347`

**2. [Rule 2 - Missing Critical] Kept `BlockTree.tsx` unchanged**
- **Found during:** Task 3
- **Issue:** The entry wiring lives in `BlockRow` (container `+`, empty body, value slot), so `BlockTree.tsx` already forwards `onOpenSearch` and needed no edit.
- **Fix:** No code change; the empty-tree button and `BlockRow` forwarding were already correct from Plan 07.
- **Verification:** Empty-tree, container, empty-body and value-slot real-panel tests all pass.
- **Committed in:** `b92ae347`, `ca796a6e`

### Naming

The plan named the functions but not their return shapes. Two **non-exported** interfaces were declared inside `search.ts` (`IEventSearchLabelFragment`, `IEventInsertLocation`) so no new public names enter the barrel or the naming registry.

## TDD Gate Compliance

- **RED:** `d21faf1c` — 16 failed / 5 passed; failures were assertions on the planned behaviour (filter, group order, fragments, anchors), not import or syntax errors.
- **GREEN:** `4cae2125` — 21/21 passed; typecheck and `coreModuleState` passed.
- **REFACTOR:** none needed.

## Verification Evidence

- `pnpm --filter @motajs/editor-impl exec vitest run src/event/__tests__/blockSearch.test.tsx` → 35 passed (exit 0).
- `pnpm --filter @motajs/editor-impl exec vitest run src/event` → 11 files / 149 tests passed (exit 0).
- `pnpm --filter @motajs/editor-impl typecheck` → exit 0.
- `node scripts/verify/coreModuleState.js` → exit 0 (0 restricted-rule errors on the real tree).
- `pnpm exec eslint` on all changed event files → exit 0.
- `pnpm exec prettier --check` on all changed event files → all formatted.

## Issues Encountered

- antd `Popover` also reports `onOpenChange(false)` when Escape is pressed, so `onClose` can be invoked twice; the component-level test asserts `toHaveBeenCalled()` and the panel close is idempotent.
- A schema-declared body that is missing from `node.bodies` cannot be targeted precisely, because `IEventSearchAnchor` carries no body id; `BodyEnd` chooses among existing body keys (first empty, else last). No data is lost and the tested containers behave correctly.

## Next Phase Readiness

- Search and insertion are usable from every designed entry and covered by real-panel tests.
- Remaining event work: undo/redo integration and row-tail delete (planned for later plans).

## Self-Check: PASSED

- Created files exist: `search.ts`, `BlockSearchPopover.tsx`, `blockSearch.test.tsx`, `06-09-SUMMARY.md`.
- Commits exist: `d21faf1c`, `4cae2125`, `8f44a201`, `b92ae347`, `ca796a6e`.
- Verified commands: blockSearch vitest 35/35, event suite 149/149, typecheck exit 0, `coreModuleState` exit 0, ESLint exit 0, Prettier check clean.
