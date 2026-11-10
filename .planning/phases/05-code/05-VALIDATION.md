---
phase: "5"
slug: "code"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-11-10"
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> 本文件由 plan-phase 播种（draft）。逐任务映射在计划生成后由规划者回填，最终由 `validate-phase` 置为 validated。

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4（`editor-impl` / `editor-dev` 各自一份 `vitest.config.ts`，jsdom 环境） |
| **Config file** | `packages/libs/editor-impl/vitest.config.ts`、`packages/apps/editor-dev/vitest.config.ts` |
| **Quick run command** | `pnpm --filter @motajs/editor-impl exec vitest run src/code`（`editor-impl` 侧）；`pnpm --filter @motajs/editor-dev exec vitest run src/__tests__/devHostCode`（策略/宿主侧） |
| **Full suite command** | `pnpm --filter @motajs/editor-impl test` + `pnpm --filter @motajs/editor-dev test` + `pnpm --filter @motajs/editor-core test` |
| **Static gates** | `pnpm --filter @motajs/editor-impl typecheck`、`pnpm --filter @motajs/editor-dev typecheck`、`node scripts/verify/coreBoundaries.js`、`node scripts/verify/coreModuleState.js`、`node scripts/verify/coreImportType.js` |
| **Estimated runtime** | 单项测试文件 ~2–10s；`editor-impl` 全量 ~2–3min；三个 typecheck ~30–60s |

---

## Sampling Rate

- **After every task commit:** 运行该任务触碰目录的 quick run（`src/code` 或 `src/__tests__/devHostCode*`）
- **After every plan wave:** `pnpm --filter @motajs/editor-impl test` + `pnpm --filter @motajs/editor-dev test`
- **Before `/gsd-verify-work`:** 三个包全量测试 + 三个 typecheck + 四条结构门禁全绿
- **Max feedback latency:** 60s（quick run）；全量另计

---

## Per-Task Verification Map

> 计划生成后由规划者按实际 plan / task id 回填。下表先按「能力面」登记必须存在的自动化验证。

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 待规划回填 | — | 1 | CODE-01 | — | 面板类型工厂 + `canOpen` / `createOpenParam` 纯函数行为 | unit | `pnpm --filter @motajs/editor-impl exec vitest run src/code` | ❌ W0 | ⬜ pending |
| 待规划回填 | — | 2 | CODE-01 | — | 文件源模式：打开 → 读取 → 编辑 → 显式保存 → 脏状态与基线 | unit + component | 同上 | ❌ W0 | ⬜ pending |
| 待规划回填 | — | 2 | CODE-01 | T-05-XSS | 路径 / 内容经 React 文本节点渲染，无 `innerHTML` | unit（源码断言） | `node -e` 源码扫描 / 既有 eslint | ❌ W0 | ⬜ pending |
| 待规划回填 | — | 3 | CODE-01 | — | 切换文件：已在他处打开 → 跳转；脏状态 → 阻止并提示 | unit | 同上 | ❌ W0 | ⬜ pending |
| 待规划回填 | — | 3 | CODE-01 | — | 外部变化：干净静默重读、脏弹冲突、删除两态 | unit | 同上 | ❌ W0 | ⬜ pending |
| 待规划回填 | — | 3 | CODE-01 | — | 关闭三态：保存并关闭 / 不保存 / 取消；注入源取消信号 | unit | 同上 + `src/shared/panelDialogs` | ❌ W0 | ⬜ pending |
| 待规划回填 | — | 4 | CODE-01 | — | 注入源模式：包裹模板 → 只显示片段内 marker；只读态 | unit | 同上 | ❌ W0 | ⬜ pending |
| 待规划回填 | — | 4 | CODE-01 | — | 语言映射：ts/tsx/js/jsx/json/jsonc → 正确 Monaco 语言与 URI 扩展名 | unit | 同上 | ❌ W0 | ⬜ pending |
| 待规划回填 | — | 5 | CODE-01 | — | 旧 `ICodeEditorOpener` 退役：表格「在代码编辑器中打开」改走注入源面板 | unit + integration | `pnpm --filter @motajs/editor-impl exec vitest run src/table` | ✅ 既有文件需迁移 | ⬜ pending |
| 待规划回填 | — | 6 | CODE-01 | — | 开发宿主端到端：注册面板、打开文件、保存、切换、注入源 | e2e（jsdom + testing-library） | `pnpm --filter @motajs/editor-dev test` | ✅ `devHostCodeEditor.test.tsx` 需迁移 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `packages/libs/editor-impl/src/code/__tests__/` 目录与首个测试文件（面板类型纯函数）
- [ ] Monaco 在 jsdom 下的测试策略落地（研究推荐：面板 `initialize()` 懒加载、把模块当 prop 注入，测试时不加载真 Monaco；若需替身，抽一个共享 `monacoStub`）
- [ ] `packages/apps/editor-dev/src/__tests__/devHostCodeEditor.test.tsx` 迁移到新面板（现有断言基于已退役的 `dev-code-editor*` id）

*Existing infrastructure otherwise covers all phase requirements.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Monaco 的真实视觉与语法波浪线 | CODE-01 | jsdom 不渲染 Monaco 画布与 worker | 开发宿主打开一个 `.ts` 文件，故意写一个语法错误，确认出现波浪线且仍可保存 |
| 文件浏览器与编辑器并排布局、长路径省略 | CODE-01 | 依赖真实布局量算 | 打开长路径文件，缩窄窗口，确认路径省略、按钮不换行、编辑器自身滚动 |
| 注入源模式从其他面板打开 | CODE-01 | 跨面板链路在真实外壳里才有 | 在表格工具栏点「在代码编辑器中打开」，确认新开注入源标签、保存后表格内容更新 |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
