# Phase 05 · 代码编辑 —— 计划外发现（deferred items）

> 由执行 Plan 05-02 时记录；本文件只登记**不属于当前计划**、按 scope boundary 未修复的问题。

## 1. `coreBoundaries` 的既有跨包测试边（已解决）

- **已解决（2026-11-10）：** `packages/libs/editor-impl/src/__tests__/globalStyles.test.ts` 不再用 `?raw` 跨包相对导入，改为 `readFileSync(resolve(import.meta.dirname, ...))` 读取开发宿主入口源码（断言内容未变）；`node scripts/verify/coreBoundaries.js` 现已 exit 0。如下为当初登记的原记录。

- **命令：** `node scripts/verify/coreBoundaries.js`
- **结果：** exit 1
- **唯一报错：**
  ```text
  coreBoundaries: 包内相对边解析到本包之外：packages/libs/editor-impl/src/__tests__/globalStyles.test.ts → ../../../../apps/editor-dev/src/main.tsx?raw（解析为 packages/apps/editor-dev/src/main.tsx）
  ```
- **来源：** `packages/libs/editor-impl/src/__tests__/globalStyles.test.ts` 在 `e7cec268 fix(04.4.1-16)` 引入，用 `?raw` 读取开发宿主入口源码做回归断言。
- **为什么不在本计划修：**
  - 本计划（05-02）只新增类型 / 常量、一条 workspace 依赖与两条环境声明，没有改这个测试，也没有改门禁配置；
  - 该失败在 04.4.1 阶段就存在（04.4.1 各 SUMMARY 均未运行 `coreBoundaries`），属**既有问题**；
  - executor 的 scope boundary 要求：既有且与本任务无关的问题只登记、不修。
- **证据：** `coreBoundaries` 的「包内相对边」检查自 `cd3c71b8 feat(02-03)` 起存在；`globalStyles.test.ts` 的最后一次提交早于本计划，且 `git diff` 中不含该文件。
- **建议处置（需另行决策）：** 把该测试的跨包源码断言改成读取稳定的公开常量 / 快照，或让门禁明确把 `?raw` 资源读取视作非依赖边；不要为了变绿而放宽整条边界规则。
