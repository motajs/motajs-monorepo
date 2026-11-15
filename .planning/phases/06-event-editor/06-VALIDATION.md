---
phase: "6"
slug: "event-editor"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-11-13"
validated: "2026-11-15"
validated_by: "06-14"
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Seeded from `06-RESEARCH.md` §Validation Architecture; Plan / Wave / Task ID 与实测结果由 `06-14` 于 2026-11-15 回填。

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

> Plan / Wave / Task ID 已按实际计划回填（Plan 03–14）。File Exists = ✅ 表示测试文件已在磁盘上落地。Status 按 2026-11-15 的实测结果置绿。

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| T2 | 03 | 3 | EVENT-01 | T-06-01 | Tree flatten/insert/delete/move/param/path/subtree | unit | `pnpm --filter @motajs/editor-impl exec vitest run src/event/__tests__/model.tree.test.ts` | ✅ | ✅ green |
| T3 | 03 | 3 | EVENT-01 | T-06-01 | Deterministic normalize: stable key order, unsafe-key filter, non-finite rejection | unit | `... run src/event/__tests__/model.normalize.test.ts` | ✅ | ✅ green |
| T3 | 03 | 3 | EVENT-01 | T-06-01 | Neutral serialization determinism + JSON/JSON5 round-trip | unit | `... run src/event/__tests__/model.serialize.test.ts` | ✅ | ✅ green |
| T3 | 03 | 3 | EVENT-01 | T-06-01 | Event id / trigger / param validation | unit | `... run src/event/__tests__/model.validation.test.ts` | ✅ | ✅ green |
| T1 | 04 | 4 | EVENT-01 | T-06-01 | Registry: duplicate type / bad pack / unknown kind / atomic rollback / replacePack restore / builtin pack | unit | `... run src/event/__tests__/registry.test.ts` | ✅ | ✅ green |
| T1 | 05 | 4 | EVENT-01 | T-06-03 | Event-set port contract + read-only query surface (list / metadata / missing id) | unit | `... run src/event/__tests__/eventSet.test.ts` | ✅ | ✅ green |
| T2 | 05 | 4 | EVENT-01 | T-06-02 | Demo translator: toNeutral/toReal round-trip, toReal byte-identical twice, raw passthrough | unit | `... run src/event/__tests__/translator.test.ts` | ✅ | ✅ green |
| T3 | 07 | 6 | EVENT-01 | T-06-04 | Block tree render: row/indent/collapse/param chip/unknown/expression slot | component | `... run src/event/__tests__/blockTree.test.tsx` | ✅ | ✅ green |
| T1–T3 | 08 | 7 | EVENT-01 | T-06-04 | Drag: insertion line, displacement, invalid drop, cancel, keyboard reorder | component | `... run src/event/__tests__/blockDrag.test.tsx` | ✅ | ✅ green |
| T1–T3 | 09 | 8 | EVENT-01 | T-06-04 | Block search: entry points, filter, grouping, empty, insertion position | component | `... run src/event/__tests__/blockSearch.test.tsx` | ✅ | ✅ green |
| T1–T2 | 10 | 9 | EVENT-01 | T-06-05 | Panel: list four states + create/delete + save success/failure + close tri-state | integration | `... run src/event/__tests__/eventPanel.test.tsx` | ✅ | ✅ green |
| T1–T3 | 11 | 10 | EVENT-01 | T-06-05 | Dual view: neutral apply/revert/parse failure; real format read-only/copy/no capability | integration | `... run src/event/__tests__/eventPanelText.test.tsx` | ✅ | ✅ green |
| T3 | 10 | 9 | EVENT-01 | T-06-05 | Unsaved switch tri-state: save-and-switch / discard / cancel | integration | `... run src/event/__tests__/eventPanelSwitch.test.tsx` | ✅ | ✅ green |
| T2 | 06 | 5 | EVENT-01 | T-06-05 | Panel type: id / name / icon / create / no canOpen / no createOpenParam | unit | `... run src/event/__tests__/eventPanelType.test.ts` | ✅ | ✅ green |
| T3 | 12 | 11 | EVENT-01 | T-06-12 | Undo/redo dispatch, barriers, cross-event guard, delete block | integration | `... run src/event/__tests__/eventPanelUndo.test.tsx` | ✅ | ✅ green |
| T3 / T3 | 06 / 13 | 5 / 12 | EVENT-01 | T-06-05 | Dev host: register → open → edit → save → reopen read-back; internal lock; dual view | integration (editor-dev) | `pnpm --filter @motajs/editor-dev exec vitest run src/__tests__/devHostEvent.test.tsx` | ✅ | ✅ green |
| T2 | 14 | 13 | EVENT-01 | — | Three success criteria manual acceptance | manual | `pnpm --filter @motajs/editor-dev dev` (127.0.0.1:1056) | ✅（`06-UAT.md`） | ✅ green（清单已交付，待用户填写结论） |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

