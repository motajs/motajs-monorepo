---
phase: 06-event-editor
reviewed: 2026-11-15T19:40:00Z
depth: standard
files_reviewed: 56
files_reviewed_list:
  - .dependencyCruiser.cjs
  - packages/apps/editor-dev/src/__tests__/devHostEvent.test.tsx
  - packages/apps/editor-dev/src/demo/eventDemo.ts
  - packages/apps/editor-dev/src/main.tsx
  - packages/libs/editor-impl/package.json
  - packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx
  - packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx
  - packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx
  - packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx
  - packages/libs/editor-impl/src/event/__tests__/eventPanelSwitch.test.tsx
  - packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx
  - packages/libs/editor-impl/src/event/__tests__/eventPanelType.test.ts
  - packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx
  - packages/libs/editor-impl/src/event/__tests__/eventSet.test.ts
  - packages/libs/editor-impl/src/event/__tests__/fixtures.eventSet.ts
  - packages/libs/editor-impl/src/event/__tests__/fixtures.ts
  - packages/libs/editor-impl/src/event/__tests__/model.normalize.test.ts
  - packages/libs/editor-impl/src/event/__tests__/model.serialize.test.ts
  - packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts
  - packages/libs/editor-impl/src/event/__tests__/model.validation.test.ts
  - packages/libs/editor-impl/src/event/__tests__/registry.test.ts
  - packages/libs/editor-impl/src/event/__tests__/translator.test.ts
  - packages/libs/editor-impl/src/event/components/BlockCodePopover.tsx
  - packages/libs/editor-impl/src/event/components/BlockParam.tsx
  - packages/libs/editor-impl/src/event/components/BlockRow.tsx
  - packages/libs/editor-impl/src/event/components/BlockSearchPopover.tsx
  - packages/libs/editor-impl/src/event/components/BlockTree.tsx
  - packages/libs/editor-impl/src/event/components/EventCreateRow.tsx
  - packages/libs/editor-impl/src/event/components/EventDeleteDialog.tsx
  - packages/libs/editor-impl/src/event/components/EventEditorView.tsx
  - packages/libs/editor-impl/src/event/components/EventList.tsx
  - packages/libs/editor-impl/src/event/components/EventListItem.tsx
  - packages/libs/editor-impl/src/event/components/EventPanelView.tsx
  - packages/libs/editor-impl/src/event/components/EventRealTextView.tsx
  - packages/libs/editor-impl/src/event/components/EventStatusBlock.tsx
  - packages/libs/editor-impl/src/event/components/EventSwitchDialog.tsx
  - packages/libs/editor-impl/src/event/components/EventTextView.tsx
  - packages/libs/editor-impl/src/event/components/EventToolbar.tsx
  - packages/libs/editor-impl/src/event/components/index.ts
  - packages/libs/editor-impl/src/event/constants.ts
  - packages/libs/editor-impl/src/event/event.css
  - packages/libs/editor-impl/src/event/eventPanel.ts
  - packages/libs/editor-impl/src/event/eventPanelType.ts
  - packages/libs/editor-impl/src/event/eventSet.ts
  - packages/libs/editor-impl/src/event/index.ts
  - packages/libs/editor-impl/src/event/model/drag.ts
  - packages/libs/editor-impl/src/event/model/index.ts
  - packages/libs/editor-impl/src/event/model/normalize.ts
  - packages/libs/editor-impl/src/event/model/search.ts
  - packages/libs/editor-impl/src/event/model/serialize.ts
  - packages/libs/editor-impl/src/event/model/tree.ts
  - packages/libs/editor-impl/src/event/model/validation.ts
  - packages/libs/editor-impl/src/event/registry/builtin.ts
  - packages/libs/editor-impl/src/event/registry/index.ts
  - packages/libs/editor-impl/src/event/registry/registry.ts
  - packages/libs/editor-impl/src/event/types.ts
