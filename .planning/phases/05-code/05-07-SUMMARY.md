---
phase: 05-code
plan: 07
subsystem: editor-impl-code
tags: [code-panel, toolbar, appearance, status-block, ui-spec, focus, aria]

# Dependency graph
requires:
  - phase: 05-code
    provides: Plan 04 的 CodePanel 数据层、最小视图与 fakeMonaco / FakeFileSystem
  - phase: 05-code
    provides: Plan 05 的保存快照与导航语义、Plan 06 的外部变化与关闭三态（closeDialog / conflict 状态位）
provides:
  - src/code/components/CodePanelView.tsx（完整布局 / 通知行单槽 / 焦点规则 / 两个共享弹窗）
  - src/code/components/CodeToolbar.tsx（保存 / 格式化 / 常用命令 / 路径或模式标记 / 未保存 / 外观）
  - src/code/components/CodeAppearancePopover.tsx（字号 + 加粗，立即生效）
  - src/code/components/CodeStatusBlock.tsx（Empty / Loading / Error / Deleted）
  - src/code/code.css（全部 `.ecode-*` 样式）
  - src/code/__tests__/codePanelView.test.tsx / codeToolbar.test.tsx
affects:
  - 05-code Plan 08（语法诊断接线可直接复用 CodePanelView 的编辑器挂载与 Monaco options）
  - 05-code Plan 09（注入源模式只需填 `code-mode` 分支与 `.ecode-main` 内容）

# Actuals (#2632) —— 与计划的 estimate 配对；同一 estimateTokens 口径（改动 diff 的 chars/4）
actuals:
  tokens: 12074
  tasks: 3
  commits: 3
  plan_head_before: c90c7df90ea9654a2924c3422860bfb1ddd8ca43

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "视图按 store 渲染；焦点由 useEffect 在 path / status / saving 变化时决定，不监听 window / document"
    - "状态块只按 status 渲染固定文案；失败原因放标题的 title 属性，正文只放「请稍后重试。」"
    - "常用命令是模块级 Object.freeze 固定表；菜单项禁用但永不隐藏（与 TableToolbar 的「更多」同口径）"
    - "外观浮层：合法字号 onChange 立即回调；越界文本不触发 onChange，只能在 blur 读输入框文本回退"
    - "工具栏单行不换行：按钮 flex 0 0 auto，只有路径标签 flex 1 1 auto + min-width 0 收缩"

key-files:
  created:
    - packages/libs/editor-impl/src/code/components/CodeToolbar.tsx
    - packages/libs/editor-impl/src/code/components/CodeAppearancePopover.tsx
    - packages/libs/editor-impl/src/code/components/CodeStatusBlock.tsx
    - packages/libs/editor-impl/src/code/__tests__/codeToolbar.test.tsx
    - packages/libs/editor-impl/src/code/__tests__/codePanelView.test.tsx
  modified:
    - packages/libs/editor-impl/src/code/components/CodePanelView.tsx
    - packages/libs/editor-impl/src/code/components/index.ts
    - packages/libs/editor-impl/src/code/code.css

key-decisions:
  - "常用命令的触发按钮保持可点，禁用态落在六个菜单项上：UI-SPEC 明确要求「用户应能看到能力存在」，与 TableToolbar 的「更多」下拉同口径；若把触发按钮禁用，菜单永远打不开，禁用项无从可见"
  - "错误态的失败原因只放标题的 title 属性，正文固定「请稍后重试。」；CodeStatusBlock 复用 ICodeStatusBlockProps.title 承载这个原因，不改 types.ts"
  - "外观字号越界时 InputNumber 自己不会回调 onChange（只更新显示文本），因此回退逻辑放在 onBlur 读 event.currentTarget.value；换 key 让内部文本一起复位"
  - "焦点只由 path / status / saving 三个依赖驱动：被拒切换只改通知行，不重跑 effect，因此不抢走左栏焦点"
  - "编辑器实例同时从 onMount 与 getEditorInstance 写入 editorRef：onMount 在父 effect 之前同步执行，真 Monaco 的 getEditorInstance 会晚一帧"

