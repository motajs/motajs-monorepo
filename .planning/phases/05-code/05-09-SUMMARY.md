---
phase: 05-code
plan: 09
subsystem: editor-impl-code
tags: [code-panel, fragment-editor, onsave, oncancel, close-tristate, marker-range, monaco-model]

# Dependency graph
requires:
  - phase: 05-code
    provides: Plan 02 的 ICodeFragmentOpenRequest / ICodeFragmentWrapper / 两个回调类型
  - phase: 05-code
    provides: Plan 03 的 composeFragmentText / clipDiagnosticsToFragment
  - phase: 05-code
    provides: Plan 04 的 CodePanel 数据层与懒加载 Monaco 表面
  - phase: 05-code
    provides: Plan 06 的关闭三态、Plan 07 的视图与工具栏、Plan 08 的语法诊断发布
provides:
  - src/code/codePanel.ts（setFragment / 注入源 initialize / 保存走 onSave / 关闭回调 onCancel / 片段模型与检查模型 / 范围 marker）
  - src/code/codePanelType.ts（create 识别 openParam.fragment）
  - src/code/__tests__/codePanel.modes.test.tsx（保存 / 只读 / 关闭信号 / 片段范围 12 条）
  - src/code/__tests__/codePanel.open.test.tsx（每次新开标签 / 空路径登记 2 条）
affects:
  - 05-code Plan 10（表格工具栏与字段级 Code 编辑器可直接调用注入源打开器）
  - 05-code Plan 11（开发宿主演示菜单用注入源编辑片段）

# Actuals (#2632) —— 与计划的 estimate 配对；同一 estimateTokens 口径（改动 diff 的 chars/4）
actuals:
  tokens: 9740
  tasks: 3
  commits: 4
  plan_head_before: a9461036f5b6f7adeb61081fed93f9823cf20081

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "一个面板两种模式：文件源与注入源共用工具栏 / 通知行 / 关闭三态，只有主体与保存落点不同"
    - "注入源显式保存：内容只在 onSave 成功后交给调用方，切走标签不写任何东西"
    - "可见模型与隐藏检查模型按 id 隔离：可见 `${instanceId}:fragment`，检查 `${instanceId}:check`"
    - "片段诊断只在有包裹模板时运行，marker 裁剪到片段范围后发布到可见模型"

key-files:
  created:
    - packages/libs/editor-impl/src/code/__tests__/codePanel.modes.test.tsx
    - packages/libs/editor-impl/src/code/__tests__/codePanel.open.test.tsx
  modified:
    - packages/libs/editor-impl/src/code/codePanel.ts
    - packages/libs/editor-impl/src/code/codePanelType.ts

key-decisions:
  - "注入源保存不做「未改动短路」：保存按钮在干净时本来就禁用，但 Ctrl+S 与直接调用仍应把当前片段（含空字符串）交给 onSave，满足边缘 E2"
  - "只读态由 request.onSave === undefined 推导，写入既有的 viewState.readOnly，不新增状态字段"
  - "createCodePanelType.create 只按 openParam.fragment 是否存在转交，形状由 CodePanel 自己解释；请求含函数，工厂不做结构收窄"
  - "检查模型的 id 用 `${instanceId}:check`、uri 用 codeModelUriOf(`${instanceId}:check`, title, extension)，与可见模型的 id / uri 都不同，避免 MonacoModelScope 按 id / uri 复用同一模型"
  - "无包裹模板时不安排诊断，也不请求 worker；只有高亮，符合 UI 状态 23"
  - "Plan 07 已实现 FragmentSource 布局、code-mode 标记与 readOnly 工具栏禁用，本计划只补数据层，无需改 CodePanelView / CodeToolbar / code.css"

