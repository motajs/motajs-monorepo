---
phase: 06-event-editor
plan: 14
subsystem: testing
tags: [event-editor, validation, uat, gates, vitest, prettier, eslint, dependency-cruiser]

# Dependency graph
requires:
  - phase: 06-event-editor
    provides: 事件编辑器全部实现（模型 / 注册表 / 积木树 / 拖拽 / 搜索 / 面板 / 双视图 / 撤销 / 样式 / 开发宿主）
provides:
  - 12 条机器门禁的实测证据（三包测试 / 三包 typecheck / 四门禁 / lint / format）
  - 回填后的 06-VALIDATION.md（status: validated，nyquist_compliant: true）
  - 三条人工验收的 06-UAT.md（打开改保存、500+ 块手感、@internal 锁定）
  - 对外能力清单（包 subpath / 导出符号 / CSS 类 / data-test-id / 面板类型 id / 标签标题规则 / 只读查询面）
affects: [06-event-editor, editor-impl, editor-dev, 后续面板整合阶段]

actuals:
  tokens: 16100
  tasks: 3
  commits: 3
  plan_head_before: ca3c9d3686a8587ed8d791368d12692332341f72

tech-stack:
  added: []
  patterns:
    - "阶段收口 = 机器证据（exit code + 文件/用例数）+ 人工判据（前置/步骤/期望/判据）双轨，两者在 VALIDATION 与 UAT 之间一一对应"
    - "格式问题按「只跑 prettier --write，不改逻辑」修复；修完必须重跑 lint 与 format:check 双门禁"
    - "已知红的旧门禁（implExports.js）显式登记为非门禁，并在文档里贴出它真实的四条报错，而不是含糊带过"

key-files:
  created:
    - .planning/phases/06-event-editor/06-UAT.md
    - .planning/phases/06-event-editor/06-14-SUMMARY.md
  modified:
    - .planning/phases/06-event-editor/06-VALIDATION.md
    - packages/libs/editor-impl/src/event/components/BlockParam.tsx
    - packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx

key-decisions:
  - "Nyquist 的 Wave 列按各计划 frontmatter 的真实 wave 值回填（3/4/5/…/13），不保留种子阶段的估算 0–3"
  - "lint 的 4 条 error 全部是 prettier/prettier，且全部落在本阶段自己的两个文件上，因此按项目规则用 prettier --write 修复后重跑，未触碰其它包"
  - "implExports.js 的 4 条报错（缺 subpathStatus.json / 多出 ./explorer 与 ./event / ./shell 目标不存在 / react·antd 双副本）全部原样记录，明确它不是本阶段门禁"
  - "500+ 块的人工验收提供「生成 520 块中立结构文本 → 粘贴到中立结构视图 → 应用到积木」的可复现路径，因为开发宿主没有预置大事件，不假装有"

patterns-established:
  - "阶段收口文档三件套：VALIDATION 记机器证据、UAT 记人工判据、SUMMARY 记产出清单与追溯"
  - "产出清单必须从源码枚举（export 语句、data-test-id、CSS 类）而非凭记忆，避免清单与实现漂移"

requirements-completed: [EVENT-01]

coverage:
  - id: D1
    description: "12 条机器门禁全绿：三包测试（27+151+14 文件 / 216+1803+163 用例）、三包 typecheck、四条结构门禁、pnpm lint 0 error、pnpm format:check 全部匹配"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "pnpm --filter @motajs/editor-core test（exit 0，27 files / 216 tests）"
        status: pass
      - kind: unit
        ref: "pnpm --filter @motajs/editor-impl test（exit 0，151 files / 1803 tests；src/event 15 files / 215 tests）"
        status: pass
      - kind: integration
        ref: "pnpm --filter @motajs/editor-dev test（exit 0，14 files / 163 tests；devHostEvent 9 tests）"
        status: pass
      - kind: unit
        ref: "pnpm lint（exit 0，0 errors / 233 warnings）"
        status: pass
      - kind: unit
        ref: "pnpm format:check（exit 0，All matched files use Prettier code style）"
        status: pass
    human_judgment: false
  - id: D2
    description: "06-VALIDATION.md 回填完成：Plan/Wave/Task 无 TBD、全部行置绿、frontmatter status: validated + nyquist_compliant: true + wave_0_complete: true、implExports.js 登记为已知红非门禁"
    requirement: EVENT-01
    verification:
      - kind: other
        ref: "grep 校验：无 'TBD'、无 '❌ W0'、frontmatter 三字段成立"
        status: pass
    human_judgment: false
  - id: D3
    description: "06-UAT.md 交付三条人工验收（打开/改/保存/重开；500+ 块滚动拖拽；@internal 三态锁定），每条含前置/步骤/期望/判据与验收结论表"
    requirement: EVENT-01
    verification:
      - kind: manual_procedural
        ref: "06-UAT.md 三条 + 结论表（待用户填写）"
        status: unknown
    human_judgment: true
    rationale: "拖拽动画手感、500+ 块真实浏览器性能、@internal 锁定的目视表现，jsdom 无法断言"

duration: 45min
completed: 2026-11-15
status: complete
---

# Phase 06 Plan 14: 事件编辑器阶段收口 Summary

**跑齐 12 条机器门禁（三包测试 2182 个用例全过、lint 0 error、format 全匹配）、回填验证矩阵置为 validated、交付三条人工验收清单，并把本阶段全部对外能力（1 个包 subpath、34 个源文件、89 个 CSS 类、54 个 data-test-id）整理成后续面板整合阶段可直接消费的清单**

## Performance

- **Duration:** ~45 min
- **Started:** 2026-11-15T18:04:42Z
- **Completed:** 2026-11-15T18:52:00Z
- **Tasks:** 3
- **Files modified:** 5（2 新增，3 修改；其中 2 个源码文件只做格式化）

## Accomplishments

