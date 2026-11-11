---
phase: 05-code
plan: 12
subsystem: validation
tags: [phase-close-out, machine-gates, nyquist-backfill, uat-checklist, no-source-change]

# Dependency graph
requires:
  - phase: 05-code
    provides: Plan 01–11、13 的全部能力面与测试（代码面板、注入源、诊断、表格迁移、开发宿主）
provides:
  - .planning/phases/05-code/05-VALIDATION.md（status validated / nyquist_compliant true / 14 行实际验证映射 / 六项签核）
  - .planning/phases/05-code/05-UAT.md（九步人工验收：操作 / 预期 / 结果留空）
affects:
  - 05-code 的 /gsd-verify-work（人工验收按 05-UAT.md 的九步执行）
  - 后续阶段对「三包基线测试数」的引用

# Actuals (#2632) —— 与计划的 estimate 配对；同一 estimateTokens 口径（改动 diff 的 chars/4）
actuals:
  tokens: 3104
  tasks: 3
  commits: 1
  plan_head_before: ad064690c85fe7bd38300783b3478d892cb62e51

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "收口计划只写 .planning 文档：机器门禁的退出码与摘要进 SUMMARY，人工验收只写操作与预期、结果列留空"
    - "验证映射按「能力面」而不是按 task 顺序回填，每行给出实际 plan / task + 可直接执行的 vitest 命令"

key-files:
  created:
    - .planning/phases/05-code/05-UAT.md
  modified:
    - .planning/phases/05-code/05-VALIDATION.md

key-decisions:
  - "Per-Task Verification Map 回填 14 行（计划点名的十条能力面 + 面板类型、语法诊断、视图工具栏、XSS/文本节点四条），比计划要求的十条更完整，且每行都能直接跑"
  - "人工验收把「脏状态切换被阻止」「保存后重新打开仍是新内容」并入步骤 2，把关闭三态三支都并入步骤 8，把外部修改两态并入步骤 9，使九步同时覆盖计划 Task 3 的描述与硬性覆盖清单"
  - "Task 1 / Task 2 是纯验证任务（不改文件），因此不产生独立提交；证据直接写进本 SUMMARY"

patterns-established:
  - "阶段收口证据格式：每条命令的退出码 + 用例数 / 违规数 + 关键输出行，不做「看起来对」的结论"

requirements-completed: [CODE-01]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "05-VALIDATION.md 回填为 validated：nyquist_compliant true、wave_0_complete true、Per-Task Verification Map 替换为 14 行实际 plan/task 与 green 状态、Sign-Off 六项勾选"
    requirement: CODE-01
    verification:
      - kind: other
        ref: "node -e 文档检查：status: validated + nyquist_compliant: true → exit 0"
        status: pass
    human_judgment: false
  - id: D2
    description: "05-UAT.md 交付九步人工验收清单，每步写操作与预期、结果列留空"
    requirement: CODE-01
    verification:
      - kind: other
        ref: "node -e 文档检查：05-UAT.md 含「步骤 1」…「步骤 9」九个标题 → exit 0"
        status: pass
    human_judgment: true
    rationale: "清单本身可机器校验，但「行为与拆分前一致」只能由人在真实浏览器里点出来；结果列按项目 UAT 流程留空由用户填写"

# Metrics
duration: 11min
completed: 2026-11-11
status: complete
---

# Phase 5 Plan 12: 阶段收口（机器门禁 + 验证回填 + 人工验收清单）Summary

**三个包的全量测试与类型检查、四条结构门禁、lint 与格式检查全部通过，`05-VALIDATION.md` 置为 validated 并按实际计划回填验证映射，`05-UAT.md` 交付九步人工验收清单（结果留空）——本计划零源码改动。**

## Performance

- **Duration:** 11 min
- **Started:** 2026-11-11T16:58:52Z
- **Completed:** 2026-11-11T17:10:16Z
- **Tasks:** 3 / 3
- **Files modified:** 2（均在 `.planning`，无源码改动）

## Accomplishments

- 机器门禁全绿：`editor-core` 212 例、`editor-impl` 1571 例、`editor-dev` 151 例全部通过；三个 typecheck 全部 exit 0；零回归（相对基线 core 212 / impl 1441 / dev 147，impl 增 130 例、dev 增 4 例，均为本阶段新增能力的增量）。
- 结构门禁全绿：`coreBoundaries`（真实树 444 模块 / 1539 依赖，0 条 error 违规）、`coreModuleState`（73 文件，0 条受限规则）、`coreImportType`（373 源文件，0 条 `import type`）、`coreEngineNeutral`（29 个生产文件，0 条引擎词语）。
- `pnpm lint` 0 error（230 warning，均为既有告警）与 `pnpm format:check` 通过。
- `05-VALIDATION.md` 从 draft 回填为 validated：九项 Wave 0 需求全部勾选，验证映射按 13 个计划的实际 task 回填 14 行且全部 green，签核六项勾选并写明证据来源。
- `05-UAT.md` 交付九步清单，覆盖 ROADMAP 的三条成功判据与开发宿主片段菜单拼回；每一步只写「操作 / 预期 / 结果（留空）」，未声称任何一步已通过。

