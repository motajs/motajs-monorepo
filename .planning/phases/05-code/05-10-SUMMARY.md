---
phase: 05-code
plan: 10
subsystem: editor-impl-table
tags: [code-panel, injected-source, onsave, undo, table-toolbar, field-external-editor, retire-old-opener]

# Dependency graph
requires:
  - phase: 05-code
    provides: Plan 02 的 ICodePanelOpener / ICodeFragmentOpenRequest / ITableEditorCapabilities.codePanel
  - phase: 05-code
    provides: Plan 09 的注入源保存 / 取消回调与片段标签
provides:
  - src/react/capabilities.ts（只剩 codePanel，旧 ICodeEditorOpener / codeEditor 字段已删除）
  - src/react/types.ts（旧 ICodeEditorOpenRequest 已删除）
  - src/table/tablePanel.ts（openCurrentViewInCodeEditor 走注入源 + onSave 解析写回 + Replace 撤销 + 按 dataPath 重新定位栏）
  - src/shared/schemaForm/components/TableRow.tsx（字段级 Code 走注入源，onSave/onCancel 结算）
  - src/shared/schemaForm/components/TableGrid.tsx（打开回调类型与可用判定改用 codePanel）
  - src/table/__tests__/externalEditor.test.tsx（15 条，含工具栏与字段级两条链路）
  - src/table/__tests__/behaviour.uat.test.tsx（7 条，字段级合法 / 非法值两用例已迁移）
affects:
  - 05-code Plan 11（开发宿主改用 codePanel 注入，删除旧 Provider）
  - 05-code Plan 13（迁移 duplicatePath / panelSync.uat / schemaMode 三份测试）

# Actuals (#2632) —— 与计划的 estimate 配对；同一 estimateTokens 口径（改动 diff 的 chars/4）
actuals:
  tokens: 5680
  tasks: 3
  commits: 4
  plan_head_before: 3364ca3f191f6462acdefb197aa0e95601e5328d

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "一个打开器两种调用方：整份文件（带 language / extension）与字段值（不带，按纯文本高亮）共用 ICodePanelOpener"
    - "保存即重解析：onSave 文本按不可信输入处理，先过 parseTableText 门禁再写回"
    - "写回按数据路径重新定位栏，不闭包捕获栏序号，换表 / 关栏后拒绝而不是写错栏"
    - "撤销登记放在写回之前：Replace 载荷记录旧数据与新数据，一步撤回"

key-files:
  created: []
  modified:
    - packages/libs/editor-impl/src/react/types.ts
    - packages/libs/editor-impl/src/react/capabilities.ts
    - packages/libs/editor-impl/src/react/components/CapabilityProvider.tsx
    - packages/libs/editor-impl/src/table/tablePanel.ts
    - packages/libs/editor-impl/src/table/types.ts
    - packages/libs/editor-impl/src/shared/schemaForm/components/TableGrid.tsx
    - packages/libs/editor-impl/src/shared/schemaForm/components/TableRow.tsx
    - packages/libs/editor-impl/src/table/__tests__/externalEditor.test.tsx
    - packages/libs/editor-impl/src/table/__tests__/behaviour.uat.test.tsx

key-decisions:
  - "表格工具栏请求固定 language='json'、extension='jsonc'；字段级请求不传这两项，避免任意字符串被 JSON 保存门禁误拒"
  - "onSave 内部重新定位栏（findColumnByPath(path, -1)）而不是复用 columnIndex：换表后写错栏比不写更危险"
  - "非法文本与找不到栏都抛错：错误文案由代码面板的「保存失败：{原因}」呈现，不占用表格的提示位"
  - "字段级 Code 用 Promise 包装 onSave/onCancel 两个回调，不改既有 validateValue → applyEdit 提交路径"
  - "CapabilityProvider 只透传 codePanel；旧 codeEditor 字段在同计划内删除，不留兼容层"