requirements-completed: [CODE-01]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "工具栏七项按 UI-SPEC 顺序渲染（文件源：保存 / 格式化 / 常用命令 / 路径 / 未保存 / 外观；注入源用模式标记替换路径）"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codeToolbar.test.tsx#文件源模式按顺序渲染七项"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codeToolbar.test.tsx#注入源模式用模式标记替换路径标签"
        status: pass
    human_judgment: false
  - id: D2
    description: "保存 / 格式化按钮的禁用条件与原因 title；保存中 loading +「保存中…」"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codeToolbar.test.tsx#保存按钮按可用性与保存状态切换"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codeToolbar.test.tsx#格式化按钮按可用性禁用并给出原因"
        status: pass
    human_judgment: false
  - id: D3
    description: "常用命令固定六项、禁用项仍渲染、点击按 key 分发 Monaco 动作"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codeToolbar.test.tsx#常用命令固定六项且禁用项仍渲染"
        status: pass
    human_judgment: false
  - id: D4
    description: "外观浮层两个控件立即生效；越界字号不提交、失焦回退上一合法值"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codeToolbar.test.tsx#外观浮层两个控件立即生效且非法字号回退"
        status: pass
    human_judgment: false
  - id: D5
    description: "右栏四态状态块（空 / 读取中 / 读取失败 / 已删除）的标题、说明、重试与 aria-busy"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanelView.test.tsx#未选文件时渲染空态与文件浏览器"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanelView.test.tsx#读取中时渲染加载态"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanelView.test.tsx#读取失败时渲染错误态与重试按钮"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanelView.test.tsx#文件被外部删除时渲染已删除态"
        status: pass
    human_judgment: false
  - id: D6
    description: "通知行单槽：空文案不渲染 role；成功 status/polite，失败 alert/assertive + data-state=error；title 为完整文本"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanelView.test.tsx#通知行按结果切换 role 与 aria-live"
        status: pass
    human_judgment: false
  - id: D7
    description: "就绪时挂载 Monaco、左右栏与共享浏览器都在；code-editor / code-editor-input 各只有一个且包裹层不带 test id"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanelView.test.tsx#就绪时挂载编辑器并保留左右栏"
        status: pass
    human_judgment: false
  - id: D8
    description: "面板根 role=region + aria-label + tabIndex=-1；焦点在就绪 / 切换 / 保存结束回到 Monaco，被拒切换不抢左栏焦点，空态落面板根"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanelView.test.tsx#面板根带 region 语义与可编程焦点"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanelView.test.tsx#焦点在就绪、切换与保存结束后回到编辑器"
        status: pass
      - kind: unit
        ref: "src/code/__tests__/codePanelView.test.tsx#未选文件时焦点落在面板根"
        status: pass
    human_judgment: false
  - id: D9
    description: "左栏 FileBrowser 接收 reloadToken；保存成功后左栏重新出现该文件行"
    requirement: CODE-01
    verification:
      - kind: unit
        ref: "src/code/__tests__/codePanel.save.test.tsx#删除后保存按原路径重建文件，索引与左栏都重新包含它"
        status: pass
    human_judgment: false
  - id: D10
    description: "视觉令牌：4 个 UI 字号 / 2 个字重、4 的倍数间距、accent 与 destructive 的穷尽用法"
    requirement: CODE-01
    verification:
      - kind: command
        ref: "source review of src/code/code.css: font-size 12/13/14, font-weight 600 only; #cf1322 only on .ecode-notice-error; --editor-accent only on :focus-visible"
        status: pass
    human_judgment: true
    rationale: "CSS 令牌值只能靠源码核对，没有浏览器渲染断言；视觉一致性留给 UAT / verify-work 判断"
  - id: D11
    description: "契约负向：没有主题开关 / localStorage / 预览按钮"
    requirement: CODE-01
    verification:
      - kind: command
        ref: "grep localStorage|setMonacoTheme|monacoTheme|预览 over src/code → NO_HITS"
        status: pass
    human_judgment: false

# Metrics
duration: ~40 min
completed: 2026-11-11
status: complete
---

# Phase 5 Plan 07: 代码面板完整视图 Summary

