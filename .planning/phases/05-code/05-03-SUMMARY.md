---
phase: 05-code
plan: 03
subsystem: editor-impl-code
tags: [pure-functions, monaco, language-mapping, fragment-diagnostics, json5, tdd]

# Dependency graph
requires:
  - phase: 05-code
    provides: Plan 02 的 code constants / types，以及 src/react 的 ICodeFragmentWrapper
provides:
  - src/code/monaco/language.ts（codeExtensionOf / codeLanguageOf / codeModelUriOf）
  - src/code/monaco/fragment.ts（composeFragmentText / clipDiagnosticsToFragment / 两个只读接口）
  - src/code/monaco/json.ts（parseCodeJson / ICodeJsonParseResult）
  - 三份纯函数单测，共 26 个用例
affects:
  - 05-code Plan 04（模型 URI 与语言判定）
  - 05-code Plan 05（JSON / JSONC 保存门禁）
  - 05-code Plan 08（诊断裁剪与 marker 映射）
  - 05-code Plan 09（注入源片段范围）

# Actuals (#2632) —— 与计划的 estimate 配对，用于校准后续估算
actuals:
  tokens: 2750
  tasks: 3
  commits: 7
  plan_head_before: 301df7c8352bb13831b535583c7d91f348779b73

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "纯函数模块只导出裸函数与只读接口：不建类、无模块级可变状态、不触碰 DOM / Monaco / 文件系统"
    - "偏移统一按 UTF-16 码元计算，诊断裁剪后夹到 [0, fragmentLength]"
    - "JSON / JSONC 门禁复用既有 json5 依赖，不新增任何包"

key-files:
  created:
    - packages/libs/editor-impl/src/code/monaco/language.ts
    - packages/libs/editor-impl/src/code/monaco/fragment.ts
    - packages/libs/editor-impl/src/code/monaco/json.ts
    - packages/libs/editor-impl/src/code/__tests__/language.test.ts
    - packages/libs/editor-impl/src/code/__tests__/fragment.test.ts
    - packages/libs/editor-impl/src/code/__tests__/json.test.ts
  modified: []

key-decisions:
  - "语言映射只按扩展名判定：宿主覆盖表优先，其次内置映射，未知或无扩展名回退 plaintext（D-19 / D-03）"
  - "模型 URI 带真实扩展名并按面板实例 id 隔离，避免 .tsx / .jsx 被默认成 .js 后误报（RESEARCH §C4 / Pitfall 3）"
  - "诊断按字符偏移裁剪，不按行号映射，允许前缀与片段落在同一行（RESEARCH §C3）"
  - "JSON 门禁用 json5 一次解析，不复用表格的 parseTableText，避免把系统前缀等 table 语义带进 code"
  - "空文本按非法 JSON 拒绝，符合 D-15 对 json / jsonc 的严格口径"

patterns-established:
  - "纯函数先行：语言、偏移、解析三块最难用真 Monaco 在 jsdom 验证的逻辑先提纯并钉死"
  - "TDD 流程：每个任务先提交 RED（测试 + 占位实现，断言失败），再提交 GREEN（真实实现，测试全绿）"

requirements-completed: [CODE-01]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "扩展名到语言 id 的映射与按实例隔离的模型 URI"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/language.test.ts（12 个用例）"
        status: pass
    human_judgment: false
  - id: D2
    description: "片段文本拼接与诊断偏移裁剪（含 UTF-16 代理对）"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/fragment.test.ts（9 个用例）"
        status: pass
    human_judgment: false
  - id: D3
    description: "JSON / JSONC 保存门禁（严格 JSON、注释、尾逗号、非法与空文本）"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/json.test.ts（5 个用例）"
        status: pass
    human_judgment: false

# Metrics
duration: "未计时"
completed: 2026-11-10
status: complete
---

# Phase 5 Plan 03: 语言映射、片段裁剪与 JSON 门禁纯函数 Summary

**把代码面板最容易写错、又最难在 jsdom 里用真 Monaco 验证的三块逻辑提成纯函数：扩展名 → 语言 → 模型地址、片段拼接 → 诊断偏移裁剪、JSON / JSONC 能否解析；26 个单测全绿，且不触碰 DOM、Monaco 或文件系统。**

## Performance

- **Duration:** 未计时（执行器连续跑完 3 个 TDD 任务）
- **Started:** 2026-11-10
- **Completed:** 2026-11-10
- **Tasks:** 3 / 3
- **Files modified:** 6 个新建文件（3 个实现 + 3 个测试），无既有文件改动

## Accomplishments

