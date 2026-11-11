---
phase: 05-code
plan: 11
subsystem: editor-dev
tags: [dev-host, code-panel, injected-source, fragment-splice, retire-old-provider, e2e]

# Dependency graph
requires:
  - phase: 05-code
    provides: Plan 09 的注入源打开 / 保存 / 取消回调与片段标签
  - phase: 05-code
    provides: Plan 10 的 ICodePanelOpener 接缝与旧 ICodeEditorOpener 删除
provides:
  - packages/apps/editor-dev/src/demo/codeDemo.ts（演示文件常量 / seedCodeDemo / createCodePanelOpener / registerCodeDemo）
  - packages/apps/editor-dev/src/main.tsx（render 前注册代码面板、seed 演示文件、注入 codePanel、删除旧 Provider）
  - packages/apps/editor-dev/src/__tests__/fakeMonaco.tsx（editor-dev 侧 Monaco 替身）
  - packages/apps/editor-dev/src/__tests__/devHostCodeEditor.test.tsx（8 条端到端断言）
  - packages/apps/editor-dev/src/__tests__/devHostAsset.test.tsx（改由能力 Provider 注入 codePanel）
  - "packages/apps/editor-dev/package.json + pnpm-lock.yaml（@motajs/react-monaco-editor workspace 依赖）"
affects:
  - 05-code Plan 12（05-UAT 九步人工验收可在开发宿主里执行）

# Actuals (#2632) —— 与计划的 estimate 配对；同一 estimateTokens 口径（改动 diff 的 chars/4）
actuals:
  tokens: 11619
  tasks: 3
  commits: 3
  plan_head_before: 0eda4a16b5f1e985d4fe87b6abf800640e852bd6

# Tech tracking
tech-stack:
  added:
    - "@motajs/react-monaco-editor（workspace:*，仅加入 editor-dev devDependencies，供测试 vi.mock 解析模块 id）"
  patterns:
    - "演示内容全部以字符串常量 seed 进内存文件系统，不往 src/ 放真实 .ts 演示模块"
    - "注入源打开器只开空白标签 + openPanelInTab(tab, 'code', { fragment })，不传路径去重键，保证每次都是新标签"
    - "片段菜单保存时按当前整份文件重新定位块边界，只替换目标片段；找不到声明直接抛错、不写盘"
    - "开发宿主把 codePanel 打开器同时交给能力包与演示菜单，表格与菜单共用同一条注入源接缝"

key-files:
  created:
    - packages/apps/editor-dev/src/demo/codeDemo.ts
    - packages/apps/editor-dev/src/__tests__/fakeMonaco.tsx
  modified:
    - packages/apps/editor-dev/package.json
    - pnpm-lock.yaml
    - packages/apps/editor-dev/src/main.tsx
    - packages/apps/editor-dev/src/__tests__/devHostCodeEditor.test.tsx
    - packages/apps/editor-dev/src/__tests__/devHostAsset.test.tsx
  deleted:
    - packages/apps/editor-dev/src/demo/devCodeEditor.tsx

key-decisions:
  - "打开器的 title 用片段名（item200 / item201）而不是菜单标题：标签页更短，菜单标题只负责菜单本身的可读性"
  - "片段拼回按「export const <名> 到随后的换行 };」定位，不用写死的常量覆盖整份文件；定位失败抛错，绝不写盘"
  - "演示视图 / JSONC 正文常量不导出，避免 INTERFACE-NAME 之外新增公开符号；测试只按路径与可见内容断言"
  - "devHostAsset 迁移保留 AssetCapabilityProvider 两层结构，只把旧 Provider 子节点换成探针，能力包追加 codePanel"
  - "锁文件只手工加入 3 行 workspace link；离线安装产生的无关裁剪（lightningcss / @typescript-eslint 可选包）已回退"