findings:
  critical: 3
  warning: 13
  info: 8
  total: 24
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-11-15T19:40:00Z
**Depth:** standard
**Files Reviewed:** 56
**Status:** issues_found

## Summary

事件编辑器整体结构清晰：中立树走「显式栈遍历 + 固定键序规范化 + 确定性序列化」，注册表「先校验后提交」真的做到了原子性，原型污染（`__proto__` / `constructor` / `prototype`）在 `params` / `bodies` / `values` / `raw` 四个入口都被过滤，全目录没有 `innerHTML` / `eval` / `new Function` / `navigator` / `localStorage`，撤销屏障（`barrier: true`）与跨事件 `eventId` 守卫的接线方式与 `UndoSystem` 的实际语义一致。

但**拖拽重排的核心路径存在会丢数据的缺陷**，**结构化值槽的子块寻址模型根本不成立**，**内部事件的触发器可从中立文本视图绕过只读约束写回**。这三条都必须修完再谈「行为不变」。

关键证据（本次评审在 `packages/libs/editor-impl/src/event/__tests__/` 下临时建了一个探针用例，跑完已删除，`git status` 确认工作树未留改动）：

- 把根块 `A` 拖进后一个块 `B` 的 body（最常见的「向下缩进」）时，`moveEventBlock` 返回的树里**只剩 `B`，`A` 消失了**。
- 渲染 `control.return` 的结构化值槽后，行 `data-test-id` 实际是 `["event-block-row-0", "event-block-row-0", "event-block-row-1"]` —— 值槽子行与根行**同号**，参数控件 id 也是 `event-block-param-0-text`，编辑动作会打到根块上。

现有测试全覆盖不到这两条：`model.tree.test.ts:134-154` 只测了「向后移动」；`blockDrag.test.tsx:221-245` 只测了同容器换位；`blockTree.test.tsx:72-81` 只测了根级叶子芯片；`blockSearch.test.tsx:607-635` 只往**空**值槽插一块。

---

## Critical Issues

### CR-01: 向下拖拽「缩进到后一个块里」会把被拖动的整棵子树删掉

**File:** `packages/libs/editor-impl/src/event/model/tree.ts:500-527`（配合 `249-317`、`444-477`），触发点 `packages/libs/editor-impl/src/event/components/BlockTree.tsx:413-428`

**Issue:**
`resolveMoveTarget` 在**移除源节点之前**的树上算出目标容器的 `parentPath`（路径字符串），`moveEventBlock` 接着先 `removeNodeAtPath` 再 `insertEventBlock(without, node, target.parentPath, …)`。只要源节点与目标父节点的某一级祖先在同一个 body 里、且源排在前面，移除后同一位置的下标就整体前移一位，目标路径随之失效：

- 目标父路径已不存在 → `findEventBlock` 返回 `null` → `insertEventBlock` 原样返回 `without`，被拖块**静默消失**；
- 目标父路径正好命中另一个块 → 插进**错误的容器**。

实测（探针 1）：`blocks = [A, B(loop)]`，`moveEventBlock(blocks, '0', 2, 1)` 返回 `[B]`，`A` 丢失。因为返回数组 `!== blocks`，`BlockTree.handlePointerUp` 判定「移动成功」并回调面板，面板再执行一次同样的移动、登记一条 `Move` 撤销、发布新的 `rows` —— 用户看到的是「拖了一下，块没了」，插入线在拖动中还一直是**合法色**（`canDropEventBlock` 复用同一个 `resolveMoveTarget`，也返回 `true`）。

删除事件、值槽、其它路径都不受影响；只有「源在前 + 目标父在后」的移动会踩到，而这恰好是把后续块「收进」自己前一个块的常用操作。

**Fix:**
不要用「移除前算出的路径字符串」去定位目标。按**对象身份**定位，或先移除再重算：

