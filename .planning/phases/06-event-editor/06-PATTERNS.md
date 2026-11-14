# Phase 6: 事件编辑器 - Pattern Map

**Mapped:** 2026-11-14
**Files analyzed:** 52 (47 create, 5 modify — includes 16 test files)
**Analogs found:** 37 / 52 (15 new-concept files have only contract-shape analogs)

> **Naming gate (project rule A-2 / D-19):** the file paths, class names, `data-test-id`s and CSS prefix below are the **proposals from `06-UI-SPEC.md` / `06-RESEARCH.md`**. Nothing here is a locked name. The planner must treat `06-INTERFACE-NAME.md` as the source of truth; this document only says *which existing file to copy from*. Method references are written `ClassName.methodName`.

> **Tracked-source check:** every analog path below was verified with `git ls-files -- <path>` (all non-empty). No gitignored mirror paths are referenced. `packages/external/mota-js` is an uninitialized submodule and is **not** used as an analog.

---

## File Classification

### A. New `event` subpath — model layer (pure functions, no DOM, no host)

| New/Modified File (proposed) | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `packages/libs/editor-impl/src/event/constants.ts` | config | none (constants) | `packages/libs/editor-impl/src/code/constants.ts` | exact |
| `packages/libs/editor-impl/src/event/types.ts` | model (contracts) | none (declarations) | `packages/libs/editor-impl/src/code/types.ts` | exact |
| `packages/libs/editor-impl/src/event/model/tree.ts` | utility | transform | `packages/libs/editor-impl/src/shared/jsonc/tableText.ts` (pure-function shape) + `packages/libs/editor-impl/src/map/model/*` | role-match |
| `packages/libs/editor-impl/src/event/model/normalize.ts` | utility | transform | `packages/libs/editor-impl/src/asset/model/assetDefaults.ts` (unsafe-key / deep-copy) | partial |
| `packages/libs/editor-impl/src/event/model/serialize.ts` | utility | transform | `packages/libs/editor-impl/src/shared/jsonc/tableText.ts` (strict → JSON5 two-pass) | role-match |
| `packages/libs/editor-impl/src/event/model/validation.ts` | utility | transform | `packages/libs/editor-impl/src/asset/model/assetDefaults.ts` (`validateAssetConfig`) | partial |
| `packages/libs/editor-impl/src/event/model/index.ts` | barrel | none | `packages/libs/editor-impl/src/map/index.ts` | exact |

### B. New `event` subpath — registry + ports

| New/Modified File (proposed) | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `packages/libs/editor-impl/src/event/registry/registry.ts` | service (stateful class) | CRUD (in-memory map) | `packages/apps/editor/src/blockly/registry/index.ts` (`BlockRegistry.registerPack` / `.replacePack`) | exact (contract) |
| `packages/libs/editor-impl/src/event/registry/builtin.ts` | config (factory) | transform | `packages/libs/editor-impl/src/code/constants.ts` + pack shape from `blockly/registry/types.ts` | partial |
| `packages/libs/editor-impl/src/event/registry/index.ts` | barrel | none | `packages/libs/editor-impl/src/map/index.ts` | exact |
| `packages/libs/editor-impl/src/event/eventSet.ts` | service (port + catalog factory) | request-response | `packages/libs/editor-impl/src/map/types.ts` (`IMapEditorCapabilities` §470-522) | role-match |
| `packages/libs/editor-impl/src/event/eventPanel.ts` | controller (panel data layer) | request-response + CRUD | `packages/libs/editor-impl/src/code/codePanel.ts` | exact |
| `packages/libs/editor-impl/src/event/eventPanelType.ts` | config (factory) | none | `packages/libs/editor-impl/src/map/mapPanelType.ts` / `code/codePanelType.ts` | exact |
| `packages/libs/editor-impl/src/event/event.css` | config (styles) | none | `packages/libs/editor-impl/src/map/map.css` / `code/code.css` | exact |
| `packages/libs/editor-impl/src/event/index.ts` | barrel | none | `packages/libs/editor-impl/src/map/index.ts` | exact |

### C. New `event` subpath — components

| New/Modified File (proposed) | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `.../event/components/EventPanelView.tsx` | component | request-response (Store snapshot) | `packages/libs/editor-impl/src/map/components/MapPanelView.tsx` | exact |
| `.../event/components/EventToolbar.tsx` | component | request-response | `packages/libs/editor-impl/src/code/components/CodeToolbar.tsx` | exact |
| `.../event/components/EventList.tsx` | component | CRUD (list + 4 states) | `packages/libs/editor-impl/src/map/components/MapListPage.tsx` | role-match |
| `.../event/components/EventListItem.tsx` | component | event-driven (row actions) | `packages/libs/editor-impl/src/map/components/MapListRow.tsx` | role-match |
| `.../event/components/EventCreateRow.tsx` | component | CRUD (inline create) | `packages/libs/editor-impl/src/map/components/MapListRow.tsx` (rename input mode) | role-match |
| `.../event/components/EventEditorView.tsx` | component | request-response | `packages/libs/editor-impl/src/code/components/CodePanelView.tsx` | role-match |
| `.../event/components/BlockTree.tsx` | component | event-driven (pointer drag) | `packages/libs/editor-impl/src/map/components/MapListPage.tsx` (§197-266) | partial (flat → nested) |
| `.../event/components/BlockRow.tsx` | component | event-driven | `packages/libs/editor-impl/src/map/components/MapListRow.tsx` | partial |
| `.../event/components/BlockParam.tsx` | component | transform (param commit) | `packages/libs/editor-impl/src/asset/components/AssetConfigView.tsx` + antd usage in `CodeToolbar.tsx` | partial |
| `.../event/components/BlockSearchPopover.tsx` | component | event-driven (filter list) | `packages/libs/editor-impl/src/code/components/CodeAppearancePopover.tsx` | partial |
| `.../event/components/BlockCodePopover.tsx` | component | transform (raw text) | `packages/libs/editor-impl/src/code/components/CodeAppearancePopover.tsx` | partial |
| `.../event/components/EventTextView.tsx` | component | transform (textarea apply) | `packages/libs/editor-impl/src/code/components/CodePanelView.tsx` (textarea region) | partial |
| `.../event/components/EventRealTextView.tsx` | component | transform (read-only pre) | `packages/libs/editor-impl/src/code/components/CodeStatusBlock.tsx` | partial |
| `.../event/components/EventSwitchDialog.tsx` | component | request-response (3-way modal) | `packages/libs/editor-impl/src/shared/panelDialogs/PanelCloseDialog.tsx` | role-match |
| `.../event/components/EventDeleteDialog.tsx` | component | request-response (confirm modal) | `packages/libs/editor-impl/src/map/components/MapListDeleteDialog.tsx` | exact |
| `.../event/components/EventStatusBlock.tsx` | component | none (presentational) | `packages/libs/editor-impl/src/code/components/CodeStatusBlock.tsx` | exact |
| `.../event/components/index.ts` | barrel | none | `packages/libs/editor-impl/src/map/components/index.ts` | exact |

