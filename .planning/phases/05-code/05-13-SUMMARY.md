---
phase: 05-code
plan: 13
subsystem: editor-impl-table
tags: [table-tests, code-panel, injected-source, onsave, schema-mode, green-restore]

# Dependency graph
requires:
  - phase: 05-code
    provides: Plan 09 的注入源保存 / 取消回调（onSave / onCancel）
  - phase: 05-code
    provides: Plan 10 的 ICodePanelOpener 接缝与旧 ICodeEditorOpener 删除
provides:
  - src/table/__tests__/duplicatePath.test.tsx（捕获 request + onSave 结算）
  - src/table/__tests__/panelSync.uat.test.tsx（同上）
  - src/table/__tests__/schemaMode.test.tsx（同上 + 非法 JSON 不写回，含 schema 视图入口）
  - "src/table 全量 255 条通过、editor-impl typecheck exit 0（Plan 10 遗留红色中间态清除）"
affects:
  - 05-code 后续计划（表格测试不再有旧打开器残留）
  - 阶段验证（CODE-01 判据 3「从别的面板打开」回归面）

# Actuals (#2632) —— 与计划的 estimate 配对；同一 estimateTokens 口径（改动 diff 的 chars/4）
actuals:
  tokens: 2424
  tasks: 2
  commits: 2
  plan_head_before: b910148c4530d04db703df3266bdf2cf701c6e49

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "假打开器只捕获请求：open(request) 把 ICodeFragmentOpenRequest 收进数组，断言读请求字段，结算由测试显式调用 onSave / onCancel"
    - "保存失败用 Promise 拒绝表达：非法 JSON 断言 rejects.toThrow，不依赖任何 UI 文案节点"

key-files:
  created: []
  modified:
    - packages/libs/editor-impl/src/table/__tests__/duplicatePath.test.tsx
    - packages/libs/editor-impl/src/table/__tests__/panelSync.uat.test.tsx
    - packages/libs/editor-impl/src/table/__tests__/schemaMode.test.tsx

key-decisions:
  - "保留 schemaMode 既有的 TableCapabilitiesContext.Provider 渲染方式，只换能力字段名（codeEditor → codePanel），不顺手改成 CapabilityProvider——本计划只做接口迁移"
  - "非法 JSON 的断言从「屏幕上有提示文案」改为「onSave 拒绝且撤销栈为空」：新接缝下错误由代码面板显示，测试替身没有那层 UI"
  - "schemaMode 额外补一条 schema 视图下的非法 JSON 用例：计划要求该可失败断言入口来自 schema 视图，原有那条在数据视图，两条并存覆盖两个入口"

requirements-completed: [CODE-01]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "路径去重与面板同步两份测试改用捕获请求的假打开器：请求被收进数组，测试自己调 onSave 结算；被证明的行为（同面板一栏一条路径、另一个标签持有则切过去、代码写回 schema 后同面板立即同步）断言未削弱"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/table/__tests__/duplicatePath.test.tsx#数据栏 unsaved 时兄弟 schema 栏写盘：不记外部冲突、草稿保留、schema 写入被接受"
        status: pass
      - kind: unit
        ref: "src/table/__tests__/panelSync.uat.test.tsx#代码编辑器写回 schema 后同面板主数据表立即同步"
        status: pass
      - kind: command
        ref: "pnpm --filter @motajs/editor-impl exec vitest run src/table/__tests__/duplicatePath.test.tsx src/table/__tests__/panelSync.uat.test.tsx（16/16，exit 0）"
        status: pass
    human_judgment: false
  - id: D2
    description: "schema 视图与数据视图的「在代码编辑器中打开」都走新注入源打开器；保存非法文本被拒绝、数据与 schema 文档不变、不登记撤销；schema 视图下打开的是 schema 文件"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/table/__tests__/schemaMode.test.tsx#数据视图下打开数据文件并整份写回记一次可逆操作"
        status: pass
      - kind: unit
        ref: "src/table/__tests__/schemaMode.test.tsx#代码编辑器返回非法 JSON 时拒绝写回"
        status: pass
      - kind: unit
        ref: "src/table/__tests__/schemaMode.test.tsx#schema 视图下打开 schema 文件"
        status: pass
      - kind: unit
        ref: "src/table/__tests__/schemaMode.test.tsx#schema 视图下非法 JSON 被拒绝且不写回、不登记撤销"
        status: pass
    human_judgment: false
  - id: D3
    description: "Plan 10 的红色中间态清除：src/table 全量测试通过、editor-impl typecheck 退出 0、三条结构门禁全绿、零源码改动"
    requirement: CODE-01
    verification:
      - kind: command
        ref: "pnpm --filter @motajs/editor-impl exec vitest run src/table（30 文件 / 255 条，exit 0）"
        status: pass
      - kind: command
        ref: "pnpm --filter @motajs/editor-impl typecheck（exit 0）"
        status: pass
      - kind: command
        ref: "node scripts/verify/coreBoundaries.js（exit 0）"
        status: pass
      - kind: command
        ref: "node scripts/verify/coreModuleState.js（exit 0）"
        status: pass
      - kind: command
        ref: "node scripts/verify/coreImportType.js（exit 0）"
        status: pass
      - kind: command
        ref: "git status --porcelain -- packages（提交后为空，仅三份测试文件被改）"
        status: pass
    human_judgment: false

