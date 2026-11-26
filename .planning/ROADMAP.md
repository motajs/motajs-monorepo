# Roadmap: motajs-monorepo

## Overview

Milestone v1.0 把编辑器按「`editor-core` 只给接口、`editor-impl` 写默认实现」的简单结构重做一遍。先用一个固定外壳（固定布局 + 命名插槽）把编辑器画面立起来，同时定下 `editor-core` 唯一的通用 fs 接口（只定义、不实现，实现由外部注入）；随后在 `editor-impl` 里按顺序补齐默认实现：表格 → 素材 → 地图 → 代码 → 事件编辑器。每一阶段都以「用户能看见并操作该能力，且画面/行为与现状一致」为验收。整体刻意保持轻量，只按用户指定的顺序切分，不增设额外的架构/流程阶段。

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

> 说明：本里程碑重新从 Phase 1 开始编号；上一里程碑的所有阶段已归档至 `.planning/milestones/archived-20261009-phases/`，不再延续其编号。

- [x] **Phase 1: 编辑器外壳** - 浏览器式标签外壳（顶部菜单行 + 标签行、动态面板类型/实例、空白新标签页）+ `editor-core` 通用 fs 接口（只定义） (completed 2026-10-12)
- [x] **Phase 2: 表格编辑** - 用户可编辑 schema 驱动的表格数据
- [x] **Phase 3: 素材管理** - 用户可管理素材（图片 / 动画 / 材质） (completed 2026-10-20)
- [x] **Phase 4: 地图编辑** - 用户可编辑地图（层 / 块 / 通行性） (completed 2026-11-12)
- [x] **Phase 5: 代码编辑** - 用户可编辑代码（Monaco） (completed 2026-11-12)
- [ ] **Phase 6: 事件编辑器** - 用户可编辑事件脚本（Blockly）

## Cross-cutting Constraints

- **开发宿主须持续接入**：Phase 1.1 交付的「编辑器开发宿主」（DEVHOST-01）为开发专用、可扩展。此后每个 `editor-impl` 能力阶段（Phase 2–6）完成后，**必须**把该阶段的能力接入该宿主，使其可在浏览器里被打开与手动验收；该接入属各阶段的收尾工作之一，不得遗漏。
- **装配方向**：能力包**只导出面板类型对象**（`IEditorPanelType` 常量）及其底层组件；**由顶层（宿主 / 装配方）** import 并调用 `core.shellSystem.registerPanelType(...)` 完成注册。**能力包不自行装配到 core**（不导出 `install(core)` 之类自装配函数）。

## Phase Details

### Phase 1: 编辑器外壳

**Goal**: 交付类似浏览器的编辑器外壳——顶部两行（菜单行 + 标签行）+ 内容区；支持**动态注册/注销面板类型**、**动态创建/关闭面板实例**（同类型可开多个独立实例）；加载后默认可开空白新标签页。并由 `editor-core` 定义引擎无关的**通用 fs 接口**（只定义、不实现，由外部注入真正的实现）。
**Depends on**: Nothing (first phase)
**Requirements**: SHELL-01, CORE-01
**Success Criteria** (what must be TRUE):

  1. 编辑器加载后可见外壳：顶部菜单行 + 标签行（含 `+` 与一个默认空白新标签页）。
  2. 空白新标签页列出已注册的面板类型（名称 + 图标），点击即在该标签页打开该类型的一个新实例。
  3. 同一类型可开多个独立实例（如两个表格面板）互不冲突；关闭标签会销毁实例并自动切换。
  4. 外部可注册/注销面板类型、注册菜单项；关闭/注销不残留实例。
  5. `editor-core` 导出通用 fs 接口（读 / 写 / 列目录 / 建目录 / 移动 / 删除），仓库中不存在其默认实现，且 core/impl 不引用。

**Plans:** 4/4 plans complete
Plans:
**Wave 1**

- [x] 01-01-PLAN.md — 接口定义（面板类型 / 外壳 / 菜单 / 标签 / 通用 fs，仅类型，无实现）

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 01-02-PLAN.md — `ShellSystem` 实现 + `EditorCore` 迁移（端到端 tracer；含 D-07 单向契约确认 checkpoint）

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 01-03-PLAN.md — 外壳纯 CSS 样式 + 两处配套工程改动（`sideEffects` / `global.d.ts`）+ UI-SPEC 状态覆盖

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 01-04-PLAN.md — 通用 fs 面门禁 `coreFsSurface.js`（真实树 + 两极性 + 包根导入探针）

**UI hint**: yes

### Phase 01.1: 编辑器开发宿主 (INSERTED)

**Goal**: 提供一个**最小的、开发专用**的顶层整合（dev host），把 `editor-core` 的外壳（及后续 `editor-impl` 能力）真正跑起来，用于人工 / 目视验收与手动测试；**不随产品发布**。
**Depends on**: Phase 1
**Requirements**: DEVHOST-01
**Success Criteria** (what must be TRUE):

  1. 有一个可本地启动的 dev 入口，浏览器打开即渲染 `editor-core` 外壳（菜单行 + 标签行 + 内容区 + 默认空白标签页）。
  2. 至少注册一个面板类型，可开实例、可操作、可关闭。
  3. 提供一个最小数据后端（内存 fs 或本地 dev fs），使依赖数据的面板能读到内容。
  4. 该宿主为开发专用：不进入产品产物、不引入线上运行时依赖。

**维护约定**: 本宿主是**持续演进**的——此后每个 `editor-impl` 能力阶段（Phase 2–6）完成后，**必须**把该阶段的能力接入本宿主，便于测试与目视验收（见下方 Cross-cutting Constraints）。

**Plans:** 3/3 plans complete
Plans:

**Wave 1 — 接口 / 契约（仅类型，无实现）**

- [x] 01.1-01-PLAN.md — dev 包骨架 + 内存后端接口（D-02）；记录 D-05 接入约定（能力导出面板类型、顶层注册）

**Wave 2 — 端到端实现（tracer 领衔）**

- [x] 01.1-02-PLAN.md — tracer：宿主启动 → 外壳渲染 → 顶层注册演示面板 → 读内存数据 + 冒烟测试

### Phase 2: 表格编辑

**Goal**: 用户可编辑 schema 驱动的表格数据；默认实现落在 `editor-impl`。
**Depends on**: Phase 1
**Requirements**: TABLE-01
**Success Criteria** (what must be TRUE):

  1. 用户可打开表格视图并查看 schema 驱动的项目数据。
  2. 用户可新增 / 修改 / 删除表格行，改动即时反映。
  3. 表格编辑经统一命令 / 撤销路径，可撤销、可重做。
  4. 表格数据经统一层（`editor-core` 资源层）读写，行为与现状一致（与锁定决策 D-03 一致：经资源层而非通用 fs 接口，见 02-02）。

**Plans:** 33/33 plans executed
Plans:

- [x] 02-34-PLAN.md

- [x] 02-32-PLAN.md
- [x] 02-33-PLAN.md

- [x] 02-24-PLAN.md
- [x] 02-25-PLAN.md
- [x] 02-26-PLAN.md
- [x] 02-27-PLAN.md
- [x] 02-28-PLAN.md
- [x] 02-29-PLAN.md
- [x] 02-30-PLAN.md
- [x] 02-31-PLAN.md

- [x] 02-20-PLAN.md
- [x] 02-21-PLAN.md
- [x] 02-22-PLAN.md
- [x] 02-23-PLAN.md

- [x] 02-15-PLAN.md
- [x] 02-16-PLAN.md
- [x] 02-17-PLAN.md
- [x] 02-18-PLAN.md
- [x] 02-19-PLAN.md

- [x] 02-14-PLAN.md

- [x] 02-11-PLAN.md
- [x] 02-12-PLAN.md
- [x] 02-13-PLAN.md

**Wave 1 — 接口定义（仅类型，无实现）**

- [x] 02-02-PLAN.md — `editor-impl/table` 类型（标准 JSON Schema 数据模型 / 资源标识约定 / `ITablePanel` / schema 呈现规则；无函数体）
- [x] 02-03-PLAN.md — `editor-impl/react` 接缝类型（外部编辑器 / 通用弹窗 / 打开器 / 剪贴板；无 `IValueEvaluator`）

> 注：原 02-01（`editor-core` 的 `updateResource` 接缝类型）已删除——D-15 改为「切入时刷新」（外壳切换标签时调用 `onSwitchIn` / `onSwitchOut`），见 02-05。

**Wave 2 — 接缝实现 + tracer**

- [x] 02-04-PLAN.md — tracer：工程脚手 + 端到端只读表格面板（注册 → 打开 → 设目标 → 读资源 → 渲染）
- [x] 02-05-PLAN.md — `editor-core`：切换标签时调用 `onSwitchIn` / `onSwitchOut`（D-15 修订版「切入时刷新」）

**Wave 3**

- [x] 02-06-PLAN.md — 校验模型 + 五种行内输入控件

**Wave 4**

- [x] 02-07-PLAN.md — 编辑模式 / 增删 / 统一撤销（一次编辑 = 一次可逆操作）

**Wave 5**

- [x] 02-08-PLAN.md — D-15 响应式 + D-06「编辑 Schema」按钮 + schema 专用呈现模式

**Wave 6**

- [x] 02-09-PLAN.md — 外部编辑器分发 + 通用多选 / 坐标弹窗

**Wave 7**

- [x] 02-10-PLAN.md — 集成验证 / 门禁 / 验收签核

**UI hint**: yes

### Phase 02.1: 资源层重构与表格文件管理 (INSERTED)

**Goal**: 把编辑器资源层重构为「以文件路径为唯一标识、`editor-core` 真正接入注入的文件系统、并维护项目文件索引 + 内容缓存池」的形态，并在此基础上给表格能力补上「打开表格（预设表 + 目录树）/ 新建表格 / 删除表格」三个用户入口；同时收口被推翻的旧契约（`CORE-01`、两条门禁、表格命名、Phase 3 讨论稿前提）。
**Depends on:** Phase 2
**Requirements**: CORE-01 (revised), TABLE-01 (extended)
**Success Criteria** (what must be TRUE):

  1. 资源以纯文件路径为唯一标识；core 初始化只注入文件系统实现并驱动它（读 / 写 / 二进制 / 列目录 / 建目录 / 移动 / 删除）。
  2. 资源系统维护项目文件索引（初始化递归全扫 + 增删移增量 + 外部忽略模式）与带字节上限的 LRU 内容缓存池。
  3. 用户可打开「表格列表」（预设表 + 目录树，只列 json / jsonc 且排除 schema 文件）、新建表格（数据 + schema 一对）、删除表格（二次确认、不可撤销）。
  4. 既有表格编辑行为（编辑 / 撤销 / 多栏 / 切入刷新）不回归；`CORE-01`、`coreFsSurface`、`coreBoundaries`(e) 与 Phase 3 讨论稿前提全部收口。
  5. 本阶段能力接入开发宿主，可在浏览器里手动验收「打开 / 新建 / 删除」。