requirements-completed: [CODE-01]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "表格工具栏「在代码编辑器中打开」改为新开注入源标签：标题是数据路径、内容是序列化文本、语言 json、扩展名 jsonc；保存后写回、表格显示未保存、撤销一步回到旧数据；非法文本拒绝且不写回不登记撤销；换表后拒绝写回"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/table/__tests__/externalEditor.test.tsx#打开请求携带数据路径、序列化内容与 json / jsonc"
        status: pass
      - kind: unit
        ref: "src/table/__tests__/externalEditor.test.tsx#保存合法文本后写回、标记未保存并可撤销"
        status: pass
      - kind: unit
        ref: "src/table/__tests__/externalEditor.test.tsx#保存非法文本时拒绝且不写回、不登记撤销"
        status: pass
      - kind: unit
        ref: "src/table/__tests__/externalEditor.test.tsx#保存前本栏已换表时拒绝写回且不动其它表"
        status: pass
    human_judgment: false
  - id: D2
    description: "字段级「外部编辑器 = Code」改走注入源：保存回传文本、取消回传 undefined，既有 validateValue / 提交路径与撤销不变；非法值仍落行内拒绝；双击走同一入口"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/table/__tests__/externalEditor.test.tsx#code 字段打开注入源面板并经可撤销路径提交"
        status: pass
      - kind: unit
        ref: "src/table/__tests__/externalEditor.test.tsx#取消字段编辑时字段值不变"
        status: pass
      - kind: unit
        ref: "src/table/__tests__/externalEditor.test.tsx#双击代码字段同样打开面板"
        status: pass
      - kind: unit
        ref: "src/table/__tests__/behaviour.uat.test.tsx#外部编辑器返回非法值时行内拒绝且不写回"
        status: pass
      - kind: unit
        ref: "src/table/__tests__/behaviour.uat.test.tsx#外部编辑器返回合法值时正常提交"
        status: pass
    human_judgment: false
  - id: D3
    description: "未注入 codePanel 时字段「编辑」按钮与工具栏「在代码编辑器中打开」菜单项都禁用；整份文件与字段级共用同一个注入源打开器"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/table/__tests__/externalEditor.test.tsx#能力缺失时「编辑」禁用并提示"
        status: pass
      - kind: unit
        ref: "src/table/__tests__/externalEditor.test.tsx#未注入 codePanel 时工具栏菜单项禁用"
        status: pass
      - kind: unit
        ref: "src/table/__tests__/externalEditor.test.tsx#整份文件打开与字段级代码编辑共用同一个注入源打开器"
        status: pass
    human_judgment: false
  - id: D4
    description: "旧 ICodeEditorOpener / ICodeEditorOpenRequest / ITableEditorCapabilities.codeEditor 从生产源码与本计划迁移的两份测试中零引用；三条结构门禁全绿；typecheck 的报错只落在三份未迁移测试上"
    requirement: CODE-01
    verification:
      - kind: command
        ref: "node scripts/verify/coreBoundaries.js"
        status: pass
      - kind: command
        ref: "node scripts/verify/coreModuleState.js"
        status: pass
      - kind: command
        ref: "node scripts/verify/coreImportType.js"
        status: pass
      - kind: command
        ref: "旧名字扫描（排除 duplicatePath / panelSync.uat / schemaMode）：0 命中"
        status: pass
      - kind: command
        ref: "pnpm --filter @motajs/editor-impl typecheck：error TS 只在三份未迁移测试（已知中间态）"
        status: pass
    human_judgment: false

# Metrics
duration: ~10 min
completed: 2026-11-11
status: complete
---

# Phase 5 Plan 10: 退役旧代码编辑器打开器 Summary

**旧的模态代码编辑器打开器被彻底删除；表格工具栏与字段级「Code」编辑都改为把文本交给注入源代码面板，工具栏保存时重新解析、按数据路径找回原栏、写回并登记一步可撤销的整表替换，非法文本与已换表都会拒绝而不是写错。**

## Performance

- **Duration:** ~10 min
- **Started:** 2026-11-11T07:55Z（首个 RED 运行）
- **Completed:** 2026-11-11T08:05Z
- **Tasks:** 3 / 3
- **Files changed:** 9（全部为修改，无新建）

## Accomplishments

