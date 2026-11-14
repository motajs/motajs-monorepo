# Phase 6 — API Coverage

No external API integration: 本阶段只做纯前端事件编辑器能力（`packages/libs/editor-impl/src/event`），事件集读写经宿主注入的 `IEventSetPort`，真实格式经宿主注入的 `IEventTranslator`，交互经注入的 `ICopyCapability` / `IPointSelectOpener` / `IAssetPickerOpener`；不接任何外部 API / SDK / 服务，也不新增网络请求或认证。
