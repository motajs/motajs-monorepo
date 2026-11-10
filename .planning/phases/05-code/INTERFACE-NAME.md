# Phase 5 · 代码编辑 —— 命名登记（INTERFACE-NAME）

> **本文件是 Plan 02–13 的唯一命名来源。未确认前，下面出现的每个名字都只是提案，不得写进代码、计划或配置。**
>
> 规则来源：项目规矩「重要命名先确认」与「先接口、后实现」。本文件只登记**名字与用途**，不写实现、不含任何已锁定的代码片段；
> 方法一律写成 `类名.方法名`，自由函数写裸名。文档语言为简体中文，标识符与路径原样保留。

> **Status: 已确认（2026-11-10，用户回复「确认命名」）** —— 下列全部名字与设计取舍按本文件落盘，不再视为提案；未决 7 条按各自「提案」默认值通过。

---

## 一、总表（Plan 02–13 会落盘的每一个新名字）

| 计划 | 名字 | 类别 | 所属包与路径 | 一句话用途 |
|------|------|------|--------------|------------|
| 02 | `src/code/types.ts` | 文件 | `packages/libs/editor-impl` | 代码面板的域类型（模式、状态、视图状态、组件入参）声明处。 |
| 02 | `src/code/constants.ts` | 文件 | `packages/libs/editor-impl` | 面板类型 id、显示名、默认扩展名、默认语言映射、marker owner、字号范围的不可变常量。 |
| 02 | `src/code/index.ts` | 文件 | `packages/libs/editor-impl` | `./code` 子路径的桶文件，先只转发 types 与 constants。 |
| 02 | `ICodeFragmentWrapper` | 接口 | `src/react/types.ts` | 描述片段两侧的包裹文本（前缀 + 后缀），让语法检查在拼好的整段上跑。 |
| 02 | `CodeFragmentSaveHandler` | 类型别名 | `src/react/types.ts` | 注入源保存回调的类型 `(text: string) => Promise<void>`，失败用 reject 表达。 |
| 02 | `CodeFragmentCancelHandler` | 类型别名 | `src/react/types.ts` | 注入源「已取消」回调的类型 `() => void`，让调用方不必一直等待。 |
| 02 | `ICodeFragmentOpenRequest` | 接口 | `src/react/types.ts` | 打开一个注入源标签所需的全部入参（标题 / 内容 / 语言 / 扩展名 / 包裹 / 保存与取消回调）。 |
| 02 | `ICodePanelOpener` | 接口 | `src/react/capabilities.ts` | 供其他面板「在代码面板里打开一段文本」的能力接口，唯一方法是 `ICodePanelOpener.open`。 |
| 02 | `ITableEditorCapabilities.codePanel` | 接口成员 | `src/react/capabilities.ts` | 表格能力包里指向代码面板打开器的可选字段（替代旧的 `codeEditor`）。 |
| 02 | `ICodeMonacoModule` | 类型别名 | `src/code/types.ts` | `typeof import('@motajs/react-monaco-editor')`，让面板把 Monaco 模块当普通字段持有而不静态引入。 |
| 02 | `CodePanelStatus` | 枚举 | `src/code/types.ts` | 面板数据状态：空 / 读取中 / 就绪 / 读取失败 / 文件已删除。 |
| 02 | `CodePanelMode` | 枚举 | `src/code/types.ts` | 面板模式：文件源 / 注入源。 |
| 02 | `ICodePanelTarget` | 接口 | `src/code/types.ts` | 文件源打开参数里携带的目标（只有一个只读路径）。 |
| 02 | `ICodeCloseDialogState` | 接口 | `src/code/types.ts` | 关闭三态弹窗的可见状态（是否打开 / 是否保存中 / 错误文本）。 |
| 02 | `ICodePendingConflict` | 接口 | `src/code/types.ts` | 外部变化冲突弹窗对应的待处理变化（只记路径）。 |
| 02 | `ICodeEditorCapabilities` | 接口 | `src/code/types.ts` | 宿主可注入给代码面板的配置：可打开扩展名集合与语言映射覆盖表。 |
| 02 | `ICodePanelViewState` | 接口 | `src/code/types.ts` | 视图渲染需要的整份可渲染快照（store 的唯一值类型）。 |
| 02 | `ICodePanelViewProps` | 接口 | `src/code/types.ts` | 面板根视图的全部入参：状态 store、Monaco 模块、左栏浏览器的加载 / 过滤 / 打开回调、各工具栏回调。 |
| 02 | `ICodeToolbarProps` | 接口 | `src/code/types.ts` | 工具栏的入参：保存 / 格式化 / 常用命令 / 外观的回调与禁用态、路径与模式标记、未保存标记。 |
| 02 | `ICodeAppearancePopoverProps` | 接口 | `src/code/types.ts` | 外观浮层的入参：字号、加粗值与两个变更回调。 |
| 02 | `ICodeStatusBlockProps` | 接口 | `src/code/types.ts` | 右栏状态块的入参：状态、标题 / 说明文案与「重试」回调。 |
| 02 | `CODE_PANEL_TYPE_ID` | 常量 | `src/code/constants.ts` | 面板类型唯一标识 `'code'`，外壳注册与打开都按它找类型。 |
| 02 | `CODE_PANEL_NAME` | 常量 | `src/code/constants.ts` | 面板显示名「代码编辑器」，出现在空白标签的类型选择与资源管理器候选里。 |
| 02 | `DEFAULT_CODE_EXTENSIONS` | 常量 | `src/code/constants.ts` | 默认可打开扩展名集合（`ts/tsx/js/jsx/json/jsonc`，小写不带点）。 |
| 02 | `DEFAULT_CODE_LANGUAGE_MAP` | 常量 | `src/code/constants.ts` | 扩展名到 Monaco 语言 id 的默认映射。 |
| 02 | `CODE_MARKER_OWNER` | 常量 | `src/code/constants.ts` | 本面板发布语法 marker 的 owner 名，清理时按它定位。 |
| 02 | `CODE_DEFAULT_FONT_SIZE` | 常量 | `src/code/constants.ts` | 编辑器默认字号（14）。 |
| 02 | `CODE_FONT_SIZE_MIN` | 常量 | `src/code/constants.ts` | 编辑器允许的最小字号（10）。 |
| 02 | `CODE_FONT_SIZE_MAX` | 常量 | `src/code/constants.ts` | 编辑器允许的最大字号（32）。 |
| 03 | `codeExtensionOf` | 函数 | `src/code/monaco/language.ts` | 从路径取小写扩展名；无扩展名返回空串。 |
| 03 | `codeLanguageOf` | 函数 | `src/code/monaco/language.ts` | 扩展名到 Monaco 语言 id：先看宿主覆盖表，再看内置映射，都没有则纯文本。 |
| 03 | `codeModelUriOf` | 函数 | `src/code/monaco/language.ts` | 生成带真实扩展名、并按面板实例隔离的 Monaco 模型地址。 |
| 03 | `composeFragmentText` | 函数 | `src/code/monaco/fragment.ts` | 把「前缀 + 片段 + 后缀」拼成只用于诊断的检查文本。 |
| 03 | `clipDiagnosticsToFragment` | 函数 | `src/code/monaco/fragment.ts` | 把检查文本上的诊断裁剪并换算到片段坐标，片段外的直接丢弃。 |
| 03 | `ICodeFragmentDiagnostic` | 接口 | `src/code/monaco/fragment.ts` | 裁剪函数的输入形状（起点 / 长度 / 文案）。 |
| 03 | `ICodeFragmentMarkerSpan` | 接口 | `src/code/monaco/fragment.ts` | 裁剪函数的输出形状（片段内起止 / 文案）。 |
| 03 | `parseCodeJson` | 函数 | `src/code/monaco/json.ts` | 判断一段 JSON / JSONC 文本能否解析（允许注释与尾逗号）。 |
| 03 | `ICodeJsonParseResult` | 接口 | `src/code/monaco/json.ts` | JSON 解析结果（成功标志 + 失败原因）。 |
| 03 | `language.test.ts` | 测试文件 | `src/code/__tests__/` | 语言映射与模型地址的单元测试。 |
| 03 | `fragment.test.ts` | 测试文件 | `src/code/__tests__/` | 片段拼接与诊断裁剪的单元测试。 |
| 03 | `json.test.ts` | 测试文件 | `src/code/__tests__/` | JSON / JSONC 门禁的单元测试。 |
| 04 | `codePanel.ts` | 文件 | `src/code/` | 代码面板数据层（类 `CodePanel`）所在文件。 |
| 04 | `codePanelType.ts` | 文件 | `src/code/` | 面板类型工厂与图标所在文件。 |
| 04 | `CodePanel` | 类 | `src/code/codePanel.ts` | 代码面板数据层，实现 `IEditorPanel`，持有全部可变状态。 |
| 04 | `createCodePanelType` | 函数 | `src/code/codePanelType.ts` | 把宿主能力闭包进面板类型对象并冻结返回的工厂。 |
| 04 | `createCodeIcon` | 函数 | `src/code/codePanelType.ts` | 生成面板类型图标（内联 SVG 文档图标，16×16）。 |
| 04 | `CodePanel.initialize` | 方法 | `src/code/codePanel.ts` | 幂等初始化：懒加载 Monaco、建模型作用域、订阅待写路径、按打开参数打开文件。 |
| 04 | `CodePanel.setTarget` | 方法 | `src/code/codePanel.ts` | 记录文件源目标路径，不读文件。 |
| 04 | `CodePanel.setFragment` | 方法 | `src/code/codePanel.ts` | 接收注入源请求，切换到注入源模式（由 Plan 09 落地）。 |
| 04 | `CodePanel.openFile` | 方法 | `src/code/codePanel.ts` | 文件源唯一的读文件入口：去重、脏拦截、读资源、建模型、登记路径。 |
| 04 | `CodePanel.handleFileOpen` | 方法 | `src/code/codePanel.ts` | 视图里点文件行的回调入口（由 Plan 05 落地），只转调打开流程。 |
| 04 | `CodePanel.save` | 方法 | `src/code/codePanel.ts` | 唯一保存入口：JSON 门禁、写缓冲并立刻落盘（文件源）或调保存回调（注入源）。 |
| 04 | `CodePanel.formatDocument` | 方法 | `src/code/codePanel.ts` | 调封装库的格式化能力处理当前文档。 |
| 04 | `CodePanel.runCommand` | 方法 | `src/code/codePanel.ts` | 按固定的六个命令键执行 Monaco 自带的编辑动作。 |
| 04 | `CodePanel.setFontSize` | 方法 | `src/code/codePanel.ts` | 更新编辑器字号并发布；越界时回退上一个合法值。 |
| 04 | `CodePanel.setFontBold` | 方法 | `src/code/codePanel.ts` | 切换编辑器加粗并发布。 |
| 04 | `CodePanel.isDirty` | 方法 | `src/code/codePanel.ts` | 判断「未保存」：内容与基线不同，或该路径仍在写缓冲里（Plan 05 落地）。 |
| 04 | `CodePanel.refreshPendingWrites` | 方法 | `src/code/codePanel.ts` | 接收待写路径集合，维护「未保存」的第二来源（Plan 05 落地）。 |
| 04 | `CodePanel.discardConflict` | 方法 | `src/code/codePanel.ts` | 冲突弹窗选「放弃我的改动并刷新」时的处理（Plan 06 落地）。 |
| 04 | `CodePanel.keepConflict` | 方法 | `src/code/codePanel.ts` | 冲突弹窗选「保留我的改动」时的处理（Plan 06 落地）。 |
| 04 | `CodePanel.onResourceChange` | 方法 | `src/code/codePanel.ts` | 资源层变化通知：按路径分流为静默重读 / 冲突 / 删除（Plan 06 落地）。 |
| 04 | `CodePanel.onRequestClose` | 方法 | `src/code/codePanel.ts` | 关闭标签时决定关闭三态（Plan 06 落地）。 |
| 04 | `CodePanel.settleCloseDialog` | 方法 | `src/code/codePanel.ts` | 结算关闭三态弹窗：成功收起，失败留在屏上显示原因（Plan 06 落地）。 |
| 04 | `CodePanel.handleCloseChoice` | 方法 | `src/code/codePanel.ts` | 处理三态选择（保存并关闭 / 不保存关闭 / 取消）与注入源取消回调（Plan 06 落地）。 |
| 04 | `CodePanel.onDiscard` | 方法 | `src/code/codePanel.ts` | 外壳投递「不保存关闭」时清待写与脏；注入源再回调取消（Plan 06 落地）。 |
| 04 | `CodePanel.onSwitchOut` | 方法 | `src/code/codePanel.ts` | 切走标签时的落盘点：文件源写进缓冲且不抛错，注入源直接返回（Plan 06 落地）。 |
| 04 | `CodePanel.render` | 方法 | `src/code/codePanel.ts` | 返回构造期创建一次的视图组件，避免每次渲染重挂。 |
| 04 | `CodePanel.getTitle` | 方法 | `src/code/codePanel.ts` | 标签标题：文件源取文件名，注入源取请求标题。 |
| 04 | `CodePanel.dispose` | 方法 | `src/code/codePanel.ts` | 退订、销毁模型作用域、清理定时器。 |
| 04 | `CodePanel.publish` | 方法 | `src/code/codePanel.ts` | 把实例状态整体合并进视图 store 的唯一发布通道。 |
| 04 | `components/CodePanelView.tsx` | 文件 | `src/code/components/` | 面板根视图组件所在文件。 |
| 04 | `components/index.ts` | 文件 | `src/code/components/` | 组件目录的桶文件。 |
| 04 | `code.css` | 文件 | `src/code/` | 本面板全部新样式的样式表。 |
| 04 | `fixtures.ts` | 测试文件 | `src/code/__tests__/` | 面板测试的夹具（假文件系统 + 测试外壳）。 |
| 04 | `fakeMonaco.tsx` | 测试文件 | `src/code/__tests__/` | Monaco 封装库的测试替身（不加载真 Monaco）。 |
| 04 | `FakeFileSystem` | 测试替身 | `src/code/__tests__/fixtures.ts` | 自持的内存文件系统，可让读写失败或挂起。 |
| 04 | `createCodeHarness` | 测试辅助函数 | `src/code/__tests__/fixtures.ts` | 装配并初始化外壳的最小测试环境。 |
| 04 | `codePanel.test.tsx` | 测试文件 | `src/code/__tests__/` | 文件源模式的端到端测试。 |
| 04 | `codePanelType.test.ts` | 测试文件 | `src/code/__tests__/` | 候选判定与打开参数的单测。 |
| 05 | `codePanel.save.test.tsx` | 测试文件 | `src/code/__tests__/` | 保存语义（重建 / JSON 门禁 / 失败 / 并发）的测试。 |
| 05 | `codePanel.navigation.test.tsx` | 测试文件 | `src/code/__tests__/` | 文件导航与脏拦截的测试。 |
| 06 | `codePanel.external.test.tsx` | 测试文件 | `src/code/__tests__/` | 外部变化与冲突处理的测试。 |
| 06 | `codePanel.close.test.tsx` | 测试文件 | `src/code/__tests__/` | 关闭三态与切走落盘的测试。 |
| 07 | `CodePanelView` | 组件 | `src/code/components/CodePanelView.tsx` | 面板根视图：工具栏、通知行、左右栏、状态块、两个共享弹窗。 |
| 07 | `CodeToolbar` | 组件 | `src/code/components/CodeToolbar.tsx` | 工具栏：保存、格式化、常用命令、路径或模式标记、未保存、外观。 |
| 07 | `CodeAppearancePopover` | 组件 | `src/code/components/CodeAppearancePopover.tsx` | 外观浮层：字号与加粗。 |
| 07 | `CodeStatusBlock` | 组件 | `src/code/components/CodeStatusBlock.tsx` | 右栏状态块：未选文件 / 读取中 / 读取失败 / 已删除。 |
| 07 | `CodeToolbar.tsx` | 文件 | `src/code/components/` | 工具栏组件所在文件。 |
| 07 | `CodeAppearancePopover.tsx` | 文件 | `src/code/components/` | 外观浮层组件所在文件。 |
| 07 | `CodeStatusBlock.tsx` | 文件 | `src/code/components/` | 状态块组件所在文件。 |
| 07 | `codeToolbar.test.tsx` | 测试文件 | `src/code/__tests__/` | 工具栏行为的组件测试。 |
| 07 | `codePanelView.test.tsx` | 测试文件 | `src/code/__tests__/` | 根视图布局与分支的组件测试。 |
| 08 | `diagnostics.ts` | 文件 | `src/code/monaco/` | 语法诊断接线模块所在文件。 |
| 08 | `publishSyntaxDiagnostics` | 函数 | `src/code/monaco/diagnostics.ts` | 取 worker 的语法诊断，过滤并换算后以本面板 owner 发布 marker。 |
| 08 | `jsonDefaults` | 模块导出常量 | `packages/libs/react-monaco-editor/lib/languageScope.ts`（经 `lib/index.ts` 再导出） | JSON / JSONC 诊断选项的唯一入口（转出 Monaco 的 `jsonDefaults`）。 |
| 08 | `diagnostics.test.ts` | 测试文件 | `src/code/__tests__/` | 诊断映射与片段范围的单测。 |
| 08 | `codePanel.diagnostics.test.tsx` | 测试文件 | `src/code/__tests__/` | 面板诊断接线、失败降级与生命周期的测试。 |
| 09 | `codePanel.modes.test.tsx` | 测试文件 | `src/code/__tests__/` | 注入源模式的保存 / 取消 / 只读 / 片段范围测试。 |
| 09 | `codePanel.open.test.tsx` | 测试文件 | `src/code/__tests__/` | 注入源打开与「每次新开标签」的测试。 |
| 10 | `TablePanel.openCurrentViewInCodeEditor` | 方法（既有，改签名） | `src/table/tablePanel.ts` | 表格工具栏「在代码编辑器中打开」的入口，改为调用代码面板打开器并在保存回调里解析写回。 |
| 10 | `TableGridOpenCodeHandler` | 类型别名（既有，改指向） | `src/shared/schemaForm/components/TableGrid.tsx` | 表格网格里「打开代码编辑器」回调的类型，改为指向新的代码面板打开器。 |
| 10 | `externalEditor.test.tsx` | 测试文件（迁移） | `src/table/__tests__/` | 表格外部编辑器的请求形状与写回断言。 |
| 10 | `behaviour.uat.test.tsx` | 测试文件（迁移） | `src/table/__tests__/` | 表格行为验收里两处假打开器改成新形状。 |
| 11 | `codeDemo.ts` | 文件 | `packages/apps/editor-dev/src/demo/` | 开发宿主的代码面板演示：演示文件、seed、打开器、菜单。 |
| 11 | `ICodeDemoFile` | 接口 | `apps/editor-dev/src/demo/codeDemo.ts` | 一份演示文件的形状（路径 + 内容）。 |
| 11 | `CODE_DEMO_FILES` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 全部演示文件的只读清单。 |
| 11 | `CODE_DEMO_ITEM_PATH` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 演示主文件 `src/content/item.ts` 的路径。 |
| 11 | `CODE_DEMO_ITEM_200` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | `item200` 片段的演示文本。 |
| 11 | `CODE_DEMO_ITEM_201` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | `item201` 片段的演示文本。 |
| 11 | `CODE_DEMO_ITEM_TEXT` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 包含两个片段与标记行的整份 `item.ts` 演示文本。 |
| 11 | `CODE_DEMO_VIEW_PATH` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 含 JSX 的 `.tsx` 演示文件路径，用来验证模型扩展名。 |
| 11 | `CODE_DEMO_JSONC_PATH` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 含注释与尾逗号的 `.jsonc` 演示文件路径。 |
| 11 | `seedCodeDemo` | 函数 | `apps/editor-dev/src/demo/codeDemo.ts` | 把全部演示文件写进开发宿主的内存文件系统。 |
| 11 | `createCodePanelOpener` | 函数 | `apps/editor-dev/src/demo/codeDemo.ts` | 用外壳「开空白标签 + 打开面板」实现代码面板打开器（不传路径去重键）。 |
| 11 | `registerCodeDemo` | 函数 | `apps/editor-dev/src/demo/codeDemo.ts` | 注册「编辑片段 item200 / item201」两个演示菜单，并在保存时把片段拼回整份文件。 |
| 11 | `CODE_DEMO_ITEM_200_MENU_ID` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 演示菜单项「编辑片段 item200」的稳定 id。 |
| 11 | `CODE_DEMO_ITEM_200_MENU_TITLE` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 演示菜单项「编辑片段 item200」的中文标题。 |
| 11 | `CODE_DEMO_ITEM_201_MENU_ID` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 演示菜单项「编辑片段 item201」的稳定 id。 |
| 11 | `CODE_DEMO_ITEM_201_MENU_TITLE` | 常量 | `apps/editor-dev/src/demo/codeDemo.ts` | 演示菜单项「编辑片段 item201」的中文标题。 |
| 11 | `main.tsx`（改动） | 文件 | `packages/apps/editor-dev/src/` | 注册代码面板、seed 演示文件、注入打开器、删除旧 Provider。 |
| 11 | `fakeMonaco.tsx` | 测试文件 | `apps/editor-dev/src/__tests__/` | 开发宿主侧的 Monaco 测试替身（与面板侧同名同形，各自持有）。 |
| 11 | `devHostCodeEditor.test.tsx` | 测试文件（重写） | `apps/editor-dev/src/__tests__/` | 开发宿主的端到端断言：打开、编辑、保存、切换、注入源、组合根。 |
| 11 | `devHostAsset.test.tsx` | 测试文件（迁移） | `apps/editor-dev/src/__tests__/` | 去掉旧 Provider 包裹，改用能力提供者注入代码面板打开器。 |
| 12 | `05-VALIDATION.md`（改动） | 文档 | `.planning/phases/05-code/` | 验证策略回填与签核。 |
| 12 | `05-UAT.md` | 文档 | `.planning/phases/05-code/` | 九步人工验收清单（操作 / 预期 / 结果留空）。 |
| 13 | `duplicatePath.test.tsx` | 测试文件（迁移） | `src/table/__tests__/` | 重复路径用例改走新打开器的请求捕获。 |
| 13 | `panelSync.uat.test.tsx` | 测试文件（迁移） | `src/table/__tests__/` | 面板同步验收用例改走新打开器的请求捕获。 |
| 13 | `schemaMode.test.tsx` | 测试文件（迁移） | `src/table/__tests__/` | schema 视图的打开与「非法 JSON 不写回」断言改走新打开器。 |

