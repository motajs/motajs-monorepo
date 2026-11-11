---
phase: 05-code
plan: 05
subsystem: editor-impl-code
tags: [code-panel, save-semantics, dirty-guard, resource-write-buffer, tdd]

# Dependency graph
requires:
  - phase: 05-code
    provides: Plan 04 的代码面板 tracer（CodePanel 类、视图、FakeFileSystem / fakeMonaco、isDirty / refreshPendingWrites / handleFileOpen 骨架）
provides:
  - src/code/codePanel.ts（补齐保存快照、未改动短路、并发保护、删除后重建、reloadToken 递增）
  - src/code/__tests__/codePanel.save.test.tsx（重建 / 重建失败 / JSON 门禁 / jsonc / 未改动 / 并发 / flush 失败 / 快照基线）
  - src/code/__tests__/codePanel.navigation.test.tsx（同路径 / 干净切换 / 跳已有标签 / 脏拦截 / 待写第二来源 / 空路径登记 / 零字节 / CRLF / 左栏顺序）
affects:
  - 05-code Plan 06（切走落盘与外部变化冲突会复用 save 的快照与守卫）
  - 05-code Plan 09（UAT 手测会核对重建与阻止切换文案）

# Actuals (#2632) —— 与计划的 estimate 配对；同一 estimateTokens 口径（改动 diff 的 chars/4）
actuals:
  tokens: 9039
  tasks: 3
  commits: 5
  plan_head_before: 3324d09e348dc8ab8f278bbf14412db69f2cb1dc

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "存在性判定：`IEditorPanelContext.requestResource` 永远返回句柄，只有 `IResource.request()` 才可能抛「文件不存在」"
    - "删除后重建：`context.createResource(path, snapshot)` 直接写盘并建索引，是唯一绕过 5 秒写缓冲的例外（D-26）"
    - "脏判定两个来源：当前文本 ≠ 基线，或当前路径仍在待写集合（`context.watchPendingChange`）"
    - "保存快照：`baselineText` 只抬到保存时快照，保存期间的新输入仍算脏"

key-files:
  created:
    - packages/libs/editor-impl/src/code/__tests__/codePanel.save.test.tsx
    - packages/libs/editor-impl/src/code/__tests__/codePanel.navigation.test.tsx
  modified:
    - packages/libs/editor-impl/src/code/codePanel.ts
    - packages/libs/editor-impl/src/code/__tests__/codePanel.test.tsx

key-decisions:
  - "`CodePanel.save` 先判未改动（内容等于基线且没有待写）→ 直接返回；不写盘、不动通知行（E1 / E5）"
  - "`CodePanel.save` 用 `Resource.request()` 抛错 / 返回 undefined 判定「文件已不在」，再走 `createResource` 原路径重建；`requestResource()` 返回 null 只按「无法打开资源」处理"
  - "`CodePanel.save` 成功后 `reloadToken += 1` 并发布，让左栏按令牌重读目录"
  - "`CodePanel.openFile` 顺序固定为：同路径短路 → `focusResourceTab` → 脏拦截 → 读取（D-08 优先于 D-25）"
  - "零字节用例改为「先写非空并保存，再清空并保存」，避免把「未改动无操作」误当成空字符串保存能力"

patterns-established:
  - "TDD 双提交：`test(05-05)` 先红（断言计划行为失败），`feat(05-05)` 转绿"
  - "专项测试自持记录型上下文：包一层真实 `ResourceSystem`，只记录 `requestResource` / `createResource` / `reportResourcePaths` / 待写回调"

