# Phase 5.1 · 代码编辑 UAT 修复 —— 命名登记（INTERFACE-NAME）

> **本文件是 Plan 02–07 的唯一命名来源。未确认前，下面出现的每个名字都只是提案，不得写进代码、计划或配置。**
>
> 规则来源：项目规矩「重要命名先确认」与「先接口、后实现」。本文件只登记**名字与用途**，不写实现、不含任何可被误当成已锁定代码的代码块；
> 方法一律写成 `类名.方法名`，自由函数写裸名。文档语言为简体中文，标识符与路径原样保留。
>
> **接续关系：** Phase 5 的 `.planning/phases/05-code/INTERFACE-NAME.md` 已于 2026-11-10 确认，其中名字继续有效；
> 本文件只登记**本阶段新增与退役**的名字，不改动任何已确认的既有名字。

> **Status: 已确认（2026-11-11，用户回复「确认命名」）** —— 下列全部名字、文案与设计取舍按本文件落盘，不再视为提案；「需要用户拍板」的 6 条按各自提案默认值通过。

---

## 零、这份文件在解决什么

三条 UAT 反馈要落地成代码，必须先定下每个零件叫什么。本阶段只有三件事：

1. 「代码文件里的一段」不再新开编辑器，改成**跳到那个文件并选中两个标记之间的内容**。
2. 代码面板的 Monaco 主题**跟随外壳**，不再默认深色。
3. 开发宿主增加一个**在面板背后修改文件**的入口，让「外部修改 → 静默重读 / 脏弹冲突」能在浏览器里手动验收。

分工沿用项目规矩：**接口与最小初始化都在 Plan 02（只声明类型、零行为），行为从 Plan 03 起写，打开器的真实实现到 Plan 05 才写，收口文档在 Plan 07。**
本文件就是这条分工的命名依据。

---

## 一、总表（Plan 02–07 会落盘的每一个新名字）

> 类别一栏用：文件 / 接口 / 类型 / 方法 / 函数 / 常量 / 测试文件 / 文档 / 文案；类的实例字段与接口字段统一记为「成员」。

