---
phase: "6"
slug: "event-editor"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-11-13"
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Seeded from `06-RESEARCH.md` §Validation Architecture. The planner fills Plan/Wave/Task IDs when `06-*-PLAN.md` files exist.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4 (catalog `^4.0.16`) |
| **Config file** | `packages/libs/editor-impl/vitest.config.ts` (jsdom + `mapPolyfill` + `css: true`); `packages/apps/editor-dev/vitest.config.ts` (jsdom + `mapPolyfill` + `testTimeout: 15000`) |
| **Quick run command** | `pnpm --filter @motajs/editor-impl test` (add `pnpm --filter @motajs/editor-dev test` when dev host changes) |
| **Full suite command** | `pnpm test` (recursive all packages) |
| **Estimated runtime** | ~90–120 seconds for the three-package gate; ~30–60 seconds for editor-impl alone |

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter @motajs/editor-impl test` (or the narrower `src/event` path while iterating).
- **After every plan wave:** Run `pnpm test && pnpm typecheck && pnpm lint && node scripts/verify/coreBoundaries.js && node scripts/verify/coreModuleState.js && node scripts/verify/coreImportType.js && node scripts/verify/coreEngineNeutral.js`.
- **Before `/gsd-verify-work`:** Full suite must be green; plus `pnpm format:check`.
- **Max feedback latency:** ~120 seconds.

---

## Per-Task Verification Map

> Task IDs, Plan and Wave are assigned by the planner. File Exists = ❌ W0 until the Wave 0 stubs land.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| TBD | TBD | 0 | EVENT-01 | T-06-01 | Tree flatten/insert/delete/move/param/path/subtree | unit | `pnpm --filter @motajs/editor-impl exec vitest run src/event/__tests__/model.tree.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | 0 | EVENT-01 | T-06-01 | Deterministic normalize: stable key order, unsafe-key filter, non-finite rejection | unit | `... run src/event/__tests__/model.normalize.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | 0 | EVENT-01 | T-06-01 | Neutral serialization determinism + JSON/JSON5 round-trip | unit | `... run src/event/__tests__/model.serialize.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | 0 | EVENT-01 | T-06-01 | Event id / trigger / param validation | unit | `... run src/event/__tests__/model.validation.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | 0 | EVENT-01 | T-06-01 | Registry: duplicate type / bad pack / unknown kind / atomic rollback / replacePack restore / builtin pack | unit | `... run src/event/__tests__/registry.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | 0 | EVENT-01 | T-06-03 | Event-set port contract + read-only query surface (list / metadata / missing id) | unit | `... run src/event/__tests__/eventSet.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | 0 | EVENT-01 | T-06-02 | Demo translator: toNeutral/toReal round-trip, toReal byte-identical twice, raw passthrough | unit | `... run src/event/__tests__/translator.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | 1 | EVENT-01 | T-06-04 | Block tree render: row/indent/collapse/param chip/unknown/expression slot | component | `... run src/event/__tests__/blockTree.test.tsx` | ❌ W0 | ⬜ pending |
| TBD | TBD | 1 | EVENT-01 | T-06-04 | Drag: insertion line, displacement, invalid drop, cancel, keyboard reorder | component | `... run src/event/__tests__/blockDrag.test.tsx` | ❌ W0 | ⬜ pending |
| TBD | TBD | 1 | EVENT-01 | T-06-04 | Block search: entry points, filter, grouping, empty, insertion position | component | `... run src/event/__tests__/blockSearch.test.tsx` | ❌ W0 | ⬜ pending |
| TBD | TBD | 2 | EVENT-01 | T-06-05 | Panel: list four states + create/delete + save success/failure + close tri-state | integration | `... run src/event/__tests__/eventPanel.test.tsx` | ❌ W0 | ⬜ pending |
| TBD | TBD | 2 | EVENT-01 | T-06-05 | Dual view: neutral apply/revert/parse failure; real format read-only/copy/no capability | integration | `... run src/event/__tests__/eventPanelText.test.tsx` | ❌ W0 | ⬜ pending |
| TBD | TBD | 2 | EVENT-01 | T-06-05 | Unsaved switch tri-state: save-and-switch / discard / cancel | integration | `... run src/event/__tests__/eventPanelSwitch.test.tsx` | ❌ W0 | ⬜ pending |
| TBD | TBD | 2 | EVENT-01 | T-06-05 | Panel type: id / name / icon / create / no canOpen / no createOpenParam | unit | `... run src/event/__tests__/eventPanelType.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | 2 | EVENT-01 | T-06-12 | Undo/redo dispatch, barriers, cross-event guard, delete block | integration | `... run src/event/__tests__/eventPanelUndo.test.tsx` | ❌ W0 | ⬜ pending |
| TBD | TBD | 3 | EVENT-01 | T-06-05 | Dev host: register → open → edit → save → reopen read-back; internal lock; dual view | integration (editor-dev) | `pnpm --filter @motajs/editor-dev exec vitest run src/__tests__/devHostEvent.test.tsx` | ❌ W0 | ⬜ pending |
| TBD | TBD | 3 | EVENT-01 | — | Three success criteria manual acceptance | manual | `pnpm --filter @motajs/editor-dev dev` (127.0.0.1:1056) | ❌ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `packages/libs/editor-impl/src/event/__tests__/fixtures.ts` — fake event-set port / fake translator / test schemas / 500-block fixture.
- [ ] `packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts`
- [ ] `packages/libs/editor-impl/src/event/__tests__/model.normalize.test.ts`
- [ ] `packages/libs/editor-impl/src/event/__tests__/model.serialize.test.ts`
- [ ] `packages/libs/editor-impl/src/event/__tests__/model.validation.test.ts`
- [ ] `packages/libs/editor-impl/src/event/__tests__/registry.test.ts`
- [ ] `packages/libs/editor-impl/src/event/__tests__/eventSet.test.ts`
- [ ] `packages/libs/editor-impl/src/event/__tests__/translator.test.ts`
- [ ] `packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx`
- [ ] `packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx` (needs rect stubs + PointerEvent shim + rAF stub)
- [ ] `packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx`
- [ ] `packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx`
- [ ] `packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx`
- [ ] `packages/libs/editor-impl/src/event/__tests__/eventPanelSwitch.test.tsx`
- [ ] `packages/libs/editor-impl/src/event/__tests__/eventPanelType.test.ts`
- [ ] `packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx`
- [ ] `packages/apps/editor-dev/src/__tests__/devHostEvent.test.tsx`
- [ ] No framework gap: Vitest / jsdom / RTL already in `editor-impl` devDependencies; no new test dependency.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| 打开事件面板、搭积木、保存后重新打开能看到修改 | EVENT-01 | 端到端视觉与交互手感（拖拽动画、缩进、双视图切换）无法完全由 jsdom 断言 | `pnpm --filter @motajs/editor-dev dev` → 打开演示菜单 → 新建/选中事件 → 插入/拖动/改参数 → 保存 → 切走再切回 → 内容保留 |
| 500+ 块的滚动与拖拽手感 | EVENT-01 | 性能与动画流畅度需要真实浏览器测量 | 用 500 块 fixture 打开，滚动、拖到底部、拖动一块，记录是否卡顿；若卡顿登记为后续优化 |
| 内部事件 `@internal` 的锁定表现 | EVENT-01 | 需要目视确认锁图标、触发器只读、删除不可用 | 打开一个 `@internal` 演示事件，确认触发器只读、删除按钮不可用、正文仍可编辑（按 D-12 字面） |

*If none: "All phase behaviors have automated verification."*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