### D. New `event` subpath — tests

| New/Modified File (proposed) | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `.../event/__tests__/fixtures.ts` | test support | in-memory CRUD | `packages/libs/editor-impl/src/code/__tests__/fixtures.ts` | role-match |
| `.../event/__tests__/model.tree.test.ts` | test | transform | `packages/libs/editor-impl/src/code/__tests__/fragment.test.ts` | role-match |
| `.../event/__tests__/model.normalize.test.ts` | test | transform | `packages/libs/editor-impl/src/code/__tests__/json.test.ts` | role-match |
| `.../event/__tests__/model.serialize.test.ts` | test | transform | `packages/libs/editor-impl/src/code/__tests__/json.test.ts` | role-match |
| `.../event/__tests__/model.validation.test.ts` | test | transform | `packages/libs/editor-impl/src/code/__tests__/language.test.ts` | role-match |
| `.../event/__tests__/registry.test.ts` | test | CRUD | `packages/libs/editor-impl/src/code/__tests__/codePanelType.test.ts` | partial |
| `.../event/__tests__/eventSet.test.ts` | test | request-response | `packages/libs/editor-impl/src/code/__tests__/codePanel.open.test.tsx` | partial |
| `.../event/__tests__/translator.test.ts` | test | transform | `packages/libs/editor-impl/src/code/__tests__/fragment.test.ts` | role-match |
| `.../event/__tests__/blockTree.test.tsx` | test | event-driven | `packages/libs/editor-impl/src/code/__tests__/codePanelView.test.tsx` | role-match |
| `.../event/__tests__/blockDrag.test.tsx` | test | event-driven (pointer) | `packages/libs/editor-impl/src/map/__tests__/mapView.listdrag.test.tsx` | exact |
| `.../event/__tests__/blockSearch.test.tsx` | test | event-driven | `packages/libs/editor-impl/src/code/__tests__/codeToolbar.test.tsx` | partial |
| `.../event/__tests__/eventPanel.test.tsx` | test | request-response | `packages/libs/editor-impl/src/code/__tests__/codePanel.test.tsx` | role-match |
| `.../event/__tests__/eventPanelText.test.tsx` | test | transform | `packages/libs/editor-impl/src/code/__tests__/codePanel.modes.test.tsx` | role-match |
| `.../event/__tests__/eventPanelSwitch.test.tsx` | test | request-response | `packages/libs/editor-impl/src/code/__tests__/codePanel.close.test.tsx` | role-match |
| `.../event/__tests__/eventPanelType.test.ts` | test | none | `packages/libs/editor-impl/src/code/__tests__/codePanelType.test.ts` | exact |
| `packages/apps/editor-dev/src/__tests__/devHostEvent.test.tsx` | test | request-response | `packages/apps/editor-dev/src/__tests__/devHostCodeEditor.test.tsx` | role-match |

### E. Modified files

| New/Modified File | Role | Data Flow | Closest Analog / Change | Match Quality |
|---|---|---|---|---|
| `packages/libs/editor-impl/package.json` | config | none | add `"./event": "./src/event/index.ts"` between `./explorer` and `./shell` (§10-20) | exact |
| `.dependencyCruiser.cjs` | config | none | add `event` to the two capability directory lists (§46-62) | exact |
| `packages/apps/editor-dev/src/main.tsx` | composition root | wiring | existing §31-81 | exact |
| `packages/apps/editor-dev/src/demo/eventDemo.ts` (new) | config (demo seed + opener) | request-response | `packages/apps/editor-dev/src/demo/codeDemo.ts` | exact |
| `packages/apps/editor-dev/src/__tests__/devHostEvent.test.tsx` (new) | test | request-response | `packages/apps/editor-dev/src/__tests__/devHostCodeEditor.test.tsx` | role-match |

---

## Pattern Assignments

### 1. `eventPanelType.ts` (config factory)

**Analog:** `packages/libs/editor-impl/src/map/mapPanelType.ts` (better than `codePanelType.ts` because the event panel type has **no** `canOpen` / `createOpenParam` — map shows the optional-hook shape too).

