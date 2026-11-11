---
phase: "5"
slug: "code"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-11-10"
validated: "2026-11-11"
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> 本文件由 plan-phase 播种（draft），规划与执行完成后由 05-12 回填为 validated。
> 机器门禁证据见 `.planning/phases/05-code/05-12-SUMMARY.md`；人工验收见 `05-UAT.md`。

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4（三个包各一份配置：`editor-core/vitest.config.ts`、`editor-impl/vitest.config.ts`、`editor-dev/vitest.config.ts`，jsdom 环境） |
| **Config file** | `packages/libs/editor-core/vitest.config.ts`、`packages/libs/editor-impl/vitest.config.ts`、`packages/apps/editor-dev/vitest.config.ts` |
| **Quick run command** | `pnpm --filter @motajs/editor-impl exec vitest run src/code`（本阶段新增能力面）；`pnpm --filter @motajs/editor-impl exec vitest run src/table`（表格迁移面）；`pnpm --filter @motajs/editor-dev exec vitest run src/__tests__/devHostCodeEditor`（开发宿主面） |
| **Full suite command** | `pnpm --filter @motajs/editor-core test` + `pnpm --filter @motajs/editor-impl test` + `pnpm --filter @motajs/editor-dev test` |
| **Static gates** | `pnpm --filter @motajs/editor-core typecheck`、`pnpm --filter @motajs/editor-impl typecheck`、`pnpm --filter @motajs/editor-dev typecheck`、`node scripts/verify/coreBoundaries.js`、`node scripts/verify/coreModuleState.js`、`node scripts/verify/coreImportType.js`、`node scripts/verify/coreEngineNeutral.js` |
| **Estimated runtime** | 单项测试文件 ~2–10s；`editor-core` 全量 ~9s；`editor-impl` 全量 ~170s；`editor-dev` 全量 ~29s；三个 typecheck ~30–60s |

---

## Sampling Rate

