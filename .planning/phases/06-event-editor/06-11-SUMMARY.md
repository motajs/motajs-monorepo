---
phase: 06-event-editor
plan: 11
subsystem: editor-ui
tags: [event-editor, text-view, real-format, copy-capability, view-switching, antd]

requires:
  - phase: 06-event-editor
    provides: "Plan 10 event list, toolbar, standalone panel and switch/close dialogs"

provides:
  - "可编辑中立结构文本视图（应用 / 还原 / 解析失败 / 保存前先应用）"
  - "只读真实格式视图（确定性重算、注入式复制、转译失败重试）"
  - "可复用 EventEditorView（工具栏 + 视图条 + 内容区，不含事件列表）"
  - "可复用 EventStatusBlock（真实格式失败与面板级错误共用）"
  - "积木 / 中立结构 / 真实格式三视图切换"

affects:
  - "06-13 event.css / 开发宿主演示 / e2e"
  - "06-12 撤销接线（EventEditorView 需继续透传 onDeleteBlock）"

actuals:
  tokens: 13338
  tasks: 3
  commits: 3
  plan_head_before: 4c6daa4138d0cae616667b17370cccd931ffef8a

tech-stack:
  added: []
  patterns:
    - "纯 props 的视图组件：只按 store 快照渲染，用户动作经回调交回面板"
    - "复制只经注入的 ICopyCapability；无能力时禁用且不回退 navigator"
    - "未应用文本草稿计入会话脏状态，保存 / 切换 / 关闭前统一先应用"

key-files:
  created:
    - "packages/libs/editor-impl/src/event/components/EventTextView.tsx"
    - "packages/libs/editor-impl/src/event/components/EventRealTextView.tsx"
    - "packages/libs/editor-impl/src/event/components/EventEditorView.tsx"
    - "packages/libs/editor-impl/src/event/components/EventStatusBlock.tsx"
    - "packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx"
  modified:
    - "packages/libs/editor-impl/src/event/components/EventPanelView.tsx"
    - "packages/libs/editor-impl/src/event/components/index.ts"
    - "packages/libs/editor-impl/src/event/eventPanel.ts"
    - "packages/libs/editor-impl/src/event/types.ts"

key-decisions:
  - "中立文本的序列化 / 解析只走 serializeNeutralEvent / parseNeutralEvent；真实格式只走 IEventTranslator.toReal，绝不反向解析"
  - "未应用文本草稿计入 isDirty，使保存按钮可点击、切换 / 关闭三态能保护文本改动"
  - "复制能力缺失时由缓存的渲染根不传 onCopyRealText，视图据此禁用按钮并显示宿主未提供复制能力的 title"
  - "EventStatusBlock 的重试 test id 由状态块 id 推导（-error → -retry），不新增接口字段"
  - "视图专属动作（应用 / 还原 / 复制）由各自文本视图渲染；共享视图条保留 Segmented 与搜索入口"

patterns-established:
  - "文本草稿双基线：树基线（baseline）判树脏，文本基线（textBaseline）判未应用草稿"
  - "视图切换的唯一入口 EventPanel.setViewMode：进入中立先序列化，离开中立先应用，进入真实先重算"

requirements-completed: [EVENT-01]

coverage:
  - id: D1
    description: "中立结构文本可编辑：应用、还原、解析失败保留文本与树、保存前先应用"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx#中立结构文本：应用与还原 / 保存前先应用文本草稿"
        status: pass
    human_judgment: false
  - id: D2
    description: "真实格式只读：确定性重算、注入式复制与三种复制状态、转译失败状态块与重试"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx#真实格式只读视图"
        status: pass
    human_judgment: false
  - id: D3
    description: "EventEditorView 抽取与三视图切换：视图条、草稿切走规则、面板级错误状态块、搜索插入仍生效"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx#视图条与三视图切换 / 面板级错误与搜索接线"
        status: pass
    human_judgment: false

duration: 17min
completed: 2026-11-15
status: complete
---

# Phase 6 Plan 11: 双视图 + 面板文本逻辑 Summary

**中立结构文本可编辑、真实格式只读可复制，三视图在同一个中立模型上切换，保存与切换前自动应用未应用草稿。**

## Performance

- **Duration:** 17 min
- **Started:** 2026-11-15T16:55:00+08:00 (approx.)
- **Completed:** 2026-11-15T17:12:08+08:00
- **Tasks:** 3
- **Files modified:** 9

## Accomplishments

- 新增 `EventTextView`：全高文本框、顶部解析错误条、应用到积木 / 还原文本，Ctrl/Cmd+Z 停止冒泡走原生撤销。
- 新增 `EventRealTextView` + `EventStatusBlock`：只读 `<pre>`、2 秒复制反馈、复制只经注入能力、转译失败显示原因并可重试。
- `EventPanel` 新增 `applyTextDraft` / `revertTextDraft` / `copyRealText` / `retryTranslate` / `setViewMode`，并让 `save()` 在写盘前先应用未应用文本草稿。
- 抽取 `EventEditorView`（工具栏 + 视图条 + 内容区，不含事件列表），`EventPanelView` 变为 `EventList` + `EventEditorView` 组合；`BlockSearchPopover` 的挂载点随之迁入 `EventEditorView`。
- 视图条用 `Segmented` 提供 `积木 / 中立结构 / 真实格式`；离开中立视图时未应用草稿先应用，失败则停留并保留文本。
- 面板级读取失败改用 `EventStatusBlock` 渲染，`event-error` / `event-retry` 选择器保持可用。

## Task Commits

