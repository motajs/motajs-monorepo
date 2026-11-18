# Phase 06.1 — Deferred Items

Out-of-scope discoveries logged during execution. Do not fix while executing an unrelated plan.

## 2026-11-18 — Plan 08

### `BlockNode.tsx:410` — 既有 ESLint error（`@stylistic/multiline-ternary`）

- **File:** `packages/libs/editor-impl/src/event/components/BlockNode.tsx`
- **Lines:** 410（`value.blocks.length > 0 ? (` / 对应的 `: (` 分支）
- **Rule:** `@stylistic/multiline-ternary` × 2（"Expected newline between test and consequent" / "between consequent and alternate"）
- **Cause:** 值槽渲染里 `visual.values.map((value): ReactElement => value.blocks.length > 0 ? ( … ) : ( … ))` 的多行三元写法；该写法在 Plan 08 之前就已存在，Plan 08 没有改这一段，只是行号发生位移。
- **Evidence:** 对 `755e28cc`（Plan 07 完成后的 HEAD，提交 `754e28cc`）的文件内容跑同一条 ESLint 命令，同样在 `410:13` / `410:39` 报这两条 error。
- **Why deferred:** Plan 08 的范围边界只覆盖它自己引起的改动；这是既有债务，修它会顺带改动值槽渲染整段的缩进与分支结构。
- **Suggested fix:** 把该三元改成 `if` 提前返回或在 `?` 前后换行（Prettier 与 `eslint --fix` 都能自动处理），单独一条格式化提交即可。