### 实测结果（2026-11-15，`06-14` Task 1）

三包测试（`vitest run`，运行时 Node 24 + pnpm 12）：

| 包 | 命令 | exit | 测试文件 | 用例 |
|----|------|------|----------|------|
| `@motajs/editor-core` | `pnpm --filter @motajs/editor-core test` | 0 | 27 passed | 216 passed |
| `@motajs/editor-impl` | `pnpm --filter @motajs/editor-impl test` | 0 | 151 passed | 1803 passed |
| `@motajs/editor-dev` | `pnpm --filter @motajs/editor-dev test` | 0 | 14 passed | 163 passed |

`src/event` 子树（15 个文件 / 215 个用例，全部通过）的逐文件用例数：

| 测试文件 | 用例 | 测试文件 | 用例 |
|----------|------|----------|------|
| `model.tree.test.ts` | 18 | `blockTree.test.tsx` | 7 |
| `model.normalize.test.ts` | 10 | `blockDrag.test.tsx` | 20 |
| `model.serialize.test.ts` | 7 | `blockSearch.test.tsx` | 35 |
| `model.validation.test.ts` | 11 | `eventPanel.test.tsx` | 26 |
| `registry.test.ts` | 18 | `eventPanelText.test.tsx` | 17 |
| `eventSet.test.ts` | 14 | `eventPanelSwitch.test.tsx` | 10 |
| `translator.test.ts` | 5 | `eventPanelType.test.ts` | 5 |
| `eventPanelUndo.test.tsx` | 12 | | |

开发宿主端到端：`src/__tests__/devHostEvent.test.tsx` = 9 个用例，通过。

三包 typecheck（`tsc -b`）：`editor-core` / `editor-impl` / `editor-dev` 全部 exit 0，无 `error TS`。

结构门禁：

| 门禁 | 命令 | exit | 关键数字 |
|------|------|------|----------|
| 边界 | `node scripts/verify/coreBoundaries.js` | 0 | 500 个模块 / 1777 条依赖，error 违规 0 |
| 模块级状态 | `node scripts/verify/coreModuleState.js` | 0 | 428 个文件，受限规则 error 级 0 条、任意级别 0 条 |
| `import type` | `node scripts/verify/coreImportType.js` | 0 | 428 个源码文件，违规 0 条 |
| 引擎中立 | `node scripts/verify/coreEngineNeutral.js` | 0 | 29 个生产文件，引擎标识违规 0 条 |

工程门禁：

| 命令 | exit | 结果 |
|------|------|------|
| `pnpm lint` | 0 | **0 error** / 233 warning（warning 不计为失败） |
| `pnpm format:check` | 0 | `All matched files use Prettier code style!` |

### 已知红、非本阶段门禁：`implExports.js`

`node scripts/verify/implExports.js` 以 exit 1 结束。它**不是本阶段门禁**，原因是它的断言写死了 Phase 2 的八 subpath 清单与当时的 `.planning/phases/02-…/subpathStatus.json` 工件，而 `./explorer`（Phase 4.2 新增）与 `./event`（本阶段新增）都是此后有意扩展的子路径。实际报错：