## Task Results

### Task 1 — 三个包全量测试 + 三个 typecheck（verification-only，无文件改动）

| 命令 | 结果 | 退出码 |
|------|------|--------|
| `pnpm --filter @motajs/editor-core test` | Test Files 27 passed (27) / Tests **212 passed** (212) / Duration 8.97s | 0 |
| `pnpm --filter @motajs/editor-impl test` | Test Files 133 passed (133) / Tests **1571 passed** (1571) / Duration 169.98s | 0 |
| `pnpm --filter @motajs/editor-dev test` | Test Files 13 passed (13) / Tests **151 passed** (151) / Duration 28.58s | 0 |
| `pnpm --filter @motajs/editor-core typecheck` | `tsc -b` 无输出 | 0 |
| `pnpm --filter @motajs/editor-impl typecheck` | `tsc -b` 无输出 | 0 |
| `pnpm --filter @motajs/editor-dev typecheck` | `tsc -b` 无输出 | 0 |

基线对照（04.4.1-18 记录）：core 212 → 212、impl 1441 → 1571（+130，本阶段 `src/code` 与表格迁移增量）、dev 147 → 151（+4，`devHostCodeEditor` 重写增量）。用例数不低于基线。

### Task 2 — 四条结构门禁 + lint + format（verification-only，无文件改动）

| 命令 | 关键输出 | 退出码 |
|------|----------|--------|
| `node scripts/verify/coreBoundaries.js` | 真实树 444 个模块、1539 条依赖，Error 违规 0 条、warn 0 条；两包 84 个模块 / 91 条相对边全部解析回本包；依赖方向两极性成立；底层不触达真实文件系统两极性成立（真实树 58 个断言 0 命中） | 0 |
| `node scripts/verify/coreModuleState.js` | 真实树 73 个文件，受限规则 error 级 0 条、任意级别 0 条；模块级 `let` / `export let` / `const 容器` 可被拦下；`Object.freeze` 与 `as const` 结构性豁免；五条被禁全局逐行命中；`process.env` / `import.meta.env` 可被拦下 | 0 |
| `node scripts/verify/coreImportType.js` | 真实树扫描 373 个源码文件，`import type` 违规 0 条；两极性 fixture 逐行命中 2 条、2 个 clean 用例 0 误报并已删除 | 0 |
| `node scripts/verify/coreEngineNeutral.js` | 真实树扫描 29 个生产文件，引擎词语违规 0 条；两极性 fixture 逐行命中 10 条术语、2 个 clean 用例 0 误报并已删除 | 0 |
| `pnpm lint` | **0 errors, 230 warnings**（0 errors and 40 warnings potentially fixable），均为既有告警，非本轮引入 | 0 |
| `pnpm format:check` | `All matched files use Prettier code style!` | 0 |

### Task 3 — 回填 VALIDATION + 交付 UAT 清单（commit `461b0d6c`）

- `05-VALIDATION.md`：frontmatter `status: validated` / `nyquist_compliant: true` / `wave_0_complete: true`；Test Infrastructure 补齐 `editor-core` 配置与三条全量命令；Sampling Rate 按三包实测耗时重写；Per-Task Verification Map 的 10 行占位全部替换为 14 行实际 plan/task + 可执行命令 + ✅ green；Wave 0 三项全部勾选；Manual-Only Verifications 增补片段菜单一条；Sign-Off 六项勾选并写明 2026-11-11 证据来源。
- `05-UAT.md`：九步清单（`## 步骤 1：` … `## 步骤 9：`），每步「操作 / 预期 / 结果（留空）」：
  1. 打开代码面板的布局与左栏导航；
  2. 打开 `item.ts` → 编辑 → 脏状态切换被阻止 → 保存 → 重新打开仍是新内容；
  3. `.ts` 只显示语法错误、不显示类型错误、仍可保存；
  4. `.jsonc` 注释与尾逗号放行、非法 JSON 拒绝保存且不改文件；
  5. 切换文件与视图状态恢复（含 `.tsx` 演示文件的高亮）；
  6. 已在别处打开的文件跳转到已有标签、本面板不变；
  7. 表格工具栏「更多 → 在代码编辑器中打开」→ 保存写回表格；
  8. 关闭三态（取消 / 保存并关闭 / 不保存关闭）；
  9. 开发宿主「编辑片段 item200」拼回原文件，并验证外部修改两态（干净静默重读 / 脏弹冲突）。