- `src/code/monaco/language.ts`：`codeExtensionOf` 取最后一段的小写扩展名；`codeLanguageOf` 先查宿主覆盖表、再查内置映射、未知回退 `plaintext`；`codeModelUriOf` 生成 `inmemory://motajs/<实例>/<标识>.<扩展名>`，扩展名缺省回退 `txt`，不同面板实例互不共享模型。
- `src/code/monaco/fragment.ts`：`composeFragmentText` 按 `前缀 + 片段 + 后缀` 拼接（无包裹原样返回）；`clipDiagnosticsToFragment` 按 UTF-16 字符偏移换算，丢弃整段落在前缀 / 后缀里的诊断，把跨边界的诊断夹到 `[0, fragmentLength]`。
- `src/code/monaco/json.ts`：`parseCodeJson` 用 `json5` 一次解析，严格 JSON、注释、尾逗号都放行；失败返回可直接拼进「JSON 解析失败，无法保存：」的文本；空文本与非法文本都拒绝。
- 三份单测把行为块逐条钉死：语言 12 例、片段 9 例、JSON 5 例，共 26 例。

## Task Commits

每个任务都走 RED → GREEN 两步，另有一次类型导入路径修复：

1. **Task 1: 语言映射与模型 URI** —— RED `f10e8ac8`（test，9 个断言失败）/ GREEN `7f3c53b9`（feat，12 例通过）
2. **Task 2: 片段拼接与诊断裁剪** —— RED `c48cdabf`（test，6 个断言失败）/ GREEN `865c090d`（feat，9 例通过）
3. **Task 3: JSON / JSONC 门禁** —— RED `53e526b8`（test，2 个断言失败）/ GREEN `01de04bb`（feat，5 例通过）
4. **类型导入路径修复** —— `0ee56b83`（fix）

**Plan metadata:** 本次 SUMMARY 提交（`docs(05-03): complete ...`）。

## Files Created/Modified

- `packages/libs/editor-impl/src/code/monaco/language.ts` —— 扩展名、语言 id、模型 URI 三个纯函数。
- `packages/libs/editor-impl/src/code/monaco/fragment.ts` —— 片段拼接与诊断裁剪两个纯函数，外加两个只读接口。
- `packages/libs/editor-impl/src/code/monaco/json.ts` —— JSON / JSONC 解析门禁与结果接口。
- `packages/libs/editor-impl/src/code/__tests__/language.test.ts` —— 语言映射与模型 URI 的 12 个用例。
- `packages/libs/editor-impl/src/code/__tests__/fragment.test.ts` —— 片段拼接与诊断裁剪的 9 个用例。
- `packages/libs/editor-impl/src/code/__tests__/json.test.ts` —— JSON / JSONC 门禁的 5 个用例。

## Decisions Made

- 语言映射只认扩展名，面板不认识任何引擎数据结构；宿主覆盖表优先于内置映射，未知或无扩展名回退 `plaintext`（D-19 / D-03）。
- 模型 URI 的扩展名必须与真实文件一致并按实例 id 隔离：`.tsx` / `.jsx` 若被默认成 `.js`，TS worker 会按错误语法解析并误报（RESEARCH §C4 / Pitfall 3）。
- 诊断裁剪用字符偏移而不是行号，因为前缀可能与片段在同一行；这是 `clipDiagnosticsToFragment` 只接收 `prefixLength` 与 `fragmentLength` 的原因（RESEARCH §C3）。
- JSON 门禁选择 `json5` 而不是 `parseTableText`：代码面板只需要「能否解析」，不应把表格的系统前缀往返语义带进来；`json5` 已是既有依赖，未新增包。
- `composeFragmentText` 只服务于诊断，不提供「把拼好整段写回」的函数，避免误把注入源的检查文本保存进文件（T-05-03-03）。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `fragment.ts` 引用了错误的相对路径**
- **Found during:** Plan 级 typecheck（Task 3 完成后统一验证时）
- **Issue:** 文件位于 `src/code/monaco/`，但导入写成 `../react/types`，实际应为 `../../react/types`；Vitest 因类型导入被擦除而未暴露，`tsc -b` 报 `TS2307`。
- **Fix:** 改为 `import { ICodeFragmentWrapper } from '../../react/types';`。
- **Files modified:** `packages/libs/editor-impl/src/code/monaco/fragment.ts`
- **Verification:** `pnpm --filter @motajs/editor-impl typecheck` → exit 0。
- **Committed in:** `0ee56b83`（单独的 fix 提交，未回改已提交任务的哈希）。

