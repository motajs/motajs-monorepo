---
phase: 05-code
plan: 06
subsystem: editor-impl-code
tags: [code-panel, external-change, conflict-dialog, delete-state, close-three-state, switch-out, tdd]

# Dependency graph
requires:
  - phase: 05-code
    provides: Plan 04 的 CodePanel 类、视图与两个共享弹窗挂载（conflict / closeDialog 状态位）
  - phase: 05-code
    provides: Plan 05 的保存语义（快照基线、存在性探测、删除后按原路径重建 createResource）
provides:
  - src/code/codePanel.ts（onResourceChange / 冲突两选 / 删除两态 / onRequestClose / settleCloseDialog / handleCloseChoice / onDiscard / onSwitchOut / hasPendingConflict）
  - src/code/__tests__/codePanel.external.test.tsx（外部变化四态 + 回声 + 一次处理 + 读取失败兜底）
  - src/code/__tests__/codePanel.close.test.tsx（关闭三态三支 + onDiscard + onSwitchOut + 长文兜底）
affects:
  - 05-code Plan 07（视图完善时可依赖 hasPendingConflict 与删除态状态块）
  - 05-code Plan 09（注入源取消信号要接同一条 onRequestClose / onDiscard 链路）

# Actuals (#2632) —— 与计划的 estimate 配对；同一 estimateTokens 口径（改动 diff 的 chars/4）
actuals:
  tokens: 12534
  tasks: 3
  commits: 7
  plan_head_before: 1f16fb30dc4fece6620fc5dc5f559ad5c0ab481e

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "外部变化三问：路径是不是当前文件 → 内容是不是自己写的 → 本地脏不脏；三者决定重读 / 忽略 / 冲突"
    - "「文件已删除」用状态位（CodePanelStatus.Deleted）撤销编辑器挂载，而不是销毁面板或改 currentPath"
    - "冲突槽位只存一份：ICodePendingConflict 只带路径，种类与外部原文留在实例字段，两种冲突（改 / 删）共用同一个弹窗"
    - "关闭三态：resolve 函数只取一次并立刻清空，重复点按不会二次结算；保存失败仍结算为 Cancel，外壳不会永久等待"
    - "切出落盘只进写缓冲（IResource.write），不 flush、不抛；失败只写通知行"

key-files:
  created:
    - packages/libs/editor-impl/src/code/__tests__/codePanel.external.test.tsx
    - packages/libs/editor-impl/src/code/__tests__/codePanel.close.test.tsx
  modified:
    - packages/libs/editor-impl/src/code/codePanel.ts

key-decisions:
  - "`CodePanel.save` 改为返回失败原因（`Promise<string | undefined>`）：关闭三态要区分「保存成功」与「保存失败」，只靠通知行文案判断不可靠；Plan 05 的调用点只 `await`，签名变化无回归"
  - "`CodePanel.applyExternalText` 递增 `reloadToken`：视图的 `useStore` 默认浅比较，外部内容不在视图状态里，不换任何一个字段就不会重画（编辑器实例不重建，Monaco 视图状态仍保留）"
  - "`CodePanel.handleCloseChoice` 的 Discard 分支当场清待写与草稿：外壳随后投递的 `CodePanel.onDiscard` 因此是空操作，两次丢弃都幂等"
  - "删除冲突的「保留」不换基线（没有外部内容可换），靠 Plan 05 的 `createResource` 分支在保存时按原路径重建，无需额外标志位"
  - "「读取外部改动失败」放在脏判定之前：读取失败时无论本地脏不脏都只提示，绝不拿失败当「有冲突」弹框"

patterns-established:
  - "TDD 双提交：`test(05-06)` 先红（缺方法 / 缺分支的断言失败），`feat(05-06)` 转绿"
  - "共享弹窗断言按可见性判断：视图固定挂载两个弹窗，antd 关闭后只把 `.ant-modal-wrap` 设 `display: none`，节点仍在文档里"