| 计划 | 名字 | 类别 | 所属包与路径 | 一句话用途 |
|------|------|------|--------------|------------|
| 02 | `src/code/monaco/anchor.ts` | 文件 | `packages/libs/editor-impl` | 锚点换算的纯函数文件；本计划只放接口，函数体在 Plan 03 写入。 |
| 02 | `src/code/openParam.ts` | 文件 | `packages/libs/editor-impl` | 把外壳传来的不透明打开参数收窄成「文件区间」形状的纯函数文件；本计划只放接口。 |
| 02 | `ICodeAnchorRange` | 接口 | `src/code/monaco/anchor.ts` | 一次锚点换算得到的两个字符偏移，是「选中哪一段」在文本坐标系里的唯一表达。 |
| 02 | `ICodeRangeOpenTarget` | 接口 | `src/code/openParam.ts` | 打开参数收窄成功后的形状（目标路径 + 锚点选区），供面板照着开文件、选中。 |
| 02 | `ICodeAnchorSelection` | 接口 | `src/code/types.ts` | 两个只读锚点字符串，描述「要选中的那段内容」的上下边界。 |
| 02 | `ICodeFileRangeOpenRequest` | 接口 | `src/react/types.ts` | 调用方打开「文件里的一段」时提交的请求，只描述路径、起点锚点、终点锚点三件事。 |
| 02 | `ICodePanelOpener.openRange` | 方法 | `src/react/capabilities.ts` | 跳到目标文件并选中两个锚点之间的内容；返回 `void`，是本阶段新增的**必选**成员。 |
| 02 | `CodePanelTheme` | 类型 | `src/code/types.ts` | 宿主告诉面板「你的外壳是浅色还是深色」的枚举（`const enum`，数字成员 `Light` / `Dark`）。 |
| 02 | `ICodeEditorCapabilities.theme` | 成员 | `src/code/types.ts` | 宿主按自己的外壳主题注入的可选配置；不给时按浅色处理。 |
| 02 | `ICodePanelViewState.revealToken` | 成员 | `src/code/types.ts` | 选区应用令牌，视图看到它变化就去应用一次选区。 |
| 02 | `ICodePanelViewProps.onRevealSelection` | 成员 | `src/code/types.ts` | 视图回调：令牌变化时请面板把待应用选区真正落到编辑器上。 |
| 03 | `locateAnchorRange` | 函数 | `src/code/monaco/anchor.ts` | 把「整份文本 + 起点锚点 + 终点锚点」换算成两个字符偏移；找不到或区间为空时返回 undefined。 |
| 03 | `readCodeRangeOpenParam` | 函数 | `src/code/openParam.ts` | 从外壳给的不透明记录里读出「目标路径 + 锚点选区」；形状不符时返回 undefined。 |
| 03 | `openParam.selection` | 成员 | 打开参数（`Record<string, unknown>`） | 打开参数的判别键：只有「代码文件里的一段」带它，外壳才额外补投一次打开参数。 |
| 03 | `CodePanel.setSelectionRange` | 方法 | `src/code/codePanel.ts` | 记下「下次要选中的锚点区间」，不清令牌、不读文件。 |
| 03 | `CodePanel.applyPendingSelection` | 方法 | `src/code/codePanel.ts` | 把待应用选区换算成 Monaco 区间，选中、滚动到可见、把焦点交给编辑器。 |
| 03 | `CodePanel.onSwitchIn` | 方法 | `src/code/codePanel.ts` | 既有切入钩子，本阶段起消费可选参数（外壳投递的打开参数）；不传参数时保持原样。 |
| 03 | `ShellSystem.pendingOpenParams` | 成员 | `src/editor-core` `src/shell/shellSystem.ts` | 私有实例字段：记住「这个面板实例还欠一次打开参数」，等切入时投递（不是模块级状态）。 |
| 03 | `ShellSystem.openPanelInTab` | 方法 | `src/shell/shellSystem.ts` | 既有方法，本阶段只在「路径已被别的标签持有」那一支增加投递行为并补 JSDoc，签名不变。 |
| 03 | `ShellSystem.invokeSwitchIn` | 方法 | `src/shell/shellSystem.ts` | 既有方法，本阶段把待投递的打开参数取出来交给面板的切入钩子。 |
| 03 | `src/code/__tests__/anchor.test.ts` | 测试文件 | `packages/libs/editor-impl` | 锚点换算的单元测试：正常、缺锚点、顺序反转、空区间、CRLF、重复锚点取第一对。 |
| 03 | `src/code/__tests__/codePanel.range.test.tsx` | 测试文件 | `packages/libs/editor-impl` | 面板侧的选区测试：新开文件后选中、已打开标签收到选区、锚点缺失提示。 |
| 04 | `CodePanel.applyTheme` | 方法 | `src/code/codePanel.ts` | 私有方法：把注入的主题映射成封装库的主题切换函数，只在初始化时调用一次。 |
| 04 | `src/code/__tests__/codePanel.theme.test.tsx` | 测试文件 | `packages/libs/editor-impl` | 主题测试：缺省浅色、显式深色、只应用一次。 |
| 05 | `createCodePanelOpener.openRange` | 方法 | `packages/apps/editor-dev` `src/demo/codeDemo.ts` | 既有函数返回对象上的方法，本阶段写出真实实现：开空白标签、带路径去重键打开、失败时关掉空标签。 |
| 05 | `CODE_DEMO_ITEM_200_START_ANCHOR` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 演示文件里 `item200` 的起始标记行文本。 |
| 05 | `CODE_DEMO_ITEM_200_END_ANCHOR` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 演示文件里 `item200` 的结束标记行文本。 |
| 05 | `CODE_DEMO_ITEM_201_START_ANCHOR` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 演示文件里 `item201` 的起始标记行文本。 |
| 05 | `CODE_DEMO_ITEM_201_END_ANCHOR` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 演示文件里 `item201` 的结束标记行文本。 |
| 06 | `CODE_DEMO_EXTERNAL_EDIT_MENU_ID` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 「在后台修改文件」演示菜单的稳定 id。 |
| 06 | `CODE_DEMO_EXTERNAL_EDIT_MENU_TITLE` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 该演示菜单的中文标题。 |
| 06 | `appendExternalEditComment` | 函数 | `apps/editor-dev/src/demo/codeDemo.ts` | 读当前文本、追加固定一行注释、直接写进内存文件系统（绕过资源写缓冲，才像「外部」修改）。 |
| 06 | `registerCodeDemo` | 函数 | `apps/editor-dev/src/demo/codeDemo.ts` | 既有注册函数，签名增加第三个参数 `backend: MemoryBackend`，供「后台修改」菜单拿到写入入口。 |
| 07 | `.planning/phases/05.1-uat/05.1-UAT.md` | 文档 | `.planning/phases/05.1-uat/` | 本阶段的人工验收清单（新建，不覆盖 `05-code/05-UAT.md`）。 |
| 05/06 | 「未找到片段位置（可能已被改名或删除）」 | 文案 | 代码面板通知行 | 锚点找不到时的中性提示，不作为错误态标红。 |
| 05 | 「跳到 item200」 | 文案 | 开发宿主演示菜单 | 既有菜单 id 不变，只把标题从「编辑片段 item200」改成它。 |
| 05 | 「跳到 item201」 | 文案 | 开发宿主演示菜单 | 既有菜单 id 不变，只把标题从「编辑片段 item201」改成它。 |
| 06 | 「在后台修改 item.ts」 | 文案 | 开发宿主演示菜单 | 让人一眼知道点下去会改哪个文件。 |