requirements-completed: [CODE-01]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "注入源只由 openParam.fragment 打开：标签里只有 Monaco，没有左栏 / 文件浏览器，模式标记为「片段编辑」，编辑器初值是片段文本"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.modes.test.tsx#打开片段后只有 Monaco 且模式标记为片段编辑"
        status: pass
    human_judgment: false
  - id: D2
    description: "保存只把可见片段交给 onSave：成功抬基线、未保存消失；失败红字保留内容与标签；空片段可保存空字符串"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.modes.test.tsx#保存只把可见片段交给 onSave"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.modes.test.tsx#保存失败时保留内容与标签"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.modes.test.tsx#空片段可以保存空字符串"
        status: pass
    human_judgment: false
  - id: D3
    description: "没有 onSave 时只读：模式标记「只读」、Monaco readOnly、保存 / 格式化 / 常用命令项禁用、外观仍可用"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.modes.test.tsx#没有 onSave 时进入只读态"
        status: pass
    human_judgment: false
  - id: D4
    description: "关闭结算：干净关闭返回 Discard 并回调 onCancel 一次；不保存关闭同样一次且不调用 onSave；保存并关闭成功不回调；取消保持标签；切走不调用 onSave"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.modes.test.tsx#干净关闭回调 onCancel 一次且不调用 onSave"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.modes.test.tsx#不保存关闭回调 onCancel 一次且不调用 onSave"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.modes.test.tsx#保存并关闭成功后不回调 onCancel"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.modes.test.tsx#取消关闭后标签与内容都不变"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.modes.test.tsx#切走标签不调用 onSave"
        status: pass
    human_judgment: false
  - id: D5
    description: "每次打开都是新标签、不参与路径去重；初始化上报空路径；title 缺省回退面板显示名"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.open.test.tsx#同一片段两次打开得到两个独立标签"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.open.test.tsx#注入源上报空路径并回退标题"
        status: pass
    human_judgment: false
  - id: D6
    description: "片段范围 marker：只显示片段内错误，前缀 / 后缀错误丢弃；检查模型 id / uri 与可见模型都不同且不改写可见文本；无包裹模板时不请求诊断"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.modes.test.tsx#只显示片段范围内的 marker 且不改写可见模型"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanel.modes.test.tsx#没有包裹模板时不请求诊断"
        status: pass
    human_judgment: false
  - id: D7
    description: "结构门禁：editor-impl typecheck 与模块级状态 / import type / 能力边界三条门禁全部通过"
    requirement: CODE-01
    verification:
      - kind: command
        ref: "pnpm --filter @motajs/editor-impl typecheck"
        status: pass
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
duration: ~55 min
completed: 2026-11-11
status: complete
---

# Phase 5 Plan 09: 注入源模式 Summary

**代码面板补齐了「一个面板、两种模式」的另一半：别的面板用 `openParam.fragment` 打开一个只有 Monaco 的标签，编辑的是调用方的片段草稿，保存只把可见片段交给 `onSave`，关闭三态保证每一种终止路径都恰好结算调用方一次，语法错误只显示在片段范围内。**

## Performance

- **Duration:** ~55 min
- **Tasks:** 3 / 3
- **Files changed:** 4（2 新建 + 2 修改）
- **Commits:** 4（1 feat + 1 style + 2 test）

## Accomplishments

- `CodePanel.setFragment` 接收 `ICodeFragmentOpenRequest`：记录模式、标题、内容、语言、扩展名、包裹、`onSave`、`onCancel`；语言缺省按显式语言 → 扩展名 / 标题映射 → `plaintext` 推导，扩展名缺省按 typescript→ts、javascript→js、json→json、其它→txt。
- `CodePanel.initialize` 在注入源模式不读文件：建可见模型（id `${instanceId}:fragment`，uri 为 `codeModelUriOf(instanceId, title, extension)`），有包裹模板时另建隐藏检查模型（id `${instanceId}:check`，uri 为 `codeModelUriOf(`${instanceId}:check`, title, extension)`），并 `reportResourcePaths([])`。
- `CodePanel.save` 分流：注入源先过 JSON 门禁，再取快照、置 `saving`、通知行「正在保存…」，`await onSave(snapshot)`；成功抬基线、显示「已保存」；失败显示「保存失败：{原因}」并保留内容与脏标记。空片段可以保存空字符串。
- 关闭链路：`CodePanel.onRequestClose` 干净时对注入源返回 `Discard`（文件源仍是 `Save`），脏时复用共享三态；`CodePanel.onDiscard` 在注入源清草稿并回调 `onCancel`；`CodePanel.onSwitchOut` 在注入源直接返回。
- 片段诊断：内容变化时同步检查模型文本（`prefix + 片段 + suffix`），300ms 防抖后调用 `publishSyntaxDiagnostics`，只把落在片段范围内的诊断发布到可见模型；无包裹模板时不请求 worker、不发 marker。
- `createCodePanelType.create` 识别 `openParam.fragment` 并转交 `CodePanel.setFragment`；每次打开都新开标签，不参与路径去重。
- 14 条新用例（modes 12 + open 2）全部通过；`src/code` 全量 123/123 通过。

## Task Commits

1. **Task 1: 注入源数据层与保存端到端** — `d8443f2e` (feat)
2. **格式化实现** — `581d933b` (style)
3. **Task 2 / Task 3: 只读、关闭信号、新开标签、片段范围用例** — `045b8719` (test)
4. **测试替身类型化清理** — `378adc3e` (test)

_注：Task 2 / Task 3 的实现与 Task 1 共用 `codePanel.ts`，三段无法拆成各自可独立通过的提交；详见 Deviations 第 1 条。_

