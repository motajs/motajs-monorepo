---
phase: 06-event-editor
verified: 2026-11-15T12:14:41Z
status: gaps_found
score: 15/22 must-haves verified
covered_files:
  - ".dependencyCruiser.cjs"
  - ".planning/REQUIREMENTS.md"
  - ".planning/ROADMAP.md"
  - ".planning/phases/06-event-editor/06-01-PLAN.md"
  - ".planning/phases/06-event-editor/06-01-SUMMARY.md"
  - ".planning/phases/06-event-editor/06-02-PLAN.md"
  - ".planning/phases/06-event-editor/06-02-SUMMARY.md"
  - ".planning/phases/06-event-editor/06-03-PLAN.md"
  - ".planning/phases/06-event-editor/06-03-SUMMARY.md"
  - ".planning/phases/06-event-editor/06-04-PLAN.md"
  - ".planning/phases/06-event-editor/06-04-SUMMARY.md"
  - ".planning/phases/06-event-editor/06-05-PLAN.md"
  - ".planning/phases/06-event-editor/06-05-SUMMARY.md"
  - ".planning/phases/06-event-editor/06-06-PLAN.md"
  - ".planning/phases/06-event-editor/06-06-SUMMARY.md"
  - ".planning/phases/06-event-editor/06-07-PLAN.md"
  - ".planning/phases/06-event-editor/06-07-SUMMARY.md"
  - ".planning/phases/06-event-editor/06-08-PLAN.md"
  - ".planning/phases/06-event-editor/06-08-SUMMARY.md"
  - ".planning/phases/06-event-editor/06-09-PLAN.md"
  - ".planning/phases/06-event-editor/06-09-SUMMARY.md"
  - ".planning/phases/06-event-editor/06-10-PLAN.md"
  - ".planning/phases/06-event-editor/06-10-SUMMARY.md"
  - ".planning/phases/06-event-editor/06-11-PLAN.md"
  - ".planning/phases/06-event-editor/06-11-SUMMARY.md"
  - ".planning/phases/06-event-editor/06-12-PLAN.md"
  - ".planning/phases/06-event-editor/06-12-SUMMARY.md"
  - ".planning/phases/06-event-editor/06-13-PLAN.md"
  - ".planning/phases/06-event-editor/06-13-SUMMARY.md"
  - ".planning/phases/06-event-editor/06-14-PLAN.md"
  - ".planning/phases/06-event-editor/06-14-SUMMARY.md"
  - ".planning/phases/06-event-editor/06-CONTEXT.md"
  - ".planning/phases/06-event-editor/06-COVERAGE.md"
  - ".planning/phases/06-event-editor/06-DISCUSSION-LOG.md"
  - ".planning/phases/06-event-editor/06-INTERFACE-NAME.md"
  - ".planning/phases/06-event-editor/06-PATTERNS.md"
  - ".planning/phases/06-event-editor/06-RESEARCH.md"
  - ".planning/phases/06-event-editor/06-REVIEW.md"
  - ".planning/phases/06-event-editor/06-UAT.md"
  - ".planning/phases/06-event-editor/06-UI-SPEC.md"
  - ".planning/phases/06-event-editor/06-VALIDATION.md"
  - "packages/apps/editor-dev/src/__tests__/devHostEvent.test.tsx"
  - "packages/apps/editor-dev/src/demo/eventDemo.ts"
  - "packages/apps/editor-dev/src/main.tsx"
  - "packages/libs/editor-impl/package.json"
  - "packages/libs/editor-impl/src/event/__tests__/blockDrag.test.tsx"
  - "packages/libs/editor-impl/src/event/__tests__/blockSearch.test.tsx"
  - "packages/libs/editor-impl/src/event/__tests__/blockTree.test.tsx"
  - "packages/libs/editor-impl/src/event/__tests__/eventPanel.test.tsx"
  - "packages/libs/editor-impl/src/event/__tests__/eventPanelSwitch.test.tsx"
  - "packages/libs/editor-impl/src/event/__tests__/eventPanelText.test.tsx"
  - "packages/libs/editor-impl/src/event/__tests__/eventPanelType.test.ts"
  - "packages/libs/editor-impl/src/event/__tests__/eventPanelUndo.test.tsx"
  - "packages/libs/editor-impl/src/event/__tests__/eventSet.test.ts"
  - "packages/libs/editor-impl/src/event/__tests__/fixtures.eventSet.ts"
  - "packages/libs/editor-impl/src/event/__tests__/fixtures.ts"
  - "packages/libs/editor-impl/src/event/__tests__/model.normalize.test.ts"
  - "packages/libs/editor-impl/src/event/__tests__/model.serialize.test.ts"
  - "packages/libs/editor-impl/src/event/__tests__/model.tree.test.ts"
  - "packages/libs/editor-impl/src/event/__tests__/model.validation.test.ts"
  - "packages/libs/editor-impl/src/event/__tests__/registry.test.ts"
  - "packages/libs/editor-impl/src/event/__tests__/translator.test.ts"
  - "packages/libs/editor-impl/src/event/components/BlockCodePopover.tsx"
  - "packages/libs/editor-impl/src/event/components/BlockParam.tsx"
  - "packages/libs/editor-impl/src/event/components/BlockRow.tsx"
  - "packages/libs/editor-impl/src/event/components/BlockSearchPopover.tsx"
  - "packages/libs/editor-impl/src/event/components/BlockTree.tsx"
  - "packages/libs/editor-impl/src/event/components/EventCreateRow.tsx"
  - "packages/libs/editor-impl/src/event/components/EventDeleteDialog.tsx"
  - "packages/libs/editor-impl/src/event/components/EventEditorView.tsx"
  - "packages/libs/editor-impl/src/event/components/EventList.tsx"
  - "packages/libs/editor-impl/src/event/components/EventListItem.tsx"
  - "packages/libs/editor-impl/src/event/components/EventPanelView.tsx"
  - "packages/libs/editor-impl/src/event/components/EventRealTextView.tsx"
  - "packages/libs/editor-impl/src/event/components/EventStatusBlock.tsx"
  - "packages/libs/editor-impl/src/event/components/EventSwitchDialog.tsx"
  - "packages/libs/editor-impl/src/event/components/EventTextView.tsx"
  - "packages/libs/editor-impl/src/event/components/EventToolbar.tsx"
  - "packages/libs/editor-impl/src/event/components/index.ts"
  - "packages/libs/editor-impl/src/event/constants.ts"
  - "packages/libs/editor-impl/src/event/event.css"
  - "packages/libs/editor-impl/src/event/eventPanel.ts"
  - "packages/libs/editor-impl/src/event/eventPanelType.ts"
  - "packages/libs/editor-impl/src/event/eventSet.ts"
  - "packages/libs/editor-impl/src/event/index.ts"
  - "packages/libs/editor-impl/src/event/model/drag.ts"
  - "packages/libs/editor-impl/src/event/model/index.ts"
  - "packages/libs/editor-impl/src/event/model/normalize.ts"
  - "packages/libs/editor-impl/src/event/model/search.ts"
  - "packages/libs/editor-impl/src/event/model/serialize.ts"
  - "packages/libs/editor-impl/src/event/model/tree.ts"
  - "packages/libs/editor-impl/src/event/model/validation.ts"
  - "packages/libs/editor-impl/src/event/registry/builtin.ts"
  - "packages/libs/editor-impl/src/event/registry/index.ts"
  - "packages/libs/editor-impl/src/event/registry/registry.ts"
  - "packages/libs/editor-impl/src/event/types.ts"