### 附：退役名字（本阶段删除，不得在新代码里复用）

| 名字 | 类别 | 位置 | 处置 |
|------|------|------|------|
| `ICodeEditorOpener` | 接口 | `src/react/capabilities.ts` | Plan 10 删除，不留兼容层。 |
| `ICodeEditorOpenRequest` | 接口 | `src/react/types.ts` | Plan 10 删除。 |
| `ITableEditorCapabilities.codeEditor` | 接口成员 | `src/react/capabilities.ts` | Plan 10 改名为 `codePanel`。 |
| `devCodeEditor.tsx` | 文件 | `apps/editor-dev/src/demo/` | Plan 11 删除。 |
| `DevCodeEditorProvider` | 组件 | `apps/editor-dev/src/demo/devCodeEditor.tsx` | Plan 11 随文件删除。 |
| `dev-code-editor` / `dev-code-editor-confirm` / `dev-code-editor-cancel` / `dev-code-editor-text` | test id | 开发宿主旧实现 | Plan 11 随文件删除；新面板不复用这些 id。 |

---

## 二、逐计划命名登记

## §Plan 02 · 接口与常量（只声明，零行为）

- `src/code/types.ts` —— 代码面板的全部域类型声明处。
- `src/code/constants.ts` —— 面板类型的 id / 显示名与全部默认常量。
- `src/code/index.ts` —— `./code` 子路径的桶文件，本计划只转发 types 与 constants。
- `ICodeFragmentWrapper` —— 片段两侧的包裹文本（`prefix` + `suffix`），供诊断在整段上运行；调用方不给时注入源只做高亮。
- `CodeFragmentSaveHandler` —— 注入源保存回调的类型，参数是**可见片段文本**，返回的 Promise 拒绝即保存失败。
- `CodeFragmentCancelHandler` —— 注入源「已取消」信号的回调类型，用户选「不保存关闭」时调用。
- `ICodeFragmentOpenRequest` —— 打开注入源标签的请求对象：标题、内容、可选语言、可选扩展名、可选包裹、可选保存回调、可选取消回调。
- `ICodePanelOpener` —— 其他面板触达代码面板的能力接口，唯一方法是 `ICodePanelOpener.open`（每次新开标签、不参与路径去重）。
- `ITableEditorCapabilities.codePanel` —— 表格能力包里的代码面板打开器字段（旧字段 `codeEditor` 在 Plan 10 才删）。
- `ICodeMonacoModule` —— 类型别名 `typeof import('@motajs/react-monaco-editor')`，让面板把 Monaco 模块存成实例字段而不静态引入。
- `CodePanelStatus` —— 枚举，成员 `Empty` / `Loading` / `Ready` / `Error` / `Deleted`（数字值，大驼峰）。
- `CodePanelMode` —— 枚举，成员 `FileSource` / `FragmentSource`（数字值，大驼峰）。
- `ICodePanelTarget` —— 文件源打开参数里的目标对象，只有一个只读 `path`。
- `ICodeCloseDialogState` —— 关闭三态弹窗的可见状态：是否打开、是否保存中、错误文案。
- `ICodePendingConflict` —— 外部变化冲突的待处理记录，只记路径。
- `ICodeEditorCapabilities` —— 宿主可注入的配置：`extensions`（整份替换内置扩展名集合）与 `languageMap`（按扩展名逐键覆盖内置映射）。
- `ICodePanelViewState` —— 视图的整份可渲染快照，字段为 status / mode / path / title / languageId / dirty / saving / notice / noticeError / readOnly / monacoReady / reloadToken / fontSize / bold / closeDialog / conflict。
- `ICodePanelViewProps` —— 根视图入参：状态 store、Monaco 模块、左栏浏览器的加载 / 过滤 / 打开回调、各工具栏回调。
- `ICodeToolbarProps` —— 工具栏入参：保存 / 格式化 / 常用命令 / 外观的回调与禁用态、路径与模式标记、未保存标记。
- `ICodeAppearancePopoverProps` —— 外观浮层入参：字号、加粗值与两个变更回调。
- `ICodeStatusBlockProps` —— 状态块入参：状态、标题 / 说明文案与「重试」回调。
- `CODE_PANEL_TYPE_ID` —— 面板类型唯一标识 `'code'`。
- `CODE_PANEL_NAME` —— 面板显示名「代码编辑器」。
- `DEFAULT_CODE_EXTENSIONS` —— 默认可打开扩展名集合 `ts / tsx / js / jsx / json / jsonc`。
- `DEFAULT_CODE_LANGUAGE_MAP` —— 扩展名到 Monaco 语言 id 的默认映射（`ts/tsx → typescript`、`js/jsx → javascript`、`json/jsonc → json`）。
- `CODE_MARKER_OWNER` —— 本面板发布语法 marker 的 owner 名。
- `CODE_DEFAULT_FONT_SIZE` —— 默认字号 14。
- `CODE_FONT_SIZE_MIN` —— 最小字号 10。
- `CODE_FONT_SIZE_MAX` —— 最大字号 32。