```ts
// 1) 先在原树上定位目标容器（返回父节点对象，而不是路径）
const targetParent = resolveMoveTargetParentNode(blocks, toIndex, toDepth); // IEventBlockNode | null
if (targetParent !== null && containsSubtree(targetParent, sourceNode)) return blocks;

// 2) 移除后再按身份找回父容器与下标；找不到就放弃（绝不返回「少了源块」的树）
const without = removeNodeAtPath(blocks, sourceSegments);
if (without === null) return blocks;

const relocated = locateContainerByIdentity(without, targetParent);
if (relocated === null) return blocks;

return insertEventBlock(without, node, relocated.parentPath, relocated.bodyId, relocated.index);
```

同时给 `moveEventBlock` 加一条兜底断言：结果树的节点总数必须等于原树节点总数（`findEventSubtree(blocks, fromPath).length` 不变），不满足就返回原数组。补一条「把根 0 拖进根 1 的 body」和「把根 0 拖进根 2 的 body」的用例。

---

### CR-02: 结构化值槽里的子块沿用「根相对路径」，编辑会写到错误的块上

**File:** `packages/libs/editor-impl/src/event/components/BlockRow.tsx:96-115`、`174-193`、`521-537`；根因在 `packages/libs/editor-impl/src/event/model/tree.ts:324-367`、`137-164`；受影响写入点 `packages/libs/editor-impl/src/event/eventPanel.ts:1046-1082`

**Issue:**
`ValueSlot` 的结构化子块用 `flattenEventTree(slot.blocks)` 单独压平，得到的 `path` 是**值槽内部的相对路径**（`0`、`0.1`……），然后把 `row.path` 原样传给 `BlockParam` / `onSelectRow` / `onOpenSearch`。面板侧 `setEventParam` / `setEventValue` 把这个字符串当**根路径**用：

- 编辑 `control.return.value` 子块（`data.text`）的 `text` 参数 → `setParam('0', 'text', …)` → 改的是**根块 0**（`control.return` 自己）的参数；
- 子行的 `data-test-id` 与根行撞号（探针实测 `event-block-row-0` 出现两次），测试钩子与 CSS 选择器都不可信；
- 子槽的「选择积木」→ `ValueSlot` anchor `targetPath: props.path` 指向根行，插入落到根块的槽而不是当前子槽；
- 更深一层：子块自身再带值槽时，`ValueSlot` 的 `onChange` 是**外层**槽的绑定（`BlockRow.tsx:186` 传 `props.onChange`），选「手写代码」会**覆盖外层值槽**；
- 删除/拖动完全不提供（`SlotRowList` 不传 `onDeleteBlock` / 拖拽回调），UI-SPEC §4.5「槽内已有结构化表达式：渲染普通积木子树」只做到一半。

根因是**路径模型没有表达值槽子块的能力**：`flattenEventTree` / `findEventBlock` / `updateNodeAtPath` 只沿 `bodies` 走，`values[*].blocks` 永远不在路径空间里，因此任何以路径为唯一寻址手段的写入都不可能命中槽内节点。

**Fix:**
把值槽纳入路径语法（例如 `0#value.0`：`#slot` 段切换到该值槽的 blocks 容器），并让 `flattenEventTree` / `findEventBlock` / `updateNodeAtPath` / `removeNodeAtPath` / `resolveCombinedChild` 都能解析 `#slot` 段；`ValueSlot` 用「父路径 + `#slotId`」作为子块路径前缀传给 `BlockRow`，而不是重新从 `0` 开始。若不想扩展路径，则必须**阻止**槽内子块的一切写入（只读渲染），并把「嵌套值槽写入」改成按 `(parentPath, slotId)` 显式寻址的回调——但那样 UI-SPEC §4.5 的可编辑语义就保不住，建议走扩展路径。

顺带把 `SlotRowList` 的 `key={row.path}` 换成基于节点身份的稳定 key（与 `BlockTree` 一致），否则同一槽里两次编辑会复用错误的行实例。

---

### CR-03: 内部事件的触发器可以从「中立结构」文本视图绕过只读约束写回

**File:** `packages/libs/editor-impl/src/event/eventPanel.ts:900-927`、`772-811`（对照 `817-834` 的守卫）