- 12 条机器门禁全部跑完并留证：三包测试 27+151+14 个文件 / 216+1803+163 个用例全过；三包 `tsc -b` 全过；四条结构门禁（边界 / 模块级状态 / `import type` / 引擎中立）全过；`pnpm lint` 0 error 233 warning；`pnpm format:check` 全匹配。
- `06-VALIDATION.md` 从 `draft / nyquist_compliant: false` 回填为 `validated / nyquist_compliant: true / wave_0_complete: true`：17 行的 Plan / Wave / Task ID 全部替换为真实值，`TBD` 与 `❌ W0` 清零，逐文件用例数入表。
- `06-UAT.md` 交付三条可逐项执行的人工验收，并把「开发宿主没有预置 500 块大事件」这个事实写清楚，给出可复现的生成路径，而不是让人去点 500 次。
- `06-14-SUMMARY.md`（本文件）给出后续阶段需要的全部对外契约：包 subpath、导出符号、CSS 前缀与类、`data-test-id`、面板类型 id、标签标题规则、只读查询面。
- Source audit 对 19 条 D-XX、RESEARCH 的 8 个问答与 13 条工程约束、59 条 UI 状态逐类标注 COVERED，无 MISSING。

## 机器门禁结果表

环境：Windows / Node 24 / pnpm 12.5.1，工作树 `E:\github\motajs-monorepo`，分支 `editor/core-extract`，基线 `ca3c9d36`。

| # | 门禁 | 命令 | exit | 关键数字 |
|---|------|------|------|----------|
| 1 | editor-core 测试 | `pnpm --filter @motajs/editor-core test` | 0 | 27 files / 216 tests passed |
| 2 | editor-impl 测试 | `pnpm --filter @motajs/editor-impl test` | 0 | 151 files / 1803 tests passed |
| 3 | editor-dev 测试 | `pnpm --filter @motajs/editor-dev test` | 0 | 14 files / 163 tests passed |
| 4 | editor-core typecheck | `pnpm --filter @motajs/editor-core typecheck` | 0 | 无 `error TS` |
| 5 | editor-impl typecheck | `pnpm --filter @motajs/editor-impl typecheck` | 0 | 无 `error TS` |
| 6 | editor-dev typecheck | `pnpm --filter @motajs/editor-dev typecheck` | 0 | 无 `error TS` |
| 7 | 边界门禁 | `node scripts/verify/coreBoundaries.js` | 0 | 500 模块 / 1777 依赖，error 违规 0 |
| 8 | 模块级状态门禁 | `node scripts/verify/coreModuleState.js` | 0 | 428 文件，受限规则 error 级 0 / 任意级别 0 |
| 9 | `import type` 门禁 | `node scripts/verify/coreImportType.js` | 0 | 428 源码文件，违规 0 |
| 10 | 引擎中立门禁 | `node scripts/verify/coreEngineNeutral.js` | 0 | 29 生产文件，违规 0 |
| 11 | Lint | `pnpm lint` | 0 | **0 error** / 233 warning（warning 不计失败） |
| 12 | 格式 | `pnpm format:check` | 0 | `All matched files use Prettier code style!` |

`src/event` 子树单跑：15 files / 215 tests。逐文件：`blockDrag 20`、`blockSearch 35`、`blockTree 7`、`eventPanel 26`、`eventPanelSwitch 10`、`eventPanelText 17`、`eventPanelType 5`、`eventPanelUndo 12`、`eventSet 14`、`model.normalize 10`、`model.serialize 7`、`model.tree 18`、`model.validation 11`、`registry 18`、`translator 5`。开发宿主端到端 `devHostEvent.test.tsx` = 9。

**非门禁（已知红）：** `node scripts/verify/implExports.js` exit 1。它不是本阶段门禁，理由与四条原始报错见 `06-VALIDATION.md` 的「已知红、非本阶段门禁」小节与本文件「未做 / 已知限制」。

## 本阶段产出清单

> 供后续「面板整合阶段」直接消费。全部条目从源码枚举（`export` 语句 / `data-test-id=` / CSS 选择器），不是凭记忆。

### 1. 包接线

| 位置 | 内容 |
|------|------|
| `packages/libs/editor-impl/package.json` | `exports` 新增 `"./event": "./src/event/index.ts"`（subpath：`@motajs/editor-impl/event`） |
| `.dependencyCruiser.cjs` | 四条能力规则加入 `event`：根 barrel 不得拉能力、`react`/`shell` 不依赖能力、能力之间互不依赖、`resources`/`edit` 不依赖能力 |

### 2. `packages/libs/editor-impl/src/event/` 文件（34 个源文件 + 17 个测试/夹具）

顶层：`index.ts`（同层 `export *`）、`constants.ts`、`types.ts`、`eventSet.ts`、`eventPanel.ts`、`eventPanelType.ts`、`event.css`。

`model/`：`tree.ts`、`normalize.ts`、`serialize.ts`、`validation.ts`、`drag.ts`、`search.ts`、`index.ts`。

`registry/`：`registry.ts`、`builtin.ts`、`index.ts`。

`components/`：`EventPanelView.tsx`、`EventToolbar.tsx`、`EventList.tsx`、`EventListItem.tsx`、`EventCreateRow.tsx`、`EventEditorView.tsx`、`BlockTree.tsx`、`BlockRow.tsx`、`BlockParam.tsx`、`BlockSearchPopover.tsx`、`BlockCodePopover.tsx`、`EventTextView.tsx`、`EventRealTextView.tsx`、`EventSwitchDialog.tsx`、`EventDeleteDialog.tsx`、`EventStatusBlock.tsx`、`index.ts`。

`__tests__/`：`fixtures.ts`、`fixtures.eventSet.ts`、`model.tree.test.ts`、`model.normalize.test.ts`、`model.serialize.test.ts`、`model.validation.test.ts`、`registry.test.ts`、`eventSet.test.ts`、`translator.test.ts`、`blockTree.test.tsx`、`blockDrag.test.tsx`、`blockSearch.test.tsx`、`eventPanel.test.tsx`、`eventPanelText.test.tsx`、`eventPanelSwitch.test.tsx`、`eventPanelType.test.ts`、`eventPanelUndo.test.tsx`。

### 3. 常量（`constants.ts`，从 `@motajs/editor-impl/event` 导出）