**代码面板从「能读写的最小壳」补成 UI-SPEC 的完整表面：32px 工具栏（保存 / 格式化 / 六项常用命令 / 路径或模式标记 / 未保存 / 外观）、常驻 24px 通知行、四态状态块、200px 外观浮层与全部 `.ecode-*` 样式，并把焦点、aria 与单行省略逐条落地。**

## Performance

- **Duration:** ~40 min
- **Tasks:** 3 / 3
- **Files changed:** 8（5 新建 + 3 修改）
- **Commits:** 3 个任务提交（另有本 SUMMARY 的 docs 提交）

## Accomplishments

- `CodePanelView` 重写为完整根视图：根 `.ecode-panel`（`role="region"` + `aria-label="代码编辑器"` + `tabIndex={-1}`，不画聚焦框）、`CodeToolbar`、单槽通知行、`.ecode-body`（文件源左栏 + 右栏）、右栏编辑器或状态块，并固定挂载 `PanelCloseDialog` / `ExternalChangeDialog` 各一处。
- 焦点规则：进入 Ready / 切换文件 / 保存成功或失败后回到 Monaco；未 Ready（Empty / Loading / Error / Deleted）落面板根；被拒切换只改通知行，依赖不变，不抢左栏焦点。
- `CodeToolbar`：保存（唯一 accent 主按钮，保存中 loading +「保存中…」）、格式化（纯文本禁用 +「纯文本无法格式化。」）、常用命令（固定六项，禁用仍渲染，点击分发 Monaco action id）、路径标签（单行省略 + 完整 `title`）、未保存标记、外观按钮（内联齿轮 SVG + 可访问名「编辑器外观设置」）。
- `CodeAppearancePopover`：字号 `InputNumber`（10–32、整数、80px）与「字体加粗」`Checkbox`，两块 `onChange` 立即生效；越界 / 清空不写非法值给 Monaco，失焦回退上一合法值。
- `CodeStatusBlock`：Empty / Loading / Error / Deleted 四态固定文案；错误态标题 `title` 放失败原因、正文「请稍后重试。」、带「重试」；加载态容器 `aria-busy="true"`。
- 通知行：空文案不渲染 `role` / `aria-live`；成功 `status` + `polite`，失败 `alert` + `assertive` 并加 `data-state="error"`；单行省略 + 完整 `title`。
- `code.css`：全部 `.ecode-*`；工具栏 32px、通知行最小 24px、左栏 `0 1 240 / min 200 / max 240`、状态块 24px 内边距；颜色只读 `--editor-*`（带字面量 fallback）；accent 只用于保存主按钮 / `:focus-visible` / 浏览器当前段，destructive 只用于通知行错误文字与两个 danger 按钮。
- 15 条专项测试（视图 9 + 工具栏 6）全部经真实 `CodePanel` + 真实视图渲染，只有 Monaco 与文件系统是替身；`src/code` 全量 89 条通过。

## Task Commits

1. **Task 1: 完整视图骨架与四态状态块** — `554274f2` (feat)
2. **Task 2: 工具栏命令 / 格式化 / 外观浮层** — `996987d0` (feat)
3. **Task 3: 焦点 / aria / 长文与门禁覆盖** — `80ded9fb` (test)

**Plan metadata:** 本 SUMMARY 的提交（docs: complete 05-07）。

## Files Created/Modified

- `packages/libs/editor-impl/src/code/components/CodePanelView.tsx` — 完整布局、焦点 effect、通知行 role/aria、Monaco options（字体族 / 字号 / 加粗 / 折行 / 只读 / 语义着色）。
- `packages/libs/editor-impl/src/code/components/CodeToolbar.tsx` — 七项工具栏、`Object.freeze` 六项命令表、齿轮图标、外观 Popover。
- `packages/libs/editor-impl/src/code/components/CodeAppearancePopover.tsx` — 字号输入 + 加粗勾选与回退逻辑。
- `packages/libs/editor-impl/src/code/components/CodeStatusBlock.tsx` — 四态状态块。
- `packages/libs/editor-impl/src/code/components/index.ts` — 四个组件全部导出。
- `packages/libs/editor-impl/src/code/code.css` — 全部 `.ecode-*` 样式（布局 / 通知行 / 状态块 / 外观浮层 / 焦点环 / 命令下箭头）。
- `packages/libs/editor-impl/src/code/__tests__/codePanelView.test.tsx` — 9 条视图用例（四态 / 就绪 / 通知行 / 根语义 / 焦点）。
- `packages/libs/editor-impl/src/code/__tests__/codeToolbar.test.tsx` — 6 条工具栏用例（顺序 / 禁用 / 命令 / 外观 / 模式标记）。

