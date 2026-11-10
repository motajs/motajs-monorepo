---
phase: 05-code
plan: 04
subsystem: editor-impl-code
tags: [code-panel, monaco, lazy-import, resource-write-buffer, tracer, tdd]

# Dependency graph
requires:
  - phase: 05-code
    provides: Plan 02 的 code types / constants，Plan 03 的语言映射、JSON 门禁与模型 URI
provides:
  - src/code/codePanel.ts（CodePanel 数据层，Monaco 懒加载、读文件、保存即落盘）
  - src/code/codePanelType.ts（createCodePanelType / createCodeIcon / canOpen / createOpenParam）
  - src/code/components/CodePanelView.tsx（工具栏 / 通知行 / 共享文件浏览器 / Monaco 或状态块）
  - src/code/code.css（.ecode-* 最小布局）
  - src/code/__tests__/fixtures.ts、fakeMonaco.tsx、codePanel.test.tsx、codePanelType.test.ts
  - 修复 packages/libs/react-hooks 的包内自环
affects:
  - 05-code Plan 05（导航与保存语义：isDirty / refreshPendingWrites / handleFileOpen 已具备骨架）
  - 05-code Plan 06（关闭三态与外部变化：onSwitchOut / onResourceChange 现为空实现）
  - 05-code Plan 07（工具栏 / 外观 / 状态块：现为最小可用版）
  - 05-code Plan 08（诊断接线：fake Monaco 已准备好 worker / marker / jsonDefaults 替身）
  - 05-code Plan 09（注入源模式）
  - 05-code Plan 11（开发宿主接入）

# Actuals (#2632) —— 与计划的 estimate 配对，用于校准后续估算
actuals:
  tokens: 13475
  tasks: 3
  commits: 5
  plan_head_before: cb32caf1fbbf46ca41b7722a9cf7cf2e503e2d3c

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Monaco 懒加载：只在 CodePanel.initialize 里 await import('@motajs/react-monaco-editor')，把模块存成实例字段交给视图"
    - "端到端 tracer：真实外壳 + 真实资源层 + 真实文件浏览器，只有 Monaco 用模块替身"
    - "保存即落盘（D-24）：resource.write（进缓冲）+ context.flushResource（立刻落盘）"
    - "读取统一走 context.requestResource + Resource.request()，失败进 Error 状态而不抛穿"
    - "编辑器 test id 只由面板 onMount 写到 Monaco 的 DOM 节点，视图包裹层与替身都不写"
    - "视图取模型用 getter prop，避免面板 store 更新时父组件不重渲染导致模型陈旧"

key-files:
  created:
    - packages/libs/editor-impl/src/code/codePanel.ts
    - packages/libs/editor-impl/src/code/codePanelType.ts
    - packages/libs/editor-impl/src/code/components/CodePanelView.tsx
    - packages/libs/editor-impl/src/code/components/index.ts
    - packages/libs/editor-impl/src/code/code.css
    - packages/libs/editor-impl/src/code/__tests__/fixtures.ts
    - packages/libs/editor-impl/src/code/__tests__/fakeMonaco.tsx
    - packages/libs/editor-impl/src/code/__tests__/codePanel.test.tsx
    - packages/libs/editor-impl/src/code/__tests__/codePanelType.test.ts
  modified:
    - packages/libs/editor-impl/src/code/index.ts
    - packages/libs/react-hooks/lib/browser/serviceWorker.ts

key-decisions:
  - "Monaco 只在 CodePanel.initialize 动态 import；src/code 没有任何静态 import @motajs/react-monaco-editor 的边"
  - "保存路径严格按 D-24：resource.write 之后 context.flushResource；测试直接读 FakeFileSystem 证明内容离开写缓冲"
  - "打开顺序固定为同路径短路 → focusResourceTab → 脏拦截 → requestResource + Resource.request()；读取失败进 Error 且不建模型"
  - "canOpen / 左栏过滤都用宿主注入的扩展名集合（缺省 ts/tsx/js/jsx/json/jsonc），createOpenParam 返回 { target: { path } }，不声明 reuseTab"
  - "编辑器 test id 的唯一来源是面板 onMount（editor.getDomNode() 与其中的 textarea），视图包裹层与 fake 都不带同名 id"
  - "CodePanelView 增加 readModel getter prop（不改 ICodePanelViewProps），保证 store 更新时不依赖父组件重渲染也能拿到当前模型"

