---
phase: 05-code
plan: 08
subsystem: editor-impl-code
tags: [code-panel, diagnostics, monaco-worker, marker, jsonc, typescript-defaults]

# Dependency graph
requires:
  - phase: 05-code
    provides: Plan 04 的 CodePanel 数据层、懒加载 Monaco 表面与 fakeMonaco / FakeFileSystem
  - phase: 05-code
    provides: Plan 03 的 clipDiagnosticsToFragment / ICodeFragmentWrapper / CODE_MARKER_OWNER
  - phase: 05-code
    provides: Plan 07 的完整 CodePanelView（编辑器挂载回调与 Monaco options）
provides:
  - src/code/monaco/diagnostics.ts（publishSyntaxDiagnostics：worker → 片段裁剪 → marker）
  - src/code/codePanel.ts（TS 全局诊断适配器一次性关闭、JSONC 诊断选项、300ms 防抖发布、切换 / 释放清理、晚到结果丢弃）
  - packages/libs/react-monaco-editor/lib/languageScope.ts + lib/index.ts（jsonDefaults 增量导出）
  - src/code/__tests__/diagnostics.test.ts（8 条纯映射用例）
  - src/code/__tests__/codePanel.diagnostics.test.tsx（12 条面板接线用例）
affects:
  - 05-code Plan 09（注入源模式只需把 wrapper 与可见片段模型传给 publishSyntaxDiagnostics）
  - 旧编辑器（javascript / json / plaintext 默认值完全未改动，回归面为零）

# Actuals (#2632) —— 与计划的 estimate 配对；同一 estimateTokens 口径（改动 diff 的 chars/4）
actuals:
  tokens: 9494
  tasks: 3
  commits: 3
  plan_head_before: 242724dc160744567d6cf6a1bed1ecefd69937e7

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "语法诊断由面板自算：只请求 getSyntacticDiagnostics，语义 / 建议诊断从不请求"
    - "全局 TS 诊断适配器一次性关闭（实例布尔守卫），语法波浪线全部由本面板 marker 补回"
    - "worker 结果是不可信外部数据：只映射成 marker 字段，失败 / 晚到都降级为清空 marker"
    - "jsonDefaults 经封装库转出，面板不直接依赖 monaco-editor"

key-files:
  created:
    - packages/libs/editor-impl/src/code/monaco/diagnostics.ts
    - packages/libs/editor-impl/src/code/__tests__/diagnostics.test.ts
    - packages/libs/editor-impl/src/code/__tests__/codePanel.diagnostics.test.tsx
  modified:
    - packages/libs/editor-impl/src/code/codePanel.ts
    - packages/libs/editor-impl/src/code/__tests__/fakeMonaco.tsx
    - packages/libs/react-monaco-editor/lib/languageScope.ts
    - packages/libs/react-monaco-editor/lib/index.ts

key-decisions:
  - "publishSyntaxDiagnostics 用单个对象参数（ICodeSyntaxDiagnosticsOptions）而不是计划里的 5 个位置参数：AGENTS 要求可选参数超过两个改对象参数，且晚到结果校验需要一个 isCurrent 回调；diagnostics.ts 不进桶文件，新增类型只在模块内可见"
  - "片段范围用已确认的 ICodeFragmentWrapper 表示，片段长度由 checkModel 长度减去前后缀长度算出；避免新增未登记的「范围」类型名"
  - "TypeScript 语言模型上全局三项诊断全关；javascript 默认值与封装库 setup.ts 完全不动，旧编辑器只用 javascript / json / plaintext 模型"
  - "诊断失败一律降级为清空本 owner 的 marker：worker reject、语言不支持、结果晚到都走同一条路，编辑与保存永不被诊断拖住"
  - "JSON 诊断选项保留既有 diagnosticsOptions 再覆盖：只放行注释与尾逗号、清空 schema 并关闭 schema 请求"

