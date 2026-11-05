---
quick_id: 261105-mp6
slug: 13x13
date: 2026-11-05
status: complete
subsystem: editor-dev / map demo data
tags: [map-demo, 13x13, viewport, demo-data, test]
key-files:
  created: []
  modified:
    - packages/apps/editor-dev/src/demo/mapDemo.ts
    - packages/apps/editor-dev/src/__tests__/mapDemo.test.ts
key-decisions:
  - "新记录放在数组末尾（extra.order = 5），既有四条记录字段与顺序一个未动。"
  - "尺寸常量 DEMO_EXACT_WIDTH / DEMO_EXACT_HEIGHT 均为不导出的模块级常量，属于演示数据内部命名，不需要对外确认。"
  - "清单断言用 toContainEqual 而不是 find(...)?.name：既贴合 AGENTS.md 的「尽量不用 ?.」规则，又同时钉住 id 与名字。"
commits:
  - b7a2027 feat(261105-mp6): add a 13x13 demo map matching the default viewport
  - 30f4ff1 test(261105-mp6): cover the 13x13 demo map end to end
plan_head_before: 50cb29b6f1c8d8bd62c562d1c58ac13bc864d98d
actuals:
  tokens: 953
  tasks: 2
  commits: 2
duration: ~15 min
completed: 2026-11-05
---

# Quick 261105: 十三格观察图（13×13 演示地图）

**开发宿主的演示工程里多了一张「宽高都正好等于默认视口」的 13×13 地图，人工调「地图区比例」时终于能看到边界这一档；另加一条测试，证明它确实被种进演示工程、尺寸推导出来就是 13×13、并且进了地图清单。**

## Accomplishments

- `mapDemo.ts` 里新增两个模块级常量 `DEMO_EXACT_WIDTH = 13` / `DEMO_EXACT_HEIGHT = 13`（各带单行中文 JSDoc），紧跟 `DEMO_HUGE_SIZE` 之后；既有常量一字未动。
- `MAP_DEMO_MAPS` 末尾追加一条 `id: 'exact13'`、`name: '十三格观察图'` 的记录：`createLayer(13, 13, …)` 生成 169 格，32px 格尺寸（`DEMO_MAP_CELL_SIZE`），`layerNames: { 0: '地面层' }`、`properties: { name, initialGold: 0 }`、`events: {}`、`extra: { note: '13×13：…', order: 5 }`。
- 生成器布局：四周一圈编号 2（边界一眼可见）；`(1,1)` / `(11,11)` 动画格 10；4..6 的 3×3 自动元件 90 且 `(5,5)` 落回地形 1（可观察内角）；2..3 的 2×2 第二自动元件 91；`(9,2)` / `(10,2)` 大素材 20 / 21；`y === 9` 且 `x` 在 3..10 的小素材 30..37 连成一行；`(1,6)` / `(6,1)` 只有向右可通行的点缀 4；其余 1。
- `mapDemo.ts` 顶部 `MAP_DEMO_MAPS` 的记录说明注释更新为「小图、大图、细节图、巨型地图与十三格观察图」。
- `mapDemo.test.ts` 从 `../backend/mapFiles` 补导入 `createMapCapabilities`，并在「开发宿主演示地图记录」describe 末尾新增一条用例「13×13 地图存在且已进清单」：记录宽 13 / 第 0 层长度 169 → `toMapDocument` 推导出 `width` 与 `height` 都是 13 → `seedMapDemo` 种进内存后端后经 `createMapCapabilities(...).openMap('exact13')` 读回仍是 13×13 → `listMaps()` 里含 `{ id: 'exact13', name: '十三格观察图' }`。
- 新地图用到的编号全部落在带显式 `pass` 的集合内（1 / 2 / 4 / 10 / 20 / 21 / 30–37 / 90 / 91），「地图实际使用的编号都带显式 pass」用例保持绿。未使用 7、8 与 100000+ 的 Tileset 编号。

## Task Commits

1. **Task 1: 在 `MAP_DEMO_MAPS` 末尾加一条 13×13 记录** — `b7a2027` (feat)
2. **Task 2: 补一条聚焦测试，证明 13×13 地图被种进工程且出现在清单** — `30f4ff1` (test)

## Verify Outputs

```
>> pnpm --filter @motajs/editor-dev typecheck
   tsc -b                             exit 0        (Task 1 与收尾各跑一次，均 0)

>> pnpm --filter @motajs/editor-dev exec vitest run src/__tests__/mapDemo.test.ts
   Test Files  1 passed (1)
        Tests  23 passed (23)          exit 0        (Task 1 时 22，Task 2 后 23)

>> pnpm --filter @motajs/editor-dev test
   Test Files  13 passed (13)
        Tests  118 passed (118)        exit 0

>> pnpm exec prettier --check packages/apps/editor-dev/src/demo/mapDemo.ts packages/apps/editor-dev/src/__tests__/mapDemo.test.ts
   All matched files use Prettier code style!   exit 0

>> pnpm exec eslint packages/apps/editor-dev/src/demo/mapDemo.ts packages/apps/editor-dev/src/__tests__/mapDemo.test.ts
   （无输出）                         exit 0
```

Vitest 打印的 `HTMLCanvasElement.prototype.getContext` / `canUseNewCanvasBlendModes` 提示是 jsdom 既有的噪音（与本次改动无关），两次跑都是 exit 0。

## Deviations from Plan

**1. [Rule 2 - 代码风格] 清单断言由 `?.name` 改为 `toContainEqual`**
- **Found during:** Task 2
- **Issue:** 计划正文写的是 `summaries.find(…)?.name`，但 AGENTS.md 的代码风格硬性要求「尽量不用 `?.`，仅限副作用调用与对象 Required 化两种场景」。
- **Fix:** 改成 `expect(summaries).toContainEqual({ id: 'exact13', name: '十三格观察图' })`——意图完全等价（钉住这条清单条目的名字），且更严格（同时钉住 `id`），也不触发 `?.`。
- **文件:** `packages/apps/editor-dev/src/__tests__/mapDemo.test.ts`
- **Commit:** `30f4ff1`

## Issues Encountered

无功能性阻塞。仅有两处环境噪音：jsdom 的 canvas `getContext` 未实现提示（既有）、以及 PowerShell 把 pnpm 的 `tsc -b` 输出当成 NativeCommandError 显示的包装噪音（退出码始终为 0）。

## Constraints Honoured

- 只新增一条地图记录与一条测试；既有四条记录字段、顺序、`extra.order` 全部未动。
- 未改动 `packages/libs/**`，未新增依赖，未改动任何库代码或公开接口。
- 未提交文档产物（本 SUMMARY、`PLAN.md`、`STATE.md`、`ROADMAP.md` 均未进本次代码提交；工作区里只有本 quick 目录未跟踪与 `.gsd/dispatch-isolation-sentinel.json` 的环境改动）。

## State Files

`STATE.md`、`ROADMAP.md`、`REQUIREMENTS.md` 与 `PLAN.md` 均**未**修改（由编排器负责提交）。

---

*Quick task: 261105-mp6-13x13*
*Completed: 2026-11-05*

## Self-Check: PASSED

- SUMMARY.md 已写入磁盘。
- 提交 `b7a2027`、`30f4ff1` 均已在历史中。
- 两个改动文件均已提交；`pnpm --filter @motajs/editor-dev test` 的 118 条用例覆盖到新增记录（`mapDemo.test.ts` 由 22 增至 23 条）。