**Imports + factory shape** (mapPanelType.ts:1-8, 53-86):

```ts
import { IEditorPanelFactoryParam, IEditorPanelType } from '@motajs/editor-core';
import { createElement, ReactNode } from 'react';
import { EVENT_PANEL_TYPE_ID } from './constants';
import { EventPanel } from './eventPanel';
import { IEventEditorCapabilities } from './types';

// 地图面板类型的工厂：把注入的地图能力闭包进来，顶层注册时得到一个真正能用的面板类型。
// core 创建面板实例时不传能力，故用工厂而非常量导出；能力包自己在顶层装配，本文件不提供 install。

export function createEventPanelType(capabilities: IEventEditorCapabilities): IEditorPanelType {
  return Object.freeze({
    id: EVENT_PANEL_TYPE_ID,
    name: '事件编辑器',
    icon: createEventIcon(),
    create: (param: IEditorPanelFactoryParam): EventPanel => {
      const panel = new EventPanel(param, capabilities);

      if (param.openParam !== undefined) {
        const target = param.openParam.target;

        if (isEventPanelTarget(target)) panel.setTarget(target);
      }

      return panel;
    },
  });
}
```

- **Do NOT add** `canOpen` / `createOpenParam`: both are optional (`packages/libs/editor-core/src/panel/types.ts:282-300`). The event set is not a path resource, so it must not appear in the explorer candidate list (RESEARCH Q7.6).
- **Inline SVG icon:** copy the `createElement('svg', { width:16, height:16, viewBox:'0 0 16 16', 'aria-hidden': true }, ...)` shape from mapPanelType.ts:14-35 or codePanelType.ts:17-36. `@ant-design/icons` is **not** a dependency (`packages/libs/editor-impl/package.json:41-52`).
- Import convention here: extensionless relative imports, single quotes, no `import type` (root `eslint.config.js` + `scripts/verify/coreImportType.js`).

---

### 2. `eventPanel.ts` (panel data layer — the highest-value analog)

**Analog:** `packages/libs/editor-impl/src/code/codePanel.ts` (1341 lines). Read it in full; copy these sections.

**Class skeleton + constructor** (codePanel.ts:76-220):

```ts
export class EventPanel implements IEditorPanel {
  readonly id: string;
  private readonly context: IEditorPanelContext;
  private readonly capabilities: IEventEditorCapabilities;
  private readonly store: Store<IEventPanelViewState>;
  private readonly component: FC;
  private initialized: boolean = false;
  // ...mutable session state (currentEventId, neutral tree, baseline, text draft, view mode, dialog state)
  // NEVER at module level — see coreModuleState gate below.

  constructor(param: IEditorPanelFactoryParam, capabilities: IEventEditorCapabilities) {
    this.id = param.instanceId;
    this.context = param.context;
    this.capabilities = capabilities;
    this.store = new Store<IEventPanelViewState>({ /* all view fields */ });
    this.component = () =>
      createElement(EventPanelView, {
        store: this.store,
        onSave: (): void => { void this.save(); },
        // one callback per user intent, all `void`-wrapped async
      });
  }
```

**Store publish helper** (codePanel.ts:226-228):

```ts
private publish(changes: Partial<IEventPanelViewState>): void {
  this.store.setState({ ...this.store.state, ...changes });
}
```

**Dirty computation** (codePanel.ts:234-242) — compute from baseline, never a boolean flag alone:

```ts
isDirty(): boolean {
  if (this.store.state.mode === /* … */) return this.currentText !== this.baselineText;
  const path = this.currentPath;
  if (path === undefined) return false;
  return this.currentText !== this.baselineText || this.pendingPaths.has(path);
}
```

**Save = single entry point, retains draft on failure** (codePanel.ts:772-843). Copy the structure: short-circuit when not dirty → parse gate → `saving: true` → write → raise baseline to the **snapshot** → `dirty: this.isDirty()` → `notice: '已保存'`; on error keep draft and set `notice: \`保存失败：${message}\`` with `noticeError: true`. `toErrorMessage` (codePanel.ts:72-74) is the error-normalisation helper to copy.

**Close three-state** (codePanel.ts:1240-1252; mapPanel.ts:938-947):

```ts
async onRequestClose(): Promise<PanelCloseChoice> {
  if (!this.isDirty()) return PanelCloseChoice.Save;

  this.publishCloseDialog({ open: true, saving: false });

  return new Promise<PanelCloseChoice>((resolve) => {
    this.closeDialogResolve = resolve;
  });
}
```

Use **`onRequestClose`**, not `onBeforeClose` — the shell prefers the former (`packages/libs/editor-core/src/panel/types.ts:133-142`, 171-181).

**Discard / switch-out** (codePanel.ts:1218-1234, 1259-1283; mapPanel.ts:952-957, 2705-2707):

```ts
async onSwitchOut(): Promise<void> {
  await this.save(); // this is the ONLY auto-save point; never prompt here
}

onDiscard(): void {
  this.closeDialogResolve = undefined;
  this.publishCloseDialog({ open: false });
  this.captureBaseline(); // reset baseline so dispose's fallback save is a no-op
}
```

**Undo dispatch + barrier** (mapPanel.ts:2658-2668, 2383-2385; `packages/libs/editor-core/src/undo/types.ts:3-10`, `undoSystem.ts:28-55`):

```ts
async undo(context: IUndoContext<unknown>): Promise<void> {
  // EventPanel.undo: switch on EventUndoType, guard data.eventId === currentEventId, set root tree to before-snapshot
}

registerBarrier(data: IEventBarrierData): void {
  this.context.addUndoContext(this, { type: EventUndoType.Barrier, data, barrier: true });
}
```