patterns-established:
  - "TDD tracer：先写替换模块与端到端断言（RED 因待实现模块不存在），再一次性接通面板 / 资源层 / 模型 / 保存四层"
  - "JSON / JSONC 保存门禁用 parseCodeJson；TypeScript 代码即使有语法错误也允许保存（D-15）"

requirements-completed: [CODE-01]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "端到端 tracer：注册代码面板类型 → 按路径打开 → 读原文 → 改一处 → 保存 → 立刻从磁盘读回"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.test.tsx#打开文件、渲染原文、改一处并保存后立刻落盘"
        status: pass
    human_judgment: false
  - id: D2
    description: "读取失败进入 Error 状态（含重试）且不挂载编辑器；零字节文件可保存为空；含 CRLF 的文件逐字保留"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.test.tsx#读取失败进入错误状态且不挂载编辑器 / 零字节文件可打开并以空字符串保存 / 含 CRLF 的文件保存后仍逐字保留 CRLF"
        status: pass
    human_judgment: false
  - id: D3
    description: "面板类型的候选判定、打开参数形状、无 reuseTab、id/name/icon 契约"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanelType.test.ts（6 个用例）"
        status: pass
    human_judgment: false
  - id: D4
    description: "Monaco 懒加载（src/code 无静态 import）与三条结构门禁 / 类型检查"
    verification:
      - kind: other
        ref: "grep 确认 src/code 只有 codePanel.ts 的动态 import；coreModuleState / coreImportType / coreBoundaries / typecheck 均 exit 0"
        status: pass
    human_judgment: false

# Metrics
duration: "约 36 分钟"
completed: 2026-11-11
status: complete
---

# Phase 5 Plan 04: 代码面板端到端竖切 Summary

**一条最薄的端到端竖切把代码面板立起来：注册面板类型 → 从真实外壳打开文件 → 经资源层读到原文 → Monaco 渲染 → 改一处 → 保存时写缓冲并立刻落盘；10 个用例与四条结构门禁全绿。**

## Performance

- **Duration:** 约 36 分钟
- **Started:** 2026-11-10T23:29Z
- **Completed:** 2026-11-11T00:05Z
- **Tasks:** 3 / 3
- **Files modified:** 11 个（10 个计划内文件 + 1 个门禁修复文件）

## Accomplishments

- `CodePanel`：`initialize` 懒加载 Monaco 并创建 `MonacoModelScope`；`openFile` 按「同路径短路 → `focusResourceTab` → 脏拦截 → `requestResource` + `Resource.request()`」读取；`save` 先过 JSON 门禁，再 `resource.write` + `context.flushResource`；读取 / 保存失败都只发布通知行，不抛穿。
- `createCodePanelType`：冻结的面板类型，`canOpen` 按宿主或内置扩展名集合判定，`createOpenParam(path)` 每次返回新的 `{ target: { path } }`，不声明 `reuseTab`。
- `CodePanelView`：根 `.ecode-panel`（Ctrl/Cmd+S）、工具栏（保存 / 路径 / 未保存）、通知行、左栏共享 `FileBrowser`（`testIdPrefix="code-browser"`）、右栏 Monaco 或四态状态块，并挂载两个共享弹窗。
- 测试替身：`FakeFileSystem` 自持一份（不 import 表格夹具）；`fakeMonaco.tsx` 渲染容器 + textarea，**不自带任何 test id**，由面板 `onMount` 写入 `code-editor` / `code-editor-input`。
- 端到端测试证明：原文渲染、编辑、保存后 `readContent` 与 `FakeFileSystem.readFile` 都等于新文本；读取失败进 Error 且不挂载编辑器；零字节与 CRLF 行为符合预期。

## Task Commits

每个任务按 TDD / 原子提交完成：

