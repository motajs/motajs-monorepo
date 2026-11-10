---
phase: 05-code
plan: 02
subsystem: editor-impl-code
tags: [types, constants, workspace-dependency, monaco, contract]

# Dependency graph
requires:
  - phase: 05-code
    provides: Plan 01 已确认的命名登记（INTERFACE-NAME.md）
  - phase: 04.4.1
    provides: editor-core / editor-impl 的分包结构、PanelCloseChoice 与 IFileEntry
provides:
  - src/react 的注入源请求与打开器接缝（ICodeFragmentOpenRequest / ICodePanelOpener / ITableEditorCapabilities.codePanel）
  - src/code 的域类型、常量与 ./code 子路径桶
  - editor-impl 对 @motajs/react-monaco-editor 的 workspace 依赖
affects:
  - 05-code Plan 03–09（实现计划只填函数体 / 组件体，不再改契约）
  - 05-code Plan 10（删除旧 ICodeEditorOpener / ICodeEditorOpenRequest / codeEditor）

# Actuals (#2632) —— 与计划的 estimate 配对，用于校准后续估算
actuals:
  tokens: 1794
  tasks: 3
  commits: 3
  plan_head_before: eaa2ec1d9fd3c272870637e595dc2ba36abdac4c

# Tech tracking
tech-stack:
  added:
    - "@motajs/react-monaco-editor（workspace:*，仅工作区包，不经 registry）"
  patterns:
    - "先声明契约、后填实现：后续计划不改接口"
    - "Monaco 只以 typeof import() 类型出现，不建立运行时边"
    - "模块级常量用 Object.freeze 满足 coreModuleState 门禁"

key-files:
  created:
    - packages/libs/editor-impl/src/code/types.ts
    - packages/libs/editor-impl/src/code/constants.ts
    - packages/libs/editor-impl/src/code/index.ts
  modified:
    - packages/libs/editor-impl/package.json
    - pnpm-lock.yaml
    - packages/libs/editor-impl/src/react/types.ts
    - packages/libs/editor-impl/src/react/capabilities.ts
    - packages/libs/editor-impl/src/global.d.ts

key-decisions:
  - "ICodeMonacoModule 写成 typeof import('@motajs/react-monaco-editor')，不产生静态 import 与运行时边"
  - "旧 ICodeEditorOpener / ICodeEditorOpenRequest / ITableEditorCapabilities.codeEditor 原样保留，Plan 10 才删除"
  - "新增 *?worker / *?url 环境声明到 global.d.ts，让 tsc 能类型检查 Monaco 包源码里的 Vite 导入"
  - "安装只加 workspace 依赖；不新增任何 registry 版本，lockfile 仅手工补 3 行 importer 条目"
  - "coreBoundaries 的既有跨包测试边不在本计划修，登记到 deferred-items.md"

patterns-established:
  - "契约文件零行为：只有 interface / type / const enum / Object.freeze 常量"
  - "跨包接缝放 src/react，src/code 只消费不反向提供"

requirements-completed: [CODE-01]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "editor-impl 以 workspace 依赖声明并链接 @motajs/react-monaco-editor"
    requirement: CODE-01
    verification:
      - kind: automated
        ref: "node -e \"fs.existsSync('packages/libs/editor-impl/node_modules/@motajs/react-monaco-editor')\""
        status: pass
    human_judgment: false
  - id: D2
    description: "src/react 声明注入源请求与打开器接缝，且旧接口保留"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "pnpm --filter @motajs/editor-impl typecheck"
        status: pass
    human_judgment: false
  - id: D3
    description: "src/code 声明域类型、常量与 ./code 桶，零行为零 UI"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "pnpm --filter @motajs/editor-impl typecheck"
        status: pass
      - kind: automated
        ref: "node scripts/verify/coreModuleState.js"
        status: pass
      - kind: automated
        ref: "node scripts/verify/coreImportType.js"
        status: pass
    human_judgment: false

# Metrics
duration: "未计时"
completed: 2026-11-10
status: complete
---

# Phase 5 Plan 02: 接口与常量（只声明，零行为） Summary