**Issue:**
D-12 明确「`@internal` 开头的事件……触发器不可改」，`setTrigger` 也照做了（`eventPanel.ts:823`）。但 `applyTextDraftCore` 把解析出来的 `next.trigger` **无条件**写进模型并发布：

```ts
const next = result.value;           // 来自用户可编辑的文本
this.neutral = next;
this.publish({ …, trigger: next.trigger, … });
```

随后 `save()` 用 `trigger: neutral.trigger` 落盘。于是：打开内部事件 → 切到「中立结构」→ 把 `"trigger"` 改成别的值 →「应用到积木」或直接「保存」→ 内部事件的触发器被改写，事件集的分类/路由假设被破坏。`EventPanelView` 与工具栏的 `readonly` 分支也帮不上忙：`store.readonly` 从初始化就是 `false`，全仓库没有任何地方把它置 `true`（`eventPanel.ts:207`、`EventToolbar.tsx:62-68` 是死代码）。

**Fix:**
在 `applyTextDraftCore` 里保留域不变量：

```ts
const id = this.currentEventId;
const internal = id !== undefined && id.startsWith(EVENT_INTERNAL_ID_PREFIX);
const next = internal && result.value.trigger !== neutral.trigger
  ? { ...result.value, trigger: neutral.trigger }
  : result.value;

if (internal && result.value.trigger !== neutral.trigger) {
  this.publish({ textError: '内部事件的触发器不可修改，已按原触发器应用。' });
}
```

`save()` 再补一层断言（`internal && neutral.trigger !== baseline.trigger` → 拒绝保存），并让 `readonly` 真正由 `currentEventId` 前缀派生，或删掉这个字段与工具栏的只读分支。

---

## Warnings

### WR-01: JSON 参数的值是对象时，编辑一次就退化成 `"[object Object]"`

**File:** `packages/libs/editor-impl/src/event/components/BlockParam.tsx:279-283`、`50-55`

**Issue:** `JsonParam` 只在 `typeof value === 'string'` 时把原文交给弹层，其余一律 `toDisplayText(value)` → `String(obj)` → `"[object Object]"`。`BlockParamKind.Json` 的声明是「原始 JSON / 对象参数……值按原文保存」，中立模型也允许对象；一旦用户点开弹层并确定，对象参数就被替换成这个字符串，原数据无法恢复。
**Fix:** 非字符串时用 `JSON.stringify(value, null, 2)` 作为弹层初始文本，确定时先尝试 `JSON.parse`，成功则写回对象、失败则提示并保留原值。

### WR-02: 短文本参数 Escape 取消后，下一次提交被静默吞掉

**File:** `packages/libs/editor-impl/src/event/components/BlockParam.tsx:176-187`、`215-221`

**Issue:** Escape 把 `cancelled.current = true` 并卸载输入框；React 卸载聚焦元素不会触发 `onBlur`，所以这个标记永远留到下一次编辑。用户再次点击 chip、输入后按 Enter，`commit()` 命中 `cancelled.current` 分支：清标记后直接 `return`，既没 `setEditing(false)` 也没 `onChange` —— 第一次提交丢失，输入框还留在展开状态。
**Fix:** 只在「因 blur 而 commit」的路径检查标记，或在 `setEditing(true)` 时重置 `cancelled.current = false`；更简单的是用一个 `justCancelled` 局部变量在 Escape 的处理函数里同步复位。

### WR-03: `resolveEventInsertAnchor` 无法区分「点了哪个 body / 哪个值槽」

**File:** `packages/libs/editor-impl/src/event/model/search.ts:227-245`；调用点 `packages/libs/editor-impl/src/event/components/BlockRow.tsx:398`、`501-520`

