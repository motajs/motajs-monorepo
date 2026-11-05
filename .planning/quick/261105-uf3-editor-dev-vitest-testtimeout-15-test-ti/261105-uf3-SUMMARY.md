---
quick_id: 261105-uf3
slug: editor-dev-vitest-testtimeout-15-test-ti
date: 2026-11-05
status: complete
subsystem: editor-dev / test infrastructure
tags: [vitest, testTimeout, integration-tests, editor-dev]
key-files:
  created: []
  modified:
    - packages/apps/editor-dev/vitest.config.ts
key-decisions:
  - "在包的 vitest 配置里统一把 testTimeout 提到 15000ms，而不是给单条用例加 timeout——这些测试是「真实 EditorCore + 内存后端 + 完整编辑器外壳」的集成测试，启动成本固定有几秒，逐用例加超时会在后续新增用例时重复踩同一个 5 秒坑。"
  - "maxWorkers 保持 '50%' 未动：本次失败是单用例耗时超过默认上限，不是并行度问题，降并行只会让整套测试更慢且仍不保证单用例不超 5 秒。"
commits:
  - 42bfa36 chore(261105-uf3): 把 editor-dev 单测超时放宽到 15 秒
plan_head_before: 599c166efa81c9abcce8081092e867e4fbfe1e4e
actuals:
  tokens: 90
  tasks: 1
  commits: 1
duration: ~5 min
completed: 2026-11-05
---

# Quick 261105-uf3: editor-dev 单测超时放宽到 15 秒

**`pnpm --filter @motajs/editor-dev test` 恢复全绿：包的 Vitest 配置里新增 `testTimeout: 15000`，此前那条约 6.2 秒的「点击「撤销」按钮还原表格的改值编辑」不再撞上 Vitest 默认的 5 秒上限，13 个测试文件 / 118 条用例全部通过。**

## Accomplishments

- 在 `packages/apps/editor-dev/vitest.config.ts` 的 `test` 块内、`maxWorkers` 之后新增一行配置 `testTimeout: 15000,`，上方配一行中文说明注释（`//` 后留一个空格，符合 `@stylistic/spaced-comment`）。
- 文件其余内容零改动：`plugins`、`maxWorkers: '50%'`、`environment: 'jsdom'`、`include`、`setupFiles`、两条 import、export 形态全部保持原样。
- 未修改任何测试文件（没有给任何 `it(...)` 加 timeout），未改 `package.json` 脚本，未新增依赖或配置文件。

## Task Commits

1. **Task 1: 在 editor-dev 的 Vitest 配置里把 testTimeout 设为 15000** — `42bfa36` (chore)

## Verify Outputs

```
>> pnpm exec prettier --check packages/apps/editor-dev/vitest.config.ts
   Checking formatting...
   All matched files use Prettier code style!          exit 0

>> pnpm exec eslint packages/apps/editor-dev/vitest.config.ts
   （无输出）                                            exit 0

>> pnpm --filter @motajs/editor-dev test
   Test Files  13 passed (13)
        Tests  118 passed (118)                        exit 0
   Duration  51.59s (transform 17.71s, setup 638ms, import 260.06s, tests 61.01s, environment 24.01s)

>> pnpm --filter @motajs/editor-dev typecheck
   tsc -b                                              exit 0
```

目标用例实测耗时：`devHostTable.test.tsx > 点击「撤销」按钮还原表格的改值编辑` 为 **4672ms**（此前约 6.2s），在 15s 阈值内通过；此前会报 `Test timed out in 5000ms`。同文件其余用例 709–3729ms，整套 `devHostTable.test.tsx` 10/10 通过、耗时 14837ms（文件级，非单用例级）。

`git diff --stat HEAD~1 HEAD` 只有 `packages/apps/editor-dev/vitest.config.ts`（2 行新增）。

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

- 测试输出中有大量 jsdom 的 `Not implemented: window.getComputedStyle(elt, pseudoElt)` 与 `HTMLCanvasElement.prototype.getContext` 噪音（antd 滚动条测量、PixiJS 能力探测导致）。这是本包既有现象，出现在改动前后都相同的调用栈里，与本次配置改动无关，退出码仍为 0。
- `git status` 里 `.gsd/dispatch-isolation-sentinel.json` 显示为已修改，这是执行环境自身维护的哨兵文件，改动早于本次任务，未纳入提交。

## State Files

`STATE.md`、`ROADMAP.md`、`REQUIREMENTS.md` 与所有 `PLAN.md` 均**未**修改，按执行契约由编排器后续处理。

---

*Quick task: 261105-uf3-editor-dev-vitest-testtimeout-15-test-ti*
*Completed: 2026-11-05*

## Self-Check: PASSED

- SUMMARY.md exists on disk.
- Commit `42bfa36` exists in history (`git log --oneline`: `42bfa36 chore(261105-uf3): 把 editor-dev 单测超时放宽到 15 秒`).
- Changed file `packages/apps/editor-dev/vitest.config.ts` is committed; only the environment-owned `.gsd/dispatch-isolation-sentinel.json` remains modified.