`EVENT_PANEL_TYPE_ID = 'event-editor'`、`EVENT_PANEL_NAME = '事件编辑器'`、`EVENT_INTERNAL_ID_PREFIX = '@internal'`、`EVENT_NEUTRAL_VERSION = 1`、`EVENT_INDENT_STEP = 16`、`EVENT_ROW_MIN_HEIGHT = 24`、`EVENT_DRAG_TRANSITION_MS = 120`、`EVENT_AUTO_SCROLL_EDGE = 24`、`EVENT_AUTO_SCROLL_STEP = 8`、`EVENT_MAX_BLOCKS = 5000`、`EVENT_MAX_TEXT_LENGTH = 2_000_000`、`EVENT_MAX_DEPTH = 200`、`EVENT_BUILTIN_CATEGORIES`（`Object.freeze(['流程','数据','调用','注释'])`）。

### 4. 公开导出符号（`@motajs/editor-impl/event` 可 import 的全集）

- **类 / 工厂：** `BlockRegistry`（implements `IBlockRegistry`）、`EventPanel`（implements `IEditorPanel`）、`createBuiltinEventPack`、`createEventCatalog`、`createEventPanelType`。
- **组件（16 个，全部接收 props、无内部状态源）：** `EventPanelView`、`EventToolbar`、`EventList`、`EventListItem`、`EventCreateRow`、`EventEditorView`、`BlockTree`、`BlockRow`、`BlockParam`、`BlockSearchPopover`、`BlockCodePopover`、`EventTextView`、`EventRealTextView`、`EventSwitchDialog`、`EventDeleteDialog`、`EventStatusBlock`。
- **`const enum`（数字，成员大驼峰）：** `EventSlotKind`、`BlockParamKind`、`RegistryDiagnosticLevel`、`EventPanelStatus`、`EventViewMode`、`EventUndoType`、`EventSearchAnchorKind`。
- **类型别名：** `EventBlockPath`（= `string`）、`IEventSlot`（`IEventSlotOfBlocks | IEventSlotOfCode`）。
- **接口（契约面）：** `INeutralEvent`、`IEventBlockNode`、`IEventSlotOfBlocks`、`IEventSlotOfCode`、`IEventFlattenedRow`、`IEventBlockParamOption`、`IEventBlockParamSchema`、`IEventBlockBodySchema`、`IEventBlockValueSchema`、`IEventBlockSchema`、`IEventBlockPack`、`IEventRegistryDiagnostic`、`IRegisterPackResult`、`IBlockRegistry`、`IEventSetRecord`、`IEventSetPort`、`IEventMeta`、`IEventCatalog`、`IEventTranslateDiagnostic`、`IEventTranslateResult<T>`、`IEventTranslator`、`IEventTriggerOption`、`IEventEditorCapabilities`、`IEventPanelTarget`。
- **接口（面板内部状态 / 组件 props，同样导出）：** `IEventUndoData`、`IEventTriggerUndoData`、`IEventBarrierData`、`IEventCloseDialogState`、`IEventSwitchDialogState`、`IEventDeleteDialogState`、`IEventCreateState`、`IEventSearchAnchor`、`IEventSearchItem`、`IEventSearchGroup`、`IEventSearchState`、`IEventPanelViewState`、`IEventPanelViewProps`、`IEventEditorViewProps`、`IEventToolbarProps`、`IEventListProps`、`IEventListItemProps`、`IEventCreateRowProps`、`IBlockTreeProps`、`IBlockRowProps`、`IBlockParamProps`、`IBlockSearchPopoverProps`、`IBlockCodePopoverProps`、`IEventTextViewProps`、`IEventRealTextViewProps`、`IEventSwitchDialogProps`、`IEventDeleteDialogProps`、`IEventStatusBlockProps`。

### 5. 内部模型函数（`src/event/model/*`，未从包 barrel 导出，供实现内部与测试使用）

树操作：`flattenEventTree`、`findEventBlock`、`findEventSubtree`、`insertEventBlock`、`removeEventBlock`、`moveEventBlock`、`setEventParam`、`setEventValue`、`canDropEventBlock`。
规范化 / 序列化：`normalizeNeutralEvent`、`serializeNeutralEvent`、`parseNeutralEvent`（返回 `IEventParseResult`）。
校验：`validateEventId`、`validateEventTrigger`、`validateEventParamValue`（返回 `IEventValidationResult`）。
拖拽：`computeEventDropTarget`、`resolveEventDropDepth`（`IEventDropTarget`）。
搜索：`filterEventBlockSchemas`、`groupEventSearchItems`、`highlightEventSearchLabel`、`resolveEventInsertAnchor`。

### 6. 样式

CSS 前缀 `.eevent-`，共 **89** 个类。前缀下按职责分组的关键类：
布局 `panel` / `main` / `side` / `side-header` / `side-title` / `content` / `toolbar` / `toolbar-row` / `viewbar` / `view-toggle`；
列表 `list` / `list-group` / `list-group-title` / `list-row` / `list-id` / `list-trigger` / `list-lock` / `list-delete` / `create-row` / `create-error`；
树 `tree` / `tree-empty` / `block-row` / `block-guide` / `block-name` / `block-toggle` / `block-drag` / `block-delete` / `block-add-child` / `block-add-child-button` / `block-collapsed` / `block-dragging` / `block-shifting` / `block-insert` / `block-unknown` / `block-json` / `block-note` / `block-announce`；
参数与值槽 `block-param` / `param-key` / `param-label` / `chip` / `chip-text` / `chip-code` / `chip-code-tag` / `chip-point` / `chip-asset` / `value-slot` / `value-slot-blocks` / `value-slot-empty` / `value-label` / `value-code` / `value-brace` / `value-choose`；
搜索 `search` / `search-results` / `search-group` / `search-group-label` / `search-item` / `search-name` / `search-type` / `search-category` / `search-anchor` / `search-empty`；
双视图 `text` / `text-bar` / `text-editor` / `text-readonly` / `text-error` / `real-bar` / `real-view`；
状态与提示 `state` / `state-title` / `state-label` / `notice` / `saving` / `unsaved` / `tag` / `trigger` / `trigger-label` / `trigger-readonly` / `id`；
弹层 `code-popover` / `code-title` / `code-hint` / `code-anchor` / `icon-button`。

### 7. `data-test-id`（54 条，含前缀形式 1 条）

