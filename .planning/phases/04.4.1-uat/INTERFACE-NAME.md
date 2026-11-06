# Phase 04.4.1 — 接口与命名登记 / 地图编辑器 UAT 收尾

**Status: 已确认（2026-11-05，对话确认）**

> 这份文件是本阶段（04.4.1）全部新增 / 删除名字的唯一来源；02–06 各计划只允许照抄这里的名字，不得改名或另造同义形状。
>
> 本文全部名字已于 2026-11-05 由用户逐项对话确认。本文只做登记，不改任何源码：唯一的改动就是新增本文件，`packages/**` 一个字节都不动。

**确认记录：** 本节登记的 8 个新增名字 —— `IMapListRowProps.displayTitle`、`IMapPanelViewProps.onSetEventLayer`、`data-test-id="map-layer-event-{layerId}"`、CSS `.emap-map-list-action.is-event`、文案「设为事件层」/「取消事件层」、新文件 `model/layerNames.ts`、`model.layerNames.test.ts`、新测试文件 `mapTabMultiOpen.test.tsx`（文件名与路径见对应小节）—— 已于 2026-11-05 由**用户对话确认**，来源记为「用户对话确认」。连同更早确认的原始名字，本文件全部条目均为已确认状态，全文不再出现任何未确认措辞。本段只记录确认结果，不承诺任何未来的确认动作。

---

## 全局约定

本阶段真正用到的五条约定：

1. **方法引用：** 一律写 `类名.方法名` 或 `接口名.方法名`；只有自由函数写裸名。
2. **接口成员只读：** 接口成员默认 `readonly`。
3. **枚举形态：** 若有枚举，一律 `const enum` + 数字成员 + 大驼峰成员名。
4. **类型导入：** 禁止 `import type`；类型再导出用 `export type`。
5. **文件头注释：** 不写文件头注释；文件级说明写在 import 之后、正式代码之前。

---

## B｜地图多开与同名跳转

本节解决「地图面板能不能同时开两张图、打开同一张图会不会开两个标签」这件事。**本项不新增任何对外名字**，只登记两件复用 / 删除既有名字的事，以及一个新的测试文件。

| 名称 | 种类 | 用途 |
|------|------|------|
| `IEditorPanelContext.focusResourceTab` | 既有 core 方法（复用，不新增） | 把已经开着同一个资源的标签切到前台并回答有没有找到；地图面板的列表点行与换图都直接复用它。 |
| `IEditorPanelType.reuseTab` | 既有可选成员（删除一处使用点） | 地图面板类型不再声明它，因此地图可以同时开多个标签；素材管理器的同名声明保留不动。 |
| `mapTabMultiOpen.test.tsx` | 新测试文件（`packages/libs/editor-impl/src/map/__tests__/`） | 钉住多开、资源管理器同名跳转、列表点行同名跳转。 |

同一节内另有测试迁移：`mapTabReuse.test.tsx` 删除，其中「自报当前地图路径」的用例原样搬进新文件 `mapTabMultiOpen.test.tsx`。

本登记取代 04.3 D-31 中「地图编辑器声明复用标签」这一半；素材管理器的 `reuseTab` 保持不变。

本阶段不为「多开」新增组件名、CSS 类名或视图字段。

---

## C｜图层显示名映射与改名布局

本节解决「图层行显示英文别名看不懂、进入改名后输入框把整行挤成竖排」这两件事。显示名只作用在界面上，数据里承载别名的字段仍是 `IMapLayer.name`。

| 名称 | 种类 | 用途 |
|------|------|------|
| `model/layerNames.ts` | 新文件（`packages/libs/editor-impl/src/map/model/layerNames.ts`） | 别名与显示名的唯一来源；纯常量与纯函数，不读文件。 |
| `MAP_LAYER_DISPLAY_NAMES` | 模块级不变常量 | 别名 → 中文显示名的映射表；逐字为 bg→背景层 1、bg2→背景层 2、event→事件层、fg→前景层 1、fg2→前景层 2。 |
| `resolveLayerDisplayName` | 自由函数 | 入参别名、返回显示名；表里查不到就原样返回，空串也原样返回，由调用方保留既有的「图层 N」空名兜底。 |
| `IMapListRowProps.displayTitle` | 可选 props 成员，字符串 | 行上显示的文本，缺省等于 `title`；图层页传映射后的中文名，而 `title` 仍是原始别名，供内联改名读写的仍是别名。 |
| `model.layerNames.test.ts` | 新测试文件（`packages/libs/editor-impl/src/map/__tests__/`） | 钉住映射表五个内置别名、未命中原样返回、空串原样返回。 |