requirements-completed: [CODE-01]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "外部修改 · 干净（UI 状态 10）：静默重读、替换模型内容、基线随外部内容更新，编辑器容器不重挂"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.external.test.tsx#干净时外部修改静默重读并更新基线"
        status: pass
    human_judgment: false
  - id: D2
    description: "变化路径 ≠ 当前文件：只让左栏 reloadToken 递增（新行出现），编辑器内容与基线不动"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.external.test.tsx#非当前路径的变化只让左栏重读"
        status: pass
    human_judgment: false
  - id: D3
    description: "自写回声：外部内容与当前文本相同即返回，不重读、不弹冲突、草稿保留"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.external.test.tsx#自写回声不触发重读或冲突"
        status: pass
    human_judgment: false
  - id: D4
    description: "外部修改 · 有改动（UI 状态 11）：弹共享冲突弹窗，且弹窗期间同一变化只处理一次（不重复读、不重复弹）"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.external.test.tsx#脏时外部修改弹冲突弹窗且只处理一次"
        status: pass
    human_judgment: false
  - id: D5
    description: "冲突选「放弃我的改动并刷新」：先丢弃该路径待写，再换外部原文，草稿与脏标记清空"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.external.test.tsx#冲突选放弃后重读外部内容并清掉草稿"
        status: pass
    human_judgment: false
  - id: D6
    description: "冲突选「保留我的改动，下次保存覆盖」：草稿留着、基线换成外部内容，下一次保存写入草稿"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.external.test.tsx#冲突选保留后下一次保存覆盖外部内容"
        status: pass
    human_judgment: false
  - id: D7
    description: "外部删除 · 干净（UI 状态 12）：切「文件已被删除」状态块、编辑器卸载、左栏该行消失、路径登记清空"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.external.test.tsx#干净时外部删除进入已删除态并释放路径"
        status: pass
    human_judgment: false
  - id: D8
    description: "外部删除 · 有改动选「放弃」：丢弃待写与草稿后进入已删除态"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.external.test.tsx#脏时外部删除选放弃进入已删除态"
        status: pass
    human_judgment: false
  - id: D9
    description: "外部删除 · 有改动选「保留」（D-26 / UI 状态 13）：留在编辑器、保持脏，保存时按原路径重建文件并回到左栏"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.external.test.tsx#脏时外部删除选保留后可保存重建文件"
        status: pass
    human_judgment: false
  - id: D10
    description: "非当前路径被删除：左栏该行消失，编辑器内容与基线不动，不进删除态"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.external.test.tsx#非当前路径被删除只让左栏刷新"
        status: pass
    human_judgment: false
  - id: D11
    description: "读取外部内容失败（UI-Considerations 兜底行）：不弹冲突框，通知行提示「读取外部改动失败，已保留你的改动」，草稿保留"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.external.test.tsx#读取外部改动失败只在通知行提示"
        status: pass
    human_judgment: false
  - id: D12
    description: "关闭 · 干净：直接返回 Save，不弹三态框"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.close.test.tsx#不脏时直接放行且不弹窗"
        status: pass
    human_judgment: false
  - id: D13
    description: "关闭 · 有改动（UI 状态 18）：返回未结算的 Promise 并弹出共享三态框，三个选择都在"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.close.test.tsx#脏时返回未解决的 Promise 并弹出三态框"
        status: pass
    human_judgment: false
  - id: D14
    description: "「保存并关闭」成功：弹窗收起、Promise 解决为 Save、磁盘写入草稿"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.close.test.tsx#保存并关闭成功后结算为 Save"
        status: pass
    human_judgment: false
  - id: D15
    description: "「保存并关闭」失败：弹窗保持打开、错误行「保存失败：{原因}」、Promise 解决为 Cancel（标签不永久等待）"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.close.test.tsx#保存失败时弹窗保持打开并结算为 Cancel"
        status: pass
    human_judgment: false
  - id: D16
    description: "「不保存关闭」：discardPendingResource 被调用、草稿清回基线、弹窗收起、Promise 解决为 Discard"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.close.test.tsx#不保存关闭丢弃待写与草稿并结算为 Discard"
        status: pass
    human_judgment: false
  - id: D17
    description: "「取消」：弹窗收起、Promise 解决为 Cancel、内容与脏标记都不变"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.close.test.tsx#取消后内容与脏标记都不变"
        status: pass
    human_judgment: false
  - id: D18
    description: "onSwitchOut：只把草稿写进写缓冲，不 flush、不抛；磁盘保持旧内容"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.close.test.tsx#切走时只写缓冲不落盘"
        status: pass
    human_judgment: false
  - id: D19
    description: "onSwitchOut 失败：只在通知行提示，绝不抛给外壳"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.close.test.tsx#切走失败只在通知行提示"
        status: pass
    human_judgment: false
  - id: D20
    description: "关闭弹窗长文兜底：失败原因极长时错误行文本完整、弹窗结构仍在（UI-Considerations 兜底行）"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.close.test.tsx#保存失败原因很长时错误行完整渲染"
        status: pass
    human_judgment: false

