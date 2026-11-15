---
phase: 06-event-editor
plan: 16
subsystem: event-editor
tags: [event-editor, drag-and-drop, regression, cr-01, tree-model]

# Dependency graph
requires:
  - phase: 06-event-editor
    provides: Plan 15 定下的接口契约（tree.ts 内部辅助函数与 canDropEventBlock / moveEventBlock 的对外语义）
provides:
  - 拖拽移动不再丢子树：目标容器按节点身份定位，身份找不回时按祖先路径兜底
  - moveEventBlock 的节点总数守恒兜底：任何定位失败都返回原数组
  - BlockTree 松手 / 键盘重排前的行数守恒校验
affects: [event-editor, 06-17, 06-18]

# Actuals (#2632) — 与计划里的 estimate 同尺度（改动 diff 的 chars/4）
actuals:
  tokens: 3033
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - 按对象身份定位移动目标，身份失效时用祖先路径兜底并先校验路径存在
    - 模型层写入前用节点总数守恒做最后一道闸

key-files:
  created: []
  modified:
    - packages/libs/editor-impl/src/event/model/tree.ts
    - packages/libs/editor-impl/src/event/components/BlockTree.tsx
    - packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts
    - packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx

key-decisions:
  - "目标容器先按对象身份在移除源之后的树里找回；找不回（目标父正好被克隆）才用移除前的祖先路径，且先确认该路径仍存在"
  - "moveEventBlock 最后用节点总数守恒兜底：结果节点数与输入不同就返回原数组，绝不返回少节点的树"
  - "findEventNodePath 只沿 body 子块拼路径（值槽路径语法属 Plan 17），countEventNodes 仍统计值槽子块"

requirements-completed: [EVENT-01]

patterns-established:
  - "身份优先、路径兜底：节点定位以对象引用为准，路径只作兜底并需存在性校验"
  - "模型层自证：写入前用节点守恒校验，不信任视图传来的几何意图"

coverage:
  - id: D1
    description: "向下把根块拖进后一个块的 body 时，被拖子树完整保留，根只剩目标块，节点总数不变"
    requirement: "EVENT-01"
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts#向下缩进到后一个块时不丢子树"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts#向下缩进到后两个块时同样不丢子树"
        status: pass
    human_judgment: false
  - id: D2
    description: "同一 body 内向下重排子块（目标父正好是被克隆的祖先）仍然成功，不会成为合法落点却静默无操作"
    requirement: "EVENT-01"
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts#向下重排子块时目标父是祖先也不丢节点"
        status: pass
    human_judgment: false
  - id: D3
    description: "落点合法性与移动结论一致：合法的插入线一定真的移动，非法的插入线一定不写模型"
    requirement: "EVENT-01"
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts#源在前、目标父在后时落点合法"
        status: pass
    human_judgment: false
  - id: D4
    description: "面板里真实拖动一次后，屏幕上积木的行数与拖动前一致（视图层不再登记丢块的撤销）"
    requirement: "EVENT-01"
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx#拖动进后一个块的 body 后总行数不变"
        status: pass
    human_judgment: false
  - id: D5
    description: "真实浏览器里手工拖动一次，确认被拖块连同子块完整进入目标 body、且只需按一次撤销即可复原"
    verification: []
    human_judgment: true
    rationale: "单元测试用数据桩矩形与 MouseEvent 顶替指针事件，无法覆盖真实指针捕获、滚动位置与视觉插入线；这条属于人工验收。"

duration: 10min
completed: 2026-11-15
status: complete
---

# Phase 06 Plan 16: 拖拽丢块（CR-01）修复 Summary

**向下把积木拖进后一个块时不再丢块：移动目标改为按节点身份定位，身份失效时按祖先路径兜底，最后用节点总数守恒兜底**

## Performance

- **Duration:** 约 10 分钟
- **Started:** 2026-11-15T23:16:00+08:00
- **Completed:** 2026-11-15T23:26:00+08:00
- **Tasks:** 3 / 3
- **Files modified:** 4

## Accomplishments

- **修掉 CR-01 的正体**：向下把根块 A 拖进后一个块 B 的 body 时，旧实现把「移除前算好的目标路径」当唯一定位依据，A 被移除后该路径失效，`insertEventBlock` 直接退回「已删掉 A 的树」，于是 A 连同子树静默消失、还被登记成一次 Move 撤销。现在改为先在移除源之后的树里按**对象身份**找回目标父节点；找不回（目标父正好是被克隆的祖先）才用祖先路径兜底，并先确认该路径仍存在。
- **兜底不再静默失败**：同一 body 内向下重排子块、目标父正好是源节点的祖先时，旧实现有「落点显示合法但松手什么都不发生」的隐患；现在这条路会真的移动。
- **模型层自证**：`moveEventBlock` 返回前比较整棵树的节点总数，与输入不同就返回原数组；代码里不再存在「定位失败仍返回少了节点的树」的分支。
- **视图层第二道闸**：`BlockTree` 在松手和键盘重排上报 `onMoveBlock` 之前，要求 `moved !== blocks` **且** `flattenEventTree(moved).length === props.rows.length`，模型层万一回归也不会登记一条丢块的撤销。
- **回归护栏**：新增五条模型用例（三条修复前先红、两条护栏先绿）+ 一条真实面板拖动用例（行数守恒）。

## Task Commits

每个任务单独提交：

1. **Task 1: 先写五条 CR-01 / 兜底回归用例** - `e8325f64` (test)
2. **Task 2: 目标容器按对象身份定位 + 节点数守恒兜底** - `9ed21e4c` (fix)
3. **Task 3: BlockTree 松手时增加行数守恒兜底并回归拖拽测试** - `7b038292` (fix)