- `TablePanel.openCurrentViewInCodeEditor` 改为 `ICodePanelOpener.open({ title: dataPath, content: serializeTableText(...), language: 'json', extension: 'jsonc', onSave })`；保存回调内重新 `parseTableText`，非 `Conforming` 或不是对象即抛「内容不是合法的 JSON，未写回。」，按 `findColumnByPath(dataPath, -1)` 重新定位栏，找不到抛「表格已关闭，无法写回。」；找到后写 `prefix` / `unsaved`，登记 `TableUndoType.Replace` 并 `applyData`。
- 字段级 `x-editor: Code` 改为用 `capabilities.codePanel` 打开：`onSave` 回传文本、`onCancel` 回传 `undefined`，不传 `language` / `extension`；既有 `validateValue → onChange` 提交路径与撤销未变。
- `TableGrid` 的 `TableGridOpenCodeHandler` 改为 `(opener: ICodePanelOpener) => void`，`codeButtonEnabled` 改判 `capabilities.codePanel !== undefined`；`ITableEditableProps.onOpenInCodeEditor` 同步换类型。
- `CapabilityProvider` 只合成 `codePanel`；`ICodeEditorOpener`、`ICodeEditorOpenRequest`、`ITableEditorCapabilities.codeEditor` 全部删除，无兼容层。
- 本计划迁移 `externalEditor`（15 条）与 `behaviour.uat`（7 条）两份测试；`behaviour.uat` 全量 7/7，`externalEditor` 全量 15/15。

## Task Commits

1. **Task 1：表格工具栏经注入源写回** — `086893f4`（feat）
2. **Task 2：字段级 Code 改走注入源** — `321d9790`（feat）
3. **Task 3：删除旧接口与门禁** — `5e65412b`（refactor）
4. **补充：未注入 codePanel 时菜单项禁用断言** — `0774328b`（test）

_注：第 4 条是本计划范围内的补测（见 Deviations 第 2 条）。_

## Files Created/Modified

- `packages/libs/editor-impl/src/react/types.ts` — 删除 `ICodeEditorOpenRequest`。
- `packages/libs/editor-impl/src/react/capabilities.ts` — 删除 `ICodeEditorOpener` 与其 import；删除 `ITableEditorCapabilities.codeEditor`。
- `packages/libs/editor-impl/src/react/components/CapabilityProvider.tsx` — 只透传 `codePanel`。
- `packages/libs/editor-impl/src/table/tablePanel.ts` — 工具栏打开改注入源；`onSave` 重解析 + 按 dataPath 重定位 + Replace 撤销。
- `packages/libs/editor-impl/src/table/types.ts` — `onOpenInCodeEditor` 参数类型换成 `ICodePanelOpener`。
- `packages/libs/editor-impl/src/shared/schemaForm/components/TableGrid.tsx` — 回调类型、可用判定、打开器来源都换成 `codePanel`。
- `packages/libs/editor-impl/src/shared/schemaForm/components/TableRow.tsx` — 字段级 Code 分支用注入源打开器，`isExternalEditorAvailable` 改判 `codePanel`。
- `packages/libs/editor-impl/src/table/__tests__/externalEditor.test.tsx` — 迁移并新增：请求形状、写回 + 撤销、非法文本、换表定位、取消、共用打开器、菜单项禁用。
- `packages/libs/editor-impl/src/table/__tests__/behaviour.uat.test.tsx` — 两处假打开器改成「捕获请求 + 调用 onSave」。

## Decisions Made

- **工具栏固定 `json` / `jsonc`，字段级不传**：表格内容是 JSON 文本，需要 JSON 高亮与保存门禁；字段值可能是任意字符串，套 JSON 门禁会把合法值误拒。
- **`onSave` 不闭包捕获栏序号**：换表或关栏后按 `dataPath` 找不到原栏就抛错，绝不把内容写到同面板的别的表（RESEARCH Pitfall 12 / T-05-10-02）。
- **错误经抛出交给代码面板显示**：非法文本与找不到栏都不占用表格提示位，语义是「这次保存失败」而不是「表格出错」。
- **字段级用 Promise 包装两个回调**：不引入新的模态状态，`onCancel` 结算为 `undefined` 让既有「取消就不提交」分支原样成立。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `externalEditor.test.tsx` 的迁移拆到 Task 1 / Task 2 两次提交**
- **Found during:** Task 1 编写测试时
- **Issue:** 计划把该文件的迁移写在 Task 1，但文件里同时有「表格工具栏」和「字段级 Code」两类用例。Task 1 只改 `tablePanel.ts`，字段级仍走旧打开器；若一次迁完，Task 1 的 `vitest run externalEditor` 必红，而 Task 2 的验证命令只跑 `behaviour.uat`，中间提交无法自证。
- **Fix:** Task 1 只迁「工具栏」相关用例并新增 4 条；字段级用例（含 `material` 消歧、双击、取消、共用打开器）移到 Task 2 与生产改动同一提交。文件本身在计划的 `files_modified` 内。
- **Files modified:** `src/table/__tests__/externalEditor.test.tsx`、`src/table/__tests__/behaviour.uat.test.tsx`
- **Verification:** Task 1 提交后 `externalEditor` 13/13；Task 2 提交后两份合计 21/21；最终 22/22。
- **Committed in:** `086893f4`、`321d9790`

