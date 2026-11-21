---
gsd_state_version: "1.0"
milestone: v1.0
current_phase: "06.1"
current_phase_name: 事件编辑器视觉重做 (INSERTED)
current_plan: 33
status: Plan 32 完成（R-14 落地：删除区只等于积木调色板视图区、右侧让出 24px，叠加层从拖拽一开始就显示，侧栏不是积木列表视图时整条停用；src/event 22 files / 462 tests 绿）。后续 06.1-33 待执行
stopped_at: Completed 06.1-33-PLAN.md（第五轮台账回写完成，等待人工复验）
last_updated: "2026-11-21T11:43:59.605Z"
last_activity: 2026-11-21
last_activity_desc: 06.1-32 完成，删除区改成调色板那一列（活动栏不可删、右 24px 安全区）、叠加层整场可见、事件列表视图下拖左一律取消，src/event 462 tests 绿、typecheck 与四条 core 门禁 exit 0
state_head: 6f2fff50d4bb56d9ca8f63b7bf09b17d126ade8d
progress:
  total_phases: 15
  completed_phases: 3
  total_plans: 309
  completed_plans: 307
milestone_name: editor-core 空壳 + editor-impl 重做
---

Total Phases: 9

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-10-09)

**Core value:** 把编辑器内核与引擎细节彻底解耦——`editor-core` 只给接口、`editor-impl` 写默认实现，让新旧引擎共用同一套编辑能力，第三方可高自由度定制。
**Current focus:** Phase 06.1 — 事件编辑器视觉重做 (INSERTED)

## Current Position

Phase: 06.1 (事件编辑器视觉重做 (INSERTED)) — EXECUTING
Current Plan: 33
Total Plans in Phase: 33
Status: Plan 32 完成（删除区 = 积木调色板视图区 − 右 24px；叠加层从拖拽开始就在、松手收起；侧栏不是积木列表视图时整条停用；单独内嵌 `BlockTree` 与第三方嵌入保留旧几何）。下一步执行 06.1-33
Next step: 汇报 06.1-32 执行结果并简报 06.1-33；经用户批准后开工
Last activity: 2026-11-21 — 06.1-30 完成，同 id 点击空操作 + 四条用例迁移 + 屏障迁移，src/event 457 tests 绿、typecheck 与四条 core 门禁 exit 0

Progress: [██████░░░░] 55%

### 04.4.1-18 收口结果（2026-11-09，Plan 18 完成）

| 闸门 | 结果 |
|------|------|
| `@motajs/editor-core test` | exit 0 — 27 个测试文件 / 212 例通过 |
| `@motajs/editor-impl test` | exit 0 — 118 个测试文件 / 1441 例通过 |
| `@motajs/editor-dev test` | exit 0 — 13 个测试文件 / 147 例通过 |
| 三个 `typecheck`（core / impl / dev） | 全部 exit 0 |
| `pnpm lint` | exit 0 — 0 error / 222 warning（warning 均为既有，非本轮引入） |
| `pnpm format:check` | exit 0 — All matched files use Prettier code style |
| `node scripts/verify/coreModuleState.js` | exit 0 — 真实树 342 文件、受限规则 0 条 |
| `node scripts/verify/coreImportType.js` | exit 0 — 扫描 342 文件、import type 违规 0 条 |
| I–L 跨计划闸门 | `I-L gate ok` |
| 23 个回归 test id 闸门 | `all 23 regression ids present` |
| `04.4.1-13-PLAN.md` 状态 | `status: superseded`（正文顶部指向 18） |

I / J / K 三组人工验收清单已写入 `04.4.1-18-SUMMARY.md`；用户 2026-11-09 逐项操作后回复「pass」，结论列统一记为「通过（用户回复「pass」）」，阶段置 Complete。

## Performance Metrics

**Velocity:**

- Total plans completed: 151 (this milestone)
- Average duration: - min
- Total execution time: 0.0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 1. 编辑器外壳与通用 fs 接口 | 0 | - | - |
| 2. 表格编辑 | 3 | 9 | - |
| 3. 素材管理 | 0 | - | - |
| 4. 地图编辑 | 0 | - | - |
| 5. 代码编辑 | 0 | - | - |
| 6. 事件编辑器 | 0 | - | - |
| 1.1 | 3 | - | - |
| 1 | 4 | - | - |
| 02.1 | 26 | - | - |
| 3 | 31 | - | - |
| 05.1 | 7 | - | - |
| 4 | 16 | - | - |
| 5 | 13 | - | - |
| 04.3 | 25 | - | - |
| 04.2 | 23 | - | - |

**Recent Trend:**

- Last 5 plans: -
- Trend: N/A