# Metrics
duration: ~34 min
completed: 2026-11-11
status: complete
---

# Phase 5 Plan 06: 外部变化与关闭三态 Summary

**代码面板补齐了「外部世界」与「用户点 ✕」两条链路：文件被外部改了 / 删了时按干净度分流，关闭时用三态弹窗决定保存还是丢弃，切走只把草稿放进写缓冲。**

## Performance

- **Duration:** ~34 min
- **Started:** 2026-11-11T02:34:22Z
- **Completed:** 2026-11-11T03:08:28Z
- **Tasks:** 3 / 3
- **Files modified:** 3（1 个实现 + 2 个新测试）

## Accomplishments

- `CodePanel.onResourceChange`（UI 状态 10–13 / D-14 / D-26）：非当前路径只递增 `reloadToken`；当前文件先读外部内容——读不到只在通知行提示，与当前文本相同按「自写回声」跳过；干净则替换模型内容与基线（编辑器不重挂），脏则弹共享冲突弹窗，删除则分「干净进已删除态 / 有草稿先问」。
- 冲突两选落地：`CodePanel.discardConflict` 先 `discardPendingResource` 再换外部原文；`CodePanel.keepConflict` 保留草稿、只把基线换成外部内容，下一次保存自然覆盖。
- 删除两态落地：干净时 `CodePanel.enterDeletedState` 卸载编辑器、`reportResourcePaths([])` 释放路径、左栏重读；有草稿时选「保留」不换基线，保存沿 Plan 05 的 `createResource` 按原路径重建（D-26）。
- 一次变化只处理一次：`conflict` 非空期间同一路径的重复通知直接丢弃（UI-SPEC 状态互斥第 3 条）。
- `CodePanel.hasPendingConflict` 供外壳复用标签前询问。
- 关闭三态（UI 状态 18 / D-14）：`onRequestClose` 干净直接 `Save`，脏则弹共享三态框并返回 Promise；`settleCloseDialog` 只结算一次；「保存并关闭」成功才 `Save`，失败弹窗留在屏上显示「保存失败：{原因}」并结算 `Cancel`；「不保存关闭」先 `discardPendingResource` 再清草稿，结算 `Discard`；「取消」结算 `Cancel` 且内容不变。
- `CodePanel.onSwitchOut`：只把草稿写进资源写缓冲，不 `flushResource`、不抛错，失败只写通知行；`CodePanel.onDiscard` 由外壳投递时清待写与草稿。
- 20 条专项测试全部经真实资源层驱动（`updateResource` 作废缓存、`deleteResource` 删文件并移出索引、`flushContent` 真写盘），不是替身伪造的状态。

## Task Commits

每个任务按 TDD 双提交（失败测试 → 实现）：