**把代码面板后续要用的全部接口、枚举与常量先钉死：注入源请求与打开器留在 `src/react`，代码面板的域类型与常量落在新的 `src/code`，并给 `editor-impl` 补上 `@motajs/react-monaco-editor` 的 workspace 依赖；全程零行为、零 UI、零类实现。**

## Performance

- **Duration:** 未计时（执行器连续跑完 3 个任务）
- **Started:** 2026-11-10
- **Completed:** 2026-11-10
- **Tasks:** 3 / 3
- **Files modified:** 8（5 改 + 3 新建；计划列了 7 个，多出的 `global.d.ts` 是阻塞修复，见偏差）

## Accomplishments

- `packages/libs/editor-impl/package.json` 与 `pnpm-lock.yaml` 增加唯一一条工作区依赖 `@motajs/react-monaco-editor: workspace:*`，`node_modules` 软链可用；`monaco-editor` 的 peer / dev 声明未动。
- `src/react/types.ts` 增加 `ICodeFragmentWrapper`、`CodeFragmentSaveHandler`、`CodeFragmentCancelHandler`、`ICodeFragmentOpenRequest`；`src/react/capabilities.ts` 增加 `ICodePanelOpener` 与 `ITableEditorCapabilities.codePanel?`，旧 `ICodeEditorOpener` / `codeEditor` 原样保留。
- 新建 `src/code/types.ts`（`CodePanelStatus` / `CodePanelMode` / `ICodePanelTarget` / `ICodeCloseDialogState` / `ICodePendingConflict` / `ICodeEditorCapabilities` / `ICodePanelViewState` / 四个组件 props）、`src/code/constants.ts`（类型 id、显示名、默认扩展名与语言映射、marker owner、字号范围）、`src/code/index.ts`（只转发 types 与 constants）。
- 四条门禁里三条全绿（typecheck / coreModuleState / coreImportType），第四条 `coreBoundaries` 只报一条**既有**跨包测试边（与本计划无关，见 Issues）。

## Task Commits

1. **Task 1: 声明 workspace 依赖并安装链接** — `a2f83af5`（chore）
2. **Task 2: 声明 src/react 的片段请求与打开器接缝** — `2e26052f`（feat）
3. **Task 3: 声明 src/code 域类型、常量与桶** — `0960e87d`（feat；含阻塞修复 `global.d.ts`）

**Plan metadata:** 本次 SUMMARY 提交（`docs(05-02): complete ...`）。

## Files Created/Modified

- `packages/libs/editor-impl/package.json` —— `dependencies` 增加 `@motajs/react-monaco-editor: workspace:*`。
- `pnpm-lock.yaml` —— 只在 `packages/libs/editor-impl` importer 下补 3 行（specifier + link），无 registry 版本变化。
- `packages/libs/editor-impl/src/react/types.ts` —— 注入源请求、包裹文本与两个回调类型。
- `packages/libs/editor-impl/src/react/capabilities.ts` —— `ICodePanelOpener` 与 `codePanel?`；旧接口保留。
- `packages/libs/editor-impl/src/code/types.ts` —— 代码面板域类型、两个数字枚举、视图状态与四个 props 接口。
- `packages/libs/editor-impl/src/code/constants.ts` —— 8 个不可变常量，两个表用 `Object.freeze`。
- `packages/libs/editor-impl/src/code/index.ts` —— `./code` 桶，只有 `export * from './types'` 与 `'./constants'`。
- `packages/libs/editor-impl/src/global.d.ts` —— 补 `*?worker` / `*?url` 两条环境声明（阻塞修复）。

## Decisions Made