- **Per-edit undo = whole-root-tree before/after snapshot** (RESEARCH Q5). `EventUndoType` is a numeric `const enum`; payload carries `eventId` and the guard is the second line of defence after the barrier.
- **Barrier on**: new event, delete event, event switch. **No undo record on**: save, view switch, collapse, selection, search, popover open.

**Lifecycle** (codePanel.ts:1162-1186, 1200-1211):

```ts
render(): FC { return this.component; }             // cached in constructor
getTitle(): string { /* `事件 {id}` or `事件编辑器` */ }
async dispose(): Promise<void> { /* clear listener handles, resolve pending dialog, drop state */ }
async onSwitchIn(param?: Record<string, unknown>): Promise<void> { /* refresh event list */ }
```

**Note:** `EventPanel` is a **class with an `interface` declared first** and `implements IEditorPanel` (project code style). Free helpers (`toErrorMessage`, `baseName`) stay bare functions. Import `PanelCloseChoice` from `@motajs/editor-core`.

---

### 3. `registry/registry.ts` (stateful registry class)

**Analog:** `packages/apps/editor/src/blockly/registry/index.ts` — contract shape only; **do not copy Blockly-specific normalisation**.

**Contract types** from `packages/apps/editor/src/blockly/registry/types.ts:167-199`:

```ts
export interface RegistryDiagnostic {
  level: 'error' | 'warning';
  code: string;
  message: string;
  packId?: string;
  blockType?: string;
  input?: string;
}

export interface RegisterPackResult {
  ok: boolean;
  diagnostics: RegistryDiagnostic[];
  registeredBlockTypes: string[];
}

export interface BlocklyBlockPack {
  id: string;
  version: number;
  blocks: Array<BlockSchema | DeclarativeBlockSchema>;
  categories?: ToolboxCategoryDefinition[];
}
```

**Two-level API + atomic commit + rollback** (index.ts:529-579, 581-601):

```ts
register(schema: BlockSchema, options: RegisterOptions = {}): void {
  const result = this.registerPack(
    { id: `legacy:${schema.definition.type}`, version: 1, blocks: [schema] },
    { source: 'builtin' },
    options.override,
  );
  for (const diagnostic of result.diagnostics) {
    console.warn(`BlockRegistry: ${diagnostic.message}`);
  }
}

registerPack(pack, options, allowOverride = false): RegisterPackResult {
  const diagnostics = this.validatePack(normalizedPack, options, allowOverride);
  if (diagnostics.some((item) => item.level === 'error')) {
    return { ok: false, diagnostics, registeredBlockTypes: [] };  // NOTHING written
  }
  // … commit maps only after validation passes …
  return { ok: true, diagnostics, registeredBlockTypes };
}

replacePack(pack, options = { source: 'extension' }): RegisterPackResult {
  const previous = this.packs.get(pack.id);
  // … source mismatch → error …
  if (previous) this.removePack(pack.id);
  const result = this.registerPack(pack, options);
  if (!result.ok && previous) this.registerPack(previous.pack, previous.options); // rollback
  return result;
}
```

**New-registry adaptations:**
- `Map` fields live **on the instance**, never at module scope (`scripts/verify/coreModuleState.js:52`, `eslint.config.js:154-180`).
- `registerBlock(schema)` is the single-block sugar over `registerPack`.
- **Diagnostics, never throw**; caller reads `ok`.
- `replacePack` restores the previous pack on failure.
- The registry only *looks up schemas*; the translator never depends on it (`raw` passes through).

---

### 4. `registry/builtin.ts` (built-in pack factory)

**Analog:** `packages/libs/editor-impl/src/code/constants.ts` (module-level constant style) + the pack shape above.

```ts
// code/constants.ts:1-8 — module-level immutable config
export const CODE_PANEL_TYPE_ID = 'code';
export const DEFAULT_CODE_EXTENSIONS = Object.freeze(['ts', 'tsx', 'js', 'jsx', 'json', 'jsonc']);
```

Apply the same style, but **return a fresh array from a factory** (never `export const BUILTIN_BLOCKS = [...]` — that trips the module-state gate). `Object.freeze` / `as const` are the only structural exemptions (RESEARCH Q2.1, `eslint.config.js:183-188`).

Built-in block catalogue (type ids are string ids — allowed exception; UI copy is Chinese):

| Category | type id | params | bodies / values |
|---|---|---|---|
| 流程 | `control.if` | — | `condition` value; `then` / `else` bodies |
| 流程 | `control.loop` | — | `condition` value; `body` body |
| 流程 | `control.return` | — | `value` value |
| 数据 | `data.variable` | `name` short text; `initial?` value | — |
| 数据 | `data.text` | `text` | — |
| 调用 | `call.externalEvent` | `eventId` (searchable select) | — |
| 注释 | `comment.note` | `text` (long, italic muted) | — |

---

### 5. `eventSet.ts` (host port + read-only catalog)

**Analog:** `packages/libs/editor-impl/src/map/types.ts:470-522` (`IMapEditorCapabilities`) — asynchronous host methods that reject on failure and use optional methods for unsupported operations.

```ts
// map/types.ts:470-508 — the injection shape to mirror
export interface IMapEditorCapabilities {
  listMaps(): Promise<IMapListResult>;
  openMap(mapId: string): Promise<IMapDocument>;
  saveMapData(data: IMapDataSection): Promise<void>;
  saveMapList?(summaries: readonly IMapSummary[]): Promise<void>;   // optional host capability
  deleteMap?(mapId: string): Promise<void>;
  // …
}
```