requirements-completed: [CODE-01]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "外部删除后保留改动，保存时按原路径重建文件；索引与左栏都重新包含它"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.save.test.tsx#删除后保存按原路径重建文件，索引与左栏都重新包含它"
        status: pass
    human_judgment: false
  - id: D2
    description: "重建失败时保留草稿、通知行显示「保存失败：…」、编辑器不卸载"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.save.test.tsx#重建失败时保留草稿并显示保存失败"
        status: pass
    human_judgment: false
  - id: D3
    description: "保存状态机：未改动静默无操作、JSON 门禁、jsonc 放行、并发只写一次、flush 失败保留脏、快照基线"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.save.test.tsx#内容未改动时保存是静默无操作，#json 解析失败时拒绝保存且不写盘，#jsonc 带注释与尾逗号时可以保存，#保存进行中再次保存被忽略且只写一次，#flush 失败时保留草稿与脏标记，#保存期间继续输入时新内容仍算脏"
        status: pass
    human_judgment: false
  - id: D4
    description: "文件导航：同路径无操作、干净切换并整份替换路径登记、跳已有标签优先于脏拦截、脏时拒绝切换、待写第二来源、空路径登记"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.navigation.test.tsx#同一路径重复点击不触发再次读取，#干净状态下可以切换文件并整份替换路径登记，#目标已在别处打开时只跳转不读取，#脏状态下点已在别处打开的文件仍然跳转，#脏状态下点另一个文件被拒绝切换，#当前路径在待写集合里时算脏且保存按钮可用，#没有目标文件时上报空路径集合"
        status: pass
    human_judgment: false
  - id: D5
    description: "边缘行为：零字节文件可编辑并保存空字符串、CRLF 逐字写回、左栏顺序沿用共享浏览器不排序"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.navigation.test.tsx#零字节文件可打开且能把空字符串保存回磁盘，#含 CRLF 的文件保存后仍逐字保留 CRLF，#左栏文件顺序与目录列举顺序一致"
        status: pass
    human_judgment: false

# Metrics
duration: ~18 min
completed: 2026-11-11
status: complete
---

# Phase 5 Plan 05: 文件源导航与保存语义 Summary

**代码面板的文件源行为补齐为「像编辑器一样可靠」：保存按快照落盘且并发只写一次、脏时阻止切换、已打开的文件优先跳转、外部删除后按原路径重建并让左栏重新出现。**

## Performance

- **Duration:** ~18 min（含中断复盘的评估与重建提交）
- **Started:** 2026-11-11T10:00Z（测试首发时间）
- **Completed:** 2026-11-11T10:20Z
- **Tasks:** 3 / 3
- **Files modified:** 4（1 个实现 + 3 个测试）

## Accomplishments

- `CodePanel.save`（D-24 / D-26）：取快照 → 用 `Resource.request()` 探存在性 → 文件仍在则 `resource.write(snapshot)`，已被外部删除则 `context.createResource(path, snapshot)` 原路径重建 → 两条路径都 `flushResource` → 仅成功后把 `baselineText` 抬到快照、发布 `reloadToken + 1` 与「已保存」。并发期间第二次保存直接返回，只写一次。
- `CodePanel.save`（E1 / E5 / D-15）：内容等于基线且没有待写时静默无操作；`json` / `jsonc` 语言在保存前用 `parseCodeJson` 门禁，解析失败不写盘、不改基线、不关标签。
- `CodePanel.openFile`（D-08 / D-25）：同路径短路 → `context.focusResourceTab(path)` → 脏拦截 → 读取；脏状态下点另一个未在别处打开的文件被拒绝并显示固定文案，目标已在别处打开时仍然跳转。
- 脏判定的第二个来源（04.3 写缓冲）落地为 `CodePanel.refreshPendingWrites`：当前路径在待写集合里时同样算脏、保存按钮可用。
- 两份专项测试共 18 条，驱动真实资源层（`deleteResource` / `createResource` / `listDirectory` / `flushContent`），不是替身伪造的「已删除」标志。

## Task Commits

每个任务按 TDD 双提交（失败测试 → 实现）：