**Plans:** 26/26 plans complete

Plans:
**Wave 1 — 接口（仅类型，无实现）**

- [x] 02.1-01-PLAN.md — `editor-core` 资源层接口重写（路径标识 / 文件系统 / 索引 / 缓存 / 注入）
- [x] 02.1-02-PLAN.md — `editor-impl` 表格与接缝接口重写（单一数据路径 / 预设表接缝）

**Wave 2 — 核心 tracer（依赖 Wave 1）**

- [x] 02.1-03-PLAN.md — 端到端 tracer：注入文件系统 → 按路径读写（含共享 `FakeFileSystem`）

**Wave 3 — 索引 / 缓存 + 门禁（依赖 Wave 2）**

- [x] 02.1-04-PLAN.md — 文件索引 `FileIndex` + 内容缓存池 `ContentCache` + 资源系统接线
- [x] 02.1-05-PLAN.md — 门禁反转：`coreFsSurface` 与 `coreBoundaries`(e)

**Wave 4 — 表格实质迁移（依赖 Wave 3）**

- [x] 02.1-06-PLAN.md — 表格迁移到路径约定（路径约定函数 / 文本解析 / 目标与读写）

**Wave 5 — 表格测试装配迁移·上半（依赖 Wave 4）**

- [x] 02.1-07-PLAN.md — 建立共享测试替身，迁移 10 个既有表格测试到 fs 注入

**Wave 6 — 表格测试装配迁移·下半（依赖 Wave 5）**

- [x] 02.1-08-PLAN.md — 迁移剩余 11 个既有表格测试，收口 editor-impl 全绿

**Wave 7 — 表格新入口（依赖 Wave 6）**

- [x] 02.1-09-PLAN.md — 表格「打开列表 / 新建 / 删除」界面与能力

**Wave 8 — 开发宿主接入（依赖 Wave 7）**

- [x] 02.1-10-PLAN.md — 开发宿主接入（内存文件系统 + 端到端）

**Wave 9 — 集成验证（依赖 Wave 8；整阶段签核需 dev 宿主已迁移）**

- [x] 02.1-11-PLAN.md — 打开 / 新建 / 删除端到端集成验证 + 阶段门禁签核

**Wave 10 — 收口（依赖 Wave 9）**

- [x] 02.1-12-PLAN.md — 旧契约收口（REQUIREMENTS `CORE-01` / Phase 3 讨论稿含 UI-SPEC）

**Wave 11 — 缺口收口 `G-02.1-1`（UAT 测试 1：空栏内联打开 / 新建 / 删除）**

- [x] 02.1-13-PLAN.md — 空栏内联控件接口（仅类型：`TableEmptyMode` + 空栏视图字段 + 三个组件 props）
- [x] 02.1-14-PLAN.md — 实现两个可复用组件（`TablePicker` 浏览器 + `TableCreateForm` 新建表单）+ 桶登记
- [x] 02.1-15-PLAN.md — 表格面板空栏内联承载（实现 `TableEmptyColumn` + 移除独立列表面板 + 多表标题）
- [x] 02.1-17-PLAN.md — 迁移 editor-impl 表格测试到空栏内联流程（恢复 editor-impl 全绿）
- [x] 02.1-16-PLAN.md — 开发宿主收口（去掉「打开表格」工具栏入口与列表面板注册 + 迁移端到端）

**Wave 12 — 缺口收口 `G-02.1-2`（UAT 测试 2/3：`.jsonc` 前缀往返与删除注释确认）**

- [x] 02.1-18-PLAN.md — 开发宿主 `.jsonc` 样本（合规 + 非合规）+ 预设接入 + `parseTableText` / `serializeTableText` 自动化测试

**Wave 13 — 缺口收口 `G-02.1-3`（UAT 测试 1：表格面板改手动保存 + 交互观感修正）**

- [x] 02.1-19-PLAN.md — 缺口收口接口（仅类型：`ITablePanel.save` + 未保存视图位 + 工具栏保存 / 新建选目录契约）
- [x] 02.1-20-PLAN.md — 表格面板改手动保存 + 注释剥离只提示一次 + 打开列表实时同步（实现 + 专项测试）
- [x] 02.1-21-PLAN.md — 迁移既有表格测试到手动保存（恢复 editor-impl 全绿）
- [x] 02.1-22-PLAN.md — 空栏三按钮竖排加大 + 新建可选目标目录（实现 + 测试迁移）
- [x] 02.1-23-PLAN.md — 工具栏低频动作收进下拉 + 外壳标签名限宽 200px（实现 + 测试迁移）
- [x] 02.1-24-PLAN.md — 开发宿主 e2e 迁移 + 三包全绿 + 五门禁签核 + UAT 收口登记

**Wave 14 — 缺口收口 `G-02.1-4`（UAT 测试 2：开发宿主补代码编辑器打开器）**

- [x] 02.1-25-PLAN.md — 开发宿主代码编辑器打开器（`DevCodeEditorProvider` 注入 `codeEditor`）+ 端到端 + 三包 / 五门禁签核 + UAT 收口

**Wave 15 — 缺口收口 `G-02.1-5`（UAT 测试 1：新建表格确认入口上移）**

- [x] 02.1-26-PLAN.md — `TableCreateForm` 确认入口移到新建视图顶部（实现 + 组件级 / 面板内可失败断言）+ 三包 / 五门禁签核 + UAT 收口

**UI hint**: yes

### Phase 3: 素材管理

**Goal**: 用户可管理素材（图片 / 动画 / 材质）。
**Depends on**: Phase 1
**Requirements**: ASSET-01
**Success Criteria** (what must be TRUE):

  1. 用户可浏览项目素材（图片 / 动画 / 材质）。
  2. 用户可新增 / 替换 / 删除素材并即时生效。
  3. 素材改动写入后重新加载仍然存在（经统一持久化路径）。
  4. 素材相关画面与行为与现状一致。

**Plans:** 31/37 plans complete（31 已完成 + 2026-10-20 追加的 6 份待执行 + 2026-10-21 追加的 03-38）
Plans:

**Wave 1 — 接口 / 契约（仅类型，无实现）**

- [x] 03-01-PLAN.md — `editor-core` 契约：撤销屏障 / 布尔返回 / 二进制读取 / 面板移动
- [x] 03-02-PLAN.md — `shared` 中立类型落位 + `react` 接缝契约（素材分类 / 选择器 / 素材能力）

**Wave 2 — 素材域类型、core 行为与 `.jsonc` 抽取**

- [x] 03-03-PLAN.md — `asset` 域类型 + 转码契约 + 命名约定常量（依赖 03-02）
- [x] 03-04-PLAN.md — 撤销屏障生效 + 二进制 / 移动实现 + 测试
- [x] 03-05-PLAN.md — `.jsonc` 编解码抽到 `shared/jsonc` + `./shared` 子路径 + 开发宿主导入改指

**Wave 3 — 共享引擎抽取与素材纯逻辑**

- [x] 03-06-PLAN.md — schema 模型层抽到 `shared/schemaForm/model`
- [x] 03-09-PLAN.md — 图片 → WebP 转码服务 + 能力探测

**Wave 4 — 表单渲染抽取与素材模型层**

- [x] 03-07-PLAN.md — 表单渲染与样式抽到 `shared/schemaForm/components`
- [x] 03-08-PLAN.md — 素材模型层（路径 / 列表编解码 / defaults / 校验 / schema 解析）+ 内置 schema（依赖 03-06 搬迁后的共享校验层）

**Wave 5 — 面板数据层**

- [x] 03-10-PLAN.md — `AssetPanel` 数据层 + 面板类型工厂 + 集成测试

**Wave 6 — 面板视图、选择器与音频转码**

- [x] 03-11-PLAN.md — 三栏视图 / 网格 / 详情 / 预览 / 五种状态 + 样式
- [x] 03-12-PLAN.md — 默认素材选择器（图片缩略图 / 音频试听 / 动画预览）+ 素材能力 Provider
- [x] 03-15-PLAN.md — 音频 → WebM/Opus（Mediabunny，安装需人工确认）

**Wave 7 — 字节生命周期**

- [x] 03-13-PLAN.md — 新增 / 替换 / 删除 + 撤销屏障

**Wave 8 — 配置表单**

- [x] 03-14-PLAN.md — 每素材配置表单（主区挂载）+ 配置撤销 / schema 优先级

**Wave 9 — 转码界面**

- [x] 03-16-PLAN.md — 瘦身转码弹窗 + 批量编排 + 覆盖确认

**Wave 10 — 宿主接入与收口**

- [x] 03-17-PLAN.md — 开发宿主接入 + 三包 / 五门禁 + 人工验收登记

**Wave 11 — UAT 缺口修复（`G-03-1` / `G-03-2`）**

- [x] 03-18-PLAN.md — 配置模式只占中间素材区 + 返回 / 分类导航可用 + 演示配置不再报校验失败（`G-03-1`）
- [x] 03-19-PLAN.md — 卡片 / 详情预览按分类呈现 + 演示数据换成可见小图 / 可听 WAV / 真字体（`G-03-2`，依赖 03-18）

**Wave 12 — UAT 缺口修复（`G-03-3` … `G-03-6`）**

- [x] 03-20-PLAN.md — 共享 schema 增加 `x-enum-titles` 扩展键 + 下拉 `titles` props（`G-03-6` 第一步）
- [x] 03-21-PLAN.md — 下拉按标签显示、按数字写回 + 内置图片 / 音频 schema 标签（`G-03-6` 第二步，依赖 03-20）
- [x] 03-22-PLAN.md — 转码弹窗竖排 / 分区 / 自滚动 + 输出格式 + 正在转码 + 全局 `message`（`G-03-3`）
- [x] 03-23-PLAN.md — 36 张多尺寸演示图片 + 卡片大小滑块（`G-03-4`，依赖 03-22）
- [x] 03-24-PLAN.md — 音频源参数探测契约 + WebP 100 / Opus 128 kbps 默认值（`G-03-5` 第一步，依赖 03-22）
- [x] 03-25-PLAN.md — 读取源音频采样率 / 码率并作为默认值（`G-03-5` 第二步，依赖 03-24）

