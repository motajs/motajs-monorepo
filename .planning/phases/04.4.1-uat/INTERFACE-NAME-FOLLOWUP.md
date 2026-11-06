# Phase 04.4.1 — 后续批次接口与命名登记（A–H）

**Status: 已确认（2026-11-06，对话确认）**

> 这份文件是本批（A–H）全部新增 / 修改 / 删除名字的唯一来源；08–13 各计划只允许照抄这里的名字，不得改名或另造同义形状。
>
> 本文全部名字已于 2026-11-06 由用户逐条对话确认，确认来源记为「用户对话确认」；确认内容包括「批量新建」按钮放在地图页页头的「新建地图」右侧。本文只做登记，不改任何源码：`packages/**` 一个字节都不动。

---

## 全局约定

本批真正用到的五条约定（与 `INTERFACE-NAME.md` 完全一致）：

1. **方法引用：** 一律写 `类名.方法名` 或 `接口名.方法名`；只有自由函数写裸名。
2. **接口成员只读：** 接口成员默认 `readonly`。
3. **枚举形态：** 若有枚举，一律 `const enum` + 数字成员 + 大驼峰成员名。
4. **类型导入：** 禁止 `import type`；类型再导出用 `export type`。
5. **文件头注释：** 不写文件头注释；文件级说明写在 import 之后、正式代码之前。

---

## A｜事件层按钮视觉

本节把图层页的事件层动作从「小旗图标」换成一眼能看懂的文字按钮；地图页不出现这个按钮。

| 名称 | 种类 | 用途 |
|------|------|------|
| `.emap-map-list-event` | 新 CSS 类 | 事件层按钮的本体样式：白底、4px 圆角、1px 边框、文字「事件层」、24px 高、左右 8px 内边距；按钮只在传了 `onSetEventLayer` 时渲染。 |
| `.emap-map-list-event.is-event` | 新 CSS 修饰类 | 当前事件层的选中态：背景用 accent 变量、文字白色、边框同色；未选中保持白底描边。 |
| `.emap-map-list-event:focus-visible` | 新 CSS 伪类规则 | 键盘聚焦时保留 2px accent 外框，与既有列表行动作一致。 |
| `.emap-map-list-action.is-event` | 删除的 CSS 规则 | 旧的「只改颜色」选中态；删除，避免与新的白底 / 蓝底两套样式打架。 |
| `renderEventIcon` | 删除的私有自由函数 | 旧的小旗 SVG 生成器；按钮改成文字后不再使用，随旧图标一并删除。 |
| `map-layer-event-{layerId}` | 既有测试标识（保持不变） | 图层页事件层按钮的定位点；仍由共用行的 `{prefix}-event-{id}` 拼出，不改名。 |
| `aria-pressed` | 既有可访问属性（保持不变） | 表示事件层按钮的选中态；选中与未选中都保留。 |
| 文案「事件层」 | 新增界面文案 | 按钮可见文字，逐字为「事件层」；可访问名仍是「设为事件层」/「取消事件层」。 |

---

## B｜地图 id

本节让作者在新建地图时自己决定 id；id 的字符集、长度、点开头与冲突规则一次定死。