requirements-completed: [CODE-01]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "worker 语法诊断按字符偏移映射成 marker 行列；messageText 分段链取首段；片段包裹只保留片段内诊断并换算到可见片段模型"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/diagnostics.test.ts#按字符偏移把诊断映射成 marker 行列"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/diagnostics.test.ts#messageText 是分段链时取首段文案"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/diagnostics.test.ts#片段包裹模式下裁剪片段外的诊断并映射到片段坐标"
        status: pass
    human_judgment: false
  - id: D2
    description: "面板内容变化 300ms 防抖后发布 owner=motajs-code 的 marker；有语法错误仍可保存并落盘"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.diagnostics.test.tsx#内容变化后防抖发布语法 marker"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.diagnostics.test.tsx#有语法 marker 时仍然可以保存"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.diagnostics.test.tsx#连续输入只发布一次诊断"
        status: pass
    human_judgment: false
  - id: D3
    description: "worker 失败、非 TS/JS 语言、结果晚到都降级为清空 marker，且不打断编辑与保存"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/diagnostics.test.ts#worker 抛错时清空 marker 且不抛错"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/diagnostics.test.ts#isCurrent 为假时丢弃结果"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.diagnostics.test.tsx#worker 失败时降级为无 marker 且不打断保存"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.diagnostics.test.tsx#json 文件不请求 worker"
        status: pass
    human_judgment: false
  - id: D4
    description: "按语言选择 TS / JS worker，语义诊断从不请求"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.diagnostics.test.tsx#按语言选择 TypeScript / JavaScript worker"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/diagnostics.test.ts#javascript 语言走 JavaScript worker"
        status: pass
    human_judgment: false
  - id: D5
    description: "切换文件清空旧模型 marker 并取消定时器；释放面板后不再发布 marker；晚到结果不写旧模型"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.diagnostics.test.tsx#切换文件时清空旧模型的 marker 并取消定时器"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.diagnostics.test.tsx#切换文件后晚到的诊断结果被丢弃"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.diagnostics.test.tsx#释放面板后不再发布 marker"
        status: pass
    human_judgment: false
  - id: D6
    description: "initialize 一次性、幂等地关闭 typescriptDefaults 三项诊断，并一次性配置 JSONC 诊断选项"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.diagnostics.test.tsx#initialize 一次性关掉全局 TypeScript 诊断适配器"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.diagnostics.test.tsx#initialize 一次性放行 JSONC 注释与尾逗号"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.diagnostics.test.tsx#jsonc 注释与尾逗号不阻止保存"
        status: pass
    human_judgment: false
  - id: D7
    description: "封装库入口导出 jsonDefaults，面板不直接依赖 monaco-editor；源码扫描禁止 javascriptDefaults / 重新打开校验 / import setup"
    requirement: CODE-01
    verification:
      - kind: command
        ref: "pnpm --filter @motajs/react-monaco-editor typecheck（jsonDefaults 导出与入口再导出可编译）"
        status: pass
      - kind: command
        ref: "node -e 源码扫描：src/code 无 javascriptDefaults、无校验开关设为 false、无 setup import"
        status: pass
    human_judgment: false
  - id: D8
    description: "结构门禁：模块级状态、import type、能力边界与依赖方向全部保持通过"
    requirement: CODE-01
    verification:
      - kind: command
        ref: "node scripts/verify/coreModuleState.js"
        status: pass
      - kind: command
        ref: "node scripts/verify/coreImportType.js"
        status: pass
      - kind: command
        ref: "node scripts/verify/coreBoundaries.js"
        status: pass
    human_judgment: false

# Metrics
duration: ~35 min
completed: 2026-11-11
status: complete
---

# Phase 5 Plan 08: 语法诊断接线 Summary

**`.ts` / `.tsx` 模型现在只剩面板自己发布的语法波浪线：初始化时一次性关掉 Monaco 全局 TypeScript 诊断适配器，面板向 TS/JS worker 要 `getSyntacticDiagnostics`、按 300ms 防抖发布 `owner=motajs-code` 的 marker，JSONC 的注释与尾逗号经封装库转出的 `jsonDefaults` 放行，诊断失败与晚到结果都降级为清空 marker，保存路径完全不受影响。**

## Performance

- **Duration:** ~35 min
- **Tasks:** 3 / 3
- **Files changed:** 7（3 新建 + 4 修改）
- **Commits:** 3 个实现提交（另有本 SUMMARY 的 docs 提交）

## Accomplishments

- 新增 `src/code/monaco/diagnostics.ts`：`publishSyntaxDiagnostics` 只请求 `getSyntacticDiagnostics`，把字符偏移映射成 marker 行列；给出 `fragmentWrapper` 时先用 `clipDiagnosticsToFragment` 裁剪并换算到可见片段模型；`messageText` 分段链只取首段；任何异常都降级为清空本 owner 的 marker。
- `CodePanel.initialize` 一次性、幂等地把 `monaco.typescript.typescriptDefaults` 三项诊断全关（`noSyntaxValidation` / `noSemanticValidation` / `noSuggestionDiagnostics` 均为 `true`），并用封装库新增的 `jsonDefaults` 一次性配置 JSONC：`validate: true`、`allowComments: true`、`comments` / `trailingCommas` 为 `ignore`、`schemas: []`、schema 请求关闭。
- 面板内容变化 300ms 防抖后发布诊断；打开文件后也立即排一次；保存、切换文件、进入「已删除」态与 `dispose` 都会取消定时器并作废请求序号；切换 / 释放时对当前模型 `setModelMarkers(model, 'motajs-code', [])`。
- 晚到结果用「请求序号 + 当前模型」双重校验丢弃；worker reject、非 TS/JS 语言、结果晚到统一走「清空 marker」路径，编辑与保存不被诊断拖住。
- 封装库纯增量导出：`languageScope.ts` 新增 `import * as monacoJson from 'monaco-editor/languages/features/json/register'` 与 `export const jsonDefaults = monacoJson.jsonDefaults`，`lib/index.ts` 再导出；未改 `setup.ts`，未碰旧编辑器的 JavaScript 诊断默认值。
- 20 条专项测试（纯映射 8 + 面板接线 12）全部通过；`src/code` 全量 109/109 通过。

