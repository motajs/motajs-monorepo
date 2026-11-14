---
phase: 06-event-editor
plan: 02
subsystem: editor-impl/event
tags: [event-editor, declarations, neutral-tree, block-registry, dependency-boundaries]

requires:
  - phase: 06-event-editor
    plan: 01
    provides: "06-INTERFACE-NAME.md：Phase 6 全部新名字与形状的唯一来源"
provides:
  - "packages/libs/editor-impl/src/event/{types.ts,constants.ts,index.ts}：事件编辑器的唯一类型与常量契约"
  - "@motajs/editor-impl/event 子路径导出映射"
  - ".dependencyCruiser.cjs 四条能力边界规则覆盖 event 目录"
affects: [06-03, 06-04, 06-05, 06-06, 06-07, 06-08, 06-09, 06-10, 06-11, 06-12, 06-13, 06-14]

actuals:
  tokens: 7452
  tasks: 2
  commits: 2
plan_head_before: 5800df3970b1979491804f07427a2fb6fbfeb735

tech-stack:
  added: []
  patterns:
    - "零行为基底：types.ts 只声明、constants.ts 只声明常量，index.ts 只做同层 export *"
    - "单写者：types.ts 一次钉死全部组件 props 的必填 / 可选成员，后续计划只消费不回改"
    - "能力接口复用：IPointSelectOpener / IAssetPickerOpener / ICopyCapability 取自 ../react/capabilities"
    - "结构门禁先覆盖：新增 event 目录在第一个实现计划之前就纳入能力互斥与 DAG 规则"

key-files:
  created:
    - packages/libs/editor-impl/src/event/types.ts
    - packages/libs/editor-impl/src/event/constants.ts
    - packages/libs/editor-impl/src/event/index.ts
  modified:
    - packages/libs/editor-impl/package.json
    - .dependencyCruiser.cjs

key-decisions:
  - "IEventPanelViewState 同时携带正文 status 与独立的 listStatus，打开事件不把左列表翻成加载态"
  - "IEventSetPort.write / create 都是单参 record，id 在 record 上，签名在本计划一次定稿"
  - "IEventPanelViewProps 必填 store / onSave / onOpenEvent / onParamChange / onSelectRow，其余 26 个回调全部可选"
  - "IEventEditorViewProps 去掉事件列表九项回调但保留 onRetryLoad，并新增可选派生 props value / rows / schemas"
  - "七个数字 const enum（EventPanelStatus / EventViewMode / EventUndoType / BlockParamKind / EventSlotKind / EventSearchAnchorKind / RegistryDiagnosticLevel）成员全部大驼峰"
  - "event 目录加入根 barrel、react/shell、能力互斥、resources/edit 四条边界规则的目录列表"

patterns-established:
  - "event/index.ts 只做同层 export *（A-5），不跨目录深转发"

requirements-completed: []

coverage:
  - id: A1
    description: "event 子路径可解析且只有声明：types.ts / constants.ts / index.ts + package.json 导出映射"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "pnpm --filter @motajs/editor-impl typecheck"
        status: pass
      - kind: unit
        ref: "node scripts/verify/coreImportType.js / coreModuleState.js / coreBoundaries.js"
        status: pass
    human_judgment: false
  - id: A2
    description: "能力边界机器保证：event 与 code/table/map/asset/explorer/react/shell 的能力互斥与 DAG 规则生效"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "node scripts/verify/coreBoundaries.js（452 模块 / 1557 依赖 / 0 违规）"
        status: pass
    human_judgment: false

duration: 约 20 min
completed: 2026-11-14
status: complete
---

# Phase 6 Plan 2: 事件编辑器类型与常量底座 Summary

**在 `@motajs/editor-impl/event` 建好了纯类型与常量底座：1244 行声明一次性钉死中立树、注册表、事件集端口、转译器、查询面、能力、面板状态与全部组件 props，包导出与四条依赖边界规则同步接好，零运行时逻辑。**

## Performance

- **Duration:** 约 20 min
- **Started:** 2026-11-14
- **Completed:** 2026-11-14
- **Tasks:** 2 / 2
- **Files changed:** 5（3 新增、2 修改）

## Accomplishments