**2. [Rule 2 - Missing Critical] 补一条「未注入 codePanel 时工具栏菜单项禁用」断言**
- **Found during:** Task 3 复核验收判据时
- **Issue:** Task 2 的判据要求「未注入能力时按钮 / 菜单项禁用」，但菜单项那条断言原本只存在于 `schemaMode.test.tsx`（05-13 才迁移），本计划迁移的两份测试只覆盖了字段按钮。
- **Fix:** 在 `externalEditor.test.tsx` 的工具栏块补一条：`{}` 能力包下 `table-open-code` 所在 `role="menuitem"` 的 `aria-disabled` 为 `"true"`。
- **Files modified:** `src/table/__tests__/externalEditor.test.tsx`
- **Verification:** `externalEditor` 15/15 通过；旧名字扫描仍 0 命中。
- **Committed in:** `0774328b`

---

**Total deviations:** 2 auto-fixed（1 属提交装配，1 属补足判据覆盖）
**Impact on plan:** 只动计划 `files_modified` 里的 9 个文件，没有碰 `packages/apps/editor-dev/**`，也没有迁 `duplicatePath` / `panelSync.uat` / `schemaMode`。行为与计划一致。

## RED / GREEN 证据

| 任务 | RED 证据 | GREEN 证据 | 提交 |
|------|----------|------------|------|
| Task 1 | 首跑 `externalEditor`：13 条中 4 条失败，报 `TypeError: Cannot read properties of undefined (reading 'indexOf')`（旧实现把注入源 `open()` 的 `undefined` 当返回文本去解析），说明写回路径仍是旧的「返回值」模型 | 13/13 通过 | `086893f4` |
| Task 2 | 首跑两份共 21 条中 6 条失败：`behaviour.uat` 2 条报 `Cannot read properties of undefined (reading 'onSave')`、`externalEditor` 4 条报请求列表为空 / `onCancel` 不存在，证明字段级仍走旧 `codeEditor` | 21/21 通过 | `321d9790` |
| Task 3 | 删除接口后 `typecheck` 立即变红，报错只落在三份未迁移测试（见下方验证证据） | 两份迁移测试 22/22、扫描 0 命中、三条门禁 exit 0 | `5e65412b`、`0774328b` |

## 验证证据（逐条，原样；PowerShell 直出中文会乱码，只影响显示）

### 1) `pnpm --filter @motajs/editor-impl exec vitest run src/table/__tests__/externalEditor.test.tsx`

```text
 Test Files  1 passed (1)
      Tests  15 passed (15)
EXIT=0
```

### 2) `pnpm --filter @motajs/editor-impl exec vitest run src/table/__tests__/behaviour.uat.test.tsx`

```text
 Test Files  1 passed (1)
      Tests  7 passed (7)
EXIT=0
```

### 3) `pnpm --filter @motajs/editor-impl typecheck`（预期中间态：整体非零，但报错只限三份未迁移测试）

```text
$ tsc -b
src/table/__tests__/duplicatePath.test.tsx(6,10): error TS2305: Module '"../../react"' has no exported member 'ICodeEditorOpener'.
src/table/__tests__/panelSync.uat.test.tsx(6,10): error TS2305: Module '"../../react"' has no exported member 'ICodeEditorOpener'.
src/table/__tests__/schemaMode.test.tsx(6,10): error TS2724: '"../../react"' has no exported member named 'ICodeEditorOpenRequest'. Did you mean 'IEventEditorOpenRequest'?
src/table/__tests__/schemaMode.test.tsx(267,38): error TS2353: Object literal may only specify known properties, and 'codeEditor' does not exist in type 'ITableEditorCapabilities'.
src/table/__tests__/schemaMode.test.tsx(299,38): error TS2353: Object literal may only specify known properties, and 'codeEditor' does not exist in type 'ITableEditorCapabilities'.
src/table/__tests__/schemaMode.test.tsx(329,38): error TS2353: Object literal may only specify known properties, and 'codeEditor' does not exist in type 'ITableEditorCapabilities'.
[ELIFECYCLE] Command failed with exit code 1.
EXIT=1
---- stray error TS (outside the three files) ----
none
STRAY_COUNT=0
```