requirements-completed: [CODE-01]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "开发宿主在 render 之前注册代码面板类型；空白标签打开时出现 code-panel / code-empty / code-browser"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/__tests__/devHostCodeEditor.test.tsx#空白标签打开代码面板显示空状态与文件浏览器"
        status: pass
      - kind: unit
        ref: "src/__tests__/devHostCodeEditor.test.tsx#组合根注册代码面板并注入 codePanel 能力"
        status: pass
    human_judgment: false
  - id: D2
    description: "演示文件覆盖 .ts（两个片段 + 标记行）、.tsx（JSX）、.jsonc（注释 + 尾逗号），全部经内存文件系统 seed"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/__tests__/devHostCodeEditor.test.tsx#带路径打开演示文件时路径与初值都正确"
        status: pass
      - kind: unit
        ref: "src/__tests__/devHostCodeEditor.test.tsx#切换到 tsx 演示文件再切回都读到正确内容"
        status: pass
      - kind: unit
        ref: "src/__tests__/devHostCodeEditor.test.tsx#脏状态下切换文件被拒绝，保存后可以切换"
        status: pass
    human_judgment: false
  - id: D3
    description: "文件源：打开 → 编辑 → 保存 → 磁盘读回；脏时切文件被 D-25 文案拒绝，保存后可切"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/__tests__/devHostCodeEditor.test.tsx#打开演示文件、编辑并保存后磁盘读回新文本"
        status: pass
      - kind: unit
        ref: "src/__tests__/devHostCodeEditor.test.tsx#脏状态下切换文件被拒绝，保存后可以切换"
        status: pass
    human_judgment: false
  - id: D4
    description: "表格「在代码编辑器中打开」在开发宿主里真实可用：新开片段标签、保存写回表格、手动保存后磁盘读回"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/__tests__/devHostCodeEditor.test.tsx#表格工具栏在代码编辑器中打开并在保存后写回"
        status: pass
    human_judgment: false
  - id: D5
    description: "片段菜单把新片段按原位置拼回：另一片段与标记行逐字不变；旧 Provider / 旧 test id 全部退役"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/__tests__/devHostCodeEditor.test.tsx#片段菜单保存后把新片段按原位置拼回"
        status: pass
      - kind: unit
        ref: "src/__tests__/devHostCodeEditor.test.tsx#旧 dev-code-editor test id 不再出现"
        status: pass
    human_judgment: false
  - id: D6
    description: "三条 CODE-01 判据在浏览器里的手动验收（由 05-UAT 九步清单执行）"
    requirement: CODE-01
    rationale: "人工验收依赖真实浏览器与 Monaco，自动化测试只证明接线与数据流；留待 Plan 12 的 05-UAT 手工确认"
    human_judgment: true
  - id: D7
    description: "结构门禁与类型检查全部通过"
    requirement: CODE-01
    verification:
      - kind: command
        ref: "pnpm --filter @motajs/editor-dev typecheck"
        status: pass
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
duration: ~28 min
completed: 2026-11-11
status: complete
---

# Phase 5 Plan 11: 开发宿主接入代码面板 Summary

**代码面板真正接进了开发宿主：启动时就把演示文件写进内存文件系统，在渲染前注册「代码编辑器」面板类型并注入打开器；浏览器里能打开、编辑、保存、切换文件，也能从表格和两个片段菜单打开注入源，保存时把片段按原位置拼回整份文件。**

## Performance

- **Duration:** ~28 min
- **Started:** 2026-11-11T16:26+08:00
- **Completed:** 2026-11-11T16:54+08:00
- **Tasks:** 3 / 3
- **Files changed:** 8（2 新建 + 5 修改 + 1 删除）
- **Commits:** 3

## Accomplishments

- `editor-dev` 增加 `@motajs/react-monaco-editor: workspace:*` 开发依赖，测试里的 `vi.mock('@motajs/react-monaco-editor', …)` 能从测试文件所在包解析到模块 id。
- 新增 `codeDemo.ts`：`ICodeDemoFile` / `CODE_DEMO_FILES` / `CODE_DEMO_ITEM_PATH` / `CODE_DEMO_ITEM_200` / `CODE_DEMO_ITEM_201` / `CODE_DEMO_ITEM_TEXT` / `CODE_DEMO_VIEW_PATH` / `CODE_DEMO_JSONC_PATH` / `seedCodeDemo` / `createCodePanelOpener` / `registerCodeDemo` 与四个菜单常量。
- 演示文件覆盖三种形态：`src/content/item.ts`（两个并列片段 + `// --- SYSTEM ITEM … --- //` 标记行）、`src/client/exampleView.tsx`（JSX）、`src/content/item.jsonc`（注释 + 尾逗号）。
- `main.tsx`：`seedCodeDemo(backend)`、`registerPanelType(createCodePanelType({}))` 均在 `render()` 之前；渲染根改为 `AssetCapabilityProvider` 直接包 `core.shellSystem.render()`，能力包新增 `codePanel`；`registerCodeDemo(core, codePanelOpener)` 接在 `registerDevMenu` 之后。
- 删除 `demo/devCodeEditor.tsx` 与 `DevCodeEditorProvider`，仓库内 `dev-code-editor*` 旧 test id 不再出现。
- 表格工具栏「在代码编辑器中打开」在开发宿主里真实可用：新开片段标签、保存写回表格、手动保存后磁盘读回包含新值。
- 片段菜单打开当前片段；保存时按「`export const <名>` 到随后的换行 `};`」定位块边界，只替换目标片段并立刻写盘，另一片段与标记行逐字不变。
- `devHostAsset.test.tsx` 去掉旧 Provider 包裹，改由能力 Provider 直接注入 `codePanel`。
- `devHostCodeEditor.test.tsx` 整文件重写为 8 条端到端断言（文件源 4 条 + 注入源 / 组合根 4 条）。