- 新建 `src/event/constants.ts`：13 个 `EVENT_*` 常量，内置分类用 `Object.freeze(['流程', '数据', '调用', '注释'])`。
- 新建 `src/event/types.ts`：
  - 中立模型 `IEventBlockNode` / `IEventSlotOfBlocks` / `IEventSlotOfCode` / `IEventSlot` / `INeutralEvent` / `IEventFlattenedRow` / `EventBlockPath`；
  - 注册表 `IBlockRegistry` 与 `IEventBlockParam/Option/Body/Value/Schema/Pack/Diagnostic` / `IRegisterPackResult`；
  - 事件集 `IEventSetPort`（`list` / `read(id)` / `write(record)` / `create(record)` / `remove(id)`）、转译器 `IEventTranslator`、查询面 `IEventCatalog`、`IEventMeta`；
  - 能力 `IEventEditorCapabilities` 与 `IEventTriggerOption`，复用 `IPointSelectOpener` / `IAssetPickerOpener` / `ICopyCapability`；
  - 面板状态 `IEventPanelViewState`（含 `status` / `listStatus` / `search` / `textDraft` / `realText` 等）与全部弹窗、撤销载荷；
  - 16 个组件 props 接口，`IEventPanelViewProps` 必填 5 项、其余 26 个回调可选；
  - 七个数字 `const enum`：`EventPanelStatus`、`EventViewMode`、`EventUndoType`、`BlockParamKind`、`EventSlotKind`、`EventSearchAnchorKind`、`RegistryDiagnosticLevel`。
- 新建 `src/event/index.ts`：只有 `export * from './types'` 与 `export * from './constants'` 两行。
- `packages/libs/editor-impl/package.json` 增加 `"./event": "./src/event/index.ts"`，未新增任何依赖。
- `.dependencyCruiser.cjs` 的四条能力规则加入 `event`：根 barrel 禁入、`react`/`shell` 禁入、能力互斥、`resources`/`edit` 禁入。

## Task Commits

1. **Task 1: 写 `constants.ts` 与 `types.ts`（仅声明）** — `811ce7c8` (feat)
2. **Task 2: 接包导出、根 barrel 与依赖边界规则** — `c85992aa` (feat)

## Verification

| 命令 | 结果 |
|------|------|
| `pnpm --filter @motajs/editor-impl typecheck` | exit 0，无 `error TS` |
| `node scripts/verify/coreImportType.js` | exit 0，380 个源码文件、`import type` 0 条 |
| `node scripts/verify/coreModuleState.js` | exit 0，error 级受限消息 0 条 |
| `node scripts/verify/coreBoundaries.js` | exit 0，452 模块 / 1557 依赖 / 0 违规 |
| `node -e`（event 导出 + 依赖规则探针） | 输出 `wiring ok` |
| `pnpm exec prettier --check .dependencyCruiser.cjs packages/libs/editor-impl/package.json` | 通过 |
| ESLint（`types.ts` / `constants.ts` / `index.ts`） | exit 0 |

## Files Created/Modified

- `packages/libs/editor-impl/src/event/types.ts` — 全部域类型声明，唯一权威契约。
- `packages/libs/editor-impl/src/event/constants.ts` — 全部 `EVENT_*` 常量与内置分类。
- `packages/libs/editor-impl/src/event/index.ts` — 同层桶文件。
- `packages/libs/editor-impl/package.json` — 新增 `./event` subpath。
- `.dependencyCruiser.cjs` — 四条能力规则加入 `event`。

## Decisions Made

- `IEventPanelViewState` 用 `status` 表示正文读取态、`listStatus` 表示左列表读取态，两者分离。
- 组件 props 一次写死：`IEventPanelViewProps` 必填 `store` / `onSave` / `onOpenEvent` / `onParamChange` / `onSelectRow`；26 个渐进回调可选，未注入时控件降级。
- `IEventEditorViewProps` 不含事件列表相关九项回调，但保留 `onRetryLoad`，并允许外部传入 `value` / `rows` / `schemas`。
- 事件集端口保持 `write(record)` / `create(record)` 单参形态，避免后续计划改写签名。
- 零行为：不写函数体、不新增依赖、不改任何既有文件逻辑。

## Deviations from Plan

None - 两个任务均按计划逐字执行。

备注（非偏差）：`IEventPanelViewState` 除计划正文列出的成员外，按 `06-INTERFACE-NAME.md` 权威表补上了 `triggerCatalogAvailable`，因为 `IEventToolbarProps` 的必填成员依赖它。

## Issues Encountered

None。

## User Setup Required

None - 本计划只涉及仓库内源码与配置，无外部服务或环境变量。

## Next Phase Readiness

**已放行：** `@motajs/editor-impl/event` 子路径可解析，类型契约与结构门禁就位，Plan 03 可直接按 `types.ts` 消费。

下一计划为 Plan 03（模型层纯函数 + 测试），本计划不实现任何运行时逻辑。

---

*Phase: 06-event-editor*
*Plan: 02*

## Self-Check: PASSED

- FOUND: `packages/libs/editor-impl/src/event/types.ts`
- FOUND: `packages/libs/editor-impl/src/event/constants.ts`
- FOUND: `packages/libs/editor-impl/src/event/index.ts`
- FOUND: `811ce7c8`（Task 1 提交）
- FOUND: `c85992aa`（Task 2 提交）
- VERIFIED: `typecheck` exit 0
- VERIFIED: `coreImportType` / `coreModuleState` / `coreBoundaries` exit 0
- VERIFIED: `package.json` `exports['./event'] === './src/event/index.ts'`
