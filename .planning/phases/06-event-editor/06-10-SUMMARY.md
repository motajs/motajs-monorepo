---
phase: 06-event-editor
plan: 10
subsystem: ui
tags: [event-editor, antd, tanstack-store, panel-dialogs, unsaved-guard]
requires:
  - phase: 06-event-editor
    plan: 09
    provides: EventPanelView toolbar / list shell, block search and the cached view component
  - phase: 06-event-editor
    plan: 06
    provides: EventPanel store, IEditorPanel lifecycle and PanelCloseChoice plumbing
provides:
  - EventToolbar with event id, trigger select, unsaved marker and save button
  - EventList with four list states, custom/internal grouping, inline create and delete request
  - EventListItem / EventCreateRow / EventDeleteDialog for row, inline create and two-step delete
  - EventSwitchDialog plus EventPanel resolveSwitch / resolveClose triads
  - EventPanel trigger catalog publishing, setTrigger, retryLoad, list refresh, create and delete
  - 36 panel integration tests across eventPanel.test.tsx and eventPanelSwitch.test.tsx
affects: [06-event-editor plan 11 view bar, plan 13 styles and e2e]
actuals:
  tokens: 19546
  tasks: 3
  commits: 4
tech-stack:
  added: []
  patterns:
    - "Every panel state field has one named writer: setStatus / setListStatus / publishSchemas / publishTriggerCatalog / selectRow / setCreateInput"
    - "Pending switch and close promises are settled only by resolveSwitch / resolveClose; dispose settles them as Cancel"
    - "Cached view callbacks inject panel methods so optional view props are never dead no-ops"
    - "Dialogs render only while their state is open, matching the map panel convention"
key-files:
  created:
    - packages/libs/editor-impl/src/event/components/EventToolbar.tsx
    - packages/libs/editor-impl/src/event/components/EventList.tsx
    - packages/libs/editor-impl/src/event/components/EventListItem.tsx
    - packages/libs/editor-impl/src/event/components/EventCreateRow.tsx
    - packages/libs/editor-impl/src/event/components/EventDeleteDialog.tsx
    - packages/libs/editor-impl/src/event/components/EventSwitchDialog.tsx
    - packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx
    - packages/libs/editor-impl/src/event/__tests__/eventPanelSwitch.test.tsx
  modified:
    - packages/libs/editor-impl/src/event/components/EventPanelView.tsx
    - packages/libs/editor-impl/src/event/components/index.ts
    - packages/libs/editor-impl/src/event/eventPanel.ts
key-decisions:
  - "EventPanel.save() now returns Promise<boolean> so switch / close triads can tell success from failure"
  - "Trigger catalog is published right after publishSchemas() in initialize, so the toolbar degrades correctly even when the event list read fails"
  - "Save failure keeps the draft and appends the Copywriting suffix 「修改仍保留在面板中。」"
  - "EventDeleteDialog is mounted already in Task 2 (plan wording put it in Task 3) so the delete confirmation is testable end-to-end"
  - "EventPanel.cancelDelete was added for the registered onCancelDelete view prop"
  - "Official create flow builds an empty neutral event and translates it via the injected translator, so the panel never assumes the host file format"
patterns-established:
  - "Internal events derive from the @internal id prefix only: no create, no delete, trigger read-only, body still editable"
  - "Toolbar and list read one store snapshot; no component holds panel state"
  - "Every panel test renders the real cached view and asserts panel fields plus port records"