# Metrics
duration: ~7 min
completed: 2026-11-11
status: complete
---

# Phase 5 Plan 13: 三份表格测试迁到注入源打开器 Summary

**三份还在调用已删除接口的表格测试改成了「替身只收请求、测试自己点保存」的形状；`src/table` 全量 255 条恢复全绿，`editor-impl` 类型检查也随之回到 0 错误，Plan 10 留下的红色中间态被清掉。**

## Performance

- **Duration:** ~7 min
- **Started:** 2026-11-11T08:09Z（首个 RED 运行）
- **Completed:** 2026-11-11T08:16Z
- **Tasks:** 2 / 2
- **Files changed:** 3（全部为修改，无新建；零源码改动）

## Accomplishments

- `duplicatePath.test.tsx`：假打开器从「返回一段文本的 Promise」改成把 `ICodeFragmentOpenRequest` 收进数组；「数据栏 unsaved 时兄弟 schema 栏写盘」用例改为测试自己调 `requests[0].onSave!(...)` 结算，其余断言（不记外部冲突、草稿保留、schema 写入被接受）逐条保留。
- `panelSync.uat.test.tsx`：同形状迁移；「代码编辑器写回 schema 后同面板主数据表立即同步」在 `onSave` 之后照旧 `panel.save(1)` + 冲刷，断言 schema 栏显示 `number`、数据栏换成数字输入框。
- `schemaMode.test.tsx`：三处假打开器全部改成捕获请求；数据视图写回、非法 JSON 拒绝、schema 视图打开 schema 文件三条用例迁移；非法 JSON 的断言从「屏幕上有提示文案」改为「`onSave` 拒绝 + 撤销栈为空 + 文档不变」；另补一条 schema 视图下的同口径用例。
- 三份文件里 `ICodeEditorOpener` / `ICodeEditorOpenRequest` / `codeEditor` 零残留（`openCurrentViewInCodeEditor` 是生产方法名，按设计保留）。
- 验证：`src/table` 30 个文件 / 255 条全过；`typecheck` exit 0；三条结构门禁 exit 0；Prettier / ESLint 干净。

## Task Commits

1. **Task 1：迁移 duplicatePath 与 panelSync.uat** — `729d930f` (test)
2. **Task 2：迁移 schemaMode + 全量 src/table + 门禁** — `2ef8b7cf` (test)

## Files Created/Modified

- `packages/libs/editor-impl/src/table/__tests__/duplicatePath.test.tsx` — 假打开器改为捕获请求；写回由测试调 `onSave` 结算。
- `packages/libs/editor-impl/src/table/__tests__/panelSync.uat.test.tsx` — 同上，保留写回后同面板同步断言。
- `packages/libs/editor-impl/src/table/__tests__/schemaMode.test.tsx` — 三处迁移 + 非法 JSON 断言改为拒绝语义 + 新增 schema 视图非法 JSON 用例。

## Decisions Made