> 说明：扩展名表与语言映射必须写成不可变常量（`Object.freeze(...)` 或 `as const`），因为门禁禁止模块级可变容器。

## §Plan 03 · 三块纯逻辑 + 单测

- `src/code/monaco/language.ts` —— 扩展名、语言、模型地址三个纯函数所在文件。
- `codeExtensionOf` —— 从路径取最后一个点之后的小写扩展名；无点、点在末尾、点后为空都返回空串。
- `codeLanguageOf` —— 先查宿主覆盖表、再查内置映射，决定 Monaco 语言 id；都没有时回退纯文本。
- `codeModelUriOf` —— 生成模型地址：带真实扩展名（`.tsx` / `.jsx` 不能被默认成 `.js`），并按面板实例 id 隔离，避免两个标签共用同一个模型。
- `src/code/monaco/fragment.ts` —— 片段包裹与诊断裁剪两个纯函数所在文件。
- `composeFragmentText` —— 把前缀、片段、后缀拼成检查文本；没有包裹时原样返回片段。
- `clipDiagnosticsToFragment` —— 按字符偏移把诊断换算到片段坐标：完全落在片段外的丢弃，跨边界的夹到片段范围内。
- `ICodeFragmentDiagnostic` —— 裁剪函数的输入（起点 / 长度 / 文案），只读。
- `ICodeFragmentMarkerSpan` —— 裁剪函数的输出（片段内起止 / 文案），只读。
- `src/code/monaco/json.ts` —— JSON / JSONC 解析门禁所在文件。
- `parseCodeJson` —— 判断文本能否解析（允许注释与尾逗号）；成功给成功标志，失败给可直接拼进提示的原因。
- `ICodeJsonParseResult` —— 解析结果形状（`ok` 与可选 `error`）。
- `src/code/__tests__/language.test.ts` —— 语言映射与模型地址的单元测试。
- `src/code/__tests__/fragment.test.ts` —— 片段拼接与诊断裁剪的单元测试。
- `src/code/__tests__/json.test.ts` —— JSON / JSONC 门禁的单元测试。