1. **Task 1 RED：删除后重建的失败测试** - `81964244` (test)
2. **Task 1 GREEN：保存时按原路径重建** - `3601fadd` (feat)
3. **Task 2：文件导航与脏拦截测试** - `54eb6ce8` (test)
4. **Task 3 RED：保存状态机的失败测试** - `7e23c259` (test)
5. **Task 3 GREEN：未改动短路 + tracer 期望校正** - `d56fa023` (feat)

**Plan metadata:** 本 SUMMARY 的提交（docs: complete 05-05）。

_注：Task 2 的实现（`isDirty` / `refreshPendingWrites` / `handleFileOpen` / `openFile` 顺序）在 Plan 04 的 tracer 中已存在，因此该任务只有测试提交（见偏差 2）。_

## Files Created/Modified

- `packages/libs/editor-impl/src/code/codePanel.ts` — `save` 增加未改动短路、存在性探测、`createResource` 重建、`reloadToken` 递增；doc 注释写明「只有 `IResource.request()` 能判定存在性」。
- `packages/libs/editor-impl/src/code/__tests__/codePanel.save.test.tsx` — 8 条保存语义用例（重建 / 重建失败 / 未改动 / JSON 门禁 / jsonc / 并发 / flush 失败 / 快照基线）。
- `packages/libs/editor-impl/src/code/__tests__/codePanel.navigation.test.tsx` — 10 条导航用例（同路径 / 干净切换 / 跳标签 / 脏拦截 / 待写来源 / 空登记 / 零字节 / CRLF / 顺序）。
- `packages/libs/editor-impl/src/code/__tests__/codePanel.test.tsx` — 两条 tracer 期望改为新语义：未改动保存是无操作、CRLF 在资源层逐字保留。

## Decisions Made

- **存在性只能用 `IResource.request()` 判定**：`IEditorPanelContext.requestResource` 无条件返回句柄（`ResourceSystem.requestResource` 直接 `new Resource`），拿它的返回值为 null 判断「文件已删」永远不会发生。
- **删除后重建走 `createResource` 而不是 `write` + `flush`**：只写盘不建索引，左栏 `listDirectory` 里不会出现该行；`createResource` 是 D-24 下唯一允许绕过 5 秒写缓冲的例外。
- **`reloadToken` 在保存成功后递增**：左栏 `FileBrowser` 的读目录 effect 依赖该令牌，重建后无需手动刷新即可看到该行。
- **未改动短路放在 JSON 门禁之前**：未改动本来就不写盘，没有解析必要；也让「按钮禁用 / Ctrl+S 静默」的行为一致。
- **零字节用例不再断言「打开后直接保存」**：在新语义下那是无操作；改成「写非空 → 保存 → 清空 → 保存」，真正验证空字符串落盘。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] 上一轮中断留下的未提交工作有 style 缺陷，且三个任务混在同一份改动里**
- **Found during:** 执行前复盘 `git status` / `git diff`
- **Issue:** 两个新测试文件未过 Prettier；`save.test.tsx` 里有一个从未使用的 `flush` 辅助函数（ESLint warning）；实现与测试跨三个任务混在一起，无法按任务原子提交。
- **Fix:** 保留已通过验证的语义与断言内容，按三个任务重建为 TDD 双提交；删掉未使用的辅助函数；用 `prettier --check` 与 `eslint` 复验（均 exit 0）。XML 约束下只改这四个文件。
- **Files modified:** `codePanel.ts`、`codePanel.save.test.tsx`、`codePanel.navigation.test.tsx`、`codePanel.test.tsx`
- **Verification:** `prettier --check` / `eslint` 四个文件 exit 0；`vitest run src/code` 54/54 通过。
- **Committed in:** `81964244` / `3601fadd` / `54eb6ce8` / `7e23c259` / `d56fa023`