**Event-port shape** (RESEARCH Q3): `list()` / `read(id)` / `write(id, record)` / `create(id, record)` / `remove(id)`. Failure = rejected promise; missing read = `null` (never throw to distinguish “missing” from “read failed”). **Direction is host → editor**; the catalog (`createEventCatalog(port)`) is editor → host and only needs `list` / `getMeta`.

**Host-side bidirectional translation** — copy the split from `packages/apps/editor-dev/src/backend/mapFiles.ts`:

```ts
// mapFiles.ts:436-441 — write only my own slice, deterministically
async function writeMapRecord(backend, mapId, record): Promise<void> {
  const path = mapFilePath(mapId);
  await backend.makeDirectory(MAP_DIRECTORY_PATH);
  await backend.writeFile(path, serializeTableText(record, ''));
}

// mapFiles.ts:564-597 — real → neutral
export function toMapDocument(record: IMapFileRecord, tileGroups): IMapDocument { /* … */ }

// mapFiles.ts:609-634 — neutral → real, replace only the fields this panel owns
export function applyMapDataSection(record, section): IMapFileRecord { /* … */ }
```

For events: `toNeutral(record)` / `toReal(neutral)` each return `{ ok, diagnostics, value }`; `toReal` must be a deterministic pure function (same tree twice → byte-identical).

---

### 6. Model layer — `tree.ts`, `normalize.ts`, `serialize.ts`, `validation.ts`

**Serialization analog:** `packages/libs/editor-impl/src/shared/jsonc/tableText.ts` — the strict → JSON5 two-pass, plus `JSON.stringify(value, null, 2)` output.

```ts
// tableText.ts:83-102 — strict first, then a lenient fallback; never throws out
export function parseTableText(text: string): ITableTextParseResult {
  const whole = attemptStrict(text);
  if (whole.ok) return { status: TableTextParseStatus.Conforming, prefix: '', value: whole.value };
  // … marker split …
  const lenient = attemptLenient(text);
  if (lenient.ok) return { status: TableTextParseStatus.NeedsCommentStrip, prefix: '', value: lenient.value };
  return { status: TableTextParseStatus.Invalid, prefix: '' };
}

// tableText.ts:110-114 — deterministic output
export function serializeTableText(value: unknown, prefix: string): string {
  const body = JSON.stringify(value, null, 2) ?? '';
  return prefix.length === 0 ? body : `${prefix}${body}`;
}
```

New event serializer: `serializeNeutralEvent(normalize(event))` with strict JSON, 2 spaces, LF, no trailing newline; parser: `JSON.parse` → `JSON5.parse` → `null` (same two-pass).

**Unsafe-key filtering analog:** `packages/libs/editor-impl/src/asset/model/assetDefaults.ts:23-30`:

```ts
function isUnsafeKey(key: string): boolean {
  return key === '__proto__' || key === 'constructor' || key === 'prototype';
}
```

Copy this verbatim into the normalizer and apply it to `params` / `bodies` / `values` / `raw` (RESEARCH Pitfall 14).

**Denormalisation / finite numbers:** reject `NaN` / `Infinity` in the normalizer *and* at the `InputNumber` layer (two layers, per RESEARCH Q1).

**Tree operations:** keep them bare functions (project style A-10). Recommended split — `flatten` (pre-order rows with `{ node, depth, path, parentPath, indexInParent }`), `insertBlock`, `removeBlock`, `moveBlock`, `setParam`, `setValueSlot`, `findSubtree`, `canDrop(tree, dragPath, targetIndex, targetDepth)`. No DOM, no React, no registry import.

---

### 7. `EventPanelView.tsx` (panel composition) + text views

**Analog:** `packages/libs/editor-impl/src/map/components/MapPanelView.tsx` (top 60 lines define the canonical view assembly) and `packages/libs/editor-impl/src/code/components/CodePanelView.tsx`.

**CSS import must be the first line of the rendering component** (MapPanelView.tsx:1; CodePanelView.tsx:8; `FileBrowser.tsx:5`):

```tsx
import '../event.css';
import { useStore } from '@tanstack/react-store';
import { Store } from '@tanstack/store';
import { Button, Spin } from 'antd';
import { PanelCloseChoice } from '@motajs/editor-core';
import { ExternalChangeDialog, PanelCloseDialog } from '../../shared/panelDialogs';
```

**Store subscription pattern** (MapPanelView.tsx:2, 614; pattern in MapPanelViewProps.ts:59-60):

```tsx
export function EventPanelView(props: IEventPanelViewProps): ReactElement {
  const state = useStore(props.store, (snapshot) => snapshot);
  // render toolbar + side list + view bar + content; the CONTENT area is the only scroll container
}
```

- Mount the shared `PanelCloseDialog` for tab close (mapPanel view uses it at MapPanelView.tsx:52). The **event-switch** dialog is a separate component because its copy differs (RESEARCH Q5/A6).
- `EventPanelView` owns the left event list; `EventEditorView` (the embeddable reusable component) does **not** (CONTEXT D-09).
- No `document` / `navigator` anywhere — the gates ban them even in tests (`scripts/verify/coreModuleState.js:52`).

**Text views:** `EventTextView.tsx` = antd `Input.TextArea` + two buttons; `EventRealTextView.tsx` = read-only `<pre>` + copy button. Copy **must** go through injected `ICopyCapability` (`packages/libs/editor-impl/src/react/capabilities.ts:78-84`); no `navigator.clipboard` fallback (RESEARCH Q5, UI-SPEC §5.2). Intercept Ctrl/Cmd+Z in both text surfaces with `event.stopPropagation()` (RESEARCH Pitfall 1) — pending A-10 confirmation.