## §Plan 04 · 面板骨架（端到端竖切）

- `src/code/codePanel.ts` —— 面板数据层文件。
- `CodePanel` —— 代码面板的数据层类，实现 `IEditorPanel`，全部可变状态放实例字段。
- `src/code/codePanelType.ts` —— 面板类型工厂文件。
- `createCodePanelType` —— 把宿主能力闭包进面板类型对象并冻结返回的工厂。
- `createCodeIcon` —— 生成面板类型图标（内联 SVG 文档图标，16×16、跟随文字颜色）。
- `CodePanel.initialize` —— 幂等初始化：懒加载 Monaco 模块、创建模型作用域、订阅待写路径、按打开参数打开文件。
- `CodePanel.setTarget` —— 只记目标路径，不读文件（读文件统一在初始化之后）。
- `CodePanel.setFragment` —— 注入源模式的入口（本计划先留空实现，Plan 09 落地）。
- `CodePanel.openFile` —— 文件源唯一读文件入口：先问外壳是否已在别的标签打开、再拦脏、再读资源、建模型、登记路径。
- `CodePanel.handleFileOpen` —— 视图点文件行的回调入口（Plan 05 落地），只转调打开流程。
- `CodePanel.save` —— 唯一保存入口：JSON 门禁、写资源缓冲并立刻落盘（文件源）或调保存回调（注入源）。
- `CodePanel.formatDocument` —— 调封装库的格式化能力处理当前文档。
- `CodePanel.runCommand` —— 按固定的六个命令键执行 Monaco 自带编辑动作，不自行实现编辑逻辑。
- `CodePanel.setFontSize` —— 更新字号并发布；非法值回退上一个合法值。
- `CodePanel.setFontBold` —— 切换加粗并发布。
- `CodePanel.isDirty` —— 「未保存」判定（Plan 05 落地）。
- `CodePanel.refreshPendingWrites` —— 「未保存」的第二来源：该路径是否仍在写缓冲（Plan 05 落地）。
- `CodePanel.discardConflict` —— 冲突弹窗「放弃我的改动并刷新」的处理（Plan 06 落地）。
- `CodePanel.keepConflict` —— 冲突弹窗「保留我的改动」的处理（Plan 06 落地）。
- `CodePanel.onResourceChange` —— 资源层变化的分流入口（Plan 06 落地）。
- `CodePanel.onRequestClose` —— 关闭标签时的三态决策（Plan 06 落地）。
- `CodePanel.settleCloseDialog` —— 结算三态弹窗（Plan 06 落地）。
- `CodePanel.handleCloseChoice` —— 处理三态选择与注入源取消回调（Plan 06 落地）。
- `CodePanel.onDiscard` —— 「不保存关闭」的清理入口（Plan 06 落地）。
- `CodePanel.onSwitchOut` —— 切走标签的唯一落盘点（Plan 06 落地）。
- `CodePanel.render` —— 返回构造期创建一次的视图组件，避免每次渲染重挂。
- `CodePanel.getTitle` —— 标签标题：文件名或请求标题。
- `CodePanel.dispose` —— 退订、销毁模型作用域、清理定时器。
- `CodePanel.publish` —— 把实例状态合并进视图 store 的唯一发布通道。
- `src/code/components/CodePanelView.tsx` —— 根视图组件文件（本计划只做最小可用版本）。
- `src/code/components/index.ts` —— 组件目录桶文件。
- `src/code/code.css` —— 本面板全部新样式（`.ecode-*`）的样式表。
- `src/code/__tests__/fixtures.ts` —— 面板测试夹具文件。
- `FakeFileSystem` —— 自持的内存文件系统测试替身，可让读写失败或挂起（不得从表格测试夹具借用）。
- `createCodeHarness` —— 装配并初始化外壳的最小测试环境。
- `src/code/__tests__/fakeMonaco.tsx` —— Monaco 封装库的测试替身：渲染一个容器 + 文本输入，**不自带任何 test id**。
- `src/code/__tests__/codePanel.test.tsx` —— 文件源模式的端到端测试。
- `src/code/__tests__/codePanelType.test.ts` —— 候选判定与打开参数的单测。