## Task Commits

按「封装库导出 / 诊断模块 + 替身 / 面板接线」三段提交，每段都在其依赖就绪后落地（见 Deviations 第 5 条）：

1. **封装库补导出 `jsonDefaults`** — `117d45f0` (feat)
2. **语法诊断映射 + 可配置假 worker** — `9ac6051f` (feat)
3. **面板诊断接线 / TS 适配器关闭 / JSONC 选项 / 生命周期** — `4912e74f` (feat)

**Plan metadata:** 本 SUMMARY 的提交（docs: complete 05-08）。

## Files Created/Modified

- `packages/libs/editor-impl/src/code/monaco/diagnostics.ts` — `publishSyntaxDiagnostics`：语言到 worker 的选择、片段裁剪、marker 映射、失败降级。
- `packages/libs/editor-impl/src/code/codePanel.ts` — 诊断配置（TS 三项全关 / JSONC 选项）、防抖调度、请求序号、切换 / 释放清理、保存时取消定时器。
- `packages/libs/editor-impl/src/code/__tests__/fakeMonaco.tsx` — `FakeMonacoModel.getValueLength`、可配置的 `FakeWorkerController`（预置诊断 / 抛错 / 挂起释放 / 语义诊断计数）、`jsonDefaults.diagnosticsOptions`。
- `packages/libs/editor-impl/src/code/__tests__/diagnostics.test.ts` — 8 条纯映射用例。
- `packages/libs/editor-impl/src/code/__tests__/codePanel.diagnostics.test.tsx` — 12 条面板接线用例。
- `packages/libs/react-monaco-editor/lib/languageScope.ts` — 转出 `jsonDefaults`。
- `packages/libs/react-monaco-editor/lib/index.ts` — 入口再导出 `jsonDefaults`。

## Decisions Made

- **`publishSyntaxDiagnostics` 用单个对象参数**：计划写的是 `(monacoModule, checkModel, languageId, markerModel?, fragmentRange?, markerOwner?)`，但 AGENTS 要求可选参数超过两个改对象参数，且晚到结果校验需要一个 `isCurrent` 回调（否则只能在 await 之后补一次清空，属于「先应用再撤销」）。改为 `ICodeSyntaxDiagnosticsOptions` 单对象；`diagnostics.ts` 不进桶文件，类型只在模块内使用。
- **片段范围改用 `ICodeFragmentWrapper`**：计划用 `{ offset, length }`，但那是未登记的新类型名；已确认的 `ICodeFragmentWrapper` 语义更贴近 D-20（调用方给包裹方式），片段长度由 `checkModel` 长度减前后缀长度算出。
- **诊断失败一律清空 marker**：worker reject、语言不支持、结果晚到共用同一条降级路径，调用方永远拿不到异常。
- **保存时只取消定时器、不清已有 marker**：保存不改变文本，已有波浪线继续可见；取消定时器避免落盘与 worker 计算互相拖慢。
- **JSON 选项保留既有 `diagnosticsOptions` 再覆盖**：不抹掉封装库 / 宿主可能设置过的其它字段。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `publishSyntaxDiagnostics` 的签名改为单对象参数**
- **Found during:** Task 1（语法诊断映射）
- **Issue:** 计划的 5 个位置参数里有 3 个可选参数，违反 AGENTS「可选参数超过两个改对象参数」；同时「晚到结果不得应用」需要在 marker 落地前判断，位置参数没有位置放这个回调。
- **Fix:** 改为 `ICodeSyntaxDiagnosticsOptions`（`monaco` / `checkModel` / `languageId` / `markerModel?` / `fragmentWrapper?` / `markerOwner?` / `isCurrent?`）。
- **Files modified:** `src/code/monaco/diagnostics.ts`、`src/code/codePanel.ts`
- **Verification:** `diagnostics.test.ts` 8/8、`codePanel.diagnostics.test.tsx` 12/12、`editor-impl typecheck` exit 0。
- **Committed in:** `9ac6051f`、`4912e74f`