covered_digest: "v1:sha256:f3875004ffc01ee2f785d9c8144f733b772e21276670b24f805c6eab182937cc"
behavior_unverified: 0
overrides_applied: 0
gaps:
  - truth: "拖动重排必须保留被拖动子树（用户可用积木搭建 / 修改事件脚本）"
    status: failed
    severity: BLOCKER
    reason: "CR-01：moveEventBlock 用「移除源节点之前」算出的目标父路径去插回。源在前、目标父在后时，remove 后同一位置的根下标整体前移一位，目标路径失效；findEventBlock 返回 null，insertEventBlock 原样返回 without，被拖块静默消失。"
    artifacts:
      - path: "packages/libs/editor-impl/src/event/model/tree.ts"
        issue: "resolveMoveTarget（249-317）在未移除的树上算 target.parentPath；moveEventBlock（500-527）519-526 先 removeNodeAtPath 再 insertEventBlock(without, node, target.parentPath, target.bodyId, destinationIndex)。按代码推演：blocks=[A, B(loop)]、moveEventBlock(blocks,'0',2,1) 得到 target.parentPath='1'，移除 A 后根数组只剩 B（长度 1），findEventBlock([B],'1') 为 null，返回 [B] —— A 丢失。canDropEventBlock（589-601）复用 resolveMoveTarget，仍返回 true，插入线是合法色。"
      - path: "packages/libs/editor-impl/src/event/components/BlockTree.tsx"
        issue: "413-428 只以 moved !== blocks 判定移动成功并回调 onMoveBlock；返回「少了源块」的树也被当成成功，面板再执行一次同样移动并登记 Move 撤销。"
    missing:
      - "目标容器按对象身份定位，或在移除后重算目标路径；定位失败必须返回原树（绝不返回少节点的树）"
      - "moveEventBlock 增加节点总数守恒兜底（findEventSubtree(blocks, fromPath).length 不变）"
      - "补回归用例：根 0 拖进根 1 的 body、根 0 拖进根 2 的 body"

  - truth: "结构化值槽里的子块可被正确编辑（参数 / 值槽写入命中被操作的那一块）"
    status: failed
    severity: BLOCKER
    reason: "CR-02：值槽子块用槽内相对路径（始终从 0 开始）当根路径回传，路径模型（flatten / find / update / remove）只沿 bodies 走、从不进入 values[*].blocks，因此任何槽内子块的写入都落到根块或外层值槽上。"
    artifacts:
      - path: "packages/libs/editor-impl/src/event/components/BlockRow.tsx"
        issue: "SlotRowList（96-115）用 flattenEventTree(slot.blocks) 单独压平并把 row.path 原样交给 BlockRow，未加父路径前缀；BlockRow 443-454 把 row.path 传给 BlockParam.onChange，521-537 把 row.path 传给 ValueSlot；ValueSlot 181-190 又把外层 props.onChange 当作嵌套槽的 onValueChange。结果：data-test-id 与根行撞号（event-block-row-0 出现两次），子块参数编辑写根块，嵌套值槽「手写代码」覆盖外层槽。"
      - path: "packages/libs/editor-impl/src/event/model/tree.ts"
        issue: "flattenEventTree（324-367）只经 getCombinedChildren(node)（62-74，仅 bodies）；findEventBlock（375-392）/ updateNodeAtPath（137-164）/ removeNodeAtPath（172-193）同样只解析 bodies 段，值槽子块永远不在路径空间里。"
      - path: "packages/libs/editor-impl/src/event/eventPanel.ts"
        issue: "setParam（1046-1060）/ setValue（1068-1082）把传入 path 当根路径交给 setEventParam / setEventValue，于是槽内子块发来的相对路径命中的是根节点。insertBlock（1208-1217）把插入后选中设为 location.parentPath，也证实槽内新块没有可寻址路径。"
    missing:
      - "把值槽纳入路径语法（如 0$value.0），让 flatten / find / update / remove / resolveCombinedChild / insert 都能解析槽段"
      - "ValueSlot 用「父路径 + slotId」作为子块路径前缀传给 BlockRow，而不是重新从 0 开始"
      - "SlotRowList 的 key 改为基于节点身份的稳定 key（当前用 row.path，见 BlockRow.tsx:101）"
      - "补回归用例：control.return 的 value 槽内放 data.text，改子块 text 只改子块；子块再带值槽时不覆盖外层槽"

  - truth: "内部事件（@internal）的触发器不可修改（D-12 / Plan 10 must-have）"
    status: failed
    severity: BLOCKER
    reason: "CR-03：setTrigger 有前缀守卫，但 applyTextDraftCore 把用户编辑的文本解析结果（含 trigger）无条件写进模型并发布，save 随后按 neutral.trigger 落盘；store.readonly 从初始化起恒为 false，没有任何代码把它置 true。"
    artifacts:
      - path: "packages/libs/editor-impl/src/event/eventPanel.ts"
        issue: "applyTextDraftCore（900-927）913-924：next = result.value；this.neutral = next；publish({ trigger: next.trigger })，无内部事件判断。save（772-811）779-781 先应用文本草稿，再 799 以 neutral.trigger 调 eventSet.write。setViewMode（1013-1038）1018-1020 在离开中立视图时也会应用草稿，因此仅切换视图就提交被改的触发器。setTrigger 的守卫在 817-834。readonly 初始化见 207。"
      - path: "packages/libs/editor-impl/src/event/components/EventToolbar.tsx"
        issue: "62-68 的 readonly 禁用分支依赖 props.readonly，而 EventEditorView.tsx:155 传入 state.readonly 永远 false，该分支为死代码；UI 上唯一的只读约束是 internal 前缀派生（124）。"
    missing:
      - "applyTextDraftCore 对内部事件保留原 trigger（写通知行说明），save 再加一层「internal 且 trigger 与基线不一致则拒绝保存」断言"
      - "readonly 由 currentEventId 前缀真正派生，或删除该字段与工具栏死分支"
      - "补回归用例：打开 @internal 事件 → 中立结构改 trigger → 应用 / 保存 → 触发器保持原值"

  - truth: "积木搜索的三种插入位置各自命中被点击的 body / 值槽（Plan 09 must-have）"
    status: partial
    severity: WARNING
    reason: "WR-03：IEventSearchAnchor 只带 targetPath；resolveEventInsertAnchor 对 BodyEnd 猜「第一个空 body」、对 ValueSlot 猜「第一个空槽」。control.if 的 then / else 都为空时，BlockRow 为两个 body 各渲染一个「添加子块」按钮，两个按钮发出同一锚点，点 else 下面的按钮会插进 then；data-test-id 也重复。"
    artifacts:
      - path: "packages/libs/editor-impl/src/event/model/search.ts"
        issue: "227-236：BodyEnd 取 bodyIds.find(empty) 或最后一个，无法区分用户点的是哪个 body；238-245：ValueSlot 取第一个空槽。"
      - path: "packages/libs/editor-impl/src/event/components/BlockRow.tsx"
        issue: "460-475 行尾 + 与 501-520 空 body 按钮都只发 { kind: BodyEnd, targetPath: row.path }；501-520 的 data-test-id 在两个空 body 时重复。"
    missing:
      - "IEventSearchAnchor 增加可选 bodyId / slotId，BlockRow 渲染时带上；resolveEventInsertAnchor 优先使用，缺失才回退现有启发式"
      - "补用例：then / else 都为空时点 else 下的按钮，插入落 else"

  - truth: "保存按钮在「结构文本存在未应用且非法的修改」时禁用（Plan 10 / UI-SPEC §3）"
    status: partial
    severity: WARNING
    reason: "UI-SPEC:203 要求禁用条件包含「结构文本存在未应用且非法的修改」，实现只把 readonly / saving / !dirty 作为禁用原因；textError 不参与，只有点击保存时才在 save() 里报错。"
    artifacts:
      - path: "packages/libs/editor-impl/src/event/components/EventToolbar.tsx"
        issue: "62-68 resolveSaveDisabledReason 仅接收 readonly / saving / dirty；125 计算 disabledReason；EventEditorView.tsx:150-160 未向工具栏传 textError / textDraft / textBaseline。"
    missing:
      - "工具栏接收 textError 与「草稿 ≠ 基线」标志，按 UI-SPEC 增加第四个禁用原因并写进 title"
      - "补用例：中立文本改成非法 JSON 后保存按钮 disabled"

  - truth: "注册表对任何非法输入都返回诊断、不抛异常（D-07 / Plan 04）"
    status: partial
    severity: WARNING
    reason: "WR-08：validatePack 第一行读 pack.id，registerBlock 先读 schema.type；宿主把 JSON.parse('null') 直接传给 registerPack，或以 null 调 registerBlock 时抛 TypeError，而不是返回 { ok:false, diagnostics }。D-07 明确允许将来由宿主读 JSON 后调用同一个 registerPack。"
    artifacts:
      - path: "packages/libs/editor-impl/src/event/registry/registry.ts"
        issue: "315-317 validatePack(pack) 直接 typeof pack.id；397-398 registerBlock(schema) 直接 schema.type；401-408 / 410-420 的入口没有非空对象判断。现有测试只覆盖 blocks: null。"
    missing:
      - "registerPack / registerBlock / replacePack 入口先判 null / 非对象，失败返回 pack.invalid-shape 诊断"
      - "补用例：registerPack(null as unknown as IEventBlockPack)"

  - truth: "参数值按原文保存，数字 / 短文本每次编辑只提交一次（Plan 07 E5）"
    status: partial
    severity: WARNING
    reason: "WR-01：JSON 参数的值是对象时，芯片文本走 String(obj) 变成 [object Object]，用户一旦打开弹层并确定，对象参数被替换成该字符串，原数据不可恢复。WR-02：短文本 Escape 把 cancelled 置位后输入框卸载，下一次提交命中 cancelled 分支被静默吞掉，输入框留在展开态。"
    artifacts:
      - path: "packages/libs/editor-impl/src/event/components/BlockParam.tsx"
        issue: "50-55 toDisplayText 对非字符串统一 String(value)；279-283 JsonParam 非字符串时把 [object Object] 作为弹层初值；176-187 commit 在 cancelled 为真时直接 return；215-221 Escape 只置位不复位。"
    missing:
      - "JSON 参数用 JSON.stringify(value, null, 2) 作弹层初值，确认时先 JSON.parse，失败提示并保留原值"
      - "setEditing(true) 时重置 cancelled，或只让 blur 路径检查该标记"
      - "补用例：对象 JSON 参数编辑后仍为对象；Escape 后再次编辑 Enter 能提交"

  - truth: "真实格式视图「看到的就是会写入的」（D-02 / Plan 11）"
    status: partial
    severity: WARNING
    reason: "WR-05：translateRealText 只在 setViewMode(Real) 与「重试」时调用。停留在真实格式视图时按 Ctrl+Z（外壳全局撤销）或改触发器都会改模型，却不刷新 realText；左侧仍是旧文本，此时复制出来的是过期内容。"
    artifacts:
      - path: "packages/libs/editor-impl/src/event/eventPanel.ts"
        issue: "applySnapshot（361-377）与 applyTrigger（383-394）改 neutral 并发布，但没有 viewMode === Real 时重算 realText；translateRealText 在 965-979，仅 setViewMode（1037）与 retryTranslate（984-986）调用。"
    missing:
      - "在 applySnapshot / applyTrigger 以及任何 Real 视图下的模型变更末尾重算 realText"
      - "补用例：真实格式视图 → Ctrl+Z → pre 文本与当前树一致"

  - truth: "注入能力的返回值不得把面板写死（数字非有限值不写模型，Plan 07 E5）"
    status: partial
    severity: WARNING
    reason: "WR-09：pickPoint 把 { x: result.x, y: result.y } 直接交给 setParam。setEventParam 只在「参数值本身是非有限数」时拒绝，对象里的 NaN 能存进去；随后 isDirty → serializeNeutralEvent → normalizeNeutralEvent 抛错，异常发生在状态已写之后，面板之后每次 isDirty 都抛。"
    artifacts:
      - path: "packages/libs/editor-impl/src/event/eventPanel.ts"
        issue: "1111-1124 pickPoint 与 1131-1144 pickAsset 未校验返回值，也未把当前值传给 opener；setParam 1046-1060 经 setEventParam（tree.ts:537-554）只做顶层 typeof number 的有限性检查。"
    missing:
      - "对 result.x / result.y 做 Number.isFinite 校验，失败写通知行并返回"
      - "把当前坐标 / 已选素材作为 x、y、selectedIds 传入 opener"
      - "异常入口先校验再写模型（配合 WR-10）"

  - truth: "UI-SPEC 交互与文案契约（列表键盘、未选事件空态、错误文案）"
    status: partial
    severity: WARNING
    reason: "WR-13：UI-SPEC §1 要求事件列表 ↑/↓ 移动选中、Delete 触发删除确认，实现只有行内 Enter；未选事件空态正文是「从左侧选择一个事件开始编辑。」而契约是「在左侧选择一个事件，或点击上方的 + 创建。」；错误状态把「事件读取失败」当标题又把同前缀的 notice 当原因，页面重复。"
    artifacts:
      - path: "packages/libs/editor-impl/src/event/components/EventList.tsx"
        issue: "93-153 没有列表级 onKeyDown / aria-activedescendant；列表与行只处理打开与删除按钮。"
      - path: "packages/libs/editor-impl/src/event/components/EventEditorView.tsx"
        issue: "65-71 空态正文与 Copywriting Contract（06-UI-SPEC.md:365）不一致；54-62 heading 与 notice 原因重复。"
    missing:
      - "补列表键盘导航（↑/↓/Enter/Delete，内部事件 Delete 无动作）"
      - "按 Copywriting Contract 改空态文案；错误原因去掉重复前缀"