1. **Task 1: EventTextView 中立结构可编辑 + 面板草稿 / 应用 / 还原** - `bf65fdb9` (feat)
2. **Task 2: EventStatusBlock + EventRealTextView 只读真实格式 + 复制能力** - `48f90ef8` (feat)
3. **Task 3: EventEditorView 抽取 + 视图条 Segmented + 三视图切换规则** - `2c3ce8a0` (feat)

**Plan metadata:** 本次 SUMMARY 提交（docs: complete plan）

## Files Created/Modified

- `packages/libs/editor-impl/src/event/components/EventTextView.tsx` - 中立结构可编辑文本视图。
- `packages/libs/editor-impl/src/event/components/EventRealTextView.tsx` - 真实格式只读视图与复制反馈。
- `packages/libs/editor-impl/src/event/components/EventEditorView.tsx` - 可复用编辑组件（工具栏 + 视图条 + 内容区）。
- `packages/libs/editor-impl/src/event/components/EventStatusBlock.tsx` - 可复用状态块（标题 + 原因 + 重试）。
- `packages/libs/editor-impl/src/event/components/EventPanelView.tsx` - 重构为 `EventList` + `EventEditorView` 组合。
- `packages/libs/editor-impl/src/event/components/index.ts` - 导出新组件。
- `packages/libs/editor-impl/src/event/eventPanel.ts` - 文本草稿、应用 / 还原、复制、转译重试、视图切换。
- `packages/libs/editor-impl/src/event/types.ts` - 文本变化 / 复制返回值签名。
- `packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx` - 17 个双视图与切换用例。

## Decisions Made

- 中立文本只调 `serializeNeutralEvent` / `parseNeutralEvent`，真实格式只调 `IEventTranslator.toReal`，遵守 D-02 确定性。
- 未应用文本草稿计入脏状态，避免「文本改了但保存按钮禁用」和切换事件时静默丢草稿。
- 复制返回 `Promise<boolean>`，让视图能显示「已复制 / 复制失败」；复制能力缺失时不传回调，按钮禁用并提供指定 title。
- 视图专属动作放在各自的文本视图内，共享视图条只放 `Segmented` 与搜索入口；这样 `event-text-*` / `event-copy` 的选择器归属清晰。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] 补充文本变化回调，否则 `state.textDraft` 无法更新**
- **Found during:** Task 1
- **Issue:** `IEventEditorViewProps` / `IEventPanelViewProps` 没有文本变化回调，`EventTextView` 的 `onChange` 无处接线。
- **Fix:** 新增 `onTextChange?(text)` 回调，并在 `EventPanel` 内用私有 `updateTextDraft` 写入草稿、清错误并重算脏状态。
- **Files modified:** `event/types.ts`, `event/eventPanel.ts`, `EventPanelView.tsx`, `EventEditorView.tsx`
- **Verification:** 文本编辑、应用、还原、保存前应用用例全绿。
- **Committed in:** `bf65fdb9` (Task 1)

**2. [Rule 2 - Missing Critical] 复制回调改为返回成功状态**
- **Found during:** Task 2
- **Issue:** 原 `onCopy(): void` 无法让按钮显示「已复制 / 复制失败」。
- **Fix:** `IEventRealTextViewProps.onCopy` 与 `onCopyRealText` 改为 `Promise<boolean>`；`EventPanel.copyRealText` 捕获异常并返回布尔值。
- **Files modified:** `event/types.ts`, `event/eventPanel.ts`, `EventRealTextView.tsx`, `EventEditorView.tsx`, `EventPanelView.tsx`
- **Verification:** 复制成功 / 失败 / 无能力三个用例全绿。
- **Committed in:** `48f90ef8` (Task 2)

**3. [Rule 2 - Missing Critical] 未应用文本草稿计入脏状态**
- **Found during:** Task 1
- **Issue:** 只比较树与基线会让「仅编辑文本、尚未应用」时保存按钮禁用，且切换 / 关闭不会提示。
- **Fix:** `EventPanel.computeDirty` 同时看树基线与文本基线；文本变化、应用、还原、丢弃都会重算并发布 `dirty`。
- **Files modified:** `event/eventPanel.ts`
- **Verification:** 保存前先应用、非法草稿拒绝保存、切走先应用等用例全绿。
- **Committed in:** `bf65fdb9` (Task 1)

### Plan Wording Adjustments

- `EventPanelView.tsx` 不再字面包含 `event-view-toggle`：视图条按抽取要求落在 `EventEditorView.tsx`；`EventPanelView` 只负责 `EventList` + `EventEditorView` 组合与弹窗。
- `EventStatusBlock` 的重试 test id 由状态块 id 推导（`event-error` → `event-retry`、`event-translate-error` → `event-translate-retry`），未新增接口字段。
- 新增 `eevent-real-view` / `eevent-real-bar` / `eevent-text-bar` / `eevent-content` 等内部布局类名；Plan 13 的样式清单未列出它们，若收口阶段需要统一可在 `event.css` 补齐。

## Issues Encountered

- 事件测试运行时会打印来自 antd Popover 的 jsdom `window.getComputedStyle` “Not implemented” 噪声；这是既有环境噪声，不影响 203 个事件测试全部通过。
- 未触发认证门禁、未安装任何新依赖、未使用 `navigator` / `document` / `fetch`。

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 三视图、文本草稿、复制能力与状态块已就绪，Plan 12 可继续在 `EventEditorView` 上透传 `onDeleteBlock` 并接撤销。
- Plan 13 需要补齐 `.eevent-*` 样式（含本计划新增的内部布局类名），并在开发宿主演示中验证复制 / 三视图。

---

*Phase: 06-event-editor*
*Completed: 2026-11-15*

## Self-Check: PASSED

- 5 个新增文件均存在。
- 3 个任务提交 `bf65fdb9` / `48f90ef8` / `2c3ce8a0` 均可解析。