requirements-completed: [EVENT-01]
coverage:
  - id: D1
    description: "Toolbar with monospace event id, trigger select with unknown-value label, read-only trigger for missing catalog / internal events, unsaved marker and save button with disabled reasons"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#工具栏保存按钮禁用"
        status: pass
    human_judgment: false
  - id: D2
    description: "Event list with loading / error / retry / empty / ready states, custom-before-internal grouping, row lock and tag for internal events"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#事件列表四态"
        status: pass
    human_judgment: false
  - id: D3
    description: "Inline create with suggested event-{n} id, four validation errors that keep the input open, Escape / blur cancel and create-then-open"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#新建事件"
        status: pass
    human_judgment: false
  - id: D4
    description: "Two-step delete via 420px antd Modal, cancel keeps the event, delete selects the next item or falls into the not-selected empty state, internal events cannot be deleted"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#删除事件"
        status: pass
    human_judgment: false
  - id: D5
    description: "Switch triad: save-and-switch writes then opens the target, discard opens without writing, cancel stays, save failure stays on the current event with the draft"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelSwitch.test.tsx#切换事件三态"
        status: pass
    human_judgment: false
  - id: D6
    description: "Close triad through the shared PanelCloseDialog: Save writes and resolves Save, Discard resolves Discard without writing, Cancel keeps the tab and the draft; dispose settles pending dialogs as Cancel"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelSwitch.test.tsx#关闭标签三态"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelSwitch.test.tsx#不保存关闭后的兜底"
        status: pass
    human_judgment: false
  - id: D7
    description: "Trigger and retry wiring: selecting an option changes state.trigger and dirty, save writes the trigger back to the port; body read failure and list read failure both recover through their retry buttons"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#正文读取失败重试"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx#事件列表读取失败重试"
        status: pass
    human_judgment: false
duration: 31min
completed: 2026-11-15
status: complete
plan_head_before: cc8e21fdb455451005f7e9bea97de4bb0c98b18f
---

# Phase 6 Plan 10: Standalone Event Panel Editor Summary

**事件面板补成完整独立编辑器：工具栏（id / 触发器 / 未保存 / 保存）、事件列表四态与新建 / 删除、切换与关闭三态、内部事件锁定，全部经注入端口读写并锁在单一写入点。**

## Performance

- **Duration:** 31 min
- **Started:** 2026-11-15T16:11:00Z
- **Completed:** 2026-11-15T16:42:00Z
- **Tasks:** 3
- **Files modified:** 11（8 个新建、3 个修改）

## Accomplishments

- 工具栏：事件 id 单行省略 + `title`、触发器下拉（未知值 `(未知触发器) {原值}`、无清单 / 内部事件只读并带 `title`）、未保存标记、保存中 `Spin`，保存按钮四种禁用原因只进 `title`。
- 事件列表：加载 / 失败 / 重试 / 空 / 就绪五条渲染路径，自定义分组在前、内部在后；行最小 28px、内部锁 + `.eevent-tag`、垃圾桶请求删除；`+` 打开内联输入并预填 `event-{n}`，四类非法 id 显示错误且不关闭输入。
- 删除：antd Modal（420px）二次确认，取消不改数据，确认后删除并选中下一项，无下一项进入「尚未选择事件」。
- 切换三态：脏时弹出 `EventSwitchDialog`，保存并切换先写盘、失败停留并显示原因；不保存切换丢弃草稿；取消保持原状。
- 关闭三态：脏时 `onRequestClose` 返回挂起 Promise，由共享 `PanelCloseDialog` 的三个按钮经 `EventPanel.resolveClose` 结算；`dispose` 结算未决弹窗为取消。
- 状态写入点收敛：`setStatus` / `setListStatus` / `publishSchemas` / `publishTriggerCatalog` / `selectRow` / `setCreateInput` 各自唯一写入，其余状态直接 `publish`。
- 缓存视图补全 11 个回调，工具栏下拉、两个重试入口、新建 / 删除 / 三态按钮全部真正到达面板方法。

## Task Commits

Each task was committed atomically:

1. **Task 1: EventToolbar + 保存 / 触发器 / 未保存** — `ae8340a6` (feat)
2. **Task 2: 事件列表四态 + 新建 / 删除 + 内部事件锁定** — `01efcaaa` (feat)
3. **Task 3: 切换三态 + 关闭三态 + 列表刷新** — `0273d3cc` (feat)
4. **Task 3 追加：`create.input` 写入点收敛** — `b9f5e611` (refactor)