**Wave 13 — UAT 缺口修复（`G-03-7` … `G-03-9`）**

- [x] 03-26-PLAN.md — 图片缩略图随卡片缩放 + 详情栏图片尺寸（`G-03-7` / `G-03-8`）
- [x] 03-27-PLAN.md — 开发宿主加入两张 4096² 压缩演示大图，让转码 busy 态可见（`G-03-9`）

**Wave 14 — 验证缺口修复（`G-03-10` / `G-03-11`）**

- [x] 03-28-PLAN.md — 替换 / 原地转码后预览与图片尺寸立即刷新（`G-03-10`）
- [x] 03-29-PLAN.md — 非法工程 `.schema.jsonc` 显示可见错误条、不静默回退（`G-03-11`，依赖 03-28）

**Wave 15 — 验证缺口修复（`G-03-12` / `G-03-13`）**

- [x] 03-30-PLAN.md — 同路径转码也遵守「覆盖旧文件」：不覆盖先备份 `-origin`、覆盖才就地写（`G-03-12`）
- [x] 03-31-PLAN.md — 详情栏显示文件大小，与图片尺寸共用一次字节读取（`G-03-13`）

**Wave 16 — 追加批次（2026-10-20 用户验收反馈）：接口 / 契约（仅类型 / 常量 / 默认值）**

- [ ] 03-32-PLAN.md — 素材条目「是否已登记」标记 + 图片 / 音频转码预设表（图片默认无损 100）+ 三段说明文案

**Wave 17 — 追加批次：未登记数据层 + 转码预设换算**

- [ ] 03-33-PLAN.md — 未登记文件扫描 + 注册 / 注销数据动作 + 保存只写已登记（依赖 03-32）
- [ ] 03-35-PLAN.md — 单位换算与档位解析 + 转码弹窗四档预设 / 说明 / 改名提示（依赖 03-32）

**Wave 18 — 追加批次：未登记黄卡与注册 / 注销界面**

- [ ] 03-34-PLAN.md — 黄色缩略图 + 注册 / 注销按钮（注销两次确认）+ 删除文案区分（依赖 03-33）

**Wave 19 — 追加批次：开发宿主「新增素材」顶层整合**

- [ ] 03-36-PLAN.md — 真实文件选择 → 卡片 → 保存 → 重新切入仍存在；并给宿主预置未登记样本 `unregistered.png`（依赖 03-33、03-34）

**Wave 20 — 追加批次：人工验收登记**

- [ ] 03-37-PLAN.md — 新增素材链路 + 未登记注册 / 注销两条人工验收写入 `03-UAT.md`（依赖 03-34、03-35、03-36）

**Wave 21 — UAT 追加修复（2026-10-21 用户实测）：新增素材无效 + 未登记黄卡不可见**

- [ ] 03-38-PLAN.md — 选文件先取后清 + 分类后缀白名单（新增 / 替换 / 未登记扫描）+ 未登记黄色做到卡片上可见 + 真实浏览器复验两条流程并收口 `03-UAT.md`（依赖 03-36、03-37）

**Wave 22 — 保存模型修订（2026-10-21 第二轮 UAT）：新增 / 注册自动保存 + 保存按钮变黄**

- [ ] 03-39-PLAN.md — 新增 / 注册成功后自动写当前分类列表 + 切出面板写盘全部未落盘分类 + 有改动时保存按钮变黄（注销 / 删除 / 转码仍手动保存）+ 按新口径复验两条流程并收口 `03-UAT.md`（依赖 03-38）

**UI hint**: yes

### Phase 4: 地图编辑

**Goal**: 用户可编辑地图（层 / 块 / 通行性）。
**Depends on**: Phase 1
**Requirements**: MAP-01
**Success Criteria** (what must be TRUE):

  1. 用户可打开地图并查看层 / 块 / 通行性。
  2. 用户可绘制 / 擦除块并切换层，编辑即时反映。
  3. 用户可查看**只读**的通行性叠加层；新引擎通行性由图块属性决定，地图上不可单独编辑（2026-10-20 按用户决定修订，见 `04-CONTEXT.md` D-13 / D-23）。
  4. 地图编辑经统一命令 / 撤销路径，可撤销、可重做。

**Plans:** 16/16 plans complete
Plans:

**Wave 1 — 命名与地图域接口（仅类型，无实现）**

- [x] 04-01-PLAN.md — 命名报告 `INTERFACE-NAME.md` + 地图域类型 / 常量（先确认命名，再落声明）

**Wave 2 — 跨包接口声明 + 纯模型底座**

- [x] 04-02-PLAN.md — 跨包可选成员：`IEditorPanel.onBeforeClose` + `ITableGridProps.formMode`（只声明，行为在 04-15；依赖 04-01）
- [x] 04-03-PLAN.md — 地图测试夹具 + 文档校验 / 不可变写入 + 纯渲染模型（依赖 04-01）

**Wave 3 — Tracer / 笔刷几何 / 关闭前询问行为**

- [x] 04-04-PLAN.md — 端到端 tracer：打开地图 → 渲染 → 画一格 → 保存 + 图块纹理（依赖 04-03）
- [x] 04-05-PLAN.md — 笔刷几何 / 填充 / 剪贴板（依赖 04-03）
- [x] 04-15-PLAN.md — 内核行为：关闭标签前先激活再询问、可取消（依赖 04-02；接口与实现分属两个计划）

**Wave 4 — 只读通行度 / 最近使用 / 脏比较 / 校验**

- [x] 04-06-PLAN.md — 只读通行度 + 渲染模型接入 + 最近使用 + 脏比较 + 校验（依赖 04-05）

**Wave 5 — 面板数据层（打开 / 保存 / 撤销）**

- [x] 04-07-PLAN.md — 清单 / 打开 / 切换 / 分域保存 / 一笔一次撤销（依赖 04-04 / 04-05 / 04-06）

**Wave 6 — 新建 / 加层 / 未保存 / 最近使用持久化**

- [x] 04-08-PLAN.md — 新建地图 + 新增图层 + 四入口未保存确认 + 最近使用落盘（依赖 04-07）

**Wave 7 — 属性域（表单模式 + 地图属性抽屉）**

- [x] 04-09-PLAN.md — 表单模式实现 + 地图属性域 + 属性抽屉（依赖 04-08）

**Wave 8 — 第一层界面**

- [x] 04-10-PLAN.md — 工具栏 / 空态 / 状态条 / 保存提示行（依赖 04-07 / 04-08 / 04-09）

**Wave 9 — 图块调色板组件**

- [x] 04-11-PLAN.md — 擦除格 / 分组折叠 / 多格框选 / 最近使用分区（纯组件，不挂面板；依赖 04-10）

**Wave 10 — 调色板挂进面板**

- [x] 04-16-PLAN.md — 批量图片 URL hook + 选择 / 重试接线 + 占位替换（依赖 04-11；由 04-11 拆分而来）

**Wave 11 — 画布手势 / 右键菜单 / 叠加层**

- [x] 04-12-PLAN.md — 手势 / 快捷键 / 右键菜单 / 状态条搬进画布 / Pixi 叠加层 / 大地图（依赖 04-16）

**Wave 12 — 开发宿主接入**

- [x] 04-13-PLAN.md — 宿主适配器 + 演示数据 + 端到端（依赖 04-08 / 04-09 / 04-12 / 04-15）

**Wave 13 — 属性抽屉视图状态修复（回归修复）**

- [x] 04-17-PLAN.md — 属性抽屉首次打开即显示字段：三份属性状态并入视图状态 + 面板级回归测试（依赖 04-13）

**Wave 14 — 导出收口 / 门禁 / 手动验收**

- [x] 04-14-PLAN.md — **superseded**：`./map` 终态桶已在后续阶段成立，门禁由 04.4.1-18 / 05-12 / 05.1-07 覆盖；旧的 10 步人工验收已被 04.1-31 的 U-01…U-35 取代

**UI hint**: yes

### Phase 04.1: 地图渲染与布局重做 (INSERTED)

**Goal:** 把地图能力补齐到「能当编辑器用」：每图自定义格子尺寸、大素材 contain、图块动画、自动拼接、Tileset、256×256 大地图缩略；重做布局为左侧地图 + 底部最近/最常/收藏、右侧六类素材、50–200% 缩放；并修复 Phase 4 UAT 的演示图集红色、通行度红十字、属性抽屉塌陷。
**Requirements**: MAP-01（扩展）
**Depends on:** Phase 4
**Success Criteria** (what must be TRUE):

  1. 地图区宽 / 高由面板上的两个数字框控制（默认 13×13、范围 1–64）；显示网格以 32×32 为基准（100% 时 13×13 = 416×416、150% = 624×624），与地图自身声明的格子尺寸无关；缩放 50%–200% 放大整张画布，素材区拿剩余宽度（基准 320、最小 240，**没有最大宽度**）。
  2. 图块按每图 `cellWidth/cellHeight` 渲染；大素材保持宽高比 contain 并居中，小素材保持原尺寸居中；动画按目录帧数以 300ms 默认速度播放。
  3. 自动拼接支持 3×4（48 帧）与 2×3（24 帧），连接规则由宿主注入；Tileset 整图分格，可单格或框选多格并显示矩形预览。
  4. 大地图用整图缩略纹理一屏显示全图；普通模式只画可见格；256×256 地图可用。
  5. 左侧地图 + 底部「最近使用 / 最常使用 / 收藏」三页；右侧六类素材；Autotile 只显示左上角一格，Tileset 单独开关。
  6. 收藏 `1=擦除`、`2–9/0` 共 9 格，可拖拽排序并持久化到 `.editor`；只有 Tileset 不能收藏。
  7. 工具栏四向按钮与键盘方向键删除；线模式显示整条路径；属性抽屉不点外部关闭。
  8. Phase 4 UAT 三个问题修复：演示图集不再整片红、通行度四色箭头可辨、属性抽屉首次打开即显示字段行。
  9. 开发宿主可手动验收以上全部行为。