- Task 3 的机器检查 `node -e …` 退出码 0（stderr 无 `missing:`）；`git status --porcelain -- packages` 为空（零源码改动）。

## Task Commits

1. **Task 1: 三个包全量测试 + 三个 typecheck** — 无提交（纯验证任务，不改文件）
2. **Task 2: 四条结构门禁 + lint + format** — 无提交（纯验证任务，不改文件）
3. **Task 3: 回填 VALIDATION + 交付 UAT 清单** — `461b0d6c` (docs)

**Plan metadata:** 本 SUMMARY 的提交（`commits` 字段按计划基线 `ad064690` 到写 SUMMARY 时实测为 1）。

## Files Created/Modified

- `.planning/phases/05-code/05-VALIDATION.md` — 由 draft 回填为 validated；14 行验证映射、采样率、Wave 0 勾选、人工验收指引、六项签核
- `.planning/phases/05-code/05-UAT.md`（新增） — 九步人工验收清单，结果列留空

## Decisions Made

- 验证映射按「能力面」回填且扩展到 14 行（计划点名的十条 + 面板类型、语法诊断、视图与工具栏、XSS/文本节点），每行给出可直接执行的 `vitest run` 命令；不按 task 顺序逐条铺，因为多个 task 共同覆盖同一能力面。
- 九步清单在计划 Task 3 描述的骨架上做合并：脏状态切换被阻止并入步骤 2、关闭三态三支并入步骤 8、外部修改两态并入步骤 9，从而在九步内同时满足计划描述与硬性覆盖清单。
- Task 1 / Task 2 明确不产生提交，证据只进 SUMMARY：计划在这两个任务的 `<files>` 里已注明「只用于声明最终会被本计划更新」，因此不是偏差。

## Deviations from Plan

None - plan executed exactly as written（Task 1 / Task 2 为纯验证任务，按计划不落文件、不提交；Task 3 一次提交同时包含两个文档）。

## Threat Register Verification

| Threat ID | Disposition | 本计划的缓解证据 | 状态 |
|-----------|-------------|------------------|------|
| T-05-12-01（Repudiation：门禁证据） | mitigate | 每条命令的退出码与关键输出行写进上表；任一段非零即停；未把未运行的检查写成通过 | 已验证 |
| T-05-12-02（Tampering：验收结论） | mitigate | `05-UAT.md` 只写操作与预期，结果列留空，未声称任何一步已通过；文末注明结果由用户填写 | 已验证 |
| T-05-12-03（Tampering：收口阶段顺手改源码） | mitigate | `git status --porcelain -- packages` 为空；本计划仅改 `.planning` 下两个文档 | 已验证 |

## 阶段禁令逐条核对

| 禁令 | 结论 | 证据 |
|------|------|------|
| XSS：路径 / 内容不得经 `innerHTML` 渲染 | 已验证 | 扫描 `packages/libs/editor-impl/src`、`packages/apps/editor-dev/src`、`packages/libs/editor-core/src` 的全部生产文件：`dangerouslySetInnerHTML` / `innerHTML` 真实使用 **0 处**（唯一命中是 `asset/components/AssetFontSample.tsx` 的注释，说明「不用 `dangerouslySetInnerHTML`」） |
| 不得绕过资源层直接读写文件 | 已验证 | `src/code/codePanel.ts` 对 `this.context` 的调用集合为 `createResource` / `discardPendingResource` / `flushResource` / `focusResourceTab` / `listDirectory` / `reportResourcePaths` / `requestResource` / `watchPendingChange`，无任何直接 fs 访问；`coreBoundaries` 的「底层不触达真实文件系统」两极性同时 exit 0 |
| 不得把「拼好的整段」写回 | 已验证 | `src/code/__tests__/codePanel.modes.test.tsx:132-160`：`onSave` 只收到 `'export const item200 = 2;'`，断言不含包裹前缀 `{\n` 与后缀 `\n}`；片段拼回由调用方负责（`codeDemo.ts` 按块边界替换目标片段，定位失败抛错不写盘） |

## Known Stubs

无。本计划只改文档，不引入任何占位实现或未接线的数据源。

## Threat Flags

无新增安全面（仅文档变更）。

## Issues Encountered

无。唯一需要说明的是 PowerShell 控制台对中文输出的编码问题（日志出现乱码），不影响命令退出码与结论；文档写入与校验均按 UTF-8 完成。

## Self-Check

- 创建的文件存在：`05-UAT.md` ✅、`05-VALIDATION.md` ✅
- 提交存在：`461b0d6c` ✅
- Task 3 机器检查：exit 0，stderr 无 `missing:` ✅
- `git status --porcelain -- packages`：空 ✅

## Self-Check: PASSED
