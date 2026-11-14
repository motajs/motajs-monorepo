---
phase: 06-event-editor
plan: 01
subsystem: docs/interface-registry
tags: [event-editor, interface-naming, editor-impl, neutral-tree, block-registry]

requires:
  - phase: 05.3
    provides: editor-impl subpath 形状与结构门禁基线
provides:
  - ".planning/phases/06-event-editor/06-INTERFACE-NAME.md：Plan 02–14 的唯一命名来源"
  - "中立事件树 / 注册表 / 事件集端口 / 双向转译器 / 只读查询面 / 面板 / 组件 props / 枚举成员 / data-test-id / CSS 类名的书面契约"
affects: [06-02, 06-03, 06-04, 06-05, 06-06, 06-07, 06-08, 06-09, 06-10, 06-11, 06-12, 06-13, 06-14]

actuals:
  tokens: 12156
  tasks: 2
  commits: 4
plan_head_before: 89b7f15e5696836493402f46506675caa7057f67

tech-stack:
  added: []
  patterns:
    - "先接口、后实现：第一阶段只产出命名登记，用户确认后才允许写码"
    - "中立事件树只认 type + params + bodies + values + raw，不编码事件语义"
    - "组件 props 一次写死（Plan 02），后续计划只消费不回改"

key-files:
  created:
    - .planning/phases/06-event-editor/06-INTERFACE-NAME.md
  modified: []

key-decisions:
  - "本文件是 Phase 6 全部新名字的唯一来源；UI-SPEC 的 Proposed Naming 与各 PLAN 正文冲突时以本文件为准"
  - "用户 2026-11-14 以纯文字回复「全部可以」：`06-INTERFACE-NAME.md` 的全部命名一次通过，Plan 02 起直接按文档执行（选择 option approve-all）"
  - "本计划不把 EVENT-01 标记为已交付——该需求由 Plan 02–14 共同完成，命名登记只是前置契约"
  - "值槽统一为 Blocks / Code 两态；两态并存时由模型层归一为 Code"
  - "事件集端口 write / create 都只收一个 record 参数，id 在 record 上"
  - "onMoveBlock / onInsertBlock / onSetTrigger 是视图到面板的三条接线 props，由面板缓存组件注入，视图不得直接调用 EventPanel"
  - "Plan 06 的 tracer 内部事件 id 用 @internal/demo，Plan 13 另加 @internal/demo-map；两者都登记，避免改名冲突"
  - "UI-SPEC 提案的 EventEditor 组件不采用，统一为 EventEditorView；EventPanelView 只做组合"

patterns-established:
  - "命名登记表按 Plan 分节，每节标注该计划属于只做声明 / 做实现 / 做测试 / 做收口"
  - "枚举必须连成员一起登记，后续计划直接引用成员而不重新定义"

requirements-completed: []

coverage:
  - id: D1
    description: "06-INTERFACE-NAME.md 覆盖 Plan 02–14，登记全部新文件 / 类 / 接口 / 方法 / 类型 / 常量 / 枚举成员 / data-test-id / CSS 类名，并为每个名字写明用途"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "node -e \"...interface-name ok...\"（Plan 01 Task 1 automated verify）"
        status: pass
    human_judgment: false
  - id: D2
    description: "用户逐节确认 Plan 02–14 的命名与接口形状"
    verification:
      - kind: manual_procedural
        ref: "用户 2026-11-14 纯文字回复「全部可以」（approve-all）"
        status: pass
    human_judgment: true
    rationale: "命名确认是项目规则的硬门禁（先接口后实现 / 重要命名先确认），只能由用户以文字作出，不能由自动化代替"

duration: 约 35 min（未精确计时；含 checkpoint 等待）
completed: 2026-11-14
status: complete
---

# Phase 6 Plan 1: 事件编辑器接口与命名登记 Summary

**Phase 6 全部新名字与接口形状已登记为 688 行可执行命名契约，用户以「全部可以」一次批准，Plan 02–14 有了唯一名字来源；仓库源码零改动。**

## Performance

- **Duration:** 约 35 min（未精确计时；含 checkpoint 等待）
- **Started:** 2026-11-14
- **Completed:** 2026-11-14
- **Tasks:** 2 / 2
- **Files modified:** 1 新增（`06-INTERFACE-NAME.md`）

## Accomplishments

- 新建 `06-INTERFACE-NAME.md`：先写全局命名（包 subpath、`.eevent-` 前缀、面板 id / 名称 / 标题、内置分类），再按 `## Plan 02` … `## Plan 14` 分节。
- 一次登记了中立模型、注册表、事件集端口 / 转译器 / 查询面、注入能力、面板与状态、16 个组件与全部 props、23 个纯函数 / 夹具、12 个常量。
- 六个枚举连成员全部登记：`EventPanelStatus`、`EventViewMode`、`EventUndoType`、`BlockParamKind`、`EventSlotKind`、`EventSearchAnchorKind`、`RegistryDiagnosticLevel`（其中 `EventViewMode` 为第七个，同样连成员登记）。
- `data-test-id` 全表 56 项逐项写明用途，并补齐 Plan 08 需要的 `event-block-insert` 与 Plan 10 的 `event-list-retry`。
- 明确登记面板状态与接线：`listStatus` / `EventPanel.setListStatus` / `EventPanel.retryLoad` / `EventPanel.refreshEventList`、`onRetryLoad` / `onRetryList`，以及三条视图接线 `onMoveBlock` / `onInsertBlock` / `onSetTrigger`。
- Plan 02–14 每节都标注了「只做声明 / 做实现 / 做测试 / 做收口」，便于用户按计划粒度批准。
- 自动化校验通过：`interface-name ok`（Plan 01 Task 1 verify）。
- 用户 2026-11-14 以纯文字回复「全部可以」，批准全部命名；checkpoint（blocking decision）结算为 `approve-all`，Plan 02 起按文档执行。
- `git status --porcelain` 确认无任何 `packages/` 源码改动。