> 路径登记没有独立方法：一律直接调 `IEditorPanelContext.reportResourcePaths`。
> `code-editor` / `code-editor-input` 两个 test id **只由面板在编辑器挂载回调里写到 Monaco 的 DOM 节点与其中的文本输入框**；视图与测试替身都不写这两个 id。

## §Plan 05 · 文件导航与保存语义

- `CodePanel.isDirty` —— 「未保存」判定：内容与基线不同，或该路径仍在写缓冲里。
- `CodePanel.refreshPendingWrites` —— 接收待写路径集合，更新「未保存」的第二来源；只在结果变化时发布。
- `CodePanel.handleFileOpen` —— 视图点文件行的回调入口，转调打开流程（视图不直接碰读文件）。
- `src/code/__tests__/codePanel.save.test.tsx` —— 保存语义测试：删除后重建、JSON 门禁、落盘失败、并发、未改动短路。
- `src/code/__tests__/codePanel.navigation.test.tsx` —— 导航测试：同路径、脏拦截、跳已有标签、路径登记、零字节、换行符、文件顺序。

> 这一节不新增其他名字；`CodePanel.save` / `CodePanel.openFile` 的语义在本计划补齐（保存即落盘、脏时阻止切换、删除后按原路径重建）。

## §Plan 06 · 外部变化与关闭三态