human_verification:
  - test: "UAT §1：开发宿主打开 custom-1 → 改参数 / 插入积木 / 拖动 / 改触发器 → 保存 → 切到 custom-2 再切回 custom-1 → 三视图切换 → 复制真实格式"
    expected: "改动保留、未保存标记清除、真实格式与积木一致、复制成功并 2 秒后恢复按钮文案"
    why_human: "jsdom 不应用 CSS、不提供真实剪贴板与布局；保存 / 重开已由 devHostEvent 测试覆盖，但真实浏览器交互需人工确认"
  - test: "UAT §2：粘贴 520 块事件，测试滚动、拖动、键盘重排、折叠"
    expected: "滚动流畅、拖动跟手、插入线实时、键盘移动与 aria-live 播报正常，不卡死"
    why_human: "性能与手感无法用单测衡量；存在 CR-01 时拖动还可能丢块"
  - test: "UAT §3：打开 @internal/demo-map，检查触发器只读、删除禁用、正文可编辑"
    expected: "触发器位置只显示锁 + 原值；删除按钮禁用；正文参数可改"
    why_human: "需要真实宿主与视觉确认；注意 CR-03 的文本视图绕过不在原 UAT 步骤内"
  - test: "CR-03 复现：打开 @internal/demo-map → 切「中立结构」→ 把 trigger 改成其它值 →「应用到积木」或「保存」→ 重新打开"
    expected: "修复后：触发器保持原值并提示不可修改；当前代码预期会改掉内部事件触发器（用于确认缺陷，不作为通过标准）"
    why_human: "真实宿主下走完整 UI 事件链才能确认绕过路径；自动化测试未覆盖"
  - test: "WR-04：在真实浏览器打开手写 JS 弹层与积木搜索弹层"
    expected: "弹层贴着所在行 / 按钮出现，而不是飘到视口左上角"
    why_human: "两个锚点元素是 display:none，jsdom 不做布局测量，只有真实浏览器可观察"