`event-block-add`、`event-block-announce`、`event-block-insert`、`event-block-row-{path}`（前缀）、`event-block-search`、`event-block-search-anchor`、`event-block-search-empty`、`event-block-search-input`、`event-block-search-popover`、`event-block-tree`、`event-block-tree-empty`、`event-code-cancel`、`event-code-confirm`、`event-code-input`、`event-code-popover`、`event-copy`、`event-create`、`event-create-error`、`event-create-input`、`event-create-row`、`event-delete-cancel`、`event-delete-confirm`、`event-delete-dialog`、`event-empty`、`event-id`、`event-list`、`event-list-empty`、`event-list-error`、`event-list-loading`、`event-list-retry`、`event-loading`、`event-main`、`event-notice`、`event-panel`、`event-real-text`、`event-real-view`、`event-save`、`event-saving`、`event-side`、`event-switch-cancel`、`event-switch-dialog`、`event-switch-discard`、`event-switch-save`、`event-text-apply`、`event-text-editor`、`event-text-error`、`event-text-revert`、`event-text-view`、`event-toolbar`、`event-trigger`、`event-trigger-readonly`、`event-unsaved`、`event-viewbar`、`event-view-toggle`。

### 8. 面板标识与标题规则

- 面板类型 id：`event-editor`（`EVENT_PANEL_TYPE_ID`）。
- 面板名：`事件编辑器`（`EVENT_PANEL_NAME`）。
- 标签标题（`EventPanel.getTitle`）：选中事件时 `事件 {id}`，未选中时 `事件编辑器`。
- 面板类型对象不提供 `canOpen` / `createOpenParam`（`createEventPanelType` 只给 `id` / `name` / `icon` / `create`）。

### 9. 开发宿主演示入口（`@motajs/editor-dev`，开发专用）

| 菜单 id | 菜单标题 | 打开什么 |
|---------|----------|----------|
| `event-demo-open` | 打开事件编辑器（演示） | 作者事件 `custom-1` |
| `event-demo-open-internal` | 打开内部事件（演示） | 内部事件 `@internal/demo-map` |

演示数据：`custom-1`（条件 / 循环 / 返回值 / 文本 / 注释）、`custom-2`（十种参数：开关 / 坐标 / 数字 / 素材等）、`@internal/demo-map`（内部事件）、`custom-3`（可被「插入外部事件」选中的候选）。演示领域块：`demo.toggle`、`demo.moveTo`、`demo.playAsset`。演示注入能力：复制（`navigator.clipboard`，只在 editor-dev）、选点、素材选择。启动命令 `pnpm --filter @motajs/editor-dev dev`（`127.0.0.1:1056`）。

### 10. 只读查询面

`createEventCatalog(port: IEventSetPort): IEventCatalog` —— 编辑器对外的只读面（列事件、取单个事件元信息），与宿主注入的 `IEventSetPort`（编辑器对宿主）方向相反。`IEventMeta` 至少含 `id` / `trigger` / `isInternal`。

## Source audit

> 逐条对齐 `.planning` 里的原始意图与实现证据。结论：**无 MISSING**。

### A. ROADMAP Phase 6 目标与三条成功判据

| 来源 | 条目 | 结论 | 证据 |
|------|------|------|------|
| ROADMAP | Goal：用户可编辑事件脚本（Blockly） | COVERED（形态按 D-05 改为自研缩进树） | `src/event/components/BlockTree.tsx` + `eventPanel.ts`；`devHostEvent.test.tsx` 9 例 |
| ROADMAP | 成功判据 1：用户可打开 Blockly 事件编辑器 | COVERED | 面板类型 id `event-editor` 由组合根注册；`06-UAT.md` 第 1 条 |
| ROADMAP | 成功判据 2：用户可用积木搭建 / 修改事件脚本 | COVERED | `blockTree` / `blockDrag` / `blockSearch` / `eventPanel` 共 88 例 |
| ROADMAP | 成功判据 3：事件脚本保存后生效，并与代码视图保持一致 | COVERED（本阶段口径：保存后重开一致 + 双视图同源） | `eventPanel.test.tsx` 保存 / 重开；`eventPanelText.test.tsx` 中立 ↔ 真实双向 |
| ROADMAP | 横切约束：每阶段须接入开发宿主 | COVERED | `editor-dev/src/main.tsx` + `demo/eventDemo.ts` |
| ROADMAP | 横切约束：能力包只导出对象，不自我装配 | COVERED | `event/index.ts` 只 `export *`；注册在 `main.tsx`；`coreBoundaries` 0 违规 |

### B. EVENT-01

`EVENT-01 用户可编辑事件脚本（Blockly）` → COVERED。详见下一节「EVENT-01 追溯」。

### C. 19 条 D-XX（`06-CONTEXT.md`）