**2. [Rule 1 - Bug] 面板漏导入 `CODE_MARKER_OWNER`**
- **Found during:** Task 1 首跑
- **Issue:** `clearDiagnostics` 引用了未导入的常量，切换 / 释放路径直接抛 `ReferenceError: CODE_MARKER_OWNER is not defined`。
- **Fix:** 在 `codePanel.ts` 的 constants 导入列表补 `CODE_MARKER_OWNER`。
- **Files modified:** `src/code/codePanel.ts`
- **Verification:** 首跑 4 failed → 修复后 20/20 通过。
- **Committed in:** `4912e74f`

**3. [Rule 1 - Bug] Monaco 的 `Diagnostic.start` / `length` 是可选的**
- **Found during:** Task 1 typecheck
- **Issue:** `tsc` 报 `Diagnostic[]` 不能赋给 `readonly ICodeWorkerDiagnostic[]`（`number | undefined` vs `number`）。
- **Fix:** 诊断输入接口把 `start` / `length` 改成可选，映射时 `?? 0` 归一。
- **Files modified:** `src/code/monaco/diagnostics.ts`
- **Verification:** `pnpm --filter @motajs/editor-impl typecheck` exit 0。
- **Committed in:** `9ac6051f`

**4. [Rule 3 - Blocking] 源码扫描把注释里的 `javascriptDefaults` 也当成违规**
- **Found during:** Task 2 扫描
- **Issue:** 扫描是纯文本正则；`codePanel.ts` 的说明注释与测试注释提到该标识符，扫描直接失败。
- **Fix:** 注释改写为「旧编辑器的 JavaScript 诊断默认值」，不出现该标识符。
- **Files modified:** `src/code/codePanel.ts`、`src/code/__tests__/codePanel.diagnostics.test.tsx`
- **Verification:** 扫描 exit 0。
- **Committed in:** `4912e74f`

**5. [Rule 3 - Blocking] 三个任务无法各自产出可独立通过的提交**
- **Found during:** 提交阶段
- **Issue:** Task 1/2/3 同时改 `codePanel.ts` 与同一份 `codePanel.diagnostics.test.tsx`；按任务切开会让中间提交缺配置或缺测试，必然红。
- **Fix:** 按「封装库导出 → 诊断模块 + 替身 → 面板接线」三段提交，每段都依赖前一段且自身可编译 / 可测。
- **Verification:** 最终树 20/20 专项、109/109 目录测试、两个 typecheck、三条结构门禁、扫描全部 exit 0。
- **Committed in:** `117d45f0`、`9ac6051f`、`4912e74f`

---

**Total deviations:** 5 auto-fixed（2 属 Rule 1 实现自纠，3 属 Rule 3 的签名 / 扫描 / 提交装配缺口）
**Impact on plan:** 全部落在计划列出的 7 个文件内，没有范围扩张；诊断机制、隔离边界与可见结果与计划一致。

## RED / GREEN 证据

计划 Task 1 标了 `tdd="true"`，但实现与测试在同一轮内完成，没有独立的 RED 提交。真实的首跑失败输出如下（如实记录）：

| 阶段 | 失败证据 | 通过证据 | 提交 |
|------|----------|----------|------|
| Task 1 首跑 | `codePanel.diagnostics.test.tsx` 4 failed：3 条 `ReferenceError: CODE_MARKER_OWNER is not defined`（切换 / 释放 / 语言选择），1 条晚到结果断言失败 | 补导入后 20/20 | `4912e74f` |
| Task 1 typecheck | `src/code/monaco/diagnostics.ts(123,3): error TS2322: Type 'Diagnostic[]' is not assignable ... 'start' ... 'number \| undefined'` | 归一为 `?? 0` 后 exit 0 | `9ac6051f` |
| Task 2 扫描 | `forbidden diag settings: ...codePanel.ts:javascriptDefaults,...codePanel.diagnostics.test.tsx:javascriptDefaults` | 改写注释后 `source-scan: OK` | `4912e74f` |
| Task 3 | 晚到结果用例首版因「改文本导致脏 → 切换被拒」而失败（用例设计问题，不是实现问题） | 改为「挂起首次诊断 → 干净切换 → 释放」后通过 | `4912e74f` |

## 验证证据（逐条，原样）