- `ICodeMonacoModule` 用 `typeof import('@motajs/react-monaco-editor')`（类型别名），避免 `import type` 与运行时边。
- 旧打开器三件套不在本计划删除：保证 Plan 02 结束时 `tsc` 仍绿，删除留给 Plan 10。
- 属性接口的回调统一用方法签名、数据字段统一 `readonly`；两个表用 `Object.freeze` 直接满足模块级可变容器门禁。
- `src/code` 只 `export *` 同层的 `types` 与 `constants`，不做跨目录深转发。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] 首次 `pnpm install` 重写了大量无关 lockfile 条目**
- **Found during:** Task 1
- **Issue:** 本地 pnpm 12.14 与生成 lockfile 的版本不一致，`pnpm install` 把 `lightningcss`、若干 peer 后缀等非本计划内容一并改写（48 增 / 300 删）。
- **Fix:** `git checkout -- pnpm-lock.yaml` 还原后，只在 `packages/libs/editor-impl` importer 下手工补 3 行工作区依赖；随后 `pnpm install --frozen-lockfile` 确认“Lockfile is up to date”。
- **Files modified:** `pnpm-lock.yaml`（最终 diff：3 insertions / 0 deletions）
- **Verification:** `git diff --stat -- pnpm-lock.yaml` → `1 file changed, 3 insertions(+)`
- **Committed in:** `a2f83af5`

**2. [Rule 3 - Blocking] `typeof import('@motajs/react-monaco-editor')` 触发 Monaco 包源码的 Vite 导入报错**
- **Found during:** Task 3（首次 typecheck）
- **Issue:** 该包 `exports` 指向 `.ts` 源码，类型解析会跟进 `setup.ts` 的 `?worker` / `?url` 导入；`editor-impl` 的 tsconfig 没有 Vite 环境声明，`tsc -b` 报 4 个 `TS2307`。
- **Fix:** 在既有 `src/global.d.ts` 补 `declare module '*?worker'` 与 `declare module '*?url'`（与 `@motajs/react-monaco-editor` 自带的 `vite-env.d.ts` 同义），不改 tsconfig、不引入全局 `vite/client`。
- **Files modified:** `packages/libs/editor-impl/src/global.d.ts`
- **Verification:** `pnpm --filter @motajs/editor-impl typecheck` → exit 0
- **Committed in:** `0960e87d`

**3. [Rule 3 - Blocking] 计划提交账本文件是过期值**
- **Found during:** Task 1 开始
- **Issue:** `.git/gsd-plan-head-before-05-02` 已存在且指向更早的提交，会让最终提交计数失真。
- **Fix:** 重置为计划开始前的 HEAD `eaa2ec1d`（与 05-01 的处理一致）。
- **Files modified:** 仅 `.git/` 内部账本，不入库
- **Verification:** `git rev-list --count eaa2ec1d..HEAD` → `3`

---

**Total deviations:** 3 auto-fixed（全部 Rule 3 - Blocking）
**Impact on plan:** 均为主流程阻塞的最小修复；无行为、无 UI、无新对外契约，超出计划文件清单的只有 `global.d.ts` 两条环境声明。

## Issues Encountered

- **`node scripts/verify/coreBoundaries.js` 仍以 exit 1 结束（既有问题，非本计划引入）。** 唯一报错：
  ```text
  coreBoundaries: 包内相对边解析到本包之外：packages/libs/editor-impl/src/__tests__/globalStyles.test.ts → ../../../../apps/editor-dev/src/main.tsx?raw（解析为 packages/apps/editor-dev/src/main.tsx）
  ```
  该测试在 `e7cec268 fix(04.4.1-16)` 引入，用于读取开发宿主入口源码；04.4.1 各 SUMMARY 均未运行过 `coreBoundaries`。本计划未改该测试、未改门禁配置，按 scope boundary 只登记不修，详见 `.planning/phases/05-code/deferred-items.md`。真实树 cruise 本身是 0 个 error / 0 个 warn（381 模块、1370 依赖）。

## 验证结果（逐字）