| ID | 决策要点 | 结论 | 落点 / 证据 |
|----|----------|------|-------------|
| D-01 | 自有中立事件结构 + 宿主双向转译器 | COVERED | Plan 02 `INeutralEvent` / `IEventTranslator`；Plan 03 `model/*`；Plan 05 `translator.test.ts`（5 例） |
| D-02 | 双视图：中立可编辑、真实只读；写出确定性 | COVERED | Plan 06 `serializeNeutralEvent`；Plan 11 `EventTextView` / `EventRealTextView`；`eventPanelText.test.tsx`（17 例，含「两次生成逐字一致」） |
| D-03 | 表达式 = 返回值块；手写 JS 为不透明叶子，不反向解析 | COVERED | Plan 02 `EventSlotKind.Code`；Plan 07 `BlockParam` / `BlockCodePopover`；`blockTree.test.tsx` |
| D-04 | 编辑器只管正文 + 触发器；id / 名称归事件集 | COVERED | Plan 10 `EventToolbar`（id 只读展示 + 触发器下拉）；`eventPanel.test.tsx` |
| D-05 | 抛弃 Blockly，自研缩进树 + 实时插入预览 | COVERED | Plan 06 `BlockTree`；Plan 07 `BlockRow`；Plan 08 `model/drag.ts` + 让位动画；`blockDrag.test.tsx`（20 例） |
| D-06 | 内置一套引擎无关通用控制块 | COVERED | Plan 04 `createBuiltinEventPack`；`registry.test.ts`（18 例） |
| D-07 | 注册表对象（per-instance），`registerBlock` / `registerPack`，诊断回滚，unknown 兜底 | COVERED | Plan 04 `BlockRegistry`；`registry.test.ts`（重复 type / 坏 pack / 回滚 / 恢复 / unknown） |
| D-08 | 放在 `editor-impl` 的 `event` 子路径 | COVERED | Plan 02 `package.json` `./event`；`.dependencyCruiser.cjs` 四规则 |
| D-09 | 可复用组件 + 专用面板 | COVERED | Plan 06 `EventPanel` / `createEventPanelType`；`components/*` 全部纯 props |
| D-10 | 事件集由宿主维护，格式不假设 | COVERED | Plan 02 `IEventSetPort`；Plan 05 `eventSet.ts`；`eventSet.test.ts`（14 例） |
| D-11 | 端口能力：读写单事件 + 列表 + 新建 / 删除；转译器只管单事件 | COVERED | `IEventSetPort.list/read/write/create/remove`；`eventSet.test.ts` |
| D-12 | `@internal` 不可新建 / 删除、触发器不可改；仅作者事件可改触发器 | COVERED | Plan 10 `EventList` / `EventListItem` / `EventToolbar` / `EventDeleteDialog`；Plan 13 e2e；`06-UAT.md` 第 3 条 |
| D-13 | 对外只读查询面 | COVERED | Plan 02 `IEventCatalog` / `IEventMeta`；Plan 05 `createEventCatalog`；`eventSet.test.ts` |
| D-14 | 只做编辑器本身：不改表格 / 地图 / 旧 Blockly / `IEventEditorOpener` | COVERED（用 diff 证明） | `git diff --name-only ca3c9d36~1 HEAD -- packages/apps/editor packages/libs/editor-impl/src/{table,map,code,shared,react}` → 空 |
| D-15 | 首版增强：积木搜索 + 交互注入（选点 / 素材） | COVERED | Plan 09 `model/search.ts` + `BlockSearchPopover`（35 例）；Plan 07/13 选点 / 素材能力 |
| D-16 | 推迟语法诊断 | COVERED（= 明确不做） | 全阶段无诊断相关实现；见「未做 / 已知限制」 |
| D-17 | 不需要自定义积木管理，用「自定义事件 + 插入外部事件」 | COVERED | Plan 07 `EventRefListParam` / `EventRefParam`；候选只列作者事件（`toAuthorEventOptions` 过滤 `isInternal`） |
| D-18 | 明确不做运行时预览 | COVERED（= 明确不做） | 全阶段无预览实现 |
| D-19 | 流程：第一个计划必须是接口 / 命名计划 | COVERED | Plan 01 只产出 `06-INTERFACE-NAME.md` + 命名确认 checkpoint，零源码改动 |

### D. RESEARCH 功能与约束（Q1–Q8 + A-1…A-13 + Assumptions A1–A15）

| 来源 | 条目 | 结论 | 落点 / 证据 |
|------|------|------|-------------|
| Q1 | 中立模型 + 规范化序列化（稳定键序 / 2 空格 / LF；解析允许 JSON5） | COVERED | Plan 03 `normalize.ts` / `serialize.ts`；`model.normalize`（10）/ `model.serialize`（7） |
| Q2 | 积木 schema + 注册表契约 | COVERED | Plan 02 `IEventBlockSchema`；Plan 04 `BlockRegistry` |
| Q3 | 事件集端口 + 转译器 + 新引擎模型（表达式是函数，故真实格式只能是文本） | COVERED | Plan 02 `IEventTranslator`；Plan 05 `translator.test.ts` |
| Q4 | 缩进树可行性（不虚拟化；只给当前行挂重控件；Pointer Events + 按中点算插入、16px 吸附算深度、transform 让位） | COVERED | Plan 08 `model/drag.ts`（`resolveEventDropDepth` / `computeEventDropTarget`）；`blockDrag.test.tsx` |
| Q5 | 撤销 / 保存 / 关闭语义 | COVERED | Plan 12 整树快照 + 按类型分派 + 屏障；`eventPanelUndo.test.tsx`（12 例）；Plan 10 关闭三态 |
| Q6 | 测试策略与必须保持绿色的结构门禁 | COVERED | 本计划 12 条门禁全绿；`implExports.js` 按 A14 排除 |
| Q7 | 包接线（`./event` + dependency-cruiser） | COVERED | Plan 02 两处改动；`coreBoundaries` 0 违规 |
| Q8 | UI-SPEC 开放问题 A-01…A-16 的代码侧结论 | COVERED | 见下方 E 段 59 条状态 |
| A-1 | 先接口后实现 | COVERED | Plan 01 → Plan 02 起实现 |
| A-2 | 重要命名先登记 | COVERED | `06-INTERFACE-NAME.md`（Plan 01 / Plan 02 两次登记） |
| A-3 | 方法写 `ClassName.methodName` | COVERED | 本文件及实现注释一致（如 `BlockRegistry.registerPack`、`EventPanel.save`） |
| A-4 | 不用 `import type` | COVERED | `coreImportType.js` 428 文件 0 违规 |
| A-5 | 桶文件只 `export *`，不跨目录深转发 | COVERED | `event/index.ts`、`model/index.ts`、`components/index.ts` 均为同层 `export *` |
| A-6 | 模块无副作用 / 无模块级可变绑定 | COVERED | `coreModuleState.js` 428 文件 0 条 |
| A-7 | 显式类型 / 接口成员 readonly / 禁连续 `as` / 禁内联对象类型 | COVERED | `tsc -b` 三包 0 error；eslint 0 error |
| A-8 | `const enum` + 数字、成员大驼峰；不用字符串做键 | COVERED | 7 个 `const enum` 全数字；字符串只用于事件 id / 块 type / 参数 id |
| A-9 | 注释规范 | COVERED | 文件头注释在 import 之后；接口不写 jsDoc、类型别名写 |
| A-10 | 纯函数裸函数；有状态工厂才用类 | COVERED | model 层全裸函数；`EventPanel` / `BlockRegistry` 是类；`createEventPanelType` 是工厂 |
| A-11 | 联网命令走代理 | COVERED（未联网） | 本阶段未新增依赖 |
| A-12 | 每个 plan 先简报后执行 | COVERED（流程层） | 编排器逐计划简报 / 汇报 |
| A-13 | 说人话 | COVERED | 本文档与 UAT 的先结论后细节写法 |
| Assumption A1 | 中立结构是「通用行块树」 | COVERED（已落地为事实） | `IEventBlockNode = type + params + bodies + values + raw` |
| Assumption A2 | 严格 JSON / 2 空格 / LF | COVERED | `serializeNeutralEvent` + golden 用例 |
| Assumption A3 | `bodies` / `values` 用字符串键 | COVERED | 同上 |
| Assumption A4 | 触发器原样保留真实值 | COVERED | `IEventSetRecord.trigger` 透传；未知触发器降级文本 |
| Assumption A5 | 演示事件集自定义格式、不冒充引擎契约 | COVERED（演示格式已标 demo only） | `eventDemo.ts` 文件头注释 + `06-UAT.md` 提示 |
| Assumption A6 | 独立 `EventSwitchDialog`，不改共享关闭弹窗 | COVERED | `EventSwitchDialog.tsx`；未改 `shared/panelDialogs`（diff 为空） |
| Assumption A7 | 文本视图拦截 Ctrl+Z | COVERED（flagged assumption） | `EventTextView.tsx` `isNativeUndoShortcut` + `stopPropagation`；无独立 e2e 断言真实浏览器行为 |
| Assumption A8 | 500+ 不虚拟化 | COVERED（登记为已知限制） | UI-SPEC E3 明写「首版不虚拟化」；`06-UAT.md` 第 2 条记录掉帧 |
| Assumption A9 | 拖拽行高按实测缓存 | COVERED | `BlockTree` 读取行 rect；`blockDrag.test.tsx` 打桩 |
| Assumption A10 | 内部事件可改正文、禁改触发器 / 删除 | COVERED | `EventToolbar` 只读分支；`EventDeleteDialog` 禁用；`06-UAT.md` 第 3 条 |
| Assumption A11 | 「插入外部事件」只列作者事件 | COVERED | `BlockParam.toAuthorEventOptions` 过滤 `isInternal` |
| Assumption A12 | 事件 id 由用户输入 | COVERED | `EventCreateRow` 输入框 + `validateEventId` |
| Assumption A13 | 不做列表筛选框 / 侧栏折叠 | COVERED（= 明确不做） | 无相关实现 |
| Assumption A14 | `implExports.js` 不作门禁 | COVERED | 见「未做 / 已知限制」 |
| Assumption A15 | 演示转译器用 JSON 表达 | COVERED | `createDemoTranslator` |

