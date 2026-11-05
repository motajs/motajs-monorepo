---
quick_id: 261105-sqg
slug: 04-4-lint-document-lint-fix
date: 2026-11-05
status: complete
subsystem: editor-impl / map
tags: [lint, port-02, document, multiline-ternary, test, cleanup]
key-files:
  created: []
  modified:
    - packages/libs/editor-impl/src/map/__tests__/mapView.rail.test.tsx
    - packages/libs/editor-impl/src/map/__tests__/mapView.inlineRename.test.tsx
    - packages/libs/editor-impl/src/map/__tests__/mapView.listdrag.test.tsx
    - packages/libs/editor-impl/src/map/__tests__/mapView.maplist.test.tsx
    - packages/libs/editor-impl/src/map/components/MapToolbar.tsx
key-decisions:
  - "测试里需要的 document 一律从已经在作用域里的元素上取（element.ownerDocument），查询范围、比较对象、期望值都与改动前一致。"
  - "insertLine 增加 scope 参数而不是改成容器内查询：仍是同一个 document 上的同一条选择器，插入线有无的判定不变。"
  - "labelRender 改成带块体与早返回的箭头函数，两个分支的 JSX 逐字保留；不给 currentSummary 加中间别名，靠早返回让 TS 自行收窄。"
commits:
  - f2fe228 test(261105-sqg): derive document from element in map view tests
  - e426afa refactor(261105-sqg): replace multiline ternary in map toolbar label render
plan_head_before: 9f6445b
actuals:
  tokens: 2248
  tasks: 2
  commits: 2
duration: ~10 min
completed: 2026-11-05
---

# Quick 261105-sqg: 把地图模块残留的 12 条 ESLint 报错清成 0

**四个地图测试文件里 10 处直接读浏览器全局 `document`，加上地图工具栏里一个跨行三元（算 2 条），一共 12 条 ESLint error，让「ESLint 零 error」这条阶段收口标准一直过不去。现在改成「从已有元素取同一个 document」和「if 早返回」，报错清零，断言与渲染结果一个字没变。**

## Accomplishments

### Task 1 — 10 处全局 `document` 改为 `element.ownerDocument`

- **`mapView.rail.test.tsx`（3 处）**：`默认展开且默认页是属性页` 用例的 `render(...)` 改为取 `container`，`.emap-rail-header` 计数改成 `container.ownerDocument.querySelectorAll(...)`（仍是全文档查询、期望仍是 1）；`折叠后焦点回到当前页入口` 用例新增 `const propertiesTab = screen.getByTestId('map-rail-tab-properties');`，焦点断言与「不落到 body」断言都改成经它取 `ownerDocument`——比较的仍是同一对节点。
- **`mapView.inlineRename.test.tsx`（3 处）**：`openRenameInput` 里改成 `input.ownerDocument.activeElement`；Enter 与 Esc 两条用例的「焦点回到标题按钮」断言改成 `input.ownerDocument.activeElement`（`input` 在各自用例里都已声明）。
- **`mapView.listdrag.test.tsx`（4 处 + 1 处）**：`insertLine` 增加 `scope: Element` 入参（JSDoc 补 `@param scope`），函数体改为 `scope.ownerDocument.querySelector('.emap-map-list-insert')`；四个调用点改成 `insertLine(screen.getByTestId('map-list'))`；`aria-describedby` 目标查询改成 `row.ownerDocument.getElementById(...)`（`row` 就是第 147 行刚取到的那一行）。
- **`mapView.maplist.test.tsx`（1 处）**：`初始焦点在取消按钮` 用例新增 `const cancelButton = screen.getByTestId('map-list-delete-cancel');`，焦点断言改成 `cancelButton.ownerDocument.activeElement`。
- 没有写任何 `eslint-disable`，没有改 `eslint.config.js` / `scripts/verify/coreModuleState.js`，没有换查询方式或放松期望值。

### Task 2 — `MapToolbar.labelRender` 的跨行三元改为早返回

- `Select` 的 `labelRender` 由「箭头 + 跨行三元」改成带块体的箭头函数：`if (currentSummary === undefined) { return (<span ... />); }` 之后空一行 `return renderMapLabel(currentSummary, 'map-toolbar-select-label');`。
- 早返回分支的 `<span>` 与原来逐字一致（同样的 `className="emap-toolbar-option"`、`data-test-id="map-toolbar-select-label"`、`title={currentName}`、自闭合）；另一分支仍是同一个 `renderMapLabel` 调用——选中项与未选中态渲染出的 DOM 完全不变。
- 未加 `const summary = currentSummary` 之类的别名，未新增导出符号，未改 `renderMapLabel`；`MapToolbar.tsx` 其余内容（含其它一行的条件渲染）保持原样。
- 改完跑了 `prettier --write`，输出 `(unchanged)`——手改的缩进与换行本就符合 Prettier。

## Task Commits

