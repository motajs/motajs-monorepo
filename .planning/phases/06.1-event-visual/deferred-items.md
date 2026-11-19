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

## 2026-11-19 — Plan 17

### `EventEditorView.tsx:437` — 既有 ESLint error（`@stylistic/multiline-ternary`）

- **File:** `packages/libs/editor-impl/src/event/components/EventEditorView.tsx`
- **Lines:** 437（内置调色板那段 `state.viewMode === EventViewMode.Blocks ? ( … ) : null`，套在 `props.renderSidebar === undefined ? ( … ) : ( … )` 里）
- **Rule:** `@stylistic/multiline-ternary` × 2（"Expected newline between test and consequent" / "between consequent and alternate"）
- **Cause:** 该嵌套三元由 Plan 09（提交 `35486a82`）引入；Plan 17 只改了组件里的手势守卫，这段 JSX 一个字符都没动，只是行号发生位移。
- **Evidence:** `git log -S` 指向 `35486a82`；`git diff HEAD~2 HEAD` 里这段 JSX 没有出现在改动块中。
- **Why deferred:** Plan 17 的范围边界只覆盖它引起的改动；修它要重排这段 JSX 的分支结构，与「吞掉补发 click」无关，且单独修它也无法让 `eslint src/event` 归零（`BlockNode.tsx` 那条既有 error 仍在）。
- **Suggested fix:** 同上一节：`?` 前后换行或拆成提前返回，与 `BlockNode.tsx:137` 一起做一条纯格式化提交。

### `BlockNode.tsx` — 上一节记录的既有 error 行号已位移

- 上一节记的 `BlockNode.tsx:410`（值槽多行三元）在当前 HEAD 上位于 `BlockNode.tsx:137`（`title={disabled ? … : undefined}` 那条），仍是同一条 `@stylistic/multiline-ternary` 债务，未修。