---

## 二、逐计划命名登记

## §Plan 02 · 接口与最小初始化（只声明，零行为）

本计划**只写类型与默认值**，不写任何行为。目的：让 Plan 03–05 的每个任务都能在 `tsc` 绿的前提下推进。

**两个新文件**

- `packages/libs/editor-impl/src/code/monaco/anchor.ts` —— 锚点换算的纯函数文件；与 `language.ts` / `fragment.ts` / `json.ts` 同目录，本计划只放 `ICodeAnchorRange` 与函数签名，函数体留到 Plan 03。放这里的理由：纯字符串逻辑，可脱离 Monaco 单测，也不能放进外壳（外壳不认识文件内容）。
- `packages/libs/editor-impl/src/code/openParam.ts` —— 把外壳投递的不透明打开参数收窄成「文件区间」形状的纯函数文件；本计划只放 `ICodeRangeOpenTarget` 与函数签名。它只管「这个记录像不像一次文件区间请求」，不读文件、不碰 DOM。

**四个接口**

- `ICodeAnchorRange` —— 接口：一次锚点换算得到的两个字符偏移（`startOffset` / `endOffset`，只读）。含义：`startOffset` 是选区起点（起点锚点所在行的**下一行行首**），`endOffset` 是选区终点（终点锚点所在行的**行首**）；两者都基于模型文本的 UTF-16 码元。
- `ICodeRangeOpenTarget` —— 接口：打开参数收窄成功后的结果，只有 `path` 与 `selection` 两个只读字段。它在类型上就表达了「跳到哪个文件、选哪一段」这两件事，除此之外不接受任何字段。
- `ICodeAnchorSelection` —— 接口（放 `src/code/types.ts`）：两个只读锚点字符串 `startAnchor` / `endAnchor`。它既用于面板打开参数，也用于外壳投递给面板的切入参数，两处必须是同一个形状，所以只声明一次。
- `ICodeFileRangeOpenRequest` —— 接口（放 `src/react/types.ts`）：调用方打开「代码文件里的一段」时提交的请求，**只有** `path` / `startAnchor` / `endAnchor` 三个只读字段。放 `react` 层而不是 `code` 层的原因：`ICodePanelOpener` 就在这一层，而能力隔离门禁不允许表格能力去 `import` 代码能力。