## Task Commits

1. **Task 1: 开发宿主接入代码面板并退役旧代码编辑器 Provider** — `0c018baa`（feat）
2. **Task 2: 片段演示菜单把新片段按原位置拼回并写盘** — `605d0317`（feat）
3. **Task 3: 重写开发宿主代码面板端到端用例** — `d7de6960`（test）

## Files Created/Modified

- `packages/apps/editor-dev/package.json` — 新增 `@motajs/react-monaco-editor: workspace:*`。
- `pnpm-lock.yaml` — 只新增 editor-dev importer 的 3 行 workspace link。
- `packages/apps/editor-dev/src/demo/codeDemo.ts`（新建）— 演示文件、seed、打开器、片段菜单与拼回。
- `packages/apps/editor-dev/src/main.tsx` — 注册代码面板、seed 演示文件、注入 `codePanel`、删除旧 Provider。
- `packages/apps/editor-dev/src/demo/devCodeEditor.tsx`（删除）— 旧 antd Modal 代码编辑器。
- `packages/apps/editor-dev/src/__tests__/fakeMonaco.tsx`（新建）— editor-dev 侧 Monaco 替身，与面板侧同形同源。
- `packages/apps/editor-dev/src/__tests__/devHostCodeEditor.test.tsx` — 整文件重写为 8 条端到端断言。
- `packages/apps/editor-dev/src/__tests__/devHostAsset.test.tsx` — 去掉旧 Provider 包裹，能力包注入 `codePanel`。

## Decisions Made

- **菜单打开时用片段名作标签标题**：`title` 取 `item200` / `item201`，菜单标题「编辑片段 item200」只用于菜单文本，标签页保持短名。
- **片段拼回按块边界定位**：每次保存都重新读当前整份文件，按 `export const <名>` 与随后的 `\n};` 计算范围；用户改的是「当前」片段而不是启动时的常量，找不到声明直接抛错、不写盘（T-05-11-01）。
- **演示视图 / JSONC 正文常量保持模块内私有**：INTERFACE-NAME 只登记了路径常量，测试按路径打开并断言可见内容，不新增公开符号。
- **`devHostAsset` 保留两层 Provider 结构**：仍用 `AssetCapabilityProvider` 证明素材与表格能力不互相覆盖，只把旧 Provider 子节点换成探针。
- **锁文件手工补 3 行**：离线安装会顺带重解析并裁剪锁文件中的可选包，属于无关改动；改为保留 `pnpm install --offline --frozen-lockfile` 验证过的纯 workspace link。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] 离线安装把锁文件重解析出无关裁剪**
- **Found during:** Task 1 安装依赖
- **Issue:** `pnpm install --offline` 虽然 `downloaded 0`，但把 `lightningcss` 从 1.31.1 降到 1.30.2、删除了 `@typescript-eslint` 8.63 的一组可选包，锁文件多出 348 行无关 diff。
- **Fix:** 回退 `pnpm-lock.yaml`，手工只插入 editor-dev importer 的 3 行 workspace link，再跑 `pnpm install --offline --frozen-lockfile` 确认「Lockfile is up to date」、`downloaded 0`、symlink 可解析。
- **Files modified:** `pnpm-lock.yaml`
- **Verification:** `git diff --stat` 只剩 3 行；`node -e require.resolve` 从 editor-dev 解析到 `packages/libs/react-monaco-editor/lib/index.ts`。
- **Committed in:** `0c018baa`

