---
phase: 06-event-editor
plan: 23
subsystem: event-editor
tags: [event-editor, gap-closure, real-text, capability-validation, wr-05, wr-09, wr-10, wr-11, gates]
status: complete

# Dependency graph
requires:
  - phase: 06-event-editor
    provides: 06-19 至 06-22 的面板 / 参数 / 注册表实现（真实格式视图、选点 / 素材接缝、参数控件）
provides:
  - 真实格式视图在撤销 / 改触发器后按当前树重算（WR-05）
  - 不可序列化快照 / 触发器写回降级为通知行，不抛穿 undo / 工具栏（WR-10）
  - setTrigger 同步 textBaseline / textDraft，应用文本不再改回旧触发器（WR-11）
  - 选点 / 素材返回值校验，并把当前坐标 / 已选素材回填给能力（WR-09）
  - 批次全量门禁证据与 06-REVIEW WARNING 处置台账
affects: [06-event-editor, editor-impl]

actuals:
  tokens: 4058
  tasks: 3
  commits: 2
  plan_head_before: 08b3965bd8e2d8e071c1a7b8a75eeed64d11fc10

tech-stack:
  added: []
  patterns:
    - "所有中立树序列化走 trySerializeNeutralEvent：失败时保留上一份文本 + 写通知行，异常永不穿出撤销 / 工具栏路径"
    - "注入能力的返回值先校验有限性 / 数组形状，打开前把当前值作为初始值回填，通过校验后才写模型"

key-files:
  created:
    - .planning/phases/06-event-editor/06-23-SUMMARY.md
  modified:
    - packages/libs/editor-impl/src/event/eventPanel.ts
    - packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx
    - packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx

key-decisions:
  - "computeDirty 也改用 trySerializeNeutralEvent：坏快照被恢复后 UI 再问 isDirty 也不会抛，面板不会进入「每次 isDirty 都抛」的坏状态"
  - "选点 / 素材都在打开前读当前参数：坐标仅在 x/y 都是有限数时回填，素材接受数组或逗号分隔字符串"
  - "pickAsset 非法数据用例用 JSON.parse 伪造宿主返回，避免在测试里写连续 as 断言"

patterns-established:
  - "能力返回值校验三步：打开前回填当前值 → 返回后校验形状 → 通过才 setParam"

requirements-completed: [EVENT-01]

metrics:
  duration: "约 12 分钟"
  completed: "2026-11-16"
---

# Phase 06 Plan 23: 真实格式刷新与能力返回值校验 Summary

一句话：**真实格式视图现在撤销 / 改触发器后立即重算，坏坐标和坏素材不会再写进模型，坏快照也不会再把面板打死；本批四条 REVIEW 告警（WR-05 / 09 / 10 / 11）全部修复，全量门禁全绿。**

## 完成的三个任务

| 任务 | 结果 | 提交 |
|------|------|------|
| Task 1：真实格式在撤销 / 改触发器后重算 | 新增 `EventPanel.refreshRealTextIfVisible`，在 `applySnapshot` / `applyTrigger` / `setTrigger` 末尾调用；序列化失败降级为通知行并保留上一份结构文本；`setTrigger` 同步 `textBaseline` / `textDraft` | `9f1a53d2` |
| Task 2：选点 / 素材返回值校验并回填当前值 | `pickPoint` / `pickAsset` 打开前回填当前坐标 / 已选素材，返回后校验 `Number.isFinite` 与数组 + 字符串项，非法只写通知行不写模型 | `3954f7ac` |
| Task 3：批次全量门禁与台账记录 | 四条门禁实跑并记录退出码 / 用例数；登记 WARNING 处置台账与 UI-SPEC §3 两条已接受偏差 | 本 SUMMARY 提交 |

## 门禁证据（本批收尾）

在仓库根依次运行，命令、退出码与用例数如下：

| # | 命令 | 退出码 | 结果 |
|---|------|--------|------|
| 1 | `pnpm --filter @motajs/editor-impl test` | 0 | 151 个测试文件 / 1857 个用例全部通过 |
| 2 | `pnpm --filter @motajs/editor-dev test` | 0 | 14 个测试文件 / 163 个用例全部通过 |
| 3 | `pnpm lint` | 0 | 0 error / 233 warning（均为既有告警） |
| 4 | `pnpm format:check` | 0 | `All matched files use Prettier code style!` |

补充门禁：