**打开器方法**

- `ICodePanelOpener.openRange` —— 方法：跳到目标文件并选中两个锚点之间的内容。返回 `void`（与既有 `ICodePanelOpener.open` 一致，调用方不得假设返回时选区已经应用），并且是**必选**成员。既有 `ICodePanelOpener.open` 的语义与名字都不变，继续只服务「保存要写回调用方数据模型」的表格字段。

**主题相关**

- `CodePanelTheme` —— 类型，写成 `const enum`，数字成员 `Light` / `Dark`（大驼峰）。用途：宿主只用一个值就能表达「我的外壳现在是浅色还是深色」，面板不需要（也不允许）去 DOM 里猜。
- `ICodeEditorCapabilities.theme` —— 成员（可选）：宿主按自己的外壳主题注入；**缺省 `Light`**。开发宿主当前传空对象，因此天然变成浅色，正好修掉「浅色外壳 + 深色编辑器」。

**选区应用的两个成员**

- `ICodePanelViewState.revealToken` —— 成员：选区应用令牌。它与 `reloadToken` 必须分开：`reloadToken` 的语义是「文件系统变了，让左栏重读目录」，拿它当选区令牌会让左栏每次选中都闪一下、丢了当前目录。
- `ICodePanelViewProps.onRevealSelection` —— 成员（回调）：视图在令牌变化时回调面板，由面板把待应用选区落到编辑器上。视图不直接算偏移，也不直接读文件。

**最小初始化（只是默认值 / 空实现，不是行为）**

- `revealToken: 0` —— 视图状态的初值，表示「还没有待应用选区」。
- `onRevealSelection` 空实现 —— 面板构造视图入参时先给一个什么都不做的函数。
- `createCodePanelOpener.openRange` 空实现 —— 开发宿主侧满足类型即可，Plan 05 才写真实实现。
- 5 份表格测试文件共 10 处补 `openRange: vi.fn()` —— 因为 `ICodePanelOpener.openRange` 是必选成员，编译期就要求每份假打开器补齐：
  - `src/table/__tests__/externalEditor.test.tsx` 3 处（1 处类型化的打开器工厂 + 2 处直接写在能力对象里的无名打开器）
  - `src/table/__tests__/behaviour.uat.test.tsx` 1 处
  - `src/table/__tests__/schemaMode.test.tsx` 4 处
  - `src/table/__tests__/panelSync.uat.test.tsx` 1 处
  - `src/table/__tests__/duplicatePath.test.tsx` 1 处
- 已核对：`closeColumn.uat.test.tsx` 与 `layout.uat.test.tsx` 里的假打开器是给 `TablePanel.openSchemaPanel` 用的**表格面板打开器**，不是代码面板打开器，本阶段不动它们。

## §Plan 03 · 外壳投递 + 锚点选中

