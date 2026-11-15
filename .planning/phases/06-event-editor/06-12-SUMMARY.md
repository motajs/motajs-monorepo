---
phase: 06-event-editor
plan: 12
subsystem: editor-ui
tags: [event-editor, undo-redo, undo-system, barrier, event-guard, block-delete]

requires:
  - phase: 06-event-editor
    provides: "Plan 06-11 的面板数据层、积木树、行尾动作区、中立文本与真实格式视图"

provides:
  - "EventPanel 把插入 / 删除 / 移动 / 参数 / 手写 JS / 结构文本应用 / 触发器修改登记为整树 before/after 撤销"
  - "EventPanel.undo / EventPanel.redo 按 EventUndoType 分派，并在每次撤销 / 重做后重算行、脏状态与选中行"
  - "切换 / 新建 / 删除事件登记 barrier: true 的屏障；每条记录带 eventId 守卫，跨事件上下文被跳过"
  - "行尾「删除积木」按钮与 onDeleteBlock 三跳接线，删除含子树的节点可从撤销恢复"

affects:
  - "06-13 样式与 e2e"
  - "宿主外壳的统一 Ctrl/Cmd+Z 直接消费本计划的 EventPanel 撤销实现"

actuals:
  tokens: 5108
  tasks: 3
  commits: 3
  plan_head_before: adc86daa0cf36ebebf613e5fbebae5a7a8a0022d

tech-stack:
  added: []
  patterns:
    - "每次可逆编辑登记整棵中立树的 before / after 快照；一次提交 = 一条撤销，绝不在 keystroke 登记"
    - "屏障与 eventId 守卫双层防跨事件污染：UndoSystem 命中 barrier 就停，面板分派前再比一次当前事件 id"
    - "撤销 / 重做复用 EventPanel.selectRow 作为 selectedPath 的唯一修正入口"

key-files:
  created:
    - "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx"
  modified:
    - "packages/libs/editor-impl/src/event/eventPanel.ts"
    - "packages/libs/editor-impl/src/event/components/BlockRow.tsx"

key-decisions:
  - "撤销记录只经 IEditorPanelContext.addUndoContext，不新增第二套历史栈"
  - "setValue 归入 EventUndoType.Code：值槽编辑在本阶段只有手写 JS 提交这一条用户路径"
  - "结构文本应用只在 EventPanel.applyTextDraft 登记 ReplaceTree；保存与切视图内部复用的 applyTextDraftCore 不登记，保证保存不进撤销"
  - "撤销 / 重做同时把 textBaseline 与 textDraft 重设为新树序列化文本，避免中立文本视图显示旧草稿"
  - "删除当前选中行或其子孙时清空选中；撤销恢复后若旧选中路径已不存在也清空选中"
  - "BlockTree / EventEditorView / EventPanelView 的 onDeleteBlock 透传在 Plan 11 已就绪，本计划只补面板装配与行尾按钮"

patterns-established:
  - "撤销分派用 type -> data 的类型谓词收窄，避免 unknown 载荷上的 as 断言"
  - "屏障记录用 barrier: true 且不进入普通分派分支，撤销碰到即停"

requirements-completed: [EVENT-01]

coverage:
  - id: D1
    description: "七类编辑（插入 / 删除 / 移动 / 参数 / 手写 JS / 结构文本应用 / 触发器）各登记一条整树快照撤销，并可撤销 / 重做"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx#插入积木后撤销恢复原树"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx#删除含子树的积木后撤销恢复整棵子树"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx#移动积木后撤销恢复原顺序"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx#一次参数提交只登记一条撤销"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx#手写 JS 确定后撤销恢复旧代码"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx#结构文本应用后撤销恢复原树"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx#触发器修改后撤销恢复旧触发器"
        status: pass
    human_judgment: false
  - id: D2
    description: "切换 / 新建 / 删除事件是撤销屏障；跨事件上下文被 eventId 守卫跳过；保存不登记撤销"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx#切换事件后撤销命中屏障"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx#新建事件后撤销命中屏障"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx#删除事件后撤销命中屏障"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx#跨事件撤销上下文被跳过"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx#保存不登记撤销也不登记屏障"
        status: pass
    human_judgment: false
  - id: D3
    description: "积木行尾出现「删除积木」按钮（aria-label 与 event-block-delete-{path}），点击删除含子树的节点并可撤销恢复"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx#删除含子树的积木后撤销恢复整棵子树"
        status: pass
    human_judgment: true
    rationale: "数据层删除与撤销已被单测覆盖，但按钮的可见性、位置与点击回传仍需真实浏览器目视确认；留给 06-13 的 UAT / e2e。"

duration: ~35min
completed: 2026-11-15
status: complete
---

# Phase 6 Plan 12: 事件编辑接入统一撤销 / 重做 Summary