**Issue:** 锚点只带 `targetPath`，body / 槽 id 由函数内部猜：`BodyEnd` 取「第一个空 body」，`ValueSlot` 取「第一个空槽」。`control.if` 的 `then` / `else` 都为空时，`BlockRow` 为两个空 body 各渲染一个「添加子块」按钮，但两者发出的是同一个锚点，点 `else` 下面的按钮会插进 `then`。同一情况下 `data-test-id="event-block-add-child-{path}"` 出现两次，测试选择器也不唯一。
**Fix:** 给 `IEventSearchAnchor` 增加可选的 `bodyId` / `slotId`，由 `BlockRow` 在渲染时带上；`resolveEventInsertAnchor` 优先使用它，缺失时才回退到现在的启发式。

### WR-04: 两个弹层的锚点元素被 `display: none` 隐藏，弹层会挂在视口左上角

**File:** `packages/libs/editor-impl/src/event/event.css:682-684`、`762-764`；`BlockCodePopover.tsx:73-85`；`BlockSearchPopover.tsx:180-197`

**Issue:** `.eevent-code-anchor` 与 `.eevent-search-anchor` 都是 `display: none`。antd `Popover`（`@rc-component/trigger`）靠测量触发元素矩形定位，元素没有盒子时只能拿到 `0×0` 矩形，`placement="bottomLeft"` 退化为页面原点。jsdom 不应用 CSS，所以测试发现不了；真机上手写 JS / 积木搜索弹层会离开所在行飘到角落。
**Fix:** 改成 `.eevent-code-anchor { display: inline-block; width: 0; height: 0; }`（搜索锚点同理），或把锚点放到 chip / 行尾按钮上（`Popover` 包住真实触发元素、继续用受控 `open`）。

### WR-05: 真实格式视图在撤销 / 改触发器后不再重算，展示的文本与「会写入的内容」不一致

**File:** `packages/libs/editor-impl/src/event/eventPanel.ts:361-394`、`1013-1038`

**Issue:** D-02 要求真实格式「看到的就是会写入的」。`translateRealText` 只在 `setViewMode(Real)` 与「重试」时调用；`applySnapshot`（撤销 / 重做）和 `applyTrigger` 都会改模型，却不刷新 `realText`。用户在真实格式视图里按 Ctrl+Z（外壳全局撤销），左侧仍是旧文本；此时复制出来的是过期内容。
**Fix:** 在 `applySnapshot` / `applyTrigger`（以及任何在 `viewMode === Real` 时的模型变更入口）末尾调用 `if (this.store.state.viewMode === EventViewMode.Real) this.translateRealText();`。

### WR-06: 并发 `openEvent` 会互相覆盖切换弹窗的 resolve，先发起的那次永远悬着

**File:** `packages/libs/editor-impl/src/event/eventPanel.ts:714-766`、`1402-1408`

**Issue:** `requestSwitchChoice` 把 resolver 存在单个字段 `switchDialogResolve` 上。用户先后点事件 A、B（两次 `onOpenEvent` 都是 `void this.openEvent(...)`），两个调用都在脏状态下各弹一次框：第二次覆盖第一次的 resolver，第一次的 Promise 再无结算路径，标签的 `openEvent` 永远挂着；用户点一次「保存并切换」也只唤醒其中一个。另外两次 `await eventSet.read` 没有请求序号，先发后到会覆盖 `currentEventId`，显示的可能不是最后点的事件。
**Fix:** 增加一个递增的 `openSeq` 令牌，`await` 返回后若令牌已过期就直接丢弃结果；`requestSwitchChoice` 在已有未决 resolver 时直接返回同一个 Promise（或先以 Cancel 结算旧的），保证 resolver 是单实例且不被覆盖。

### WR-07: 拖动 / 键盘移动后 `selectedPath` 不重映射，选中高亮落到别的块上

**File:** `packages/libs/editor-impl/src/event/eventPanel.ts:1090-1104`

