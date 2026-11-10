# Phase 5: 代码编辑 - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-11-10
**Phase:** 5-代码编辑
**Areas discussed:** ① 代码指什么, ② 面板形态与切换, ③ 保存与校验时机, ④ Monaco 与语言能力, ⑤ 集成（旧打开器 / 资源管理器候选）

---

## ① 代码指什么

| Option | Description | Selected |
|--------|-------------|----------|
| A. 按文件路径编辑 | 面板能打开任意文本类文件，规则由宿主注入 | |
| B. 编辑数据里的脚本条目 | 复刻旧 ScriptsWorkspace，宿主注入「代码源」 | |
| C. 两者都做 | 两者都要 | ✓ |

**User's choice:** C（随后被重新定义为「一个面板、两种模式」）
**Notes:** 用户指出新引擎没有 `.js`、也没有 functions / plugins 设计，让我参考 `../template/src`（排除 `src/types`）。最终形态是：文件源模式（路径）与注入源模式（字符串 + `onSave`），Monaco 只接受注入源，文件源是包在注入源外的一层；注入源只能由其他面板打开。一个面板、两种导航。

---

## ② 面板形态与切换

| Option | Description | Selected |
|--------|-------------|----------|
| 复用共享文件浏览器 | 04.2 的单目录 + 面包屑 | ✓ |
| 完整项目文件树 | 左侧一棵可展开的项目树 | |
| 只看宿主给的代码根 | 只在宿主给的目录里浏览 | |

**User's choice:** 复用共享文件浏览器
**Notes:** 一次只开一个文件；点到已在别的标签打开的文件 → 跳到已有标签；注入源从别的面板打开时 → 新开一个面板标签（只有 Monaco）。

---

## ③ 保存与校验时机

| Option | Description | Selected |
|--------|-------------|----------|
| 显式保存 | 点保存 / Ctrl+S 才调 `onSave` | ✓ |
| 自动保存 | 防抖后自动调 `onSave` | |
| 失焦才存 | 失焦 / 切走时调一次 | |

**User's choice:** 显式保存
**Notes:** 文件源保存 → 写入 04.3 写缓冲（切标签 / 关标签 / 失焦 / 5 秒落盘）；保存前只拦 json / jsonc，TS 有语法错也允许保存；关闭都走三态，注入源「不保存关闭」要通知调用方已取消。

---

## ④ Monaco 与语言能力

| Option | Description | Selected |
|--------|-------------|----------|
| 只做高亮 + 语法检查 | 不做类型推断 | ✓ |
| 项目级 TS 服务 | 工程声明快照 + 注入片段上下文 | |
| 先基础，留注入口 | 默认基础，宿主可接语言服务 | |

**User's choice:** 只做高亮 + 语法检查（在讨论服务端 / VS Code 方案后确定）
**Notes:** 用户先问「TS 服务最大难点是什么」，我说明了工程快照与注入片段归属两大难点，随后用户提出服务端 + Vite 插件 + VS Code 扩展的方案。最终决定本阶段只做 A（纯浏览器内），B / C 作为设计记录留待后续。

| Option | Description | Selected |
|--------|-------------|----------|
| 直接依赖封装库 | 复用 `@motajs/react-monaco-editor` | ✓ |
| 只依赖 monaco-editor | 自己写薄封装 | |
| Monaco 由宿主注入 | editor-impl 不碰 Monaco | |

**User's choice:** 直接依赖封装库（在确认该库包含什么之后）
**Notes:** 语言映射内置默认（ts/tsx/js/jsx/json/jsonc）+ 宿主可补；注入源语法检查由调用方提供包裹方式，只显示片段内错误；工具栏 = 保存 / 格式化 / 常用命令 / 字号加粗，去掉确认·取消·应用与预览。

---

## ⑤ 集成（旧打开器 / 资源管理器候选）

| Option | Description | Selected |
|--------|-------------|----------|
| 并到注入源面板 | 表格「在代码编辑器中打开」改用新面板 | ✓ |
| 两套共存 | 旧文本模态保留 | |
| 先设计兼容，后替换 | 下一阶段再换 | |

**User's choice:** 并到注入源面板
**Notes:** 开发宿主的 antd 文本框实现退役。

| Option | Description | Selected |
|--------|-------------|----------|
| 要，作为候选 | 按扩展名集合声明 `canOpen` | ✓ |
| 不要候选 | 只从自己的文件浏览器进入 | |
| 候选但最低优先级 | 排在其他面板之后 | |

**User's choice:** 要，作为候选

---

## the agent's Discretion

- 所有新接口 / 类型 / 文件 / 方法 / 面板类型 id / `data-test-id` 的命名（先写 `INTERFACE-NAME.md` 并经用户确认）。
- 注入源打开请求的具体形状（字段名、`onSave` 参数与返回、「已取消」信号表达）。
- 文件资源管理器的起始目录、空态与错误态呈现。
- 语法错误的具体呈现样式。
- 开发宿主的演示文件与注入源演示入口。
- Monaco 在 jsdom 测试中的替身策略。

## Deferred Ideas

- 方案 B：可插拔 Vite 插件（服务端调 `code` 打开 VS Code + 文件监听同步），通过 `.editor` 注入能力。
- 方案 C：服务端 TS 服务 + VS Code 扩展 + 双向同步。
- 「默认在 VS Code 打开」checkbox 与服务端可用性检测。
- 浏览器内工程级 TS 语言服务。
- 「预览」按钮（事件能力，Phase 6）。
- 面板内多标签。