---

# Phase 6: 事件编辑器 Verification Report

**Phase Goal:** 用户可编辑事件脚本（Blockly）。**Per CONTEXT.md D-05，Blockly 被自研缩进树积木编辑器取代，CONTEXT 为权威口径**：本报告按「自研一行一块、缩进为子块的事件脚本编辑器」验收，ROADMAP / REQUIREMENTS 中的 “Blockly” 字样视为过时文案。
**Verified:** 2026-11-15T12:14:41Z
**Status:** gaps_found
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | ROADMAP SC1：用户可打开事件编辑器 | ✓ VERIFIED | `createEventPanelType`（eventPanelType.ts:65-80，冻结、id `event-editor`）→ `editor-dev/src/main.tsx:57-58` 注册面板类型 + 两个演示菜单；`devHostEvent.test.tsx:140-148` 打开 `custom-1` 并渲染树；未声明 canOpen/createOpenParam，与 D-14 一致 |
| 2 | ROADMAP SC2：用户可用积木搭建 / 修改事件脚本 | ✗ FAILED | 基础插入 / 参数 / 保存可用（blockSearch、blockTree、devHostEvent 测试通过），但 CR-01 拖动丢块、CR-02 槽内子块写到错误节点、WR-03 多空 body 插入错位 —— 三条都在「搭建 / 修改」主路径上 |
| 3 | ROADMAP SC3：保存后生效，并与只读真实格式视图一致 | ✓ VERIFIED | `EventPanel.save`（eventPanel.ts:772-811）经 `IEventSetPort.write` 落盘；tracer 测试与 devHostEvent「改参数 → 保存 → 重开读回」通过；`setViewMode(Real)` 每次进入真实格式都重译（1013-1038）。边界状态（撤销后停留 Real 不刷新）单列为 gap 8 / WR-05 |
| 4 | Plan 01：命名与接口先登记，Plan 02–14 各一节（D-19） | ✓ VERIFIED | `.planning/phases/06-event-editor/06-INTERFACE-NAME.md` 存在，含 `## Plan 02` … `## Plan 14`；Plan 01 无源码改动（提交 bdc8f0d9…5800df39） |
| 5 | Plan 02：`./event` 子路径、类型 / 常量零行为、四条边界规则覆盖 event | ✓ VERIFIED | `packages/libs/editor-impl/package.json` exports 含 `./event`；`.dependencyCruiser.cjs:44,51,57,59,77` 将 event 列入四条规则；未新增依赖 |
| 6 | Plan 03：压平 / 插入 / 删除 / 改参数 / 改值槽为纯函数，500 块用显式栈 | ✓ VERIFIED | `model/tree.ts` 全量返回新数组；`flattenEventTree` 用显式栈（324-367）；`model.tree.test.ts` 500 块 fixture 通过；事件子集 215 测试全绿 |
| 7 | Plan 03 / 08：`moveEventBlock` 移动整棵子树且不丢节点 | ✗ FAILED | CR-01，见 gaps[0]；按代码推演 `moveEventBlock([A, B(loop)], '0', 2, 1)` 返回只剩 `[B]`，与 06-REVIEW.md 的探针结果一致 |
| 8 | Plan 03：规范化 / 序列化确定性、原型污染过滤、JSON5 回退、触发器 / id 校验 | ✓ VERIFIED | `normalize.ts:27,37,49,176-180` 过滤不安全键、拒绝非有限数、限深限量；`serialize.ts:32,45,76-82` JSON→JSON5、失败返回 ok:false；对应 8 个模型测试文件全绿 |
| 9 | Plan 04：注册表 per-instance、先校验后提交、7 个内置通用块 | ✓ VERIFIED | `registry.ts` 实例 Map、`registerPack` 校验后 `commitPack`（401-408）；`builtin.ts` 含 control.if/loop/return、data.variable/text、call.externalEvent、comment.note；registry.test.ts 通过。null 入口缺陷单列 gap 6 / WR-08 |
| 10 | Plan 05：事件集端口 + 只读查询面 + 转译器契约 | ✓ VERIFIED | `eventSet.ts:32-49` list/getMeta，isInternal 由前缀派生；`IEventSetPort` 单参 write/create；`translator.test.ts` / `eventSet.test.ts` 通过 |
| 11 | Plan 06：tracer 面板实现 `IEditorPanel`，status / listStatus / schemas / selectedPath 有唯一生产者 | ✓ VERIFIED | `eventPanel.ts:144` implements；441-476 setStatus/setListStatus/publishSchemas/selectRow；initialize 483-531；openEvent 714-766；`eventPanelType.test.ts` 通过；未 import table/map/code/asset，未用 document/navigator/fetch |
| 12 | Plan 07：行 / 参数 / 值槽两态 / 未知块 / 手写 JS 弹层 | ✗ FAILED | 渲染与根级参数可用（blockTree.test.tsx 通过），但槽内子块路径模型不成立（CR-02）；另 JSON 对象参数退化（WR-01）与 Escape 吞提交（WR-02）见 gap 7 |
| 13 | Plan 08：指针拖动 / 插入线 / 让位 / 自动滚动 / 键盘重排 | ✗ FAILED | 几何与指针生命周期测试通过（blockDrag.test.tsx 22 项），但移动执行路径 CR-01 丢块；禁止项「不得用 path 作 React key」在 SlotRowList（BlockRow.tsx:101）被违反 |
| 14 | Plan 09：积木搜索分组、键盘选择、三种插入位置 | ✗ FAILED | 搜索 / 分组 / 键盘 / AfterRow / ValueSlot 主路径通过；BodyEnd 无法区分具体 body（WR-03，gap 4），then/else 都空时点 else 插进 then |
| 15 | Plan 10：完整事件面板（列表四态 / 新建删除 / 工具栏 / 保存 / 关闭三态 / 切换） | ✗ FAILED | 大部分接线与测试通过；保存按钮未按 UI-SPEC 在非法文本草稿时禁用（gap 5），UI-SPEC 列表键盘与空态文案未落地（gap 10） |
| 16 | Plan 10 / D-12：`@internal` 不可新建 / 不可删除 / 触发器不可改 / 正文可编辑 | ✗ FAILED | 新建（validateEventId）、删除（eventPanel.ts:617-642）与工具栏只读均正确；触发器可从中立文本视图绕过（CR-03，gap 2） |
| 17 | Plan 11：中立文本可编辑、真实格式只读、复制经能力、`EventEditorView` 可复用 | ✓ VERIFIED | EventTextView 可编辑并拦截 Ctrl/Cmd+Z；EventRealTextView 是 `<pre>` 只读、复制经 `ICopyCapability`（eventPanel.ts:992-1007）；EventEditorView 不含事件列表、纯 props；eventPanelText.test.tsx 通过。过期 realText 单列 gap 8 |
| 18 | Plan 12：整树快照撤销 / 屏障 / 跨事件守卫 / 删除积木 | ✓ VERIFIED | recordEdit（337-345）快照、registerBarrier（351-355）、applyUndoContext 按 type 分派、eventId 守卫（401-430 区段）、undo/redo 1449-1461；eventPanelUndo.test.tsx 通过 |
| 19 | Plan 13：`event.css`、开发宿主演示、端到端关键路径 | ✓ VERIFIED | 89 个 `.eevent-*` 类全部在 components 中有真实 className（脚本比对 89/89）；无 `!important`、无 var() 外颜色字面量；editor-dev 4 个演示事件 + 内置/演示 pack + 两个菜单；devHostEvent 9 项通过 |
| 20 | Plan 14：三包测试 / typecheck / 结构门禁 / lint / format 全绿 | ✓ VERIFIED | 本次独立复跑：editor-core 27 files/216 tests、editor-impl 151/1803、editor-dev 14/163 全 pass；editor-impl typecheck exit 0；`pnpm lint` 0 errors / 233 warnings；`pnpm format:check` 全匹配。四条结构门禁按 SUMMARY 记录，未逐条重跑 |
| 21 | Plan 14：VALIDATION 回填、UAT 交付、EVENT-01 追溯 | ✓ VERIFIED（UAT 执行待人工） | 06-VALIDATION.md frontmatter `status: validated` / `nyquist_compliant: true` / `wave_0_complete: true`；06-UAT.md 三条验收场景在案但结果表为空；REQUIREMENTS.md 已把 EVENT-01 标 Complete —— 该标记早于本报告的 BLOCKER 结论，应在修复后复核 |
| 22 | D-14 范围守卫：不改表格 / 地图 / 旧 Blockly / `IEventEditorOpener`；不做运行时预览 | ✓ VERIFIED | 相位起点（bdc8f0d9^）到 HEAD 的 `git diff --name-only -- packages` 只含 `editor-impl/src/event*`、`editor-impl/package.json`、`editor-dev/*`；event 目录无 blockly / 引擎类型 import |