1. **Task 1: tracer 测试 + 替身（RED）** —— `736a75dd`（test；vitest 因 `Failed to resolve import "../codePanelType"` 失败）
2. **Task 2: 面板 / 面板类型 / 视图 / 样式（GREEN）** —— `c271634b`（feat；tracer 4/4 通过）
3. **门禁修复：react-hooks 包内自环** —— `fb713485`（fix；见偏差）
4. **Task 3: 面板类型单测** —— `caf875eb`（test；6/6 通过）
5. **格式化补充** —— `bc082b92`（style）

**Plan metadata:** 本次 SUMMARY 与 STATE / ROADMAP 由编排器另行提交。

## Files Created/Modified

- `packages/libs/editor-impl/src/code/codePanel.ts` —— 面板数据层：懒加载、打开、保存、格式化、命令、字号、dispose。
- `packages/libs/editor-impl/src/code/codePanelType.ts` —— 面板类型工厂、图标、目标收窄。
- `packages/libs/editor-impl/src/code/components/CodePanelView.tsx` —— 最小可用根视图。
- `packages/libs/editor-impl/src/code/components/index.ts` —— 组件桶。
- `packages/libs/editor-impl/src/code/code.css` —— `.ecode-*` 最小布局，颜色只读 `--editor-*`。
- `packages/libs/editor-impl/src/code/index.ts` —— 追加面板、面板类型与组件导出。
- `packages/libs/editor-impl/src/code/__tests__/fixtures.ts` —— `FakeFileSystem` + `createCodeHarness`。
- `packages/libs/editor-impl/src/code/__tests__/fakeMonaco.tsx` —— 模块替身（模型 / 作用域 / 编辑器 / marker / worker / jsonDefaults）。
- `packages/libs/editor-impl/src/code/__tests__/codePanel.test.tsx` —— tracer 4 个用例。
- `packages/libs/editor-impl/src/code/__tests__/codePanelType.test.ts` —— 面板类型 6 个用例。
- `packages/libs/react-hooks/lib/browser/serviceWorker.ts` —— 把包内 barrel 自引用改成定义模块的直接相对导入（见偏差 3）。

## Decisions Made

- **模型通过 getter prop 进视图**：`ICodePanelViewProps` 不含模型，而面板 store 更新时父组件不会重渲染；若把模型当普通 prop 传会陈旧。改为给视图组件加一个非导出的 `readModel` getter（不改公共接口），每次渲染取 `this.currentModel`。
- **`filterPath` 与 `canOpen` 同口径**：都用 `capabilities.extensions ?? DEFAULT_CODE_EXTENSIONS` 加 `codeExtensionOf`，避免左栏与候选判定分叉。
- **编辑器内容监听放在 onMount**：`editor.onDidChangeModelContent` 在挂载回调里订阅，与写 test id 同一处；模型由 `MonacoModelScope.get` 建立，不复用 `retain`（避免清掉视图状态）。
- **`CodePanel.save` 不做未改动短路**：未改动时按 Ctrl+S 仍会写入并 flush 同一文本，这样零字节 / CRLF 的「保存后逐字一致」才有真实写盘路径可验证。
- **JSON 门禁只看 `languageId === 'json'`**：json 与 jsonc 都映射到 json，TypeScript 文件不拦。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] 提交账本 `.git/gsd-plan-head-before-05-04` 是过期值**
- **Found during:** 开始执行前
- **Issue:** 账本指向 1374 个提交之前的 `9542d3ef`，会让 SUMMARY 的提交计数严重失真。
- **Fix:** 重置为本次计划开始前的 HEAD `cb32caf1`。
- **Files modified:** 仅 `.git/` 内部账本，不入库。
- **Verification:** `git rev-list --count cb32caf1..HEAD` → 5。
- **Committed in:** 不适用（账本不入库）。

**2. [Rule 3 - Blocking] 测试夹具漏传必填的 `maxUndoStep`**
- **Found during:** Task 2 后的 `pnpm --filter @motajs/editor-impl typecheck`
- **Issue:** `EditorCore.initialize` 的注入要求 `maxUndoStep` 必填，`createCodeHarness` 只传了 `fs`，`tsc -b` 报 TS2345。
- **Fix:** `createCodeHarness(fs, maxUndoStep = 100)` 并传入。
- **Files modified:** `packages/libs/editor-impl/src/code/__tests__/fixtures.ts`
- **Verification:** typecheck exit 0。
- **Committed in:** `c271634b`（Task 2 提交）。