*Updated after each plan completion*
**Per-Plan Metrics:**

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| Phase 02 P04 | 44min | 3 tasks | 16 files |
| Phase 02 P05 | 12min | 1 tasks | 2 files |
| Phase 02 P06 | 16min | 3 tasks | 16 files |
| Phase 02 P07 | 24 | 3 tasks | 13 files |
| Phase 02 P08 | 34 | 3 tasks | 12 files |
| Phase 02 P9 | 30min | 3 tasks | 12 files |
| Phase 02 P10 | 8min | 2 tasks | 2 files |
| Phase 02-table P11 | 6min | 2 tasks | 2 files |
| Phase 02-table P12 | 10min | 2 tasks | 4 files |
| Phase 02 P14 | ~4min | 2 tasks | 2 files |
| Phase 02 P15 | 16min | 3 tasks | 9 files |
| Phase 02 P16 | 10min | 2 tasks | 3 files |
| Phase 02 P17 | 1h 27m | 3 tasks | 8 files |
| Phase 02 P18 | ~30min | 3 tasks | 13 files |
| Phase 02-table P19 | ~15min | 2 tasks | 2 files |
| Phase 02-table P20 | ~13min | 3 tasks | 5 files |
| Phase 02 P21 | ~17min | 3 tasks | 5 files |
| Phase 02 P22 | 14min | 2 tasks | 3 files |
| Phase 02-table P23 | 11min | 2 tasks | 5 files |
| Phase 02-table P24 | 3min | 2 tasks | 2 files |
| Phase 02 P25 | 15 | 3 tasks | 5 files |
| Phase 02 P26 | 10min | 2 tasks | 3 files |
| Phase 02 P27 | ~25min | 2 tasks | 2 files |
| Phase 02 P28 | 9min | 2 tasks | 3 files |
| Phase 02 P29 | 12min | 2 tasks | 2 files |
| Phase 02 P30 | 11min | 2 tasks | 4 files |
| Phase 02-table P31 | 12min | 2 tasks | 4 files |
| Phase 02-table P32 | 14min | 2 tasks | 3 files |
| Phase 02 P33 | 6min | 2 tasks | 3 files |
| Phase 02 P34 | 11min | 2 tasks | 2 files |
| Phase 02.1 P01 | 8min | 3 tasks | 4 files |
| Phase 02.1 P02 | 3min | 2 tasks | 3 files |
| Phase 02.1 P03 | 9min | 3 tasks | 14 files |
| Phase 02.1 P04 | 7 | 3 tasks | 7 files |
| Phase 02.1 P5 | 7min | 2 tasks | 2 files |
| Phase 02.1 P06 | 40min | 2 tasks | 9 files |
| Phase 02.1 P07 | 29min | 1 tasks | 9 files |
| Phase 02.1 P08 | 44min | 1 tasks | 10 files |
| Phase 02.1 P09 | 20min | 3 tasks | 8 files |
| Phase 02.1 P10 | 35min | 3 tasks | 7 files |
| Phase 02.1 P11 | 6min | 2 tasks | 2 files |
| Phase 02.1 P12 | 12min | 3 tasks | 4 files |
| Phase 02.1 P13 | 12min | 2 tasks | 5 files |
| Phase 02.1 P14 | 10min | 2 tasks | 3 files |
| Phase 02.1 P15 | 22 | 2 tasks | 11 files |
| Phase 02.1 P17 | 8min | 3 tasks | 5 files |
| Phase 02.1 P16 | 7 | 2 tasks | 3 files |
| Phase 02.1 P18 | 6min | 3 tasks | 4 files |
| Phase 02.1 P19 | 8min | 1 tasks | 5 files |
| Phase 02.1 P20 | ~45min | 3 tasks | 5 files |
| Phase 02.1 P21 | ~50min | 3 tasks | 10 files |
| Phase 02.1 P22 | ~20min | 3 tasks | 7 files |
| Phase 02.1 P23 | ~40min | 3 tasks | 11 files |
| Phase 02.1 P24 | ~19min | 3 tasks | 3 files |
| Phase 02.1 P25 | 13 min | 3 tasks | 5 files |
| Phase 02.1 P26 | 17 | 3 tasks | 5 files |
| Phase 4 P02 | 2 min | 2 tasks | 2 files |
| Phase 04 P05 | 14 min | 3 tasks | 9 files |
| Phase 04-map P06 | 7min | 3 tasks | 9 files |
| Phase 4 P04 | 11 min | 2 tasks | 8 files |
| Phase 04 P15 | 16 min | 1 tasks | 2 files |
| Phase 4 P07 | 15min | 3 tasks | 3 files |
| Phase 04-map P08 | 55min | 3 tasks | 7 files |
| Phase 4 P09 | 30min | 3 tasks | 5 files |
| Phase 4 P10 | 32 min | 3 tasks | 8 files |
| Phase 4 P11 | 27 min | 3 tasks | 6 files |
| Phase 04-map P16 | 14 min | 1 tasks | 4 files |
| Phase 04 P12 | 63 min | 3 tasks | 8 files |
| Phase 04 P13 | 1h 45m | 3 tasks | 5 files |
| Phase 04.1 P01 | 14 | 3 tasks | 12 files |
| Phase 04.1 P02 | 13 | 2 tasks | 8 files |
| Phase 04.1 P03 | 14 | 2 tasks | 4 files |
| Phase 04.1 P04 | 12 min | 2 tasks | 4 files |
| Phase 04.1 P05 | 30 min | 2 tasks | 2 files |
| Phase 04.1 P06 | 22min | 3 tasks | 8 files |
| Phase 04.1 P07 | 18min | 2 tasks | 3 files |
| Phase 04.1-map-render-layout P08 | 27 | 2 tasks | 3 files |
| Phase 04.1 P09 | 45 | 3 tasks | 7 files |
| Phase 04.1 P10 | 20min | 3 tasks | 5 files |
| Phase 04.1 P11 | 24min | 2 tasks | 7 files |
| Phase 04.1 P12 | 43min | 3 tasks | 10 files |
| Phase 04.1-map-render-layout P13 | 26min | 3 tasks | 9 files |
| Phase 04.1 P14 | 12min | 2 tasks | 5 files |
| Phase 04.1 P15 | 35min | 2 tasks | 15 files |
| Phase 04.1 P17 | 38min | 2 tasks | 7 files |
| Phase 4.1 P18 | 8min | 2 tasks | 4 files |
| Phase 04.1 P19 | 33 | 3 tasks | 14 files |
| Phase 04.1 P20 | 23min | 3 tasks | 9 files |
| Phase 04.1 P21 | 15min | 3 tasks | 9 files |
| Phase 04.1 P22 | 22 | 3 tasks | 4 files |
| Phase 04.1-map-render-layout P23 | 45min | 2 tasks | 10 files |
| Phase 04.1 P25 | 15min | 2 tasks | 4 files |
| Phase 04.1 P26 | 13min | 3 tasks | 9 files |
| Phase 04.1 P29 | 8min | 3 tasks | 6 files |
| Phase 04.1 P27 | 16min | 3 tasks | 11 files |
| Phase 04.1 P28 | 7min | 2 tasks | 3 files |
| Phase 04.1 P30 | 7 | 2 tasks | 4 files |
| Phase 04.1 P32 | 12min | 3 tasks | 11 files |
| Phase 04.1 P33 | 13 | 3 tasks | 14 files |
| Phase 04.1 P34 | 188min | 3 tasks | 3 files |
| Phase 04.1 P35 | 15min | 3 tasks | 7 files |
| Phase 04.1 P36 | 10min | 2 tasks | 6 files |
| Phase 04.1 P37 | 9 | 2 tasks | 4 files |
| Phase 04.1 P38 | 13 | 3 tasks | 11 files |
| Phase 04.1 P39 | 48min | 2 tasks | 3 files |
| Phase 04.1 P40 | 15min | 2 tasks | 2 files |
| Phase 04.1 P31 | 10min | 2 tasks | 3 files |
| Phase 04.2 P02 | 8 min | 3 tasks | 4 files |
| Phase 04.2 P03 | 17min | 3 tasks | 11 files |
| Phase 04.2 P04 | 11 min | 2 tasks | 3 files |
| Phase 04.2 P02.1 | 2 min | 2 tasks | 2 files |
| Phase 04.2 P04.1 | 10 min | 2 tasks | 7 files |
| Phase 04.2 P06 | 23 min | 2 tasks | 5 files |
| Phase 04.2 P14 | 11 min | 3 tasks | 6 files |
| Phase 04.2 P16 | 23 min | 3 tasks | 13 files |
| Phase 04.2 P05 | 5 min | 3 tasks | 5 files |
| Phase 04.2-panel-content-decoupling P07 | 13 min | 3 tasks | 9 files |
| Phase 04.2 P09 | 8 min | 3 tasks | 6 files |
| Phase 04.2 P12 | 13min | 3 tasks | 10 files |
| Phase 04.2 P08 | 25 min | 3 tasks | 6 files |
| Phase 04.2 P15 | 49 min | 3 tasks | 10 files |
| Phase 04.2 P17 | 26 min | 3 tasks | 5 files |
| Phase 04.2 P10 | 23 min | 2 tasks | 2 files |
| Phase 04.2 P11 | 21 min | 2 tasks | 2 files |
| Phase 04.2 P13 | 35 min | 3 tasks | 5 files |
| Phase 04.2 P19 | 14 min | 3 tasks | 9 files |
| Phase 04.2 P20 | 5 min | 1 tasks | 2 files |
| Phase 04.4 P01 | 10 min | 2 tasks | 1 files |
| Phase 04.4 P02 | 约 30 min | 3 tasks | 15 files |
| Phase 04.4 P03 | 约 20 min | 2 tasks | 9 files |
| Phase 04.4 P04 | 约 25 min | 2 tasks | 9 files |
| Phase 04.4 P05 | 约 30 min | 3 tasks | 14 files |
| Phase 04.4 P07 | ~3h 20m | 3 tasks | 7 files |
| Phase 04.4 P06 | 30 min | 3 tasks | 9 files |
| Phase 04.4 P08 | 16 min | 3 tasks | 8 files |
| Phase 04.4.1 P01 | 4 min | 1 tasks | 1 files |
| Phase 04.4.1 P02 | 20min | 3 tasks | 4 files |
| Phase 04.4.1 P03 | 9min | 3 tasks | 11 files |
| Phase 04.4.1 P04 | 8min | 3 tasks | 9 files |
| Phase 04.4.1 P05 | 9 min | 3 tasks | 9 files |
| Phase 04.4.1 P07 | 18 min | 2 tasks | 1 files |
| Phase 04.4.1 P08 | 1h 1m | 3 tasks | 41 files |
| Phase 04.4.1 P12 | 13 min | 2 tasks | 3 files |
| Phase 04.4.1 P09 | 25 min | 3 tasks | 11 files |
| Phase 04.4.1 P10 | 12min | 3 tasks | 12 files |
| Phase 04.4.1 P11 | 18 | 3 tasks | 16 files |
| Phase 04.4.1 P14 | 6 min | 3 tasks | 1 files |
| Phase 04.4.1 P15 | 11 min | 3 tasks | 9 files |
| Phase 04.4.1 P16 | 11min | 2 tasks | 4 files |
| Phase 04.4.1 P17 | 13min | 3 tasks | 8 files |
| Phase 04.4.1 P18 | 两段执行（未计时） | 2 tasks | 4 files |
| Phase 06 P02 | 约 20 min | 2 tasks | 5 files |
| Phase 06-event-editor P03 | 18min | 3 tasks | 10 files |
| Phase 06 P04 | 15min | 2 tasks | 5 files |
| Phase 06 P05 | 6min | 2 tasks | 4 files |
| Phase 06 P6 | 15min | 3 tasks | 11 files |
| Phase 06 P07 | 20min | 3 tasks | 9 files |
| Phase 06 P08 | 18 | 3 tasks | 9 files |
| Phase 06 P09 | 14min | 3 tasks | 8 files |
| Phase 06 P10 | 31min | 3 tasks | 11 files |
| Phase 06 P11 | 17min | 3 tasks | 9 files |
| Phase 06 P12 | ~35min | 3 tasks | 3 files |
| Phase 06 P13 | 20min | 3 tasks | 6 files |
| Phase 06 P14 | 45min | 3 tasks | 5 files |
| Phase 06 P15 | 9min | 2 tasks | 6 files |
| Phase 06 P16 | 10min | 3 tasks | 4 files |
| Phase 06 P17 | 12min | 3 tasks | 2 files |
| Phase 06 P18 | 13 | 3 tasks | 7 files |
| Phase 06 P19 | 10 | 2 tasks | 2 files |
| Phase 06 P20 | 14 | 2 tasks | 4 files |
| Phase 06 P21 | 5h29m | 3 tasks | 6 files |
| Phase 06 P22 | 14min | 3 tasks | 4 files |
| Phase 06.1 P01 | 60 min | 3 tasks | 2 files |
| Phase 06.1 P02 | 约 20 min | 2 tasks | 2 files |
| Phase 06.1 P03 | 10 min | 2 tasks | 3 files |
| Phase 06.1 P04 | 36 | 3 tasks | 9 files |
| Phase 06.1 P05 | 13 | 2 tasks | 5 files |
| Phase 06.1 P06 | 131min | 3 tasks | 9 files |
| Phase 06.1 P07 | 25 min | 2 tasks | 10 files |
| Phase 06.1 P08 | 12 min | 2 tasks | 5 files |
| Phase 06.1 P09 | 26m | 3 tasks | 9 files |
| Phase 06.1 P10 | 40 min | 4 tasks | 7 files |
| Phase 06.1 P11 | 28 min | 3 tasks | 3 files |
| Phase 06.1 P12 | 40 | 3 tasks | 14 files |
| Phase 06.1 P13 | 35 min | 3 tasks | 8 files |
| Phase 06.1 P19 | 20 min | 3 tasks | 3 files |
| Phase 06.1 P14 | 15min | 3 tasks | 4 files |
| Phase 06.1 P16 | 15 | 3 tasks | 4 files |
| Phase 06.1 P17 | 12min | 3 tasks | 3 files |
| Phase 06.1 P18 | 26min | 3 tasks | 6 files |
| Phase 06.1 P20 | 25 min | 3 tasks | 7 files |
| Phase 06.1 P21 | 88 min | 3 tasks | 4 files |
| Phase 06.1 P22 | 25min | 3 tasks | 7 files |
| Phase 06.1 P23 | 15 | 3 tasks | 5 files |
| Phase 06.1 P24 | 12min | 3 tasks | 3 files |
| Phase 06.1 P25 | 18min | 3 tasks | 9 files |
| Phase 06.1 P26 | 18min | 2 tasks | 2 files |
| Phase 06.1 P27 | 15 | 3 tasks | 4 files |
| Phase 06.1 P28 | 20m | 3 tasks | 10 files |
| Phase 06.1 P29 | ~30m | 3 tasks | 7 files |
| Phase 06.1 P30 | 40 | 3 tasks | 3 files |
| Phase 06.1 P31 | 15m | 3 tasks | 5 files |
| Phase 06.1 P32 | ~35m | 3 tasks | 8 files |
| Phase 06.1 P33 | 55m | 3 tasks | 4 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Milestone v1.0, 2026-10-09]: 旧里程碑阶段全部作废，归档至 `.planning/milestones/archived-20261009-phases/`；本里程碑 Phase 重新从 1 编号。
- [Roadmap v1.0]: `editor-core` 只定义接口（含通用 fs 接口 CORE-01），`editor-impl` 写默认实现；外壳先行（SHELL-01），能力顺序 table → asset → map → code → event。
- [Roadmap v1.0]: CORE-01（通用 fs 接口）并入 Phase 1——外壳与接口同为最底层地基，避免把「只定义接口」单列成一个空阶段。
- [Phase 04.4.1]: 04.4.1-14: 第二批命名 I–L 按 2026-11-09 用户对话确认为已确认；登记表是 15–18 的唯一名字来源，packages 零改动
- [Phase 04.4.1]: 04.4.1-14: K 节明确 `findResourceTab` 是本批唯一新增的 editor-core 公共 API，避免后续计划顺手扩大 core 契约
- [Phase 04.4.1]: 04.4.1-17: `ShellSystem.findResourceTab` 是只读查询，复用既有 `normalizeResourcePath` 与 `findTabByPath`，不改变 `openPanelInTab` 的真/假语义与去重行为
- [Phase 04.4.1]: 04.4.1-17: 跨面板提示只在持有者 `typeId` ≠ 所选 `type.id` 且打开成功时发出；同类型、无查询能力、空结果、未注册类型与打开失败都有明确降级
- [Phase 05.3]: `editor-core` 的 `window` 门禁豁免；`editor-impl` 对外 subpath 为 `.` / `./code` / `./table` / `./map` / `./asset` / `./shell` / `./react`。
- [Phase 02]: 02-04: schema 缺失或非对象 → 空态（正文「尚未定义任何字段。」）；是对象但无 properties → 回退用数据自身键作叶子行（must_haves 真值 35 与 Task 2 action 两处要求的取舍）
- [Phase 02]: 02-04: TablePanelStatus / ITableGridProps 落在 TableGrid.tsx（types.ts 不在 files_modified；且避免 TableGrid ↔ tablePanel 环依赖）
- [Phase 02]: 02-04: 表格组件完全由 props 驱动、面板类型只是其一个消费者（D-01/D-18）；TablePanel.onSwitchIn 重取数据与 schema（D-15 修订 / D-31）
- [Phase 02]: 02-05: 外壳用实例字段 lastActiveInstanceId 判定活动面板是否真正变化，凡改变活动面板的路径（activateTab/openPanelInTab/openBlankTab/closeTab 切邻）汇聚到私有 syncActiveInstance 投递 onSwitchIn/onSwitchOut
- [Phase 02]: 02-05: 关闭/替换活动面板时先 onSwitchOut() 再 dispose()；关闭非活动标签不触发钩子；钩子抛错经既有 logger 记 shell.callbackFailed 隔离（T-02-08）
- [Phase 02]: 02-06: 校验用 ajv（catalog 固定 8.20.0，--offline 安装）；validateValue 在函数内 new Ajv2020({ strict:false, allErrors:true }) 编译字段的 JSON Schema 节点，绝不对 schema 求值（D-22 / T-02-14）
- [Phase 02]: 02-06: 行内控件由标准关键字推导、x-control 兜底（enum→Select、boolean→Checkbox、array→MultiSelect、number/integer→Number、缺省→Text），inferControlKind
- [Phase 02]: 02-06: ColorInput 仅按源值是否四通道决定 alpha 回写；TextareaInput 空白文本提交 null；SelectInput 关闭虚拟滚动以便枚举选项稳定渲染
- [Phase 02]: 字段路径采用 legacy 括号形式 ['a']['b']（用户确认）；buildTableTree 同步改为括号键
- [Phase 02]: 统一撤销：每次编辑写资源后记录一条可逆 IUndoContext；写入失败不记录（T-02-18）
- [Phase 02]: 字段路径写操作拒绝 __proto__/constructor/prototype（T-02-17 原型污染）
- [Phase 02]: 02-08: schema 模式按资源 id 约定（table#schema.<名>）判定；schema 视图只读自身文档、不请求 schema 资源（D-05）
- [Phase 02]: 02-08: 呈现规则内建（buildSchemaPresentation + Object.freeze 常量），成对关键字在渲染期合行；绝不由被编辑的 schema 描述
- [Phase 02]: 02-08: 面板方法 openSchemaPanel / openCurrentViewInCodeEditor 由 TableGrid 从 useTableCapabilities() 取打开器后传入——面板类不读 React Context
- [Phase 02]: 02-08: D-30 写回为一次整份资源替换（TableUndoType.Replace），复用既有 { path:'', previousValue, nextValue } 载荷走统一撤销路径
- [Phase 02]: 02-09: 操作列注释动作以图标 + aria-label/title 呈现，避免与表头「注释」列在同一次 getByText 断言中重复命中
- [Phase 02]: 02-09: 外部编辑器分发落在 TableRow.tsx（模块内、不额外导出），结果经既有 onChange → TablePanel.commitValue 重入；字段级与 D-30 复用同一 ICodeEditorOpener
- [Phase 02]: 02-09: tablePanel.ts 未改动——统一校验后可撤销提交入口 TablePanel.commitValue 已由 02-07 提供，外部结果经既有 onChange 通道重入；避免 tablePanel→TableGrid→TableRow→tablePanel 环依赖
- [Phase 02]: 02-10: 阶段级集成测试以单个用例贯穿完整流程（打开→编辑→增删→撤销/重做→注入打开器新开 schema 面板→改 schema→切回数据面板因切入刷新而重算）；注入打开器以真实外壳开新标签承载 schema 面板。
- [Phase 02]: 02-10: 生效门禁（coreImportType/coreEngineNeutral/coreModuleState/coreFsSurface）全绿；失效门禁如实记录（coreBoundaries 0、coreExports 1、implExports 1），不作阶段门禁；nyquist_compliant 仅在生效检查全绿时置真。
- [Phase 02]: 02-12: 外壳 createInstance 未提供打开参数时整个省略 openParam 键（三元构造两种工厂入参）——不关心该参数的既有工厂行为一字不变
- [Phase 02]: 02-12: tablePanelType 在构造阶段据 param.openParam.target 调用 ITablePanel.setTable（一打开即瞄准）；收窄用非导出谓词 isTablePanelTarget，畸形值落回 NoTarget，无 as 断言
- [Phase 02]: 02-14: 表格修复轮接口（仅类型）——IEditorPanel 增加可选 getTitle?()（按实例标题，缺席回退类型名）；ITablePanel.setTable 增加可选 columnIndex（0 基，省略为 0）；ITablePanelParam 增加 columnWidth?（缺省约 400px）；ITableSchemaNode 增加 x-order?（同级字段呈现顺序）。均非破坏，实现文件零改动。
- [Phase 02]: 02-15: 外部编辑器返回值在 TableRow.runExternalEditor 提交前统一 validateValue，非法值落行内 .etable-row-error 且不写资源（B1）；TablePanel.commitValue 面板级校验保留为防御性兜底
- [Phase 02]: 02-15: 数字字段（TableControlKind.Number）改渲染新控件 NumberInput（包一层 antd InputNumber），不再落 TextareaInput（B2）
- [Phase 02]: 02-15: 提示行改为常驻预留（renderNotice 恒渲染 .etable-notice + min-height），成功文案去掉「刷新后生效」为「添加成功」/「删除成功」（B3）
- [Phase 02]: 02-16: dev 宿主把 ITablePanelOpener 实现为 createTablePanelOpener(core)（开空白标签 + 带 param 开表格面板类型），经 CapabilityProvider.capabilities.tablePanel 注入，「编辑 Schema」按钮由禁用变为可用
- [Phase 02]: 02-16: 打开器只透传 param、不自行收窄 target——收窄由 tablePanelType.create 的 isTablePanelTarget 承担；保留 openTableDemoPanel 不动，无实例捕获、无新 API
- [Phase 02]: 02-16: 修正 devHostTable.test.tsx 数字字段过期断言（02-15 改渲染 InputNumber 后遗留，Rule 1）
- [Phase 02]: 02-17: resolveTabName 增第三参 getPanel，外壳经 props 接收实例解析器以读 IEditorPanel.getTitle（缺席回退类型名）；保持 editor-core 无模块级可变绑定
- [Phase 02]: 02-17: 编辑方法以 columnIndex 作末位可选参（缺省 0），既有单栏调用与测试不变；多栏请求序号放在私有 requestTokens 数组，ITablePanelColumn 保持四成员
- [Phase 02]: 02-17: 栏包装 .etable-column + 竖分隔线放在渲染根 TablePanelView，TableGrid 对外 props 语义不变；多栏结构为将来拖拽/缩放预留（本次不实现）
- [Phase 02]: 02-18: B4 新字段名来源——点 + 后在插入点内联渲染 antd Input（Enter 确认 / Escape、失焦取消），确认前经 validateId 校验；不使用原生 prompt / confirm
- [Phase 02]: 02-18: L3 x-order——数据表新增时按完整同级顺序把新名称写进该层 schema 的 x-order（缺省时新建）；行树按 x-order 排同级字段，缺失时回退对象自然键序
- [Phase 02]: 02-18: 删除不再用 window.confirm——左侧红底圆形 − 直接在统一撤销路径上删除一行（可 Ctrl+Z 回退）；schema 禁止 null 时 − 禁用
- [Phase 02]: 02-19: 全局撤销/重做快捷键绑在 editor-core 外壳（ShellSystem 的 ShellRoot），任何渲染 shellSystem.render() 的宿主零接线即得；Ctrl/Cmd+Z 撤销、Ctrl/Cmd+Shift+Z 与 Ctrl/Cmd+Y 重做，命中即 preventDefault（B5）
- [Phase 02]: 02-19: 快捷键监听挂 window 而非 document——PORT-02 门禁在 editor-core（含测试）禁 document 全局，window 由 D-38 明确允许；按键解析抽成非导出纯函数 resolveUndoRedoShortcut，无模块级可变绑定
- [Phase 02-table]: 02-20: 栏数由 window.innerWidth 决定（N = max(1, floor(innerWidth / 栏宽))），可视栏在容器内等分（flex 1 1 0），既满足末栏不偏宽又不产生横向滚动条（P5/P6 冲突落点）
- [Phase 02-table]: 02-20: 面板不自行读窗口——视图经只读回调 onLayout 回报可视栏数，模型只在 0..visibleColumnCount-1 内找空栏，越界即回退打开器（T-02-20-02）
- [Phase 02-table]: 02-20: 栏分隔线改为覆盖整列高度的 ::before 竖线（align-self: stretch + min-height: 100%），两侧表格高度不一致时不断口（P9）
- [Phase 02-table]: 02-20: 测试环境缺省 window.innerWidth 归零（mapPolyfill.ts），等价改造前未桩 clientWidth 的单栏缺省；产品代码零行为影响（Rule 3）
- [Phase 02]: 02-21: 层级以渲染期 level 参数在 renderRows / renderRowNode / renderSchemaRows 里层层传递（顶层 0），不给 ITableRowNode 加深度字段，避免数据模型类型变更
- [Phase 02]: 02-21: 层级缩进只在「条目」列——取消 .etable-group-children 的 padding/border（不再整行收窄），改由条目列内 level 个 .etable-tree-guide 等宽占位同时承担缩进与树形引导竖线
- [Phase 02]: 02-21: 展开行逐级底色用 data-level 整数驱动 CSS（[data-level='1'] 等），不写内联背景色；缩进步长 12→9px（组件常量 TREE_INDENT_STEP 与 CSS 变量 --etable-indent 同步）
- [Phase 02]: 02-21: .etable-cell 改 flex 垂直居中后，纯文本统一包 .etable-cell-text 容器以保留省略号截断（新增内部 CSS 钩子，特此登记备查）
- [Phase 02]: P12 根因在交互侧（失焦丢弃 + 输入框压条目列），写入路径本就正确，故不改 tablePanel.ts
- [Phase 02]: 名称输入改为独立浮层 .etable-add-popover，提交入口扩为回车 / 失焦 / 确定三处（P12）
- [Phase 02]: P13 审计确认无裸 textarea / 原生对话框，TextareaInput 已是 antd，仅补回归断言
- [Phase 02]: Dev demo table scales via a count constant + generator functions (TABLE_DEMO_ENTRY_COUNT / createTableDemoData / createTableDemoSchema)
- [Phase 02]: Undo/redo exposed as flat top-level dev-host menu items (registerDevMenu) calling core.undoSystem; no shell sub-menu, no core/impl change
- [Phase 02]: 02-24: P15 组件侧契约（仅类型）——ITableGridProps.onCloseColumn 与 ITableToolbarProps.onCloseColumn / closeButtonEnabled 均为可选成员，接口计划先落地不致既有构造点 typecheck 失败，透传在 02-31 实现
- [Phase 02]: P14 用受限高度链（.etable-column 定高 + .etable 绝对填充）使 .etable-body 成为唯一滚动容器，不改 DOM 结构
- [Phase 02]: P17 弹性占位 .etable-toolbar-spacer 仅在空栏出现，有表栏沿用 title 撑开；P25 操作列 1fr→1.5fr
- [Phase 02]: 02-26: P19 折叠行整行 onClick 切换折叠，折叠箭头按钮先 stopPropagation 再切换以保证只切换一次；gutter 增删按钮本已 stopPropagation 不改动，子行在兄弟容器 .etable-group-children 内故不误折叠父行
- [Phase 02]: 02-26: P16 折叠行上下边框显式用 2px solid rgba(0,0,0,0.15)（比 .etable-cell 的 1px 更明显），不改 02-21 的层级底色；jsdom 不应用外部 CSS，边框断言以 ../table.css?inline 读样式表原文正则核对
- [Phase 02]: 02-27: P21 x-order 仍以文本域编辑（x-control: Text），只把校验从 { type:'string' } 改为按字符串数组（{ type:'array', items:{type:'string'} }）；traversal.readOrder 的排序语义不变
- [Phase 02]: 02-27: P22 type 的合法取值放非导出模块级常量 SCHEMA_TYPE_VALUES（string/number/integer/boolean/object/array/null），经 keywordConfig 合成 { enum } —— 同一份 enum 同时驱动下拉候选与 ajv 校验
- [Phase 02]: 02-27: 测试查下拉候选项改用 screen.getAllByRole('option') 而非 document 全局 —— coreModuleState 门禁（PORT-02）同样扫描 editor-impl/src，禁 document 全局
- [Phase 02]: 02-28: P24 值文本域默认行数由非导出函数 resolveTextareaRows(text) 计算（按 text 行数夹在 1..6），去掉 autoSize 改传 rows
- [Phase 02]: 02-28: P24 值文本域开启纵向拖拽——table.css .etable-input-textarea 加 resize: vertical 并去掉 max-height:160px；React 只控 rows 不控行内 height，拖拽设定的高度不会被重渲染重置
- [Phase 02]: 02-29: P18/P20 同面板依赖同步——新增私有 TablePanel.refreshDependents(columnIndex, changedId)，在 commitValue/deleteItem/addItem/openCurrentViewInCodeEditor/applyUndoRedo 写盘后按被写资源 id 精确匹配本面板引用它的其它栏并 void refresh；不做全量刷新、不跨面板广播（D-15 修订 / D-31）
- [Phase 02]: P23 值校验改为共享单个 ajv 实例（模块级 const）+ WeakMap 按 schema 引用缓存已编译校验器；行树 buildTableTree/buildSchemaTree 按输入对象引用用 WeakMap 缓存，命中即复用同一数组
- [Phase 02]: ✕ 仅当 onCloseColumn 传入时渲染；禁用态由 closeButtonEnabled 决定（本栏 NoTarget 即禁用）
- [Phase 02]: TablePanel.closeColumn 递增本栏 nextToken 丢弃在途结果，只清空 columnAt(columnIndex) 一栏
- [Phase 02]: 02-32: P26 刷新原地更新——TablePanel.refresh 仅在本栏尚无就绪行树（首载/失败重试）时才发 Loading+空行树，已有内容时保持 Ready 就地更新，避免约 100 行 DOM 整树卸载重挂
- [Phase 02]: 02-32: TablePanel.setTable 仅在换到另一张目标表（data.id 变化或此前无目标）时清旧行树；refresh 自身不再清树
- [Phase 02]: 02-32: React.memo(TableGrid) + Ready 分支行元素列表 useMemo + TableColumn 各回调 useCallback（依赖取具体 props 字段，不取整个 props 对象）；内容未变的刷新跳过整表重渲染，无需改 ITableRowProps/IGapRowProps
- [Phase 02]: P27/P28: 折叠行整行加 cursor:pointer；值文本域精确回退到 antd autoSize（撤销 02-28 的 rows + resize）
- [Phase 02]: 02-34: P29 分组行默认折叠（expanded 初值 false，折叠子树不挂载）+ 首次可见自动展开（GapRow 自持 IntersectionObserver，首次相交即展开并 disconnect）；autoRevealPending 本地标记使自动展开只发生一次且用户点击后不再自动展开；无 IntersectionObserver 时退化立即展开（jsdom 既有用例因此保持绿）；折叠状态仍为组件本地 useState、不进撤销；IGapRowProps/GapRow 签名不变，无接口计划
- [Phase 02.1]: D-06 已由用户预先裁定为 delete-injection：核心初始化只注入文件系统实现（IEditorCoreInjection.fs），彻底删除 IResourceInjection
- [Phase 02.1]: IResourceIdentifier 采用 type 别名 = string（纯路径），不用 interface 包装对象，贴合 D-01 原文并减少迁移包装层
- [Phase 02.1]: 02.1-01 接口先于实现：只声明资源层类型契约，实现（FileIndex/ContentCache/core.ts 接线）留待 Plan 03/04；中间态整包 tsc 预期为红
- [Phase 02.1]: 02.1-02: ITablePanelTarget 收敛为单一 readonly dataPath:string（schema 路径按文件名约定推导），删除原 data / schema 两成员；schema 视图复用同一字段
- [Phase 02.1]: 02.1-02: ITablePreset 唯一声明于接缝层 react/types.ts，table/types.ts 引入后 export type 再导出——维持依赖方向 table → react（react 不得反向 import table）
- [Phase 02.1]: 02.1-02: 预设表清单经能力接缝注入（ITableEditorCapabilities.tablePresets?），非经面板打开参数（D-11）；缺省时「打开表格」列表只显示目录树
- [Phase 02.1]: 02.1-03: ResourceSystem.initialize 只接收 fs（省略 options）——本计划不实现忽略模式（Plan 04），避免未使用形参；接口 initialize(fs, options?) 仍成立（实现少参合法）
- [Phase 02.1]: 02.1-03: readContent 直接委托 fs.readFile（返回原文、不缓存不解析）；writeContent 按 typeof data 分流 writeFile / writeBinary，二进制与文本路径分离（T-02.1-07）
- [Phase 02.1]: 02.1-03: FakeFileSystem 越界拒绝采用「任一路径段为 .. 即抛错」（比计划描述的以 .. 开头更严）；目录条目由已 seed 文件路径 + 显式 makeDirectory 集合推导，seed 即自动保证父目录可列
- [Phase 02.1]: 02.1-04: 忽略模式按条目名匹配（含 * 通配），索引/缓存键为 / 规范化相对路径精确比对
- [Phase 02.1]: 02.1-04: ContentCache 单条超总上限时不入缓存；LRU 用 Map 插入序，get 命中即刷新
- [Phase 02.1]: 02.1-04: ResourceSystem 接线——listDirectory 索引驱动、读写经缓存、增删移同步；updateResource 先失效缓存，readBinary 为类公开方法（不入接口）
- [Phase 02.1]: 02.1-05: coreFsSurface 反转后只扫 editor-core/src，扫描文件数下界由 20 调为 30（editor-core 全量 42、排除测试树 28，故 30 仍钉住『含测试树』）
- [Phase 02.1]: 02.1-05: coreBoundaries (e) 判据由『是否出现文件读写调用形态』改为『是否触达真实文件系统』（node:fs / from 'fs' / require('fs') / fetch），避免误伤测试替身的 .readFile(...)
- [Phase 02.1]: 02.1-06: 每栏单槽 prefix/pendingStrip——注释剥离确认针对该栏主文件（数据视图为主数据文件、schema 视图为该 schema 文件），写回时按该栏记住的前缀逐字还原
- [Phase 02.1]: 02.1-06: 打开三段检测落在 TablePanel.refresh——读原文后 parseTableText 分类：合规记住前缀打开；NeedsCommentStrip 暂存宽松值并发布 commentStripPending；Invalid 落既有 Error 态（D-29）
- [Phase 02.1]: 02.1-06: 注释剥离确认框直接在表格面板视图内用 antd Modal 渲染（renderCommentStripModal），未新增 IConfirmOpener/IConfirmRequest，未改 react/types.ts 与 react/capabilities.ts
- [Phase 02.1]: 02.1-06: 外部代码编辑器返回文本改用 parseTableText 解析（只接受 Conforming）以支持系统前缀往返，保留原非合法 JSON 不写回的严格性
- [Phase 02.1]: 02.1-06: json5 上收至 catalog（2.2.3）并加入 editor-impl 依赖（离线安装）；系统前缀往返路径本身不依赖 json5，仅非合规回退路径需要
- [Phase 02.1]: 02.1-07: createTableHarness 只装配并初始化 EditorCore、不注册面板类型——保住 tracer『真实 tablePanelType 可注册进外壳』断言，且不新增对外命名
- [Phase 02.1]: 02.1-07: 测试 seed 一律先于 createTableHarness（核心初始化即建文件索引）；Plan 08 须沿用此约定
- [Phase 02.1]: 02.1-07: 缺失的 schema 文件按『无 schema』处理而非错误（TablePanel.fileExists + TablePanel.readSchemaText），存在但读取失败仍落错误态
- [Phase 02.1]: 本计划只改 __tests__ 下测试，未改任何生产源码；复用 Plan 07 的 FakeFileSystem / createTableHarness，不新增第二份替身
- [Phase 02.1]: performance.uat.test.tsx 不含资源装配（仅纯函数断言），原样保留仅复跑；计划 <files> 将其列入实为清单出入
- [Phase 02.1]: layout 的 getTitle 断言随路径约定由「表格 table.demo」改为「表格 demo.json」，为标识串更新而非放松断言
- [Phase 02.1]: 02.1-09: 「打开表格」做成独立面板类型（tableListPanelType，id=table-list），预设表经能力接缝 ITableEditorCapabilities.tablePresets 注入（D-10 / D-11），非经打开参数
- [Phase 02.1]: 02.1-09: 目录树为单层可导航浏览器（当前目录直接子条目 + 「..」父目录行），文件项按 isTableDataPath 过滤、排除 *.schema.json(c)；面板只持有当前目录与其直接子条目
- [Phase 02.1]: 02.1-09: 删除确认用视图内受控 antd Modal（同 Plan 06 注释剥离确认），非 window.confirm / 非命令式 Modal.confirm；TableListPanel.deleteTable 不登记任何 IUndoContext（D-13 不可撤销）
- [Phase 02.1]: 02.1-09: CapabilityProvider 漏转发 tablePresets 能力已修正（Rule 2），使预设表注入接缝端到端可用（Plan 10 开发宿主将经同一 Provider 注入 TABLE_PRESETS）
- [Phase 02.1]: 02.1-09: ITableListPanelViewState 与 ITableListPanelViewProps 同落 TableListPanelView.tsx，面板从视图文件引入状态类型以规避 panel ↔ view 循环引用
- [Phase 02.1]: MemoryBackend.moveFile 迁移子树（含路径前缀下的全部文件与已显式创建的目录），而非只搬单个文件；越界拒绝沿用「任一路径段为 .. 即抛错」（与 FakeFileSystem 同形，承接 T-02.1-23）
- [Phase 02.1]: openTableDemoPanel 改为打开列表面板；迁移后的 devHostTable 用例另用测试本地 helper openDemoTable(core) 直接带 dataPath 打开表格面板，避免引入新对外命名
- [Phase 02.1]: 演示数据 TABLE_DEMO_DATA / TABLE_DEMO_SCHEMA 由对象改为文本（JSON.stringify(..., null, 2)），seed 进内存 fs；测试经 JSON.parse 读回断言
- [Phase 02.1]: main.tsx 同时注册 DEMO_PANEL_TYPE / tablePanelType / tableListPanelType 三种面板类型；ignore 传 node_modules / .git
- [Phase 02.1]: 02.1-11: 阶段级端到端集成用例以单个用例贯穿「打开列表 → 预设/目录树打开 → 编辑 + 撤销 → 切入刷新 → 新建 → 打开新表 → 删除确认后消失」
- [Phase 02.1]: 02.1-11: 「删除不可撤销」以 undoSystem.addUndoContext 计数为 0 的集成断言落地（T-02.1-21）；「切入刷新」以外部 createResource 改索引 + activateTab 触发并以 listDirectory spy 断言重取
- [Phase 02.1]: 02.1-11: 复用 Plan 07 的 FakeFileSystem / createTableHarness 与 Plan 09/10 的能力注入装配，零生产源码改动、零新对外命名
- [Phase 02.1]: 02.1-11: 三包 test / typecheck 与五条生效门禁整验全绿；VALIDATION.md 置 nyquist_compliant true / status validated，Wave 1–8 行依各自 SUMMARY 置绿、Plan 12 行保留 pending
- [Phase 02.1]: 02.1-12: CORE-01 由「只定义接口、不提供实现」改为 core 资源系统驱动注入的文件系统（唯一调用方）；TABLE-01 扩展为打开（预设表 + 目录树）/ 新建 / 删除表格文件
- [Phase 02.1]: 02.1-12: 03-CONTEXT / 03-UI-SPEC 中残留的类型号、IResourceInjection、IResourceIdentifier.path 前提全部收口为「路径标识 + 索引 + core 驱动 fs」；INTERFACE-NAME 记入最终定稿（随 Plan 01–11 落地）
- [Phase 02.1]: 02.1-13: TableEmptyMode 落 table/types.ts（叶子模块）而非 tablePanel.ts，避免 tablePanel → TableGrid → TableEmptyColumn → tablePanel 环依赖
- [Phase 02.1]: 02.1-13: ITablePanelViewState 追加四个空栏字段全部可选（emptyMode/pickerDirectory/pickerEntries/pickerError），既有 publish / publishCommentStrip / createColumn 零改动即通过类型检查
- [Phase 02.1]: 02.1-13: ITablePickerProps.onSelect 保持 required——打开/删除两组件唯一差异是 presets 是否传入，删除态由 TableEmptyColumn 传空操作满足契约
- [Phase 02.1]: 02.1-14: 两个可复用组件落地——TablePicker 无自身状态、纯 props 驱动，打开态与删除态唯一差异是 presets 是否传入（onSelect 必填，删除态由 Plan 15 传空操作）
- [Phase 02.1]: 02.1-14: 文件行仅经 isTableDataPath 放行、预设区仅在 presets 非空时渲染；TableCreateForm 只回调 name.trim()，合法性 / 拼路径留 Plan 15 面板侧
- [Phase 02.1]: 02.1-14: 两组件复用 Plan 09 的 .etable-list* 类名与 table-list-* data-test-id 前缀，降低 Plan 17 测试迁移面
- [Phase 02.1]: 02.1-15: 空栏内联承载——TableColumn 在 NoTarget 渲染 TableEmptyColumn（三按钮 + 打开/新建/删除内联态），不再渲染 TableGrid 未设目标态；TableGrid.renderState 删除 NoTarget 分支（枚举成员保留）
- [Phase 02.1]: 02.1-15: TablePanel.publish 在 target===null 时经对象展开一并发布 emptyMode/pickerDirectory/pickerEntries/pickerError（store.setState 为整体替换语义）；TablePanel.closeColumn 复位 emptyMode=Buttons/directory=''/entries=[]/pickerError，deleteFromColumn 后保持 Delete（连续删除）
- [Phase 02.1]: 02.1-15: 删除态向 TablePicker 传模块级空操作 ignoreSelect 满足 required 的 onSelect、不传 presets；删除二次确认用组件本地受控 antd Modal（table-list-delete-confirm/cancel）
- [Phase 02.1]: 02.1-15: 移除独立列表面板（tableListPanel/tableListPanelType/TableListPanelView）；INITIAL_TABLE_DATA_TEXT/INITIAL_TABLE_SCHEMA_TEXT/joinPath/tableBaseName 迁入 tablePanel.ts（名字与 export 不变）；TablePanel.getTitle 多表为「表格 {a} {b}」
- [Phase 02.1]: 02.1-17: Plan 15 已先做掉删除 tableList.test.tsx 与迁移 openNewDelete.uat.test.tsx，本计划只做剩余部分（新建 tableEmptyColumn.test.tsx + 迁移 layout/tracer/openParam/closeColumn）——计划 scope delta 记入 SUMMARY
- [Phase 02.1]: 02.1-17: 空栏相关断言统一限定到单栏（container.querySelectorAll('.etable-column')[i]），避免加宽窗口铺出多栏时同 data-test-id / 文案重复命中
- [Phase 02.1]: 02.1-17: 打开 / 新建「开进本栏」断言外壳标签数不变；逐张操作前以本栏 ✕ 关栏复位三按钮（TablePanel.closeColumn），使单表 getTitle 断言始终成立
- [Phase 02.1]: 02.1-17: 删除态「无预设区」以注入预设但断言其不出现落地；新建态「开进本栏」以 getTitle==='表格 hero.json' + 本栏无三按钮落地（新表 schema 为空、无行树）
- [Phase 02.1]: 02.1-16: 开发宿主去掉「打开表格」工具栏入口与 tableListPanelType 注册，删除 openTableDemoPanel / TABLE_DEMO_MENU_ID / TABLE_DEMO_MENU_TITLE；e2e 迁到表格面板空栏内联流程（预设开进本栏、✕ 关栏回三按钮、新建前导航进 tables、删除二次确认）
- [Phase 02.1]: 02.1-18: 合规 .jsonc 样本前缀逐字往返以 parseTableText(样本常量).prefix 作期望值——测试不硬编码前缀字符串，样本与断言同源
- [Phase 02.1]: 02.1-18: 非合规样本为两行中文注释 + 尾逗号、无标记行（严格 JSON.parse 失败、json5 可解析 → NeedsCommentStrip）；两样本共用 TABLE_DEMO_SAMPLE_SCHEMA（title/level + x-order）
- [Phase 02.1]: 02.1-18: 确认剥离注释后写回原文不含注释，以 JSON.parse 成功 + title 为改后值断言；取消后该栏落 NoTarget + emptyMode=Buttons（空栏三按钮）
- [Phase 02.1]: 02.1-19: 缺口 G-02.1-3 五处接口面（ITablePanel.save? / ITablePanelViewState.unsaved? / 视图与工具栏 onSave? / TableCreateForm entries?+onNavigate?）只声明不实现，零行为改动
- [Phase 02.1]: 02.1-19: 新增接口成员一律可选（optional）——TablePanel.save 实现留 Plan 20，写成必选会令既有 TablePanel 立即 TS2420 失败
- [Phase 02.1]: 02.1-20: 表格面板改手动保存——commitValue/addItem/deleteItem/openCurrentViewInCodeEditor/applyUndoRedo 只改内存 + 置 unsaved（必要时 unsavedSchema）+ 登记撤销 + applyData；refreshDependents 移到 TablePanel.save 成功后
- [Phase 02.1]: 02.1-20: 注释剥离记忆以「路径 → 确认时原文」记录（stripConfirmed），TablePanel.refresh 命中且原文逐字未变才免弹框，原文变化即重弹
- [Phase 02.1]: 02.1-20: TablePanel.flushColumn 写成异步方法（同步前缀完成快照与清标记），void 调用先于 setTable/closeColumn 的目标切换，既保快照又不引入函数内局部函数
- [Phase 02.1]: 02.1-20: 列表实时同步复用既有 IEditorPanel.onUpdateResource 通道（TablePanel.onUpdateResource→refreshAwaitingPickers），未新增 editor-core 接口（D-04 锁定）
- [Phase 02.1]: 02.1-21: 既有表格测试迁到手动保存——读回资源前补 TablePanel.save（本地辅助 savePanel(panel) 或按栏号直调）；撤销/重做只改内存故读回前也先保存
- [Phase 02.1]: 02.1-21: 「添加成功」等面板级内存态提示断言保留在保存之前（保存会把提示改为「已保存」），其余资源读回断言在保存之后
- [Phase 02.1]: 02.1-21: panelSync 同面板同步断言改到 TablePanel.save(栏号) 之后（refreshDependents 已移到保存成功路径）
- [Phase 02.1]: 02.1-22: 新建表单目录区在 entries / onNavigate 缺省时返回 null 不渲染，保持对既有仅传 directory 的调用点向后兼容
- [Phase 02.1]: 02.1-22: renderDirectoryRow / renderCurrentDirectory 为 TableCreateForm.tsx 模块级自由函数，类名 / data-test-id 沿用表格浏览器惯例（etable-list-entry etable-list-directory、table-list-entry-<path>、table-list-up）
- [Phase 02.1]: 02.1-22: 空栏三按钮 size 由 small 改 middle（更大），断言「不带 ant-btn-sm」作为「已由 small 改回 middle」的可失败代理；.etable-empty-actions 改竖列
- [Phase 02.1]: 02.1-22: TablePanel.setEmptyMode 把进入 Create 态纳入 TablePanel.refreshPicker（与 Open/Delete 一致），未改 refreshAwaitingPickers 的 Open/Delete 范围
- [Phase 02.1]: 02.1-23: 工具栏两个低频动作（编辑 Schema / 在代码编辑器中打开）收进一个 antd Dropdown（触发按钮 table-more），菜单项 data-test-id 落在 label 节点、菜单级 onClick 按 key 分发；disabled 由菜单项自身体现（aria-disabled）
- [Phase 02.1]: 02.1-23: 「不显示 / 隐藏」类断言必须先展开下拉再断言菜单项不存在（下拉关闭时菜单项本就不在 DOM，直接断言会永真），并以常驻的 table-open-code 存在性确认菜单确已展开
- [Phase 02.1]: 02.1-23: layout / closeColumn 的位置参照由已收进下拉的菜单项换成常驻的 table-more 触发按钮，位置关系语义逐字保留
- [Phase 02.1]: 02.1-23: editor-core vitest 开启 css: true（否则 ?inline 返回空串、样式断言无法成立）；重量级 integration 用例超时放宽到 20s（并行争用临界超时，HEAD 亦同）
- [Phase 02.1]: [Phase 02.1]: 02.1-24: 开发宿主表格 e2e 迁到新交互——工具栏两个动作改经 table-more 下拉、新建在新建表单里进入 tables 目录选位置、读回资源前补一次保存（手动保存模型）
- [Phase 02.1]: [Phase 02.1]: 02.1-24: 开发宿主 .jsonc e2e 用捕获的面板实例驱动 TablePanel.onSwitchIn（复用 tablePanelType.create 以应用打开参数 target），断言外部改写回原文后再次切入不再弹确认框且内容仍在（只提示一次）
- [Phase 02.1]: [Phase 02.1]: 02.1-24: 再次切入复用 IEditorPanel.onSwitchIn（接口成员）而非把面板强转成 TablePanel，避免 as 断言并贴合 e2e 的真实切换语义
- [Phase 02.1]: DevCodeEditorProvider 复用既有 ICodeEditorOpener / ITableCapabilitiesProviderProps，类型面零新增；用 JSX（antd Modal 的 data-test-id 无法经 createElement 表达）
- [Phase 02.1]: 缺口收口 G-02.1-5：把 TableCreateForm 的确认入口移到新建视图顶部（Fragment 子元素顺序 control, location, error），配两层可失败 DOM 顺序断言；不改任何对外契约。
- [Phase 4]: IEditorPanel.onBeforeClose 语义按用户确认定稿：true 允许关闭 / false 取消；仅用户主动点 ✕ 时询问，先激活目标标签；释放编辑器、注销类型、内部关闭实例永不询问 — one-way 跨包接口，行为由 04-15 落地
- [Phase 4]: 地图写路径统一形状：线 / 矩形 / 填充 / 擦除 / 粘贴 / 清空都输出 IPaintWrite[]，越界裁剪只由 clampRectToMap 负责
- [Phase 4]: 图案平铺按图案宽高取模、相位由锚点决定（矩形传角点、填充传点击格），不依赖编号连续
- [Phase 4]: 04-04: MapPanel.setMap 按 IMapPanel 接口收 IMapPanelTarget（计划正文写 mapId 字符串，接口优先），mapPanelType 传 { mapId }
- [Phase 4]: 04-04: 渲染模型只在 MapPanelView 现算，MapPanel 只保存文档与视图状态；图块图片经 useMapObjectUrl 在 view 侧生成 blob 地址，MapSurface 只建纹理
- [Phase 04]: 04-15: 询问只出现在 ShellSystem.closeTab，真正移除标签只在私有 ShellSystem.discardTab；wasActive 在 discardTab 开头重算，因此后台标签为询问被激活后同意关闭仍会切到相邻标签
- [Phase 04]: 04-15: ShellSystem.unregisterPanelType 改走非询问的 ShellSystem.discardTab（不再调 closeTab），注销带未保存面板的类型不弹框也不留悬空标签；dispose / closePanelInstance 从不调用 onBeforeClose
- [Phase 4]: 04-07: MapPanel.save 先取文档快照再 await 宿主，成功后把快照设为基线——保存期间的编辑仍然算脏
- [Phase 4]: 04-07: 未保存状态始终由「当前内容 vs 基线」比较得出，撤销 / 重做 / 保存后都重算
- [Phase 4]: 04-07: 切图成功登记一条 MapUndoType.Barrier；撤销载荷 mapId 与当前地图不同即忽略
- [Phase 4]: 04-08: 四个丢改动入口共用 MapPanel.requestUnsavedDecision；三个弹窗按钮只把 MapUnsavedChoice 交给 MapPanel.resolveUnsavedDecision，失败时不继续原操作
- [Phase 4]: 04-08: 宿主新建 / 加层成功后立即 captureBaseline 并登记屏障；宿主加层接口只收地图标识，新层名由面板在返回文档的末层补写
- [Phase 4]: 04-08: 最近使用读写经资源层；读取带序号，落笔 / 清除推进序号以丢弃晚到的旧读取，写失败静默降级
- [Phase 4]: 表单模式只藏表格工具栏与 Schema 横幅，字段行与校验一行不改 — 表格整包测试作为回归闸门，属性表单与表格表单共用同一套控件与字段路径
- [Phase 4]: 地图属性按域保存：一次字段提交一条撤销，保存整份属性表 — 与地图数据域一致，宿主收整表便于自行校验；只有脏了才打扰宿主
- [Phase 4]: Dialogs mount only for the active view.dialog kind so cancel removes them from the DOM; antd Modal otherwise keeps hidden content.
- [Phase 4]: 04-11: MapPalette 只吃 props（分组 + groupUrls/groupStatus + 最近使用 + 选中），选中由面板持有；框选用网格 pointermove 的 target dataset 夹取到起点分组，不用 pointer capture（capture 会让兄弟图块的 hover 事件不触发）
- [Phase 4]: 04-11: 只有目录 0 个图块才不给可选项；图片缺失/加载失败仍可选可画，落笔闸门始终只在 MapPanel.commitCells 的 isTileCatalogEmpty
- [Phase 4]: 04-11: MapRecentClearDialog 关闭时返回 null（antd Modal 会把隐藏内容留在 DOM），沿用 04-10 的弹窗卸载约定
- [Phase 4]: 04-16: palette values are read from the panel store inside MapPanelView instead of snapshot props, so selection and retry never go stale
- [Phase 4]: 04-16: group images are deduped by imagePath and blob URLs are revoked on unmount or paletteVersion change
- [Phase 4]: 画布把本地 selection/preview/hover 补进视图算好的渲染模型；状态条搬进 MapCanvas 直接读本地状态
- [Phase 4]: 大地图进入时存视口、退出时还原；图块目录为空时 canPaint + commitCells 双层守卫
- [Phase 4]: 演示地图不存 height，由各层完整行数的最小值推导；参差层补 0 / 截断
- [Phase 4]: 图层名由 addLayer 默认名 + 保存时面板当前名覆盖，两处都落盘
- [Phase 04.1]: 过渡策略 P-01：全部新接口成员在 04.1-01 声明为可选，Plan 02–13 只消费，Plan 15 才删 IMapTileEntry.crop 并收紧为必填
- [Phase 04.1]: IMapAutotileRule 的连接表字段叫 connections，与宿主侧 ITileCatalogSource.connections 同名
- [Phase 04.1]: IMapPanelViewState.favorites / frequentTiles 与 recentTiles 同型（readonly number[]）；只有偏好文件的 frequent 是 ReadonlyMap<number, number> 次数表
- [Phase 04.1]: 图块裁剪在 tileFrame 接管前按「列 / 行 × 素材格尺寸」推导，不再读 IMapTileEntry.crop
- [Phase 04.1]: 缺省或非法格尺寸统一回退 MAP_CELL_SIZE，命中换算在格宽高非正时返回视口原点（威胁 T-4.1-02-01/02）
- [Phase 04.1]: 大地图模型的 cellWidth/cellHeight 仍是「文档格 × 缩放」，整图适配的缩略边长只用于排格子
- [Phase 04.1]: 大地图命中视口规则写在 MapCanvas 调用点（pointerViewport），resolvePointerCell 保持模式无关
- [Phase 04.1]: 04.1-03: Full 读取方式把素材组的 cellWidth/cellHeight 当作整张源图尺寸（目录层对 full 类型不切格），第 0 帧矩形即 (0,0,imageW,imageH)，不新增图片尺寸字段
- [Phase 04.1]: 04.1-03: resolveFrameRect 增加可选第三参数 frameColumns（缺省 1），让 Scan 帧轴折行不需要给 IMapFrameInfo 加成员（P-01 成立）
- [Phase 04.1]: 04.1-03: 自动元件只在帧数 > 1 时接管帧轴，单帧自动元件与静态图块等价；连接集合为空按同值判定、非空按集合判定（D-06）
- [Phase 04.1]: 缩略纹理尺寸取整数像素（Math.round，保底 1），显示尺寸保持浮点：RenderTexture 的宽高必须是整数，摆放交给视图层
- [Phase 04.1]: 画布尺寸非正时缩略描述也退回全零：计划只写了文档尺寸为 0，但画布为 0 时显示尺寸本就无意义，统一退化更难被误用
- [Phase 04.1]: 布局的缩放 NaN / Infinity 回退到 MAP_ZOOM_DEFAULT 而不是夹到边界：夹取只对有意义的越界值有效，NaN 夹完仍是 NaN
- [Phase 04.1]: 视口格数要求正整数，2.5 这类小数退回默认 13 而不是向下取整：半格视口没有语义，静默取整会让宿主误以为注入生效
- [Phase 04.1]: 右栏基准宽度非正时回退到 MAP_PALETTE_BASE_WIDTH：宿主传 0 时按缺省算，而不是被夹成 160 最小宽
- [Phase 04.1]: 两个新模块都不加入 model/index.ts 桶，沿用 04.1-02 / 03 的做法，桶的统一整理留给 Plan 15
- [Phase 04.1]: 04.1-05: 最近使用复用 recentTiles 的 normalizeRecentTiles 而不是抄一遍：两个调用方必须给出完全相同的列表，抄一份就多一处会漂的实现
- [Phase 04.1]: 04.1-05: 次数表超过 MAP_FREQUENT_LIMIT 时保留次数最高的 200 条，与写盘裁剪同一口径，结果与文件里键的排列无关
- [Phase 04.1]: 04.1-05: favoriteNumbers 由调用方传入，模型不认识 Tileset 分类：分类规则只存在于目录侧，避免复制两份
- [Phase 04.1]: 04.1-05: 写回容器用 Object.create(null) 且只写 recent / frequent / favorites 三个白名单字段，杜绝原型污染与原样回写
- [Phase 04.1]: 04.1-05: 迁移 migrateRecentTiles 是只读纯函数，旧文件 map-recent-tiles.json 不删除，清理由宿主决定
- [Phase 04.1]: 04.1-06: 普通素材编号只来自纹理清单的 map 数组，autotile / tileset 才用 identifier 与 tilesetBase 枚举——read 只决定帧怎么排，不改变编号来源
- [Phase 04.1]: 04.1-06: Tileset 与自动元件的 read 固定为 Grid；Full 会把整张图集当成一格，逐格编号与单帧回退都会失效
- [Phase 04.1]: 04.1-06: 演示大素材做成 192×64 而不是 64×64——96×64 在 48×48 格里 contain 成 48×32、上下各留 8px，留空才可观察
- [Phase 04.1]: 04.1-06: 演示引擎文本落在 content/map/texture/.list.jsonc 与 content/map/tiles.jsonc——content/texture/.list.jsonc 已被素材面板占用，覆盖会破坏素材演示
- [Phase 04.1]: 04.1-06: 删除 IMapCapabilityOptions.recentTilesPath——偏好路径唯一由 MAP_TILE_PREFS_PATH 决定，面板回退值与原注入值相同，行为不变
- [Phase 04.1]: 04.1-07: 静态格不带帧轴，动画格只给第 0 帧矩形 + 帧轴 / 步长 / 帧数 / 行格数——255 帧动画在模型里也只占一份数据
- [Phase 04.1]: 04.1-07: 自动元件的连接集合在 buildTileImages 里按组建一次 ReadonlySet，逐格只做邻居比较；大地图路径不构建图块索引
- [Phase 04.1]: 04.1-07: 大地图通行度 step = max(1, ceil(MAP_BIG_MAP_DOT_CELL / thumbnail.scale))，桶内四方向取逻辑或；dot 为 true 时 D-12 四色只承诺普通模式，画布统一画单色点
- [Phase 04.1]: 04.1-08: 偏好路径只有一个写入口：写入固定 MAP_TILE_PREFS_PATH，旧 MAP_RECENT_TILES_PATH 只作为一次性只读迁移来源
- [Phase 04.1]: 04.1-08: 用 context.listDirectory 判断偏好文件是否存在，才能把「缺失→迁移且 Ready」与「读失败→Error」分开
- [Phase 04.1]: 占位层取 max(可见框, 文档尺寸)：小地图不产生滚动条，大地图仍能滚到边缘
- [Phase 04.1]: 行列标尺移到滚动容器的 20px 留白里，避免 sticky 画布 + overflow 把标尺裁掉（map.css 未改）
- [Phase 04.1]: MapPanel.setViewport 在大地图期间直接返回：大地图视口恒为 (0,0)，滚动残留回调不得改写
- [Phase 04.1]: 滚动回报与同步效应统一用 Math.floor 换算格子，避免回报后被同步效应拉回的抖动
- [Phase 04.1]: 线模式 previewCells 复用 buildStrokeWrites 再去重，保证预览格与落笔格一致
- [Phase 04.1]: 画布定位只有 toCanvasX / toCanvasY 一处换算：格像素宽高由相邻两格坐标换算结果相减得到，避免出现第二种格尺寸来源
- [Phase 04.1]: 大地图缩略纹理的重建除文档引用 / 当前层 / 上层不透明度外还比较图块纹理就绪版本，否则异步读到的图片永远进不了缩略图
- [Phase 04.1]: 动画时钟只在存在动画格时启动 Pixi ticker，静态地图不空转渲染；大地图的图片路径同时从文档图块目录收集
- [Phase 04.1]: 布局数字只由 resolveMapLayout 产出：视图用 resolveViewLayout 现算右栏宽度与画布像素，未打开地图时右栏回退 MAP_PALETTE_BASE_WIDTH
- [Phase 04.1]: 缩放滑块用本地 useState 驱动拇指，只在 onChangeComplete 夹取发布；面板值变化经 useEffect 同步回本地
- [Phase 04.1]: 窄屏不写内联右栏宽度，改由 .emap-panel.is-narrow .emap-side 折叠为整行、限高 40%
- [Phase 04.1]: 五类导航内置在 MapMaterialPanel：IMapMaterialPanelProps 已带 activeCategory / onSelectCategory / onToggleTileset，侧列只挂一个组件即可
- [Phase 04.1]: 空目录提示放在素材区主体：IMapCategoryNavProps 没有目录字段，导航无法判空，也不新增接口成员
- [Phase 04.1]: Tileset 不逐格建 DOM：整图背景 + 网格线，按 Tileset 自身格尺寸换算行列，编号按目录查表、缺格填 0
- [Phase 04.1]: 模块级分类清单用 Object.freeze([...]) 声明，满足 coreModuleState 对模块级容器的门禁
- [Phase 04.1]: 底部页签自报事件：页签名外包一层带 data-test-id 的 span 直接调 onSelectTab，同时保留 Segmented 的 onChange 供键盘；不依赖 jsdom 对 label 激活的实现
- [Phase 04.1]: 收藏拖拽不使用 setPointerCapture：捕获会把 pointerenter 重定向到起点元素，改为普通 pointerenter + pointerup 结算、容器 pointerleave 取消
- [Phase 04.1]: 属性抽屉塌陷按布局修：外层纵向 flex + height 100%，正文 flex 1 1 auto，绝对定位表单才有高度
- [Phase 04.1]: 遮罩关闭交给 antd maskClosable=false，Esc 与 ✕ 路径不变
- [Phase 04.1]: 04.1-15: 删除 IMapTileEntry.crop 与 IMapEditorCapabilities.recentTilesPath；文档/素材组/渲染模型/视图状态的可选字段改必填，裁切一律由 resolveFrameInfo 现算
- [Phase 04.1]: 04.1-17: 显示格以 32x32 为基准（MAP_DISPLAY_CELL_SIZE），与文档格尺寸 MAP_CELL_SIZE 分开命名；缩放只剩整体倍率 renderScale（D-39）
- [Phase 04.1]: 04.1-17: 地图区宽/高改为面板参数（onSetViewportSize / viewportColumns / viewportRows，范围 1-64），宿主注入只作初始默认值；素材区基准 320 / 最小 240 / 没有最大宽度，MAP_PALETTE_MAX_WIDTH=520 是 Plan 19 要删的过渡常量（D-40 / D-41 修订）
- [Phase 04.1]: 04.1-17: 顶栏只读标签显示文档声明的格尺寸（cellWidth/cellHeight + MAP_CELL_SIZE_LABEL），格式固定为 图格尺寸：{cellWidth}px * {cellHeight}px，不影响地图区大小（D-42）
- [Phase 04.1]: 04.1-18: 落盘点只留 IEditorPanel.onSwitchOut 一个，onBeforeClose 不再询问未保存（D-37）；串行链放 ShellSystem 内部，不新增接口成员、activateTab 保持同步签名
- [Phase 04.1]: 04.1-18: closePanelInstance 在 dispose() 之前统一 await 未结算的落盘，标签替换 / 注销面板类型 / 释放 core 三条路径自动覆盖
- [Phase 04.1]: 04.1-18: 外壳不给落盘加超时（T-4.1-18-02 取 accept）——写入的失败与超时归各面板资源层，外壳加超时会误杀正常慢写入
- [Phase 04.1]: 画布尺寸只由「视口格数 × 32 × 缩放」决定，与地图声明的格尺寸无关（D-39）；缩放任整体倍率而非乘进格尺寸，由 Pixi 场景 scene.scale 施加
- [Phase 04.1]: 素材区 = max(240, 可用宽度 − 画布宽)、无上限；MAP_PALETTE_MAX_WIDTH 与 Math.min 夹取一并删除（D-41 修订），量不到可用宽度时回退 320
- [Phase 04.1]: 布局在 MapPanelView 顶层只算一次，右栏宽度与画布共用同一份结果；MapCanvas 不再收视口格数 props
- [Phase 04.1]: 顶栏从 .emap-main 提到面板根下成为通栏、新增 .emap-columns 承担左右分栏（D-31）；分类导航横排 space-between + wrap，不引入可选分组类（D-32）
- [Phase 04.1]: 地图区宽高只有面板一个入口：InputNumber 限 1..64，MapPanel.setViewportSize 再夹一次并重夹视口，纯视图状态不置脏；图格尺寸标签只读 view.document 的声明值（D-40 / D-42）
- [Phase 04.1]: 04.1-21: 缩略纹理按显示像素生成（1 纹理像素 = 1 显示像素），上限 512 只做等比夹取——两边各自 clamp 会把非正方地图压变形
- [Phase 04.1]: 04.1-21: 最近邻只设两处——缩略 RenderTexture 建好后、基础图块纹理 Texture.from(image) 后；裁切纹理共用同一 source 自动继承
- [Phase 04.1]: 04.1-21: 演示大号自动元件改用仓库内真实素材 autotile1.png（384×128），帧数不手写、由解析器按 384 ÷ 96 得出 4
- [Phase 04.1]: 04.1-21: 演示图块 pass 的 out 与 in 都写满四方向，不依赖解析器「缺省即可通行」的默认值（否则容易写出看着是墙其实能走的假数据）
- [Phase 04.1]: 槽位键 2…9、0 抽成 MAP_FAVORITE_SLOT_KEYS，与 MapCanvas 的数字键映射逐条对齐，避免显示与选中不一致
- [Phase 04.1]: 收藏格描边用 inset box-shadow，不加外圈，避免与 .is-selected 的 2px 外圈打架
- [Phase 04.1]: 底部图块格只画缩略图，title / aria-label 用图块名，名称缺失时回退「未知图块」而不泄漏编号
- [Phase 04.1]: 收藏排序只保留拖拽，上移 / 下移按钮及其测试 id 全部删除，types.ts 未改
- [Phase 04.1]: 地图面板切走 / 关标签 / 换图前一律先 save()，失败就留在原地并在提示行报错，不再弹未保存确认框
- [Phase 04.1]: 换图路径用 isDirty() 短路：干净时同步继续，保住 openMap 立即发布 Loading 的时序
- [Phase 04.1]: refreshOpenedMap 用文档对象身份判断读盘期间是否被改过，改过就丢弃迟到结果，避免覆盖用户改动
- [Phase 04.1]: 04.1-25：MAP_RULER_SIZE（20）成为标尺厚度的唯一来源，地图区宽度口径固定为「画布宽 + 标尺」（D-43）；画布本地的 RULER_SIZE 由计划 26 收敛
- [Phase 04.1]: 04.1-25：宿主目录输入新增 tilesetReserve / tilesetUnit（缺省 100000 / 10000），编辑器仍只认目录里枚举好的编号（D-51）；旧 tilesetBase 标注废弃、由计划 29 删除
- [Phase 04.1]: 04.1-25：第四轮全部新增 / 删除名字经用户一次性确认（「全部可以」）；tilesetOpen 一族删除由计划 27 执行，MAP_PALETTE_MIN_WIDTH / .emap-canvas-scroll 由计划 26 执行
- [Phase 04.1]: 地图区宽度无条件 = 画布 + MAP_RULER_SIZE，素材区 max(0, 可用宽度 − 地图区) 且删除 240 下限（D-43 / D-44 / U-11）
- [Phase 04.1]: 标尺与画布合并进 .emap-map-region，外框 overflow hidden、仅 .emap-canvas-viewport 可滚，删除 .emap-canvas-scroll（U-14）
- [Phase 04.1]: 滑块文案改「地图区比例」但保留 zoom 契约；宽高数字框改为草稿 + blur/Enter 提交并回退非法值（D-45 / D-46 / U-15）
- [Phase 04.1]: 演示自动元件连接集合改为空对象：空集合 = 只与同类连接（引擎 spec 为空的分支），根因是数据而非算法（D-49）
- [Phase 04.1]: 引擎对拍以测试内私有端口函数实现（portMapAutotile / portSliceRect），不导出、不 import 仓库外路径，256 种连接 × 两种形状全量比对（D-50）
- [Phase 04.1]: Tileset 编号段按 ceil(图片格数 / tilesetUnit) 累计，至少 1 段；缺省 reserve 100000 / unit 10000；tilesetBase 已删除（D-51）
- [Phase 04.1]: 04.1-27: Tileset 变成普通分类，六类同一排等宽铺满；activeCategory 是素材视图唯一真源，tilesetOpen 一族全部删除
- [Phase 04.1]: 收藏拖拽反馈：源格 is-dragging（opacity 0.4）、目标格 is-drag-over（强调色描边），dragOver 判定带 drag.from !== index 以免源格自标；两条 CSS 规则追加在 map.css 末尾以盖过 .is-selected 的 box-shadow
- [Phase 04.1]: Tileset 视图按目录顺序横向渲染全部图：每图一块、块间竖线用既有 --editor-border、滚动只在 .emap-material-body（D-52）
- [Phase 04.1]: 自动元件图集高度不乘帧数：帧只沿横向推进，autotile1.png（384×128）按 3×32×4 宽、4×32 高计算（U-18 根因）
- [Phase 04.1]: 缩略图贴图只用一个显示倍数 min(按钮/源格宽, 按钮/源格高)，宽高同比，96×64 缩完仍是 3:2（U-21）
- [Phase 04.1]: 三个缩略图组件共用 resolveGroupAtlasRect + resolveTileBackgroundStyle，删掉六处重复的图集尺寸/偏移计算
- [Phase 04.1]: 数字键监听挂在 .emap-panel 根，输入控件与修饰键放行；映射收成 resolveFavoriteSlotIndex（1=擦除，2..9/0=收藏位）
- [Phase 04.1]: 通行度箭头头部固定 6px 长 / 5px 宽，由 resolvePassArrowLength / resolvePassArrowHeadLength 给出几何，32×32 四向不重叠
- [Phase 04.1]: 不透明度滑块用 10px 左 margin 留白；标尺每格画 .emap-ruler-line，纵轴标签顶对齐并删除半行位移
- [Phase 04.1]: 04.1-34: 图集高度改由宿主填入的来源图片真实行数决定——IMapTileGroup 加可选字段 rows（= 图片高 ÷ 素材格高），不是「目录最大行号 + 1」；用户已确认字段名与四项口径「全部可以」（U-25 / D-54）
- [Phase 04.1]: 04.1-34: rows 保持可选、本计划只声明不消费——宿主赋值（buildTileCatalog）与编辑器读取（resolveGroupAtlasRect）全部归 04.1-35，避免命名未确认时带着半个接口开工
- [Phase 04.1]: 04.1-35: 宿主 buildTileCatalog 给每个组按图片高填 rows（局部变量名 imageRows，避开 tileset 分支已有的同名局部），resolveGroupAtlasRect 的普通网格与横向动画优先用它
- [Phase 04.1]: 04.1-35: 组件侧回归用「只收录第 0 行、图片两行」的专用夹具，既有 64px 32px 断言保留，作为旧宿主不填 rows 时行为不变的证据
- [Phase 04.1]: 数字键焦点链路：面板根 tabIndex={-1} + pointerdown 落焦点，控件落点让路；数字键实现仍只有 MapPanelView.handlePanelKeyDown 一处（U-26）
- [Phase 04.1]: ownsKeyboardFocus 的 [tabindex] 选择器必须排除 tabindex="-1"，否则面板根自己会让每次点击都判成「落点自带焦点」（U-26）
- [Phase 04.1]: 「显示帧数」默认值单源化为 MAP_SHOW_FRAME_COUNT_DEFAULT = true，面板初始值 / 视图回退 / 测试三处同读（U-27）
- [Phase 04.1]: 04.1-37: MAP_BIG_MAP_AUTOTILE_CELL = 4，每格小于它时自动元件只画整格裁切（四块各不足 2px 看不出、图元数翻四倍），contain 不受影响
- [Phase 04.1]: 04.1-37: 大地图缩略复用既有 IMapRenderCell / IMapAutotileQuarters，新增纯函数 buildThumbnailCells 调 createRenderCell，不新增接口、不改 IMapRenderModel
- [Phase 04.1]: 04.1-37: 裁切纹理按「图片路径 + 裁切矩形」共享，不按格子 key；缩略只在 stale 时重建，不跟动画时钟
- [Phase 04.1]: 大地图缩略允许放大用显式开关（resolveTileDest allowUpscale 默认 false），普通模式继续只缩不放，保住 D-57 共用逐格逻辑。
- [Phase 04.1]: 通行度叠加层先铺纯黑 0.7 整块视口蒙版再画箭头；箭头头部常量 8/3.5，32×32 实际头长受全长一半夹取为 7.5px，四向仍不重叠。
- [Phase 04.1]: 面板根只压自身 outline（:focus / :focus-visible），不写全局 *:focus，真实控件 :focus-visible 保留。
- [Phase 04.1]: 04.1-39: 「地图区比例」容器由固定 160px 改为 min-width: 208px（标签 60 + 双 4px 间隙 + 轨道 96 + 百分比 38 = 202，留余量）；轨道 flex: 0 0 96px、标签与百分比 flex: 0 0 auto，不再被压窄（U-35）
- [Phase 04.1]: 04.1-39: 换行只挂第二行的独立类 .emap-toolbar-edit-row（flex-wrap: wrap / overflow: visible / height: auto），.emap-toolbar 改 min-height: 64px + height: auto；基类 .emap-toolbar-row 与第一行零改动
- [Phase 04.1]: 04.1-39: U-35 的宽度只用静态读 CSS + DOM 类名断言钉住，不用 getBoundingClientRect / getComputedStyle / snapshot；真实像素观感由 04.1-31 人工验收
- [Phase 04.1]: 04.1-40（U-35）：遮挡用标签右间距解决——.emap-zoom-label 加 margin-right: 6px，连同容器 4px 间隙共 10px，与 U-22 不透明度滑块同口径；轨道 96px / 百分比 38px / 容器 208px / 缩放范围与松手才发布全部不动
- [Phase 04.1]: 04.1-31：阶段收口只写文档、不改业务代码——12 条机器门禁结论与 U-01…U-35 判据结论落在 `04.1-31-SUMMARY.md`，同步 ROADMAP / STATE 三份文件
- [Phase 04.1]: 04.1-31：U-33 / U-34 只记「用户口头确认」——仓库内没有这两条的正文、截图或复现步骤，宁可写得少也不虚构证据
- [Phase 04.1]: 04.1-31：`04.1-16` / `04.1-24` 不做假 SUMMARY、不声称通过；ROADMAP 打勾并注明「superseded by 04.1-31；其人工判据已被取代」，两份 PLAN 的 frontmatter 无 `status` 字段故未改动
- [Phase 04.1]: 04.1-31：阶段计数按「计划关闭」记 40/40（38 已执行 + 2 被取代），不按磁盘 SUMMARY 数量记 38/40——后者会把两个作废计划算成欠账，补假 SUMMARY 迎合工具才是错的
- [Phase 04.1]: 04.1-31：新建地图 / 新增图层 / 地图属性三条流程与 alias / zIndex 两项搁置单列「未验收」一节，不计入 35 条判据，也不得被后续阶段当成已完成
- [Phase 04.1]: 04.1-31：Phase 04.1 收口为 Complete（2026-10-27）；下一步 Phase 5（代码编辑），Phase 4 本身仍是 16/17（`04-14` 未执行）
- [Phase 04.2]: 04.2-02: 变化流只挂在 IEditorFileSystem.watch? 一条注入路径上，不引入独立 IEditorFileWatcher
- [Phase 04.2]: 04.2-02: onBeforeClose / onUpdateResource 一字不改；新增成员一律 optional，接口波次零行为改动
- [Phase 04.2]: 04.2-03: 契约波次只写 types.ts 与桶、零组件零逻辑；1050 例既有测试与两条 typecheck 是唯一验收面
- [Phase 04.2]: 04.2-03: ITableEdit 用单接口 kind/key/value/anchorKey/name/config（非对象联合），config 复用 ITableRowNode['config']；三个面板的 *PendingConflict 都是「路径或分类 id + 外部原文」的只读字段
- [Phase 04.2]: 04.2-03: 图块地址两张表键空间分离——IMapImageSources 用图片路径、IMapTileGroupUrls 用 group.id，禁止互相查表；IMapImageSourceStore.version 用 readonly 成员而非 getter
- [Phase 04.2]: 04.2-04: 关闭三态只认 PanelCloseChoice 三个枚举值，未知值与 onRequestClose 抛错一律按取消处理；Discard 先投递 IEditorPanel.onDiscard 再以 skipFlush 释放，使 IEditorPanel.dispose 的兜底保存成为空操作
- [Phase 04.2]: 04.2-04: 切出投递提前到 notify 之前，抽出私有 ShellSystem.enqueueDeparture 供 activateTab / openBlankTab / openPanelInTab 共用，目标实例未变即返回，保证一次活动变化只切出一次
- [Phase 04.2]: IShellSystem.activateTab 返回 void -> Promise<void>，把切标签声明成可等待的保存点；不新增 onBeforeSwitchOut 一类的第二个保存钩子
- [Phase 04.2]: ShellSystem.activateTab 只加 async 与 Promise<void>，方法体与调用点一字不改；B1 的「先 await 切出保存再通知」时序留给 04.2-04.1
- [Phase 04.2]: 04.2-04.1: ShellSystem.activateTab 改为「先 await 旧面板 onSwitchOut 结算 → 再改 activeTabId / notify() / 投递切入」（B1）；保存期间旧组件保持挂载，面板可从组件 ref 取草稿
- [Phase 04.2]: 04.2-04.1: 新增私有 ShellSystem.departActiveInstance 作为三条活动变化入口共用的可等待保存前缀；判定在做链节点执行时才读 lastActiveInstanceId、先清记录再切出，因此并发切换串行且同一面板不重复保存
- [Phase 04.2]: 04.2-04.1: ShellSystem.enqueueDeparture 删除；openBlankTab 仍同步返回 id（有挂载面板时只先 notify 列表），openPanelInTab 在改 activeTabId 前 await 保存，closeTab 的「先激活」补成 await activateTab，关闭三态与 skipFlush 一字不改
- [Phase 04.2]: 读目录回调镜像进 ref，不进 effect 依赖：避免调用方内联函数导致反复重读，同时每次读目录都用最新回调
- [Phase 04.2]: 行用 .efb-row-line 包一层：按钮本身带 efb-row 与目录/文件修饰类，动作槽放行内，避免按钮嵌套按钮
- [Phase 04.2]: 重试进载入态、手动重载保留旧行：两处共用同一重读入口，但重试先清空失败态并显示载入
- [Phase 04.2]: 地图画布只收图片路径键地址表；两张地址表各按自己的键查，禁止互相查表
- [Phase 04.2]: 地图面板类型只信宿主注入的同步路径解析，未注入即不认领，不内置目录约定
- [Phase 04.2]: 04.2-16: canOpen 只认领分类的清单/schema/默认值文件与分类目录下的文件，其它路径返回 false
- [Phase 04.2]: 04.2-16: createOpenParam 的 assetName 取路径最后一段经 resolveAssetName 处理，必须与素材条目 name 一致（无 extension 分类保留后缀）
- [Phase 04.2]: 04.2-16: mime/fontFamily 由 AssetPanelView 组合层算好；容器组件收条目闭包、叶子组件收零参闭包，路径止步于组合层
- [Phase 04.2]: 04.2-05: change-stream paths are validated at the resource layer entry (empty/absolute/drive/backslash/dot segments rejected) before touching the index
- [Phase 04.2]: 04.2-05: resource layer calls only IResourceSystemHooks.onResourceChange; manual updateResource keeps the old pre-read onUpdateResource path
- [Phase 04.2]: 打开态过滤用 isTableOpenablePath（含 schema），删除态继续用 isTableDataPath（排除 schema）
- [Phase 04.2]: TableCreateForm 自持当前目录与子条目（loadChildren），保住新建时的可选目标目录
- [Phase 04.2]: TablePanel.loadPickerChildren 构造期绑定一次；失败写 pickerError 后重新抛出，浏览器进入带重试的错误态
- [Phase 04.2]: 两个共享弹窗只做展示与回调：不判断脏、不调保存、不读资源
- [Phase 04.2]: 冲突弹窗 keyboard=false 且无主按钮，必须显式点选；关闭弹窗 Esc 等同取消，保存中忽略 Esc
- [Phase 04.2]: test id 挂在弹窗正文容器（antd ModalProps 不声明 data-*），名称照 UI-SPEC 逐字一致
- [Phase 04.2]: Explorer candidates require both canOpen and createOpenParam; select/cancel clear pendingPath and candidateTypeIds together
- [Phase 04.2]: 表格每栏的草稿归组件：`EditableTable` 自算行树、用 `contentVersion` 重置草稿、脏标记镜像进 `dirtyRef`；面板只按下发的文档版本决定是否重置
- [Phase 04.2]: `TablePanel.currentDocument` 取数改为「组件脏则读 ref → 面板草稿副本 → 面板基线」：组件干净时它的内容就是面板上次发布的基线，面板侧（兼容薄壳 / 撤销）刚算出的新值必须优先，否则保存会写回旧内容
- [Phase 04.2]: 图块图片地址的生命周期留在面板：组件只读面板发布的两张地址表，重试按钮真的重读字节
- [Phase 04.2]: 同一张图块图片内容没变就复用旧地址，变了才换新的并回收旧的；关闭面板时统一回收
- [Phase 04.2]: 地图关闭改走三态弹窗：保存失败留在弹窗、选不保存关闭时只清内存状态不写盘
- [Phase 04.2]: 04.2-17: 素材清单用 baselineText 识别自身写入回声；字节变化只递增 byteVersion，不重读清单、不登记撤销 — D-15 / D-16 / D-36 要求回声与外部变化可区分，字节事件风暴不能触发清单重建
- [Phase 04.2]: 04.2-17: 素材关闭三态由面板持有 promise 与 closeDialog 状态；onDiscard 只清脏、不写盘 — D-08 / D-09 / D-10：保存与丢弃的副作用只能由面板决定，弹窗只回报选择
- [Phase 04.2]: 04.2-10: 每栏基线只在 loadPrimary（载入成功）与 saveDocument（写盘成功）两处更新；confirmCommentStrip 改走 loadPrimary，避免第三处基线写入
- [Phase 04.2]: 04.2-10: 短窗口合并用「基线 / 当前 pendingConflict 内容相等即跳过」实现，不引入定时器；并发重复事件在读取后也只落地一次
- [Phase 04.2]: 04.2-10: 冲突弹窗由 TablePanelView 根经面板级 conflictStore 只挂一处；栏级 pendingConflict 只做记录与排队，非活动面板重新切入时由订阅源恢复 — 执行器要求，PLAN 文本原为逐栏挂载
- [Phase 04.2]: 04.2-10: 删除事件提示「外部文件已被删除」，读取失败固定提示「读取外部改动失败，已保留你的改动」；两者都不替换内容、不弹冲突框
- [Phase 04.2]: 表格关闭弹窗状态只放面板级 closeDialogStore，ITablePanelViewState 不加 closeDialog* 字段，保证整块面板只有一份弹窗
- [Phase 04.2]: 关闭的保存由 TablePanel.onRequestClose 自己做，普通切走仍走 TablePanel.onSwitchOut，不新增第二个保存钩子
- [Phase 04.2]: 开发宿主变化事件延后到下一宏任务投递，避免面板把编辑器自写误判成外部改动
- [Phase 04.2]: resolveMapPath 做成同步纯路径判定，不查异步地图清单
- [Phase 04.2]: 04.2-19: 表格工具栏脏状态取「组件草稿脏 或 面板侧未保存」（`ITableEditableProps.unsaved`）：撤销 / 代码编辑器写回后保存按钮可用且能落盘，保存成功后两个来源同时变干净、按钮回到禁用
- [Phase 04.2]: 04.2-19: `MapPanel.addLayer` 先 `saveMapData` 写盘再把带用户层名的文档设为内存，宿主自写回声因内存与宿主一致而只更新基线、不重载也不改当前层；两条地图关闭用例改走三态弹窗
- [Phase 04.2]: 04.2-20: 面包屑分隔符只在段与段之间渲染——根段自带 `/`，第一个目录段前不再补，`demo` 由 `/ /demo` 变回 `/demo`；只改这一处条件，不动切分 / 导航 / test id / CSS
- [Phase 04.2]: 04.2-20: 面包屑回归断言同时钉 `.efb-crumbs` 文本精确值（`/demo`、`/content/map`）与 `.efb-crumb-sep` 数量（0、1），能同时抓住多一个与漏一个
- [Phase 04.4-01]: MapRailPanel 不单独建组件；折叠面板由 MapRail 内部的 div.emap-rail-panel 与 content 槽位承担
- [Phase 04.4-01]: 用户 2026-11-04 无条件确认 INTERFACE-NAME.md 全部名称与 F1–F10 + 十二条接口层取舍，无任何改名或改取舍
- [Phase 04.4]: 04.4-03: 地图列表是独立保存域，只排序时只写清单，saveMapData 为 0 次、不置脏、不进撤销栈
- [Phase 04.4]: 04.4-03: 删除非当前地图不改当前文档、不打开相邻地图；只有删除当前地图才清内存并切相邻
- [Phase 04.4]: 04.4-03: pendingMapList 存在时 openMap 不写 error，列表写回失败后的错误与重试在换图后仍保留
- [Phase 04.4]: 04.4-04: parseRailPage 按计划返回 MapRailPage | undefined，由 normalizeRailPreferences 统一回退属性页
- [Phase 04.4]: 04.4-04: 本次会话生效页与 this.railPreferences.page 分离，属性能力缺失只影响视图、不改写文件
- [Phase 04.4]: 04.4-04: 侧栏偏好使用独立 railToken；MapPanel.setRailWidth 只预览，MapPanel.saveRailPreferences 是唯一写盘点
- [Phase 04.4]: 侧栏可用宽度改为量 .emap-columns 后减 railWidth + 1；折叠或窄布局不减，仍只由 resolveMapLayout 计算
- [Phase 04.4]: MapPanel.openPropertiesPage 以 NoTarget 为唯一触发条件，在 openMap / createMap / initialize / setRailPage(Properties) 四处按需读取，保证只读一次
- [Phase 04.4]: MapRail 不渲染页头，页头由每个页面根提供；折叠用条件挂载并把焦点归还当前页入口
- [Phase 04.4]: 04.4-07: K-01 的 H1 未复现——31 档全部 clientWidth === scrollWidth（DPR 1 / 1.25 / 1.5 / 2），取整只作为防御性收敛，不宣称修好已复现的缺陷
- [Phase 04.4]: 04.4-07: 取整只落 DOM 滚动盒与占位层，resolveMapLayout 与画布本体保持精确小数
- [Phase 04.4]: 04.4-07: 真裁切来自左侧栏 40px 图标条漏算（含 1px 边框即用户看到的 41px），由 quick task 261105-m2x（4e66c1c）在计划外修复
- [Phase 04.4]: 04.4-07: 非 overlay 滚动条占用容器空间、画布放不下时出现滚动条均为预期行为，用户确认保持现状、不计缺陷
- [Phase 04.4]: 04.4-07: 收起侧栏后图标条仍高亮当前页（is-current + aria-current）属 Plan 05 的范围外缺陷，转交后续独立小修
- [Phase 04.4]: 地图页行改名提交返回 boolean，行内错误文案由行组件按 nameTestId 选择地图版或图层版固定串
- [Phase 04.4]: 开始改名时若已有 editingId 就拒绝切换；失焦提交失败把焦点还给输入框
- [Phase 04.4]: 拖拽状态放在页面（from / insert / insertTop / cancelled），拖出列表在 pointermove 与 pointerup 都判定取消
- [Phase 04.4]: 04.4-08: 图层页顺序完全等于文档数组顺序（底层在前），与工具栏切换条同序，不反转、不按名字排序
- [Phase 04.4]: 04.4-08: 图层页复用 MapListRow 换前缀；删除禁用唯一判据是 canRemoveLayer(document)；排序回调传下标、面板按 from 取图层再 moveLayer
- [Phase 04.4]: 04.4-08: 工具栏选择器选项与选中值都显示 title + floorId，搜索同时匹配两者；canAddLayer 退役后新增图层只看是否已打开地图
- [Phase 04.4.1]: 04.4.1 命名登记状态写死为 已确认（2026-11-05，对话确认），8 个新增名字来源记为用户对话确认
- [Phase 04.4.1]: 本登记取代 04.3 D-31 中地图编辑器声明复用标签这一半；素材管理器的 reuseTab 保持不变
- [Phase 04.4.1]: 04.4.1-01 只登记名字与删除项，packages/** 零改动
- [Phase 04.4.1]: 04.4.1-02: 地图面板类型删掉 reuseTab，多开数量由用户点击决定，不设上限
- [Phase 04.4.1]: 04.4.1-02: 同名跳转只在 MapPanel.openMap 顶部做一次，资源管理器 / 列表点行 / 删除后开相邻图共用同一守卫
- [Phase 04.4.1]: 04.4.1-02: 守卫命中时只 return，不改 targetMapId / document、不保存、不发布状态
- [Phase 04.4.1]: 图层显示名映射固定内置，只做字符串查表；未命中与空串原样返回
- [Phase 04.4.1]: MapListRow.displayTitle 只参与渲染，改名草稿与提交继续用 title，防止中文写进别名
- [Phase 04.4.1]: 改名输入框 flex 基准用 0，错误块继续 flex 1 0 100% 独占第二行
- [Phase 04.4.1]: 新建地图默认把别名 event 的那层标为事件层并写 extra.eventLayerAlias；这是 D-05 唯一允许的默认，其它路径不得从别名或层位置推断事件层
- [Phase 04.4.1]: 宿主建默认五层时每层新建独立数组，别名清单只从 MAP_DEFAULT_LAYER_ALIASES 取；自建层默认名由 MAP_CUSTOM_LAYER_ALIAS_PREFIX 加层数 + 1 拼成
- [Phase 04.4.1]: 事件层切换复用 MapUndoType.Layers 与 IMapLayersUndoData，当前层前后不变，不新增撤销类型
- [Phase 04.4.1]: 读路径只认 extra.eventLayerAlias：重复别名只保留第一个，缺失或匹配不上时不推断事件层
- [Phase 04.4.1]: 写路径按带标记图层的保存后别名写入，没有事件层时删键并保留其它 extra 键
- [Phase 04.4.1]: 04.4.1-07: 本批 A–H 全部名字按 2026-11-06 用户对话确认为已确认，登记表是 08–13 的唯一名字来源；批量新建按钮定在「新建地图」右侧
- [Phase 04.4.1]: 地图标题唯一真源是地图文件顶层 title；缺 title 读取报错，不再用 id 兜底
- [Phase 04.4.1]: .list.jsonc 只存 id 字符串数组；标题逐张读文件，缺失文件进 missingIds 并在列表显示报告
- [Phase 04.4.1]: 列表改名与属性页改名都改写地图文件 title；失败回滚内存并写提示行
- [Phase 04.4.1]: 04.4.1-12: 事件层按钮改为文字「事件层」，选中态蓝底、未选中白底描边；可访问名与 aria-pressed 保持不变 — 小旗图标没有文字，作者不知道它代表设为事件层；文字按钮与选中蓝底让动作与状态都不需要猜
- [Phase 04.4.1]: 04.4.1-09: 地图 id 的唯一校验入口是 validateMapId（空 / 点开头 / 字符集 / 长度 / 忽略大小写冲突），弹窗、面板、宿主三层复用同一口径
- [Phase 04.4.1]: 04.4.1-09: 删除宿主自动编号 createMapId；冲突比较忽略大小写，但写进文件名与文件内容的 id 始终保留作者输入的原大小写
- [Phase 04.4.1]: 04.4.1-09: 默认 MT0 只是预填值；与现有 id 冲突时照常报错，不自动改成下一个可用编号，作者必须手动改
- [Phase 04.4.1]: 04.4.1-10: IMapBatchCreateOutcome 直接作为弹窗 partial prop，不另造同义类型
- [Phase 04.4.1]: 04.4.1-10: 视图状态新增 dialogPartial，与 dialogError 并列并在开关弹窗时清空
- [Phase 04.4.1]: 04.4.1-10: 宿主对展开后的每个 id 再跑 validateMapId，把字符集 / 长度 / 点开头挡在写盘前
- [Phase 04.4.1]: 04.4.1-10: 标题模板允许不含 ${i}；id 模板不含 ${i} 时弹窗与面板两层都拒绝
- [Phase 04.4.1]: 04.4.1-10: createNewRecord 接收整批共用的格宽格高，缺省仍是 32，单张新建行为不变
- [Phase 04.4.1]: 04.4.1-10: MapListPage 与视图的批量入口 props 设为可选，既有直接渲染用例无需补参数
- [Phase 04.4.1]: 04.4.1-11: 棋盘格收成渲染模型里的 background 矩形，画布一次铺完；颜色由方块坐标奇偶决定
- [Phase 04.4.1]: 04.4.1-11: 空白格 opacity 恒为 1，有图 / 缺图格才取图层不透明度；隐藏更低层是跳过更低层而不是 alpha 0
- [Phase 04.4.1]: IMapDefaultSize 四个成员写成可选 readonly，用 ?? 逐字段回落，支持只配一部分
- [Phase 04.4.1]: 单张新建弹窗只预填宽高，格尺寸由宿主写盘时套用；批量弹窗四个值都可编辑
- [Phase 04.4.1]: 04.4.1-16: 按钮禁选规则只写 editor-impl 的 global.css，入口仅做包根副作用导入 — antd 弹窗 portal 到 body，必须文档级选择器；两套宿主共用同一份文件，避免规则体分裂
- [Phase 04.4.1]: 04.4.1-18: 13 只补 `status: superseded` 与顶部取代说明，不改正文别处、不删除文件；旧 A–H 清单保留原文，但不再作为验收依据
- [Phase 04.4.1]: 04.4.1-18: 人工验收清单在用户回复前只写操作与预期；用户回复「pass」后结论列统一记为「通过（用户回复「pass」）」，不逐行编造观察细节
- [Phase 06]: IEventPanelViewState 同时携带正文 status 与独立的 listStatus，打开事件不把左列表翻成加载态
- [Phase 06]: IEventSetPort.write / create 都是单参 record，id 在 record 上，签名在 Plan 02 一次定稿
- [Phase 06]: IEventPanelViewProps 必填 store / onSave / onOpenEvent / onParamChange / onSelectRow，其余 26 个回调全部可选；后续计划只消费不回改 types.ts
- [Phase 06]: 06-03: normalizeNeutralEvent throws readable Error; parseNeutralEvent catches and returns ok:false
- [Phase 06]: 06-03: nested params/bodies/values keys sorted alphabetically because normalize has no schema input
- [Phase 06]: 06-03: path segments index body children concatenated in declaration order, keeping numeric paths unique across then/else
- [Phase 06]: 06-03: insertEventBlock is positional (blocks,node,parentPath,bodyId,index); null bodyId falls back to first body
- [Phase 06]: 06-03: moveEventBlock derives destination from flattened index/depth and returns the original array for invalid/no-op moves
- [Phase 06]: registerPack rejects a repeated pack id; replacePack is the only in-place override path
- [Phase 06]: replacePack validates before removing the previous pack, so failed replacements never mutate state
- [Phase 06]: Registry default-value checking reuses validateEventParamValue from the model layer
- [Phase 06]: Block packs are capped by EVENT_MAX_BLOCKS as the denial-of-service mitigation
- [Phase 06]: createBuiltinEventPack returns fresh objects and arrays on every call; pack id is builtin:event-generic
- [Phase 06]: createEventCatalog is a read-only bare factory: maps { id, trigger } to IEventMeta and derives isInternal from EVENT_INTERNAL_ID_PREFIX; port rejections propagate untouched and data stays opaque.
- [Phase 06]: EventPanel 只经 IEventSetPort / IEventTranslator / IBlockRegistry 工作；undo/redo 暂为空实现，Plan 12 原位替换
- [Phase 06]: openEvent 先 normalizeNeutralEvent 再进模型；保存成功才替换基线，失败保留草稿与脏状态
- [Phase 06]: BlockCodePopover created in Task 1 so BlockParam compiles atomically.
- [Phase 06]: Added optional schemas/events to block row/tree props for nested slots and EventRef.
- [Phase 06]: Event drag legality stays in canDropEventBlock; drag.ts reconstructs root blocks from depth-0 rows
- [Phase 06]: Drag no-op detection uses moveEventBlock array identity so onMoveBlock fires only for real moves
- [Phase 06]: Missing category groups under 其他 (PLAN/UI-SPEC over types.ts comment)
- [Phase 06]: BodyEnd picks first empty body else last body; row-tail + only when all bodies have children
- [Phase 06]: ValueSlot insertion replaces the slot with a Blocks array and selects the owning row
- [Phase 06]: 06-10: EventPanel.save returns boolean so switch/close triads stop on failed save; trigger catalog published right after publishSchemas so the toolbar degrades even when the list read fails
- [Phase 06]: 06-11: 中立文本只走 serializeNeutralEvent / parseNeutralEvent，真实格式只走 IEventTranslator.toReal，绝不反向解析（D-02）
- [Phase 06]: 06-11: 未应用文本草稿计入 isDirty，保存 / 切换 / 关闭前统一先应用，避免文本改动被静默丢弃
- [Phase 06]: 06-11: 复制只经注入 ICopyCapability；无能力时不传回调、按钮禁用，不回退 navigator
- [Phase 06]: 撤销只经 IEditorPanelContext.addUndoContext，不新增第二套历史栈
- [Phase 06]: 每次可逆编辑登记整棵中立树 before/after 快照，一次提交一条撤销
- [Phase 06]: 切换/新建/删除事件登记 barrier: true，保存不登记；每条记录带 eventId 守卫且跨事件跳过
- [Phase 06]: event.css 选中态用 aria-selected/aria-current 驱动，不新增类名
- [Phase 06]: 开发宿主复制能力用 navigator.clipboard 且只在 editor-dev；editor-impl 只调注入接口
- [Phase 06]: 06-14: 阶段收口以机器证据（12 条门禁 exit code + 文件/用例数）与人工判据（VALIDATION 矩阵 ↔ UAT 三条）双轨签核
- [Phase 06]: 06-14: implExports.js 保持已知红且不作阶段门禁（缺 Phase 2 的 subpathStatus.json、多出 ./explorer 与 ./event、./shell 目标不存在、react/antd 双副本）
- [Phase 06]: EventBlockPath 值槽段用 # 前缀，值槽 id 按 %→%25、#→%23、.→%2E 转义
- [Phase 06]: 移动目标先按节点身份定位（移除源之后），身份失效时用祖先路径兜底并先校验路径存在
- [Phase 06]: 06-17: 值槽路径段对 % / # / . 分别转义为 %25 / %23 / %2E；解码只接受这三种序列，其它 % 序列返回 null
- [Phase 06]: 06-17: 压平把 body 子块排在结构化值槽子块之前，值槽行使用绝对路径
- [Phase 06]: 06-17: 拖拽落点落在非空值槽区间时判为非法且移动为空操作；从值槽把子块移到根或 body 仍合法
- [Phase 06]: Value-slot rows are rendered only by the main BlockTree; BlockRow returns null for non-empty Blocks slots
- [Phase 06]: Panel selection is remapped by node identity after insert and move (IN-05, WR-07)
- [Phase 06]: 内部事件只按 EVENT_INTERNAL_ID_PREFIX 判定，不新增字段。
- [Phase 06]: applyTextDraftCore 返回私有 ITextApplyResult，使应用路径能保留触发器守卫提示。
- [Phase 06]: 06-20: resolveEventInsertAnchor 优先使用锚点携带的 bodyId / slotId（先校验存在于目标节点），缺失才回退首个空 body / 空槽；值槽子块的 AfterRow 锚点返回同一槽，搜索插入不再静默无操作（WR-03）。
- [Phase 06]: save disable reports the illegal neutral text draft before the no-dirty reason; textError alone drives it
- [Phase 06]: 入口判空内联在三个注册表公开方法里，不新增未登记的内部函数名
- [Phase 06]: JSON 参数确认走可选 parse：成功才写模型并关闭弹层，失败只落在本地错误状态
- [Phase 06.1]: 用户 2026-11-17 回复「可以执行」：06.1-UI-SPEC 的 Q-1…Q-7 七条结论与 06.1-INTERFACE-NAME 的全部命名按原文通过，删除 BlockRow / IBlockRowProps 并新增 IBlockTreeProps 六个可选成员
- [Phase 06.1]: Plan 06.1-02 只声明类型与常量、不实现行为；BlockParamKind.Color / MultiSelect 与 EVENT_INDENT_STEP 16→24 分别留给 Plan 07 / Plan 05
- [Phase 06.1]: EVENT_PARAM_DEFAULT_WIDTH 采用 [BlockParamKind.X] 计算键 + Object.freeze；jsDoc 同列十键，因计划静态校验要求 BlockParamKind.X: 字面形式
- [Phase 06.1]: 06.1-03: 视觉行模型按「schema 顺序 + 行身份」消费压平行：body 子块先于值槽子块，每个 body（含空 body）都产出自己的插入槽
- [Phase 06.1]: 06.1-03: 未注册类型的块按叶子处理，并整段跳过它的子树，避免子行被当成兄弟行
- [Phase 06.1]: BlockBody 改为接收 children（不导入块组件）：coreBoundaries 的 no-circular 门禁不允许 BlockBody 与 BlockNode 互相导入，递归只在 BlockNode 内发生一次
- [Phase 06.1]: 插入行复用旧 test id（event-block-add-child-{path}-{bodyId} / event-block-slot-root），把搜索用例的改动压到最小
- [Phase 06.1]: 06.1-05: readRuleBody 只命中选择器后紧跟 { 的规则，保留 .eevent-block-row 作前缀干扰项；新增 .eevent-block* 规则统一追加在旧段之后
- [Phase 06.1]: 06.1-05: hover / focus-visible / aria-selected 三条交互态等价迁移到 .eevent-block，不新增类名；子块横线由 body 标签行与子块自身 border-top 提供
- [Phase 06.1]: 指针拖拽落点改为显式槽位（parentPath/bodyId/index/depth），第二个空 body else 因此可达
- [Phase 06.1]: 槽位矩形与 pointerY 统一用容器内容坐标，插入线复用同一数值；滚动后不偏一个滚动量
- [Phase 06.1]: 06.1-07: 参数宽度只来自 schema 配置或 EVENT_PARAM_DEFAULT_WIDTH，并夹在 40..600，组件不接受 CSS 百分比 / fit-content
- [Phase 06.1]: 06.1-07: resolveColorParamValue 从 BlockParam.tsx 导出，只为让颜色写回成为确定性单测（其余私有助手不外露）；react-refresh 因此给出一条 only-export-components 警告
- [Phase 06.1]: 06.1-07: blockSearch.test.tsx 的文本参数用例一并改为常显输入框——计划只预期 blockTree 会破，但 src/event 全量验收要求它同步迁移
- [Phase 06.1]: 两个弹层锚点保留成两条独立规则而不是合并选择器：readRuleBody 只认「选择器紧跟 {」，合并后 .eevent-code-anchor 后面是逗号，计划要求的新断言会读到空串
- [Phase 06.1]: 值槽手写代码用只读 input 复用 .eevent-param-input，替代原 chip 按钮：既满足双击编辑、单击不打开，也让值槽首次有与参数区一致的输入框外观，且不新增 CSS 类名
- [Phase 06.1]: Plan 06.1-10: BlockNode 值槽三元改成 if / return——Prettier 与 @stylistic/multiline-ternary(always-multiline) 在 JSX 分支上互相循环修复，纯改换行拿不到 0 error
- [Phase 06.1]: Plan 06.1-10: 让位位移只在 BlockTree 前序遍历算一次并按路径下发，祖先已平移时子孙记 0，父块与子行不再各让一次
- [Phase 06.1]: Plan 06.1-10: 根 pnpm test / typecheck 仍有三个既有红包（React 锁文件版本不一致、遗留 @motajs/editor 自 02.1 不编译），06.1-VALIDATION 保持 draft / nyquist false，不提前置绿
- [Phase 06.1]: Q-5 两列并排作废：改为单一侧栏（40px 活动栏 + 220px 视图区），事件列表与积木调色板互斥切换
- [Phase 06.1]: D-11 复用让位动画作废：拖拽只留插入线、被拖行 40% 透明、贴边自动滚动，相邻行不位移
- [Phase 06.1]: 块内顺序改由 schema 有序清单 layout 决定，缺省回退旧顺序，既有 pack 零改动
- [Phase 06.1]: 取色器只保留 Hex / RGB 并禁用透明度；写回仍是十六进制字符串
- [Phase 06.1]: CodeChip / TextParam 合并为 EditTextChip，Text 与 Code 共用一个控件
- [Phase 06.1]: 外部侧栏不受积木视图限制：renderSidebar 一旦提供就始终渲染，只有内置调色板跟随 viewMode === Blocks，否则切到中立 / 真实格式时事件列表会消失
- [Phase 06.1]: EventList 页头类名改为 eevent-list-header / eevent-list-title：Task 2 自动门禁禁止 EventList 内出现 eevent-side 子串
- [Phase 06.1]: paramRows 退役为 flow：参数行 / 子事件 / 值槽从此只由一份有序清单编译，渲染层不再有第二套顺序规则
- [Phase 06.1]: layout 漏列既有项也算坏包（block.incomplete-layout）：只靠渲染兜底会让第三方 pack 的漏项在界面上消失却还能静默保存
- [Phase 06.1]: resolveBlockFlow 对取不到的 body / 值槽 / 参数跳过而不抛错：布局数据是 pack 提供的不可信结构，坏引用不该炸掉整棵树
- [Phase 06.1]: 本计划只在 BlockNode 做编译级迁移：参数格从 flow 读，值槽仍走原区域，搬运值槽进参数行留给 Plan 14
- [Phase 06.1]: 同 id 重开复用既有三态弹窗，干净时直接返回：用户要的是不丢未保存内容，不是每次点击都重读
- [Phase 06.1]: 撤销屏障触发条件从「切换事件」放宽为「替换已有树」，让同 id 重读也留下边界，旧树无法被撤销复原
- [Phase 06.1]: 06.1-14: 表头只装首个子事件之前的参数 / 值槽行，其余进 .eevent-block-flow——D-02 与 D-08 由切分点结构保证，不靠测量
- [Phase 06.1]: 06.1-15: 让位动画整段删除而不是改为 0 位移：measureRowHeights / resolveShift / rowIndex 索引链从此不存在于拖动路径
- [Phase 06.1]: 06.1-15: slotRects 的 block-row 遍历保留（它产出「插到某块之前」的落点），只把行号索引换成路径→视觉块查找表
- [Phase 06.1]: 删除区只判「指针横坐标严格小于树容器左边界」，且取消优先于删除；删除复用既有 onDeleteBlock
- [Phase 06.1]: resolveEventSlotDropTarget 保持 Y-only，调色板侧的横坐标过滤全部留在调用方
- [Phase 06.1]: 手势守卫放在 EventEditorView 内两个私有 ref（draggedInGestureRef / suppressPickRef）：不加 props、不动 types.ts、不在 EventPanel 侧去重
- [Phase 06.1]: 布防写在 pointerup 的所有提前返回之前，取消（Escape / pointercancel）同时清掉两个标记——保证「吞一次就结束」且一次取消不会吞掉下一次真实点击
- [Phase 06.1]: 颜色格式用两档 Segmented + 受控 format，disabledFormat 只负责挡住 antd 自带的 HSB 切换器；切换只改显示不写模型
- [Phase 06.1]: Text 与 Code 共用 EditTextChip；弹层确认始终写一次，只有 inline 提交做「与上次相同不写」的去重
- [Phase 06.1]: 06.1-21: 第三轮命名与契约批次经用户「可以执行」全部通过——30 项新名字、6 项 .eevent-chip* 退役、三处契约改写，无改名 / 无数值变更 / 无保留旧结论
- [Phase 06.1]: 06.1-21: 侧栏视图区宽度默认 220、范围 180–480、键盘 ±8、不持久化；夹取只在 JS，CSS 不写 min/max
- [Phase 06.1]: 06.1-21: 删除带 = 树容器左边界减 EVENT_DELETE_ZONE_MARGIN(24) 的整高竖带，带内删除优先、带外取消优先；叠加层留白与命中判定共用同一 24px
- [Phase 06.1]: 06.1-21: 分组标题字号 24→20，字号白名单收敛为 12/13/14/16/20；分类底色只作用于调色板、不参与块 tone
- [Phase 06.1]: 06.1-21: 含子块删除先弹受控 antd Modal 二次确认，取消不产生撤销项；旧 Plan 16 契约只加 superseded 注记、原文保留
- [Phase 06.1]: 06.1-22：侧栏宽度是 EventPanelView 的本地 useState，不进面板数据 / 撤销 / 存储；三个新 props 全部可选，缺省 220
- [Phase 06.1]: 06.1-22：拖宽夹取只在 JS（180–480），预览 / 松手 / 键盘三处共用 clampSidebarWidth，CSS 不写 min-width / max-width
- [Phase 06.1]: 06.1-22：手柄不阻止冒泡，pointerup 仍到 .eevent-main；jsdom 无 PointerEvent，用例改用同坐标 MouseEvent 派发 pointerdown / move / up
- [Phase 06.1]: 06.1-23：兜底类名只写在 BlockPalette.tsx，EVENT_PALETTE_GROUP_CLASS 不含兜底键，宿主分类串绝不参与 className 拼接
- [Phase 06.1]: 06.1-23：分类底色与块 tone 解耦，五套色值全部走 --eevent-palette-cat-<key>-bg/-head，主体浅、标题行深
- [Phase 06.1]: 只删值槽里的纯展示装饰标签，花括号、只读输入框、双击弹层与键盘处理全部保留
- [Phase 06.1]: 退役 CSS 族要同步三处：组件节点、规则体、共享焦点环中的那一行选择器，规则体八条选择器两条声明逐字保留
- [Phase 06.1]: 值槽标签不换行写在标签自身（flex: 0 0 auto + white-space: nowrap），不动容器的 min-width: 0
- [Phase 06.1]: 删除带改为树容器左边界减 EVENT_DELETE_ZONE_MARGIN 的整高竖带，带内删除优先、带外取消优先且取消态可恢复
- [Phase 06.1]: 含子块删除在 EventEditorView 的唯一汇合点先弹受控 BlockDeleteDialog，取消不改树、不记撤销，确认只产生一条撤销记录
- [Phase 06.1]: 06.1-26：非法落点干脆不画插入线（渲染条件加 !drag.valid），不改成另一种颜色；松手守卫与调色板外部插入线原样保留
- [Phase 06.1]: 06.1-27：第三轮九条只登记「已实现」，UAT status 保持 testing、九条 gap 保持 failed，等用户复验
- [Phase 06.1]: 06.1-27：分组标题现行预期统一为约 20px；历史 24px 行保留原文并加取代指针，VERIFICATION 计分 43/48、VALIDATION 73 行
- [Phase 06.1]: 4px 纵向内边距只加在 .eevent-block-param-row；多行参数之间 4+4=8px 是明确接受的代价
- [Phase 06.1]: .eevent-value-brace 先登记退役，再删组件 span 与 CSS 规则
- [Phase 06.1]: R-12：事件列表再次点击当前事件一律空操作（不弹三态、不重读、脏状态保留），强制重读只留在 EventPanel.retryLoad
- [Phase 06.1]: R-13：侧栏宽度只由鼠标手柄调整，方向键与焦点环退役（role 与 aria-valuenow/min/max 保留）
- [Phase 06.1]: R-14：删除区 = 调色板视图区右侧让出 24，叠加层从拖拽开始即显示；选项 A——侧栏不在积木列表视图时整条删除区停用
- [Phase 06.1]: 06.1-29：18 个新名字与 7 项退役经用户「可以执行」逐条确认，无改名、无保留旧名；退役状态留待 06.1-33 回填
- [Phase 06.1]: 同 id 普通点击一律空操作，不再看脏状态：用户原话「自己切换自己不应该弹出确认框」（R-12）
- [Phase 06.1]: failed 半边保留：错误态下点列表里的同一事件是唯一不经过重试按钮的出路
- [Phase 06.1]: R-13：侧栏宽度只由鼠标拖动——手柄上的方向键与焦点环退役，role=separator 与 aria-value* 保留
- [Phase 06.1]: 退役键盘入口必须配反向锁（四个键派发后回调 0 次 + 无 tabindex），只删不补将来无人发现
- [Phase 06.1]: R-14 / G-06.1-23：删除区横向基准从树容器左边界搬到积木调色板视图区，活动栏与侧栏其它部分不可删；叠加层从拖拽一开始就显示；侧栏不是积木列表视图时整条停用
- [Phase 06.1]: UAT 第五轮三条只写「代码与回归测试已就绪、用户尚未复验」——没有任何人工复验记录，不写成用户已接受
- [Phase 06.1]: V34 整条转 superseded（同 id 点击的旧三态期望已被 R-12 推翻），替代项 V60；V39 判定不变只加日期注
- [Phase 06.1]: VERIFICATION 分数 47/62：分子 −6（六行转 superseded）+3（V60…V62），分母 59+3；superseded 共 14 条、unverified 仅 V27

### Pending Todos

- **[表格面板] 字符串成员必须手写双引号才能正常生效**（2026-11-09 用户报告，待与后续问题一起处理）
  - 现象：在表格面板里编辑字符串类型的成员时，必须手动输入一对双引号（如 `"abc"`）才能正常工作；预期是直接输入 `abc` 即可。
  - 待确认：具体复现路径（哪个表格 / 哪个字段）、双引号是写进文件还是仅影响解析，尚待用户补充。
  - 归属：表格能力（Phase 2 系列），不是地图面板。
  - 记录方式：先记在这里（STATE 的 Pending Todos 是最容易找到的位置）；正式处理前需要用户确认复现细节并授权规划。
- **[编辑器底层] Ctrl+S 触发浏览器原生保存，而非当前面板保存**（2026-11-18 用户报告，不属于 Phase 06.1）
  - 现象：在编辑器任意面板按 Ctrl+S 会弹出浏览器原生「保存网页」，预期是调用当前面板的保存功能。
  - 归属：编辑器底层（shell / 快捷键层），不是事件编辑器视觉范围；待办文件 `.planning/todos/pending/2026-11-18-ctrl-s-browser-save.md`。
  - 记录方式：先记在这里，正式处理前需要用户授权规划。

### Blockers/Concerns

- 旧 `@motajs/editor` 仍与 mota-js 文件格式深度耦合；`editor-impl` 成为默认实现后，`@motajs/editor` 需改为调用 core/impl 并自行承担引擎适配（对外行为保持不变）。
- 各能力阶段的 schema / 端口设计尚未展开，由对应阶段的 discuss/plan 时确定，本 roadmap 不预设。

### Quick Tasks Completed

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 261105-m2x | 修复左侧栏可用宽度漏算 40px 图标条，导致地图右侧被裁 41px | 2026-11-05 | 4e66c1c | [261105-m2x-40px-41px](./quick/261105-m2x-40px-41px/) |
| 261105-mp6 | 在开发宿主演示数据中新增一张 13×13 地图（`exact13` / 十三格观察图），用于观察地图区比例与滚动条 | 2026-11-05 | 30f4ff1 | [261105-mp6-13x13](./quick/261105-mp6-13x13/) |
| 261105-q63 | 修复收起侧栏后图标条仍高亮当前页导致的误导 | 2026-11-05 | 5c0227d | [261105-q63-rail-highlight](./quick/261105-q63-rail-highlight/) |
| 261105-sqg | 修复 04.4 遗留的 12 条 lint 报错（测试中的 `document` 全局与 `MapToolbar` 多行三元） | 2026-11-05 | e426afa | [261105-sqg-04-4-lint-document-lint-fix](./quick/261105-sqg-04-4-lint-document-lint-fix/) |
| 261105-uf3 | 把 `@motajs/editor-dev` 的 vitest `testTimeout` 提到 15 秒 | 2026-11-05 | 42bfa36 | [261105-uf3-editor-dev-vitest-testtimeout-15-test-ti](./quick/261105-uf3-editor-dev-vitest-testtimeout-15-test-ti/) |

### Roadmap Evolution

- Phase 1 edited: renamed phase 1 to 编辑器外壳 (shell-focused)
- Phase 1.1 inserted after Phase 1: 编辑器开发宿主（最小可运行整合，用于验证 editor-core/editor-impl） (URGENT)
- Phase 02.1 inserted after Phase 2: 资源层重构与表格文件管理 (URGENT)
- Phase 4.1 inserted after Phase 4: 地图渲染与布局重做 (URGENT)
- Phase 04.2 inserted after Phase 4: 面板内容解耦与文件资源管理器（设计重构） (URGENT)
- Phase 04.4 inserted after Phase 04.3: 地图编辑器细节收尾 (URGENT)
- Phase 04.4.1 inserted after Phase 04.4: 地图编辑器 UAT 收尾修复（多开、显示名映射、默认图层、事件层） (URGENT)
- Phase 05.1 inserted after Phase 5: 代码编辑 UAT 修复：片段跳转并选中、主题跟随外壳、开发宿主外部修改入口 (URGENT)
- Phase 06.1 inserted after Phase 6: 事件编辑器视觉重做 (URGENT)

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| *(none)* | | | | |

## Session Continuity

Last session: 2026-11-21T11:43:56.989Z
Stopped at: Completed 06.1-33-PLAN.md（第五轮台账回写完成，等待人工复验）
Resume file: None
Next action: 汇报 06.1-16 完成情况并简报 06.1-17-PLAN.md，等用户批准后执行 Plan 17
