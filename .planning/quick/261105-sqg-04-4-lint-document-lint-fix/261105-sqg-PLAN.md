---
quick_id: 261105-sqg
slug: 04-4-lint-document-lint-fix
date: 2026-11-05
files_modified:
  - packages/libs/editor-impl/src/map/__tests__/mapView.rail.test.tsx
  - packages/libs/editor-impl/src/map/__tests__/mapView.inlineRename.test.tsx
  - packages/libs/editor-impl/src/map/__tests__/mapView.listdrag.test.tsx
  - packages/libs/editor-impl/src/map/__tests__/mapView.maplist.test.tsx
  - packages/libs/editor-impl/src/map/components/MapToolbar.tsx
autonomous: true
requirements: []
---

<objective>
清掉 04.4-05 / 06 / 08 遗留下来的 12 条 ESLint 报错，让阶段可以按「ESLint 零 error」收口。两类问题：

1. **10 处**：四个地图测试文件里直接用了浏览器全局 `document`（`document.activeElement` / `document.querySelectorAll` / `document.getElementById` / `document.body`）。`eslint.config.js` 的 PORT-02 块刻意不豁免测试树，所以这些是真报错。修法是把 `document` 从**已经在作用域里的元素**上取——`element.ownerDocument`，查询/比较的目标与期望值一字不改。
2. **1 个表达式（2 条报错）**：`MapToolbar.tsx` 的 `labelRender` 里那个跨行三元，违反 `@stylistic/multiline-ternary`。改成带早返回的函数体，渲染结果完全不变。

Purpose: 不改任何行为、不放松任何断言、不加一条 `eslint-disable`、不动 `eslint.config.js` 与 `coreModuleState.js`，只把「直接读全局 `document`」换成「从元素取同一个 document」，把「跨行三元」换成「if 早返回」。

Output: 四个测试文件与 `MapToolbar.tsx` 的等价改写；`pnpm lint` 与 `coreModuleState.js` 均以 0 error 退出，`src/map` 测试全绿，`editor-impl` typecheck 通过。
</objective>

<tasks>