即：6 条 `error TS` 全部落在 `duplicatePath.test.tsx` / `panelSync.uat.test.tsx` / `schemaMode.test.tsx`，其它文件 0 条。这与计划声明的中间态一致，由 05-13 清除。

### 4) 旧名字扫描（`packages/libs/editor-impl/src`，排除上述三份测试）

```text
node -e "... /\bICodeEditorOpener\b|\bICodeEditorOpenRequest\b|\bcodeEditor\b/ ..."
old opener references: 0
SCAN_EXIT=0
```

### 5) `node scripts/verify/coreBoundaries.js`

```text
coreBoundaries: 真实树 cruise 通过（Error 违规 0 条、warn 0 条，共 444 个模块、1539 条依赖）…
coreBoundaries: 全部断言通过（真实树 0 违规、能力互斥与底层→实现方向各被拦、底层不触达真实文件系统两极性、PKG-03 负极性 TS2307、两包 manifest 与 editor→impl 边方向正确）
EXIT=0
```

（stderr 只有 Node `DEP0190` DeprecationWarning，与 Plan 09 相同。）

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

### 8) Prettier / ESLint（本计划 9 个文件）

```text
pnpm exec prettier --check <9 个文件>  → All matched files use Prettier code style!
pnpm exec eslint <9 个 ts/tsx 文件>    → 0 errors（tablePanel 与 CapabilityProvider 的 react-hooks / react-refresh 警告为改动前已存在）
```

## Issues Encountered

- jsdom 下打开 antd 下拉 / 弹窗仍会打印 `Not implemented: window.getComputedStyle(elt, pseudoElt)` 噪声；与 Plan 06–09 一致，不影响断言。
- PowerShell 直出中文测试名与门禁文案会乱码，只影响显示。
- `pnpm` CLI 在 PowerShell 5.1 下会把子进程 stderr 包成 `NativeCommandError` 噪声前缀；上述 `EXIT` 均为真实退出码。

## Known Stubs

None — 本计划没有留下占位实现。

## Threat Flags

None — 未新增网络 / 文件访问。威胁面按计划收口：

| Threat ID | 处置证据 |
|-----------|----------|
| T-05-10-01（onSave 写回被篡改） | `onSave` 内重新 `parseTableText`，非 `Conforming` 或非对象直接抛错，不写资源；测试「保存非法文本时拒绝且不写回、不登记撤销」覆盖 |
| T-05-10-02（捕获栏序号导致写错栏） | `findColumnByPath(dataPath, -1)` 重新定位，找不到抛错；测试「保存前本栏已换表时拒绝写回且不动其它表」覆盖 |
| T-05-10-03（旧接口残留） | 三个旧名字已删除；扫描 0 命中；`coreBoundaries` 保持方向 |
| T-05-10-04（字段值 / 文档内容泄露） | 打开器只把调用方给的文本交给注入源；`onSave` 结果经既有 `validateValue`，不 eval |

## Next Phase Readiness

- Plan 11 可把 `CapabilityProvider` 的 `capabilities.codePanel` 指向 `createCodePanelOpener`，并删除 `devCodeEditor.tsx` / `DevCodeEditorProvider` 与 `dev-code-editor*` test id；`editor-dev typecheck` 目前预期为红，由 Plan 11 Task 1 修复。
- Plan 13 只需按同一形状迁移 `duplicatePath.test.tsx` / `panelSync.uat.test.tsx` / `schemaMode.test.tsx`（捕获请求 → 测试里调用 `onSave` / `onCancel`），然后全量 `src/table` 应变绿；typecheck 的三条报错随之消失。
- 本计划没有改 `STATE.md` / `ROADMAP.md`（按编排器要求由其自行写入）。

---

*Phase: 05-code*
*Completed: 2026-11-11*

## Self-Check: PASSED

- 9 个计划文件都在磁盘上（`git diff --numstat 3364ca3f..HEAD` 全部命中）。
- 4 个提交都在 `git log` 中：`086893f4`、`321d9790`、`5e65412b`、`0774328b`；`git rev-list --count 3364ca3f..HEAD` = 4。
- 验证证据：`externalEditor` 15/15、`behaviour.uat` 7/7、旧名字扫描 0 命中、三条结构门禁 exit 0、typecheck 的 6 条 `error TS` 全在三份未迁移测试。
- 未改动 `packages/apps/editor-dev/**`、`duplicatePath.test.tsx`、`panelSync.uat.test.tsx`、`schemaMode.test.tsx`。