- **After every task commit:** 运行该任务触碰目录的 quick run —— `src/code`（本阶段新增能力）、`src/table`（表格迁移）、或 `src/__tests__/devHostCodeEditor`（开发宿主）
- **After every plan wave:** `pnpm --filter @motajs/editor-impl test` + `pnpm --filter @motajs/editor-dev test`（跨目录改动时再加 `@motajs/editor-core`）
- **Before `/gsd-verify-work`:** 三个包全量测试 + 三个 typecheck + 四条结构门禁 + `pnpm lint` + `pnpm format:check` 全绿
- **Max feedback latency:** 60s（quick run）；全量另计（impl 全量约 170s）
- **无 watch 模式：** 所有命令都是 `vitest run` / `tsc -b`，不驻留

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| Task 2–3（声明层：`src/react` 片段请求与打开器接缝、`src/code` 域类型与桶），Task 3（面板类型纯函数） | 05-02 / 05-04 | 2 / 4 | CODE-01 | — | 面板类型工厂 + `canOpen` / `createOpenParam` / 无 `reuseTab` 的纯函数行为 | unit | `pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/codePanelType.test.ts` | ✅ `codePanelType.test.ts` | ✅ green |
| Task 1（语言映射与模型 URI） | 05-03 | 3 | CODE-01 | — | `ts/tsx/js/jsx/json/jsonc/未知` → 正确 Monaco 语言与带扩展名的 model URI（`.tsx` 不退化为 `.js`） | unit | `pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/language.test.ts` | ✅ `language.test.ts` | ✅ green |
| Task 2（片段包裹与诊断范围裁剪）+ 05-09 Task 3（片段范围 marker） | 05-03 / 05-09 | 3 / 8 | CODE-01 | — | 包裹模板拼接后只保留落在片段范围内的 marker；越界（相交 / 左越 / 右越 / 整段）逐档裁剪 | unit | `pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/fragment.test.ts` | ✅ `fragment.test.ts` | ✅ green |
| Task 3（JSON / JSONC 解析门禁）+ 05-08 Task 2（jsonDefaults 与 JSONC 选项） | 05-03 / 05-08 | 3 / 7 | CODE-01 | — | 仅 `json` 语言在解析失败时拒绝保存；注释与尾逗号被接受；TypeScript 语法错误不阻止保存 | unit | `pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/json.test.ts` | ✅ `json.test.ts` | ✅ green |
| Task 1–2（面板数据层 + 最小视图）+ 05-05 Task 3（保存状态机） | 05-04 / 05-05 | 4 / 5 | CODE-01 | T-05-XSS | 文件源：打开 → 读取 → 编辑 → 显式保存 → 脏状态与基线；未改动 / 并发 / flush 失败分支 | integration（jsdom，无真 Monaco） | `pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/codePanel.test.tsx src/code/__tests__/codePanel.save.test.tsx` | ✅ 两个文件 | ✅ green |
| Task 2（文件导航与脏拦截：同路径 / 跳已有标签 / 阻止切换 / 路径登记） | 05-05 | 5 | CODE-01 | — | 脏状态阻止切换并给通知行文案；已在他处打开则跳转不改本面板；重复点当前文件不重读 | integration | `pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/codePanel.navigation.test.tsx` | ✅ `codePanel.navigation.test.tsx` | ✅ green |
| Task 1–2（外部改动静默重读、冲突弹窗、删除两态、一次处理一次、读取失败兜底） | 05-06 | 6 | CODE-01 | — | 干净 → 静默重读并保留视图状态；脏 → 冲突弹窗；删除两态；同一次变化只处理一次 | integration | `pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/codePanel.external.test.tsx` | ✅ `codePanel.external.test.tsx` | ✅ green |
| Task 3（关闭三态 + `onDiscard` + `onSwitchOut` + 长文兜底） | 05-06 | 6 | CODE-01 | — | 保存并关闭 / 不保存关闭 / 取消三支；注入源取消信号；长文不撑破布局 | integration | `pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/codePanel.close.test.tsx` | ✅ `codePanel.close.test.tsx` | ✅ green |
| Task 1–3（注入源：打开 → 编辑 → `onSave` → 只读 / 取消 / 每次新开标签 / 不参与路径去重） | 05-09 | 8 | CODE-01 | — | 注入源草稿语义：调用方原文件在保存前不变；`onSave` reject 保留内容；只读态禁用全部写动作 | integration | `pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/codePanel.modes.test.tsx src/code/__tests__/codePanel.open.test.tsx` | ✅ 两个文件 | ✅ green |
| Task 1（语法诊断端到端：worker → marker → 仍可保存）+ Task 3（诊断生命周期：防抖 / 切换 / 释放） | 05-08 | 7 | CODE-01 | — | 只开语法检查、关语义 / 建议诊断；marker 不作为保存门禁 | unit + integration | `pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/diagnostics.test.ts src/code/__tests__/codePanel.diagnostics.test.tsx` | ✅ 两个文件 | ✅ green |
| Task 1–3（完整视图：工具栏 / 通知行 / 左栏 / 右栏 / 四态状态块 / 常用命令下拉 / 外观浮层 / 排版与无障碍） | 05-07 | 5 | CODE-01 | T-05-XSS | 路径与内容经 React 文本节点渲染，无 `innerHTML`；无障碍名与 `role` / `aria-live` 契约 | component | `pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/codePanelView.test.tsx src/code/__tests__/codeToolbar.test.tsx` | ✅ 两个文件 | ✅ green |
| Task 1–3（旧 `ICodeEditorOpener` 退役：表格工具栏改走注入源面板）+ 05-13 Task 1–2（三份表格测试迁移） | 05-10 / 05-13 | 5 / 6 | CODE-01 | — | 表格「更多 → 在代码编辑器中打开」新开注入源标签；`onSave` 写回整份内容；撤销可达；无注入时菜单项禁用 | integration | `pnpm --filter @motajs/editor-impl exec vitest run src/table/__tests__/externalEditor.test.tsx src/table/__tests__/duplicatePath.test.tsx src/table/__tests__/panelSync.uat.test.tsx src/table/__tests__/schemaMode.test.tsx` | ✅ 四个文件 | ✅ green |
| Task 1–3（开发宿主：注册面板、删旧 Provider、演示文件、打开 / 编辑 / 保存 / 切换 / 脏拦截 / 片段菜单拼回） | 05-11 | 9 | CODE-01 | — | 开发宿主端到端；片段菜单把改后片段按原位置拼回并写盘；`devHostAsset` 迁移 | integration（`editor-dev`） | `pnpm --filter @motajs/editor-dev test` | ✅ `devHostCodeEditor.test.tsx` / `devHostAsset.test.tsx` | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