## Decisions Made

- **常用命令触发按钮保持可点，禁用态落在菜单项上**：UI-SPEC 一边给按钮写了禁用条件，一边又要求「禁用项仍渲染不隐藏（用户应能看到能力存在）」。两者冲突时选后者，并与 `TableToolbar` 的「更多」下拉保持同一做法；若禁用触发按钮，菜单永远打不开，禁用项无从可见。
- **错误原因只进标题 `title`**：复用 `ICodeStatusBlockProps.title` 承载原因，正文固定「请稍后重试。」，避免为一个字段修改已定稿的 `types.ts`。
- **字号回退放在 `onBlur`**：`rc-input-number` 对越界输入不会调用 `onChange`（只更新显示文本），所以 `onChange` 里的「越界回退」永远不会触发；改为在 `onBlur` 读 `event.currentTarget.value`，并用 `key` 重挂让内部文本一起复位。
- **焦点依赖只取三个字段**：`path` / `status` / `saving` 足够区分「进入 Ready、切换成功、保存结束」；`dirty` / `notice` 变化不触发聚焦，因此被拒切换不会抢走左栏焦点。
- **编辑器实例双写**：`onMount` 同步写 `editorRef`，`getEditorInstance` 再写一次；真 Monaco 的 `getEditorInstance` 在 `setEditorInstance` 之后晚一帧，只靠它会漏掉首帧聚焦。
- **移除 `code-main` test id**：它不在 UI-SPEC 的 Test ID Registry 里；`.ecode-main` 类保留，视图测试不再依赖它。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] UI-SPEC 的「常用命令按钮禁用」与「禁用项仍渲染」自相矛盾**
- **Found during:** Task 2
- **Issue:** 若按表格禁用触发按钮，菜单无法打开，六个禁用菜单项永远不可见，与「用户应能看到能力存在」冲突。
- **Fix:** 触发按钮始终可点，`menu.items[].disabled = !canRunAction`；测试在 `canRunAction=false` 时打开菜单并断言六项都存在且 `aria-disabled="true"`。
- **Files modified:** `CodeToolbar.tsx`、`codeToolbar.test.tsx`
- **Verification:** `codeToolbar.test.tsx` 6/6 通过。
- **Committed in:** `996987d0`

**2. [Rule 1 - Bug] 字号越界回退在 `onChange` 里永远不执行**
- **Found during:** Task 2 首跑
- **Issue:** `rc-input-number` 在 `userTyping` 时对越界值直接返回、不调用 `onChange`，只更新输入框文本；`onChange` 里的回退分支是死代码，输入框会一直停在 99。
- **Fix:** 回退改到 `onBlur` 读 `event.currentTarget.value`；`changeOnBlur={false}` 阻止内部把 99 夹成 32；`key` 重挂让 InputNumber 内部文本复位。
- **Files modified:** `CodeAppearancePopover.tsx`、`codeToolbar.test.tsx`
- **Verification:** 越界用例断言 `onChangeFontSize` 未被调用且输入框回到 14。
- **Committed in:** `996987d0`

**3. [Rule 3 - Blocking] 视图测试无法观察 fake editor 的 `focus()`**
- **Found during:** Task 3
- **Issue:** `fakeMonaco.tsx` 的 `focus()` 是空实现，且该文件不在本计划的 8 个文件内，不能加计数器。
- **Fix:** 在 `codePanelView.test.tsx` 里先渲染一次 fake `MonacoEditor` 拿到实例，再 `vi.spyOn(Object.getPrototypeOf(editor), 'focus')`；原型级替身对后续面板实例同样生效。
- **Files modified:** `codePanelView.test.tsx`
- **Verification:** 焦点用例在 9/9 中通过，且被拒切换后调用次数不变。
- **Committed in:** `80ded9fb`

