---
phase: 5
status: passed
human_needed: true
verified_at: "2026-11-11T17:26:50Z"
score: "3/3 成功判据（机器层面）"
behavior_unverified: 2
notes: "机器层面无缺口；05-UAT.md 的九步人工验收尚未执行，不计入通过"
---

# Phase 5 验证报告：代码编辑（Monaco）

**目标（ROADMAP §5）：** 用户可编辑代码（Monaco）。
**需求：** CODE-01
**验证方式：** 从目标倒推（goal-backward），只认代码与可复现命令的输出，不采信 SUMMARY 叙述；全部命令由本次验证重新执行。

---

## 三条成功判据

### 判据 1 —— 用户可打开 Monaco 代码编辑器并编辑项目代码

| 环节 | 证据 |
|------|------|
| 面板类型已声明且被顶层注册 | `packages/libs/editor-impl/src/code/codePanelType.ts:53-83`（`createCodePanelType`，`Object.freeze`，`id='code'` / `name='代码编辑器'` / 内联 SVG 图标）；注册点 `packages/apps/editor-dev/src/main.tsx:47` |
| 面板类型出现在空白标签类型选择里 | 宿主把类型注册进 `core.shellSystem.registerPanelType(...)`（`main.tsx:45-47`），空白标签的类型选择读同一份已注册清单 |
| Monaco 真实加载 | `packages/libs/editor-impl/src/code/codePanel.ts:547`（`await import('@motajs/react-monaco-editor')` 懒加载）；`codePanel.ts:551` 建 `MonacoModelScope` |
| 文件内容建模型 | `codePanel.ts:657-664`（按扩展名取语言、按实例 + 路径生成带真实扩展名的 model URI，见 `code/monaco/language.ts:42-46`） |
| 渲染到屏幕 | `code/components/CodePanelView.tsx:119-144`（`monaco.MonacoEditor` + `model` + `options`，字号 / 加粗 / 只读 / 无 minimap / 自动布局） |
| 组件与真实封装库 API 兼容（测试用的是替身，因此这一条必须另外核对） | `packages/libs/react-monaco-editor/lib/MonacoEditor/index.tsx:10-17` 的 props 恰为 `model / options / style / className / getEditorInstance / onMount`，与视图传入项一致；`modelScope.ts:16-34` 的 `get({id,value,language,uri})` 与面板调用一致 |
| 「编辑」真的改变内容与未保存态 | `codePanel.ts:280-289`（内容变化 → 更新文本、重算脏、同步检查模型、排诊断）；挂载时订阅 `codePanel.ts:309-319` |
| 端到端（开发宿主 + 真外壳 + 内存文件系统） | `packages/apps/editor-dev/src/__tests__/devHostCodeEditor.test.tsx:221-231`（打开带路径的文件后编辑器初值等于整份演示文本、路径标签正确）；`:209-218`（空标签打开出现面板根 + 空态 + 文件浏览器） |

**结论：✓ VERIFIED（存在 + 实质 + 接线 + 数据来源真实）。** 真实 Monaco 的画布、波浪线与布局属于浏览器内观感，见「人工验收状态」步骤 1 / 3 / 4 / 5。

---

### 判据 2 —— 保存后代码生效，且行为与现状一致