## Task Commits

1. **Task 1: 写 `06-INTERFACE-NAME.md`（Plan 02–14 逐节登记）** — `bdc8f0d9` (docs)
2. **Task 2: 用户确认命名（checkpoint:decision, gate=blocking）** — 无代码提交；2026-11-14 用户回复「全部可以」，选择 `approve-all`，结论记录于本 SUMMARY。

**Plan metadata:** checkpoint halted 记录为 `3de2ff13` / `3ac87349`；本文件（含批准结论）随「完成本计划」的元数据提交落盘，提交哈希见返回消息与 Self-Check。

## Files Created/Modified

- `.planning/phases/06-event-editor/06-INTERFACE-NAME.md` — Phase 6 全部新名字与接口形状的登记表，Plan 02–14 的唯一名字来源。

## Decisions Made

- 本文件与 `06-UI-SPEC.md` / 各 PLAN 冲突时以本文件为准；UI-SPEC 的 `## Proposed Naming` 只是提案。
- 中立树用 `IEventBlockNode` 的通用行块，不编码事件语义；值槽统一为 `IEventSlotOfBlocks` / `IEventSlotOfCode` 两态。
- `IEventSetPort.write` / `create` 都是单参 `record`（`write(record)` / `create(record)`），不得拆成 `write(id, record)`。
- `EventPanelView` 只负责组合，`EventEditorView` 才是可复用编辑组件；UI-SPEC 提案的 `EventEditor` 名字不采用。
- Plan 06 tracer 内部事件 id 用 `@internal/demo`，Plan 13 演示菜单另开 `@internal/demo-map`，两个 id 都登记，避免前者被改名后破坏 Plan 06 验收。
- 三条接线 props `onMoveBlock` / `onInsertBlock` / `onSetTrigger` 由面板缓存组件注入真实方法；视图仅调用 props，不得直接访问 `EventPanel`。
- 用户 2026-11-14 回复「全部可以」（option `approve-all`）：Plan 02–14 的文件名 / 类名 / 接口名 / 方法名 / 类型别名 / 常量 / 枚举成员 / `data-test-id` / CSS 类名 / 包 subpath / 面板类型 id 全部按登记表定稿，不再改名。

## Assumptions

- **flagged assumption：** EVENT-01 的 edge 探针状态为 `unclassified`（未分类）。已人工复核：除本阶段 59 条 UI 状态与本计划 prohibitions 外未发现额外边界，故不额外补边界条目；此结论按 flagged assumption 记录，不视为已验证事实，Plan 14 收口时一并复核。

## Deviations from Plan

None - Task 1 按计划执行，Task 2 由用户文字批准一次通过。备注两处命名对齐（不是偏差，已写入登记表）：

- UI-SPEC 的 `EventEditor` 提案与 Plan 11 的 `EventEditorView` 冲突，登记表统一为 `EventEditorView`。
- Plan 06 的 `@internal/demo` 与 Plan 13 的 `@internal/demo-map` 并存，登记表保留两个 id 并注明各自用途。

## Issues Encountered

None。Task 1 自动化 verify 一次通过；Task 2 用户一次批准无改名。无源码改动，无依赖安装，无网络请求。

## User Setup Required

None - 本计划不涉及外部服务或环境变量。

## Next Phase Readiness

**已放行：** 用户 2026-11-14 回复「全部可以」，`06-INTERFACE-NAME.md` 全部命名定稿，Plan 02 起可直接按文档执行。

下一计划为 Plan 02（只做声明：`types.ts` / `constants.ts` / `index.ts` / `package.json` 的 `./event` 映射 / `.dependencyCruiser.cjs`）。本计划未开始 Plan 02，`packages/` 保持零改动。

---

*Phase: 06-event-editor*
*Checkpoint resolved: 2026-11-14（用户回复「全部可以」）*

## Self-Check: PASSED

- FOUND: `.planning/phases/06-event-editor/06-INTERFACE-NAME.md`
- FOUND: `bdc8f0d9`（Task 1 文档提交）
- FOUND: `3de2ff13` / `3ac87349`（halted checkpoint summary 提交）
- VERIFIED: `interface-name ok`（Plan 01 Task 1 automated verify）
- VERIFIED: `git status --porcelain -- packages` 为空
- RESOLVED: checkpoint Task 2 — 用户「全部可以」，`approve-all`