**2. [Rule 3 - Blocking] Task 2 的实现已由 Plan 04 落地，无法产生「实现前失败」**
- **Found during:** Task 2 写测试后首次运行
- **Issue:** `isDirty` / `refreshPendingWrites` / `handleFileOpen` / `openFile` 的「跳标签 → 脏拦截 → 读取」顺序在 Plan 04 的 tracer 中已实现（05-04-SUMMARY 的 affects 也写明 Plan 05 只需补测试），10 条导航用例一次全绿。
- **Fix:** 按 TDD fail-fast 规则先核查，确认是「功能已存在」而非测试写错；本任务只提交测试，并在本 SUMMARY 记录该情况。
- **Files modified:** `codePanel.navigation.test.tsx`
- **Verification:** 10/10 通过；`CodePanel.openFile` 源码顺序与计划一致。
- **Committed in:** `54eb6ce8`

**3. [Rule 1 - Bug] 零字节用例在「未改动即无操作」下变成恒真空断言**
- **Found during:** Task 2 复盘上一轮的测试内容
- **Issue:** 原用例「打开空文件 → Ctrl+S → 磁盘仍为空」在保存被短路后，即使保存完全坏掉也会通过（磁盘本来就空）。
- **Fix:** 改为「写入非空并保存（磁盘变成该文本）→ 清空并保存（磁盘变回空字符串）」，两段都用 `isDirty()` 归零作为保存完成的信号。
- **Files modified:** `codePanel.navigation.test.tsx`
- **Verification:** 用例通过；把 `CodePanel.save` 的写入临时移除会让它失败。
- **Committed in:** `54eb6ce8`（测试文件首次提交）

**4. [Rule 3 - Blocking] 计划 `files_modified` 未列 `codePanel.test.tsx`，但新语义使其两条期望必然失败**
- **Found during:** Task 3 RED
- **Issue:** tracer 的「零字节保存」「CRLF 保存」两条用例都是「未改动直接保存」，与 Task 3 的未改动短路互斥。
- **Fix:** 按编排器硬规则第 1 条允许的例外，只把这两条期望改成新语义（未改动保存无操作；CRLF 改由资源层 `readContent` 断言），保存能力本身由本计划的两份专项测试覆盖。
- **Files modified:** `codePanel.test.tsx`
- **Verification:** `vitest run src/code` 全部 54 条通过。
- **Committed in:** `d56fa023`

**5. [Rule 1 - Bug] 重建用例的断言顺序会让 RED 以超时而非断言失败**
- **Found during:** Task 1 RED 复盘
- **Issue:** 先 `findByTestId` 等左栏行出现，失败表现为 1 秒超时；这不算「针对计划行为的断言失败」。
- **Fix:** 先断言 `createdPaths`、`writeContent` 未被调用、磁盘与索引状态，最后再等左栏行出现；RED 变为明确的 `expected [] to deeply equal ['src/content/item.ts']`。
- **Files modified:** `codePanel.save.test.tsx`
- **Verification:** RED 日志即为该断言；GREEN 后全部通过。
- **Committed in:** `81964244`

---

**Total deviations:** 5 auto-fixed（4 属 Rule 1/3 的自纠，1 属中断恢复的整理）
**Impact on plan:** 语义完全按 D-24 / D-25 / D-26 落地，没有范围扩张；唯一触及计划外文件的是 `codePanel.test.tsx` 的两条期望校正，且是为新语义不得不改。

## TDD Gate Compliance

计划为 `type: execute`，三个任务都带 `tdd="true"`；`workflow.tdd_mode` 未启用，但仍按 RED → GREEN 提交：

| Task | RED commit | RED 证据 | GREEN commit | GREEN 证据 |
|------|-----------|----------|--------------|-----------|
| Task 1 | `81964244` | 断言失败：`expected [] to deeply equal [ 'src/content/item.ts' ]`（2 tests，1 failed） | `3601fadd` | 2/2 通过；`codePanel.test.tsx` 4/4 通过 |
| Task 2 | 无（实现已存在，见偏差 2） | 10 条用例首次运行即全绿；核查为「行为已在 Plan 04 落地」 | `54eb6ce8`（测试即交付） | 10/10 通过 |
| Task 3 | `7e23c259` | 断言失败：`expected "writeContent" to not be called at all, but actually been called 1 times`（8 tests，1 failed） | `d56fa023` | 8/8 通过；全目录 54/54 通过 |