| 环节 | 证据 |
|------|------|
| 唯一保存入口，显式保存（无自动保存） | `codePanel.ts:699-770`（`CodePanel.save`）；除保存、关闭三态的「保存并关闭」、切走落缓冲外，没有其它写盘调用 |
| 内容先进资源写缓冲再写盘 | `codePanel.ts:747`（`resource.write(snapshot)`）→ `codePanel.ts:750`（`await this.context.flushResource(path)` 立刻落盘，D-24） |
| 落盘确实发生（不是只进缓冲就显示「已保存」） | `packages/libs/editor-impl/src/code/__tests__/codePanel.save.test.tsx:340-349`：点保存后**直接读假文件系统**即等于新文本 |
| 基线只抬到保存时快照（保存期间继续输入仍算脏） | `codePanel.ts:752-753`；用例 `codePanel.save.test.tsx:420-458`（落盘是快照、新输入仍脏） |
| 保存失败保留草稿与脏标记、标签不关 | `codePanel.ts:762-766`；用例 `codePanel.save.test.tsx:395-417` |
| 结构化数据门禁只拦 `json` / `jsonc` | `codePanel.ts:715-722`（`languageId === 'json'` 且解析失败则拒绝）；`jsonc → json` 的映射见 `code/constants.ts:17`，解析器 `code/monaco/json.ts:18-25`（json5，容忍注释与尾逗号）；用例 `codePanel.save.test.tsx:306-350`（json 拒绝、jsonc 接受） |
| TypeScript 语法错误不阻止保存 | 同一路径无语法校验分支；`codePanel.diagnostics.test.tsx` 多个用例在 marker 存在的条件下断言通知行「已保存」 |
| 注入源保存走调用方 `onSave`，失败保留内容 | `codePanel.ts:776-815`；用例 `codePanel.modes.test.tsx:150-190`（reject 后通知行「保存失败：…」、内容保留） |
| 写回真的生效（另一面板可见 → 再落盘） | `devHostCodeEditor.test.tsx:311-365`：表格「在代码编辑器中打开」→ 改值 → 保存 → 切回表格出现「未保存」→ 表格保存 → 读盘内容为新值 |
| 「保存后重新打开仍是新内容」的等价证据 | `devHostCodeEditor.test.tsx:234-273`（保存后「未保存」消失、可以切换、切过去的文件内容正确）+ `codePanel.save.test.tsx:349`（磁盘内容） |
| 表格 / 地图 / 素材不回归 | `@motajs/editor-impl` 全量 1571 例全绿（含 table / map / asset）；另单跑 `src/table/__tests__/externalEditor.test.tsx` 15/15 通过 |

**结论：✓ VERIFIED（机器层面）。** 与拆分前「行为一致」的最终判据是人工验收（UAT 步骤 2 / 3 / 4）。

---

### 判据 3 —— 用户可在该能力内打开 / 切换对应代码文件

| 环节 | 证据 |
|------|------|
| 左栏复用 04.2 共享文件浏览器（单目录 + 面包屑） | `code/components/CodePanelView.tsx:3,199-206`（`FileBrowser`，`testIdPrefix="code-browser"`，`filter` / `reloadToken` 接线） |
| 「能打开哪些文件」由注入扩展名决定 | `codePanelType.ts:54-55,77`（`canOpen` 用 `Set`）；面板侧同口径 `codePanel.ts:270-275`；默认集合 `code/constants.ts:8` |
| 打开流程：同路径无操作 → 已在别处打开则跳转 → 脏则拦 → 读取并换模型 | `codePanel.ts:622-689`（`:623` 同路径短路、`:624` `focusResourceTab`、`:625-628` 脏拦截、`:642-664` 读取建模型） |
| 一栏一次只开一个文件（替换式） | `codePanel.ts:630-639,666-678`（沿用同一个 `currentModel` 槽位，路径与标题随之替换） |
| 切换后被拒绝的文案与状态 | `codePanel.ts:626`（「当前文件有未保存的改动，请先保存后再切换文件。」）；用例 `codePanel.navigation.test.tsx:283-302` |
| 已在别处打开 → 跳到已有标签、本面板不变 | `codePanel.ts:624` + 用例 `codePanel.navigation.test.tsx:238-257`（及脏态下仍跳转 `:260-280`） |
| 真外壳下的打开 / 切换 | `devHostCodeEditor.test.tsx:277-306`（item.ts → exampleView.tsx → item.ts，三次内容都正确，含 `.tsx`） |
| 目录导航 | `codePanel.ts:259-263`（列目录并剔除 `.` 开头的条目）；用例 `devHostCodeEditor.test.tsx:244-247`（先点 `src` 再点 `src/content`） |

**结论：✓ VERIFIED。**