**编辑口径（写死）：** 行内改名编辑原始别名（输入框里显示的是 `bg`），提交成功后行上才显示「背景层 1」；禁止把中文写进别名；保存回地图数据的仍是别名本身。

**改名布局（D-08 落点）：** `.emap-map-list-edit` 必须改成 `flex: 1 1 0; min-width: 0`，不得用会取内容宽度的 `auto` 做基准；错误行仍用 `flex: 1 0 100%` 独占第二行。

---

## D｜新建地图默认图层与自建层别名

本节解决「新建地图只给一层、作者要自己补层」以及「新增图层的默认名用中文别名」这两件事。

| 名称 | 种类 | 用途 |
|------|------|------|
| `MAP_DEFAULT_LAYER_ALIASES` | 模块级不变常量，只读字符串数组 | 按自底向顶列出新建地图预置的五个别名 bg、bg2、event、fg、fg2。 |
| `MAP_CUSTOM_LAYER_ALIAS_PREFIX` | 模块级不变常量，值 `'layer'` | 自建图层的默认别名是 `layer` 加「当前层数 + 1」，即五层默认地图上新加的第一层预填 `layer6`。 |

同一节登记三项删除：

| 删除的名称 | 种类 | 说明 |
|------------|------|------|
| `IMapCreateRequest.layerName` | 接口成员（删除） | 新建弹窗不再收集初始图层名。 |
| `MAP_DEFAULT_LAYER_NAME` | 常量（删除） | 随初始图层名一并移除。 |
| `map-new-layer`（`data-test-id`） | 测试标识（删除） | 连同「初始图层名称」字段整块移除，不得留空壳。 |
| `map-new-layer-error`（`data-test-id`） | 测试标识（删除） | 同上，随字段整块移除。 |

五个默认别名的中文显示名一律由 C 节的映射表给出，本节不另写一份。

---

## E｜事件层标记

本节解决「编辑器里没有指定哪一层是事件层的入口」这件事。

| 名称 | 种类 | 用途 |
|------|------|------|
| `MapPanel.setDefaultEventLayer` | 方法，入参图层标识、无返回值 | 把该层标成事件层：传入当前事件层等于取消；任意时刻最多一个事件层，允许没有事件层。 |
| `IMapPanelViewProps.onSetEventLayer` | 可选 props 回调，入参图层标识 | 面板视图把图层页的动作转交给面板，命名与既有 `onRenameLayer` / `onStartAddLayer` 同形。 |
| `IMapLayerListPageProps.onSetEventLayer` | 必填 props 回调，入参图层标识 | 图层页把它上报给面板视图。 |
| `IMapListRowProps.eventLayer` | 可选 props 成员，布尔 | 这一行是不是当前事件层，决定按钮是「设为事件层」还是「取消事件层」。 |
| `IMapListRowProps.onSetEventLayer` | 可选 props 回调 | 两页共用的行只在传了它时才渲染这个按钮，地图页不传。 |
| `extra.eventLayerAlias` | 宿主记录的 `extra` 里的数据字段，字符串 | 保存时写当前事件层的别名，缺省表示没有事件层，读取时按别名匹配回图层。 |
| `.emap-map-list-action.is-event` | CSS 修饰类 | 当前事件层的按钮用 accent 色，与 `.is-danger` 同一层级复用同一个按钮类。 |
| `data-test-id` 形状 `map-layer-event-{layerId}` | 测试标识 | 即共用行的 `{prefix}-event-{id}`，与 `map-layer-rename-{id}` 同形。 |

规则：允许没有事件层；任意时刻最多一个；对当前事件层再点即取消。

文案两条：未选中时 `aria-label` / `title` 为「设为事件层」，已选中时为「取消事件层」；按钮带 `aria-pressed` 表示选中态。

**D-07 副作用（预期，必须写进验收）：** `isEventLayer` 是编辑器自有字段；从本阶段起作者可指定它，因此 `model/passability.ts` 里「只允许在事件层通行」的规则会真正生效，这是预期行为，必须写进验收而不是当成回归。

---

## 使用约束

1. 本文件是 02–06 各计划的唯一名字来源，只允许照抄，不得改名或另造同义形状。
2. 凡本节未登记的新名字（组件名、CSS 类名、`data-test-id`、props、方法）一律不得落进代码。
3. 方法引用一律写 `类名.方法名` 或 `接口名.方法名`；自由函数写裸名。
4. 本阶段判断「名字是否合规」的唯一依据就是这份文件。