## Issues Encountered

- 上一轮执行被 Windows Update 重启打断，工作区留下未提交改动；本次先做「保留 / 重做」判定，再按任务重建提交（见偏差 1）。
- PowerShell 输出中文测试名会出现乱码，仅影响终端显示，不影响测试结果与文件内容。

## 已验证的风险（已接受）

- **T-05-05-04（超大文件导致卡顿）**：本阶段不做文件大小上限，与表格 / 地图面板保持一致。这是显式接受的风险，不在本计划静默跳过；UAT 若发现卡顿再单独立项。

## User Setup Required

None - 无外部服务或环境变量配置。

## 验证证据（逐条）

```text
===== 1) 两份专项测试 =====
pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/codePanel.save.test.tsx src/code/__tests__/codePanel.navigation.test.tsx
 Test Files  2 passed (2)
      Tests  18 passed (18)
EXIT_1=0

===== 2) 代码目录全量 =====
pnpm --filter @motajs/editor-impl exec vitest run src/code
 Test Files  7 passed (7)
      Tests  54 passed (54)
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
coreImportType: 全部断言通过（真实树扫描 361 个源码文件、0 条 import type；两极性 fixture 逐行命中 2 条 import type、1 个 clean 用例 0 误报并已删除）
EXIT_5=0

===== 6) coreBoundaries =====
node scripts/verify/coreBoundaries.js
coreBoundaries: 全部断言通过（真实树 0 违规、能力互斥与底层→实现方向各被拦、底层不触达真实文件系统两极性、PKG-03 负极性 TS2307、两包 manifest 与 editor→impl 边方向正确）
EXIT_6=0
（stderr 只有 Node DEP0190 DeprecationWarning）

===== 7) ESLint / Prettier（本计划四个文件） =====
pnpm exec prettier --check codePanel.ts + 三份测试  → All matched files use Prettier code style!  EXIT 0
pnpm exec eslint <同四个文件>                        → EXIT 0
```

## Known Stubs

None — 本计划没有留下占位实现。`onSwitchOut` / `onResourceChange` / 关闭三态弹窗的回调仍是空实现，但那是 Plan 06 的既定范围（Plan 04 已记录），不是本次引入的 stub。

## Threat Flags

None — 本次只改保存路径与测试：路径全部来自打开参数 / 资源层，面板不拼 `..`；重建只对「当前路径」调用 `createResource`；通知行与路径标签仍由 React 文本节点渲染（T-05-05-01 / 02 / 03 / 05 均已按计划缓解）。

## Next Phase Readiness

- Plan 06 可以直接复用 `CodePanel.save` 的快照语义与 `saving` 守卫：切走落盘与关闭三态只需在它之上补「保存并关闭 / 不保存关闭」。
- 外部变化冲突（`ExternalChangeDialog`）需要 Plan 06 接 `onResourceChange`；本次已确认「删除」在资源层的真实表现（`Resource.request()` 抛错 + 索引移除），可直接作为冲突判定的依据。
- 计划 05 的 `must_haves` 全部有测试或源码证据；无阻塞项。

---

*Phase: 05-code*
*Completed: 2026-11-11*

## Self-Check: PASSED

- 四个改动文件均在磁盘上：`codePanel.ts`、`codePanel.save.test.tsx`、`codePanel.navigation.test.tsx`、`codePanel.test.tsx`。
- 5 个任务提交都在 `git log --all` 中：`81964244`、`3601fadd`、`54eb6ce8`、`7e23c259`、`d56fa023`。
- 验证证据：18/18 专项测试、54/54 目录测试、typecheck、三条结构门禁全部 exit 0；ESLint / Prettier 对四个文件 exit 0。
- 未改动 `STATE.md` / `ROADMAP.md`：按编排器要求由其自行写入。