- `CodePanel.onResourceChange` —— 资源层变化通知：当前路径被改 / 被删时，按「干净 → 静默重读、脏 → 冲突弹窗、删除 → 两种删除态」分流；非当前路径只让左栏重读。
- `CodePanel.discardConflict` —— 冲突弹窗「放弃我的改动并刷新」：丢弃草稿并重读外部内容。
- `CodePanel.keepConflict` —— 冲突弹窗「保留我的改动，下次保存覆盖」：保留草稿，把基线换成外部内容。
- `CodePanel.onRequestClose` —— 关闭标签时决定三态：干净直接放行，脏则打开共享关闭弹窗并等待选择。
- `CodePanel.settleCloseDialog` —— 结算关闭弹窗：成功收起并返回结果，失败留在屏上显示「保存失败：{原因}」。
- `CodePanel.handleCloseChoice` —— 把三态选择落到保存 / 丢弃 / 取消，并处理注入源的取消信号。
- `CodePanel.onDiscard` —— 外壳投递「不保存关闭」时清掉待写与脏；注入源再回调调用方一次取消。
- `CodePanel.onSwitchOut` —— 切走标签时的落盘点：文件源把内容写进缓冲且不向外壳抛错；注入源直接返回。
- `src/code/__tests__/codePanel.external.test.tsx` —— 外部变化四态、自写回声、一次只处理一次、读取失败兜底的测试。
- `src/code/__tests__/codePanel.close.test.tsx` —— 关闭三态三支、切走落盘、超长文案兜底的测试。

> 复用且不改名的 test id：`panel-close-dialog` / `panel-close-save` / `panel-close-discard` / `panel-close-cancel` / `panel-close-error` / `panel-conflict-dialog` / `panel-conflict-discard` / `panel-conflict-keep`。

## §Plan 07 · 工具栏、通知行、外观与状态块