**回填证据（05-12 Task 1）**：`@motajs/editor-core` 27 个测试文件 / 212 例、`@motajs/editor-impl` 133 个文件 / 1571 例、`@motajs/editor-dev` 13 个文件 / 151 例，全部 exit 0。

---

## Wave 0 Requirements

- [x] `packages/libs/editor-impl/src/code/__tests__/` 目录与首批测试文件（面板类型纯函数、语言映射、片段裁剪、JSON 门禁）
- [x] Monaco 在 jsdom 下的测试策略落地 —— 面板在 `initialize()` 里懒加载 Monaco 模块并当 prop 注入视图；测试用 `src/code/__tests__/fakeMonaco.tsx` 替身，不加载真 Monaco / worker
- [x] `packages/apps/editor-dev/src/__tests__/devHostCodeEditor.test.tsx` 整文件重写到新面板（旧 `dev-code-editor*` 断言已退役，改用 `code-panel` / `code-editor` 等新 id）

*Existing infrastructure otherwise covers all phase requirements.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Monaco 的真实视觉与语法波浪线 | CODE-01 | jsdom 不渲染 Monaco 画布与 worker | 开发宿主打开一个 `.ts` 文件，故意写一个语法错误，确认出现波浪线、无类型错误波浪线且仍可保存（`05-UAT.md` 步骤 3） |
| 文件浏览器与编辑器并排布局、长路径省略 | CODE-01 | 依赖真实布局量算 | 打开长路径文件，缩窄窗口，确认路径省略、按钮不换行、编辑器自身滚动（`05-UAT.md` 步骤 1 的布局面） |
| 注入源模式从其他面板打开 | CODE-01 | 跨面板链路在真实外壳里才有 | 在表格工具栏点「更多 → 在代码编辑器中打开」，确认新开注入源标签、保存后表格内容更新（`05-UAT.md` 步骤 7） |
| 开发宿主片段菜单把片段拼回原文件 | CODE-01 | 依赖真实菜单与真实写盘 | 开发宿主菜单「编辑片段 item200」→ 改片段 → 保存 → `src/content/item.ts` 对应片段被替换、其余不变（`05-UAT.md` 步骤 9） |

**人工验收清单：`05-UAT.md`（步骤 1–9）。结果由用户填写，本阶段不声称已通过。**

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify（每个 plan 的每个 task 都带 `<verify><automated>`；quick run 命令见上）
- [x] Wave 0 covers all MISSING references（`src/code/__tests__/` 已建齐 14 个测试文件；`fakeMonaco` 替身落地；dev 宿主用例已重写）
- [x] No watch-mode flags（全部 `vitest run` / `tsc -b`）
- [x] Feedback latency < 60s（quick run 单项 2–10s）
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** 2026-11-11 —— 证据来自 `05-12` Task 1（三包测试 / typecheck 全绿）与 Task 2（四条结构门禁 + `pnpm lint` 0 error + `pnpm format:check` 通过）；明细见 `.planning/phases/05-code/05-12-SUMMARY.md`。