**计划元数据提交**：见本文件所在提交（docs: complete 06-16 plan）。

## Files Created/Modified

- `packages/libs/editor-impl/src/event/model/tree.ts` — 新增 `countEventNodes`（显式栈统计含值槽子块的节点总数）、`findEventNodePath`（按对象身份找回路径）、内部接口 `IEventMoveTarget`；`resolveMoveTarget` 返回值改为携带目标父节点本身；`moveEventBlock` 改为「移除 → 按身份找回新路径（失败退祖先路径并校验存在）→ 插入 → 节点总数校验」。
- `packages/libs/editor-impl/src/event/components/BlockTree.tsx` — `handlePointerUp` 与 `handleDragHandleKeyDown` 在原有 `moved !== blocks` 判定旁叠加行数守恒。
- `packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts` — 新增四条 `moveEventBlock` 用例与一条 `canDropEventBlock` 用例，并加本地 `countNodes` 计数函数。
- `packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx` — 新增「拖动进后一个块的 body 后总行数不变」，并加 `loopBlock` / `countRows` 辅助函数。

## Decisions Made

- **身份优先、路径兜底（含存在性校验）**：`removeNodeAtPath` 会克隆被删路径上的祖先，因此「目标父是源节点祖先」时按身份必然找不回；祖先自身的路径不因删除其内部节点而变，所以此时改用 `target.parentPath`，并先用 `findEventBlock` 确认该路径仍存在，确认失败才返回原数组。
- **用节点总数守恒做最后兜底**：`insertEventBlock` 在目标 body 不存在时会原样返回传入的树（即「已删源的树」），因此必须在写入前比对节点总数；不一致就返回原数组，而不是返回那棵少节点的树。
- **`canDropEventBlock` 不写第二套推算**：它继续走同一个 `resolveMoveTarget`，只是改用新返回结构的 `parentPath` 字段，从而与 `moveEventBlock` 的结论一致。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `findEventNodePath` 只沿 body 子块拼路径**
- **Found during:** Task 2（模型修复）
- **Issue:** 计划的 `read_first` 说该方法要「含 body 子块与值槽子块」，但值槽路径语法（`0#value.0`）属于 Plan 17，本计划里既不存在值槽路径字符串，也没有任何移动目标会落在值槽里。
- **Fix:** `findEventNodePath` 复用 `flattenEventTree`（本身就是显式栈）只在 body 维度拼路径；`countEventNodes` 则同时遍历 body 与结构化值槽子块，保证守恒判定覆盖值槽。
- **Files modified:** `packages/libs/editor-impl/src/event/model/tree.ts`
- **Verification:** `vitest run src/event` 220 条全绿；`typecheck` 通过。
- **Committed in:** `9ed21e4c`

**2. [Rule 3 - Blocking] 测试的行数统计改用 testing-library 查询**
- **Found during:** Task 3（拖拽用例）
- **Issue:** 先用 `document.querySelectorAll` 统计行数，`npx eslint` 直接报错：仓库在 `packages/libs/{editor-core,editor-impl}/**`（含测试）禁用 `document`（D-15 / PORT-02）。
- **Fix:** 改为 `screen.queryAllByTestId(/^event-block-row-/)`，语义相同且不触碰被禁全局。
- **Files modified:** `packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx`
- **Verification:** 同一批 eslint 检查 exit 0；两条测试文件 44 条全绿。
- **Committed in:** `7b038292`

---

**Total deviations:** 2 auto-fixed（2 × Rule 3）
**Impact on plan:** 两处都只是实现手段的调整，没有改变计划要的语义，也没有扩大范围（未动值槽路径、未动拖拽几何）。

## Issues Encountered

- 无。RED 阶段按预期出现三条 `AssertionError`（`expected [ 'x' ] to deeply equal [ 'x', 'a' ]` 等），两条护栏先绿，与计划预期一致。

## Verification Evidence

| 检查 | 命令 | 结果 |
|------|------|------|
| 目标用例（RED，修复前） | `vitest run src/event/__tests__/model.tree.test.ts -t "向下\|源在前"` | 3 failed（AssertionError）/ 2 passed |
| 模型用例 | `vitest run src/event/__tests__/model.tree.test.ts` | 23 / 23 passed |
| 拖拽用例 | `vitest run src/event/__tests__/blockDrag.test.tsx` | 21 / 21 passed |
| 整个事件目录 | `vitest run src/event` | 15 文件 / 220 条 passed |
| 类型检查 | `pnpm --filter @motajs/editor-impl typecheck` | exit 0 |
| 模块状态门禁 | `node scripts/verify/coreModuleState.js` | exit 0 |
| lint（四个改动文件） | `npx eslint <4 files>` | exit 0 |

## User Setup Required

None - 没有外部服务或环境变量配置。

## Next Phase Readiness

- CR-01 的模型层与视图层都已修复并有回归护栏，Plan 03/08 承诺的「移动整棵子树且不丢节点」现在成立。
- 值槽路径解析（`0#value.0`）与值槽内的拖动仍未做，属于 Plan 17 的范围；`findEventNodePath` 目前只覆盖 body，Plan 17 需要扩展它。
- 真实浏览器里的人工验收（D5）仍需在 UAT 阶段执行。

## Known Stubs

None。

---

## Self-Check: PASSED

- `packages/libs/editor-impl/src/event/model/tree.ts` 存在，含 `countEventNodes` / `findEventNodePath` / `IEventMoveTarget`。
- `packages/libs/editor-impl/src/event/components/BlockTree.tsx` 两处行数守恒判断存在。
- 提交 `e8325f64` / `9ed21e4c` / `7b038292` 均在 `git log` 中。

---
*Phase: 06-event-editor*
*Completed: 2026-11-15*
