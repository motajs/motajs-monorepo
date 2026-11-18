---
created: 2026-11-18T09:30:00Z
title: Ctrl+S 触发浏览器原生保存而非当前面板保存
area: ui
severity: major
files:
  - packages/libs/editor-core/src
  - packages/apps/editor/src
---

## Problem

在编辑器里按 Ctrl+S 会触发浏览器原生的「保存网页」行为，而不是当前面板（事件 / 表格 / 地图 / 代码）
的保存逻辑。用户期望 Ctrl+S 等价于当前面板的「保存」按钮。

这是编辑器底层（shell / 快捷键层）的问题，不属于 Phase 06.1 的事件编辑器视觉重做范围，
由用户在 2026-11-18 的 06.1 UAT 中单独提出并记录，留待后续阶段处理。

## Solution

TBD。方向：在 shell 层统一接管 `keydown`，`preventDefault()` 后转发给「当前活动面板」的保存命令；
需要确认活动面板的保存能力是否已在 core 的命令/快捷键注册面上暴露，以及焦点在 Monaco、
输入框、弹层内时的优先级与冒泡规则。