1. **Task 1 RED：外部重读 / 非当前路径 / 回声的失败测试** - `2d6249f5` (test)
2. **Task 1 GREEN：`onResourceChange` 与静默重读** - `fb991d28` (feat)
3. **Task 2 RED：冲突两选、删除两态、一次处理、读取失败的失败测试** - `8074cb25` (test)
4. **Task 2 GREEN：冲突槽位与删除两态** - `821c3fb9` (feat)
5. **Task 2 测试校正：共享弹窗按可见性断言** - `c4133c49` (test)
6. **Task 3 RED：关闭三态与切出落盘的失败测试** - `29482fdf` (test)
7. **Task 3 GREEN：关闭三态 / onDiscard / onSwitchOut** - `7e7e1b61` (feat)

**Plan metadata:** 本 SUMMARY 的提交（docs: complete 05-06）。

## Files Created/Modified

- `packages/libs/editor-impl/src/code/codePanel.ts` — 新增 `onResourceChange` / `hasPendingConflict` / `onRequestClose` / `onDiscard` / `onSwitchOut` 与私有 `readExternalText` / `applyExternalText` / `openConflict` / `clearConflict` / `discardConflict` / `keepConflict` / `handleExternalDelete` / `enterDeletedState` / `discardDraft` / `discardCurrentDraft` / `settleCloseDialog` / `handleCloseChoice` / `publishCloseDialog`；`save` 改为返回失败原因。
- `packages/libs/editor-impl/src/code/__tests__/codePanel.external.test.tsx` — 11 条外部变化用例（干净重读 / 非当前路径 / 回声 / 冲突一次 / 放弃 / 保留 / 删除干净 / 删除放弃 / 删除保留重建 / 非当前路径删除 / 读取失败）。
- `packages/libs/editor-impl/src/code/__tests__/codePanel.close.test.tsx` — 9 条关闭用例（干净 / 脏等待 / 保存并关闭 / 保存失败 / 不保存关闭 / 取消 / 切出写缓冲 / 切出失败 / 长文兜底）。

## Decisions Made

- **`save` 返回失败原因而不是只写通知行**：关闭三态必须知道「真的保存成功了吗」，读通知行文案既脆弱又会与旧文案混淆。返回 `undefined` 表示成功（含「未改动无操作」），返回字符串表示失败原因；Plan 05 的调用点本来就只 `await`，无回归。
- **外部重读必须递增 `reloadToken`**：`useStore` 默认按浅比较去重，而外部内容不在视图状态里，只改模型不会触发重画。递增左栏令牌既让文件浏览器重读目录，也让这一帧真的重渲；编辑器实例不重建，Monaco 视图状态仍保留。
- **冲突槽位只放一份**：`ICodePendingConflict` 只带路径（类型是 Plan 04 定稿的，本计划不改 `types.ts`），变化种类与外部原文放实例字段，改 / 删两种冲突共用同一个共享弹窗。
- **删除冲突的「保留」不换基线**：删除没有可比的外部内容；保留草稿后仍是脏的，保存时 Plan 05 的 `createResource` 会按原路径重建，不需要额外标志位。
- **Discard 当场清草稿**：外壳收到 `Discard` 后还会投递 `onDiscard`，两处都清一次是幂等的；这样即使外壳实现只结算不回投，用户也已经丢弃了草稿，不会出现「点了不保存却仍算脏」。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] 外部重读后编辑器画面不刷新**
- **Found during:** Task 1 GREEN 首次运行
- **Issue:** 模型内容确实换成了外部文本，`isDirty()` 也为假，但 `<textarea>` 仍显示旧文本。原因是视图用 `useStore`（默认浅比较）订阅状态，外部内容不在视图状态里，`publish` 前后所有字段都相同 → React 不重画。
- **Fix:** `CodePanel.applyExternalText` 在发布时同时递增 `reloadToken`（左栏重读目录本来就是合理副作用），让浅比较一定判不等，从而真正重渲；编辑器实例不重建，视图状态保留。
- **Files modified:** `codePanel.ts`
- **Verification:** `codePanel.external.test.tsx` 干净重读用例通过；`src/code` 全量 74 条通过。
- **Committed in:** `fb991d28`