### E. 59 条 UI Considerations（`06-UI-SPEC.md` §UI Considerations，59/59 适用状态）

按元素 × 状态逐类标注。「覆盖方式」列给出该类的统一证据；`resolved` 表示 UI-SPEC 已给出显式解析（非适用项写明「不适用」及原因）。

| 元素 | 覆盖的状态 | 结论 | 覆盖方式 / 证据 |
|------|-----------|------|-----------------|
| E1 专用面板 | loading / error / overflow / long-text | COVERED（4/4） | `EventPanelView` 加载态 + 错误态 + 唯一滚动容器；`eventPanel.test.tsx` |
| E2 事件列表 | loading / error / overflow / long-text / empty / populated / partial / zero-one-many | COVERED（8/8） | `EventList` / `EventListItem`；`eventPanel.test.tsx`（四态 + 分组 + 省略） |
| E3 积木树 | loading / error / overflow / long-text / empty / populated / partial / zero-one-many | COVERED（8/8） | `BlockTree` / `BlockRow`；`blockTree.test.tsx`（7 例，含空树 / 未知块 / 表达式槽） |
| E4 拖拽重排 | loading / error / long-text | COVERED（3/3） | `model/drag.ts`；`blockDrag.test.tsx`（非法落点不报错、`aria-live` 固定短句） |
| E5 内联参数 | loading / error / long-text / empty / partial | COVERED（5/5） | `BlockParam`（数字标红不写模型、空 chip 而非 `undefined`、缺 label 显原始 key）；`blockTree.test.tsx` |
| E6 中立结构文本 | loading / error / long-text / empty / partial | COVERED（5/5） | `EventTextView`（解析失败保留文本不替换树）；`eventPanelText.test.tsx` |
| E7 真实格式文本 | loading / error / overflow / long-text | COVERED（4/4） | `EventRealTextView`（只读 `pre`、复制禁用条件）；`eventPanelText.test.tsx` |
| E8 积木搜索 | loading / error / overflow / long-text / empty / populated / partial / zero-one-many | COVERED（8/8） | `model/search.ts` + `BlockSearchPopover`；`blockSearch.test.tsx`（35 例） |
| E9 手写 JS 弹层 | loading / error / long-text / empty / partial | COVERED（5/5） | `BlockCodePopover`（只存原文、不求值、空代码允许）；`blockTree.test.tsx` |
| E10 未知积木 | overflow / long-text | COVERED（2/2） | `BlockRow` 未知分支（240px 截断 + `title` 完整 JSON）；`blockTree.test.tsx` |
| E11 内置控制块 | loading / error / overflow / long-text / empty / populated / partial / zero-one-many | COVERED（8/8） | `createBuiltinEventPack` 与注入块同一渲染路径；`eventPanel.test.tsx` / `blockSearch.test.tsx` |

合计：4+8+8+3+5+5+4+8+5+2+8 = **59/59 COVERED，无 MISSING**。

## EVENT-01 追溯