**4. [Rule 3 - Blocking] `CodeStatusBlock` 的 Ready 分支没有契约**
- **Found during:** Task 1
- **Issue:** 视图在「Ready 但 Monaco 尚未就绪」时仍需渲染一个块，而 UI-SPEC 只定义了 Empty / Loading / Error / Deleted 四态。
- **Fix:** `CodeStatusBlock` 对 Ready 返回 `null`；视图把「Ready 但编辑器未挂载」映射为 Loading 展示（真实路径下 `monacoReady` 总在 Ready 之前置真，该分支只作防御）。
- **Files modified:** `CodeStatusBlock.tsx`、`CodePanelView.tsx`
- **Verification:** 就绪用例挂载编辑器；`src/code` 89/89 通过。
- **Committed in:** `554274f2`

---

**Total deviations:** 4 auto-fixed（2 属 Rule 1 的实现自纠，2 属 Rule 3 的契约 / 测试装配缺口）
**Impact on plan:** 全部落在计划列出的 8 个文件内，没有范围扩张；UI-SPEC 的可见结果（顺序、禁用、文案、焦点、aria）全部保留。

## RED / GREEN 证据

计划三个任务都是 `type="auto"`（未标 `tdd="true"`），没有强制的双提交；实际按「先写测试、再补实现」推进，真实失败输出如下：

| Task | 失败证据（实现前 / 首跑） | 通过证据 | 提交 |
|------|--------------------------|----------|------|
| Task 1 | `codePanelView.test.tsx` 首跑 2 failed：`aria-busy` 期望 `"true"` 实得 `null`；通知行 `role` 期望 `"status"` 实得 `null` | 7/7 通过；`src/code` 81/81 | `554274f2` |
| Task 2 | `codeToolbar.test.tsx` 首跑 2 failed：禁用项 class 不含 `disabled`；越界字号输入框仍为 `99` 而非 `14` | 修正后 6/6 通过 | `996987d0` |
| Task 3 | 首次运行被 PowerShell 重写文件造成的编码损坏打断（`Unterminated string constant`），已用 `git checkout` 恢复后重新编辑 | 9/9 通过；两份专项 15/15；`src/code` 89/89 | `80ded9fb` |

## UI-SPEC 状态覆盖：N/A 记录

以下状态按 UI-SPEC 明确**不适用**，本计划不静默丢弃：

- **编辑器 partial**：文件读取是原子的（成功 = 全份内容），不存在「部分内容」态。
- **冲突弹窗 empty / loading**：只在「有脏改动 + 外部内容确实变化 / 被删」时出现；内容比较在弹窗出现前已完成。
- **常用命令 empty**：固定 6 项，永远非空（禁用项仍渲染）。
- **外观浮层 empty / error / loading**：两个控件恒存在；非法输入静默回退，不弹错误；纯本地状态，无异步。
- **注入源 zero-one-many / partial**：归 Plan 09（本计划只放 `code-mode` 模式标记，不填注入源内容）。

## Issues Encountered

- jsdom 下打开 antd 弹窗仍会打印 `Not implemented: window.getComputedStyle(elt, pseudoElt)` 噪声；不影响断言，与表格 / 地图面板的弹窗用例一致。
- PowerShell 直接输出中文测试名会乱码，仅影响终端显示，不影响测试结果与文件内容。
- 一次用 PowerShell `Get-Content -Raw | Set-Content` 重写测试文件导致编码损坏；已用 `git checkout` 恢复并用编辑工具重做，最终文件为 UTF-8 / LF。

## 已验证的风险（已接受）

- **T-05-07-01（路径 / 通知 / 错误文案注入）**：全部经 React 文本节点渲染，`title` 只放文本；测试断言 DOM 文本与 `title` 属性。
- **T-05-07-02（禁用逻辑被绕过）**：保存 / 格式化可用性由面板状态计算，按钮只是呈现；禁用原因只放 `title`。
- **T-05-07-03（超长路径 / 错误撑破面板）**：路径与通知单行省略 + `title`；状态说明 `overflow-wrap: anywhere`。
- **T-05-07-04（键盘绑定越权）**：`Ctrl/Cmd+S` 只在面板根 `onKeyDown` 处理并 `preventDefault`，不绑 `window` / `document`。