<task type="auto">
  <name>Task 1: 四个测试文件的 10 处 `document` 改为 `element.ownerDocument`</name>
  <files>
    packages/libs/editor-impl/src/map/__tests__/mapView.rail.test.tsx
    packages/libs/editor-impl/src/map/__tests__/mapView.inlineRename.test.tsx
    packages/libs/editor-impl/src/map/__tests__/mapView.listdrag.test.tsx
    packages/libs/editor-impl/src/map/__tests__/mapView.maplist.test.tsx
  </files>
  <read_first>
    - packages/libs/editor-impl/src/map/__tests__/mapView.rail.test.tsx（第 213-235 行默认展开用例；第 371-391 行折叠焦点用例）
    - packages/libs/editor-impl/src/map/__tests__/mapView.inlineRename.test.tsx（第 46-54 行 `openRenameInput`；第 72-102 行 Enter / Esc 两条用例）
    - packages/libs/editor-impl/src/map/__tests__/mapView.listdrag.test.tsx（第 121-127 行 `insertLine`；第 140-230 行四个调用点）
    - packages/libs/editor-impl/src/map/__tests__/mapView.maplist.test.tsx（第 444-453 行「初始焦点在取消按钮」用例）
    - eslint.config.js（第 84-141 行 Block A：`no-restricted-globals` 禁 `document`，并明确测试树也要覆盖）
    - AGENTS.md（不用 `import type`；JSDoc 每个参数都要写；局部变量命名不需要另行确认；LF）
  </read_first>
  <action>
    只改这四个测试文件，且**只改下面列出的行**。每条替换都保持「查询的还是同一个 document、比较的还是同一对元素、期望值不变」。

    (a) `mapView.rail.test.tsx`：
    - 在 `it('默认展开且默认页是属性页', ...)` 里（第 218 行），把 `render(<MapPanelView {...createViewProps(store)} />);` 改成 `const { container } = render(<MapPanelView {...createViewProps(store)} />);`（只改这一条用例里的 render，别动其它用例的 render）。
    - 第 234 行 `expect(document.querySelectorAll('.emap-rail-header')).toHaveLength(1);` 改成 `expect(container.ownerDocument.querySelectorAll('.emap-rail-header')).toHaveLength(1);`（`container.ownerDocument` 就是同一个 `document`，查询范围与期望长度完全不变）。
    - 在 `it('折叠后焦点回到当前页入口', ...)` 里，第 386 行前新增一行 `const propertiesTab = screen.getByTestId('map-rail-tab-properties');`，然后把第 386 行改成 `expect(propertiesTab.ownerDocument.activeElement).toBe(propertiesTab);`，把第 387 行改成 `expect(propertiesTab.ownerDocument.activeElement).not.toBe(propertiesTab.ownerDocument.body);`。原注释「折叠后焦点回到当前页入口，不落到 document.body」保持或改成「不落到 body」均可，但注释不参与门禁。

    (b) `mapView.inlineRename.test.tsx`：
    - 第 51 行 `await waitFor(() => expect(document.activeElement).toBe(input));` 改成 `await waitFor(() => expect(input.ownerDocument.activeElement).toBe(input));`（`input` 就是该用例里刚取到的输入框）。
    - 第 85 行与第 101 行两处完全相同的 `await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId('map-list-title-m1')));` 都改成 `await waitFor(() => expect(input.ownerDocument.activeElement).toBe(screen.getByTestId('map-list-title-m1')));`（两处的 `input` 都在各自用例里已声明）。

    (c) `mapView.listdrag.test.tsx`：
    - `insertLine` 增加一个入参，JSDoc 补 `@param`：函数体由 `return document.querySelector('.emap-map-list-insert');` 改为 `return scope.ownerDocument.querySelector('.emap-map-list-insert');`，签名为 `function insertLine(scope: Element): Element | null`。JSDoc 写成「取插入线元素；`@param scope` 查询范围元素（取它的 ownerDocument）；`@returns` 插入线；不存在时为 null」。
    - 四个调用点（第 167、173、203、224 行）由 `insertLine()` 改成 `insertLine(screen.getByTestId('map-list'))`（`map-list` 是每个拖拽用例都已渲染的列表容器，`ownerDocument` 即同一个 `document`，因此「有插入线 / 无插入线」的判定不变）。
    - 第 153 行 `expect(document.getElementById(describedBy ?? '')).not.toBeNull();` 改成 `expect(row.ownerDocument.getElementById(describedBy ?? '')).not.toBeNull();`（`row` 已在第 147 行声明，`aria-describedby` 指向的仍是同一个文档内的节点）。

    (d) `mapView.maplist.test.tsx`：
    - 在 `it('初始焦点在取消按钮', ...)` 里（第 452 行之前、`render(...)` 之后）新增 `const cancelButton = screen.getByTestId('map-list-delete-cancel');`，把第 452 行改成 `await waitFor(() => expect(cancelButton.ownerDocument.activeElement).toBe(cancelButton));`。

    **禁止事项**：不得写 `eslint-disable`；不得改 `eslint.config.js` / `scripts/verify/coreModuleState.js`；不得把断言换成别的查询方式（例如改用 `container.querySelector` 缩窄范围、改用 `toBeInTheDocument`、改用 `focus()` 判断）；不得动这四个文件之外的文件。注意区分：本任务只改**浏览器全局** `document`，像 `mapView.cellMetrics.test.tsx` / `model.*.test.ts` 里那些名为 `document` 的**地图文档局部变量**不是本次目标。
  </action>
  <verify>
    <automated>node -e "const cp=require('child_process');const dir='packages/libs/editor-impl/src/map/__tests__/';const files=['mapView.rail.test.tsx','mapView.inlineRename.test.tsx','mapView.listdrag.test.tsx','mapView.maplist.test.tsx'].map(f=>dir+f);const eslint='pnpm exec eslint '+files.join(' ');console.log('>> '+eslint);const e=cp.spawnSync(eslint,{stdio:'inherit',shell:true});if(e.status!==0){process.exit(1)}const vitest='pnpm --filter @motajs/editor-impl exec vitest run '+files.map(f=>'src/map/__tests__/'+f.split('/').pop()).join(' ');console.log('>> '+vitest);const v=cp.spawnSync(vitest,{stdio:'inherit',shell:true});process.exit(v.status===0?0:1)"</automated>
    <fails_when>eslint 仍报任意 `no-restricted-globals`（`document`）；四个测试文件任一用例失败；为了过 lint 改动了断言目标、期望值或查询范围；出现 `eslint-disable` 或配置改动。</fails_when>
  </verify>
  <done>四个测试文件里不再直接引用全局 `document`；所有焦点 / 查询 / body 断言仍比较同一对节点、同一 document；eslint 对这四个文件 0 error；四个测试文件全绿。</done>