**Plans:** 40/40 plans closed（**38 executed + 2 superseded**）— **Complete 2026-10-27**
> 收口依据是 `04.1-31-SUMMARY.md`：12 条机器门禁全绿（lint 0 error / format 全过 / `editor-core` 106、`editor-impl` 1050、`editor-dev` 98 例 / 三个 typecheck 与四条结构门禁 exit 0），U-01…U-35 三十五条人工判据全部通过（U-33 / U-34 仅有用户口头确认，仓库无正文），G-04-1 / G-04-2 / G-04-3 三个 Phase 4 遗留问题收口。
> **`04.1-16` 与 `04.1-24` 不是「已通过」而是被取代**：两者都没有 SUMMARY，人工判据先后由 `04.1-24`、最终由 `04.1-31` 接管（D-38 / D-53）；它们的历史失败记录保留在 `04.1-UAT.md`。
> **仍未验收（不得算作通过）**：新建地图 / 新增图层 / 地图属性三条流程（开发宿主未接入），以及有意搁置的 alias / zIndex。
> 修复轮次对照：UAT 修复轮 `04.1-17`…`04.1-23`；第三轮 `04.1-32` / `04.1-33`（U-18…U-24）；第四轮 `04.1-34` / `04.1-35`（U-25）；第五轮 `04.1-36` / `04.1-37`（U-26…U-29）；第八轮 `04.1-38`（U-30…U-32）；第九 / 第十轮 `04.1-39` / `04.1-40`（U-35）。

Plans:

**Wave 1 — 接口与命名（纯声明）**

- [x] 04.1-01-PLAN.md — 命名报告 `INTERFACE-NAME.md` + 本阶段**全部**新接口成员（图块目录 / 视图状态 / 组件 props / 渲染模型）与常量 + 研究文件 OQ 收口（先确认命名，再落声明）

**Wave 2 — Tracer、纯模型与宿主目录**

- [x] 04.1-02-PLAN.md — Tracer：每图格子尺寸 + contain 端到端（`cellMetrics` + 渲染模型 + 画布尺寸）（依赖 04.1-01）
- [x] 04.1-03-PLAN.md — 帧信息与自动拼接纯模型（依赖 04.1-01）
- [x] 04.1-04-PLAN.md — 缩略与布局纯模型（依赖 04.1-01）
- [x] 04.1-05-PLAN.md — 图块偏好归一化 / 迁移 / 排序（依赖 04.1-01）
- [x] 04.1-06-PLAN.md — 宿主图块目录解析 + 七张真实演示图集（六类 / 动画 / 两种自动元件 / Tileset）+ 256×256 演示地图（G-04-1 收口）（依赖 04.1-01）

**Wave 3 — 渲染模型与面板数据层**

- [x] 04.1-07-PLAN.md — 渲染模型接入度量 / 动画 / 自动拼接 / 缩略 / 整条路径 / 视口（依赖 02、03、04）
- [x] 04.1-08-PLAN.md — 偏好文件统一 + 落笔统计 + 视图动作 + 视口来自能力 + `recentStatus` 离开 Loading（依赖 05）

**Wave 4 — 画布视口与 Pixi 渲染**

- [x] 04.1-09-PLAN.md — 13×13 视口化 + 删除方向键 / 滚轮移动 + 整条路径预览 + 向 MapSurface 转发 props（依赖 07、08）
- [x] 04.1-10-PLAN.md — Pixi 度量定位 / 整条路径绘制 / 动画 / 自动拼接四块 / 缩略纹理 / 四色箭头（G-04-2 收口）（依赖 07）

**Wave 5 — 左右布局与缩放**

- [x] 04.1-11-PLAN.md — 左列地图 + 右列素材骨架 + 删除四向按钮 + 缩放滑块 + 视口格数 / 帧速接线（依赖 08、09）

**Wave 6 — 右侧六类素材**

- [x] 04.1-12-PLAN.md — 分类导航 / 普通素材网格 / Tileset 整图分格与多格框选；删除旧调色板（依赖 11）

**Wave 7 — 底部三页与收藏**

- [x] 04.1-13-PLAN.md — 最近 / 最常 / 收藏三页 + 收藏栏 + 右键收藏 + 数字键（依赖 12）

**Wave 8 — 抽屉与桶导出门禁**

- [x] 04.1-14-PLAN.md — 属性抽屉修复（G-04-3 收口）+ 桶导出 + 四条结构门禁（依赖 10、13；不碰 types.ts）

**Wave 9 — 接口终态（纯接口计划）**

- [x] 04.1-15-PLAN.md — 删除 `crop`、必填化文档 / 素材组 / 渲染模型 / 视图状态字段，并机械对齐生产者（依赖 14）

**Wave 10 — 全量门禁与手动验收**

- [x] 04.1-16-PLAN.md — `pnpm lint` / `pnpm format:check` / 全量测试 / typecheck / 四门禁 + 开发宿主九条手动验收（依赖 15）——**superseded by 04.1-31；其人工判据已被取代**（机器门禁当年已跑过并留档在 `04.1-UAT.md`，第一轮人工验收十条未通过；判据先后由 `04.1-24`、最终由 `04.1-31` 接管，D-38 / D-53。**没有 SUMMARY，也不声称通过**）

**Wave 11 — UAT 修复轮：接口与命名（纯声明）**

- [x] 04.1-17-PLAN.md — 声明「32 基准显示格 + 整体渲染倍率 + 地图区宽 / 高面板参数 + 顶栏图格尺寸标签」的字段、常量与回调（含 `IMapToolbarProps.cellWidth/cellHeight` 与文案格式）+ 命名确认（依赖 无；D-39 / D-40 / D-41 / D-42）

**Wave 12 — 自动保存契约与地图区尺寸语义**

- [x] 04.1-18-PLAN.md — `editor-core`：切走 / 关闭 / 替换前按顺序 await 面板落盘，收紧两个钩子的契约（依赖 17；D-37）
- [x] 04.1-19-PLAN.md — 画布 = 宽高 × 32 × 缩放（与文档格尺寸无关）；缩放只放大整张画布；素材区拿剩余宽度（只有 240 下限、没有上限）；命中 / 滚动 / 叠加层统一倍率（依赖 17；D-39 / D-41）

**Wave 13 — 版面重排、地图区宽高控件与渲染清晰度**

- [x] 04.1-20-PLAN.md — 顶栏通栏 / 左列地图 / 右列素材通高 / 分类横排换行 + 工具栏「宽 / 高」数字框 + 顶栏只读图格尺寸标签（`图格尺寸：{cellWidth}px * {cellHeight}px`）+ 删除 `?mapViewport=wide`（依赖 19；D-31 / D-32 / D-40 / D-42）
- [x] 04.1-21-PLAN.md — 最近邻 + 缩略纹理按显示分辨率 + 真实四帧自动元件 + 演示通行数据（依赖 17、19；D-34 / D-35 / D-36）

**Wave 14 — 快捷栏与地图自动保存**

- [x] 04.1-22-PLAN.md — 收藏格显示槽位键 + 描边 + 只留拖拽；最近 / 最常只显示缩略图（依赖 20；D-33）
- [x] 04.1-23-PLAN.md — 地图面板切走 / 关闭 / 换图自动保存，删除整套「未保存」弹窗（依赖 17、19、20；D-37）

**Wave 15 — 阶段收口**

- [x] 04.1-24-PLAN.md — 重跑全量门禁 + 修订后的九条人工判据（覆盖 U-01…U-10，含宽 / 高控件、32 基准画布与顶栏图格尺寸标签随地图变化），本计划通过即阶段可收口（依赖 18、20、21、22、23；D-38 / D-40 / D-42）——**superseded by 04.1-31；其人工判据已被取代**（第二轮人工验收 U-11…U-17 七条未通过；判据由 `04.1-31` 接管，D-53。**没有 SUMMARY，也不声称通过**）

**Wave 16 — 第四轮修复：接口与命名（纯声明）**

- [x] 04.1-25-PLAN.md — 声明标尺厚度常量 `MAP_RULER_SIZE`、地图区宽度含标尺的口径、Tileset 编号段参数 `tilesetReserve` / `tilesetUnit` + `INTERFACE-NAME.md` 的 §Plan 25…§Plan 31 命名表与用户确认（依赖 无；D-43 / D-47 / D-51 / D-53）

**Wave 17 — 地图区结构与比例、演示数据与宿主目录正确性**

- [x] 04.1-26-PLAN.md — 地图区 = 标尺 + 画布、单一滚动容器、宽度含 20px 标尺、删除素材区最小宽度、滑块改名「地图区比例」、宽 / 高框改为失焦 / 回车提交（依赖 25；D-43 / D-44 / D-45 / D-46）
- [x] 04.1-29-PLAN.md — 自动元件演示改「只与同类连接」+ 4×3 带空洞演示区 + 引擎 256 种连接对拍黄金测试 + Tileset 编号按 `tilesetReserve + tilesetUnit` 累计 + 第二张 Tileset 演示图（依赖 25；D-49 / D-50 / D-51）

**Wave 18 — 素材分类导航（Tileset 并入同一排）**

- [x] 04.1-27-PLAN.md — 六类同一排、`space-around`、等宽铺满、竖线分隔；Tileset 改为普通分类并删除 `tilesetOpen` 一族（依赖 25；与 26 共享 `map.css` 故排在其后；D-47）

**Wave 19 — 收藏拖拽反馈**

- [x] 04.1-28-PLAN.md — 拖动源降不透明度 + 悬停目标强调描边（依赖 25；与 26 / 27 共享 `map.css` 故排在其后；D-48）

**Wave 20 — Tileset 多图视图**

- [x] 04.1-30-PLAN.md — Tileset 视图渲染目录里的全部图、每图一块 + 图名 + 分割线、全视图只有一个滚动容器（依赖 27、29；D-52）

**Wave 21 — 第四轮阶段收口**

- [x] 04.1-31-PLAN.md — 重跑全量门禁 + U-01…U-35 三十五条人工验收（含第四轮布局模型、第三轮观感七条、U-25 图集真实行数、U-26 / U-27 面板键盘与帧数默认、U-28 / U-29 大地图逐格渲染、U-30 小地图缩略铺满、U-31 通行度蒙版与更大箭头、U-32 面板根聚焦框、U-33 / U-34 用户已确认通过、U-35 比例控件宽度与第二行换行），本计划通过即阶段可收口（依赖 26、27、28、29、30、32、33、34、35、36、37、38、39、40；D-53）——**已完成 2026-10-27：机器门禁全绿（lint 0 error / format 全过 / `editor-core` 106、`editor-impl` 1050、`editor-dev` 98 例 / 三个 typecheck 与四条结构门禁 exit 0），U-01…U-35 全部通过（U-33 / U-34 仅用户口头确认），G-04-1 / G-04-2 / G-04-3 收口；证据见 `04.1-31-SUMMARY.md`**