- `CodePanelView` —— 面板根视图组件：工具栏、通知行、左右栏、状态块与两个共享弹窗。
- `CodeToolbar` —— 工具栏组件：保存、格式化、常用命令、路径或模式标记、未保存标记、外观按钮。
- `CodeAppearancePopover` —— 外观浮层组件：字号输入与「字体加粗」勾选。
- `CodeStatusBlock` —— 右栏状态块组件：未选文件 / 读取中 / 读取失败 / 已删除。
- `src/code/components/CodeToolbar.tsx` —— 工具栏组件文件。
- `src/code/components/CodeAppearancePopover.tsx` —— 外观浮层组件文件。
- `src/code/components/CodeStatusBlock.tsx` —— 状态块组件文件。
- `src/code/__tests__/codeToolbar.test.tsx` —— 工具栏行为的组件测试。
- `src/code/__tests__/codePanelView.test.tsx` —— 根视图布局与状态分支的组件测试。
- CSS 类：`.ecode-panel` —— 面板根（填满外壳内容区）；`.ecode-toolbar` —— 32px 工具栏；`.ecode-notice` —— 常驻预留的通知行；`.ecode-notice-error` —— 通知行的红字错误态；`.ecode-body` —— 左右栏容器；`.ecode-side` —— 文件浏览器左栏；`.ecode-main` —— 编辑器右栏；`.ecode-state` —— 居中的状态块；`.ecode-path` —— 单行省略的路径标记；`.ecode-unsaved` —— 「未保存」标记；`.ecode-toolbar-spacer` —— 工具栏弹性占位；`.ecode-editor-surface` —— 包裹编辑器的容器（不带 test id）。
- `data-test-id`：`code-toolbar` —— 工具栏；`code-save` —— 保存按钮；`code-format` —— 格式化按钮；`code-commands` —— 常用命令按钮；`code-command-{key}` —— 六个菜单项（`comment` / `definition` / `rename` / `find` / `replace` / `fold`，落在菜单项文字节点上）；`code-path` —— 路径标记；`code-mode` —— 注入源模式标记；`code-unsaved` —— 未保存标记；`code-appearance` —— 外观按钮；`code-font-size` —— 字号输入框；`code-font-bold` —— 加粗勾选框；`code-notice` —— 通知行；`code-body` —— 左右栏容器；`code-side` —— 左栏容器；`code-browser` —— 文件浏览器根（浏览器内部 id 由 `testIdPrefix="code-browser"` 生成，形状不变：`code-browser-toolbar` / `code-browser-current` / `code-browser-crumb-root` / `code-browser-crumb-{path}` / `code-browser-reload` / `code-browser-up` / `code-browser-entry-{path}` / `code-browser-loading` / `code-browser-empty` / `code-browser-error` / `code-browser-retry`）；`code-editor` —— Monaco 容器（**由面板挂载时写到 Monaco 的 DOM 节点**）；`code-editor-input` —— Monaco 的文本输入框（**由面板挂载时设置**）；`code-empty` / `code-empty-title` —— 未选文件状态块；`code-loading` —— 读取中状态块；`code-error` / `code-error-retry` —— 读取失败状态块与重试按钮；`code-deleted` —— 已删除状态块。

## §Plan 08 · 语法诊断接线

- `src/code/monaco/diagnostics.ts` —— 语法诊断接线模块文件。
- `publishSyntaxDiagnostics` —— 取对应语言的 worker 语法诊断，按片段范围过滤 / 换算，再以 `CODE_MARKER_OWNER` 发布 marker 的裸函数。
- `jsonDefaults` —— 封装库新增的模块导出常量：`monaco-editor/languages/features/json/register` 的 `jsonDefaults` 转出，是 JSON / JSONC 诊断选项的唯一入口（封装库的 `monaco` 导出没有顶层 `json`）。
- `src/code/__tests__/diagnostics.test.ts` —— 诊断映射与片段范围的单测。
- `src/code/__tests__/codePanel.diagnostics.test.tsx` —— 面板接线、失败降级、JSON 选项与生命周期的测试。

> 机制说明（供确认）：面板自算语法诊断，并在初始化时**一次性关掉** Monaco 全局 TypeScript 适配器的三项诊断，让 `.ts` / `.tsx` 模型只显示本面板的语法 marker；`javascriptDefaults` 与封装库的主题装配保持不动。JSON / JSONC 的注释与尾逗号按「忽略」处理，保存门禁仍是解析，不看 marker。

## §Plan 09 · 注入源模式

- `CodePanel.setFragment` —— 接收注入源请求：记录模式、标题、内容、语言、扩展名、包裹、保存与取消回调（语言缺省按扩展名或标题推导）。
- `CodePanel.save`（注入源分支） —— 先过 JSON 门禁，再调用保存回调；成功更新基线，失败保留内容与未保存标记。
- `CodePanel.onDiscard`（注入源分支） —— 清草稿并回调调用方一次「已取消」，不动资源缓冲。
- `CodePanel.onRequestClose`（注入源分支） —— 干净关闭返回「不保存关闭」并回调取消，避免调用方一直等待。
- `CodePanel.onSwitchOut`（注入源分支） —— 直接返回：注入源是显式保存模型，切走不触发保存。
- 可见模型的 id 规则 `${instanceId}:fragment` —— 注入源里用户看到、能编辑的片段模型，按面板实例隔离。
- 检查模型的 id 规则 `${instanceId}:check` —— 只用于跑诊断的隐藏模型（内容是「前缀 + 片段 + 后缀」），与可见模型的 id、地址都必须不同。
- `data-test-id`：`code-mode` —— 注入源模式标记，有保存回调时显示「片段编辑」，无保存回调时显示「只读」；注入源不渲染 `code-browser`。
- `src/code/__tests__/codePanel.modes.test.tsx` —— 注入源保存 / 失败 / 取消 / 只读 / 空片段 / 片段范围的测试。
- `src/code/__tests__/codePanel.open.test.tsx` —— 注入源打开与「每次新开标签」的测试。

## §Plan 10 · 退役旧代码编辑器打开器

- `TablePanel.openCurrentViewInCodeEditor` —— 表格工具栏「在代码编辑器中打开」的入口，改为调用代码面板打开器；保存回调里重新解析文本、按数据路径定位当前栏、写回并登记撤销。
- `TableGridOpenCodeHandler` —— 表格网格里「打开代码编辑器」回调的类型别名，改为指向新的代码面板打开器。
- `ITableEditorCapabilities.codePanel` —— 表格能力包里的新字段（本计划把旧 `codeEditor` 字段正式删掉）。
- `src/table/__tests__/externalEditor.test.tsx` —— 迁移后的请求形状与写回断言。
- `src/table/__tests__/behaviour.uat.test.tsx` —— 两处假打开器改成「捕获请求 + 调用保存 / 取消回调」。
- 退役：`ICodeEditorOpener`、`ICodeEditorOpenRequest`、`ITableEditorCapabilities.codeEditor` 在本计划一次性删除，不保留兼容层。

## §Plan 11 · 开发宿主接入