---

### 8. `BlockTree.tsx` — pointer drag (the highest-risk component)

**Analog:** `packages/libs/editor-impl/src/map/components/MapListPage.tsx` — copy the **pointer model**, **not** the flat insert algorithm.

**Pointer capture + drag state** (MapListPage.tsx:192-202):

```tsx
const handleDragPointerDown = (event: PointerEvent<HTMLElement>, path: string): void => {
  if (!props.canReorder) return;
  listRef.current?.setPointerCapture?.(event.pointerId);
  setDrag({ from: path, insert: path, depth: depthOf(path), cancelled: false });
};
```

**Container listeners** (MapListPage.tsx:307-316):

```tsx
<div
  ref={listRef}
  data-test-id="event-block-tree"
  onPointerMove={handleDragPointerMove}
  onPointerUp={handleDragPointerUp}
  onPointerCancel={(): void => setDrag(undefined)}
  onKeyDown={handleListKeyDown}
>
```

**Insert index by row midpoints** (MapListPage.tsx:208-243) — reuse the midpoint loop; **extend** it for nested rows and a horizontal 16px depth snap.

**Insert-line element** (MapListPage.tsx:346-348):

```tsx
{drag === undefined || drag.cancelled ? null : (
  <div className="emap-map-list-insert" style={{ top: drag.insertTop }} />
)}
```

**Keyboard reorder guard** (MapListPage.tsx:273-289): move, then bail on `to < 0 || to > n - 1 || to === index`. Extend with `Alt+→` / `Alt+←` for depth.

**Event-tree additions (not in the analog):**
- Nested subtree move + `canDrop` legality (parent into own subtree must be rejected — RESEARCH Pitfall 12).
- Variable row height: measure `getBoundingClientRect().height` at drag start, accumulate; never assume 24/28px (Pitfall 5).
- `transform: translateY(±h)` give-way animation, 120ms; honour `prefers-reduced-motion`.
- Auto-scroll with `requestAnimationFrame`; cancel on up/cancel/unmount.
- Stable React keys via a session-level `WeakMap<node, string>` — **never** the path (Pitfall 4).
- Default to read-only chips; mount heavy antd controls only for the active row/popover (Pitfall 11).

---

### 9. `EventList / EventListItem / EventCreateRow` and dialogs

**Analog:** `MapListPage.tsx` four-state rendering (`renderLoading` 80-87, `renderError` 95-107, `renderEmpty` 113-120, `renderList` 306-350) and `MapListRow.tsx` (row + inline rename input + drag handle + trailing actions).

Four states to copy verbatim in shape: loading (`Spin` + text), error (title + reason + retry), empty (title + next-step body), ready (list only mounted in ready state). Use `data-state` attributes like the analog.

**Delete dialog:** `packages/libs/editor-impl/src/map/components/MapListDeleteDialog.tsx` — controlled `Modal width={420}`, `closable={false}`, `maskClosable={false}`, focus lands on cancel, both buttons disable while deleting, error text above the footer.

**Switch dialog:** copy the structure of `packages/libs/editor-impl/src/shared/panelDialogs/PanelCloseDialog.tsx:16-86` but with the event-switch copy and a distinct `data-test-id`; do not mutate the shared component.

---

### 10. `event.css`

**Analog:** `packages/libs/editor-impl/src/map/map.css` (`var(--editor-accent, #1677ff)` at §369-370), `packages/libs/editor-impl/src/code/code.css` (mono font at §41), `packages/libs/editor-impl/src/shared/panelDialogs/panel-dialogs.css` (`.edlg-*`).

- Prefix `.eevent-` (proposal, mirrors `.ecode-` / `.emap-` / `.etable-` / `.efb-`).
- Every color reads `var(--editor-*, <light fallback>)`; never hard-code light backgrounds.
- Only allowed exception: `rgba(0,0,0,0.04)` hover overlay (UI-SPEC Color).
- `sideEffects` already covers `./src/**/*.css` (`packages/libs/editor-impl/package.json:6-8`), so `import '../event.css'` is retained.

---

### 11. `event/index.ts` + sub-barrels

**Analog:** `packages/libs/editor-impl/src/map/index.ts`:

```ts
export * from './types';
export * from './constants';
export * from './model';
export * from './components';
export * from './mapPanel';
export * from './mapPanelType';
```

Rules (A-5): barrel files use `export *` only, no hand-listed names, **no cross-directory deep re-export** (`export * from './xxx/yyy'` is forbidden). So `src/event/index.ts` re-exports only same-level modules; `model/index.ts` / `registry/index.ts` / `components/index.ts` re-export their own neighbours.

---

### 12. `packages/libs/editor-impl/package.json`

**Change:** add one line to `exports` (`packages/libs/editor-impl/package.json:10-20`):

```json
"./event": "./src/event/index.ts"
```

Place it between `"./explorer"` and `"./shell"` (order is semantics-free). Do **not** add dependencies: `antd` (peer+dev), `json5`, `@tanstack/store`, `@tanstack/react-store` are already present (§25-52).

---

### 13. `packages/apps/editor-dev/src/demo/eventDemo.ts` + `main.tsx`

**Analog:** `packages/apps/editor-dev/src/demo/codeDemo.ts` (entire file, 207 lines) and `packages/apps/editor-dev/src/main.tsx:31-81`.

Copy the demo shape:

```ts
// codeDemo.ts:113-119 — seed constants into the backend
export function seedCodeDemo(backend: MemoryBackend): void {
  for (const file of CODE_DEMO_FILES) backend.seed(file.path, file.content);
}

// codeDemo.ts:176-207 — register menu items, no self-assembly into core
export function registerCodeDemo(core: EditorCore, opener: ICodePanelOpener, backend: MemoryBackend): void {
  core.shellSystem.registerMenuItem({ id: CODE_DEMO_ITEM_200_MENU_ID, title: '…', onClick: (): void => { /* … */ } });
  // …
}
```

**Composition root wiring** (`main.tsx:31-81`):

```tsx
const core = new EditorCore();
const backend = new MemoryBackend();
// …
core.shellSystem.registerPanelType(createEventPanelType(eventDemo.capabilities));
registerEventDemo(core, backend);
// …
await core.initialize({ fs: backend, maxUndoStep: backend.maxUndoStep, ignore: ['node_modules', '.git'] });
```

New demo file must export: demo event-set seed (including one `@internal/...` event), demo translator, demo block pack (`createDemoBlocks()`), `createEventPanelType` capabilities bundle, and menu registration. Use `core.shellSystem.openBlankTab()` + `core.shellSystem.openPanelInTab(tabId, EVENT_PANEL_TYPE_ID, { target: { eventId } })` (see codeDemo.ts:126-153). **No** `canOpen` / `createOpenParam`.

---

### 14. `.dependencyCruiser.cjs` (modified — gate correctness)

Current capability list (`§54-62`):

```js
{
  name: 'capabilities-must-not-import-each-other',
  from: { path: '^packages/libs/editor-impl/src/(code|table|map|asset|explorer)/.+' },
  to: {
    path: '^packages/libs/editor-impl/src/(code|table|map|asset|explorer)/.+',
    pathNot: '^packages/libs/editor-impl/src/$1/.+',
  },
},
```

Add `event` to both `from` and `to` groups, and to `react-and-shell-must-not-import-capabilities` (`§46-52`). Do **not** add `event` to `coreEngineNeutral.js` — that gate only scans `editor-core` (`scripts/verify/coreEngineNeutral.js:49`).

Also update the root barrel rule if applicable (`§36-44` lists `code|map|asset|shell|react`; add `event` so the root barrel cannot import it).

---

### 15. Tests

**Framework/config:** Vitest 4 + jsdom + `@testing-library/react`, `testIdAttribute: 'data-test-id'`.

**Pointer test analog** — `packages/libs/editor-impl/src/map/__tests__/mapView.listdrag.test.tsx`:

```tsx
configure({ testIdAttribute: 'data-test-id' });

beforeEach(() => {
  stubRects();
  // jsdom 没有 PointerEvent：用 MouseEvent 顶上，测试才能带 clientY 触发拖动
  Object.defineProperty(window, 'PointerEvent', { configurable: true, writable: true, value: MouseEvent });
});
```

Row-rect stubbing (`§79-95`) returns increasing rectangles by `data-test-id`; reuse the same technique keyed on `event-block-row-{path}`. Add an rAF stub for auto-scroll, or avoid triggering auto-scroll in unit tests.

**Fake port / translator analog** — `packages/libs/editor-impl/src/code/__tests__/fixtures.ts:1-10`: each capability ships its **own** fixture file to avoid cross-capability imports (the dependency gate forbids `event → code/table/map`). Put fake event set + fake translator + test schemas + a 500-block fixture in `src/event/__tests__/fixtures.ts`.

**`fakeMonaco` is not needed** — the event subpath never imports Monaco (UI-SPEC A-04). `packages/apps/editor-dev/src/__tests__/fakeMonaco.tsx` only serves code-panel tests.

**Panel test analog** — `packages/libs/editor-impl/src/code/__tests__/codePanel*.test.tsx`: mount the panel class directly with a fake `IEditorPanelContext`, assert `isDirty()` / notices / close choices. `codePanel.close.test.tsx` is the closest analog for the three-state switch/close flow.

**Dev-host test analog** — `packages/apps/editor-dev/src/__tests__/devHostCodeEditor.test.tsx`: real `createEventPanelType` + `MemoryBackend`, exercise open → edit → save → reopen.

---

## Shared Patterns

### S1. Injected capabilities (all components touching point-pick / asset-pick / copy)

**Source:** `packages/libs/editor-impl/src/react/capabilities.ts:39-93`
**Apply to:** `eventPanel.ts`, `eventPanelType.ts`, `BlockParam.tsx`, `EventRealTextView.tsx`

```ts
export interface IPointSelectOpener {
  open(request: IPointSelectOpenRequest): Promise<IPointSelectResult | null>;
}
export interface IAssetPickerOpener {
  open(request: IAssetPickerOpenRequest): Promise<IAssetPickerResult | null>;
}
export interface ICopyCapability {
  copyText(text: string): Promise<void>;
}
```

The event subpath **may** import `../react` (the dependency rule only forbids the reverse direction, `.dependencyCruiser.cjs:46-51`). It must **not** import `table` / `map` / `code`.

**Provider merge semantics** — `packages/libs/editor-impl/src/react/components/CapabilityProvider.tsx:39-67`: provided values override ambient, missing values fall through, missing optional openers fall back to a default modal. Copy the “provided ?? ambient ?? default” merge if a provider is needed; otherwise accept capabilities via `createEventPanelType(capabilities)`.

### S2. Undo / redo — no second history stack

**Source:** `packages/libs/editor-core/src/undo/types.ts:3-10`, `undoSystem.ts:28-55`, `panel/types.ts:115-121`
**Apply to:** `eventPanel.ts`