**Wave 22 — 第三轮修复：图块渲染**

- [x] 04.1-32-PLAN.md — 真实图集矩形纯函数 + 一个源格等比贴图的背景样式纯函数，三个组件共用（U-18 / U-20 / U-21；依赖 25、30）

**Wave 23 — 第三轮修复：交互、叠加层与标尺**

- [x] 04.1-33-PLAN.md — 数字键上移面板根（输入控件内不拦截）+ 通行度箭头变细（32×32 四向不重叠）+ 滑块与标签间距 + 标尺纵轴顶对齐与格子刻度线（U-19 / U-22 / U-23 / U-24；与 32 共享 `constants.ts` 故排在其后）

**Wave 24 — 第四轮修复：图集真实行数（接口，纯声明）**

- [x] 04.1-34-PLAN.md — `IMapTileGroup.rows` 可选字段 + `INTERFACE-NAME.md` §Plan 34 / §Plan 35 + 决策 D-54，含命名确认 checkpoint（U-25；依赖 33）——**命名已确认：字段名 `rows` / 语义为来源图片真实行数 / 过渡期保持可选 / 消费范围只限整张图集高度，用户回复「全部可以」**

**Wave 25 — 第四轮修复：图集真实行数（实现）**

- [x] 04.1-35-PLAN.md — 宿主给每个素材组填真实行数 + 普通 Grid / 横向动画按真实行数算图集高度 + 底部栏 / 收藏栏 / 素材区 / 演示目录回归断言（U-25；依赖 34）

**Wave 26 — 第五轮修复：面板键盘与帧数默认**

- [x] 04.1-36-PLAN.md — 面板根可聚焦 + 点面板空白处把焦点落到根上（输入框 / 按钮 / 画布 / 滑块不抢焦点）+「显示帧数」默认打开（U-26 / U-27；D-55 / D-56）

**Wave 27 — 第五轮修复：大地图缩略逐格渲染**

- [x] 04.1-37-PLAN.md — 大地图缩略改吃与普通模式同一套逐格数据（自动元件四块 + contain + 第 0 帧）+ 四块展开的可见性上限 + 按裁切矩形共享纹理（U-28 / U-29；依赖 36 仅为 `constants.ts` 同文件顺序；D-57）

**Wave 28 — 第八轮修复：小地图缩略、通行度蒙版与聚焦框**

- [x] 04.1-38-PLAN.md — 大地图缩略允许放大（`resolveTileDest` 可选 `allowUpscale`，仅缩略开启，普通模式不变）+ 通行度先铺 0.7 纯黑蒙版再画更大的四色箭头（头部 8 / 7，32×32 不重叠）+ 面板根 `:focus` / `:focus-visible` 不画默认聚焦框（U-30 / U-31 / U-32；依赖 37 仅为 `renderModel.ts` / `constants.ts` / `MapSurface.tsx` 同文件顺序）

**Wave 29 — 第九轮修复：工具栏换行与地图区比例控件宽度**

- [x] 04.1-39-PLAN.md — 「地图区比例」控件定住最小宽度 208px、滑块轨道不再被压缩（96px）+ 顶栏第二行放不下时整行换行、顶栏变高（`.emap-toolbar-edit-row`），第一行不换行（U-35；依赖 38 仅为 `map.css` 同文件顺序；纯布局、无行为变更）

**Wave 30 — 第十轮修复：地图区比例标签右间距**

- [x] 04.1-40-PLAN.md — 「地图区比例」标签补 6px 右间距（连同容器 4px 间隙共 10px，与 U-22 不透明度滑块同口径），滑块手柄拖到最左端不再压住最后一个字；轨道 96px、百分比 38px、容器 208px、缩放范围与松手才发布全部不动（U-35 残余；依赖 39 仅为 `map.css` 同文件顺序；纯布局、无行为变更）

**阶段收口说明（2026-10-27）**：本阶段由 `04.1-31` 收口为 Complete，40 份计划全部关闭（38 已执行 + 2 被取代）。可用的地图能力见 `04.1-31-SUMMARY.md` 的 U-01…U-35 表；**不包含**新建地图 / 新增图层 / 地图属性三条流程（开发宿主未接入，待用户另行验收），也不包含有意搁置的 alias / zIndex。Phase 4 本身仍是 `16/17`（`04-14` 未执行），与本阶段收口无关。

### Phase 04.2: 面板内容解耦与文件资源管理器 (INSERTED)

**Goal**: 把「面板」和「组件」的职责拆开：面板是唯一知道路径的角色，负责读文件、把内容分配给一个或多个组件、把组件交回的内容写回文件；组件不接触路径，只接收内容，内部编辑，需要保存时发出保存请求，并通过 ref 暴露读取 / 替换 / 脏状态 / 已保存标记。新增文件资源管理器面板：浏览项目文件，按面板对完整路径的判断选择可用面板，多个候选时由用户选择。表格面板保持三栏，每栏表格组件改用组件契约。04.2 内分波次把表格、地图、素材三个面板都按「功能区组件」拆开，并补上文件变化同步与关闭前提示。
**Depends on**: Phase 4.1
**Requirements**: None
**Success Criteria** (what must be TRUE):

  1. 面板只负责路径、读文件、分配内容和保存；组件可在「只给内容」的情况下独立使用，不读取任何文件路径。
  2. 组件通过 ref 暴露读取当前内容、替换内容、判断未保存、标记已保存；保存请求携带内容快照并返回结果。
  3. 切走标签时面板主动保存；关闭有未保存改动的标签时弹出「保存并关闭 / 不保存关闭 / 取消」，选择丢弃时不再触发普通切走的落盘。
  4. 宿主提供文件变化流；面板收到变化后按「不脏自动刷新、脏则提示冲突」处理，同一次变化只处理一次。
  5. 新增文件资源管理器面板：单目录列表 + 面包屑，面板类型用完整路径判断能否打开并提供打开参数；多个候选每次由用户选择。
  6. 表格面板保持三栏；表格空栏复用同一个文件浏览器，过滤规则与表格的「能否打开」判断一致。
  7. 表格、地图、素材三个面板均按现有功能区拆成可复用组件；既有行为不回归，开发宿主可持续手动验收。

**Plans:** 23/23 plans complete
**UI hint**: yes

Plans:

**Wave 1 — 命名提案（不改源码）**

- [x] 04.2-01-PLAN.md — 写 `INTERFACE-NAME.md`（Plan 02…17 各一节），并把 O1 分层取舍交用户确认；`checkpoint:decision` 通过后才进下一波

**Wave 2 — 接口声明（只类型，零行为）**

- [x] 04.2-02-PLAN.md — core 声明：关闭三态（`PanelCloseChoice` / `onRequestClose` / `onDiscard`）、变化流（`EditorFileChangeKind` / `IEditorFileChange` / `watch` / `onResourceChange`）、面板类型 `canOpen` / `createOpenParam`（3 个任务，已 complete；B1 的 `activateTab` 签名变更已移出，见 04.2-02.1）
- [x] 04.2-03-PLAN.md — impl 声明：可编辑组件契约、文件浏览器 props、共享弹窗 props、资源管理器四件套、地图 `resolveMapPath`

**Wave 3 — 外壳语义与共用浏览器**

- [x] 04.2-04-PLAN.md — core 关闭三态 + 跳过落盘（**B1 后其「切出提前投递 / `enqueueDeparture`」部分由 04.1 覆盖；三态保留**）
- [x] 04.2-02.1-PLAN.md — **B1 接口**：`IShellSystem.activateTab` 返回类型 `void` → `Promise<void>`（JSDoc 写明先等旧面板 `onSwitchOut`、再通知 React）+ 实现类签名对齐（方法体不改）；纯接口、零行为、无新测试（依赖 02；必须先于 04.1 执行）
- [x] 04.2-04.1-PLAN.md — **B1**：`activateTab` 先 `await` 旧面板 `onSwitchOut` 再改状态 / 通知，删除 `enqueueDeparture`，三条入口共用可等待前缀，重写 `shellSwitchOrder.test.ts`（保存中仍挂载 / 不重复保存；依赖 02、**02.1**、04）
- [x] 04.2-06-PLAN.md — 共用文件浏览器 `FileBrowser`（单目录 + 面包屑 + 四态 + 可换 test id 前缀）
- [x] 04.2-14-PLAN.md — 地图去路径（可复用组件只收 URL 表）+ 地图面板类型 `canOpen` / `createOpenParam`
- [x] 04.2-16-PLAN.md — 素材去路径（预览收 `mime`、字体收 `fontFamily`、字节改零参加载器）+ 素材面板类型打开能力

**Wave 4 — 变化流与表格空栏**

- [x] 04.2-05-PLAN.md — core 文件变化流接线（订阅 / 校验 / 索引缓存同步 / 不预读转发）
- [x] 04.2-07-PLAN.md — 表格空栏改用共用浏览器（打开态含 schema、删除态不含）
- [x] 04.2-09-PLAN.md — 两个共享面板弹窗（关闭三态 / 外部变化冲突）
- [x] 04.2-12-PLAN.md — 资源管理器能力（面板 + 类型工厂 + 视图 + 候选弹窗 + `./explorer` subpath + 依赖门禁）

**Wave 5 — 表格契约与地图 / 素材面板**

- [x] 04.2-08-PLAN.md — `EditableTable` + `TablePanel` 草稿归属反转（组件持草稿、面板持副本）
- [x] 04.2-15-PLAN.md — 地图面板：URL 上移 + 三类外部变化 + 关闭三态
- [x] 04.2-17-PLAN.md — 素材面板：两类外部变化 + 关闭三态

**Wave 6 / 7 — 表格外部变化、关闭与开发宿主接线**

- [x] 04.2-10-PLAN.md — 表格外部变化同步（基线比较、回声抑制、冲突弹窗）
- [x] 04.2-11-PLAN.md — 表格关闭三态（保存 / 丢弃 / 取消）
- [x] 04.2-13-PLAN.md — 开发宿主接线（`MemoryBackend.watch`、资源管理器注册、地图路径解析）；排在 wave 7，因为两条同步断言依赖 Plan 10 的外部变化处理