## User Setup Required

None - 无外部服务或环境变量配置。

## 验证证据（逐条）

```text
===== 1) 两份专项测试 =====
pnpm --filter @motajs/editor-impl exec vitest run src/code/__tests__/codePanelView.test.tsx src/code/__tests__/codeToolbar.test.tsx
 Test Files  2 passed (2)
      Tests  15 passed (15)
EXIT=0

===== 2) 代码目录全量 =====
pnpm --filter @motajs/editor-impl exec vitest run src/code
 Test Files  11 passed (11)
      Tests  89 passed (89)
EXIT=0

===== 3) typecheck =====
pnpm --filter @motajs/editor-impl typecheck
$ tsc -b
EXIT=0

===== 4) coreModuleState =====
node scripts/verify/coreModuleState.js
coreModuleState: 全部断言通过（真实树 0 条 error 级受限规则、模块级 let/export let/const 容器各被拦下、Object.freeze 与 as const 结构性豁免、五条被禁全局逐行命中、process.env 与 import.meta.env 各被拦下、core.ts、src/__tests__/** 与新增测试树的 module-state 豁免与 PORT-02 覆盖面均成立）
EXIT=0

===== 5) coreImportType =====
node scripts/verify/coreImportType.js
coreImportType: 全部断言通过（真实树扫描 368 个源码文件、0 条 import type；两极性 fixture 逐行命中 2 条 import type、1 个 clean 用例 0 误报并已删除）
EXIT=0

===== 6) coreBoundaries =====
node scripts/verify/coreBoundaries.js
coreBoundaries: 全部断言通过（真实树 0 违规、能力互斥与底层→实现方向各被拦、底层不触达真实文件系统两极性、PKG-03 负极性 TS2307、两包 manifest 与 editor→impl 边方向正确）
EXIT=0
（stderr 只有 Node DEP0190 DeprecationWarning）

===== 7) ESLint / Prettier（本计划八个文件） =====
pnpm exec prettier --check <CodePanelView / CodeToolbar / CodeAppearancePopover / CodeStatusBlock / components/index / code.css / 两份测试>
  → All matched files use Prettier code style!  EXIT 0
pnpm exec eslint <7 个 ts/tsx 文件>
  → EXIT 0（code.css 不在 ESLint 配置内，只报 ignored warning）
```

## Known Stubs

None — 本计划没有留下占位实现。注入源模式的正文与保存链路按计划留给 Plan 09；本计划只把 `code-mode` 标记与工具栏差异做出来。

## Threat Flags

None — 本次只改视图 / 工具栏 / 状态块 / CSS 与两份测试：外部数据（路径、通知、错误原因）全部经 React 文本节点渲染，未引入 HTML 注入、未新增网络 / 文件访问、未绑定 `window` / `document`（测试中的焦点断言用 `window.document`）。

## Next Phase Readiness

- Plan 08（语法诊断接线）可直接复用 `CodePanelView` 的 `onMount` / `getEditorInstance` 与 Monaco options；编辑器实例已由视图持有，诊断只需读模型。
- Plan 09（注入源）只需在 `code-mode` 分支与 `.ecode-main` 里填内容，并接 `onRequestClose` / `onDiscard` 的取消信号；工具栏已按模式切换路径 / 模式标记。
- 计划 07 的 `must_haves` 全部有测试或源码证据；无阻塞项。

---

*Phase: 05-code*
*Completed: 2026-11-11*

## Self-Check: PASSED

- 8 个计划文件都在磁盘上：`CodePanelView.tsx`、`CodeToolbar.tsx`、`CodeAppearancePopover.tsx`、`CodeStatusBlock.tsx`、`components/index.ts`、`code.css`、`codePanelView.test.tsx`、`codeToolbar.test.tsx`。
- 3 个任务提交都在 `git log --all` 中：`554274f2`、`996987d0`、`80ded9fb`。
- 验证证据：15/15 专项测试、89/89 目录测试、typecheck、三条结构门禁全部 exit 0；Prettier / ESLint 对本计划文件 exit 0。
- 未改动 `STATE.md` / `ROADMAP.md`：按编排器要求由其自行写入。
