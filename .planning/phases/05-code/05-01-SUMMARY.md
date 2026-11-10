---
phase: 05-code
plan: 01
subsystem: planning-docs
tags: [naming, interface-contract, gate, docs-only]

# Dependency graph
requires:
  - phase: 04.4.1
    provides: editor-core / editor-impl 分包结构与既有面板接口（IEditorPanel、能力接缝）
provides:
  - .planning/phases/05-code/INTERFACE-NAME.md —— Plan 02–13 的唯一命名来源，已由用户确认
  - 命名门禁结论：全部名字与 10 条设计取舍按提案落盘，未决 7 条按提案默认值通过
affects:
  - 05-code Plan 02（类型与常量声明）
  - 05-code Plan 03–13（实现、迁移、开发宿主、验收）

# Actuals (#2632) —— 与计划的 estimate 配对，用于校准后续估算
actuals:
  tokens: 8422
  tasks: 2
  commits: 2
  plan_head_before: 4a4b3e2b391a5952f2ec0e34e7007e0119e41b53

tech-stack:
  added: []
  patterns:
    - "重要命名先确认：后续计划的名字只能来自一份已确认的登记表"
    - "先接口、后实现：命名确认门禁通过后，Plan 02 才写类型，Plan 03 才写实现"

key-files:
  created:
    - .planning/phases/05-code/INTERFACE-NAME.md
    - .planning/phases/05-code/05-01-SUMMARY.md
  modified:
    - .planning/phases/05-code/INTERFACE-NAME.md（补写「已确认」状态行）

key-decisions:
  - "用户回复「确认命名」：INTERFACE-NAME.md 全部名字与设计取舍按提案落盘，不再是提案"
  - "未决 7 条按提案默认值通过：术语「片段编辑」保留；请求保留 extension 字段；ICodePanelOpener.open 返回 void；模式枚举成员 FileSource / FragmentSource；面板显示名「代码编辑器」；默认扩展名 ts/tsx/js/jsx/json/jsonc；演示菜单标题「编辑片段 item200 / item201」"
  - "名字自此锁定：Plan 02 起可以写类型，Plan 03 起可以写实现；中途改名会牵动全部计划"

patterns-established:
  - "命名登记表：一节对应一份后续计划，每个名字后必须写「它是干什么的」"
  - "门禁顺序：先登记命名 → 用户确认 → 才允许源码落地"

requirements-completed: [CODE-01]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "Plan 02–13 的全部新名字（文件 / 接口 / 类型 / 方法 / 函数 / 常量 / 测试替身 / CSS 类 / data-test-id）登记在一份可确认的清单里，每条都有用途说明"
    requirement: "CODE-01"
    verification:
      - kind: automated
        ref: "node -e <小节/名字完整性检查> —— EXIT=0，无 stderr"
        status: pass
      - kind: manual_procedural
        ref: "用户逐条阅读 INTERFACE-NAME.md 后回复「确认命名」"
        status: pass
    human_judgment: false
  - id: D2
    description: "本计划零源码改动，不改变任何运行时行为"
    requirement: "CODE-01"
    verification:
      - kind: automated
        ref: "git status --porcelain -- packages —— 输出为空"
        status: pass
    human_judgment: false

# Metrics
duration: "未计时（checkpoint 后续跑）"
completed: 2026-11-10
status: complete
---

# Phase 5 Plan 01: 代码编辑命名登记 Summary

**把「代码面板」里每个零件的名字（面板、打开器、注入源请求、诊断入口、演示菜单、样式与 test id）写成一份可确认的清单，用户回复「确认命名」后名字全部锁定，Plan 02 起才允许写类型与实现。**

## Performance

- **Duration:** 未计时（Task 1 完成后停在命名确认门禁，用户回复后续跑收尾）
- **Started:** 2026-11-10
- **Completed:** 2026-11-10
- **Tasks:** 2（Task 1 写登记表；Task 2 为命名确认 checkpoint:decision，已通过）
- **Files modified:** 2（`.planning/phases/05-code/INTERFACE-NAME.md`、本 SUMMARY）

## Accomplishments

- 写出 `INTERFACE-NAME.md`：从 `§Plan 02` 到 `§Plan 13` 共 12 个小节，一节对应一份后续计划；另有一张总表把「计划 / 名字 / 类别 / 所在包与路径 / 一句话用途」逐项列出，并单列「退役名字」表。
- 覆盖了完整必列清单：`CodePanel` 的全部方法（含 `CodePanel.handleFileOpen`、`CodePanel.isDirty`、`CodePanel.refreshPendingWrites`、`CodePanel.settleCloseDialog`、`CodePanel.setFragment` 等）、四份组件 props 接口、`jsonDefaults` 诊断入口、开发宿主的演示文件与两个片段菜单常量、两份 `fakeMonaco.tsx` 与 `fixtures.ts` 测试替身、`.ecode-*` 样式与 `code-*` / `code-browser` 两类 test id。
- 命名确认门禁通过：用户回复「确认命名」，文档顶部已补写「已确认」状态行。
- 本计划零源码改动：`packages/` 下没有任何变更，运行时行为不变。