**Wave 8 — 收口**

- [x] 04.2-19-PLAN.md — 修开发宿主 5 条红项：表格工具栏接住「面板侧未保存」（撤销 / 代码编辑器写回后能保存）、地图加层把用户起的层名立刻落盘（自写回声不再重载、不改当前层）、两条地图关闭用例改走三态弹窗；带两条面板级回归用例（依赖 10、11、13、15、17；**必须排在 18 之前**）
- [x] 04.2-18-PLAN.md — 三包 + 四门禁 + lint/format 整验，回填 `04.2-VALIDATION.md`，交付 `04.2-UAT.md`

**Wave 9 — UAT gap closure（2026-10-29 插入）**

- [x] 04.2-20-PLAN.md — **G-04.2-U01**：资源管理器面包屑在根段 `/` 与第一个目录段之间多出一个分隔符（`demo` 显示成 `/ /demo`），改成 `/demo`；补一级目录与多级目录两条防回归断言（依赖 06）。**已完成**：分隔符改为只在 `index > 0` 渲染，16 条用例全绿、typecheck exit 0
- [x] 04.2-25-PLAN.md — **G-04.2-U01-baseline**（2026-10-29 追加）：斜杠修好后复看仍发现当前目录（蓝色）与上级目录（黑色）文字不在同一水平基线——让 `.efb-crumb` 与 `.efb-crumb-current` 共用 24px 行盒（不改导航 / test id / 颜色 / 32px 工具栏），补一条读 CSS 源码的防回归断言（依赖 20）。**已完成**（17 条用例全绿、typecheck exit 0）
- [ ] **SUPERSEDED by Phase 04.3** — 04.2-21-PLAN.md — 原「表格面板内防抖自动保存」取舍 / 命名；改由 04.3 的资源层写缓冲方案接管，不再执行
- [ ] **SUPERSEDED by Phase 04.3** — 04.2-22-PLAN.md — 原表内 400ms 防抖自动保存实现；改由 04.3 接管，不再执行
- [ ] **SUPERSEDED by Phase 04.3** — 04.2-23-PLAN.md — 原表内防抖的既有测试对齐；改由 04.3 接管，不再执行
- [ ] **SUPERSEDED by Phase 04.3** — 04.2-24-PLAN.md — 原表内防抖的开发宿主端到端与判据；改由 04.3 接管，不再执行

### Phase 04.3: 资源写入缓冲与表格自动保存 (INSERTED)

**Goal**: 把「什么时候写盘」从各个面板 / 组件收回到资源层：新增按路径的写缓冲，写入只进缓冲 + 缓存，防抖 5 秒后 flush；切标签 / 关闭 / 页面失焦 / 释放时统一 flush。表格改为字段确认（blur / 回车）后写一次缓冲，不再要求手动保存才能落盘；同一张表允许在两栏同时打开，写入后 50ms 合并通知，另一栏立即更新，最后写盘者胜；有 pending 时右上角显示等待保存提示并在 `beforeunload` 弹浏览器原生确认；地图 / 素材保存时机不变，但写入同样走缓冲。
**Depends on**: Phase 04.2
**Requirements**: None
**Success Criteria** (what must be TRUE):

  1. 资源层按路径维护待写缓冲；`request` 先读缓冲；磁盘 flush 防抖 5 秒，写入通知 50ms 合并。
  2. 表格字段在 blur / 回车确认后写入缓冲，不需要手动点保存；草稿与撤销仍留在组件。
  3. 同一张表可在同一表格面板两栏同时打开；一栏确认后另一栏立即更新；同时确认则最后写盘者胜，同面板不弹冲突。
  4. 切标签 / 关闭 / 页面失焦 / 释放编辑器都会 flush；关闭标签显示「正在保存…」，失败保持打开。
  5. 有 pending 时右上角显示「正在等待保存，请勿关闭页面或浏览器」；`beforeunload` 弹原生确认。
  6. 地图 / 素材保存时机不变；既有 04.2 面包屑修复与三包门禁不回归。

**Plans:** 25/25 plans complete
**UI hint**: yes

Plans:

- [x] 04.3-22-PLAN.md
- [x] 04.3-23-PLAN.md
- [x] 04.3-24-PLAN.md
- [x] 04.3-25-PLAN.md

- [x] 04.3-20-PLAN.md
- [x] 04.3-21-PLAN.md

- [x] 04.3-16-PLAN.md
- [x] 04.3-17-PLAN.md
- [x] 04.3-18-PLAN.md
- [x] 04.3-19-PLAN.md

- [x] 04.3-14-PLAN.md
- [x] 04.3-15-PLAN.md

**Wave 1**

- [x] 04.3-01-PLAN.md — 命名与接口契约确认（INTERFACE-NAME.md，零源码改动）

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 04.3-02-PLAN.md — editor-core 纯类型声明（缓冲条目 / 写盘与待写成员 / 面板上下文 / 外壳待写布尔）

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 04.3-03-PLAN.md — editor-impl 纯声明（每栏待写布尔 / 数字输入提交契约）
- [x] 04.3-04-PLAN.md — 写缓冲本体：写只进缓冲、读穿透、5 秒防抖、立刻 / 全量写盘、释放顺序

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 04.3-05-PLAN.md — 写入后 50ms 合并通知，丢弃与释放时取消
- [x] 04.3-06-PLAN.md — 外壳落盘点（切标签 / 关标签 / 释放）与页面生命周期（关闭页面 / 页面卸载 / 窗口失焦）
- [x] 04.3-08-PLAN.md — 表格字段确认即写缓冲、保存按钮立即写盘、未保存两来源
- [x] 04.3-09-PLAN.md — 数字输入与成对数字框改为失焦 / 回车提交

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 04.3-07-PLAN.md — 右上角「正在等待保存，请勿关闭页面或浏览器」提示
- [x] 04.3-10-PLAN.md — 同一张表两栏同步、最后写盘者胜、同面板不弹冲突
- [x] 04.3-11-PLAN.md — 迁移「保存后读磁盘」断言（表格 / 素材 / 地图）

**Wave 6** *(blocked on Wave 5 completion)*

- [x] 04.3-12-PLAN.md — 宿主端到端（改一格不点保存 → 5 秒后落盘 / 切标签立刻落盘 / 关标签正在保存）

**Wave 7** *(blocked on Wave 6 completion)*

- [x] 04.3-13-PLAN.md — 收口：三包全量 + 四条结构门禁 + lint / 格式 + 人工验收清单

### Phase 5: 代码编辑

**Goal**: 用户可编辑代码（Monaco）。
**Depends on**: Phase 1
**Requirements**: CODE-01
**Success Criteria** (what must be TRUE):

  1. 用户可打开 Monaco 代码编辑器并编辑项目代码。
  2. 保存后代码生效，且行为与现状一致。
  3. 用户可在该能力内打开 / 切换对应代码文件。

**Plans:** 13/13 plans complete
Plans:

**Wave 1 — 命名与接口（零源码改动）**

- [x] 05-01-PLAN.md — `INTERFACE-NAME.md`（Plan 02–13 全部命名登记）+ 命名确认 checkpoint

**Wave 2 — 跨包接缝与 code 域声明（仅类型）**

- [x] 05-02-PLAN.md — `src/react` 片段请求 / 打开器 + `src/code` 类型 / 常量 / 桶 + workspace 依赖

**Wave 3 — 纯逻辑**

- [x] 05-03-PLAN.md — 语言映射 / 片段裁剪 / JSON 门禁（三份纯函数 + 单测）

**Wave 4 — Tracer**

- [x] 05-04-PLAN.md — 端到端 tracer：注册面板 → 打开文件 → 编辑 → 保存 → 立刻读回

**Wave 5 — 并行三条（文件源 / 视图 / 旧打开器退役）**

- [x] 05-05-PLAN.md — 文件源导航与保存语义（脏 / 阻止切换 / 快照 / 重建 / 并发）
- [x] 05-07-PLAN.md — 工具栏 / 外观 / 状态块 / 命令下拉 / `.ecode-*` 样式
- [x] 05-10-PLAN.md — 删除旧 `ICodeEditorOpener`，表格两个调用点改走注入源 + 2 份测试迁移

**Wave 6 — 外部变化与关闭 / 表格测试迁移**

- [x] 05-06-PLAN.md — 外部干净重读 / 冲突 / 删除两态 / 关闭三态 / `onSwitchOut`
- [x] 05-13-PLAN.md — 迁移剩余 3 份表格测试（`duplicatePath` / `panelSync.uat` / `schemaMode`）

**Wave 7 — 诊断**

- [x] 05-08-PLAN.md — 面板自算语法诊断（语法开、语义关）+ JSONC 选项

**Wave 8 — 注入源**

- [x] 05-09-PLAN.md — 注入源模式（`onSave` / `onCancel` / 只读 / 片段范围 marker）

**Wave 9 — 开发宿主**

- [x] 05-11-PLAN.md — 注册面板 / 演示文件 / 打开器 / 片段菜单 / 删除旧 Provider / 端到端重写

**Wave 10 — 收口**

- [x] 05-12-PLAN.md — 三包测试 / typecheck / 四门禁 / lint / format + VALIDATION 回填 + UAT 清单

**UI hint**: yes

### Phase 05.1: 代码编辑 UAT 修复 (INSERTED)

**Goal:** 修掉 Phase 5 人工验收提出的三类问题：①「代码文件内片段」改为「跳到文件并选中锚点区间」，消除文件与片段同时编辑的冲突；② 代码面板的 Monaco 主题跟随外壳，不再默认深色；③ 开发宿主提供可手动验收「外部修改」的入口。
**Requirements**: CODE-01
**Depends on:** Phase 5
**Success Criteria** (what must be TRUE):

  1. 打开「代码文件内片段」时：文件已打开 → 切到该标签并选中起止锚点之间的内容；文件未打开 → 打开文件后再选中；锚点找不到 → 照常打开文件并在通知行提示。
  2. 同一片段重复打开不再新建标签；先开片段后开文件也不会产生第二个编辑器。
  3. 表格字段场景保持现有独立片段面板（`onSave` 写回与表格撤销不变）；它与文件同开的冲突作为已知风险记录，不在本阶段处理。
  4. 代码面板的 Monaco 主题跟随外壳（浅色外壳下不再显示深色编辑器）。
  5. 开发宿主提供「在面板背后修改文件」的入口，使「外部修改 → 干净静默重读 / 脏弹冲突」可手动验收。
  6. 三包测试 / typecheck / 四条结构门禁 / lint / format 不回归。