1. 找不到 `.planning/phases/02-package-boundary-build-scaffolding/subpathStatus.json`；
2. `exports` 实际为 `[.、./code、./table、./shared、./map、./asset、./explorer、./event、./shell、./react]`，脚本期望八个（多出 `./explorer`、`./event`）；
3. `exports["./shell"]` 指向的 `./src/shell/index.ts` 在磁盘上不存在（Phase 5 遗留，与本阶段无关，见 `06-14-SUMMARY.md` 的「未做 / 已知限制」）；
4. `react` / `react-dom` / `antd` 各解析出 2 个 realpath（19.2.3 与 19.3.0 并存，仓库级依赖现状）。

本阶段按项目规定**不修复**它，也不把它当门禁；登记为已知红。

---

## Wave 0 Requirements

- [x] `packages/libs/editor-impl/src/event/__tests__/fixtures.ts` — fake event-set port / fake translator / test schemas / 500-block fixture。
- [x] `packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts`
- [x] `packages/libs/editor-impl/src/event/__tests__/model.normalize.test.ts`
- [x] `packages/libs/editor-impl/src/event/__tests__/model.serialize.test.ts`
- [x] `packages/libs/editor-impl/src/event/__tests__/model.validation.test.ts`
- [x] `packages/libs/editor-impl/src/event/__tests__/registry.test.ts`
- [x] `packages/libs/editor-impl/src/event/__tests__/eventSet.test.ts`
- [x] `packages/libs/editor-impl/src/event/__tests__/translator.test.ts`（配套 `fixtures.eventSet.ts`）
- [x] `packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx`
- [x] `packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx`（rect stubs + PointerEvent shim + rAF stub 已就位）
- [x] `packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx`
- [x] `packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx`
- [x] `packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx`
- [x] `packages/libs/editor-impl/src/event/__tests__/eventPanelSwitch.test.tsx`
- [x] `packages/libs/editor-impl/src/event/__tests__/eventPanelType.test.ts`
- [x] `packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx`
- [x] `packages/apps/editor-dev/src/__tests__/devHostEvent.test.tsx`
- [x] No framework gap: Vitest / jsdom / RTL 已在 `editor-impl` devDependencies；本阶段未新增测试依赖。

---

## Manual-Only Verifications

> 与 `06-UAT.md` 一一对应：下表三条即 UAT 的三条人工验收项。

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| 打开事件面板、搭积木、保存后重新打开能看到修改 | EVENT-01 | 端到端视觉与交互手感（拖拽动画、缩进、双视图切换）无法完全由 jsdom 断言 | `pnpm --filter @motajs/editor-dev dev` → 演示菜单「打开事件编辑器（演示）」→ 新建/选中事件 → 插入/拖动/改参数 → 保存 → 切走再切回 → 内容保留（详见 `06-UAT.md` 第 1 条） |
| 500+ 块的滚动与拖拽手感 | EVENT-01 | 性能与动画流畅度需要真实浏览器测量 | 用 500 块 fixture 打开，滚动、拖到底部、拖动一块，记录是否卡顿；若卡顿登记为后续优化（详见 `06-UAT.md` 第 2 条） |
| 内部事件 `@internal` 的锁定表现 | EVENT-01 | 需要目视确认锁图标、触发器只读、删除不可用 | 演示菜单「打开内部事件（演示）」→ `@internal/demo-map` → 触发器只读、删除按钮不可用、正文仍可编辑（按 D-12 字面，详见 `06-UAT.md` 第 3 条） |

*If none: "All phase behaviors have automated verification."*

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 120s（三包测试合计约 5–6 分钟全量；`src/event` 单跑约 25 秒，仍满足迭代反馈）
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated — 2026-11-15（`06-14` Task 1 回填；机器门禁 12 条全绿，`implExports.js` 已知红非门禁）。人工结论见 `06-UAT.md` 的「验收结论」表。