1. **Task 1: 四个测试文件的 10 处 `document` 改为 `element.ownerDocument`** — `f2fe228` (test)
2. **Task 2: `MapToolbar.labelRender` 的跨行三元改成早返回** — `e426afa` (refactor)

合计 2 个提交、5 个文件（+29 / −23 行）。

## Verify Outputs

```
>> pnpm exec eslint <四个测试文件>                                   （Task 1）
   1 problem (0 errors, 1 warning)                                  exit 0
   唯一 warning：mapView.rail.test.tsx:3 'EditorCore' is defined but never used（改动前就有，超范围未修）

>> pnpm --filter @motajs/editor-impl exec vitest run <四个测试文件>   （Task 1）
   Test Files  4 passed (4)
        Tests  53 passed (53)                                        exit 0

>> pnpm exec eslint packages/libs/editor-impl/src/map/components/MapToolbar.tsx   （Task 2）
   无输出                                                           exit 0

>> pnpm --filter @motajs/editor-impl exec vitest run src/map/__tests__/mapView.toolbar.test.tsx   （Task 2）
   Test Files  1 passed (1)
        Tests  58 passed (58)                                        exit 0

>> pnpm --filter @motajs/editor-impl typecheck
   $ tsc -b                                                          exit 0

>> pnpm lint
   219 problems (0 errors, 219 warnings)                            exit 0
   0 errors 是本任务的目标；219 条 warning 全是仓库既有（react-hooks 依赖提示、any、未用变量等），
   计划明确允许保留。

>> node scripts/verify/coreModuleState.js
   coreModuleState: 真实树 lint 通过（333 个文件，受限规则 error 级 0 条，受限规则任意级别 0 条）
   coreModuleState: 全部断言通过                                     exit 0

>> pnpm --filter @motajs/editor-impl exec vitest run src/map
   Test Files  46 passed (46)
        Tests  772 passed (772)                                      exit 0

>> pnpm exec prettier --check <5 个改动文件>
   All matched files use Prettier code style!                        exit 0
```

补充自查：`git diff 9f6445b..HEAD` 里没有任何 `eslint-disable`；四个测试文件里已无 `(?<![\w.])document\.` 形式的全局引用；`git diff --name-only` 恰好是计划列出的 5 个文件。

Vitest 打印的 `window.getComputedStyle` / `HTMLCanvasElement.getContext` 提示是 jsdom 既有噪音，改动前后都在，两次跑均为 exit 0。

## Deviations from Plan

**无功能 / 行为层面的偏差，计划按原样执行。**

两处无关紧要的说明：

1. `mapView.rail.test.tsx` 里「折叠后焦点回到当前页入口，不落到 document.body」这一行**注释**改成了「不落到 body」。计划正文明确允许两种写法二选一；注释不参与任何门禁，仅为与新写法读起来一致。
2. `const { container } = render(...)` 虽是单个解构，但它是本仓库测试里已经用了 100+ 次的既有写法（`table/` `asset/` 下随处可见），计划正文也逐字指定了这个写法，因此按仓库现状与计划执行，未另造 `const view = render(...)` 的变体。

## Issues Encountered

- `mapView.rail.test.tsx` 第 3 行有一条改动前就存在的 warning（`'EditorCore' is defined but never used`）。按范围边界（只修本次任务直接造成的问题）没有顺手删这个未使用导入；已按 broken-windows 台账要求记入 `.planning/WINDOWS.md`（kind=`lint-warning`），交由后续清理。
- `.gsd/dispatch-isolation-sentinel.json` 是环境侧改动（进入本任务前已是 modified），未纳入任何提交。

## Constraints Honoured

- 只改计划列出的 5 个文件；未动 `eslint.config.js`、`scripts/verify/coreModuleState.js`、任何其它源码或断言。
- 无新增依赖、无导出变化、无新命名符号；LF 换行。
- 未提交文档产物（本 SUMMARY、`PLAN.md`、`STATE.md`、`ROADMAP.md`、`.planning/WINDOWS.md` 均由编排器负责提交）。
- 未使用 worktree、未切换分支、未 `git commit --no-verify`。

## State Files

`STATE.md`、`ROADMAP.md`、`REQUIREMENTS.md` 与 `PLAN.md` 均**未**修改（由编排器负责提交）。

---

*Quick task: 261105-sqg-04-4-lint-document-lint-fix*
*Completed: 2026-11-05*

## Self-Check: PASSED

- SUMMARY.md 已写入磁盘，frontmatter `status: complete`。
- 提交 `f2fe228`、`e426afa` 均已在 `git log` 中（基于 `9f6445b`），`git rev-list --count 9f6445b..HEAD` = 2。
- 5 个改动文件均已提交，工作区无遗留代码改动（仅剩未跟踪的本 quick 目录与既有的 `.gsd` 环境改动）。
- `pnpm lint` 0 error / exit 0、`coreModuleState.js` exit 0、`src/map` 772 条用例全绿、typecheck exit 0、5 文件 Prettier 通过。