**Plans:** 7/7 plans complete

Plans:

**Wave 1 — 命名登记 + 阻塞确认（零源码改动）**

- [x] 05.1-01-PLAN.md — `INTERFACE-NAME.md`（Plan 02–07 全部命名登记）+ 命名确认 checkpoint

**Wave 2 — 纯类型声明（零行为）**

- [x] 05.1-02-PLAN.md — 所有新类型 / 新成员 / 新常量一次声明 + `ICodePanelOpener.openRange` 必选（5 份表格测试共 10 处替身补齐）+ 最小初始化

**Wave 3 — tracer：外壳投递 + 锚点定位 + 面板选中**

- [x] 05.1-03-PLAN.md — 去重命中把带 `selection` 参数的打开请求交给持有者（含已是活动标签）+ `locateAnchorRange` + `readCodeRangeOpenParam` + 面板选中端到端

**Wave 4 — 主题应用**

- [x] 05.1-04-PLAN.md — 主题跟随外壳（`CodePanel.applyTheme` + `ICodeEditorCapabilities.theme` + 初始化应用一次）

**Wave 5 — `openRange` 实现 + 片段菜单改造**

- [x] 05.1-05-PLAN.md — `createCodePanelOpener.openRange` 真实实现 + 两个片段菜单改为「跳到文件并选中」，退役拼回逻辑 + 端到端用例

**Wave 6 — 开发宿主「后台改文件」入口**

- [x] 05.1-06-PLAN.md — 「在后台修改 item.ts」菜单（直写内存后端）+ 干净静默重读 / 脏弹冲突两态

**Wave 7 — UAT 清单 + 全量门禁**

- [x] 05.1-07-PLAN.md — `05.1-UAT.md` 人工验收清单 + UI-SPEC 主题段修订 + 全量门禁

### Phase 6: 事件编辑器

**Goal**: 用户可编辑事件脚本（Blockly）。
**Depends on**: Phase 1, Phase 5
**Requirements**: EVENT-01
**Success Criteria** (what must be TRUE):

  1. 用户可打开 Blockly 事件编辑器。
  2. 用户可用积木搭建 / 修改事件脚本。
  3. 事件脚本保存后生效，并与代码视图保持一致。

**Plans:** 23/23 plans executed

- [x] 06-15-PLAN.md
- [x] 06-16-PLAN.md
- [x] 06-17-PLAN.md
- [x] 06-18-PLAN.md
- [x] 06-19-PLAN.md
- [x] 06-20-PLAN.md
- [x] 06-21-PLAN.md
- [x] 06-22-PLAN.md
- [x] 06-23-PLAN.md

**Wave 1 — 命名与接口登记（零源码改动）**

- [x] 06-01-PLAN.md — `06-INTERFACE-NAME.md`（Plan 02–14 全部命名）+ 命名确认 checkpoint

**Wave 2 — 跨包类型 / 常量 / 接线（仅声明）**

- [x] 06-02-PLAN.md — `event` 子路径类型与常量 + `./event` 导出 + 依赖边界规则

**Wave 3 — 纯模型层**

- [x] 06-03-PLAN.md — 树操作 / 规范化 / 序列化 / 校验 + 共享测试夹具

**Wave 4 — 注册表与事件集端口（并行）**

- [x] 06-04-PLAN.md — `BlockRegistry` + 内置通用块 pack
- [x] 06-05-PLAN.md — `createEventCatalog` 只读查询面 + 转译器契约测试

**Wave 5 — tracer**

- [x] 06-06-PLAN.md — 端到端 tracer：打开 → 渲染 → 改参数 → 保存 → 重开读回

**Wave 6 — 完整积木树**

- [x] 06-07-PLAN.md — 行 / 缩进 / 折叠 / 十种参数 / 值槽两态 / 未知块 / 手写 JS 弹层

**Wave 7 — 拖拽 / 键盘重排**

- [x] 06-08-PLAN.md — 指针拖动 / 插入线 / 让位动画 / 自动滚动 / 键盘重排

**Wave 8 — 积木搜索**

- [x] 06-09-PLAN.md — 分组过滤 / 键盘选择 / 三种插入位置

**Wave 9 — 完整面板**

- [x] 06-10-PLAN.md — 事件列表四态 / 新建删除 / 工具栏 / 保存 / 关闭三态

**Wave 10 — 双视图**

- [x] 06-11-PLAN.md — 中立文本可编辑 / 真实格式只读 / 复制 / `EventEditorView`

**Wave 11 — 撤销 / 重做**

- [x] 06-12-PLAN.md — 整树快照 / 按类型分派 / 屏障 / 跨事件守卫

**Wave 12 — 样式与开发宿主**

- [x] 06-13-PLAN.md — `event.css` + 开发宿主演示 + e2e

**Wave 13 — 收口**

- [x] 06-14-PLAN.md — 全量门禁 / VALIDATION 回填 / UAT / 产出清单

**UI hint**: yes

### Phase 06.1: 事件编辑器视觉重做 (INSERTED)

**Goal**: 按用户确认的视觉契约重做事件编辑器界面，修复 Phase 6 UAT 的 gap `G-06-1`：块底色覆盖整块矩形、类型格自动变宽（min 96）、参数区有底色、每个块之间都有分隔线、子块提示与子块一起缩进并在子块左侧加竖线、事件结尾与每个 body 结尾都有可拖入空行、左侧为积木分类侧栏、代码/坐标双击编辑、body 使用父块底色、参数宽度默认固定但可由 schema 配置。
**Requirements**: EVENT-01
**Depends on**: Phase 6
**Success Criteria** (what must be TRUE):

  1. 事件编辑器界面与用户确认的视觉契约一致（块底色 / 分隔线 / 子块包裹 / 左侧栏 / 拖入空行 / 双击编辑 / 参数宽度配置）。
  2. Phase 6 的 UAT gap `G-06-1` 关闭；原 5 项 UAT 在新界面下重新验收通过。
  3. 三包测试、typecheck、四条结构门禁、lint、format 保持全绿。

**Plans:** 33/33 plans complete

Plans:

- [x] 06.1-29-PLAN.md
- [x] 06.1-30-PLAN.md
- [x] 06.1-31-PLAN.md
- [x] 06.1-32-PLAN.md
- [x] 06.1-33-PLAN.md

- [x] 06.1-28-PLAN.md
- [x] 06.1-21-PLAN.md
- [x] 06.1-22-PLAN.md
- [x] 06.1-23-PLAN.md
- [x] 06.1-24-PLAN.md
- [x] 06.1-25-PLAN.md
- [x] 06.1-26-PLAN.md
- [x] 06.1-27-PLAN.md

**Wave 1**

- [x] 06.1-01-PLAN.md — 视觉契约与命名（UI-SPEC + INTERFACE-NAME + Q-1…Q-7 决策卡点）

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 06.1-02-PLAN.md — 类型与常量契约增量（schema 字段 / tone / 视觉模型类型 / 槽位 / 尺寸常量 / 宿主选项能力五跳）

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 06.1-03-PLAN.md — 视觉行模型纯函数（块 / body / 槽 / 值槽 + 参数换行）

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 06.1-04-PLAN.md — 嵌套块渲染（BlockNode / BlockBody / BlockInsertRow，删除 BlockRow）

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 06.1-05-PLAN.md — CSS 契约重写 + 缩进步长 24（块矩形 / 类型格 / 分隔线 / 缩进竖线）

**Wave 6** *(blocked on Wave 5 completion)*

- [x] 06.1-06-PLAN.md — 槽位落点、按容器移动与面板链路（每个 body 都能拖入 + 自动滚动感应纯函数）

**Wave 7** *(blocked on Wave 6 completion)*

- [x] 06.1-07-PLAN.md — 参数控件与注册表（常显标签 / 固定宽度 / 双击 / 颜色 / 异步多选 / 底色白名单函数）

**Wave 8** *(blocked on Wave 7 completion)*

- [x] 06.1-08-PLAN.md — 底色与参数样式（内置块 tone / 自定义底色 / 值槽双击 / 参数 CSS / 弹层锚点修复）

**Wave 9** *(blocked on Wave 8 completion)*

- [x] 06.1-09-PLAN.md — 左侧积木调色板（搜索 / 分组折叠 / 点击待插入 / 拖拽插入 / 自动滚动）

**Wave 10** *(blocked on Wave 9 completion)*

- [x] 06.1-10-PLAN.md — 演示宿主补能力 + 阶段门禁收口

**UAT 修复轮（2026-11-18，gap G-06.1-1…-9）**

**Fix Wave 1**

- [x] 06.1-11-PLAN.md — 决策修订 + 接口与命名（R-01…R-06、有序版面流、单侧栏、Hex/RGB；决策卡点）

**Fix Wave 2**

- [x] 06.1-12-PLAN.md — 单侧栏 + 活动栏两视图（G-1）

**Fix Wave 3**

- [x] 06.1-13-PLAN.md — 块内有序版面流模型与注册表校验（G-3 a/b 模型层）
- [x] 06.1-19-PLAN.md — 再次打开当前事件先提示保存（G-7）

**Fix Wave 4**

- [x] 06.1-14-PLAN.md — 流水线渲染：值槽并入参数行、子事件按声明定位（G-3 a/b 渲染层）

**Fix Wave 5**

- [x] 06.1-15-PLAN.md — 删除让位动画与死代码（G-9）

**Fix Wave 6**

- [x] 06.1-16-PLAN.md — 拖入积木列表即删除（G-8）

**Fix Wave 7**

- [x] 06.1-17-PLAN.md — 一次性拖拽守卫，禁止重复插入（G-6）

**Fix Wave 8**

- [x] 06.1-18-PLAN.md — 颜色格式与溢出、文本控件统一、24px 分组标题、深色参数标签（G-2/G-3c/G-4/G-5）

**Fix Wave 9**

- [x] 06.1-20-PLAN.md — 阶段验证文档回写（VALIDATION / VERIFICATION / UAT / INTERFACE-NAME）

**UAT 第四轮（2026-11-20，gap G-06.1-20 / -21）**

**Fix Wave 1**