**Score:** 15/22 truths verified（7 failed，0 present-behavior-unverified）

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `packages/libs/editor-impl/src/event/model/tree.ts` | 纯树操作 | ✓ VERIFIED（含 CR-01 缺陷） | 602 行；显式栈压平、不可变更新；move 路径见 gaps[0] |
| `packages/libs/editor-impl/src/event/model/{normalize,serialize,validation,search,drag}.ts` | 规范化 / 序列化 / 校验 / 搜索锚点 / 拖拽几何 | ✓ VERIFIED | 均有实质实现并被 model 测试覆盖；search 的多 body 锚点见 gap 4 |
| `packages/libs/editor-impl/src/event/registry/*` | 注册表 + 内置 pack | ✓ VERIFIED | per-instance、原子提交、7 内置块；null 入口见 gap 6 |
| `packages/libs/editor-impl/src/event/eventSet.ts` | 只读查询面 | ✓ VERIFIED | list / getMeta + isInternal 派生 |
| `packages/libs/editor-impl/src/event/eventPanel.ts` | 面板状态机（1461 行） | ✓ VERIFIED（三条缺陷） | 打开 / 保存 / 切换 / 关闭 / 撤销 / 双视图均接线；CR-02/03、WR-05/09 在此 |
| `packages/libs/editor-impl/src/event/components/*` | 16 个组件 | ✓ VERIFIED（两条缺陷） | 全部被 barrel 导出并真实挂载；CR-02 在 BlockRow，WR-01/02 在 BlockParam |
| `packages/libs/editor-impl/src/event/event.css` | 全部 `.eevent-*` 样式 | ✓ VERIFIED | 17 KB / 89 类，类名与组件一一对应；两个 anchor `display:none`（WR-04） |
| `packages/apps/editor-dev/src/demo/eventDemo.ts` | 演示事件集 / 转译器 / 能力 / 菜单 | ✓ VERIFIED | 4 个事件（含 `@internal/demo-map`）、演示 pack、演示能力、两个菜单项 |
| `packages/apps/editor-dev/src/main.tsx` | 组合根接线 | ✓ VERIFIED | 创建 BlockRegistry → 注册内置 + 演示 pack → 注册面板类型，不自我装配 |
| `.planning/phases/06-event-editor/06-{INTERFACE-NAME,UI-SPEC,VALIDATION,UAT}.md` | 阶段契约与签核物 | ✓ VERIFIED | 均在案；UAT 结果未填 |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `editor-dev/src/main.tsx` | `@motajs/editor-impl/event` | 具名 import + registerPanelType | ✓ WIRED | main.tsx:7,35-38,57-58 |
| `EventPanelView` | `event.css` | `import '../event.css'` | ✓ WIRED | EventPanelView.tsx:1；sideEffects 覆盖 `./src/**/*.css` |
| `EventPanel` | `EventPanelView` | 构造期缓存 component + props 注入 | ✓ WIRED | eventPanel.ts:215-320，onMoveBlock/onSave/onSetTrigger 等全部有实现 |
| `EventPanelView` / `EventEditorView` | `EventList` / `BlockTree` / 三视图 | 纯 props 下传 store | ✓ WIRED | EventPanelView.tsx:32-69；EventEditorView.tsx:98-217 |
| `BlockRow` 根级参数 | `EventPanel.setParam` → `setEventParam` | `onParamChange(row.path, …)` | ✓ WIRED | 根级路径正确；测试覆盖 |
| `BlockRow` 值槽子块参数 | `EventPanel.setParam` → `setEventParam` | `onParamChange(row.path, …)` | ✗ WRONG TARGET | 相对路径当根路径（CR-02 / gaps[1]） |
| `BlockTree` | `EventPanel.moveBlock` → `moveEventBlock` | `onMoveBlock(from, index, depth)` | ✗ BROKEN | 接线本身完整，但模型丢块（CR-01 / gaps[0]） |
| `EventPanel.save` | `IEventSetPort.write` | translator.toReal → write | ✓ WIRED | eventPanel.ts:788-799；tracer 与 devHost 测试验证读回 |
| `EventPanel` | `IEventTranslator.toReal` → EventRealTextView | setViewMode(Real) | ✓ WIRED | 进入视图即重译；撤销后不刷新（gap 8） |
| 内置 pack 工厂 | `BlockRegistry.registerPack` | 组合根显式注册 | ✓ WIRED | main.tsx:36-37；未自动安装 |
| 手写 JS 弹层 | `IEventSlotOfCode.code` | 只存文本、不 eval | ✓ WIRED | BlockCodePopover / ValueSlot；全目录无 eval/new Function |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| EventPanel.openEvent | `rows` | `eventSet.read` → `toNeutral` → `normalize` → `flattenEventTree` | 是（devHostEvent 读回断言） | ✓ FLOWING |
| EventPanel.save | `realText` | `translator.toReal(neutral)` | 是（复制测试断言 JSON 内容） | ✓ FLOWING |
| BlockTree 参数编辑 | `neutral.blocks` | `setEventParam` → publish rows | 是（根级参数测试） | ✓ FLOWING |
| ValueSlot 子块 | `row.path` | `flattenEventTree(slot.blocks)` 相对路径 | 否 —— 写到根节点 / 外层槽 | ✗ WRONG_TARGET |
| Drag move | `neutral.blocks` | `moveEventBlock` | 否 —— 向下缩进时丢子树 | ✗ LOSES_SUBTREE |
| EventList | `events` | `catalog` / `IEventSetPort.list` | 是 | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| 事件子集测试 | `pnpm --filter @motajs/editor-impl exec vitest run src/event` | 15 files / 215 tests passed | ✓ PASS |
| editor-impl 全量回归 | `pnpm --filter @motajs/editor-impl test` | 151 files / 1803 tests passed | ✓ PASS |
| editor-dev 宿主集成 | `pnpm --filter @motajs/editor-dev test` | 14 files / 163 tests passed | ✓ PASS |
| editor-core 回归 | `pnpm --filter @motajs/editor-core test` | 27 files / 216 tests passed | ✓ PASS |
| editor-impl 类型检查 | `pnpm --filter @motajs/editor-impl typecheck` | exit 0 | ✓ PASS |
| Lint | `pnpm lint` | exit 0，0 errors / 233 warnings | ✓ PASS |
| 格式 | `pnpm format:check` | All matched files use Prettier code style | ✓ PASS |
| CSS 类 —— 组件绑定一一对应 | 脚本比对 event.css 与 components/*.tsx | 89 类 / 0 缺失 | ✓ PASS |
| 债务标记 | grep TBD / FIXME / XXX / HACK | 无匹配（仅输入框 placeholder 文案） | ✓ PASS |
| 相位范围 | `git diff --name-only bdc8f0d9^ HEAD -- packages` 排除 event/editor-dev | 空 | ✓ PASS |
| CR-01 移动语义 | 按 tree.ts:249-317 / 500-527 推演 `[A, B(loop)]` + `('0',2,1)` | 返回 `[B]`，A 丢失 | ✗ FAIL |
| CR-02 子块寻址 | 按 BlockRow.tsx:96-115 / 181-190 / 521-537 与 tree.ts:324-392 推演 | 槽内路径 `0` 命中根块 0 | ✗ FAIL |
| CR-03 触发器守卫 | 按 eventPanel.ts:900-927 / 772-811 / 207 推演 | 内部事件 trigger 可被文本写回 | ✗ FAIL |

### Probe Execution

| Probe | Command | Result | Status |
|-------|---------|--------|--------|
| — | 本相位未声明 probe 脚本，`scripts/*/tests/probe-*.sh` 无相关项 | N/A | SKIPPED |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| EVENT-01 | Plan 02–14 | 用户可编辑事件脚本（Blockly；按 D-05 为自研缩进树积木编辑器） | ✗ BLOCKED | 打开、渲染、参数编辑、插入、保存、撤销、双视图均已落地并有测试；但 CR-01（拖动丢块）、CR-02（槽内子块改错节点）、CR-03（内部触发器可绕过）使用户编辑行为不可靠。REQUIREMENTS.md 的 `Complete` 应视为待复核 |

**Traceability chain:** `EVENT-01` → ROADMAP Phase 6（14 plans）→ 实现文件（`packages/libs/editor-impl/src/event/**` + `packages/apps/editor-dev/src/demo/eventDemo.ts`）→ 自动化证据（15 个事件测试文件 / 215 项；3 个 devHostEvent 集成测试）→ 人工验收 `06-UAT.md`（3 条场景，待执行）。无孤儿需求：本相位仅声明 EVENT-01，且所有 plan 的 `requirements` 均指向它。

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `model/tree.ts` | 249-317, 500-527 | 移除前算目标路径，移除后按旧路径插回 | 🛑 Blocker | CR-01：拖入后一个块 body 时被拖子树静默消失（gap 0） |
| `eventPanel.ts` | 900-927, 772-811 | 文本解析结果无条件写 trigger；readonly 恒 false | 🛑 Blocker | CR-03：内部事件触发器可绕过只读（gap 2） |
| `components/BlockRow.tsx` / `model/tree.ts` | 96-115, 521-537 / 324-392 | 值槽子块用槽内相对路径，路径模型不含槽 | 🛑 Blocker | CR-02：编辑命中错误块、嵌套槽覆盖外层（gap 1） |
| `model/search.ts` / `BlockRow.tsx` | 227-236 / 501-520 | BodyEnd 只带 targetPath，靠猜第一个空 body | ⚠️ Warning | WR-03：多空 body 插错位置（gap 3） |
| `EventToolbar.tsx` | 62-68, 125 | 保存禁用条件缺「非法文本草稿」 | ⚠️ Warning | WR-13 / UI-SPEC §3 未落地（gap 4） |
| `registry.ts` | 315-317, 397-398 | 入口未判 null，直接读 pack.id / schema.type | ⚠️ Warning | WR-08：宿主传 null 抛 TypeError（gap 5） |
| `BlockParam.tsx` | 50-55, 279-283 | 非字符串 JSON 参数 `String(obj)` | ⚠️ Warning | WR-01：对象参数被写成 `[object Object]`（gap 6） |
| `BlockParam.tsx` | 176-187, 215-221 | Escape 标记跨次残留 | ⚠️ Warning | WR-02：下一次提交被静默吞掉（gap 6） |
| `eventPanel.ts` | 361-377, 383-394 | 撤销 / 改触发器不刷新 realText | ⚠️ Warning | WR-05：真实格式展示过期内容（gap 7） |
| `eventPanel.ts` | 1111-1144 | 注入能力返回值未校验、不传当前值 | ⚠️ Warning | WR-09：NaN 坐标可写进模型并让 isDirty 抛错（gap 8） |
| `event.css` | 682-684, 762-764 | 弹层锚点 `display:none` | ⚠️ Warning | WR-04：真实浏览器弹层定位到页面原点（人工项 5） |
| `eventPanel.ts` | 714-766, 1402-1416 | switch 弹窗 resolver 单字段，无请求序号 | ⚠️ Warning | WR-06：并发 openEvent 使先发请求悬挂 |
| `eventPanel.ts` | 1090-1104 | 移动后 selectedPath 不重映射 | ⚠️ Warning | WR-07：选中高亮跳到别的块 |
| `eventPanel.ts` | 361-394, 858-867 | serializeNeutralEvent 在无 try/catch 路径调用 | ⚠️ Warning | WR-10：坏快照从 undo / isDirty 抛出 |
| `eventPanel.ts` | 817-834 | setTrigger 不更新 textBaseline | ⚠️ Warning | WR-11：中立文本应用会把触发器改回旧值 |
| `eventPanel.ts` | 748-760 | openEvent 不重置 search | ⚠️ Warning | WR-12：切换事件后旧锚点可能生效 |
| `EventList.tsx` / `EventEditorView.tsx` | 93-153 / 54-72, 65-71 | 无列表键盘导航；空态 / 错误文案漂移 | ⚠️ Warning | WR-13（gap 9） |
| `eventPanel.ts` | 207 | `readonly: false` 死字段 | ℹ️ Info | IN-01，与 CR-03 同源 |
| `model/validation.ts` | 72-77 | `validateEventTrigger` 仅测试引用 | ℹ️ Info | IN-02：触发器形状未在写回前校验 |
| `BlockSearchPopover.tsx` | 52 | `anchor` prop 未使用 | ℹ️ Info | IN-03 |
| `eventPanel.ts` | 456-458 | schemas 快照只在 initialize 发布 | ℹ️ Info | IN-04：面板打开后新注册 pack 显示为未知块 |
| `eventPanel.ts` | 1208-1239 | 值槽插入后选中父行 | ℹ️ Info | IN-05，随 CR-02 一并修 |
| `EventListItem.tsx` / `EventToolbar.tsx` | 60-70 / 133-146 | title / data-test-id 与契约细节漂移 | ℹ️ Info | IN-06 |
| `eventPanel.ts` | 801, 999, 1003 | 通知行不会自动清空 | ℹ️ Info | IN-07 |
| `editor-dev/src/demo/eventDemo.ts` | 269-289 | 演示选点 / 素材返回固定值 | ℹ️ Info | IN-08：人工验收易误判为缺陷 |

### Human Verification Required

1. **UAT §1：打开 → 编辑 → 保存 → 切走再切回**
   - Test: 开发宿主打开 `custom-1`，改参数 / 插入积木 / 拖动 / 改触发器，保存后切到 `custom-2` 再切回。
   - Expected: 改动保留、「未保存」清除、三视图一致、复制真实格式成功并 2 秒恢复。
   - Why human: jsdom 不做 CSS 布局、无真实剪贴板；保存 / 读回本身已有自动化测试。

2. **UAT §2：520 块性能与手感**
   - Test: 用 UAT 提供的 `node -e` 生成 520 块事件，粘贴进中立结构并应用，测滚动、拖动、键盘重排、折叠。
   - Expected: 滚动流畅、拖动跟手、插入线实时、键盘播报正常。
   - Why human: 性能不可由单测衡量；CR-01 未修前拖动还可能丢块。

3. **UAT §3：`@internal` 锁定**
   - Test: 打开 `@internal/demo-map`，检查触发器只读、删除禁用、正文可编辑。
   - Expected: 锁图标 + 原值、删除按钮禁用、正文参数可改。
   - Why human: 真实宿主与视觉确认；原 UAT 未覆盖文本视图绕过。

4. **CR-03 复现（缺陷确认，不是通过标准）**
   - Test: 打开 `@internal/demo-map` → 中立结构 → 改 trigger →「应用到积木」或「保存」→ 重新打开。
   - Expected（修复后）：触发器保持原值并提示不可修改。当前代码预期会改掉内部事件触发器。
   - Why human: 需要完整 UI 事件链；现有测试未覆盖。

5. **WR-04：两个弹层在真实浏览器的定位**
   - Test: 打开手写 JS 弹层与积木搜索弹层。
   - Expected: 弹层贴着所在行 / 按钮，不飘到视口左上角。
   - Why human: 锚点 `display:none`，jsdom 不测量布局，只有真实浏览器可观察。

### Gaps Summary

阶段把事件编辑器的骨架、模型、注册表、事件集端口、双视图、撤销、样式与开发宿主都真实落地了，自动化门禁也确实全绿（本次独立复跑 216 + 1803 + 163 项测试、typecheck、lint、format 均通过）。**但「用户可编辑事件脚本」这个目标在三条写入主路径上不成立**：

1. **拖动重排会丢用户数据（CR-01）**：向下把块拖进后一个块的 body 时，被拖的整棵子树静默消失。这是最严重的一条 —— 用户看到插入线合法、松手后块没了，还被登记成一次「Move」撤销。
2. **值槽里的结构化子块无法正确编辑（CR-02）**：路径模型不包含 `values[*].blocks`，子块沿用槽内相对路径，编辑参数写的是根块，嵌套值槽会覆盖外层槽。UI-SPEC §4.5 的「槽内结构化表达式可编辑」实际只完成渲染的一半。
3. **内部事件的触发器可从中立文本视图绕过（CR-03）**：`applyTextDraftCore` 无条件采用文本里的 trigger，`save()` 直接落盘，`readonly` 是死字段。D-12 的硬约束被破坏。

另有 7 条影响 must-have / 用户可见正确性的 WARNING（搜索多空 body 锚点、保存按钮禁用条件、注册表 null 入参、JSON 对象参数被破坏、真实格式文本过期、能力返回值未校验、UI-SPEC 文案 / 键盘漂移），以及若干低风险 INFO。修复优先级建议：CR-01（丢数据）→ CR-02（改错节点）→ CR-03（破坏宿主假设）→ WR-03 / WR-01 / WR-05；每条都应补一条当前会失败的回归用例（现有测试对这三条路径的覆盖为零：`model.tree.test.ts:134-154` 只测向后移动与子树内落点，`blockDrag.test.tsx` 只测同容器换位，`blockSearch.test.tsx:607-635` 只往空槽插一块）。

UAT 三条人工验收尚未执行（`06-UAT.md` 结果表为空），本报告的 `human_verification` 已把它们与 CR-03 复现、弹层定位一起列出。

---

_Verified: 2026-11-15T12:14:41Z_
_Verifier: the agent (gsd-verifier)_