**Plan metadata:** 见本次 docs 提交（06-10-SUMMARY.md + STATE / ROADMAP / REQUIREMENTS）

## Files Created/Modified

- `packages/libs/editor-impl/src/event/components/EventToolbar.tsx` — 工具栏：id、触发器、未保存、保存中、保存按钮与禁用原因。
- `packages/libs/editor-impl/src/event/components/EventList.tsx` — 侧栏四态、分组、新建按钮与列表重试。
- `packages/libs/editor-impl/src/event/components/EventListItem.tsx` — 列表行：id、触发器标签、内部锁 + 标签、删除请求。
- `packages/libs/editor-impl/src/event/components/EventCreateRow.tsx` — 新建内联输入：预填、全选、Enter / Escape / 失焦、错误行。
- `packages/libs/editor-impl/src/event/components/EventDeleteDialog.tsx` — 删除二次确认 Modal。
- `packages/libs/editor-impl/src/event/components/EventSwitchDialog.tsx` — 切换三态 Modal。
- `packages/libs/editor-impl/src/event/components/EventPanelView.tsx` — 组合工具栏 / 列表 / 正文，挂载三个对话框。
- `packages/libs/editor-impl/src/event/components/index.ts` — 追加六个组件导出。
- `packages/libs/editor-impl/src/event/eventPanel.ts` — 触发器清单发布、`setTrigger`、`retryLoad`、列表刷新、新建 / 删除、切换 / 关闭结算、`dispose`。
- `packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx` — 工具栏 / 触发器 / 保存 / 列表四态 / 新建 / 删除 / 两个重试（26 例）。
- `packages/libs/editor-impl/src/event/__tests__/eventPanelSwitch.test.tsx` — 切换三态 / 关闭三态 / 兜底保存（10 例）。

## Decisions Made

- `EventPanel.save()` 返回 `Promise<boolean>`：切换 / 关闭三态必须区分「保存成功」与「保存失败」，否则失败也会切走。
- 触发器清单在 `publishSchemas()` 之后立即发布（仍只由 `publishTriggerCatalog` 写）：列表读取失败时工具栏也能正确降级为只读。
- 保存失败通知按 Copywriting 补上「。修改仍保留在面板中。」，与 UI-SPEC 逐字一致。
- 新建流程用「空中立事件 → 注入转译器 toReal」造初始数据，面板不假设宿主文件格式。
- `EventDeleteDialog` 在 Task 2 就挂进视图，让删除确认能被端到端测试（Task 3 的「三个对话框都挂载」最终仍成立）。
- 新增 `EventPanel.cancelDelete`，承接已登记的 `onCancelDelete` 视图回调。

## Deviations from Plan

### 计划措辞调整（非自动修复，已记录）

**1. `EventDeleteDialog` 的挂载时机从 Task 3 提前到 Task 2**
- **原因：** Task 2 的验收要求「删除二次确认」可验证；只在 Task 3 挂载会让 Task 2 的删除确认按钮点不到。
- **影响：** Task 3 只需挂 `PanelCloseDialog` 与 `EventSwitchDialog`；最终视图同时挂三个对话框，Task 3 的验收仍然满足。

**2. 新增名字 `EventPanel.cancelDelete`**
- **原因：** `IEventPanelViewProps.onCancelDelete` 在接口计划里已登记，但 Plan 10 的方法清单没有对应面板方法。
- **影响：** 只是一个关闭删除弹窗的公开方法，未改动任何既有契约。

**3. 工具栏根节点外包一行 32px 的 `eevent-toolbar-row`**
- **原因：** Plan 09 的「搜索积木」按钮与弹层原本就在工具栏行里；`EventToolbar` 只承担 id / 触发器 / 未保存 / 保存，搜索按钮留在同一行右侧。
- **影响：** `.eevent-toolbar` 仍是工具栏容器；Plan 11 会把搜索按钮移到视图条，届时可删除这层包装。

