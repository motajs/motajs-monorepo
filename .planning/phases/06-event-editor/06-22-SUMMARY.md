---
phase: 06-event-editor
plan: 22
subsystem: event-editor
tags: [registry, json-param, text-param, gap-closure]
requires:
  - phase: 06-event-editor
    provides: BlockRegistry 先校验后提交（Plan 04）、代码 / JSON 参数弹层（Plan 07）
provides:
  - 注册表三个入口对 null / 非对象返回 pack.invalid-shape 诊断（D-07）
  - JSON 参数对象值与格式化文本往返，解析失败不写模型并显示固定错误文案（WR-01）
  - 短文本参数每次进入编辑都复位取消标记，Escape 不再吞掉下一次提交（WR-02）
affects: [06-event-editor]
actuals:
  tokens: 3200
  tasks: 3
  commits: 3
tech-stack:
  added: []
  patterns:
    - "注册表入口先判形状再读字段：非法输入走诊断，不走异常"
    - "参数弹层带可选 parse：解析成功才 setOpen(false)+onChange，失败只落在本地 error 状态"
key-files:
  created: []
  modified:
    - packages/libs/editor-impl/src/event/registry/registry.ts
    - packages/libs/editor-impl/src/event/components/BlockParam.tsx
    - packages/libs/editor-impl/src/event/__tests__/registry.test.ts
    - packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx
key-decisions:
  - "入口判空内联在三个公开方法里，不新增未登记的内部函数名"
  - "ICodeChipProps.onChange 复用 IBlockParamProps['onChange']，不新增函数类型别名"
  - "JSON 错误文案用内联 12px Destructive 样式，不新增未登记的 CSS 类名"
requirements-completed: [EVENT-01]
coverage:
  - id: D1
    description: "registerPack / registerBlock / replacePack 收到 null 时返回 ok:false + pack.invalid-shape，不抛 TypeError"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/registry.test.ts#registerPack 收到 null 返回诊断"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/registry.test.ts#registerBlock 收到 null 返回诊断"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/registry.test.ts#replacePack 收到 null 返回诊断"
        status: pass
    human_judgment: false
  - id: D2
    description: "JSON 对象参数弹层初值为格式化 JSON、确认后写回对象；坏 JSON 不写模型、弹层保持打开并显示固定错误文案"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx#JSON 对象参数按格式化文本往返"
        status: pass
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx#JSON 参数解析失败不写模型且弹层保持打开"
        status: pass
    human_judgment: false
  - id: D3
    description: "短文本参数按 Escape 取消后，下一次点击编辑按 Enter 仍能提交新值且只提交一次"
    requirement: EVENT-01
    verification:
      - kind: unit
        ref: "packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx#文本参数 Escape 取消后下一次 Enter 仍提交"
        status: pass
    human_judgment: false
duration: 14min
completed: 2026-11-16
status: complete
---

# Phase 06 Plan 22: 注册表 null 入口与参数控件 WR 修复 Summary

**宿主把任意 JSON（含 null）交给注册表只会拿到 pack.invalid-shape 诊断；JSON 对象参数编辑一次仍是对象、坏 JSON 不写模型；短文本按 Escape 后下一次 Enter 照常提交。**

## Performance

- **Duration:** 14 min
- **Started:** 2026-11-16T06:26:00Z
- **Completed:** 2026-11-16T06:40:00Z
- **Tasks:** 3
- **Files modified:** 4

## Accomplishments

- `registerPack` / `registerBlock` / `replacePack` 在读取 `pack.id`、`schema.type` 之前判形状，`null` / 非对象直接返回 `{ ok: false, diagnostics: [{ code: 'pack.invalid-shape' }], registeredBlockTypes: [] }`（D-07、WR-08）。
- JSON 参数用 `toJsonDisplayText` 生成格式化初值、`parseJsonParamText` 解析确认文本：成功写回解析后的对象，失败不调用 `onChange`、弹层保持打开并显示「JSON 解析失败：{原因}。未写入参数。」（WR-01）。
- `TextParam` 每次点击芯片进入编辑都复位 `cancelled` ref，Escape 仍然不提交，但不会再吞掉下一次 Enter（WR-02）。