| 命令 | 退出码 | 结果 |
|------|--------|------|
| `pnpm --filter @motajs/editor-impl typecheck` | 0 | `tsc -b` 通过 |
| `pnpm --filter @motajs/editor-dev typecheck` | 0 | `tsc -b` 通过 |
| `node scripts/verify/coreModuleState.js` | 0 | 真实树 0 条 error 级受限规则；模块级 `let` / `export let` / `const` 容器调用均可失败；PORT-02 门禁可失败；豁免成立 |

针对性验证（任务级）：

- `vitest run src/event/__tests__/eventPanelText.test.tsx`：25 个用例全绿。
- `vitest run src/event/__tests__/eventPanel.test.tsx -t "能力"`：4 个用例命中且全绿。
- `vitest run src/event/__tests__/eventPanel.test.tsx src/event/__tests__/eventPanelText.test.tsx`：64 个用例全绿。

## 偏差

**1. [Rule 2 - 健壮性] `computeDirty` 一并改用 `trySerializeNeutralEvent`**
- **发现于：** Task 1
- **原因：** 计划只要求 `applySnapshot` / `applyTrigger` 捕获序列化异常，但坏快照被恢复后，任何后续 `isDirty()`（切换事件、保存、`setTrigger` 等）都会从 `computeDirty` 再次抛异常，面板仍会进入「每次 isDirty 都抛」的坏状态，与 must_have 冲突。
- **处理：** `computeDirty` 对两侧树都走 `trySerializeNeutralEvent`，任一侧不可序列化即返回 `dirty: true`，不再抛异常；正常可序列化树行为不变。
- **文件：** `packages/libs/editor-impl/src/event/eventPanel.ts`
- **提交：** `9f1a53d2`

其余按计划执行，无其它逻辑改动。

## 06-REVIEW WARNING 处置台账（最终）

| ID | 处置 | 位置 / 理由 |
|----|------|-------------|
| WR-01 | 修复 | Plan 22 Task 2：JSON 对象参数按格式化文本往返。 |
| WR-02 | 修复 | Plan 22 Task 3：Escape 取消标记在下次编辑前复位。 |
| WR-03 | 修复 | Plan 20 Task 2：搜索锚点携带 `bodyId` / `slotId`。 |
| WR-04 | 延后 | 两个弹层锚点是 `display: none`，只有真实浏览器能做布局测量；属 CSS-only 修正，不在本批 gap 清单，已列入 UAT 人工项 5。 |
| WR-05 | 修复 | Plan 23 Task 1：撤销 / 改触发器后重算真实格式。 |
| WR-06 | 延后 | 并发 `openEvent` 需要 `openSeq` 令牌与单实例 resolver，会改动宿主切换协议且没有自动化复现路径；随 WR-12 留给后续并发专项。 |
| WR-07 | 修复 | Plan 18 Task 3：移动后按对象身份重映射选中。 |
| WR-08 | 修复 | Plan 22 Task 1：注册表三个入口先判空。 |
| WR-09 | 修复 | Plan 23 Task 2：能力返回值校验并回填当前值。 |
| WR-10 | 修复 | Plan 23 Task 1：序列化失败降级为通知行，不抛异常。 |
| WR-11 | 修复 | Plan 23 Task 1：`setTrigger` 同步 `textBaseline` / `textDraft`。 |
| WR-12 | 延后 | 仅在搜索弹层仍开时由程序化 `openEvent` 触发的窄竞态；与 WR-06 同属并发状态机，合并到后续专项。 |
| WR-13 | 修复 | Plan 21：保存禁用第四条、列表键盘、空态 / 错误文案。 |

## UI-SPEC §3 已接受偏差

1. **`readonly` 字段与「只读无法保存」分支已删除。** 依据 D-12，`@internal` 正文仍需可编辑，Plan 15 因此移除了 UI-SPEC §3 原本设想的只读字段与对应保存拦截分支。
2. **「保存失败用 Destructive 文字」延后。** Plan 21 保持通知行使用 Muted 文案，未按 UI-SPEC §3 改为 Destructive 红色；该视觉强化留待后续 UI 调整。

## 威胁面

本计划在计划内的威胁面（T-06-23-01 / 02 / 03）已全部缓解，未引入新的网络端点、鉴权路径或信任边界；新的文件访问 / schema 变更：无。故无额外 threat flag。

## 已知遗留

- 无新增 stub / skip / 未执行的 verify。WR-04 / 06 / 12 的上游缺陷已按上表延后并登记用途，不属于本计划的 stub。

## Self-Check: PASSED

- 文件存在：`packages/libs/editor-impl/src/event/eventPanel.ts`（已修改并提交）
- 文件存在：`packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx`（已修改并提交）
- 文件存在：`packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx`（已修改并提交）
- 提交存在：`9f1a53d2`、`3954f7ac`
- 四条全量门禁退出码均为 0