**3. [Rule 3 - Blocking] `coreBoundaries` 因 react-hooks 包内自环失败（由新 Monaco 懒加载暴露）**
- **Found during:** Task 3 的 `node scripts/verify/coreBoundaries.js`
- **Issue:** `packages/libs/react-hooks/lib/browser/serviceWorker.ts` 从自己的包 barrel `@motajs/react-hooks` 导入 `usePromiseValue`，与 `lib/index.ts` 形成环。新加的 `await import('@motajs/react-monaco-editor')` 让 dependency-cruiser 跟随 `react-monaco-editor → @motajs/react-hooks → lib/index.ts → browser/serviceWorker.ts`，把这个**原本就存在但无人跟随**的环暴露出来。真实树从 0 error 变成 1 error（`no-circular`）。
- **Fix:** 把该导入改为定义模块的直接相对导入 `../core/async`（行为不变）；未改 `.dependencyCruiser.cjs` 的规则来绕过门禁。
- **Files modified:** `packages/libs/react-hooks/lib/browser/serviceWorker.ts`（**计划外文件，1 行**）
- **Verification:** `coreBoundaries` exit 0；`react-hooks` 的 `tsc -b` exit 0。`react-hooks` 自身测试因工作区既有 React 版本错配（react 19.2.3 / react-dom 19.3.0）在加载阶段失败，与本次改动无关。
- **Committed in:** `fb713485`（独立修复提交）

**4. [Rule 1 - Bug] 测试用全局 `document` 触发 PORT-02 `no-restricted-globals`**
- **Found during:** Task 2 的 ESLint 检查
- **Issue:** 断言 test id 唯一性时用了 `document.querySelectorAll`，`no-restricted-globals` 在测试树同样生效，ESLint exit 1。
- **Fix:** 改用 `screen.getAllByTestId(...)`。
- **Files modified:** `packages/libs/editor-impl/src/code/__tests__/codePanel.test.tsx`
- **Verification:** ESLint exit 0（仅剩 fake 的 react-refresh 警告）。
- **Committed in:** `c271634b`（Task 2 提交）。

---

**Total deviations:** 4 auto-fixed（1 测试夹具缺参、1 计划外 1 行自环修复、1 测试查询改写、1 过期账本）
**Impact on plan:** 计划内 10 个文件全部落地；唯一计划外代码改动是 react-hooks 的 1 行自环修复（不改变行为，且是项目「无循环引用」规则要求的）。未新增依赖、未改根 barrel、未改 `.dependencyCruiser.cjs`。

## TDD Gate Compliance

计划 `type: execute`、Task 1 标 `tdd="true"`；`workflow.tdd_mode` 未启用机器门禁，执行器手动走 RED → GREEN：

| Task | RED commit | RED 证据 | GREEN commit | GREEN 结果 |
|------|-----------|----------|--------------|-----------|
| Task 1 | `736a75dd` | `Failed to resolve import "../codePanelType" from "src/code/__tests__/codePanel.test.tsx"`（0 test，1 failed suite） | `c271634b` | 4 / 4 通过 |

RED 的原因是可解释的「待实现模块不存在」，不是断言写错。

## Issues Encountered

- Windows 控制台把中文测试名显示为乱码，不影响测试文件内容与断言；以退出码与用例计数为准。
- `react-hooks` 包自带测试在本次环境中无法启动（React / React DOM 版本错配，加载阶段即失败），已确认与本次 1 行改动无关。

## User Setup Required

None - no external service configuration required。本计划未新增任何依赖。

## 验证结果（逐字）