## Task Commits

Each task was committed atomically:

1. **Task 1: 注册表三个入口先判空** - `5209f6bf` (fix)
2. **Task 2: JSON 参数按格式化 JSON 往返，解析失败不写模型** - `e7708be6` (fix)
3. **Task 3: 短文本参数 Escape 后复位取消标记** - `e61216c2` (fix)

**Plan metadata:** `docs(06-22)` commit (this SUMMARY + STATE/ROADMAP)

## Files Created/Modified

- `packages/libs/editor-impl/src/event/registry/registry.ts` - 三个公开入口加非对象守卫，返回 `pack.invalid-shape` 诊断。
- `packages/libs/editor-impl/src/event/components/BlockParam.tsx` - 新增 `IJsonParamParseSuccess` / `IJsonParamParseFailure` / `IJsonParamParseResult`、`toJsonDisplayText`、`parseJsonParamText`；`CodeChip` 支持可选 `parse` 与本地错误文案；`JsonParam` 改用格式化文本 + 解析；`TextParam` 芯片点击复位取消标记。
- `packages/libs/editor-impl/src/event/__tests__/registry.test.ts` - 补三条 null 入口回归用例（`@ts-expect-error`）。
- `packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx` - 补 JSON 往返、JSON 解析失败、Escape 后 Enter 三条回归用例。

## Decisions Made

- 入口守卫内联在三个公开方法中（`pack === null || typeof pack !== 'object'`），不新增未在 `INTERFACE-NAME.md` 登记的内部函数名。
- `ICodeChipProps.onChange` 直接用 `IBlockParamProps['onChange']`（`unknown` 入参），避免新增未登记的函数类型别名。
- 错误文案使用内联 `fontSize: 12` + `var(--editor-destructive, #cf1322)`，不新增未登记的 CSS 类名。
- `parseJsonParamText` 用 `try/catch` 包住 `JSON.parse`，是计划明确要求的「失败返回可读原因、不抛异常」路径（对应威胁 T-06-22-02），不属于 AGENTS.md 限制的无关 `try/catch`。

## Deviations from Plan

None - plan executed exactly as written. 所有新增名字（`pack.invalid-shape`、`IJsonParamParseResult`、`IJsonParamParseSuccess`、`IJsonParamParseFailure`、`parseJsonParamText`、`toJsonDisplayText`、`event-json-param-error`）均已在 `06-INTERFACE-NAME.md` §Plan 15.5 登记，未引入额外命名。

## Issues Encountered

- 证明 WR-02 回归用例确实会失败时，曾用 PowerShell 文本替换临时去掉修复，导致 `BlockParam.tsx` 的中文注释被编码破坏；用 `git checkout -- <该文件>` 恢复已提交版本后，改用编辑工具重做一行改动，最终提交内容干净（Prettier / ESLint 均通过）。

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 23（面板一致性）依赖的注册表入口与参数控件行为已就位；`registry.test.ts` 21 条、`blockTree.test.tsx` 13 条全绿。
- `pnpm --filter @motajs/editor-impl typecheck` 通过；`node scripts/verify/coreModuleState.js` 全部断言通过。

---
*Phase: 06-event-editor*
*Completed: 2026-11-16*

## Self-Check: PASSED

- 4 个改动文件均存在（`registry.ts`、`BlockParam.tsx`、`registry.test.ts`、`blockTree.test.tsx`），无未提交任务改动。
- 3 个任务提交存在：`5209f6bf`、`e7708be6`、`e61216c2`。
- `registry.test.ts` 21 条、`blockTree.test.tsx` 13 条全部通过；typecheck 与 coreModuleState 通过。