- `locateAnchorRange` —— 裸函数：把「整份文本 + 起点锚点 + 终点锚点」换算成 `ICodeAnchorRange`。精确子串查找（第一次出现即命中），起点取所在行的下一行行首、终点取所在行的行首，因此选区天然不含两个标记行；找不到、顺序反转、区间为空都返回 undefined。
- `readCodeRangeOpenParam` —— 裸函数：从 `Record<string, unknown>` 里逐字段校验并读出「目标路径 + 锚点选区」；任何一段形状不符就返回 undefined。外壳传来的东西一律按不可信字面量处理，只做类型收窄，不执行、不猜。
- `openParam.selection` —— 打开参数的判别键：只有「代码文件里的一段」这种请求带它，外壳才在「目标文件已经开在某个标签里」时补投一次打开参数。表格、地图、资源面板的打开参数没有这个键，所以它们不会多一次切入（它们的切入钩子会重新拉数据，多一次没有意义）。
- `CodePanel.setSelectionRange` —— 方法：记下「下次要选中的锚点区间」。它不清令牌、不读文件、不碰编辑器，只改实例字段。
- `CodePanel.applyPendingSelection` —— 方法：把待应用选区换算成 Monaco 区间，调 `setSelection` 选中、`revealRangeInCenter` 滚动到可见、`focus` 把焦点交给编辑器；应用完清掉待选区。它必须由视图侧触发（或编辑器挂载时兜底一次），不能在读文件的同步尾部直接做。
- `CodePanel.onSwitchIn` —— 既有方法，本阶段起消费可选参数（外壳投递的打开参数）：参数里有锚点选区就按上面的路径处理；没有参数时与今天完全一样（空实现）。
- `ShellSystem.pendingOpenParams` —— 私有实例字段：实例 id 到「待投递打开参数」的映射。用途：目标标签已在初始化时，切入通知会被推迟，参数必须先存下来；它是实例字段而不是模块级状态（项目门禁禁止模块级可变状态）。
- `ShellSystem.openPanelInTab` —— 既有方法，本阶段只扩展「路径去重命中」那一支的行为并补 JSDoc，**签名不变**：命中已有标签时，若本次打开参数带 `selection`，把它记进 `pendingOpenParams`；持有者已经是活动标签时显式补投一次切入通知。
- `ShellSystem.invokeSwitchIn` —— 既有方法，本阶段在调用面板切入钩子之前读取并清除 `pendingOpenParams`，把参数原样交给面板。

**新增两个测试文件**

- `packages/libs/editor-impl/src/code/__tests__/anchor.test.ts` —— 锚点换算的单元测试。
- `packages/libs/editor-impl/src/code/__tests__/codePanel.range.test.tsx` —— 面板与外壳配合的选区测试。

## §Plan 04 · 主题跟随外壳

- `CodePanel.applyTheme` —— 私有方法：把注入的主题映射成封装库的主题切换调用（浅色 / 深色两档），**只在初始化时调用一次**。之所以在初始化时做：外壳要等面板初始化完成才把面板置为就绪，所以不会出现「先深色闪一下再变浅色」；本阶段也没有运行时切换开关。
- `packages/libs/editor-impl/src/code/__tests__/codePanel.theme.test.tsx` —— 主题测试：缺省浅色、宿主显式给深色、只应用一次。

> 边界说明：面板**不读** `document`（项目门禁对 `editor-core` / `editor-impl` 的全局 `document` 是 error 级）；封装库的默认深色与旧编辑器的行为都不动。

## §Plan 05 · 打开器实现 + 演示菜单改为「跳转并选中」

- `createCodePanelOpener.openRange` —— 既有函数返回对象上的方法，本阶段写出真实实现：开一个空白标签 → 带「目标文件路径」去重键打开代码面板 → 打开失败时把空标签关掉。重复点同一个菜单时，外壳的路径去重会让它落在同一个标签，因此不会出现两个编辑同一个文件的窗口。
- `CODE_DEMO_ITEM_200_START_ANCHOR` —— 常量：演示文件里 `item200` 的起始标记行文本。
- `CODE_DEMO_ITEM_200_END_ANCHOR` —— 常量：演示文件里 `item200` 的结束标记行文本。
- `CODE_DEMO_ITEM_201_START_ANCHOR` —— 常量：演示文件里 `item201` 的起始标记行文本。
- `CODE_DEMO_ITEM_201_END_ANCHOR` —— 常量：演示文件里 `item201` 的结束标记行文本。
  - 这四个常量与既有演示整份文本 `CODE_DEMO_ITEM_TEXT` **共用同一份字面量**：整份文本由这四个常量拼成，标记文本全仓只写一次，避免「锚点写一份、文本写一份」后改一处忘一处。
- 两个既有演示菜单只改标题（菜单 id 不变）：`CODE_DEMO_ITEM_200_MENU_TITLE` → 「跳到 item200」，`CODE_DEMO_ITEM_201_MENU_TITLE` → 「跳到 item201」；点击行为改为调 `createCodePanelOpener.openRange`。