```text
===== 1) 两个测试文件一起跑 =====
pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/codePanel.test.tsx src/code/__tests__/codePanelType.test.ts

 Test Files  2 passed (2)
      Tests  10 passed (10)
VITEST_EXIT=0

===== 2) typecheck =====
pnpm --filter @motajs/editor-impl typecheck
$ tsc -b
TYPECHECK_EXIT=0

===== 3) coreModuleState =====
node scripts/verify/coreModuleState.js
coreModuleState: 真实树 lint 通过（359 个文件，受限规则 error 级 0 条，受限规则任意级别 0 条）
coreModuleState: 组合根 packages/libs/editor-core/src/core.ts 在真实树上 0 条受限规则消息
coreModuleState: 模块状态门禁可失败（模块级 let / export let / const 容器各被 error 级拦下；Object.freeze 与 as const 结构性豁免）
coreModuleState: PORT-02 门禁可失败（五条被禁全局逐行命中，process.env 与 import.meta.env 各被 error 级拦下）
coreModuleState: 全部断言通过（...）
MODULESTATE_EXIT=0

===== 4) coreImportType =====
node scripts/verify/coreImportType.js
coreImportType: 真实树通过（已扫描 359 个源码文件 ≥ 非空转下界 18，import type 违规 0 条）
coreImportType: 两极性成立（fixture 逐行命中全部 2 条 import type、1 个 clean 用例 0 误报，且已删除）
coreImportType: 全部断言通过（...）
IMPORTTYPE_EXIT=0

===== 5) coreBoundaries =====
node scripts/verify/coreBoundaries.js
coreBoundaries: 真实树 cruise 通过（error 违规 0 条，warn 0 条，共 430 个模块、1454 条依赖）
coreBoundaries: 两个包的包内相对边全部解析回本包内部（370 个模块、843 条相对边）
coreBoundaries: 依赖方向两极性成立（...）
coreBoundaries: 底层不触达真实文件系统两极性成立（...）
coreBoundaries: 全部断言通过（...）
（stderr 仅有 Node DEP0190 DeprecationWarning）
BOUNDARIES_EXIT=0

===== 6) 根 barrel 未被改动 =====
git status --porcelain -- packages/libs/editor-impl/src/index.ts
EMPTY (root barrel untouched)

===== 7) 静态 import 自查 =====
src/code 内对 @motajs/react-monaco-editor 的引用只有：
  codePanel.ts:295  const monacoModule = await import('@motajs/react-monaco-editor');
  types.ts:10       export type ICodeMonacoModule = typeof import('@motajs/react-monaco-editor');
无静态 import。

===== 8) ESLint / Prettier（新文件） =====
pnpm exec eslint <8 个新/改文件>   → EXIT 0（fakeMonaco 仅 3 条 react-refresh 警告）
pnpm exec prettier --check <新文件> → All matched files use Prettier code style! → EXIT 0
```

## Known Stubs

None —— 面板、面板类型、视图均为完整可运行实现。`onSwitchOut` / `onResourceChange` / `onCloseChoice` 等按计划留空，供 Plan 06 填充；它们不是面向用户的占位文案，也不阻止本计划目标达成。

## Threat Flags

None —— 未新增网络端点、认证路径或文件访问。路径、文件名与通知全部经 React 文本节点渲染；未拼绝对路径或 `..`；读取经 `context.requestResource`、写入经 `resource.write` + `context.flushResource`；无模块级可变状态（`coreModuleState` 全绿）。计划中 T-05-04-04（超大文件）保持 accept。

## Next Phase Readiness

- Plan 05 可直接在 `CodePanel` 上补强 `isDirty` / `refreshPendingWrites` / `handleFileOpen` 的语义（骨架已在），并补「删除后按原路径重建」。
- Plan 06 的关闭三态与外部变化只需填 `onRequestClose` / `onDiscard` / `onSwitchOut` / `onResourceChange` 并用现成 `PanelCloseDialog` / `ExternalChangeDialog`。
- Plan 07 的工具栏 / 外观 / 状态块可在现有 `CodePanelView` 上拆分，不必改 `codePanel.ts`。
- Plan 08 可直接用 fake 里已备好的 `monaco.editor.setModelMarkers` / worker / `jsonDefaults`。
- 无阻塞项。

## Self-Check: PASSED

- 10 个计划内文件全部存在，根 `packages/libs/editor-impl/src/index.ts` 未改动。
- 5 个计划提交均存在：`736a75dd`、`c271634b`、`fb713485`、`caf875eb`、`bc082b92`。
- 两个测试文件共 10 例通过；typecheck、`coreModuleState`、`coreImportType`、`coreBoundaries` 均 exit 0。
- 工作树在写 SUMMARY 前干净（除临时验证文件外无遗留）。

---

*Phase: 05-code*
*Completed: 2026-11-11*