| 名称 | 种类 | 用途 |
|------|------|------|
| `IMapCreateRequest.id` | 新接口成员（只读字符串） | 新建地图时由作者指定的地图 id；同时作为文件名、打开参数和清单元素。 |
| `validateMapId` | 新自由函数 | id 的唯一校验入口：空 / 点开头 / 字符集 / 长度 / 与现有 id 冲突（忽略大小写），返回首个错误文案或 null。 |
| `MAP_ID_DEFAULT` | 新模块级不变常量，值 `'MT0'` | 新建弹窗 id 字段的默认值；它不是保留号，冲突时按普通冲突报错。 |
| `MAP_ID_MAX_LENGTH` | 新模块级不变常量，值 `64` | id 的最大字符数；超过即报错。 |
| `MAP_ID_PATTERN` | 新模块级不变常量，字符集 `[A-Za-z0-9_-]` | id 允许的字符；不允许 `/`、`\`、`..`、空格与点开头。 |
| `IMapNewDialogProps.existingIds` | 新 props 成员（只读字符串数组） | 现有地图 id 列表，供弹窗在提交前做冲突校验；与 `existingNames` 并列。 |
| `map-new-id` | 新测试标识 | 新建弹窗的 id 输入框。 |
| `map-new-id-error` | 新测试标识 | id 字段下的行内错误行。 |
| `assertMapId` | 修改的既有私有函数 | 宿主写盘前的最后防线：从「只挡目录分隔符」收紧到同一字符集 / 长度 / 点开头规则。 |
| `createMapId` | 删除的宿主私有函数 | 旧的自动编号 `map-{n}` 生成器；作者自己给 id 后不再需要。 |

规则落点：弹窗、面板、宿主三层都调用 `validateMapId`；冲突比较忽略大小写，但存储始终保留作者输入的大小写。

---

## C｜批量新建

本节一次新建一段地图，用两个模板控制 id 与名字；入口是地图页页头「新建地图」右侧的「批量新建」。

| 名称 | 种类 | 用途 |
|------|------|------|
| `IMapBatchCreateRequest` | 新接口 | 批量新建的整份请求：`min`、`max`、`idTemplate`、`titleTemplate`、`width`、`height`、`cellWidth`、`cellHeight`。 |
| `IMapBatchCreateOutcome` | 新接口 | 批量新建的返回值：`createdIds`、`failedId`、`error`；中途失败时据此报告已创建的 id。 |
| `IMapBatchEntry` | 新接口 | 模板展开后的单条：只有 `id` 与 `title`；纯函数与宿主共用同一形状。 |
| `IMapEditorCapabilities.createMaps?` | 新可选能力方法 | 宿主批量建图的注入面；缺省时批量入口禁用。 |
| `MapPanel.createMaps` | 新方法 | 面板把整批请求交给宿主、刷新清单并打开第一张新图。 |
| `MapDialogKind.BatchNew` | 新枚举成员 | 受控弹窗新增「批量新建」种类；与 `New` / `Layer` / `Delete` 并列。 |
| `MapBatchNewDialog` | 新组件 | 批量新建弹窗：区间、两个模板、宽高与格尺寸、错误与局部失败报告。 |
| `IMapBatchNewDialogProps` | 新接口 | 批量弹窗 props：`open`、`existingIds`、`error`、`partial`、`onSubmit`、`onCancel` 等。 |
| `model/batchCreate.ts` | 新文件（`packages/libs/editor-impl/src/map/model/batchCreate.ts`） | 批量模板、展开、条目解析与冲突收集的唯一实现；纯函数，不读文件。 |
| `MAP_BATCH_INDEX_TOKEN` | 新模块级不变常量，值 `${i}` | id / 名字模板里的序号占位符。 |
| `MAP_BATCH_ID_TEMPLATE_DEFAULT` | 新模块级不变常量，值 `'MT${i}'` | 批量 id 模板默认值；展开后得到 `MT1`、`MT2` 等。 |
| `MAP_BATCH_TITLE_TEMPLATE_DEFAULT` | 新模块级不变常量，值 `'第 ${i} 层'` | 批量标题模板默认值；名字模板不含 `${i}` 也允许，表示整批同名。 |
| `hasMapIndexToken` | 新自由函数 | 判断模板是否含 `${i}`；id 模板不含时输入阶段即报错。 |
| `expandMapIndexTemplate` | 新自由函数 | 把模板里的 `${i}` 替换成序号；返回展开后的字符串。 |
| `resolveBatchEntries` | 新自由函数 | 按「min 含、max 不含」的区间生成 `IMapBatchEntry[]`。 |
| `collectBatchConflicts` | 新自由函数 | 收集与现有 id 冲突、以及本批内部重复的 id（忽略大小写）；有任意一条就整体拒绝。 |
| `createNewRecord` | 修改的宿主私有函数 | 接收整批共用的格宽 / 格高，写进每条新记录；缺省仍是 32。 |
| `model.batchCreate.test.ts` | 新测试文件（`packages/libs/editor-impl/src/map/__tests__/model.batchCreate.test.ts`） | 钉住模板 token、展开序号、批内冲突、与现有 id 忽略大小写冲突、名字模板缺 token 允许。 |
| `mapView.batchCreate.test.tsx` | 新测试文件（`packages/libs/editor-impl/src/map/__tests__/mapView.batchCreate.test.tsx`） | 钉住弹窗交互：缺 token 报错、冲突全不建、局部失败报告、成功后关闭。 |
| `map-list-batch` | 新测试标识 | 地图页页头「新建地图」右侧的「批量新建」按钮；本批唯一新增界面入口。 |
| `map-batch-dialog` | 新测试标识 | 批量新建弹窗根节点。 |
| `map-batch-min` | 新测试标识 | 区间最小值输入框。 |
| `map-batch-max` | 新测试标识 | 区间最大值输入框（不含）。 |
| `map-batch-id-template` | 新测试标识 | id 模板输入框。 |
| `map-batch-title-template` | 新测试标识 | 标题模板输入框。 |
| `map-batch-id-template-error` | 新测试标识 | id 模板缺少 `${i}` 时的字段级错误行。 |
| `map-batch-width` | 新测试标识 | 整批共用的地图宽度输入框。 |
| `map-batch-height` | 新测试标识 | 整批共用的地图高度输入框。 |
| `map-batch-cell-width` | 新测试标识 | 整批共用的格子宽输入框。 |
| `map-batch-cell-height` | 新测试标识 | 整批共用的格子高输入框。 |
| `map-batch-error` | 新测试标识 | 弹窗级错误行（区间 / 尺寸 / 宿主失败）。 |
| `map-batch-partial` | 新测试标识 | 局部失败报告行：显示已创建 id、失败 id 与原因。 |
| `map-batch-submit` | 新测试标识 | 提交按钮。 |
| `map-batch-cancel` | 新测试标识 | 取消按钮。 |

三条硬规则的落点：

| 规则 | 落在哪个名字上 |
|------|----------------|
| id 模板必须含 `${i}`，否则输入即报错 | `hasMapIndexToken` 判定，错误显示在 `map-batch-id-template-error`；不发起任何创建。 |
| 与现有 id 或批内 id 冲突时一个都不建 | `collectBatchConflicts` 在写第一个文件之前整体校验；宿主零写盘、清单零改动。 |
| 写盘中途失败时停下并报告已创建 id | `IMapBatchCreateOutcome.createdIds` / `failedId` / `error`，界面显示在 `map-batch-partial`；不继续写后续地图，也不回滚已建成文件。 |

入口位置：地图页页头「新建地图」右侧新增「批量新建」按钮（`map-list-batch`），这是本批唯一新增的界面入口；该位置已包含在 2026-11-06 的对话确认中。

---

## D｜渲染背景与空白格

本节把棋盘格收成画布的一张静态背景，并让空白格不受图层不透明度影响。

| 名称 | 种类 | 用途 |
|------|------|------|
| `IMapRenderModel.background` | 新接口成员（只读 `IMapRect` 数组） | 整张画布的棋盘格背景；普通模式与大地图模式都给，渲染前一次性铺；不再逐格画空格。 |
| `MAP_EMPTY_CHECKER_SIZE` | 新模块级不变常量，值 `16` | 棋盘格单块的像素边长；背景矩形按它切。 |
| `buildBackgroundRects` | 新自由函数 | 由画布宽高与棋盘格边长生成背景矩形数组；纯函数，不读文档。 |
| `EMPTY_LIGHT` / `EMPTY_DARK` | 既有常量（复用） | 棋盘格的两种颜色；背景与旧占位格共用同一组颜色。 |
| `createPlaceholder` | 修改的既有自由函数 | 不再为空格画四块棋盘格；只保留缺图橙色占位与纹理未就绪的灰色占位。 |
| `MapSurface` 内部私有 `drawBackground` | 新私有函数（不导出） | 在 `drawModel` 里最先把整张背景画一次；不拦截指针，之后才画格子。 |
| 空格 `opacity` 恒为 1 | 修改的渲染口径 | 空白格不受图层不透明度影响；有图格与缺图格仍取该层不透明度，层间只做一次正常 alpha 合成。 |

---

## E｜隐藏更低层

本节给作者一个「只看当前层及以上」的开关；它只影响本次会话的显示。

| 名称 | 种类 | 用途 |
|------|------|------|
| `hideLowerLayers` | 新字段名（视图状态与渲染视图共用） | 是否不绘制当前层以下的图层；默认 `false`；只存在于本次会话。 |
| `MapPanel.setHideLowerLayers` | 新方法 | 改这个开关；不置脏、不进撤销、不写偏好文件。 |
| `IMapPanelViewProps.hideLowerLayers` | 新 props 成员（布尔） | 面板视图把开关值传给工具栏。 |
| `IMapPanelViewProps.onToggleHideLowerLayers` | 新 props 回调 | 工具栏勾选后上报面板。 |
| `IMapToolbarProps.hideLowerLayers` | 新 props 成员（布尔） | 工具栏 checkbox 的当前值。 |
| `IMapToolbarProps.onToggleHideLowerLayers` | 新 props 回调 | 工具栏把勾选变化交给面板。 |
| `IMapRenderView.hideLowerLayers` | 新接口成员（可选布尔） | 渲染视图据此跳过更低层；缺省按 `false`。 |
| `map-hide-lower` | 新测试标识 | 工具栏上的「隐藏更低层」checkbox。 |

规则：默认关闭；不持久化到 `.editor/map-layout.json` 或 `.editor/map-tiles.json`；不影响大地图缩略图；当前层为最底层或没有当前层时 checkbox 禁用，并用 `title` 说明「当前层下方没有图层。」；隐藏是「不产出更低层格子」，不是把不透明度设 0。

---

## F｜`title` 统一

本节把地图名称收敛到地图文件顶层的 `title`，并让列表改名与属性页改名都写同一份地图文件。

| 名称 | 种类 | 用途 |
|------|------|------|
| `IMapFileRecord.title` | 重命名（原 `name`） | 地图文件顶层的显示名；缺 `title` 或去空白后为空时读取直接报错，不再用 id 兜底。 |
| `IMapDocument.title` | 重命名（原 `name`） | 中立文档的显示名；打开地图、工具栏选择器、列表、删除确认都读它。 |
| `IMapSummary.title` | 重命名（原 `name`） | 清单条目的显示名；标题实际来自该地图文件的顶层 `title`。 |
| `IMapCreateRequest.title` | 重命名（原 `name`） | 新建地图的标题；与 id 分开，两者都必填。 |
| `IMapDataSection.title` | 重命名（原 `name`） | 保存数据域时一并交回的标题；宿主写回同一份地图文件。 |
| `IMapEditorCapabilities.saveMapTitle?` | 新可选能力方法 | 只读该地图文件、只替换顶层 `title`、写回同一份文件；不碰 properties / 图层 / 事件 / extra。 |
| `MapPanel.persistMapTitle` | 新方法 | 列表改名后的异步落盘；失败时把内存清单与文档标题恢复成旧值并通过提示行报错。 |
| `MapPanel.renameMap` | 修改的既有方法 | 先做空值与重名校验，再乐观更新内存并调用 `persistMapTitle`；同步返回行内错误。 |
| `IMapListResult` | 新接口 | `listMaps` 的新返回形状：`summaries` 与 `missingIds`。 |
| `IMapEditorCapabilities.listMaps` | 修改的既有能力方法 | 返回 `IMapListResult` 而不是裸数组；宿主逐张读文件取标题并收集缺失 id。 |
| `model/titleField.ts` | 新文件（`packages/libs/editor-impl/src/map/model/titleField.ts`） | 属性页 `title` 行的字段路径与 schema 片段；纯常量，不读文件。 |
| `MAP_TITLE_FIELD_PATH` | 新模块级不变常量，值 `['title']` | 属性页标题行的固定字段路径；`commitProperty` / `applyPropertyUndo` 用它区分「改标题」与「改属性表」。 |
| `MAP_TITLE_SCHEMA` | 新模块级不变常量 | 只有 `title` 字符串字段的 schema 片段；`loadProperties` 把它插到属性行树最前面。 |
| `IMapPanelViewState.missingMapIds` | 新视图状态成员（只读字符串数组） | 清单里存在但文件缺失的地图 id；没有缺失时为空数组。 |
| `IMapPanelViewProps.canSaveMapTitle` | 新 props 成员（布尔） | 地图页「改名可用」改由它决定；宿主没有 `saveMapTitle` 时为假。 |
| `map-list-missing` | 新测试标识 | 地图列表上方的缺失报告行；没有缺失时整行不渲染。 |
| `mapTitleDomain.test.tsx` | 新测试文件（`packages/libs/editor-impl/src/map/__tests__/mapTitleDomain.test.tsx`） | 钉住改名写文件、属性页 title 行、脏状态与撤销。 |
| `normalizeRecord` | 修改的宿主私有函数 | `title` 改必填；缺字段或空串抛错。 |
| `toMapDocument` | 修改的宿主导出函数 | 输出 `IMapDocument.title`；事件层等其它逻辑不变。 |
| `applyMapDataSection` | 修改的宿主导出函数 | 写回顶层 `title`；properties / events / 其它 extra 键逐字保留。 |
| `MapPanel.save` | 修改的既有方法 | 把 `title` 放进 `IMapDataSection` 一起交给 `saveMapData`。 |

数据形状：地图文件顶层只有 `title`、没有 `name`；`properties` 里也不再保留 `name`。读取缺 `title` 的文件直接报错，不拿 id 冒充标题。

---

## G｜清单数据形状

本节把清单从「对象数组」改成「纯 id 数组」，标题逐张读文件得到。

| 名称 | 种类 | 用途 |
|------|------|------|
| `{ maps: string[] }` | 修改的数据形状 | `.list.jsonc` 的 `maps` 元素改成地图 id 字符串，不再是 `{ id, name }` 对象；数组顺序就是游戏内顺序。 |
| `missingIds` | 新数据字段（`IMapListResult` 成员） | 清单里有 id 但对应地图文件缺失时，把 id 收集到这里；列表显示报告而不是静默丢弃。 |
| `readSummaries` | 修改的宿主私有函数 | 把 `value.maps` 当字符串数组读；逐张打开地图文件取顶层 `title`，缺文件进 `missingIds`，其余继续。 |
| `writeSummaries` | 修改的宿主私有函数 | 只写 `{ maps: ids }`；元素是字符串 id，不写名字。 |
| `createMap` / `deleteMap` | 修改的既有宿主能力 | 仍写 id 数组；删除时缺失 id 不参与。 |

规则：列表标题由宿主逐张读地图文件的顶层 `title`；缺失文件进 `missingIds`，列表在就绪态上方显示 `map-list-missing` 报告并保留其余地图，不静默丢弃，也不拿 id 当标题冒充成功。

---

## H｜结构性变更与文件形状

本节记录计划层面的取代关系，以及 07–13 各计划会新建或修改哪些文件。

| 名称 | 种类 | 用途 |
|------|------|------|
| `04.4.1-06-PLAN.md` | 修改的计划文件（标记 superseded） | frontmatter 加 `status: superseded`，正文注明 Task 1 已执行、Task 2 的人工验收清单过期。 |
| `04.4.1-13-PLAN.md` | 新收口计划 | 取代 06 的 Task 2：跑全量验证、跨计划闸门并给出 A–H 新人工验收清单。 |
| `INTERFACE-NAME-FOLLOWUP.md` | 新登记文件（`.planning/phases/04.4.1-uat/INTERFACE-NAME-FOLLOWUP.md`） | 本批 A–H 的唯一名字来源；只做登记，不改源码。 |

### 文件形状（07–13）

| 文件 | 计划 | 新建 / 修改 | 用途 |
|------|------|-------------|------|
| `.planning/phases/04.4.1-uat/INTERFACE-NAME-FOLLOWUP.md` | 07 | 新建 | 本登记表。 |
| `.planning/phases/04.4.1-uat/04.4.1-06-PLAN.md` | 07 | 修改 | 标记 superseded，指向 13。 |
| `packages/libs/editor-impl/src/map/types.ts` | 08 / 09 / 10 / 11 | 修改 | `title`、`IMapListResult`、`missingMapIds`、`canSaveMapTitle`、id / 批量 / 背景 / 隐藏更低层的类型。 |
| `packages/libs/editor-impl/src/map/mapPanel.ts` | 08 / 09 / 10 / 11 | 修改 | 改名落盘、标题保存、id 校验、批量新建、隐藏更低层。 |
| `packages/libs/editor-impl/src/map/model/dirty.ts` | 08 | 修改 | 脏比较加入标题。 |
| `packages/libs/editor-impl/src/map/model/titleField.ts` | 08 | 新建 | 属性页 `title` 行的字段路径与 schema。 |
| `packages/libs/editor-impl/src/map/model/index.ts` | 08 / 10 | 修改 | 导出 `titleField` 与 `batchCreate`。 |
| `packages/libs/editor-impl/src/map/constants.ts` | 09 / 11 | 修改 | `MAP_ID_*` 与 `MAP_EMPTY_CHECKER_SIZE`。 |
| `packages/libs/editor-impl/src/map/model/validation.ts` | 09 | 修改 | 新增 `validateMapId`。 |
| `packages/libs/editor-impl/src/map/model/batchCreate.ts` | 10 | 新建 | 批量模板、展开、条目与冲突。 |
| `packages/libs/editor-impl/src/map/model/renderModel.ts` | 11 | 修改 | 背景矩形、空白格不透明度、隐藏更低层。 |
| `packages/libs/editor-impl/src/map/components/MapPanelView.tsx` | 08 / 09 / 10 / 11 | 修改 | 缺失报告、`existingIds`、批量弹窗、隐藏更低层接线。 |
| `packages/libs/editor-impl/src/map/components/MapToolbar.tsx` | 08 / 11 | 修改 | `summary.title` 与「隐藏更低层」checkbox。 |
| `packages/libs/editor-impl/src/map/components/MapListPage.tsx` | 08 / 10 | 修改 | 标题来源、缺失报告、批量新建入口。 |
| `packages/libs/editor-impl/src/map/components/MapListDeleteDialog.tsx` | 08 | 修改 | 删除确认读 `title`。 |
| `packages/libs/editor-impl/src/map/components/MapListRow.tsx` | 12 | 修改 | 事件层文字按钮。 |
| `packages/libs/editor-impl/src/map/components/MapSurface.tsx` | 11 | 修改 | 一次性画背景、空格不画占位。 |
| `packages/libs/editor-impl/src/map/components/dialogs/MapNewDialog.tsx` | 08 / 09 | 修改 | `title` 与 id 字段。 |
| `packages/libs/editor-impl/src/map/components/dialogs/MapBatchNewDialog.tsx` | 10 | 新建 | 批量新建弹窗。 |
| `packages/libs/editor-impl/src/map/components/dialogs/index.ts` | 10 | 修改 | 导出批量弹窗。 |
| `packages/libs/editor-impl/src/map/map.css` | 11 / 12 | 修改 | 事件层按钮样式与工具栏排版。 |
| `packages/libs/editor-impl/src/map/__tests__/mapListDomain.test.tsx` | 08 | 修改 | 清单域回归。 |
| `packages/libs/editor-impl/src/map/__tests__/mapTitleDomain.test.tsx` | 08 | 新建 | 标题改名与属性页回归。 |
| `packages/libs/editor-impl/src/map/__tests__/mapView.maplist.test.tsx` | 08 | 修改 | 地图列表回归。 |
| `packages/libs/editor-impl/src/map/__tests__/mapView.toolbar.test.tsx` | 08 / 11 | 修改 | 工具栏回归。 |
| `packages/libs/editor-impl/src/map/__tests__/mapView.canvas.test.tsx` | 11 | 修改 | 画布背景与空格回归。 |
| `packages/libs/editor-impl/src/map/__tests__/mapView.layerlist.test.tsx` | 12 | 修改 | 事件层按钮回归。 |
| `packages/libs/editor-impl/src/map/__tests__/model.renderModel.test.ts` | 11 | 修改 | 背景、空格不透明度、隐藏更低层回归。 |
| `packages/libs/editor-impl/src/map/__tests__/model.validation.test.ts` | 09 | 修改 | id 校验回归。 |
| `packages/libs/editor-impl/src/map/__tests__/model.batchCreate.test.ts` | 10 | 新建 | 批量纯函数回归。 |
| `packages/libs/editor-impl/src/map/__tests__/mapView.batchCreate.test.tsx` | 10 | 新建 | 批量弹窗交互回归。 |
| `packages/libs/editor-impl/src/map/__tests__/mapDialogs.test.tsx` | 09 | 修改 | 新建弹窗 id 回归。 |
| `packages/libs/editor-impl/src/map/__tests__/mapPanel.test.tsx` | 08 | 修改 | 面板清单返回形状回归。 |
| `packages/libs/editor-impl/src/map/__tests__/fixtures.ts` | 08 / 11 | 修改 | 夹具补 `title`、`missingMapIds`、`hideLowerLayers`。 |
| `packages/apps/editor-dev/src/backend/mapFiles.ts` | 08 / 09 / 10 | 修改 | `title`、id 数组清单、缺失收集、`saveMapTitle`、`createMaps`、删除 `createMapId`。 |
| `packages/apps/editor-dev/src/demo/mapDemo.ts` | 08 | 修改 | 演示数据迁移到 `title`。 |
| `packages/apps/editor-dev/src/backend/__tests__/mapFiles.test.ts` | 08 / 09 / 10 | 修改 | 宿主适配器回归。 |
| `packages/apps/editor-dev/src/__tests__/devHostMap.test.tsx` | 08 / 09 | 修改 | 演示宿主端到端回归。 |
| `packages/apps/editor-dev/src/__tests__/mapDemo.test.ts` | 08 | 修改 | 演示数据形状回归。 |
| `.planning/phases/04.4.1-uat/04.4.1-13-SUMMARY.md` | 13 | 新建 | 全量验证、跨计划闸门与 A–H 人工验收报告。 |

---

## 确认清单

确认发生在 2026-11-06 的对话中，来源为「用户对话确认」；下表「用户结论」逐行为「确认」。

| 名称 | 所属节 | 用途 | 用户结论 |
|------|--------|------|----------|
| `.emap-map-list-event` | A | 事件层文字按钮本体样式 | 确认 |
| `.emap-map-list-event.is-event` | A | 事件层按钮选中态 | 确认 |
| `.emap-map-list-event:focus-visible` | A | 事件层按钮键盘聚焦态 | 确认 |
| `.emap-map-list-action.is-event` | A | 删除旧选中态规则 | 确认 |
| `renderEventIcon` | A | 删除旧小旗图标生成器 | 确认 |
| `map-layer-event-{layerId}` | A | 事件层按钮测试标识保持不变 | 确认 |
| `aria-pressed` | A | 事件层按钮选中态可访问属性 | 确认 |
| 文案「事件层」 | A | 按钮可见文字 | 确认 |
| `IMapCreateRequest.id` | B | 新建请求携带作者指定的 id | 确认 |
| `validateMapId` | B | id 唯一校验入口 | 确认 |
| `MAP_ID_DEFAULT` | B | id 默认值 `MT0` | 确认 |
| `MAP_ID_MAX_LENGTH` | B | id 最大长度 64 | 确认 |
| `MAP_ID_PATTERN` | B | id 字符集 `[A-Za-z0-9_-]` | 确认 |
| `IMapNewDialogProps.existingIds` | B | 新建弹窗冲突校验用现有 id | 确认 |
| `map-new-id` | B | id 输入框测试标识 | 确认 |
| `map-new-id-error` | B | id 字段错误行测试标识 | 确认 |
| `assertMapId` | B | 宿主写盘前收紧校验 | 确认 |
| `createMapId` | B | 删除宿主的自动编号 | 确认 |
| `IMapBatchCreateRequest` | C | 批量新建请求 | 确认 |
| `IMapBatchCreateOutcome` | C | 批量新建结果与局部失败报告 | 确认 |
| `IMapBatchEntry` | C | 模板展开后的单条 | 确认 |
| `IMapEditorCapabilities.createMaps?` | C | 宿主批量建图能力 | 确认 |
| `MapPanel.createMaps` | C | 面板批量建图入口 | 确认 |
| `MapDialogKind.BatchNew` | C | 批量弹窗种类 | 确认 |
| `MapBatchNewDialog` | C | 批量新建弹窗 | 确认 |
| `IMapBatchNewDialogProps` | C | 批量弹窗 props | 确认 |
| `model/batchCreate.ts` | C | 批量纯函数唯一实现 | 确认 |
| `MAP_BATCH_INDEX_TOKEN` | C | 模板序号占位符 `${i}` | 确认 |
| `MAP_BATCH_ID_TEMPLATE_DEFAULT` | C | 默认 id 模板 `MT${i}` | 确认 |
| `MAP_BATCH_TITLE_TEMPLATE_DEFAULT` | C | 默认标题模板 `第 ${i} 层` | 确认 |
| `hasMapIndexToken` | C | 模板是否含序号 token | 确认 |
| `expandMapIndexTemplate` | C | 展开模板序号 | 确认 |
| `resolveBatchEntries` | C | 按区间生成条目 | 确认 |
| `collectBatchConflicts` | C | 收集批内外冲突 | 确认 |
| `createNewRecord` | C | 接收整批共用的格宽格高 | 确认 |
| `model.batchCreate.test.ts` | C | 批量纯函数测试 | 确认 |
| `mapView.batchCreate.test.tsx` | C | 批量弹窗交互测试 | 确认 |
| `map-list-batch` | C | 「新建地图」右侧的批量新建按钮 | 确认 |
| `map-batch-dialog` | C | 批量弹窗根节点 | 确认 |
| `map-batch-min` | C | 区间最小值输入框 | 确认 |
| `map-batch-max` | C | 区间最大值输入框 | 确认 |
| `map-batch-id-template` | C | id 模板输入框 | 确认 |
| `map-batch-title-template` | C | 标题模板输入框 | 确认 |
| `map-batch-id-template-error` | C | id 模板缺 token 错误行 | 确认 |
| `map-batch-width` | C | 地图宽度输入框 | 确认 |
| `map-batch-height` | C | 地图高度输入框 | 确认 |
| `map-batch-cell-width` | C | 格子宽输入框 | 确认 |
| `map-batch-cell-height` | C | 格子高输入框 | 确认 |
| `map-batch-error` | C | 弹窗级错误行 | 确认 |
| `map-batch-partial` | C | 局部失败报告行 | 确认 |
| `map-batch-submit` | C | 批量提交按钮 | 确认 |
| `map-batch-cancel` | C | 批量取消按钮 | 确认 |
| `IMapRenderModel.background` | D | 画布棋盘格背景 | 确认 |
| `MAP_EMPTY_CHECKER_SIZE` | D | 棋盘格块边长 16 | 确认 |
| `buildBackgroundRects` | D | 生成背景矩形 | 确认 |
| `EMPTY_LIGHT` / `EMPTY_DARK` | D | 复用棋盘格颜色 | 确认 |
| `createPlaceholder` | D | 空格不再画占位 | 确认 |
| `drawBackground` | D | 画布一次性画背景 | 确认 |
| 空格 `opacity` 恒为 1 | D | 空白格不受图层不透明度影响 | 确认 |
| `hideLowerLayers` | E | 隐藏更低层开关 | 确认 |
| `MapPanel.setHideLowerLayers` | E | 面板改开关 | 确认 |
| `IMapPanelViewProps.hideLowerLayers` | E | 面板视图传开关值 | 确认 |
| `IMapPanelViewProps.onToggleHideLowerLayers` | E | 面板视图接收开关变化 | 确认 |
| `IMapToolbarProps.hideLowerLayers` | E | 工具栏开关值 | 确认 |
| `IMapToolbarProps.onToggleHideLowerLayers` | E | 工具栏上报开关变化 | 确认 |
| `IMapRenderView.hideLowerLayers` | E | 渲染视图跳过更低层 | 确认 |
| `map-hide-lower` | E | 隐藏更低层 checkbox 测试标识 | 确认 |
| `IMapFileRecord.title` | F | 地图文件顶层标题 | 确认 |
| `IMapDocument.title` | F | 中立文档标题 | 确认 |
| `IMapSummary.title` | F | 清单条目标题 | 确认 |
| `IMapCreateRequest.title` | F | 新建请求标题 | 确认 |
| `IMapDataSection.title` | F | 保存数据域标题 | 确认 |
| `IMapEditorCapabilities.saveMapTitle?` | F | 只改顶层 title 的宿主能力 | 确认 |
| `MapPanel.persistMapTitle` | F | 列表改名落盘 | 确认 |
| `MapPanel.renameMap` | F | 改名校验与乐观更新 | 确认 |
| `IMapListResult` | F | 清单能力新返回形状 | 确认 |
| `IMapEditorCapabilities.listMaps` | F | 返回 summaries 与 missingIds | 确认 |
| `model/titleField.ts` | F | 属性页 title 行定义 | 确认 |
| `MAP_TITLE_FIELD_PATH` | F | title 字段路径 `['title']` | 确认 |
| `MAP_TITLE_SCHEMA` | F | title 字段 schema 片段 | 确认 |
| `IMapPanelViewState.missingMapIds` | F | 视图状态里的缺失 id | 确认 |
| `IMapPanelViewProps.canSaveMapTitle` | F | 地图页改名可用判定 | 确认 |
| `map-list-missing` | F | 缺失报告行测试标识 | 确认 |
| `mapTitleDomain.test.tsx` | F | 标题域测试 | 确认 |
| `normalizeRecord` | F | title 必填并抛错 | 确认 |
| `toMapDocument` | F | 文档输出 title | 确认 |
| `applyMapDataSection` | F | 写回顶层 title | 确认 |
| `MapPanel.save` | F | 标题随数据域保存 | 确认 |
| `{ maps: string[] }` | G | 清单改为纯 id 数组 | 确认 |
| `missingIds` | G | 缺失文件 id 集合 | 确认 |
| `readSummaries` | G | 逐张读标题并收集缺失 | 确认 |
| `writeSummaries` | G | 只写 id 数组 | 确认 |
| `createMap` / `deleteMap` | G | 仍写 id 数组 | 确认 |
| `04.4.1-06-PLAN.md` | H | 标记 superseded | 确认 |
| `04.4.1-13-PLAN.md` | H | 新收口计划取代 06 Task 2 | 确认 |
| `INTERFACE-NAME-FOLLOWUP.md` | H | 本批唯一名字登记表 | 确认 |
