---
status: complete
phase: 06-event-editor
source: 06-01…06-23 SUMMARYs + 06-VERIFICATION.md human_verification
started: 2026-11-16T00:00:00Z
updated: 2026-11-16T00:00:00Z
---

## Current Test

[testing paused — 编辑器视觉形式按用户确认的新契约重做]

## Tests

### 1. 打开 → 编辑 → 保存 → 切走切回，内容保留
expected: 打开 custom-1，插入/拖动/改参数，保存；切走再切回后内容与保存前完全一致；中立结构可编辑、真实格式只读且复制成功。
result: issue
reported: "操作逻辑没看懂；界面不像 Blockly 简单易懂；底色、分隔线、子块包裹、布局、入口等都需要按新的视觉形式重做。"
severity: major

### 2. 520 块事件的滚动与拖拽手感
expected: 生成 520 块事件后，能滚到底、能拖动一块并正确重排；自动滚动跟手；卡顿只登记为后续优化，不作为不通过。
result: [pending]

### 3. `@internal` 内部事件锁定
expected: `@internal/demo-map` 的触发器只读、删除禁用、正文仍可编辑并能保存；插入外部事件的候选默认不含 `@internal` 事件。
result: [pending]

### 4. 真实浏览器拖动子树 + 撤销（CR-01）
expected: 把根块 A 向下拖进后一个块 B 的 body；A 及其子树完整进入 B，不丢失；按一次撤销后恢复原状。
result: [pending]

### 5. 两个弹层定位（WR-04）
expected: 打开积木搜索弹层与手写 JS 弹层时，它们出现在触发按钮附近，而不是屏幕角落。
result: [pending]

## Summary

total: 5
passed: 0
issues: 1
pending: 4
skipped: 0
blocked: 0

## Gaps

> 2026-11-21 关闭：用户在新界面下按 Test 27–31 逐条复验原 5 项 UAT，全部通过；G-06-1 结案。

- gap_id: G-06-1
  truth: "事件编辑器界面符合用户确认的视觉形式：块底色覆盖整块矩形、类型格自动变宽、参数区有底色、类型格与块之间分隔线明显、每个块之间都有分隔线、子块提示与子块一起缩进、子块左侧有竖线、事件结尾与每个 body 结尾都有可拖入空行、左侧为积木分类侧栏、代码/坐标双击编辑、body 使用父块底色。"
  status: resolved
  resolved_at: 2026-11-21
  resolved_by: "06.1 视觉重做；原 5 项 UAT 在 06.1-UAT.md Test 27–31 逐条复验通过"
  reason: "User reported: 操作逻辑没看懂；界面不像 Blockly 简单易懂；底色、分隔线、子块包裹、布局、入口等都需要按新的视觉形式重做。"
  severity: major
  test: 1
  artifacts: []
  missing: []

## 详细步骤

### 共用前置

```bash
pnpm --filter @motajs/editor-dev dev
```

浏览器打开 `http://127.0.0.1:1056`，等顶部菜单行出现。

| 菜单项 | 打开什么 | 用途 |
|--------|----------|------|
| 打开事件编辑器（演示） | 作者事件 `custom-1` | 测试 1、2、4、5 |
| 打开内部事件（演示） | 内部事件 `@internal/demo-map` | 测试 3 |

### 测试 1 步骤

1. 从菜单打开 `custom-1`；工具栏应显示事件 id、触发器下拉、「保存」按钮（无改动时禁用）。
2. 点行尾「添加积木」→ 搜索 `demo` → 插入「演示开关」；再插入一块「演示移动」。
3. 按住拖动柄上下拖动，观察插入线与让位动画；松手后顺序改变。
4. 改「速度」数字为 `3`；点「目标」坐标走选点；给注释写两行并在弹层确认。
5. 点「保存」；「未保存」标记消失。
6. 左栏点 `custom-2`，再点回 `custom-1`。
7. 切「中立结构」看文本；切「真实格式」点「复制」。

### 测试 2 步骤

在仓库根目录执行，把输出粘贴到「中立结构」视图并点「应用到积木」：

```bash
node -e "const b=Array.from({length:520},(_,i)=>({type:'demo.toggle',params:{enabled:i%2===0},bodies:{},values:{}}));process.stdout.write(JSON.stringify({version:1,trigger:'on-enter',blocks:b},null,2))"
```

然后滚到底、滚回顶部、从底部拖一块到顶部、拖动中按 Escape、键盘重排。

### 测试 3 步骤

从菜单「打开内部事件（演示）」打开；确认触发器只读（带锁、无下拉）、删除入口不可用、正文可插入/改参数/保存；切走再切回；在作者事件里插入「调用 → 插入外部事件」看候选。

### 测试 4 步骤

在 `custom-1` 里创建两个根块 A、B（B 带 body，例如「条件」块）；把 A 向下拖进 B 的 body；确认 A 的整棵子树进入 B；按 Ctrl+Z 一次恢复。

### 测试 5 步骤

点「搜索积木」按钮打开弹层，观察位置；再点任一「代码」chip 打开手写 JS 弹层，观察位置。它们应贴近触发按钮，而不是出现在屏幕角落。

---

*由 /gsd-verify-work 6 生成；原 06-UAT 详细清单内容保留在本节。*