## Files Created/Modified

- `packages/libs/editor-impl/src/code/codePanel.ts` — `setFragment`、注入源 `initialize`、`saveFragment`、`onRequestClose` / `onDiscard` 的注入源分支、检查模型同步、片段范围诊断。
- `packages/libs/editor-impl/src/code/codePanelType.ts` — 工厂识别 `openParam.fragment` 并转交面板。
- `packages/libs/editor-impl/src/code/__tests__/codePanel.modes.test.tsx` — 保存 / 失败 / 空片段 / 只读 / 关闭三态 / 切走 / 片段范围 marker 共 12 条。
- `packages/libs/editor-impl/src/code/__tests__/codePanel.open.test.tsx` — 两次打开两个标签、空路径登记与标题回退共 2 条。

## Decisions Made

- **注入源保存不做「未改动短路」**：保存按钮干净时本来就禁用，但 `Ctrl+S` 或直接调用 `CodePanel.save` 仍应把当前片段（含空字符串）交给 `onSave`；这满足边缘 E2，也让「显式保存」语义一致。
- **只读态复用既有 `viewState.readOnly`**：由 `request.onSave === undefined` 推导，没有新增类型字段，也没有改 `src/code/types.ts`。
- **工厂只按存在性转交 `openParam.fragment`**：请求里带函数，工厂不做结构收窄；用单次类型断言交给 `CodePanel`（AGENTS 只禁止连续 `as`）。
- **检查模型按 id 与 uri 双重隔离**：`MonacoModelScope.get` 先按 id 命中、再按 uri 复用；两个模型分别使用 `${instanceId}:fragment` / `${instanceId}:check` 与各自的 `codeModelUriOf` 地址，测试逐项断言二者不同，且诊断运行后可见文本仍是片段本身。
- **无包裹模板时完全不进诊断链路**：`scheduleDiagnostics` 直接返回，不请求 worker、不发布 marker，避免给片段外文本误报。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] 三个任务无法各自产出独立 RED / 可独立通过的提交**
- **Found during:** Task 1 实现完成后
- **Issue:** Task 1 / 2 / 3 同时修改 `codePanel.ts`，关闭分支、检查模型与诊断同步在数据层上彼此耦合；若按任务拆开，中间提交会缺实现或缺测试。Task 2 / 3 的测试在实现已就位后首跑即绿，没有独立的 RED 阶段。
- **Fix:** Task 1 提交一次性落地共享数据层实现与保存用例；Task 2 / 3 的用例作为独立 test 提交补齐覆盖。RED 证据如实记录在下方表格，不伪造失败。
- **Files modified:** `src/code/codePanel.ts`、`src/code/codePanelType.ts`、两份测试
- **Verification:** 最终树 `src/code` 123/123、`typecheck` exit 0、三条结构门禁 exit 0。
- **Committed in:** `d8443f2e`、`045b8719`

**2. [Rule 3 - Blocking] 测试替身参数告警**
- **Found during:** ESLint 检查
- **Issue:** `vi.fn(async (_text: string) => {})` 让 ESLint 报 10 条 `no-unused-vars` 警告（AGENTS 的下划线豁免只约束命名，ESLint 规则仍提醒）。
- **Fix:** 改为 `vi.fn<(text: string) => Promise<void>>(async () => {})`，保留 `mock.calls[0][0]` 的类型推导并消除警告。
- **Files modified:** `src/code/__tests__/codePanel.modes.test.tsx`
- **Verification:** ESLint 0 error / 0 warning；modes 12/12 通过。
- **Committed in:** `378adc3e`

**3. [Rule 3 - Blocking] 计划列出但无需改动的三个文件**
- **Found during:** 实现前读代码
- **Issue:** 计划把 `CodePanelView.tsx` / `CodeToolbar.tsx` / `code.css` 列入 `files_modified`，但 Plan 07 已实现 FragmentSource 布局、`code-mode` 标记、`readOnly` 下的按钮禁用与 `.ecode-mode` 样式。
- **Fix:** 不产生空改动；只补数据层与打开参数识别。视图与样式沿用 Plan 07 的实现，测试通过真实外壳验证行为。
- **Files modified:** 无（保持原状）
- **Verification:** modes / open 用例覆盖模式标记、只读、无浏览器、按钮禁用。
- **Committed in:** 不适用

---

**Total deviations:** 3 auto-fixed（2 属 Rule 3 的提交装配 / 告警，1 属计划文件清单与实际实现重复）
**Impact on plan:** 全部落在计划允许的 7 个文件内；没有改 `src/react/*`、`package.json`、表格文件或根桶文件。行为、文案与隔离边界与计划一致。

## RED / GREEN 证据