**Issue:** `moveBlock` 更新树与 rows，但 `selectedPath` 保持旧字符串。移动之后同一个路径往往指向另一块（甚至是被移动块的新邻居），选中条会「跳」到用户没选过的行；`deleteBlock` 已经处理了删除导致的失效，移动这里漏了。
**Fix:** 移动成功后按被移动节点的新位置重算路径并 `selectRow(newPath)`；若选中的是子树内部节点，按相对位移换算，换算不出来就 `selectRow(null)`。

### WR-08: 注册表公开接口对 `null` / `undefined` 会抛异常，违背「失败返回诊断、不抛异常」的契约

**File:** `packages/libs/editor-impl/src/event/registry/registry.ts:315-317`、`397-420`

**Issue:** `validatePack(pack)` 第一行就 `typeof pack.id`，`registerBlock(schema)` 先读 `schema.type`。宿主传 `null`（例如把一个内容为 `null` 的 JSON 积木包直接 `registerPack(JSON.parse(text))` —— D-07 明确允许将来这样用）时抛 `TypeError`，而不是返回 `{ ok: false, diagnostics }`。现有测试只覆盖了 `blocks: null`。
**Fix:** 入口先判空：`if (!pack || typeof pack !== 'object') return { ok: false, diagnostics: [pack.invalid-shape], registeredBlockTypes: [] };`；`registerBlock` 同理。

### WR-09: 注入能力的返回值未经校验就写进模型，坏坐标会让面板卡死

**File:** `packages/libs/editor-impl/src/event/eventPanel.ts:1111-1144`，配合 `361-394`、`858-867`

**Issue:** `pickPoint` 直接把 `{ x: result.x, y: result.y }` 交给 `setParam`。`setEventParam` 只在「参数值本身是非有限数」时拒绝，对象里的 `NaN` 能存进去；紧接着 `publish({ dirty: this.isDirty() })` → `computeDirty` → `serializeNeutralEvent` → `normalizeNeutralEvent` 抛 `参数值不得为 NaN / Infinity`。异常发生在 `this.neutral = next` **之后**、且位于 `opener.open().then(...)` 回调里：面板从此每次 `isDirty` 都抛，`save`/`publish` 全部失效，同时产生一条未处理的 Promise rejection。
另外 `opener.open({ title: … })` 从不传当前值（`IPointSelectOpenRequest.x/y`、`IAssetPickerOpenRequest.selectedIds`），选点 / 选素材永远从零开始，确认后会把已有坐标/素材覆盖掉。
**Fix:** 对能力返回值做有限性校验（`Number.isFinite(result.x) && Number.isFinite(result.y)`，否则写通知行并返回）；把当前值作为 `x/y`、`selectedIds` 传入；并让 `serializeNeutralEvent` 的调用方在写入前先校验（见 WR-10）。

### WR-10: `serializeNeutralEvent` 在多条没有 try/catch 的路径上被调用

**File:** `packages/libs/editor-impl/src/event/eventPanel.ts:361-394`、`888-960`、`858-867`

**Issue:** `applySnapshot` / `applyTrigger` / `discardTextDraft` / `revertTextDraft` / `computeDirty` 都直接调 `serializeNeutralEvent`，而它在遇到不可序列化值时会抛。`openEvent` 里有一次 `normalizeNeutralEvent` 兜住了转译器输出，但撤销记录里的快照（来自外部转译器 / 之前状态）没有。异常会从 `undo()` / 工具栏点击里穿出去，`UndoSystem` 也没兜。
**Fix:** 让 `serializeNeutralEvent` 返回结果对象（或提供 `trySerializeNeutralEvent`），在这些内部入口用「失败→保留上一份 `textBaseline` + 通知行报错」的方式降级，别让不可序列化的快照把面板打死。

### WR-11: 改触发器后 `textBaseline` 不更新，「中立结构」视图会悄悄把触发器改回去

**File:** `packages/libs/editor-impl/src/event/eventPanel.ts:817-834`（对照 `1013-1038`、`933-946`）