**2. [Rule 3 - Blocking] 计划提交账本文件是过期值**
- **Found during:** 开始执行前
- **Issue:** `.git/gsd-plan-head-before-05-03` 已存在且指向 1183 个提交之前的旧 HEAD，会让 SUMMARY 的提交计数严重失真。
- **Fix:** 重置为本次计划开始前的 HEAD `301df7c8`（与 05-02 对过期账本的处理一致）。
- **Files modified:** 仅 `.git/` 内部账本，不入库。
- **Verification:** `git rev-list --count 301df7c8..HEAD` → `7`。

---

**Total deviations:** 2 auto-fixed（1 Rule 1 Bug、1 Rule 3 Blocking）
**Impact on plan:** 均为最小修复；未新增文件、未改变接口与行为，超出计划文件清单的写入为 0。

## TDD Gate Compliance

`workflow.tdd_mode` 为 `false`，机器门禁未启用；执行器仍按计划 `type: tdd` 手动走完 RED → GREEN：

| Task | RED commit | RED 证据 | GREEN commit | GREEN 结果 |
|------|-----------|----------|--------------|-----------|
| 语言映射 | `f10e8ac8` | 12 例中 9 例断言失败（占位实现） | `7f3c53b9` | 12 / 12 通过 |
| 片段裁剪 | `c48cdabf` | 9 例中 6 例断言失败（占位实现） | `865c090d` | 9 / 9 通过 |
| JSON 门禁 | `53e526b8` | 5 例中 2 例断言失败（占位实现） | `01de04bb` | 5 / 5 通过 |

RED 阶段先落占位实现而非缺失模块，确保失败来自目标断言而不是导入 / 加载错误。

## Issues Encountered

- 终端把中文测试名显示为乱码（Windows 控制台编码问题），不影响测试文件内容与断言；以退出码与用例计数为准。
- 无其他问题。

## User Setup Required

None - no external service configuration required.

## 验证结果（逐字）

```text
===== 1) 三个单测一起跑 =====
pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/language.test.ts src/code/__tests__/fragment.test.ts src/code/__tests__/json.test.ts

 Test Files  3 passed (3)
      Tests  26 passed (26)
EXIT CODE: 0

===== 2) typecheck =====
pnpm --filter @motajs/editor-impl typecheck
$ tsc -b
EXIT CODE: 0

===== 3) coreModuleState =====
node scripts/verify/coreModuleState.js
coreModuleState: 真实树 lint 通过（51 个文件，受限规则 error 级 0 条，受限规则任意级别 0 条）
coreModuleState: 组合根 packages/libs/editor-core/src/core.ts 在真实树上 0 条受限规则消息
coreModuleState: 模块状态门禁可失败（模块级 let / export let / const 容器各被 error 级拦下；Object.freeze 与 as const 结构性豁免）
coreModuleState: PORT-02 门禁可失败（五条被禁全局逐行命中，process.env 与 import.meta.env 各被 error 级拦下）
coreModuleState: 全部断言通过
EXIT CODE: 0

===== 4) coreImportType =====
node scripts/verify/coreImportType.js
coreImportType: 真实树通过（已扫描 351 个源码文件 ≥ 非空转下界 18，import type 违规 0 条）
coreImportType: 两极性成立（fixture 逐行命中全部 2 条 import type、1 个 clean 用例 0 误报，且已删除）
coreImportType: 全部断言通过
EXIT CODE: 0

===== 5) 额外：ESLint 与 Prettier =====
pnpm exec eslint <6 个新文件>            → EXIT CODE: 0
pnpm exec prettier --check <6 个新文件>  → All matched files use Prettier code style! → EXIT CODE: 0
```

## Known Stubs

None —— 三个模块均为完整实现，无占位文本、无硬编码空值流向 UI。

## Threat Flags

None —— 未新增网络端点、认证路径或文件访问；仅纯字符串运算，与计划 `<threat_model>` 一致。

## Next Phase Readiness

- Plan 04 可直接用 `codeModelUriOf` / `codeLanguageOf` 建模型，无需再推导扩展名。
- Plan 05 的保存门禁可直接调用 `parseCodeJson`，错误文本已可直接拼进提示。
- Plan 08 / 09 可直接用 `composeFragmentText` + `clipDiagnosticsToFragment`，偏移口径与 Monaco 列号一致（UTF-16 码元）。
- 无阻塞项。

## Self-Check: PASSED

- 6 个新文件均存在：`language.ts`、`fragment.ts`、`json.ts` 与三份单测。
- 7 个任务提交均存在：`f10e8ac8`、`7f3c53b9`、`c48cdabf`、`865c090d`、`53e526b8`、`01de04bb`、`0ee56b83`。
- 三份单测共 26 例全部通过；typecheck、`coreModuleState`、`coreImportType` 均 exit 0。
- 工作树除本 SUMMARY 外无未提交改动。

---

*Phase: 05-code*
*Completed: 2026-11-10*