**退役名字（本计划删除，不得在新代码里复用）**

| 名字 | 类别 | 位置 | 处置 |
|------|------|------|------|
| `ICodeDemoBlock` | 接口 | `apps/editor-dev/src/demo/codeDemo.ts` | 删除：片段不再靠字符区间从整份文本里抠出来。 |
| `CODE_DEMO_BLOCK_TERMINATOR` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 删除：不再按 `};` 找片段边界，改用调用方给的锚点。 |
| `locateDemoBlock` | 函数 | `apps/editor-dev/src/demo/codeDemo.ts` | 删除：定位职责归 `locateAnchorRange`。 |
| `extractDemoFragment` | 函数 | `apps/editor-dev/src/demo/codeDemo.ts` | 删除：不再取片段文本，只给锚点。 |
| `spliceDemoFragment` | 函数 | `apps/editor-dev/src/demo/codeDemo.ts` | 删除：不再把片段拼回，保存就是文件的正常保存。 |
| `openDemoFragment` | 函数 | `apps/editor-dev/src/demo/codeDemo.ts` | 删除：菜单直接调 `createCodePanelOpener.openRange`。 |
| `readDemoItemText` | 函数 | `apps/editor-dev/src/demo/codeDemo.ts` | 删除：拼回逻辑一起退役后没有调用者。 |

> 退役是**删除**，不保留兼容层、也不留两条并行代码路径。测试若要断言「选中了哪一段」，改成断言选区范围，而不是断言片段文本。

## §Plan 06 · 开发宿主「在后台修改文件」

- `CODE_DEMO_EXTERNAL_EDIT_MENU_ID` —— 常量：新演示菜单的稳定 id（与另外两个演示菜单同族命名）。
- `CODE_DEMO_EXTERNAL_EDIT_MENU_TITLE` —— 常量：菜单标题「在后台修改 item.ts」。
- `appendExternalEditComment` —— 裸函数：读当前文本、追加固定一行注释、直接写进内存文件系统。两条约束：①必须**绕过资源写缓冲**，否则面板可能把这次写入当成自己保存的回声，永远不会走「外部修改」分支；②追加内容与当前文本必须不同，否则改了等于没改、面板不重读。
- `registerCodeDemo` —— 既有函数，签名增加第三个参数 `backend: MemoryBackend`：菜单的点击回调需要它才能直写文件。组合根已经持有这个实例，不需要新造依赖。

> 边界说明：这个入口**只在开发宿主**，不进产品路径；追加固定一行而不引入计数器，是为了可重复点击、且测试断言稳定。

## §Plan 07 · 收口

- `.planning/phases/05.1-uat/05.1-UAT.md` —— 文档：本阶段的人工验收清单，新建文件，**不覆盖** `05-code/05-UAT.md`（后者作为触发本阶段的原始反馈记录保留）。清单要覆盖：跳到文件并选中、主题跟随外壳、后台修改的干净 / 脏两态、表格片段不回归。

---

## 三、固定文案（本阶段全部新增文案，唯一口径）

| 文案 | 出现位置 | 说明 |
|------|----------|------|
| 「未找到片段位置（可能已被改名或删除）」 | 代码面板通知行 | 锚点找不到时的中性提示，`noticeError` 为假，不标红、不当成保存失败。 |
| 「跳到 item200」 | 开发宿主演示菜单标题 | 既有菜单 id 不变，只换标题。 |
| 「跳到 item201」 | 开发宿主演示菜单标题 | 既有菜单 id 不变，只换标题。 |
| 「在后台修改 item.ts」 | 开发宿主演示菜单标题 | 点下去会追加一行注释并写盘。 |

> 本清单就是文案数量的唯一口径，别处不再写「两条 / 三条」。

---

## 四、需要一并确认的设计取舍

以下不是名字，但会随名字一起落盘，实现时按这些口径走：