---

## 锁定决策抽查

| 决策 | 是否落地 | 证据 |
|------|----------|------|
| **D-01** 一个面板两种模式，片段模式是最底层 | 是 | `code/types.ts:25-30`（`CodePanelMode.FileSource / FragmentSource`）；`codePanelType.ts:70-72` 只按 `openParam.fragment` 转入注入源；`CodePanelView.tsx:197-208` 注入源不渲染左栏 |
| **D-02** 注入源只由其它面板打开、每次新开标签 | 是 | `packages/apps/editor-dev/src/demo/codeDemo.ts:119-127`（`openBlankTab()` 后 `openPanelInTab(..., { fragment })`，不传路径 → 不参与去重）；空白标签里只有 `id='code'` 一个类型，没有独立的「片段」类型 |
| **D-06** 复用 04.2 共享文件浏览器 | 是 | `CodePanelView.tsx:3,199`；未新做项目树（`src/code` 下无第二份浏览器） |
| **D-07** 一栏只开一个文件（不做面板内多标签） | 是 | `codePanel.ts:630-678` 替换式打开；面板内无标签栏组件 |
| **D-08** 点到已在他处打开的文件 → 跳已有标签 | 是 | `codePanel.ts:624`（`context.focusResourceTab(path)` 为真即 return）；`packages/libs/editor-core/src/panel/panelContext.ts:66`；用例 `codePanel.navigation.test.tsx:238` |
| **D-09** 用注入的可打开扩展名判定，内置默认 6 种 | 是 | `codePanelType.ts:54-55,77`；`code/constants.ts:8`；资源管理器候选机制消费同一 `canOpen`：`src/explorer/fileExplorerPanel.ts:19-21,198-201`；用例 `codePanelType.test.ts:16-44` |
| **D-10** 面板类型不声明 `reuseTab` | 是 | `codePanelType.ts:57-83` 的冻结对象里没有 `reuseTab`；用例 `codePanelType.test.ts:62-65` 显式断言 `undefined` |
| **D-11** 两种模式都显式保存 | 是 | 仅 `save()` / 关闭三态的「保存并关闭」/ `onSwitchOut`（只入缓冲）会写；无定时器自动保存 |
| **D-13** 注入源经 `onSave` 保存，失败保留内容 | 是 | `codePanel.ts:776-815`；用例 `codePanel.modes.test.tsx:150-190` |
| **D-14** 关闭三态；「不保存关闭」回调「已取消」 | 是 | `codePanel.ts:852-876`（三支）与 `1167-1178`（`onDiscard` 里 `fragmentRequest?.onCancel?.()`）；用例 `codePanel.modes.test.tsx:262,285`；干净态注入源返回 `Discard` 以保证回调（`codePanel.ts:1148-1153`） |
| **D-15** 只拦结构化数据（json / jsonc） | 是 | `codePanel.ts:717` + `constants.ts:17`；用例 `codePanel.save.test.tsx:306,331` |
| **D-16** 不做 TS 语言服务 | 是 | `code/monaco/diagnostics.ts:106-124` 只向 worker 要 `getSyntacticDiagnostics`，无 `getSemanticDiagnostics` |
| **D-17** 直接依赖封装库 | 是 | `packages/libs/editor-impl/package.json` 的 `dependencies` 含 `@motajs/react-monaco-editor`；`codePanel.ts:547` 动态 import |
| **D-18** 语法检查开、语义检查关 | 是（实现手段与 UI-SPEC 字面不同，见下） | `codePanel.ts:441-465`：一次性把 Monaco 内置 TS 适配器三项诊断全关（`noSyntaxValidation/noSemanticValidation/noSuggestionDiagnostics` 全 `true`，否则 0.56 出厂默认会画类型错误），再由面板自己的 `publishSyntaxDiagnostics` 补回语法 marker；偏差已在 `INTERFACE-NAME.md:303` 记录。可观察结果一致：`diagnostics.test.ts` 断言 TS/JS 只要 worker 有语法诊断就发 marker、非 TS/JS 不发、worker 抛错只清 marker |
| **D-19** 语言映射内置 + 宿主可补 | 是 | `code/monaco/language.ts:25-33`（宿主表优先、其次内置、最后 `plaintext`）；内置表 `constants.ts:11-18`；`tsx → typescript` 保证 `.tsx` 不退化（model URI 保留扩展名 `language.ts:42-46`） |
| **D-20** 片段包裹后只显示落在片段内的错误 | 是 | 检查模型拼前缀 + 片段 + 后缀：`codePanel.ts:592-602`；裁剪换算：`code/monaco/fragment.ts:46-66`，调用处 `monaco/diagnostics.ts:93-98`；无包裹模板时连 worker 都不请求（`codePanel.ts:508`）；单测 `fragment.test.ts` 覆盖交集 / 左越 / 右越 / 整段 / 空片段 / UTF-16 |
| **D-21** 工具栏 = 保存 / 格式化 / 常用命令 / 字号与加粗 | 是 | `components/CodeToolbar.tsx:26-33`（六项固定命令）、`:78-146`（四个按钮 + 路径 + 未保存 + 模式标记 + 外观浮层）；无「确认 / 取消 / 应用」、无「预览」 |
| **D-22** 旧 `ICodeEditorOpener` 退役、无兼容层 | 是 | 全仓库 `ICodeEditorOpener` **0 命中**（`packages/` 全量检索）；替代契约 `src/react/capabilities.ts:18-27`；表格两处调用点已改：`src/shared/schemaForm/components/TableGrid.tsx:573-575`、`TableRow.tsx:43,147`；开发宿主旧 antd 文本框实现已删除（`src/demo/devCodeEditor.tsx` 不存在），用例反断言其消失：`devHostCodeEditor.test.tsx:414-430` |
| **D-23** 能力包不自我装配，由顶层注册 | 是 | `src/code/index.ts` 只导出类型 / 常量 / 面板 / 工厂 / 组件，无 `install(core)`；注册与注入都在宿主：`main.tsx:47,48,50,77` |
| **D-24** 保存 = 写缓冲 + 立刻 flush | 是 | `codePanel.ts:747-750`；用例 `codePanel.save.test.tsx:340-349`（保存后**立刻**读到磁盘新内容） |
| **D-25** 脏状态阻止切换（不自动保存、不弹保存并切换） | 是 | `codePanel.ts:625-628`；用例 `codePanel.navigation.test.tsx:283-302`、`devHostCodeEditor.test.tsx:234-274` |
| **D-26** 外部删除后按原路径重建（禁止静默丢草稿） | 是 | `codePanel.ts:734-748`（`resource.request()` 缺失 → `context.createResource(path, snapshot)`）；用例 `codePanel.save.test.tsx:192-251`（重建后索引与左栏都重新出现、磁盘内容为新文本、且不经写缓冲）+ `:254-278`（重建失败保留草稿） |