| 需求 | 计划 | 自动化证据 | 人工判据 |
|------|------|------------|----------|
| EVENT-01 用户可编辑事件脚本 | 06-01 命名与接口登记 | —（零源码改动；`06-INTERFACE-NAME.md`） | 用户确认命名 checkpoint |
| EVENT-01 | 06-02 类型 / 常量 / 包接线 | `coreBoundaries.js` exit 0 | — |
| EVENT-01 | 06-03 模型层 | `model.tree` 18 / `model.normalize` 10 / `model.serialize` 7 / `model.validation` 11 | — |
| EVENT-01 | 06-04 注册表 | `registry` 18 | — |
| EVENT-01 | 06-05 事件集 + 转译器 | `eventSet` 14 / `translator` 5 | — |
| EVENT-01 | 06-06 tracer 面板 | `eventPanelType` 5 / `devHostEvent`（初版） | — |
| EVENT-01 | 06-07 完整积木树 | `blockTree` 7 | UAT 第 1 条（插入 / 改参数 / 手写 JS 弹层） |
| EVENT-01 | 06-08 拖拽与键盘重排 | `blockDrag` 20 | UAT 第 1 条（拖动重排）、第 2 条（500+ 手感） |
| EVENT-01 | 06-09 积木搜索 | `blockSearch` 35 | UAT 第 1 条（搜索插入） |
| EVENT-01 | 06-10 完整面板 | `eventPanel` 26 / `eventPanelSwitch` 10 | UAT 第 1 条（保存 / 切走切回） |
| EVENT-01 | 06-11 双视图 | `eventPanelText` 17 | UAT 第 1 条（真实格式只读 + 复制） |
| EVENT-01 | 06-12 撤销 / 重做 | `eventPanelUndo` 12 | — |
| EVENT-01 | 06-13 样式 + 开发宿主 | `devHostEvent` 9 | UAT 第 3 条（内部事件锁定） |
| EVENT-01 | 06-14 收口 | 12 条门禁全绿（本文件） | `06-UAT.md` 三条 + 验收结论表 |

一句话：**需求只有一个（EVENT-01），13 个实现计划 + 1 个收口计划把它拆成 215 个 `src/event` 用例 + 9 个开发宿主用例 + 3 条人工判据。**

## 未做 / 已知限制

> 以下都是**本阶段有意不做**或**已知但不在本阶段修**的项。没有任何一项会阻止 EVENT-01 达成；逐条写明原因，避免后来者误以为漏做。

### 有意不做（范围决策，不是缺口）

| 项 | 原因 / 决策来源 | 后续归属 |
|----|-----------------|----------|
| 运行时预览 | D-18 明确不做（用户判断新引擎下价值低） | 无计划 |
| 语法诊断 | D-16 推迟 | 后续阶段按需 |
| 自定义积木管理 | D-17 不需要（用「自定义事件 + 插入外部事件」覆盖） | 无计划 |
| JSON 积木包动态加载 | 接口形状已预留（`registerPack` 可接 JSON），本阶段不实现加载器 | 后续宿主阶段 |
| id 生成器注入 | D-12：id 命名规则归发起方 | 后续面板整合阶段 |
| 表格 / 地图 / 旧 Blockly 接线 | D-14：本阶段只做编辑器本身 | 「面板整合阶段」 |
| 事件列表筛选框、侧栏折叠、虚拟化 | Assumption A8 / A13 | 后续增强 |
| 工作区视口 / 会话记忆、触摸与无障碍 | CONTEXT「未讨论项」 | 后续按需 |

### 已知限制 / 已知红

| 项 | 现状 | 影响 |
|----|------|------|
| `implExports.js` 已知红 | exit 1，四条报错：① 找不到 `.planning/phases/02-package-boundary-build-scaffolding/subpathStatus.json`；② `exports` 多出 `./explorer` 与 `./event`（脚本写死八个 subpath）；③ `exports["./shell"]` 指向的 `./src/shell/index.ts` **从未存在过**（`git log --all` 查无此文件，Phase 5 遗留）；④ `react` / `react-dom` / `antd` 各解析出 2 个 realpath（19.2.3 与 19.3.0 并存） | **不是本阶段门禁**。四条都不由本阶段产生；仓库内无任何代码 import `@motajs/editor-impl/shell`，故 ③ 目前不会炸 |
| 500+ 块不虚拟化 | 520 行全量渲染；首版接受一次性开销与可能的滚动掉帧 | 手感问题登记在 `06-UAT.md` 第 2 条，卡顿不算不通过 |
| `EventEditorView` 的对外形状是纯 props | 它不持有状态、不读端口；内嵌方必须自己把 `IEventEditorViewProps` 全部备齐 | 面板整合阶段若想内嵌，需要按 props 契约接线 |
| A-10 文本域 Ctrl+Z 拦截 | 靠 `EventTextView` 的 `isNativeUndoShortcut` + `stopPropagation` 实现；**只在 jsdom 层验证过事件不冒泡的方向，未在真实浏览器验证「文本撤销生效且树不撤销」** | 按 flagged assumption 记录；建议 `06-UAT.md` 之外补一次手工确认 |
| EVENT-01 的 edge 探针 unclassified | 该需求在需求追踪里没有归类边界探针（unclassified） | 按 flagged assumption 处理：已人工复核，除本文件 E 段 59 条 UI 状态与各计划 prohibitions 外未发现额外边界；**不视为已验证事实** |
| 演示真实格式只是 JSON 文本 | 演示转译器把中立事件序列化成 JSON 文本，不代表新引擎契约 | 文档已标 demo only；真实宿主接入需自己的转译器 |

## 偏差与后续建议

### Deviations from Plan

**1. [Rule 3 - Blocking] 两个本阶段文件未通过 Prettier，阻断 lint 与 format 门禁**

- **Found during:** Task 1（全量门禁）
- **Issue:** `pnpm lint` 报 4 条 `prettier/prettier` error，`pnpm format:check` 报 2 个未格式化文件——全部落在本阶段自己的 `BlockParam.tsx` 与 `blockTree.test.tsx` 上（计划批准时它们是已提交状态，因此是历史遗留的格式漂移，不是新引入）。
- **Fix:** 只对这两个文件跑 `prettier --write`，改动纯格式化（JSX 换行与一处 ternary 换行），**零逻辑变更**；随后重跑 `pnpm format:check`（全匹配）与 `pnpm lint`（0 error）并重跑 `src/event` 测试（15 files / 215 tests 全过）。
- **Files modified:** `packages/libs/editor-impl/src/event/components/BlockParam.tsx`、`packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx`
- **Verification:** `pnpm format:check` exit 0；`pnpm lint` exit 0（0 errors / 233 warnings）；`pnpm --filter @motajs/editor-impl exec vitest run src/event` 215 passed。
- **Committed in:** `17c9cc14`（Task 1 提交内）
- **说明：** 本计划原本限定「不改 `packages/` 源码」，但项目规则同时要求「若格式化失败于本阶段文件，则格式化后重跑」。执行时按后者处理，并在此显式登记。若认为不该动，可单独 revert 这两个文件的格式化改动（不影响任何行为与门禁以外结论）。