**Issue:** `setTrigger` 只改 `neutral` 与 `state.trigger`，不重算 `textBaseline` / `textDraft`。停留在「中立结构」视图时，工具栏仍可改触发器：文本里还是旧触发器；用户点「应用到积木」→ 解析旧文本 → 用旧 `trigger` 覆盖新值（还会登记一条 `ReplaceTree` 撤销），没有任何提示；而直接点「保存」又保留新触发器。同一状态两条路径结果相反。
**Fix:** `setTrigger` 成功后按新树重新序列化并同时更新 `textBaseline` / `textDraft`（若当前不在中立视图也保持一致），或在 `applyTextDraftCore` 中把「文本里的 trigger 与 `state.trigger` 不一致」当作错误提示而不是静默应用。

### WR-12: 切换事件不重置搜索状态，旧锚点可能在新事件里生效

**File:** `packages/libs/editor-impl/src/event/eventPanel.ts:748-760`

**Issue:** `openEvent` 的 `publish` 重置了 `notice`、`textDraft`、`realText`、`viewMode`，但没有重置 `search`。若搜索弹层在切换瞬间仍处于打开状态（例如经代码路径 / 外部 `openEvent` 调用触发，未经过 antd 的 outside-click），新事件会带着上一个事件的 `anchor.targetPath` 打开搜索；一旦新事件在同一路径上有块，插入就会落到那里。
**Fix:** `openEvent` 里一并 `search: { open: false, query: '', groups: [], anchor: null }`。

### WR-13: 与 UI-SPEC 的交互 / 文案漂移

**File:** `packages/libs/editor-impl/src/event/components/EventList.tsx:93-153`、`EventListItem.tsx:77-82`、`EventToolbar.tsx:62-68`、`EventEditorView.tsx:54-72`

**Issue:** 三处契约未落地或文案不一致：
1. §1 要求事件列表支持 `↑` / `↓` 移动选中、`Delete` 触发删除确认；实现只有行内 `Enter` 打开，没有列表级键盘导航。
2. §3 要求保存按钮在「结构文本存在未应用且非法的修改」时禁用；实现只在点击保存时才报错（行为可接受，但契约写的是禁用 + `title` 说明）。
3. 空态正文是「从左侧选择一个事件开始编辑。」，契约是「在左侧选择一个事件，或点击上方的 + 创建。」；读取失败状态块把「事件读取失败」当标题、又把 `notice`（本身以「事件读取失败：」开头）当原因，页面上重复一次。§3 的「保存失败用 Destructive 文字」也没做（通知行统一 Muted）。

**Fix:** 补列表 `onKeyDown`（在同级列表内移动焦点并用 `aria-activedescendant` 或直接 focus 行）；保存禁用条件加 `textError !== null && textDraft !== textBaseline`；按 Copywriting 表改空态文案，并让错误原因只保留 `{原因}`（去掉前缀）。

---

## Info

### IN-01: `readonly` 状态字段是死代码

**File:** `packages/libs/editor-impl/src/event/eventPanel.ts:207`、`types.ts:511`、`EventToolbar.tsx:62-68`
**Issue:** `IEventPanelViewState.readonly` 初始化后从未被写成 `true`；`IEventToolbarProps.readonly` 的整条「只读无法保存」分支与此依赖的 `title` 都不会出现。唯一生效的只读约束是 `setTrigger` 里的前缀判断与 `EventToolbar` 自己的 `internal` 计算。
**Fix:** 真正由 `currentEventId` 派生 `readonly`（若确实没有整事件只读语义则删掉字段与分支，避免误导）。

### IN-02: `validateEventTrigger` 在生产代码里从未被调用

**File:** `packages/libs/editor-impl/src/event/model/validation.ts:72-77`
**Issue:** 只有测试引用它；`setTrigger` 与文本应用路径都不校验触发器形状，空串 / 含空白都能写回。
**Fix:** 在 `setTrigger` 与 `applyTextDraftCore` 里使用它，失败走通知行。

### IN-03: `IBlockSearchPopoverProps.anchor` 未被使用