**2. [Rule 1 - Bug] 「关闭弹窗是否关闭」不能按节点是否存在断言**
- **Found during:** Task 2 GREEN 运行
- **Issue:** `CodePanelView` 固定挂载两个共享弹窗（与表格面板的条件挂载不同），antd 关闭后只把外层 `.ant-modal-wrap` 设成 `display: none`，节点仍在文档里，`queryByTestId(...)` 永远非空。
- **Fix:** 测试改成按可见性判断（`window.getComputedStyle(wrap).display !== 'none'`），并在实现无关的层面证明「弹窗已收起」；视图文件按本计划边界不改。
- **Files modified:** `codePanel.external.test.tsx`（`codePanel.close.test.tsx` 从一开始就用同一判据）
- **Verification:** 20 条专项测试全部通过。
- **Committed in:** `c4133c49`

**3. [Rule 3 - Blocking] 裸面板测试里「不保存关闭」拿不到外壳投递的 `onDiscard`**
- **Found during:** Task 3 GREEN 运行
- **Issue:** 直接构造面板时没有外壳，点「不保存关闭」只经 `onCloseChoice`，`context.discardPendingResource` 一次都不会被调用；计划要求这一支当场丢弃。
- **Fix:** `CodePanel.handleCloseChoice` 的 Discard 分支先调 `discardCurrentDraft()` 再结算；外壳随后投递的 `CodePanel.onDiscard` 仍会执行同一套清理（幂等）。
- **Files modified:** `codePanel.ts`
- **Verification:** `codePanel.close.test.tsx` 不保存关闭用例通过（`discardedPaths` 含当前路径、草稿清回基线）。
- **Committed in:** `7e7e1b61`

---

**Total deviations:** 3 auto-fixed（2 属 Rule 1 的自纠，1 属 Rule 3 的测试装配缺口）
**Impact on plan:** 语义完全按 D-14 / D-26 / UI 状态 10–13、18 落地，没有范围扩张；唯一触及计划外的事实是「视图固定挂载弹窗」这一既有实现，本计划按要求没有改视图，只调整了断言方式。

## TDD Gate Compliance

计划为 `type: execute`，三个任务都带 `tdd="true"`；`workflow.tdd_mode` 未启用，但仍按 RED → GREEN 提交：

| Task | RED commit | RED 证据 | GREEN commit | GREEN 证据 |
|------|-----------|----------|--------------|-----------|
| Task 1 | `2d6249f5` | `TypeError: harness.panel.onResourceChange is not a function`（3 tests，3 failed） | `fb991d28` | 3/3 通过 |
| Task 2 | `8074cb25` | 6 failed / 5 passed（冲突框找不到、`code-deleted` 找不到、`expected [] to have a length of 1`） | `821c3fb9` | 11/11 通过；`src/code` 65/65 |
| Task 3 | `29482fdf` | `TypeError: harness.panel.onRequestClose is not a function`（9 tests，9 failed） | `7e7e1b61` | 9/9 通过；`src/code` 74/74 |

## Issues Encountered

- 打开共享弹窗时 antd 的滚动条测量会调用 `getComputedStyle(elt, pseudoElt)`，jsdom 未实现该重载，stderr 会出现 `Error: Not implemented` 噪声；不影响任何断言，表格面板的弹窗用例同样存在。
- PowerShell 直接把中文测试名打到终端会乱码，仅影响终端显示，不影响测试结果与文件内容。

## 已验证的风险（已接受）

- **T-05-06-04（错误原因长文）**：错误原因来自本地解析 / IO，经 React 文本节点渲染；长文换行由共享弹窗 CSS 承担，本计划只断言文本完整与结构仍在（长文用例）。

## User Setup Required