## Task Commits

1. **Task 1: 写 INTERFACE-NAME.md（Plan 02–13 的命名登记）** — `aa2bad24`（docs）
2. **Task 2: 确认命名与接口提案（checkpoint:decision）** — 本步骤提交 `docs(05-01): confirm interface names`（INTERFACE-NAME.md 的确认状态行 + 本 SUMMARY，同一次提交）

**Plan metadata:** 与 Task 2 同一次提交（见 `git log --oneline | grep "confirm interface names"`）。

_说明：checkpoint 的「提交」就是收尾这次文档提交；它不是一个独立的代码提交。_

## Files Created/Modified

- `.planning/phases/05-code/INTERFACE-NAME.md` — 396 行的命名登记（总表 + 12 个逐计划小节 + 10 条设计取舍 + 7 条未决项）；Task 2 追加一行「已确认」状态。
- `.planning/phases/05-code/05-01-SUMMARY.md` — 本文件。

## 命名确认结果（checkpoint:decision）

用户回复原文：**「确认命名」**。含义：`INTERFACE-NAME.md` 里的全部名字与设计取舍按提案落盘，未决 7 条按各自「提案」默认值通过：

| # | 未决项 | 通过口径 |
|---|--------|----------|
| 1 | 术语「片段编辑」是否保留 | 保留（不必改成「片段模式」或「注入源」） |
| 2 | 注入源请求是否保留 `extension` 字段 | 保留（`.tsx` 这类扩展名必须显式给出，否则语法检查会误报） |
| 3 | `ICodePanelOpener.open` 返回 `void` 还是 `Promise<void>` | `void`（结果经保存 / 取消回调回传） |
| 4 | 模式枚举成员叫 `FileSource` / `FragmentSource` | 采用 |
| 5 | 面板显示名「代码编辑器」 | 保留 |
| 6 | 默认可打开扩展名集合 | `ts / tsx / js / jsx / json / jsonc` |
| 7 | 演示菜单标题 | 「编辑片段 item200」「编辑片段 item201」 |

## 验证结果（逐字）

计划 `<verify>` 的自动检查命令（`node -e "…"` 校验 12 个小节与 18 个必列名字）：

```text
EXIT=0
（无 stderr 输出）
```

零源码改动检查：

```text
git status --porcelain -- packages
（输出为空）
```

## Decisions Made

- 名字自此锁定：`INTERFACE-NAME.md` 是 Plan 02–13 的唯一命名来源，后续计划不得另起名字。
- Plan 02 可以开始写 `src/code/types.ts` / `src/code/constants.ts` / `src/react/types.ts` / `src/react/capabilities.ts` 的类型与常量。
- Plan 03 可以开始写三块纯逻辑（语言映射 / 片段裁剪 / JSON 门禁）与单测。
- 旧打开器（`ICodeEditorOpener`、`ICodeEditorOpenRequest`、`ITableEditorCapabilities.codeEditor`）不保留兼容层，在 Plan 10 一次性删除。

## Deviations from Plan

### 自处理偏差

**1. [Rule 3 - 阻塞] `INTERFACE-NAME.md` 比计划多登记了 `CodePanel.onResourceChange`**
- **发现于：** Task 1
- **情况：** 计划的 `<context>` 方法清单里没有 `CodePanel.onResourceChange`，但外部变化处理（Plan 06）必须有这个入口，`05-RESEARCH.md` / 上游接口约定也指向它。
- **处理：** 在总表与 `§Plan 04` / `§Plan 06` 里一并登记，避免 Plan 06 落地时出现「未登记的名字」。
- **影响文件：** `.planning/phases/05-code/INTERFACE-NAME.md`

**2. [Rule 3 - 阻塞] 提交计量账本 `.git/gsd-plan-head-before-05-01` 被重置**
- **发现于：** Task 1 收尾
- **情况：** 账本里残留了指向更早提交的值，会导致本计划的提交数统计失真。
- **处理：** 重置为 `4a4b3e2b391a5952f2ec0e34e7007e0119e41b53`（本计划开始前的 HEAD），后续提交数按该基线计量。
- **影响文件：** 仅 `.git/` 内部账本，不入库。

## Known Stubs

无。本计划只写文档，没有 stub、没有跳过的测试、没有未执行的 `<verify>`。

## Threat Flags

无。本计划不接触运行时信任边界（T-05-01-01/02/03 均按计划处置：零源码改动、命名门禁为 blocking、文档只含仓库内已有路径）。

## Self-Check: PASSED

- `INTERFACE-NAME.md` 存在，12 个小节齐全。
- 自动校验命令 EXIT=0、无 stderr。
- `git status --porcelain -- packages` 为空。