</task>

<task type="auto">
  <name>Task 2: `MapToolbar.labelRender` 的跨行三元改成早返回</name>
  <files>
    packages/libs/editor-impl/src/map/components/MapToolbar.tsx
  </files>
  <read_first>
    - packages/libs/editor-impl/src/map/components/MapToolbar.tsx（第 385-390 行 `currentName` / `currentSummary` 声明；第 410-435 行 `Select` 的 `labelRender`）
    - packages/libs/editor-impl/src/map/components/MapToolbar.tsx（第 363-408 行：组件其余部分保持一行的条件写法，作为风格参照）
    - eslint.config.js（第 72 行 `@stylistic/multiline-ternary` 配置）
    - AGENTS.md（不在函数内定义局部函数；不改输出；LF；Prettier 为格式权威）
  </read_first>
  <action>
    只改 `MapToolbar` 里 `Select` 的 `labelRender` 这一处（第 426-432 行）。把原来的箭头三元：

    `labelRender={(): ReactElement =>` 后面跟 `currentSummary === undefined ? (<span .../>) : (renderMapLabel(...))`

    改成带块体与早返回的箭头函数：`labelRender={(): ReactElement => {` 开启函数体；先写 `if (currentSummary === undefined) { return ( <span className="emap-toolbar-option" data-test-id="map-toolbar-select-label" title={currentName} /> ); }`；然后空一行，写 `return renderMapLabel(currentSummary, 'map-toolbar-select-label');`；最后用 `}}` 收口。函数体内部各语句之间按 Prettier 规则换行即可。

    要求：
    - 早返回分支的 `<span>` 必须与原来逐字一致（同样的 `className`、`data-test-id`、`title={currentName}`、自闭合），另一分支仍是 `renderMapLabel(currentSummary, 'map-toolbar-select-label')`——**渲染出的 DOM 完全不变**。
    - `currentSummary` 是第 390 行的 `const`，`if (currentSummary === undefined) return ...;` 之后 TS 自动收窄，**不得**新增 `const summary = currentSummary` 之类的别名，也不得新增导出符号、不得改 `renderMapLabel`。
    - 只动这一个表达式；`MapToolbar.tsx` 其余内容（尤其其它一行的条件渲染）保持原样。
    - 改完执行 `pnpm exec prettier --write packages/libs/editor-impl/src/map/components/MapToolbar.tsx` 让缩进/换行符合 Prettier（`prettier/prettier` 也是 error）。
    - 禁止 `eslint-disable`；禁止改 `eslint.config.js`。
  </action>
  <verify>
    <automated>node -e "const cp=require('child_process');const cmds=['pnpm exec eslint packages/libs/editor-impl/src/map/components/MapToolbar.tsx','pnpm --filter @motajs/editor-impl exec vitest run src/map/__tests__/mapView.toolbar.test.tsx','pnpm --filter @motajs/editor-impl typecheck'];for(const c of cmds){console.log('>> '+c);const r=cp.spawnSync(c,{stdio:'inherit',shell:true});if(r.status!==0){process.exit(1)}}console.log('OK')"</automated>
    <fails_when>`@stylistic/multiline-ternary` 或 `prettier/prettier` 仍报错；`mapView.toolbar.test.tsx` 失败；`typecheck` 非 0；渲染出的复选框 / 选中项文案与 data-test-id 发生变化；出现 `eslint-disable`。</fails_when>
  </verify>
  <done>`labelRender` 不再含跨行三元；未选中地图时仍渲染带 `data-test-id="map-toolbar-select-label"` 与 `title={currentName}` 的占位 span，选中时仍渲染 `renderMapLabel(...)`；`MapToolbar.tsx` eslint 0 error、工具栏测试绿、typecheck 通过。</done>