- [x] 06.1-28-PLAN.md — 上下 4px 搬到参数行、花括号与冒号退役、四份文档回写（G-06.1-20 / G-06.1-21）

### Phase 06.2: 事件编辑器细节调整与定型 (INSERTED)

**Goal**: 对事件编辑器做细节层面的调整（包括但不限于参数视觉效果、细节交互逻辑），并把事件编辑器基本定型。**具体范围在 discuss-phase 中确定**。
**Requirements**: EVENT-01
**Depends on**: Phase 6.1
**Plans:** 12/12 plans executed

Plans:
**Wave 1**

- [x] 06.2-01-PLAN.md — 接口与命名（INTERFACE-NAME.md，等用户确认）

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 06.2-02-PLAN.md — 参数声明：接口、14 个只读参数类、守卫与存储下标换算

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 06.2-03-PLAN.md — 模型迁移：下标参数、无 id、子块为参数、注册表与夹具重写

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 06.2-04-PLAN.md — 渲染与输入类参数（端到端切片）

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 06.2-05-PLAN.md — 选择类参数、子块视觉与 user-select / 颜色修复

**Wave 6** *(blocked on Wave 5 completion)*

- [x] 06.2-06-PLAN.md — 性能：脏标记、缓存与拖动轻量更新

**Wave 7** *(blocked on Wave 6 completion)*

- [x] 06.2-07-PLAN.md — 折叠与 `.editor` 持久化

**Wave 8** *(blocked on Wave 7 completion)*

- [x] 06.2-08-PLAN.md — 选择集、快捷键、行号列与禁用插入

**Wave 9** *(blocked on Wave 8 completion)*

- [x] 06.2-09-PLAN.md — 整组拖动、剪贴板与粘贴落点

**Wave 10** *(blocked on Wave 9 completion)*

- [x] 06.2-10-PLAN.md — 积木调色板完整显示

**Wave 11** *(blocked on Wave 10 completion)*

- [x] 06.2-11-PLAN.md — 地图选点棋盘格占位

**Wave 12** *(blocked on Wave 11 completion)*

- [x] 06.2-12-PLAN.md — 收口与人工 UAT

### Phase 04.4: 地图编辑器细节收尾 (INSERTED)

**Goal**: 把地图编辑器遗留的细节问题收口并完成阶段收尾。**具体范围在 discuss-phase 中确定**；已知线索见 `04.1-UAT.md` 末尾的未验收项、`04.1-31-SUMMARY.md` 的「未验收」表与 `04.1-map-render-layout/deferred-items.md`。
**Requirements**: TBD（讨论后确认）
**Depends on**: Phase 04.1（地图渲染与布局）、Phase 04.3（资源写缓冲）
**Plans:** 9 plans（9/9 计划全部执行完毕，**Complete 2026-11-09**；04.4-09 的验收由 Phase 04.4.1 取代并已收口）

Plans:
**Wave 1**

- [x] 04.4-01-PLAN.md — 接口与命名提案（INTERFACE-NAME.md，等用户确认）

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 04.4-02-PLAN.md — 图层结构编辑与层序（数组顺序唯一权威、zIndex = 下标 × 10、addLayer 退役）

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 04.4-03-PLAN.md — 地图列表域（saveMapList / deleteMap、只排序只写清单、删除确认链路）

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 04.4-04-PLAN.md — 左侧栏偏好与视图状态（宽度 / 页面 / 折叠跨会话记住）

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 04.4-05-PLAN.md — 左侧栏外壳与属性页（图标条 + 折叠 + 缩放手柄，删除抽屉）

**Wave 6** *(blocked on Wave 5 completion)*

- [x] 04.4-06-PLAN.md — 地图管理页与共用行（改名 / 拖拽 / 删除确认）
- [x] 04.4-07-PLAN.md — K-01 滚动条（先复现、取整修复、31 档不变式 + 人工逐档）

**Wave 7** *(blocked on Wave 6 completion)*

- [x] 04.4-08-PLAN.md — 图层管理页与工具栏显示（至少一层、底层在前、title + floorId）

**Wave 8** *(blocked on Wave 7 completion)*

- [x] 04.4-09-PLAN.md — 收口（全量验证、零命中、回归闸门、人工验收留档）

**收口说明（2026-11-09）**：04.4-09 的验收由 Phase 04.4.1 取代并已收口——Task 1 的全量门禁于 2026-11-05 完成，Task 2 的人工验收并入 04.4.1-18 的 I / J / K 清单，用户回复「pass」后阶段置 **Complete**。

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 1.1 → 2 → 2.1 → 3 → 4 → 4.1 → 4.2 → 4.3 → 5 → 6 → 6.1 → 6.2

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. 编辑器外壳与通用 fs 接口 | 4/4 | Complete    | 2026-10-12 |
| 1.1. 编辑器开发宿主 (INSERTED) | 3/3 | Complete    | 2026-10-12 |
| 2. 表格编辑 | 33/33 | Complete | 2026-10-15 |
| 2.1. 资源层重构与表格文件管理 (INSERTED) | 26/26 | Complete    | 2026-10-17 |
| 3. 素材管理 | 31/31 | Complete    | 2026-10-20 |
| 4. 地图编辑 | 16/16 | Complete    | 2026-11-12 |
| 4.1. 地图渲染与布局重做 (INSERTED) | 40/40 | Complete | 2026-10-27 |
| 4.2. 面板内容解耦与文件资源管理器 (INSERTED) | 23/23 | Complete    | 2026-11-12 |
| 4.3. 资源写入缓冲与表格自动保存 (INSERTED) | 25/25 | Complete    | 2026-11-12 |
| 4.4. 地图编辑器细节收尾 (INSERTED) | 9/9 | Complete | 2026-11-09 |
| 4.4.1. 地图编辑器 UAT 收尾修复 (INSERTED) | 16/16 | Complete | 2026-11-09 |
| 5. 代码编辑 | 13/13 | Complete    | 2026-11-12 |
| 5.1. 代码编辑 UAT 修复 (INSERTED) | 7/7 | Complete | 2026-11-12 |
| 6. 事件编辑器 | 23/23 | In Progress|  |
| 6.1. 事件编辑器视觉重做 (INSERTED) | 33/33 | Complete    | 2026-11-22 |
| 6.2. 事件编辑器细节调整与定型 (INSERTED) | 12/12 | In Progress|  |

### Phase 04.4.1: 地图编辑器 UAT 收尾修复（多开、显示名映射、默认图层、事件层） (INSERTED)

**Goal:** 地图编辑器能同时打开多张图、同一张图始终只有一个编辑者；图层名在界面上看得懂、改名框排得下；新建地图自带五层，并且作者能指定（或取消）事件层、该选择能随地图保存。
**Requirements**: D-01（多开与同名跳转）、D-02（显示名映射与别名编辑）、D-03（默认五层）、D-04（自建层 layerN）、D-05（事件层三态）、D-06（extra.eventLayerAlias）、D-07（事件层让通行规则生效）、D-08（改名框布局）、D-09（范围排除）
**Depends on:** Phase 04.4
**Plans:** 16/16 plans executed（18 个计划文件中，06 / 13 已被取代，不计入分母）

Plans:

- [x] 04.4.1-07-PLAN.md
- [x] 04.4.1-08-PLAN.md
- [x] 04.4.1-09-PLAN.md
- [x] 04.4.1-10-PLAN.md
- [x] 04.4.1-11-PLAN.md
- [x] 04.4.1-12-PLAN.md
- [ ] 04.4.1-13-PLAN.md — 已由 18 取代（status: superseded）
- [x] 04.4.1-14-PLAN.md — 第二批命名与接口登记（只写文档，状态已确认（2026-11-09 对话确认））
- [x] 04.4.1-15-PLAN.md — 宿主可配置的新建地图默认尺寸
- [x] 04.4.1-16-PLAN.md — 可交互按钮禁止选中文本
- [x] 04.4.1-17-PLAN.md — 跨面板「已打开」提示
- [x] 04.4.1-18-PLAN.md — 收口（取代 13）、全量门禁与新人工验收清单（用户 I / J / K 验收回复「pass」）

**Wave 1**

- [x] 04.4.1-01-PLAN.md — 命名登记（只写文档，不碰源码）

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 04.4.1-02-PLAN.md — 地图可多开，同一张图跳到已有标签
- [x] 04.4.1-03-PLAN.md — 图层显示名映射与改名框布局

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 04.4.1-04-PLAN.md — 新建地图默认五层与 `layer{N}` 别名

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 04.4.1-05-PLAN.md — 事件层三态、宿主持久化与 D-07 验收

**Wave 5** *(blocked on Wave 4 completion)*

- [ ] 04.4.1-06-PLAN.md — 收口：全量验证与人工验收清单

**收口进度（2026-11-09，已完成）**：`04.4.1-18` 全量门禁全绿——`editor-core` 27 文件 / 212 例、`editor-impl` 118 文件 / 1441 例、`editor-dev` 13 文件 / 147 例全部通过；三个 `typecheck`、`pnpm lint`（0 error / 222 warning）、`pnpm format:check`、`coreModuleState`（342 文件、0 条受限规则）/ `coreImportType`（342 文件、0 条 import type）、I–L 跨计划闸门（`I-L gate ok`）与 23 个回归 test id 闸门（`all 23 regression ids present`）全部 exit 0；`04.4.1-13` 已标 `status: superseded` 并由 18 取代。用户按 I / J / K 三组清单在浏览器里逐项验收后回复「pass」，`04.4.1-18-SUMMARY.md` 已写入并把本阶段置 **Complete**。

**Wave 7**（2026-11-09 追加的三项 UAT）

- [x] 04.4.1-14-PLAN.md — 第二批命名与接口登记（只写文档，状态已确认（2026-11-09 对话确认））

**Wave 8** *(blocked on Wave 7 completion)*

- [x] 04.4.1-15-PLAN.md — 宿主可配置的新建地图默认尺寸
- [x] 04.4.1-16-PLAN.md — 可交互按钮禁止选中文本

**Wave 9** *(blocked on Wave 8 completion)*

- [x] 04.4.1-17-PLAN.md — 跨面板「已打开」提示（与 16 共用 `main.tsx`，串行执行）

**Wave 10** *(blocked on Wave 9 completion)*

- [x] 04.4.1-18-PLAN.md — 收口（取代 13）、全量门禁与新人工验收清单（用户 I / J / K 验收回复「pass」）