---

## 机器门禁复核

本次验证**重新执行**的命令（不采信 SUMMARY）：

| 命令 | 实测结果 | 退出码 |
|------|----------|--------|
| `pnpm --filter @motajs/editor-core test` | Test Files 27 passed (27) / **Tests 212 passed (212)** | 0 |
| `pnpm --filter @motajs/editor-impl test` | Test Files 133 passed (133) / **Tests 1571 passed (1571)**（169s） | 0 |
| `pnpm --filter @motajs/editor-dev test` | Test Files 13 passed (13) / **Tests 151 passed (151)** | 0 |
| `pnpm --filter @motajs/editor-impl typecheck` | `tsc -b` 无输出 | 0 |
| `pnpm --filter @motajs/editor-dev typecheck` | `tsc -b` 无输出 | 0 |
| `node scripts/verify/coreBoundaries.js` | 真实树 444 模块 / 1539 依赖，error 违规 0、warn 0；两包相对边 384 模块 / 891 条全部解析回本包；两极性成立 | 0 |
| `node scripts/verify/coreModuleState.js` | 真实树 **373** 个文件，受限规则 error 级 0 条、任意级别 0 条；模块状态与受限全局两极性均成立 | 0 |
| `node scripts/verify/coreImportType.js` | 真实树扫描 373 个源码文件，`import type` 违规 0 条 | 0 |
| `node scripts/verify/coreEngineNeutral.js` | 真实树扫描 29 个生产文件，引擎词语违规 0 条 | 0 |
| `npx prettier --check`（`src/code/**` + `codeDemo.ts` + `main.tsx` + `react/types.ts` + `react/capabilities.ts`） | `All matched files use Prettier code style!` | 0 |
| `npx eslint packages/libs/editor-impl/src/code packages/apps/editor-dev/src/demo/codeDemo.ts` | **0 errors / 4 warnings**（均在 `__tests__/fakeMonaco.tsx` 的 `react-refresh/only-export-components`） | 0 |
| `pnpm --filter @motajs/editor-impl exec vitest run src/table/__tests__/externalEditor.test.tsx` | 1 文件 / 15 例通过（表格「在代码编辑器中打开」链路） | 0 |

