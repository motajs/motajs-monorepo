---
phase: 06-event-editor
plan: 13
subsystem: ui
tags: [event-editor, css, dev-host, e2e, antd, vitest]

# Dependency graph
requires:
  - phase: 06-event-editor
    provides: 事件面板组件（列表 / 工具栏 / 积木树 / 双文本视图）、事件集端口、转译器、注入能力接口
provides:
  - 事件编辑器完整样式表 `event.css`（.eevent-* 类、--editor-* 变量、reduced motion）
  - 开发宿主完整演示：两条作者事件、内部事件、候选事件、三个演示领域块、复制 / 选点 / 素材能力、两个演示菜单
  - 开发宿主端到端测试：切换保留、内部事件锁定、三视图、复制可用 / 不可用、七个关键 test id
affects: [06-event-editor, editor-dev, editor-impl]

actuals:
  tokens: 9835
  tasks: 3
  commits: 3
  plan_head_before: 37a8495cc42ca89fc602d1bb5b5b10059733d3a9

tech-stack:
  added: []
  patterns:
    - "CSS 变量兜底：颜色字面量只出现在 var(--editor-*, fallback) 的 fallback 位，hover 覆盖层是唯一例外"
    - "选择态用 aria-selected / aria-current 驱动样式，避免额外类名"
    - "演示能力包在 editor-dev 内实现 navigator.clipboard，editor-impl 只调用注入接口"

key-files:
  created:
    - packages/libs/editor-impl/src/event/event.css
  modified:
    - packages/libs/editor-impl/src/event/components/EventPanelView.tsx
    - packages/libs/editor-impl/src/event/components/EventList.tsx
    - packages/libs/editor-impl/src/event/components/EventEditorView.tsx
    - packages/apps/editor-dev/src/demo/eventDemo.ts
    - packages/apps/editor-dev/src/__tests__/devHostEvent.test.tsx

key-decisions:
  - "event.css 只定义组件里真实绑定的类；选中态用 [aria-selected]/[aria-current] 选择器而非新类名"
  - "侧栏最小宽度交给 CSS（200–240px），移除组件内联 minWidth:0；视图条改由 CSS 控制高度与换行"
  - "演示复制能力用 navigator.clipboard 且只落在 editor-dev；测试注入假复制能力，不触碰 navigator"
  - "continue 通过 within(param).getByRole('checkbox') 定位复选框，因为 data-test-id 在参数包裹层而非 input 上"

patterns-established:
  - "样式与挂载一一对应：CSS 类集合必须是组件 className 的子集，由自动化校验守住"
  - "开发宿主演示菜单只做组装：openBlankTab + openPanelInTab 打开指定事件"

requirements-completed: [EVENT-01]

coverage:
  - id: D1
    description: "事件编辑器样式表：20 个必需 .eevent-* 类、颜色只读 --editor-* 变量、字号 13/12/14/16、字重 400/600、reduced motion"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "node css gate（plan 内联校验脚本）输出 css ok 89"
        status: pass
      - kind: unit
        ref: "pnpm --filter @motajs/editor-impl typecheck"
        status: pass
    human_judgment: false
  - id: D2
    description: "开发宿主演示：custom-1 / custom-2 / @internal/demo-map / custom-3、demo.toggle / demo.moveTo / demo.playAsset、复制 / 选点 / 素材能力与两个菜单"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "pnpm --filter @motajs/editor-dev typecheck"
        status: pass
      - kind: integration
        ref: "node scripts/verify/coreModuleState.js"
        status: pass
    human_judgment: false
  - id: D3
    description: "开发宿主端到端：切走切回保留、内部事件锁定、三视图切换、复制可用/不可用、七个关键 test id"
    requirement: EVENT-01
    verification:
      - kind: e2e
        ref: "pnpm --filter @motajs/editor-dev test#devHostEvent.test.tsx（9 passed）"
        status: pass
      - kind: unit
        ref: "node scripts/verify/coreBoundaries.js"
        status: pass
    human_judgment: false

duration: 20min
completed: 2026-11-15
status: complete
---

# Phase 06 Plan 13: 事件编辑器样式与开发宿主收口 Summary

**补齐 `.eevent-*` 样式表、把开发宿主演示做全（内部事件 / 三视图 / 复制选点素材），并用端到端测试覆盖切换保留、内部锁定与复制可用性**

## Performance

- **Duration:** ~20 min
- **Started:** 2026-11-15T17:40:00+08:00
- **Completed:** 2026-11-15T18:00:59+08:00
- **Tasks:** 3
- **Files modified:** 6（1 新增）

## Accomplishments

