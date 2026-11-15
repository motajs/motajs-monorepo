---
phase: 06-event-editor
plan: 15
subsystem: api
tags: [event-editor, types, interface-contract, path-grammar, naming-registry]

# Dependency graph
requires:
  - phase: 06-event-editor
    provides: 事件编辑器全部实现与收口（模型 / 注册表 / 积木树 / 面板 / 双视图 / 撤销 / 样式 / 开发宿主）
provides:
  - EventBlockPath 的值槽段语法登记（`0#value.0`、`0#value.0#inner.1`）与三条转义规则（`%`→`%25`、`#`→`%23`、`.`→`%2E`）
  - IEventSearchAnchor 的可选 `bodyId` / `slotId`（Plan 20 的入参来源）
  - IEventToolbarProps 的可选 `textError`（Plan 21 保存禁用第四条的入参来源）
  - 删除 IEventPanelViewState.readonly / IEventToolbarProps.readonly 及只读禁用保存分支（D-12 正文可编辑）
  - 06-INTERFACE-NAME.md 的 Plan 15 节补齐「只做接口、行为在 Plan 16–23」声明
affects: [06-event-editor, editor-impl]

actuals:
  tokens: 2719
  tasks: 2
  commits: 2
  plan_head_before: bc80097c291bc89139b4d450aff2366b345108cc

tech-stack:
  added: []
  patterns:
    - "接口收口计划只落类型、注释与登记表；为保持 typecheck 绿而必须同步的删改限定在同一批调用点，且不改变行为"
    - "路径语法在类型注释与命名登记表两处同时写死，后续实现（Plan 17）以两处一致为准"

key-files:
  created:
    - .planning/phases/06-event-editor/06-15-SUMMARY.md
  modified:
    - packages/libs/editor-impl/src/event/types.ts
    - packages/libs/editor-impl/src/event/eventPanel.ts
    - packages/libs/editor-impl/src/event/components/EventEditorView.tsx
    - packages/libs/editor-impl/src/event/components/EventToolbar.tsx
    - packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx
    - .planning/phases/06-event-editor/06-INTERFACE-NAME.md

key-decisions:
  - "EventBlockPath 的值槽段用 `#` 作前缀，值槽 id 按 `%`→`%25`、`#`→`%23`、`.`→`%2E` 转义，路径因此可按 `.` 与 `#` 无歧义拆分"
  - "删掉 readonly 而不是把它置 true：给 @internal 置 true 会连带禁用保存，违反 D-12「正文可编辑」；内部触发器锁定由 setTrigger 前缀守卫承担"
  - "readonly 删除后保存禁用只剩「正在保存」「没有未保存的改动」两条，第四条（非法文本草稿）留给 Plan 21"

requirements-completed: [EVENT-01]

coverage:
  - id: D1
    description: "EventBlockPath 注释写死值槽段语法与三条转义规则（0#value.0 / 0#value.0#inner.1 / %→%25、#→%23、.→%2E）"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "node -e \"…types.ts contains 0#value.0 …\" → types ok"
        status: pass
      - kind: unit
        ref: "pnpm --filter @motajs/editor-impl typecheck（exit 0）"
        status: pass
    human_judgment: false
  - id: D2
    description: "IEventSearchAnchor 增加可选 bodyId / slotId，IEventToolbarProps 增加可选 textError，均带 jsDoc；旧调用点零改动"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "node -e \"…types.ts contains readonly bodyId?: / readonly slotId?: / readonly textError?: …\" → types ok"
        status: pass
      - kind: unit
        ref: "pnpm --filter @motajs/editor-impl exec vitest run src/event/__tests__/eventPanel.test.tsx（25 passed）"
        status: pass
    human_judgment: false
  - id: D3
    description: "删除 readonly 死字段：类型、初始状态、视图传参、工具栏参数与只读禁用分支、只读禁用保存用例一并移除"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "pnpm --filter @motajs/editor-impl typecheck（exit 0）；pnpm --filter @motajs/editor-dev typecheck（exit 0）"
        status: pass
      - kind: unit
        ref: "pnpm --filter @motajs/editor-impl exec vitest run src/event（15 files / 214 tests passed）"
        status: pass
    human_judgment: false
  - id: D4
    description: "06-INTERFACE-NAME.md 的 Plan 15 节登记路径语法、可选字段、内部名字、删除项、新增文案，并声明本计划只做接口"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "node -e \"…06-INTERFACE-NAME.md contains ## Plan 15 / 0#value.0 / pack.invalid-shape / refreshRealTextIfVisible / event-json-param-error / parentPath: EventBlockPath / 事件内容无法序列化 …\" → registry ok"
        status: pass
    human_judgment: false

# Metrics
duration: 9min
completed: 2026-11-15
status: complete
---

# Phase 6 Plan 15: 事件编辑器接口收口 Summary

**把路径语法、两个可选字段与 readonly 删除一次性定稿：值槽段写成 `0#value.0`（`%`/`#`/`.` 转义），锚点可带 body/槽 id，工具栏可带文本错误信号，只读禁用保存分支连同死字段一起消失，后续 Plan 16–23 只剩行为实现。**

## Performance