补充结构性核对：

- **子路径解析**：`packages/libs/editor-impl/package.json` 的 `./code → ./src/code/index.ts` 存在且可被宿主 / 测试导入（上述用例即导入 `@motajs/editor-impl/code` 并全部通过）。
- **依赖装配**：`pnpm-lock.yaml:430-443` 的 `packages/apps/editor-dev` importer 含 `@motajs/editor-impl` 与 `@motajs/react-monaco-editor` 两条 workspace 链接——否则开发宿主里 `await import('@motajs/react-monaco-editor')` 无法解析。这是本条判据能否在浏览器成立的关键点，已核实。
- **债务标记**：`src/code/**`、`src/demo/codeDemo.ts`、`src/main.tsx`、`src/react/types.ts` 中 `TBD` / `FIXME` / `XXX` / `TODO` / `placeholder` **0 命中**。
- **样式**：`src/code/code.css` 184 行，覆盖根 / 工具栏（32px）/ 通知行（min-height 24px）/ 左栏（`flex: 0 1 240px; min 200px; max 240px`）/ 状态块 / 外观浮层，与 UI-SPEC 的间距与尺寸表一致；`CodePanelView.tsx:8` 确实 import 了它。
- **Test ID 契约**：UI-SPEC §Test ID Registry 的每一项都在实现里出现（`code-panel` / `code-toolbar` / `code-save` / `code-format` / `code-commands` / `code-command-*` / `code-path` / `code-mode` / `code-unsaved` / `code-appearance` / `code-font-size` / `code-font-bold` / `code-notice` / `code-body` / `code-side` / `code-editor` / `code-editor-input` / `code-empty(-title)` / `code-loading` / `code-error(-retry)` / `code-deleted`）。

**SUMMARY 数字与实测的两处出入（不影响结论，仅记录）：** `05-12-SUMMARY.md:114` 写 `coreModuleState` 为「73 个文件」，实测为 373；同表 `:113` 写 `coreBoundaries` 的「两包 84 个模块 / 91 条相对边」，实测为 384 / 891。四条门禁退出码均为 0，覆盖范围比 SUMMARY 更大而非更小。

---

## 人工验收状态

`05-UAT.md` 的九步**尚未执行**（frontmatter `status: awaiting-user`，结果列全部为空）。以下逐条登记为 **human_needed**，不计入通过：