None - 无外部服务或环境变量配置。

## 验证证据（逐条）

```text
===== 1) 两份专项测试 =====
pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/codePanel.external.test.tsx src/code/__tests__/codePanel.close.test.tsx
 ✓ src/code/__tests__/codePanel.external.test.tsx (11 tests) 672ms
 Test Files  2 passed (2)
      Tests  20 passed (20)
EXIT_1=0

===== 2) 代码目录全量 =====
pnpm --filter @motajs/editor-impl exec vitest run src/code
 Test Files  9 passed (9)
      Tests  74 passed (74)
EXIT_2=0

===== 3) typecheck =====
pnpm --filter @motajs/editor-impl typecheck
$ tsc -b
EXIT_3=0

===== 4) coreModuleState =====
node scripts/verify/coreModuleState.js
coreModuleState: 全部断言通过（真实树 0 条 error 级受限规则、模块级 let/export let/const 容器各被拦下、Object.freeze 与 as const 结构性豁免、五条被禁全局逐行命中、process.env 与 import.meta.env 各被拦下、core.ts、src/__tests__/** 与新增测试树的 module-state 豁免与 PORT-02 覆盖面均成立）
EXIT_4=0

===== 5) coreImportType =====
node scripts/verify/coreImportType.js
coreImportType: 全部断言通过（真实树扫描 363 个源码文件、0 条 import type；两极性 fixture 逐行命中 2 条 import type、1 个 clean 用例 0 误报并已删除）
EXIT_5=0

===== 6) coreBoundaries =====
node scripts/verify/coreBoundaries.js
coreBoundaries: 全部断言通过（真实树 0 违规、能力互斥与底层→实现方向各被拦、底层不触达真实文件系统两极性、PKG-03 负极性 TS2307、两包 manifest 与 editor→impl 边方向正确）
EXIT_6=0
（stderr 只有 Node DEP0190 DeprecationWarning）

===== 7) ESLint / Prettier（本计划三个文件） =====
pnpm exec prettier --check codePanel.ts + 两份测试  → All matched files use Prettier code style!  EXIT 0
pnpm exec eslint <同三个文件>                        → EXIT 0
```

## Known Stubs

None — 本计划没有留下占位实现。注入源（片段）模式的取消信号与 `onRequestClose` 的注入源分支按计划留给 Plan 09（`onSwitchOut` 已经按模式短路）。

## Threat Flags

None — 本次只改面板的数据层与两份测试：外部变化全部经资源层读取（不直接触达文件系统）、丢弃用的是 `discardPendingResource`（T-05-06-02）、切出只写缓冲不 flush 也不抛（T-05-06-03）；冲突弹窗正文复用共享组件，路径不进入正文，长文由共享 CSS 换行（T-05-06-04 已接受）。

## Next Phase Readiness

- Plan 07（视图完善）可直接使用 `CodePanelStatus.Deleted` 状态块、`hasPendingConflict()` 与 `closeDialog` 状态位，不需要再动数据层。
- Plan 09（注入源）只需在 `onRequestClose` / `onDiscard` 里补「回调调用方取消」，`onSwitchOut` 的注入源短路已经就位。
- 计划 06 的 `must_haves` 全部有测试或源码证据；无阻塞项。

---

*Phase: 05-code*
*Completed: 2026-11-11*

## Self-Check: PASSED

- 三个改动文件均在磁盘上：`codePanel.ts`、`codePanel.external.test.tsx`、`codePanel.close.test.tsx`。
- 7 个任务提交都在 `git log --all` 中：`2d6249f5`、`fb991d28`、`8074cb25`、`821c3fb9`、`c4133c49`、`29482fdf`、`7e7e1b61`。
- 验证证据：20/20 专项测试、74/74 目录测试、typecheck、三条结构门禁全部 exit 0；ESLint / Prettier 对三个文件 exit 0。
- 未改动 `STATE.md` / `ROADMAP.md`：按编排器要求由其自行写入。