```ts
this.context.addUndoContext(this, { type: EventUndoType.Insert, data: { eventId, before, after } });
```

- `barrier: true` for non-undoable actions (`EventUndoType.Barrier`).
- Guard every record with `data.eventId !== currentEventId → return`.
- Never bind global shortcuts inside the panel; the shell owns Ctrl/Cmd+Z (`shellSystem.ts:376-390`).

### S3. Panel lifecycle contract

**Source:** `packages/libs/editor-core/src/panel/types.ts:6-13, 133-150, 208-242`
**Apply to:** `eventPanel.ts`

| Hook | Obligation |
|---|---|
| `initialize()` | load event list; idempotent (`if (this.initialized) return;`) |
| `onSwitchIn(param?)` | refresh list |
| `onSwitchOut()` | auto-save all unsaved changes; **no dialogs** |
| `onRequestClose()` | 3-way `PanelCloseChoice` via pending Promise |
| `onDiscard()` | drop draft + pending writes |
| `dispose()` | release everything; fallback save must be a no-op after discard |
| `render()` | return the constructor-cached component |

### S4. Store snapshot → view

**Source:** `codePanel.ts:174-220, 226-228`; `MapPanelView.tsx:59-60, 614`
**Apply to:** `eventPanel.ts` + all `Event*` / `Block*` components

- Mutable state lives **only** on the panel instance.
- `publish` merges a partial into the `Store<...ViewState>`.
- Views read via `useStore(store, selector)`.
- View state fields hold UI-visible values only (status, dirty, saving, notice, view mode, dialog states) — never the whole tree (the tree goes through explicit props/actions to avoid 500-row re-renders).

### S5. Error handling / diagnostics

**Source:** `blockly/registry/types.ts:182-199`; `tableText.ts:83-102`; `map/types.ts:470-522`
**Apply to:** registry, translator port, text parsing, save

- Registry returns `{ ok, diagnostics }`, never throws.
- Translator returns `{ ok, diagnostics, value }`, never throws.
- Text parse returns `null` / a status union, never throws out.
- Event-set port rejects on failure; missing read is `null`.
- All UI error text is Chinese and actionable (UI-SPEC Copywriting).

### S6. Structural gates (must stay green)

| Gate | Constraint that bites the event subpath |
|---|---|
| `scripts/verify/coreModuleState.js` | No `fetch` / `document` / `navigator` / `localStorage` / `XMLHttpRequest` in `editor-impl/src` **including tests** (§52). No module-level mutable containers in production source (§46-59). |
| `scripts/verify/coreImportType.js` | No `import type`. Use ordinary imports; `export type` for type re-exports. |
| `scripts/verify/coreBoundaries.js` | New directory auto-scanned (§46). `.dependencyCruiser.cjs` must add `event` to capability lists; otherwise the mutual-exclusion rules silently don't cover it. |
| `scripts/verify/coreEngineNeutral.js` | Scans **only** `editor-core/src`; do not add `editor-impl`. |
| `scripts/verify/implExports.js` | Already red (missing `./explorer`, no `subpathStatus.json`, §45). **Do not use as a phase gate** (RESEARCH Pitfall 10). |
| `pnpm lint` / `pnpm format:check` / `pnpm typecheck` / both package `test` | Must exit 0. |

---

## No Analog Found

Files with no true predecessor; the planner should use `06-RESEARCH.md` guidance and the contract shapes above, not a code copy.

| File (proposed) | Role | Data Flow | Reason |
|---|---|---|---|
| `event/model/tree.ts` | utility | transform | No generic editor tree model exists; only flat map lists and JSONC parsers. Use RESEARCH Q1/Q4 tree-operation list. |
| `event/model/normalize.ts` | utility | transform | No deterministic key-order normalizer exists; only unsafe-key filtering (`assetDefaults.ts`). |
| `event/registry/registry.ts` | service | CRUD | Old Blockly registry has the **contract**, but its schema/format is intentionally not reused (RESEARCH Q2). |
| `event/eventSet.ts` | service | request-response | No event-set concept exists anywhere in the repo. |
| `event/components/BlockTree.tsx` | component | event-driven | Nested depth + variable row height + auto-scroll + give-way animation has no precedent (MapListPage is flat/fixed-height). |
| `event/components/BlockSearchPopover.tsx` | component | event-driven | No grouped-search-with-keyboard popover exists. |
| `event/components/BlockCodePopover.tsx` | component | transform | No raw-code popover; `CodeAppearancePopover` is a control popover, not a text editor. |
| `event/__tests__/blockDrag.test.tsx` | test | event-driven | Pointer test technique exists; nested-tree drag scenarios do not. |

**Also note — explicitly out of scope (do not touch):**
- `packages/libs/editor-impl/src/react/capabilities.ts` (`IEventEditorOpener` stays as-is, CONTEXT D-14).
- `packages/libs/editor-impl/src/shared/schemaForm/components/TableRow.tsx` (table event-field call site stays as-is).
- Old Blockly under `packages/apps/editor/src/blockly/**` — reference only, never modified.

---

## Metadata

**Analog search scope:** `packages/libs/editor-impl/src/{map,code,table,asset,shared,react}`, `packages/libs/editor-core/src/{panel,undo,shell}`, `packages/apps/editor-dev/src/{,backend,demo,__tests__}`, `packages/apps/editor/src/blockly/registry`, root gate scripts and `.dependencyCruiser.cjs`.
**Files scanned:** 31 read in full or targeted.
**Pattern extraction date:** 2026-11-14.
**Tracked-source verification:** all analog paths returned non-empty from `git ls-files -- <path>`.