| # | 步骤 | 为什么必须人工 |
|---|------|----------------|
| 1 | 打开代码面板，确认左右两栏布局、左栏逐级进入 `src/content`、工具栏不换行 | 依赖真实布局量算（jsdom 无排版）；长路径省略 / 按钮不换行无法用 grep 证明 |
| 2 | 打开 → 编辑 → 脏状态切换被阻止 → 保存 → 切走再切回看到新内容 | 真实 Monaco 的输入链路 + 真实写盘时序；`Ctrl+S` 从 Monaco textarea 冒泡到面板根的行为只在真实浏览器成立（测试是直接向面板根派发 `keyDown`） |
| 3 | `.ts` 只报语法、不报类型，语法错误仍可保存 | 需要真实 Monaco 画布与 TS worker 渲染波浪线；本项目诊断是「关内置适配器 + 面板自己发 marker」，marker 是否真的显示只能目视 |
| 4 | `.jsonc` 接受注释与尾逗号；非法 JSON 拒绝保存且不改文件 | 注释 / 尾逗号无红波浪线属真实 Monaco JSON 诊断表现；「文件没被改」需在宿主里实测 |
| 5 | 切换文件与视图状态恢复（含 `.tsx` 高亮不误报） | 光标 / 滚动位置恢复走封装库的 view-state WeakMap，属运行期行为；`.tsx` 不误报需真实 worker |
| 6 | 已在别处打开的文件跳到已有标签、本面板内容不变 | 跨标签的外壳行为在真实外壳里才有完整时序（测试用 `focusResourceTab` 返回值模拟） |
| 7 | 表格工具栏打开片段 → 保存 → 表格内容更新 → 表格保存 → 重开确认 | 真实菜单点击 + 真实写盘；机器侧已有等价覆盖（`devHostCodeEditor.test.tsx:311-365`），但「看得见的效果」仍需人工 |
| 8 | 关闭三态：取消 / 保存并关闭 / 不保存关闭（含调用方不卡等待） | 弹窗按钮的「正在保存…」过渡、标签立即关闭、调用方不被挂起，属交互时序体感 |
| 9 | 片段菜单拼回原文件 + 外部修改两态（干净静默重读 / 脏弹冲突） | 真实菜单 + 真实写盘 + 真实文件变化流；冲突弹窗的两个选项都不关闭标签这一点需目视 |

> 说明：本次验证的机器侧已覆盖上述九步的**代码存在性、接线与部分行为断言**（尤其步骤 2 / 7 / 8 / 9 有等价的 jsdom 或开发宿主端到端用例），但「行为与拆分前一致」这一条按项目规矩只能由人在浏览器里判定，故此九步一律记 `human_needed`。

---

## Gaps

**（无）** —— 三条成功判据在代码层面均可证，未发现缺失实现、桩实现、断链或未接线的数据源；无 BLOCKER。

不影响结论的三条观察（记录用，不作为 gap）：

1. **D-18 的实现手段与 UI-SPEC 字面不同。** UI-SPEC:519 写的是 `noSyntaxValidation: false`，实现是把 Monaco 内置 TS 适配器三项诊断全关（`codePanel.ts:444-448`）后由面板自己向 worker 要 `getSyntacticDiagnostics` 并 `setModelMarkers` 发布。原因（0.56 出厂语义 / 类型 / 建议诊断全开、会误报）已在 `INTERFACE-NAME.md:303` 记录，可观察结果与契约一致（语法有、语义与建议无、marker 不作为保存门禁），故判为**实现手段偏差而非缺陷**；UAT 步骤 3 会最终确认。
2. **UI-SPEC 的「通知行 · 文件被删除：这个文件已被删除，当前内容无法保存。」没有对应实现。** 实现改为「文件已删除」状态块（`components/CodeStatusBlock.tsx:51-59`）+ 有草稿时弹冲突弹窗、按 D-26 允许按原路径重建（`codePanel.ts:1013-1037`）。该句在 D-26 之后已不可达、且语义与 D-26 相反，属过期文案而非缺失行为。
3. **通知行字号 12px。** UI-SPEC:140 把「通知行」列在 Body 13px 组，实现为 12px（`code.css:93`），与 Label 12 同档。属 1px 级视觉偏差，由 UAT 步骤 1 / 2 目视确认是否可接受。

---

_验证时间：2026-11-11T17:26:50Z_
_验证者：gsd-verifier（goal-backward，只采信代码与本次重跑的命令输出）_