| 任务 | RED 证据 | GREEN 证据 | 提交 |
|------|----------|------------|------|
| Task 1 | 首跑 4 failed：`openFragment` 找不到 `code-editor`，DOM 里仍是 `code-browser` + `code-empty`（说明 `openParam.fragment` 未被识别） | 4/4 通过 | `d8443f2e` |
| Task 2 | 实现随 Task 1 数据层一起落地，用例首跑即绿（如实记录，无独立 RED） | modes 新增 6 条通过 | `045b8719` |
| Task 3 | 实现随 Task 1 数据层一起落地，用例首跑即绿（如实记录，无独立 RED） | modes 新增 2 条通过 | `045b8719` |

## 验证证据（逐条，原样，exit code 已核对）

```text
===== 1) 两份专项测试 =====
pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/codePanel.modes.test.tsx src/code/__tests__/codePanel.open.test.tsx
 Test Files  2 passed (2)
      Tests  14 passed (14)
EXIT=0

===== 2) 代码目录全量 =====
pnpm --filter @motajs/editor-impl exec vitest run src/code
 Test Files  15 passed (15)
      Tests  123 passed (123)
EXIT=0

===== 3) editor-impl typecheck =====
pnpm --filter @motajs/editor-impl typecheck
$ tsc -b
EXIT=0

===== 4) coreModuleState =====
node scripts/verify/coreModuleState.js
coreModuleState: 全部断言通过（真实树 0 条 error 级受限规则、模块级 let/export let/const 容器各被拦下、Object.freeze 与 as const 结构性豁免、五条被禁全局逐行命中、process.env 与 import.meta.env 各被拦下、core.ts、src/__tests__/** 与新增测试树的 module-state 豁免与 PORT-02 覆盖面均成立）
EXIT=0

===== 5) coreImportType =====
node scripts/verify/coreImportType.js
coreImportType: 全部断言通过（真实树扫描 373 个源码文件、0 条 import type；两极性 fixture 逐行命中 2 条 import type、1 个 clean 用例 0 误报并已删除）
EXIT=0

===== 6) coreBoundaries =====
node scripts/verify/coreBoundaries.js
coreBoundaries: 全部断言通过（真实树 0 违规、能力互斥与底层→实现方向各被拦、底层不触达真实文件系统两极性、PKG-03 负极性 TS2307、两包 manifest 与 editor→impl 边方向正确）
EXIT=0
（stderr 只有 Node DEP0190 DeprecationWarning）

===== 7) Prettier / ESLint（本计划 4 个文件） =====
pnpm exec prettier --check <4 个文件>  → All matched files use Prettier code style!  EXIT 0
pnpm exec eslint <4 个 ts/tsx 文件>    → 0 errors, 0 warnings  EXIT 0
```

## Issues Encountered

- jsdom 下打开 antd 弹窗仍会打印 `Not implemented: window.getComputedStyle(elt, pseudoElt)` 噪声；与 Plan 06 / 07 / 08 及表格 / 地图面板一致，不影响断言。
- PowerShell 终端直出中文测试名会乱码，只影响显示，不影响测试结果与文件内容。
- 外壳关闭最后一个标签时会自动补一个空白标签，因此「标签已关闭」的断言改为「承载片段的标签 id 不再存在」，而不是「标签总数归零」。

## Known Stubs

None — 本计划没有留下占位实现。

## Threat Flags

None — 未新增网络 / 文件访问；`title` / `content` / 通知一律经 React 文本节点渲染；保存只读可见模型，`onSave` 参数逐字断言不含包裹前后缀；注入源不写资源层、不上报路径。

## Next Phase Readiness

- Plan 10 可直接调用 `ICodePanelOpener.open({ fragment: … })`：表格工具栏与字段级 Code 编辑器只需提供 `onSave` / `onCancel`。
- Plan 11 的演示菜单可用 `openPanelInTab(blankTab, 'code', { fragment })` 打开片段；`onSave` 负责把片段拼回整份文件并写盘。
- 三条结构门禁与 typecheck 全绿；无阻塞项。

---

*Phase: 05-code*
*Completed: 2026-11-11*

## Self-Check: PASSED

- 4 个计划文件都在磁盘上：`codePanel.ts`、`codePanelType.ts`、`codePanel.modes.test.tsx`、`codePanel.open.test.tsx`。
- 4 个提交都在 `git log` 中：`d8443f2e`、`581d933b`、`045b8719`、`378adc3e`。
- 验证证据：14/14 专项、123/123 目录测试、typecheck、三条结构门禁、Prettier / ESLint 全部 exit 0。
- 未改动 `STATE.md` / `ROADMAP.md`：按编排器要求由其自行写入。