**2. [Rule 3 - Blocking] 片段菜单拼回用例放在 Task 2 提交**
- **Found during:** Task 2 验收
- **Issue:** Task 2 的判据要求「片段菜单保存后只有目标片段被替换」，但该文件在 Task 3 才整体重写；若等到 Task 3 才补，Task 2 无法自证。
- **Fix:** 在 Task 2 的 `devHostCodeEditor.test.tsx` 里先补一条片段菜单拼回用例，Task 3 再扩成完整 8 条。
- **Files modified:** `packages/apps/editor-dev/src/__tests__/devHostCodeEditor.test.tsx`
- **Verification:** Task 2 运行 11/11 通过；Task 3 扩展后 8/8 仍通过。
- **Committed in:** `605d0317`

**3. [Rule 2 - Missing Critical] 计划预期 editor-impl typecheck 为红的中间态已不存在**
- **Found during:** Task 3 门禁
- **Issue:** 计划说明「Plan 10 删旧打开器后 editor-impl typecheck 仍红，等 05-13 迁移」；实际编排器在 Plan 11 之前已执行完 05-13，三份表格测试已迁移。
- **Fix:** 按编排器验证清单照常运行 `pnpm --filter @motajs/editor-impl typecheck`，结果为 exit 0；无需额外改动。
- **Files modified:** 无
- **Verification:** `tsc -b` exit 0。
- **Committed in:** 不适用

---

**Total deviations:** 3 auto-fixed（1 属锁文件无关裁剪，1 属提交装配，1 属计划预期的中间态已消失）
**Impact on plan:** 全部改动落在计划 `files_modified` 内；没有改 `editor-impl` / `editor-core` 生产源码。行为、演示内容与隔离边界与计划一致。

## RED / GREEN 证据

| 任务 | RED 证据 | GREEN 证据 | 提交 |
|------|----------|------------|------|
| Task 1 | 实现与 tracer 用例同批落地，首跑即绿（无独立 RED；未伪造成失败） | 单文件 1/1 通过 | `0c018baa` |
| Task 2 | 片段拼回用例在实现之后补齐，首跑即绿（无独立 RED） | 两份文件 11/11 通过 | `605d0317` |
| Task 3 | 整文件重写后首跑即绿（8/8） | 8/8 通过；全量 151/151 | `d7de6960` |

## 验证证据（逐条，原样；PowerShell 直出中文会乱码，只影响显示）

### 1) `pnpm --filter @motajs/editor-dev exec vitest run src/__tests__/devHostCodeEditor.test.tsx`

Task 1 阶段（仅 tracer）：

```text
 Test Files  1 passed (1)
      Tests  1 passed (1)
EXIT=0
```

Task 3 阶段（整文件 8 条）：

```text
 Test Files  1 passed (1)
      Tests  8 passed (8)
EXIT=0
```

### 2) `pnpm --filter @motajs/editor-dev exec vitest run src/__tests__/devHostAsset.test.tsx`

```text
 Test Files  1 passed (1)
      Tests  9 passed (9)
EXIT=0
```

### 3) 两份专项合计

```text
 Test Files  2 passed (2)
      Tests  17 passed (17)
EXIT=0
```

### 4) `pnpm --filter @motajs/editor-dev test`

```text
 Test Files  13 passed (13)
      Tests  151 passed (151)
EXIT=0
```

（stderr 只有 jsdom 的 `Not implemented: window.getComputedStyle` / `HTMLCanvasElement.prototype.getContext` 噪声，与既有素材 / 地图 / 表格用例一致；`devHostMap`、`devHostTable` 的耗时用例同批通过。）

### 5) `pnpm --filter @motajs/editor-dev typecheck`

```text
$ tsc -b
EXIT=0
```

### 6) `pnpm --filter @motajs/editor-impl typecheck`

```text
$ tsc -b
EXIT=0
```

### 7) `node scripts/verify/coreModuleState.js`

```text
coreModuleState: 全部断言通过（真实树 0 条 error 级受限规则、模块级 let/export let/const 容器各被拦下、Object.freeze 与 as const 结构性豁免、五条被禁全局逐行命中、process.env 与 import.meta.env 各被拦下、core.ts、src/__tests__/** 与新增测试树的 module-state 豁免与 PORT-02 覆盖面均成立）
EXIT=0
```

### 8) `node scripts/verify/coreImportType.js`