</task>

</tasks>

<execution_notes>
- 两个任务改的文件互不重叠，可任意顺序执行；建议先 Task 1 再 Task 2。
- 全部改完后跑整体门禁（见下），确认 `pnpm lint` 的 12 条 error 全部消失、`coreModuleState.js` 恢复 0。
- 不要为了让 lint 过而调整 `eslint.config.js`、`coreModuleState.js` 或任何断言；本计划的全部改动都必须能用「等价的 ownerDocument / 早返回」解释。
</execution_notes>

<verification>
- `pnpm lint` → 退出码 0，**0 error**（既有 warning 允许保留）。
- `node scripts/verify/coreModuleState.js` → 退出码 0。
- `pnpm --filter @motajs/editor-impl exec vitest run src/map` → 全绿。
- `pnpm --filter @motajs/editor-impl typecheck` → 退出码 0。
- `pnpm exec prettier --check` 作用于以下 5 个文件，全部通过：
  - `packages/libs/editor-impl/src/map/__tests__/mapView.rail.test.tsx`
  - `packages/libs/editor-impl/src/map/__tests__/mapView.inlineRename.test.tsx`
  - `packages/libs/editor-impl/src/map/__tests__/mapView.listdrag.test.tsx`
  - `packages/libs/editor-impl/src/map/__tests__/mapView.maplist.test.tsx`
  - `packages/libs/editor-impl/src/map/components/MapToolbar.tsx`
- 除这 5 个文件外无源码改动；仓库中不新增 `eslint-disable` 注释。
</verification>

<risks>
- **只改全局 `document`，别误伤同名局部变量**：`mapView.cellMetrics.test.tsx`、`mapView.canvas.test.tsx`、`model.*.test.ts` 等文件里的 `document` 是地图文档数据，不是浏览器全局；本计划不碰它们。
- **`ownerDocument` 必须仍是同一个文档**：`container` / `input` / `row` / `propertiesTab` / `cancelButton` / `map-list` 都在 `render(...)` 之后取得，`ownerDocument` 与原来的 `document` 是同一个对象；若换成「新建 document」或 `document.implementation` 之类就改变了语义。
- **`insertLine` 的入参**：四个调用点所在的用例都已渲染 `map-list`，改动后仍是同一个文档上的同一条选择器，插入线有无的判定不变；不要顺手把选择器改成容器内查询。
- **`labelRender` 的收窄**：`currentSummary` 本来就是 `const`，早返回后直接用它即可；加中间别名会引入新的名字，没有必要。
- **格式门禁**：Prettier 与 ESLint 都把格式报成 error，改完必须跑一次格式化再检查。
- **不豁免**：PORT-02 的门禁刻意覆盖测试，不能靠改 `eslint.config.js` 或加 `eslint-disable` 绕过。
</risks>

<success_criteria>
- `pnpm lint` 0 error，`node scripts/verify/coreModuleState.js` 退出码 0。
- 四个测试文件不再出现浏览器全局 `document`；焦点、`.emap-rail-header` 计数、`aria-describedby` 目标、删除弹窗初始焦点等断言与改动前完全等价。
- `MapToolbar.tsx` 的 `labelRender` 不再有跨行三元，渲染输出不变。
- `src/map` 全量测试全绿，`editor-impl` typecheck 通过，5 个文件 Prettier 检查通过。
</success_criteria>