**4. `EventPanel.publishCreate`（私有辅助）**
- **原因：** 让 `create.input` 在代码层面也只有 `EventPanel.setCreateInput` 一处写入，开合与错误由私有方法搬运已有文本。
- **影响：** 私有方法，不新增对外名字。

### Auto-fixed Issues

**1. [Rule 1 - Bug] `EventPanel.resolveClose` / `EventPanel.resolveSwitch` 取消分支曾错误清脏**
- **Found during:** Task 3（切换 / 关闭三态）
- **Issue:** 最初「取消」分支与「不保存」共用一行 `dirty: false`，导致取消关闭会把未保存标记清掉。
- **Fix:** 拆成两个分支：取消只关弹窗，保留 `dirty`；只有「不保存」才抬基线并清脏。
- **Files modified:** `packages/libs/editor-impl/src/event/eventPanel.ts`
- **Verification:** `eventPanelSwitch.test.tsx` 的「取消切换会留在当前事件且保持脏」「取消关闭返回 Cancel 且保持脏」通过。
- **Committed in:** `0273d3cc`

**2. [Rule 3 - Blocking] antd v6 的 Select 没有 `.ant-select-selector`**
- **Found during:** Task 1（触发器接线测试）
- **Issue:** 测试按旧 DOM 找 `.ant-select-selector`，antd 6.2.1 实际渲染 `.ant-select-content`，下拉打不开。
- **Fix:** 改用 `.ant-select-content` 打开下拉；触发器控件外包一层 `event-trigger` span，保证 test id 稳定。
- **Files modified:** `EventToolbar.tsx`、`eventPanel.test.tsx`
- **Verification:** 触发器选择接线用例通过。
- **Committed in:** `ae8340a6`

---

**Total deviations:** 4 计划措辞调整 + 2 自动修复（1 个 Rule 1、1 个 Rule 3）
**Impact on plan:** 全部落在计划范围内；没有新增依赖、没有改动 `editor-core` 契约，也没有触碰 `onFocus` / `onBlur` / `onUpdateResource` 的空实现。

## Issues Encountered

- antd Modal 关闭后会把隐藏内容留在 DOM 里，因此删除 / 切换 / 关闭三个对话框都按「`state.xxx.open` 为真才渲染」挂载（沿用地图面板的既有约定），测试可用 `queryByTestId(...) === null` 判定关闭。
- `packages/libs/editor-impl/src/event/components/BlockParam.tsx` 存在既有的 3 条 `prettier/prettier` 报错（本次未触碰该文件，属计划范围外，未修复）。

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 面板已是完整独立编辑器：列表、新建 / 删除、触发器、保存、关闭与切换三态都可用。
- Plan 11 可直接在工具栏行引入视图条（积木 / 中立结构 / 真实格式），把「搜索积木」与「复制」按钮移到视图条右侧。
- 未实现：撤销 / 重做分派（Plan 12）、`.eevent-*` 正式样式与 e2e（Plan 13）。

---
*Phase: 06-event-editor*
*Completed: 2026-11-15*

## Self-Check: PASSED

- 9 个交付文件全部存在（6 个组件、2 个测试、视图与面板各 1）。
- 4 个任务提交均可在 git 历史中找到：`ae8340a6`、`01efcaaa`、`0273d3cc`、`b9f5e611`。
- `pnpm --filter @motajs/editor-impl exec vitest run src/event/__tests__` → 13 文件 / 186 例全绿。
- `pnpm --filter @motajs/editor-impl test` → 149 文件 / 1774 例全绿。
- `pnpm --filter @motajs/editor-impl typecheck` → exit 0。
- `node scripts/verify/coreModuleState.js` → exit 0；`node scripts/verify/coreBoundaries.js` → exit 0。