1. **选区投递不新增外壳 API 名字。** 复用 `ShellSystem.openPanelInTab` 既有的「路径去重」分支：命中已有标签时，只在打开参数带 `selection` 判别键的情况下，把本次打开参数通过既有的切入通道交给持有者；持有者**已经是活动标签**时显式补投一次（否则外壳会认为「活动实例没变」而根本不触发切入）。这样 `editor-core` 只有行为与 JSDoc 变化，类型面不动。
2. **接口与最小初始化在同一个计划里。** `revealToken` / `onRevealSelection` / `openRange` 一改成必选，就同时补上状态初值、视图回调空实现、开发宿主打开器空实现与 5 份表格测试文件共 10 处替身，保证每个任务的类型检查都能通过。
3. **`ICodePanelOpener.openRange` 必选、返回 `void`。** 代价是 10 处表格测试替身要一次性补空方法；好处是「打开器缺一半能力」不会变成运行期才发现。
4. **锚点用精确子串、不要求唯一。** 只用 `String.prototype.indexOf`，不用正则（调用方给的是标记文本，正则会引入转义与回溯）；起点取第一次出现，终点取起点之后的第一次出现；多命中静默取第一对，不提示、不报错。
5. **选区不含锚点行。** 起点是起点锚点所在行的下一行行首，终点是终点锚点所在行的行首；因此选区会包含正文最后一行的换行符（按行选区的自然结果）。
6. **偏移一律基于模型文本。** 锚点查找与位置换算都用 `model.getValue()` 的结果（UTF-16 码元），不拿面板缓存的读盘文本算；CRLF 不做特殊处理，因为两端用的是同一个坐标系。
7. **主题缺省 `Light`，由宿主经能力注入。** 面板自己映射成浅色 / 深色两档后调用封装库，不改封装库的默认深色，也不在 `editor-impl` 里读 `document`。
8. **外部修改演示直写内存文件系统。** 不走资源写缓冲、不引入计数器，追加固定一行注释，可重复点击。
9. **两个请求类型分开放。** `ICodeAnchorSelection` 放 `src/code/types.ts`；`ICodeFileRangeOpenRequest` 放 `src/react/types.ts`（能力隔离门禁要求打开器请求类型不能来自 `code`）。
10. **方法引用统一写 `类名.方法名`**（如 `CodePanel.applyPendingSelection`、`ShellSystem.openPanelInTab`），自由函数写裸名。
11. **分工：接口定义在 Plan 02，实现从 Plan 03 起，打开器到 Plan 05 才真正可用，收口文档在 Plan 07。** 中途改名会牵动全部后续计划，所以本文件一次列全。

---

## 五、需要用户拍板

只有下面这些真的需要你表态；其余条目按本文件口径执行即可。

1. **`ICodePanelOpener.openRange` 设为必选，是否接受？** 接受 → 5 份表格测试文件共 10 处假打开器一次性补空方法；不接受（改成可选）→ 每个调用方都要判空，「打开器缺一半能力」会变成运行期才发现。
2. **两个演示菜单标题改成「跳到 item200」「跳到 item201」，是否可以？** 备选：「定位 item200 代码」「查看 item200 实现」。
3. **判别键用 `openParam.selection`（与 Phase 5 的 `target` / `fragment` 并列），是否可以？** 备选：`openParam.anchorSelection`。
4. **两个新文件名 `anchor.ts` / `openParam.ts` 是否接受？** 备选：`range.ts` / `codeOpenParam.ts`。
5. **四个演示锚点常量名偏长（如 `CODE_DEMO_ITEM_200_START_ANCHOR`），是否接受？** 备选：`CODE_DEMO_ANCHOR_ITEM_200_START`。
6. **锚点缺失时的提示文案「未找到片段位置（可能已被改名或删除）」是否接受？** 备选：「这段代码的定位标记已不存在」。

---

*Phase: 5.1-代码编辑 UAT 修复 · 命名登记 · 2026-11-11*