- **Duration:** 9 min
- **Started:** 2026-11-15T23:02:00Z（approx.）
- **Completed:** 2026-11-15T23:11:00Z（approx.）
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- `EventBlockPath` 的类型注释写死值槽段语法：`0`、`0.1`、`0#value.0`、`0#value.0#inner.1`；值槽 id 的 `%`→`%25`、`#`→`%23`、`.`→`%2E` 转义；值槽段不能作首段、必须后跟数字段、只能进入 `EventSlotKind.Blocks` 槽。
- `IEventSearchAnchor` 新增可选 `bodyId` / `slotId`（缺省时才回退旧启发式），`IEventToolbarProps` 新增可选 `textError`；两者都只加字段，旧调用点无需改动。
- 删除 `IEventPanelViewState.readonly`、`IEventToolbarProps.readonly`、`eventPanel.ts` 的 `readonly: false` 初始值、`EventEditorView` 的传参、`EventToolbar` 的只读禁用分支与 `eventPanel.test.tsx` 的只读用例；保存禁用只剩「正在保存」「没有未保存的改动」两条。
- `06-INTERFACE-NAME.md` 的 Plan 15 节确认与实现一致，并补上「本计划只做接口，行为由 Plan 16–23 实现」的显式声明。

## Task Commits

Each task was committed atomically:

1. **Task 1: 类型层写死路径语法与可选字段，删除 readonly 死字段** - `54eb5cdc` (refactor)
2. **Task 2: 刷新命名登记表并跑事件子集回归** - `2b584be7` (docs)

**Plan metadata:** see the `docs(06-15): complete …` commit recorded after this file.

## Files Created/Modified

- `packages/libs/editor-impl/src/event/types.ts` — `EventBlockPath` 值槽段语法注释；`IEventSearchAnchor.bodyId` / `.slotId`；`IEventToolbarProps.textError`；删除两个 `readonly` 字段。
- `packages/libs/editor-impl/src/event/eventPanel.ts` — 初始视图状态删除 `readonly: false`。
- `packages/libs/editor-impl/src/event/components/EventEditorView.tsx` — 不再向工具栏传 `readonly`。
- `packages/libs/editor-impl/src/event/components/EventToolbar.tsx` — `resolveSaveDisabledReason(saving, dirty)`，删除只读禁用保存原因。
- `packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx` — `renderToolbar(dirty, saving)`；删除「只读时禁用保存」用例，保留无脏改动 / 保存中 / 有脏改动三条。
- `.planning/phases/06-event-editor/06-INTERFACE-NAME.md` — Plan 15 节的接口专用声明；值槽段语法统一为 `#` 前缀与 `%`/`#`/`.` 转义。
- `.planning/phases/06-event-editor/06-15-SUMMARY.md` — 本文件。

## Decisions Made

- 值槽段用 `#` 前缀（而不是早先提案的 `$`），与计划与验收命令中的 `0#value.0` 一致。
- `readonly` 直接删除而非置 `true`：置 `true` 会连带禁用保存，违反 D-12；内部事件的触发器锁定由 `EventPanel.setTrigger` 的前缀守卫承担，不需要视图态字段。
- `resolveSaveDisabledReason` 本计划收敛为两参 `(saving, dirty)`；第三条「非法文本草稿」由 Plan 21 追加，本计划不预埋参数。

## Deviations from Plan

### 执行前已存在的登记表改动

**1. [Scope note] 06-INTERFACE-NAME.md 的 `$`→`#` 改动随 Task 2 一并提交**
- **Found during:** Task 2（刷新命名登记表）
- **Issue:** 工作区里 `06-INTERFACE-NAME.md` 在我接手前已有未提交改动，把值槽段前缀从 `$` 统一改为 `#`（含 `%24`→`%23` 转义与 `a$slot.b`→`a#slot.b` 示例）。
- **Fix:** 这些改动正是 Task 2 要核对与落地的登记内容，且与 Task 1 写入 `types.ts` 的 `0#value.0` 完全一致，因此随 Task 2 一并提交，未改动其语义。
- **Files modified:** `.planning/phases/06-event-editor/06-INTERFACE-NAME.md`
- **Verification:** 登记表检索门禁 `registry ok`；与 `types.ts` 注释逐条一致。
- **Committed in:** `2b584be7`（Task 2 commit）

---

**Total deviations:** 1（范围说明，非自动修复）
**Impact on plan:** 无范围蔓延；仅为让登记表与类型层使用同一套 `#` 语法。

## Issues Encountered

- `pnpm --filter @motajs/editor-impl typecheck` 在 PowerShell 下会把 pnpm 的 `$ tsc -b` 输出到 stderr 并触发 NativeCommandError 显示，但退出码为 0；以退出码为准判定通过。

## User Setup Required

None - no external service configuration required.

## Known Stubs

None.

## Threat Flags

None — 本计划只改类型声明、注释、命名登记表与同批机械删改，未引入新的网络 / 认证 / 文件访问面。

## Next Phase Readiness

- Plan 16 可以直接实现 `countEventNodes` / `findEventNodePath` / `resolveMoveTarget` 的返回形状，无需再改对外类型。
- Plan 20 / 21 的入参来源（`IEventSearchAnchor.bodyId` / `.slotId`、`IEventToolbarProps.textError`）已就位。
- 事件子集回归（15 文件 / 214 用例）与 impl、dev 两包 typecheck 全绿。

## Self-Check: PASSED

- FOUND: packages/libs/editor-impl/src/event/types.ts（`0#value.0`、`readonly bodyId?:`、`readonly slotId?:`、`readonly textError?:`）
- FOUND: commit `54eb5cdc`
- FOUND: commit `2b584be7`

---
*Phase: 06-event-editor*
*Completed: 2026-11-15*
