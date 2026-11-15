import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { EditorCore, IEditorPanelType } from '@motajs/editor-core';
import '@motajs/editor-impl';
import { AssetCapabilityProvider } from '@motajs/editor-impl/asset';
import { createCodePanelType } from '@motajs/editor-impl/code';
import { BlockRegistry, createBuiltinEventPack, createEventPanelType } from '@motajs/editor-impl/event';
import { createFileExplorerPanelType } from '@motajs/editor-impl/explorer';
import { tablePanelType } from '@motajs/editor-impl/table';
import { MemoryBackend } from './backend/memoryBackend';
import { ASSET_DEMO_CATEGORIES, registerAssetDemo, seedAssetDemo, seedUnregisteredAssetDemo } from './demo/assetDemo';
import { createCodePanelOpener, registerCodeDemo, seedCodeDemo } from './demo/codeDemo';
import { createDemoBlocks, createDemoEventPort, registerEventDemo } from './demo/eventDemo';
import { registerDevMenu } from './demo/devMenu';
import { DEMO_PANEL_TYPE, DEMO_SAMPLE_CONTENT, DEMO_SAMPLE_PATH } from './demo/demoPanel';
import { registerMapDemo, seedMapDemo } from './demo/mapDemo';
import {
  createTablePanelOpener,
  TABLE_DEMO_COMMENTED_DATA,
  TABLE_DEMO_COMMENTED_DATA_PATH,
  TABLE_DEMO_COMMENTED_SCHEMA_PATH,
  TABLE_DEMO_DATA,
  TABLE_DEMO_DATA_PATH,
  TABLE_DEMO_SAMPLE_SCHEMA,
  TABLE_DEMO_SCHEMA,
  TABLE_DEMO_SCHEMA_PATH,
  TABLE_DEMO_SYSTEM_PREFIX_DATA,
  TABLE_DEMO_SYSTEM_PREFIX_DATA_PATH,
  TABLE_DEMO_SYSTEM_PREFIX_SCHEMA_PATH,
  TABLE_PRESETS,
} from './demo/tableDemo';

const core = new EditorCore();
const backend = new MemoryBackend();
const eventRegistry = new BlockRegistry();
eventRegistry.registerPack(createBuiltinEventPack());
eventRegistry.registerPack({ id: 'demo', version: 1, blocks: createDemoBlocks() });
const eventPort = createDemoEventPort();

backend.seed(DEMO_SAMPLE_PATH, DEMO_SAMPLE_CONTENT);
backend.seed(TABLE_DEMO_DATA_PATH, TABLE_DEMO_DATA);
backend.seed(TABLE_DEMO_SCHEMA_PATH, TABLE_DEMO_SCHEMA);
backend.seed(TABLE_DEMO_SYSTEM_PREFIX_DATA_PATH, TABLE_DEMO_SYSTEM_PREFIX_DATA);
backend.seed(TABLE_DEMO_SYSTEM_PREFIX_SCHEMA_PATH, TABLE_DEMO_SAMPLE_SCHEMA);
backend.seed(TABLE_DEMO_COMMENTED_DATA_PATH, TABLE_DEMO_COMMENTED_DATA);
backend.seed(TABLE_DEMO_COMMENTED_SCHEMA_PATH, TABLE_DEMO_SAMPLE_SCHEMA);
await seedAssetDemo(backend);
seedUnregisteredAssetDemo(backend);
await seedMapDemo(backend);
seedCodeDemo(backend);
core.shellSystem.registerPanelType(DEMO_PANEL_TYPE);
core.shellSystem.registerPanelType(tablePanelType);
core.shellSystem.registerPanelType(createCodePanelType({}));
const codePanelOpener = createCodePanelOpener(core);
registerDevMenu(core);
registerCodeDemo(core, codePanelOpener, backend);
const eventCapabilities = registerEventDemo(core, eventRegistry, eventPort);
core.shellSystem.registerPanelType(createEventPanelType(eventCapabilities));
registerAssetDemo(core);
registerMapDemo(core, backend);
core.shellSystem.registerPanelType(
  createFileExplorerPanelType({
    listPanelTypes: (): readonly IEditorPanelType[] => core.shellSystem.listPanelTypes(),
    findResourceTab: (path: string) => core.shellSystem.findResourceTab(path),
    openPanel: async (typeId: string, openParam: Record<string, unknown>, path: string): Promise<boolean> => {
      const tabId = core.shellSystem.openBlankTab();
      const opened = await core.shellSystem.openPanelInTab(tabId, typeId, openParam, path);

      if (!opened) await core.shellSystem.closeTab(tabId);

      return opened;
    },
  }),
);

await core.initialize({ fs: backend, maxUndoStep: backend.maxUndoStep, ignore: ['node_modules', '.git'] });

createRoot(document.getElementById('root')!).render(
  createElement(AssetCapabilityProvider, {
    access: core.resourceSystem,
    categories: ASSET_DEMO_CATEGORIES,
    capabilities: {
      tablePanel: createTablePanelOpener(core),
      tablePresets: TABLE_PRESETS,
      codePanel: codePanelOpener,
    },
    children: createElement(core.shellSystem.render()),
  }),
);