---

**Total deviations:** 1 auto-fixed（1 blocking / 纯格式化）
**Impact on plan:** 无功能影响，无范围扩大；仅为让 lint 与 format 两条门禁真实成立。

### 后续建议

1.  **修 `implExports.js` 或退役它**：它的断言写死 Phase 2 的八 subpath 与一个已不存在的 `subpathStatus.json`。要么把它改成读取 `package.json` 的当前 subpath 集合并维护状态文件，要么明确删除并换成按 subpath 逐个解析的门禁；否则它会持续是一条「永远红」的噪声。
2.  **`./shell` 悬空导出**：`packages/libs/editor-impl/package.json` 的 `"./shell": "./src/shell/index.ts"` 指向不存在的文件。建议在面板整合阶段之前删掉该条导出，或补上实现。
3.  **真实浏览器补一次 Ctrl+Z 行为确认**：A-10 目前是 flagged assumption。
4.  **500+ 虚拟化评估**：若 `06-UAT.md` 第 2 条记录为「明显卡顿」，把虚拟化列入后续增强。
5.  **面板整合阶段可直接消费本文件的「本阶段产出清单」**：包 subpath、导出符号、CSS 类、`data-test-id`、面板 id 与标题规则、`IEventCatalog` 都是稳定契约。

## 人工验收

| # | 项目 | 状态 |
|---|------|------|
| 1 | 打开 → 改 → 保存 → 切走切回保留；真实格式只读 + 复制 | 待用户按 `06-UAT.md` 执行 |
| 2 | 500+ 块滚动与拖拽手感 | 待用户按 `06-UAT.md` 执行 |
| 3 | `@internal` 内部事件三态锁定 | 待用户按 `06-UAT.md` 执行 |

阶段判据：机器门禁 12 条全绿已达成；人工三条的结论表留在 `06-UAT.md` 末尾，由用户填写。

## Task Commits

Each task was committed atomically:

1. **Task 1: 全量机器门禁 + 回填 `06-VALIDATION.md`** - `17c9cc14` (chore)
2. **Task 2: 交付 `06-UAT.md` 人工验收清单** - `c4901576` (docs)
3. **Task 3: 收口报告（artifacts / source audit / 追溯）** - 本文件的提交 (docs)

**Plan metadata:** 本文件与 `STATE.md` / `ROADMAP.md` 一并提交。

## Files Created/Modified

- `.planning/phases/06-event-editor/06-VALIDATION.md` - 回填 Plan/Wave/Task、实测结果、置 validated
- `.planning/phases/06-event-editor/06-UAT.md` - 新增：三条人工验收 + 结论表
- `.planning/phases/06-event-editor/06-14-SUMMARY.md` - 新增：本收口报告
- `packages/libs/editor-impl/src/event/components/BlockParam.tsx` - 纯格式化（prettier）
- `packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx` - 纯格式化（prettier）

## Decisions Made

- Wave 列按各计划 frontmatter 的真实 `wave` 回填（3/4/…/13），而不是沿用种子阶段的 0–3 估算——种子里的「Wave 0/1/2/3」是测试先后顺序的粗略分层，与真实计划波次不是一回事。
- lint 的 4 条 error 全部落在本阶段自己的文件上，因此按项目规则修复并重跑，而不是「记 red 收工」。
- 500+ 块的人工验收给出可复现的生成命令，且明确写出「演示宿主没有预置大事件」——不假装有这个入口。
- `implExports.js` 保留其「已知红」身份并原样粘贴四条报错，供后来者判断是否值得修。

## Issues Encountered

- PowerShell 读中文文件默认按 OEM 编码，`Get-Content` 会显示乱码；改用 `[System.IO.File]::ReadAllText(..., UTF8)` 与 `[Console]::OutputEncoding = UTF8` 后恢复正常，未影响任何产物。
- `git diff A..B` 在 PowerShell 里被解析成无参数形式而报 usage；改用 `git diff --name-only HEAD <base>` 完成 D-14 的「未改表格/地图/旧 Blockly」验证（结果为空）。

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: repudiation | `.planning/phases/06-event-editor/06-VALIDATION.md` | 阶段签核依赖文档自述；已用「命令 + exit code + 文件数/用例数」具体化（T-06-14-01 的缓解措施） |
| threat_flag: tampering | `.planning/phases/06-event-editor/06-14-SUMMARY.md` | 产出清单若凭记忆写会与实现漂移；本清单由源码 `export` / `data-test-id` / CSS 选择器枚举得出（T-06-14-02 的缓解措施） |

## User Setup Required

None —— 本阶段无外部服务配置；人工验收只需 `pnpm --filter @motajs/editor-dev dev` 后打开 `127.0.0.1:1056`。

## Next Phase Readiness

- 事件编辑器已可交付后续「面板整合阶段」消费：包 subpath `@motajs/editor-impl/event`、全部导出符号、CSS 前缀 `.eevent-`、54 个 `data-test-id`、面板 id `event-editor` 与标题规则、只读查询面 `IEventCatalog`。
- 门禁可复现：12 条命令与预期数字都写在 `06-VALIDATION.md` 与本文件。
- 未决项（`implExports.js` 已知红、`./shell` 悬空导出、A-10 Ctrl+Z 真实浏览器确认、500+ 虚拟化）已逐条登记，均在「面板整合阶段」之前可独立处理。

## Self-Check: PASSED

- `.planning/phases/06-event-editor/06-VALIDATION.md` 存在；无 `TBD`；frontmatter 三字段成立。
- `.planning/phases/06-event-editor/06-UAT.md` 存在；含 `500`、`@internal`、`pnpm --filter @motajs/editor-dev dev`、`验收结论`。
- `.planning/phases/06-event-editor/06-14-SUMMARY.md` 存在；含「本阶段产出清单」「Source audit」「EVENT-01」「未做」「implExports」。
- 三个任务提交均存在：`17c9cc14`、`c4901576`、本文件的提交。

---
*Phase: 06-event-editor*
*Completed: 2026-11-15*