```text
coreImportType: 全部断言通过（真实树扫描 373 个源码文件、0 条 import type；两极性 fixture 逐行命中 2 条 import type、1 个 clean 用例 0 误报并已删除）
EXIT=0
```

### 9) `node scripts/verify/coreBoundaries.js`

```text
coreBoundaries: 真实树 cruise 通过（Error 违规 0 条、warn 0 条，共 444 个模块、1539 条依赖）…
coreBoundaries: 全部断言通过（真实树 0 违规、能力互斥与底层→实现方向各被拦、底层不触达真实文件系统两极性、PKG-03 负极性 TS2307、两包 manifest 与 editor→impl 边方向正确）
EXIT=0
```

（stderr 只有 Node `DEP0190` DeprecationWarning。）

### 10) `pnpm --filter @motajs/editor-core test`（计划要求的资源层回归）

```text
 Test Files  27 passed (27)
      Tests  212 passed (212)
EXIT=0
```

### 11) Prettier / ESLint（本计划文件）

```text
pnpm exec prettier --check <7 个文件>  → All matched files use Prettier code style!  EXIT 0
pnpm exec eslint <5 个 ts/tsx 文件>    → 0 errors, 4 warnings  EXIT 0
```

4 条 warning 全部是 `src/__tests__/fakeMonaco.tsx` 的 `react-refresh/only-export-components`；与 `editor-impl` 侧同名替身完全一致，属测试替身的既有形态。

### 12) 旧名字扫描（`packages/apps/editor-dev/src`）

```text
DevCodeEditorProvider | devCodeEditor → 0 命中
```

## Issues Encountered

- jsdom 下 antd 弹窗 / 下拉仍会打印 `Not implemented: window.getComputedStyle(elt, pseudoElt)`；pixi 会打印 `HTMLCanvasElement.prototype.getContext`。两者与既有 13 份开发宿主测试一致，不影响断言。
- PowerShell 直出中文测试名与门禁文案会乱码，只影响显示。
- `pnpm` 在 PowerShell 5.1 下会把子进程正常 stderr 包成 `NativeCommandError` 噪声前缀；上述 `EXIT` 均为真实退出码。

## Known Stubs

None — 本计划没有留下占位实现。

## Threat Flags

None — 未新增网络访问；演示数据全部公开示例。威胁面按计划收口：

| Threat ID | 处置证据 |
|-----------|----------|
| T-05-11-01（片段拼回被篡改） | 每次保存重新读当前整份文件、按块边界只替换目标片段，找不到声明抛错不写盘；测试「片段菜单保存后把新片段按原位置拼回」断言另一片段与标记行逐字不变 |
| T-05-11-02（表格注入源写回） | 复用 Plan 10 的解析 + 撤销路径；开发宿主测试断言 `table-save` 后磁盘读回含新值且系统前缀逐字保留 |
| T-05-11-03（旧 Provider 残留） | `devCodeEditor.tsx` 已删除；旧名字扫描 0 命中；测试断言 `dev-code-editor` / `dev-code-editor-text` 为 null；组合根原文断言不含 `devCodeEditor` |
| T-05-11-04（演示文件泄露） | accept：演示内容为仓库内公开示例，不含密钥或用户数据 |

## Next Phase Readiness

- Plan 12 可据本计划的 `codeDemo.ts`、`main.tsx` 接线与 8 条测试编写 `05-UAT.md` 九步人工验收：打开编辑 / 保存生效 / 切换文件 / 表格打开片段 / 片段菜单拼回。
- `editor-dev` 与 `editor-impl` typecheck 均 exit 0，三条结构门禁全绿；无阻塞项。

---

*Phase: 05-code*
*Completed: 2026-11-11*

## Self-Check: PASSED

- 8 个计划路径都符合预期：`codeDemo.ts`、`fakeMonaco.tsx` 新建；`package.json`、`pnpm-lock.yaml`、`main.tsx`、两份测试修改；`devCodeEditor.tsx` 删除。
- 3 个提交都在 `git log` 中：`0c018baa`、`605d0317`、`d7de6960`；`git rev-list --count 0eda4a16..HEAD` = 3。
- 验证证据：8/8 与 9/9 专项、17/17 合计、151/151 全量、212/212 editor-core、两份 typecheck、三条结构门禁、Prettier / ESLint 全部 exit 0。
- 未改动 `STATE.md` / `ROADMAP.md`：按编排器要求由其自行写入。