```text
===== 1) typecheck =====
$ tsc -b
TYPECHECK_EXIT=0
===== 2) coreModuleState =====
coreModuleState: 真实树 lint 通过（345 个文件，受限规则 error 级 0 条，受限规则任意级别 0 条）
coreModuleState: 组合根 packages/libs/editor-core/src/core.ts 在真实树上 0 条受限规则消息
coreModuleState: 模块状态门禁可失败（模块级 let / export let / const 容器各被 error 级拦下；Object.freeze 与 as const 结构性豁免）
coreModuleState: PORT-02 门禁可失败（五条被禁全局逐行命中，process.env 与 import.meta.env 各被 error 级拦下）
coreModuleState: packages/libs/editor-core/src/core.ts 与 packages/libs/editor-core/src/__tests__/core.test.ts、packages/libs/editor-core/src/resource/__tests__/contentCache.test.ts 的解析后配置只保留 PORT-02 规则，module-state 选择器被正确豁免
coreModuleState: 全部断言通过（真实树 0 条 error 级受限规则、模块级 let/export let/const 容器各被拦下、Object.freeze 与 as const 结构性豁免、五条被禁全局逐行命中、process.env 与 import.meta.env 各被拦下、core.ts、src/__tests__/** 与新增测试树的 module-state 豁免与 PORT-02 覆盖面均成立）
MODULESTATE_EXIT=0
===== 3) coreImportType =====
coreImportType: 真实树通过（已扫描 345 个源码文件 ≥ 非空转下界 18，import type 违规 0 条）
coreImportType: 两极性成立（fixture 逐行命中全部 2 条 import type、1 个 clean 用例 0 误报，且已删除）
coreImportType: 全部断言通过（真实树扫描 345 个源码文件、0 条 import type；两极性 fixture 逐行命中 2 条 import type、1 个 clean 用例 0 误报并已删除）
IMPORTTYPE_EXIT=0
===== 4) coreBoundaries =====
coreBoundaries: 真实树 cruise 通过（error 违规 0 条，warn 0 条，共 381 个模块、1370 条依赖）
coreBoundaries: 两个包的包内相对边全部解析回本包内部（355 个模块、820 条相对边）
coreBoundaries: 依赖方向两极性成立（合成 fixture 被 editor-core-must-not-import-editor-impl 以 error 级命中；真实树 0 违规）
coreBoundaries: 底层不触达真实文件系统两极性成立（真实树 58 个文件 0 命中；合成 node:fs fixture 被拦下并已删除）
coreBoundaries: 包内相对边解析到本包之外：packages/libs/editor-impl/src/__tests__/globalStyles.test.ts → ../../../../apps/editor-dev/src/main.tsx?raw（解析为 packages/apps/editor-dev/src/main.tsx）
BOUNDARIES_EXIT=1
===== 5) workspace link =====
LINK_EXIT=0
```

## 安装与 lockfile 说明

- **是否联网：** 未设置任何代理（遵循用户 override）；`pnpm install` 与 `pnpm install --frozen-lockfile` 均报告 `downloaded 0`，只使用本地 store 与工作区包，未从 registry 拉取新包。
- **`pnpm-lock.yaml` 最终变化：** 只有 `packages/libs/editor-impl` importer 下的 3 行：
  ```yaml
        '@motajs/react-monaco-editor':
          specifier: workspace:*
          version: link:../react-monaco-editor
  ```
- **没有变化：** `monaco-editor` 仍是 `peerDependencies` + `devDependencies` 的 `catalog:default`；没有新增任何 registry 版本。

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 03 起可以直接写纯函数实现（语言映射 / 片段诊断裁剪 / JSON 门禁），不需要再改任何接口。
- `src/code` 已可被 `./code` 子路径导入；`react` → `code` 的单向依赖已钉死。
- 唯一遗留是既有的 `coreBoundaries` 跨包测试边，已在 `deferred-items.md` 登记；它不阻塞 Plan 03 的实现。

## Self-Check: PASSED

- 3 个新文件均存在：`src/code/types.ts`、`src/code/constants.ts`、`src/code/index.ts`。
- 3 个任务提交均存在：`a2f83af5`、`2e26052f`、`0960e87d`。
- `pnpm --filter @motajs/editor-impl typecheck`、`coreModuleState`、`coreImportType` 与 workspace link 检查均 exit 0。
- `coreBoundaries` exit 1，原因是既有跨包测试边，已按 scope boundary 记录、未修改无关文件。

---
*Phase: 05-code*
*Completed: 2026-11-10*