**File:** `packages/libs/editor-impl/src/event/components/BlockSearchPopover.tsx:52`、`types.ts:1137-1145`
**Issue:** 组件不读 `targetPath`，锚点只存在面板 store 里。保留会让人误以为弹层自己负责插入定位。
**Fix:** 删掉该 prop，或让它决定弹层锚定位置。

### IN-04: schema 快照只在初始化发布一次，搜索用的却是实时注册表

**File:** `packages/libs/editor-impl/src/event/eventPanel.ts:456-458`、`1151-1153`
**Issue:** `groupSearch` 每次读 `registry.listSchemas()`（实时），但 `state.schemas` 只在 `initialize` 发布。宿主在面板打开后注册新 pack，搜索能搜到、插入也成功，积木树却按「未知积木」渲染，直到重开面板。
**Fix:** 插入成功后 `publishSchemas()`，或在 `onSwitchIn` / 每次搜索前同步一次快照。

### IN-05: 值槽插入后选中的是父行，不是新块

**File:** `packages/libs/editor-impl/src/event/eventPanel.ts:1208-1239`
**Issue:** `newPath = location.parentPath`，与 UI-SPEC §6「插入后选中新块」不一致（`AfterRow` / `BodyEnd` 两条路径都正确选中新块）。
**Fix:** 等路径模型支持值槽子块（CR-02）后，用 `setValue` 生成的新路径选中；在那之前至少不要选中父行以免误解。

### IN-06: 事件 id 等字段的 `title` 与 `data-test-id` 细节偏离契约

**File:** `packages/libs/editor-impl/src/event/components/EventListItem.tsx:60-70`、`EventToolbar.tsx:133-146`
**Issue:** 列表行 `title` 用的是事件 id，删除按钮的 `title` 是「删除事件「{id}」」，而契约要求图标按钮 `title` 恒为「删除事件」+ 内部事件「内部事件不能删除。」；工具栏 id 的 test id 用了提案里没有的 `event-id`。属于可维护性/测试契约漂移。
**Fix:** 统一按 `06-UI-SPEC.md` 的 `data-test-id` 提案与 Copywriting 表取值。

### IN-07: 通知行文案不会自动清空

**File:** `packages/libs/editor-impl/src/event/eventPanel.ts:801`、`999`、`1003`
**Issue:** 「已保存」/「已复制」写进 `notice` 后一直显示，直到下一次保存或打开事件；契约里它是短提示。
**Fix:** 复用 `EventRealTextView` 的 2 秒复位模式，或在下一次任何编辑动作开始时清空。

### IN-08: 演示宿主的选点 / 素材能力返回固定值

**File:** `packages/apps/editor-dev/src/demo/eventDemo.ts:269-289`
**Issue:** `open(request)` 只回 `request.x ?? 0`，而面板不传当前值（WR-09），所以演示里点「选择坐标」必然把坐标改成 `(0, 0)`，点「选择素材」必然变成 `bgm-1, bgm-2`，人工验收时容易被误判为实现坏了。
**Fix:** 演示能力从事件模型里读当前值回填，或至少在标题里说明是模拟。

---

## 结论

- 三条 BLOCKER 都在「写入路径」上，且都能在真实交互中触发，建议优先修 CR-01（丢用户数据）、CR-02（改错节点）、CR-03（破坏宿主对内部事件的假设），并为每条补一条会失败的回归用例。
- 撤销屏障与 `eventId` 守卫本身经核对是正确的：屏障只会进 undo 栈、`UndoSystem.redo` 不会遇到它，`addUndoContext` 会清空 redo 栈，跨事件记录在屏障之后不可达。
- 拖拽指针生命周期（`setPointerCapture` / `pointercancel` / `Escape` / 卸载取消 rAF）整体正确，唯一问题是 CR-01 让「合法落点」执行了删除语义。
- 建议顺手把 CR-02 的路径模型扩展写进接口计划，否则后续表格 / 地图接事件时同样无法定位槽内节点。

---

_Reviewed: 2026-11-15T19:40:00Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