- **只换能力字段名，不换渲染方式**：`schemaMode` 仍用 `TableCapabilitiesContext.Provider` 注入能力包（`externalEditor` 用的 `CapabilityProvider` 是另一层封装）；本计划是接口迁移，不做额外重构。
- **错误断言改口径**：旧实现把「内容不是合法的 JSON，未写回。」写进表格提示位，测试能按文案找节点；新实现由 `onSave` 抛错、代码面板负责显示，测试替身里没有那层 UI，因此改为断言 Promise 拒绝并配合「撤销栈为空 / 文档不变」证明没有写回。
- **两个入口都覆盖**：计划要求该可失败断言来自 schema 视图，而原有那条在数据视图；两条并存，覆盖工具栏在两个视图下的写回门禁。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] `schemaMode` 补一条 schema 视图下的非法 JSON 用例**
- **Found during:** Task 2（迁移 `schemaMode` 时）
- **Issue:** 计划 Task 2 要求「补/保留一条 `onSave('{not json')` 被拒绝的可失败断言，入口来自 schema 视图」，但文件里原有的非法 JSON 用例入口是数据视图；只迁移原用例会缺 schema 视图这条入口。
- **Fix:** 保留原用例（改为拒绝语义）并新增「schema 视图下非法 JSON 被拒绝且不写回、不登记撤销」，断言 schema 文档不变、撤销栈为空。
- **Files modified:** `src/table/__tests__/schemaMode.test.tsx`
- **Verification:** `schemaMode` 14/14 通过；`src/table` 全量 255/255；`typecheck` exit 0。
- **Committed in:** `2ef8b7cf`

---

**Total deviations:** 1 auto-fixed（Rule 2，补足计划点名的 schema 视图入口覆盖）
**Impact on plan:** 只改三份测试文件，零源码改动；新增一条用例在同一 describe 内，未改动任何被证明的行为。

## RED / GREEN 证据

| 任务 | RED 证据（迁移前首跑） | GREEN 证据 | 提交 |
|------|------------------------|------------|------|
| Task 1 | 三份合计 5 failed / 24 passed；其中 `duplicatePath` 的「数据栏 unsaved 时兄弟 schema 栏写盘」报 `expected false to be true`（写回根本没发生），`panelSync.uat` 的「代码编辑器写回 schema 后同面板主数据表立即同步」失败 | 两份 16/16 通过，exit 0 | `729d930f` |
| Task 2 | 同一轮 RED 里 `schemaMode` 3 failed：数据视图写回报 `expected +0 to be 1`（请求列表为空，说明旧能力字段已不被读取）、非法 JSON 用例找不到旧提示文案、schema 视图打开报请求数为 0 | `schemaMode` 14/14；`src/table` 255/255；`typecheck` exit 0 | `2ef8b7cf` |

## 验证证据（逐条，原样；PowerShell 直出中文会乱码，只影响显示）

### 1) 迁移前 RED（三份合计）

```text
 Test Files  3 failed (3)
      Tests  5 failed | 24 passed (29)
EXIT=1
```

### 2) `pnpm --filter @motajs/editor-impl exec vitest run src/table/__tests__/duplicatePath.test.tsx src/table/__tests__/panelSync.uat.test.tsx`

```text
 Test Files  2 passed (2)
      Tests  16 passed (16)
EXIT=0
```

### 3) `pnpm --filter @motajs/editor-impl exec vitest run src/table/__tests__/schemaMode.test.tsx`

```text
 Test Files  1 passed (1)
      Tests  14 passed (14)
EXIT=0
```

### 4) `pnpm --filter @motajs/editor-impl exec vitest run src/table`（全量）

```text
 Test Files  30 passed (30)
      Tests  255 passed (255)
EXIT=0
```

### 5) `pnpm --filter @motajs/editor-impl typecheck`（Plan 10 遗留的红色中间态已清除）

```text
$ tsc -b
EXIT=0
```

（Plan 10 收尾时的 6 条 `error TS` 全部落在本计划迁移的三份测试上，现已消失。）

### 6) `node scripts/verify/coreModuleState.js`