```text
===== 1) 两份专项测试 =====
pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/diagnostics.test.ts src/code/__tests__/codePanel.diagnostics.test.tsx
 Test Files  2 passed (2)
      Tests  20 passed (20)
EXIT=0

===== 2) 代码目录全量 =====
pnpm --filter @motajs/editor-impl exec vitest run src/code
 Test Files  13 passed (13)
      Tests  109 passed (109)
EXIT=0

===== 3) editor-impl typecheck =====
pnpm --filter @motajs/editor-impl typecheck
$ tsc -b
EXIT=0

===== 4) react-monaco-editor typecheck =====
pnpm --filter @motajs/react-monaco-editor typecheck
$ tsc -b
EXIT=0

===== 5) coreModuleState =====
node scripts/verify/coreModuleState.js
coreModuleState: 全部断言通过（真实树 0 条 error 级受限规则、模块级 let/export let/const 容器各被拦下、Object.freeze 与 as const 结构性豁免、五条被禁全局逐行命中、process.env 与 import.meta.env 各被拦下、core.ts、src/__tests__/** 与新增测试树的 module-state 豁免与 PORT-02 覆盖面均成立）
EXIT=0

===== 6) coreImportType =====
node scripts/verify/coreImportType.js
coreImportType: 全部断言通过（真实树扫描 371 个源码文件、0 条 import type；两极性 fixture 逐行命中 2 条 import type、1 个 clean 用例 0 误报并已删除）
EXIT=0

===== 7) coreBoundaries =====
node scripts/verify/coreBoundaries.js
coreBoundaries: 全部断言通过（真实树 0 违规、能力互斥与底层→实现方向各被拦、底层不触达真实文件系统两极性、PKG-03 负极性 TS2307、两包 manifest 与 editor→impl 边方向正确）
EXIT=0
（stderr 只有 Node DEP0190 DeprecationWarning）

===== 8) 诊断设置源码扫描（计划里的 node 命令） =====
node -e "const fs=require('fs'); ... walk('packages/libs/editor-impl/src/code') ..."
source-scan: OK (no javascriptDefaults, no validation flag set to false, no setup import)
EXIT=0

===== 9) Prettier / ESLint（本计划七个文件） =====
pnpm exec prettier --check <7 个文件>
  → All matched files use Prettier code style!  EXIT 0
pnpm exec eslint <7 个 ts/tsx 文件>
  → 0 errors, 4 warnings（fakeMonaco.tsx 的 react-refresh/only-export-components，既有同类导出模式）  EXIT 0
```

## Issues Encountered

- jsdom 下打开 antd 弹窗仍会打印 `Not implemented: window.getComputedStyle(elt, pseudoElt)` 噪声；与 Plan 07 及表格 / 地图面板一致，不影响断言。
- PowerShell 直接输出中文测试名会乱码，仅影响终端显示，不影响测试结果与文件内容。
- 首次「晚到结果」用例把「改文本」当成触发诊断的手段，结果面板变脏、切换被拒；改为「挂起首次诊断 → 干净切换 → 释放」后语义更贴近真实竞态。

## Known Stubs

None — 本计划没有留下占位实现。注入源模式的 `fragmentWrapper` 入参已就绪，实际传入留给 Plan 09（D-20）。

## Threat Flags

None — 本次只改诊断计算 / marker 发布 / 封装库增量导出：worker 返回的文案只进 marker 的 `message` 字段（由 Monaco 渲染，不拼 HTML），marker owner 固定为 `motajs-code`，未新增网络 / 文件访问，未绑定 `window` / `document`（只用 `window.setTimeout` 做防抖）。

## Next Phase Readiness

- Plan 09 只需把可见片段模型与 `wrapper` 传给 `publishSyntaxDiagnostics`（`markerModel` + `fragmentWrapper`），片段外诊断会被 `clipDiagnosticsToFragment` 丢弃。
- 旧编辑器的 `javascript` / `json` / `plaintext` 默认值完全未动；`setup.ts` 未改，回归面为零。
- 计划 08 的 `must_haves` 全部有测试或源码证据；无阻塞项。

---

*Phase: 05-code*
*Completed: 2026-11-11*

## Self-Check: PASSED

- 7 个计划文件都在磁盘上：`diagnostics.ts`、`codePanel.ts`、`fakeMonaco.tsx`、`diagnostics.test.ts`、`codePanel.diagnostics.test.tsx`、`languageScope.ts`、`index.ts`。
- 3 个实现提交都在 `git log` 中：`117d45f0`、`9ac6051f`、`4912e74f`。
- 验证证据：20/20 专项、109/109 目录测试、两个 typecheck、三条结构门禁、源码扫描全部 exit 0。
- 未改动 `STATE.md` / `ROADMAP.md`：按编排器要求由其自行写入。