**事件编辑现在按整树快照接入外壳统一撤销：插入 / 删除（含子树）/ 移动 / 参数 / 手写 JS / 结构文本 / 触发器都能 Ctrl+Z 恢复，切换、新建、删除事件作为屏障阻止跨事件撤销，行尾也补齐了删除积木入口。**

## Performance

- **Duration:** ~35 min
- **Started:** 2026-11-15T17:03:00+08:00
- **Completed:** 2026-11-15T17:38:00+08:00
- **Tasks:** 3
- **Files modified:** 3（1 个新建测试，2 个源码）

## Accomplishments

- `EventPanel.recordEdit` 用整棵中立树 before / after 快照登记撤销；七类编辑各一条，参数 / 短文本一次提交只产生一条记录。
- `EventPanel.undo` / `EventPanel.redo` 按 `EventUndoType` 分派：快照类恢复中立树，`Trigger` 恢复触发器，`Barrier` 防御性不套用；每个分支都先比较 `data.eventId` 与当前事件 id。
- 切换 / 新建 / 删除事件登记 `barrier: true` 屏障；保存不登记。撤销 / 重做后重算 `rows` / `dirty`，并通过唯一写入点 `EventPanel.selectRow` 修正选中行。
- `EventPanel.deleteBlock` 与 `BlockRow` 行尾删除按钮（`event-block-delete-{path}`、`aria-label="删除积木"`）打通，删除含子树节点后可撤销恢复。
- 新增 `eventPanelUndo.test.tsx`：真实 `UndoSystem` + 假面板上下文，12 条用例覆盖撤销、重做、单提交计数、三类屏障、跨事件守卫与「保存不登记」。

## Task Commits

Each task was committed atomically:

1. **Task 1: 登记整树快照 + 行尾删除积木** - `a3623c87` (feat)
2. **Task 2: `undo` / `redo` 分派 + 屏障 + 跨事件守卫** - `ffe09cac` (feat)
3. **Task 3: 撤销 / 重做 / 屏障 / 跨事件测试** - `d981be8a` (test)

**Plan metadata:** 见本次 docs 提交（SUMMARY / STATE / ROADMAP）

## Files Created/Modified

- `packages/libs/editor-impl/src/event/eventPanel.ts` - 整树快照登记、删除积木、按类型分派撤销 / 重做、屏障与 id 守卫、撤销后状态重算
- `packages/libs/editor-impl/src/event/components/BlockRow.tsx` - 行尾删除按钮与 `onDeleteBlock` 回传（注册块与未知块两种行）
- `packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx` - 真实 UndoSystem 的撤销 / 重做 / 屏障 / 跨事件测试

## Decisions Made

- 撤销只走 `IEditorPanelContext.addUndoContext`，不建第二套历史栈；面板不绑定全局快捷键，Ctrl/Cmd+Z 仍归外壳。
- `EventPanel.setValue` 归入 `EventUndoType.Code`：值槽编辑在当前阶段只有「手写 JS 确认」一条用户路径。
- 文本应用只在 `EventPanel.applyTextDraft` 登记 `ReplaceTree`；`save` 与 `setViewMode` 复用的 `applyTextDraftCore` 不登记，保证保存不进撤销。
- 撤销 / 重做后把 `textBaseline` 与 `textDraft` 一起重设为新树序列化文本，避免中立文本视图显示旧草稿。
- 删除选中行或其子孙时清空选中；撤销恢复后若旧选中路径已不存在也清空选中，`selectedPath` 仍只经 `EventPanel.selectRow` 写入。

## Deviations from Plan

None - plan executed exactly as written.

补充说明（非偏差）：`BlockTree.tsx`、`EventEditorView.tsx`、`EventPanelView.tsx` 的 `onDeleteBlock` 透传在 Plan 11 已经就位，本计划只补了 `EventPanel` 构造期的装配与 `BlockRow` 的按钮，因此这三个文件未再产生改动。

## Issues Encountered

- 首次运行测试时「新建事件后撤销命中屏障」失败：新建后 `openEvent` 读回的是字符串形式的真实格式，假转译器不会解析字符串，导致事件没有真正切换。测试装配改为先把字符串 `JSON.parse` 再交给 `normalizeNeutralEvent`，与 `eventPanel.test.tsx` 的既有做法一致。修正后 12 条用例全绿。

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 撤销 / 重做 / 屏障 / 跨事件守卫已由单测固定，Plan 06-13 可以继续做 `.eevent-*` 正式样式与 e2e。
- 行尾删除按钮的可见性与点击行为留给 06-13 的 UAT / e2e 目视确认（`D3` 标为人工判断）。

---
*Phase: 06-event-editor*
*Completed: 2026-11-15*

## Self-Check: PASSED

- `06-12-SUMMARY.md` 已写入磁盘。
- 三个任务提交存在：`a3623c87`、`ffe09cac`、`d981be8a`。