- 新增 `event.css`：89 个 `.eevent-*` 类，覆盖布局 / 颜色 / 排版 / 交互态 / `prefers-reduced-motion`；颜色字面量全部落在 `var(--editor-*, fallback)` 内，仅 hover 覆盖层用 `rgba(0,0,0,0.04)`。
- `EventPanelView.tsx` 第一行引入 `import '../event.css';`；样式与组件挂载一一对应（自动化校验确认无死 CSS）。
- 开发宿主演示做全：`custom-1`（条件 / 循环 / 返回值 / 文本 / 注释）、`custom-2`（演示开关 + 坐标 + 数字 + 素材）、`@internal/demo-map`（内部事件）、`custom-3`（可插入候选），以及 `demo.toggle` / `demo.moveTo` / `demo.playAsset` 三个领域块。
- `editor-dev` 注入复制（`navigator.clipboard`）、选点、素材能力，并注册「打开事件编辑器（演示）」「打开内部事件（演示）」两个菜单。
- `devHostEvent.test.tsx` 从 3 条扩展到 9 条：七个关键 test id、保存后切走再切回、内部事件锁定、三视图、复制成功 / 禁用、组合根接线。

## Task Commits

Each task was committed atomically:

1. **Task 1: event.css + 组件挂载收口** - `4600ea47` (feat)
2. **Task 2: 开发宿主演示做全** - `2fc31a3c` (feat)
3. **Task 3: 端到端测试扩展** - `c1c3dfd5` (test)

**Plan metadata:** `docs(06-13): complete ...`（本文件）

## Files Created/Modified

- `packages/libs/editor-impl/src/event/event.css` - 新增：事件面板全部样式与交互态
- `packages/libs/editor-impl/src/event/components/EventPanelView.tsx` - 首行引入 `../event.css`
- `packages/libs/editor-impl/src/event/components/EventList.tsx` - 移除内联 `minWidth: 0`，让 CSS 的 200–240px 侧栏宽度生效
- `packages/libs/editor-impl/src/event/components/EventEditorView.tsx` - 视图条尺寸与换行交给 CSS（窄于 560px 换行）
- `packages/apps/editor-dev/src/demo/eventDemo.ts` - 完整演示事件集、领域块、注入能力与两个菜单
- `packages/apps/editor-dev/src/__tests__/devHostEvent.test.tsx` - 端到端测试扩展

## Decisions Made

- 选中态样式挂在 `aria-selected` / `aria-current` 上，不新增 CSS 类，避免「类定义了但组件没挂」的死样式。
- 侧栏宽度与视图条换行改由 CSS 拥有：移除 `EventList` 的内联 `minWidth: 0`、简化 `EventEditorView` 视图条内联尺寸。这是为满足 UI-SPEC 布局契约（200–240px、<560px 换行）所必需的最小改动。
- 测试用 `within(param).getByRole('checkbox')` 定位复选框：`data-test-id` 在参数包裹层 `<span>` 上，而不是 antd 的 `<input>` 上（原 tracer 直接读 `.checked` 得到 `undefined`）。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] 修正 tracer 读取复选框的方式**
- **Found during:** Task 3（端到端测试扩展）
- **Issue:** 原 tracer 把 `event-block-param-0.0-enabled` 当作 `HTMLInputElement` 直接读 `.checked`，但该 test id 位于参数包裹层 `<span>`，读到的永远是 `undefined`。
- **Fix:** 改为 `within(param).getByRole('checkbox')` 后再断言 `.checked`；同类断言一并修正。
- **Files modified:** `packages/apps/editor-dev/src/__tests__/devHostEvent.test.tsx`
- **Verification:** `devHostEvent.test.tsx` 9 条全绿。
- **Committed in:** `c1c3dfd5`

**2. [Rule 3 - Blocking] 组件内联样式妨碍 UI-SPEC 布局契约**
- **Found during:** Task 1（样式落地）
- **Issue:** `EventList` 内联 `minWidth: 0` 让 CSS 的 `min-width: 200px` 失效；`EventEditorView` 视图条内联固定 `height: 32 / flex 0 0 32 / overflow hidden` 让窄容器换行无法生效。
- **Fix:** 删除内联 `minWidth: 0`；视图条的固定尺寸与 overflow 交给 `.eevent-viewbar`，保留 display / alignItems / gap / padding 内联。
- **Files modified:** `EventList.tsx`、`EventEditorView.tsx`
- **Verification:** `event.css` 校验通过；`editor-dev` 9 条 e2e 与 `editor-impl` 全量测试通过。
- **Committed in:** `4600ea47`

---

**Total deviations:** 2 auto-fixed（1 bug、1 blocking）
**Impact on plan:** 两处均为满足布局契约与让测试断言真实成立的必需修正，未扩大功能范围。

## Issues Encountered

- 无阻塞问题。`event.css` 自动化门禁一次通过（`css ok 89`）。

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: info-disclosure | packages/apps/editor-dev/src/demo/eventDemo.ts | 演示复制能力使用 `navigator.clipboard`，但只存在于 editor-dev；`editor-impl/src/event` 仍只调用注入接口（`coreModuleState` 通过） |

## User Setup Required

None - 演示全部走内存与注入能力，无外部服务配置。

## Next Phase Readiness

- 事件编辑器可在开发宿主人工验收：两个演示菜单分别打开作者事件与内部事件。
- 样式、演示与 e2e 均已落地；仅剩里程碑收尾（06-14）。

## Self-Check: PASSED

- `packages/libs/editor-impl/src/event/event.css` 存在。
- 三个任务提交均存在：`4600ea47`、`2fc31a3c`、`c1c3dfd5`。

---
*Phase: 06-event-editor*
*Completed: 2026-11-15*