```text
coreModuleState: 真实树 lint 通过（173 个文件、受限规则 error 级 0 条、任意级别 0 条）…
coreModuleState: 全部断言通过（真实树 0 条 error 级受限规则、模块级 let/export let/const 容器各被拦下、Object.freeze 与 as const 结构性豁免、五条被禁全局逐行命中、process.env 与 import.meta.env 各被拦下、core.ts、src/__tests__/** 与新增测试树的 module-state 豁免与 PORT-02 覆盖面均成立）
EXIT=0
```

### 7) `node scripts/verify/coreImportType.js`

```text
coreImportType: 真实树通过（已扫描 373 个源码文件 ≥ 非空转下界 18；import type 违规 0 条）…
coreImportType: 全部断言通过（真实树扫描 373 个源码文件、0 条 import type；两极性 fixture 逐行命中 2 条 import type、1 个 clean 用例 0 误报并已删除）
EXIT=0
```

### 8) `node scripts/verify/coreBoundaries.js`

```text
coreBoundaries: 真实树 cruise 通过（Error 违规 0 条、warn 0 条，共 444 个模块、1539 条依赖）…
coreBoundaries: 全部断言通过（真实树 0 违规、能力互斥与底层→实现方向各被拦、底层不触达真实文件系统两极性、PKG-03 负极性 TS2307、两包 manifest 与 editor→impl 边方向正确）
EXIT=0
```

（stderr 只有 Node `DEP0190` DeprecationWarning，与 Plan 09 / 10 相同。）

### 9) Prettier / ESLint（本计划 3 个文件）

```text
pnpm exec prettier --check <3 个文件>  → All matched files use Prettier code style!  PRETTIER_EXIT=0
pnpm exec eslint <3 个 tsx 文件>       → 0 error / 0 warning                     ESLINT_EXIT=0
```

### 10) 零源码改动核对

```text
git status --porcelain -- packages   → 提交前只有 schemaMode.test.tsx（Task 2 待提交）；提交后为空
git diff --numstat b910148c..HEAD
13  4  packages/libs/editor-impl/src/table/__tests__/duplicatePath.test.tsx
13  6  packages/libs/editor-impl/src/table/__tests__/panelSync.uat.test.tsx
63 20  packages/libs/editor-impl/src/table/__tests__/schemaMode.test.tsx
```

## Issues Encountered

- jsdom 下打开 antd 下拉仍会打印 `Not implemented: window.getComputedStyle(elt, pseudoElt)` 噪声；与 Plan 06–10 一致，不影响断言。
- PowerShell 5.1 直出中文测试名与门禁文案会乱码，只影响显示，不影响测试结果与文件内容。
- `pnpm` 在 PowerShell 5.1 下会把子进程 stderr 包成 `NativeCommandError` 噪声前缀；上述 `EXIT` 均为真实退出码。

## Known Stubs

None — 本计划只迁移测试，没有留下占位实现。

## Threat Flags

None — 未新增网络 / 文件访问。威胁面按计划收口：

| Threat ID | 处置证据 |
|-----------|----------|
| T-05-13-01（非法 JSON 被篡改写入） | 数据视图与 schema 视图各一条用例断言 `onSave('{not json')` 拒绝、文档不变、撤销栈为空；测试替身只捕获请求，不复制解析逻辑 |
| T-05-13-02（「部分通过」结算） | 全量 `src/table` 与 `typecheck` 都进 `<verify>`，两者退出码均为 0 才结算 |

## Next Phase Readiness

- 三份测试已无旧接口残留，`src/table` 全量与 `editor-impl typecheck` 均绿，Plan 10 的中间态关闭。
- 本计划没有改 `STATE.md` / `ROADMAP.md`（按编排器要求由其自行写入）。

---

*Phase: 05-code*
*Completed: 2026-11-11*

## Self-Check: PASSED

- 三份测试文件与 SUMMARY 都在磁盘上。
- 两个提交都在 git log 中：`729d930f`、`2ef8b7cf`；`git rev-list --count b910148c..HEAD` = 2。
- 验证证据：迁移前 5 failed / 24 passed（三份合计）、迁移后 src/table 255/255、`typecheck` exit 0、三条结构门禁 exit 0、Prettier / ESLint 干净。
- 零源码改动：`git diff --numstat b910148c..HEAD` 只列三份测试文件。
- 未改动 `STATE.md` / `ROADMAP.md`：按编排器要求由其自行写入。