- `packages/apps/editor-dev/src/demo/codeDemo.ts` —— 开发宿主演示的全部内容（演示文件、seed、打开器、菜单）所在文件。
- `ICodeDemoFile` —— 一份演示文件的形状（路径 + 内容）。
- `CODE_DEMO_FILES` —— 全部演示文件的只读清单。
- `CODE_DEMO_ITEM_PATH` —— 演示主文件 `src/content/item.ts` 的路径。
- `CODE_DEMO_ITEM_200` —— `item200` 片段的演示文本。
- `CODE_DEMO_ITEM_201` —— `item201` 片段的演示文本。
- `CODE_DEMO_ITEM_TEXT` —— 含两个片段与 `// --- SYSTEM ITEM … --- //` 标记行的整份演示文本。
- `CODE_DEMO_VIEW_PATH` —— 含 JSX 的 `.tsx` 演示文件路径，用来验证模型扩展名必须带 `x`。
- `CODE_DEMO_JSONC_PATH` —— 含注释与尾逗号的 `.jsonc` 演示文件路径。
- `seedCodeDemo` —— 把演示文件逐个写进开发宿主的内存文件系统。
- `createCodePanelOpener` —— 用外壳「开空白标签 + 打开面板」实现代码面板打开器；注入源不传路径去重键。
- `registerCodeDemo` —— 注册两个片段演示菜单；点击时读出当前整份文件、取出对应片段交给注入源，保存时把新片段拼回原位置并写盘。
- `CODE_DEMO_ITEM_200_MENU_ID` —— 演示菜单项「编辑片段 item200」的稳定 id。
- `CODE_DEMO_ITEM_200_MENU_TITLE` —— 演示菜单项「编辑片段 item200」的中文标题。
- `CODE_DEMO_ITEM_201_MENU_ID` —— 演示菜单项「编辑片段 item201」的稳定 id。
- `CODE_DEMO_ITEM_201_MENU_TITLE` —— 演示菜单项「编辑片段 item201」的中文标题。
- `packages/apps/editor-dev/src/main.tsx`（改动） —— 在渲染前注册代码面板类型、seed 演示文件、注入打开器、删除旧 Provider。
- `packages/apps/editor-dev/src/__tests__/fakeMonaco.tsx` —— 开发宿主侧的 Monaco 测试替身（与面板侧同名同形，各自持有）。
- `packages/apps/editor-dev/src/__tests__/devHostCodeEditor.test.tsx` —— 开发宿主端到端断言：空白标签、带路径打开、编辑保存、脏时切换被拒、切换与切回、表格打开注入源、组合根接线、旧 id 不再出现。
- `packages/apps/editor-dev/src/__tests__/devHostAsset.test.tsx` —— 去掉旧 Provider 包裹，改用能力提供者注入代码面板打开器。
- `@motajs/react-monaco-editor`（`workspace:*`，加入 editor-dev 开发依赖） —— 让测试里的模块替身能从测试文件所在包解析到模块 id。
- 退役：`devCodeEditor.tsx` 删除；`DevCodeEditorProvider` 与 `dev-code-editor*` 系列 test id 一并消失。

## §Plan 12 · 全量门禁与验收回填

- `05-VALIDATION.md`（改动） —— 回填逐任务验证映射与采样率，并签核。
- `05-UAT.md` —— 九步人工验收清单（操作 / 预期 / 结果留空）。
- 本计划不新增产品标识符，只写文档与门禁结果。

## §Plan 13 · 补齐三份表格测试迁移

- `duplicatePath.test.tsx` —— 重复路径用例改成捕获打开请求，并在测试里调用保存 / 取消回调结算。
- `panelSync.uat.test.tsx` —— 面板同步验收用例同上。
- `schemaMode.test.tsx` —— schema 视图的打开与「非法 JSON 不通过保存回调、表格不写回」断言改成新形状。
- 本计划不新增产品标识符，只迁移既有测试。

---

## 三、需要一并确认的设计取舍

以下不是命名，但会随名字一起落盘，执行时按这些口径实现：

1. **注入源保存用两个独立回调**：`onSave(text: string): Promise<void>` 与 `onCancel(): void`；取消**不用** Promise 拒绝表达（拒绝只表示保存失败）。
2. **注入源请求字段**：`title` / `content` / `language?` / `extension?` / `wrapper?`（含 `prefix` + `suffix`）/ `onSave?` / `onCancel?`。
3. **能力字段改名**：`codeEditor` → `codePanel`；旧打开器接口在 Plan 10 一次性删除，**不保留兼容层**。
4. **两个状态枚举**用 `const enum` + 数字 + 大驼峰成员，成员为 `Empty` / `Loading` / `Ready` / `Error` / `Deleted` 与 `FileSource` / `FragmentSource`。
5. **Monaco 懒加载**：只在 `CodePanel.initialize` 里动态引入；测试用模块替身注入，不新增「宿主加载 Monaco」的能力。
6. **打开参数形状**：文件源 `{ target: { path } }`；注入源 `{ fragment: ICodeFragmentOpenRequest }`；`IEditorPanelType.createOpenParam` 只返回文件源那一种。
7. **前缀约定**：CSS 类名 `.ecode-`、test id 前缀 `code-`、文件浏览器 `testIdPrefix="code-browser"`。
8. **方法引用写法**：书面与计划里统一 `类名.方法名`（如 `CodePanel.save`），自由函数写裸名。
9. **语法诊断机制**：面板自算语法诊断，并一次性关掉全局 TypeScript 适配器；旧编辑器依赖的 javascript 默认设置与封装库的主题装配不动。
10. **JSON 诊断入口**：只经封装库重新导出的 `jsonDefaults`；面板不直接依赖 `monaco-editor` 包。

---

## 四、未决 / 需用户拍板

> 这里只列真正需要你表态的条目；其余名字按上面的提案执行即可。

1. **术语「片段编辑」是否保留？** 它出现在注入源模式的工具栏标记与演示菜单标题里。备选叫法：「片段模式」「注入源」。
2. **请求里的 `extension` 字段是否保留？** 保留：调用方显式给出模型扩展名（`.tsx` 这类必须带 `x`，否则语法检查会误报）。不保留：只从 `title` / 内容推导，但片段标题往往不含扩展名，推导会退化成纯文本。
3. **打开器 `ICodePanelOpener.open` 返回 `void` 还是 `Promise<void>`？** 提案是 `void`（语义是「标签已开」，结果经保存 / 取消回调回传）；若要保守，可改成 `Promise<void>`，但同样不等待用户操作。
4. **模式枚举成员叫 `FileSource` / `FragmentSource` 是否可以？** 备选：`File` / `Fragment`，或中文注释里用「文件源 / 注入源」但成员仍用英文。
5. **面板显示名「代码编辑器」是否保留？** 它会出现在空白标签的类型选择与资源管理器候选里。
6. **默认可打开扩展名集合是否就这六个？** 提案 `ts / tsx / js / jsx / json / jsonc`；宿主可整份替换，但默认值会决定「资源管理器里哪些文件能点开」。
7. **演示菜单标题「编辑片段 item200 / 编辑片段 item201」是否可以？** 备选：「编辑 item200 效果」「编辑道具效果（item200）」。

---

*Phase: 5-代码编辑 · 命名登记 · 2026-11-10*
