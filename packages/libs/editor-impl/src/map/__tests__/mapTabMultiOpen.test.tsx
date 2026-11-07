import { act, cleanup, configure, waitFor } from '@testing-library/react';
import { EditorCore, IEditorPanel, IEditorPanelFactoryParam, IEditorPanelType } from '@motajs/editor-core';
import { afterEach, describe, expect, it } from 'vitest';
import { createMapPanelType, MAP_PANEL_TYPE_ID, MapPanel } from '..';
import { IMapDocument, IMapEditorCapabilities, IMapSummary } from '../types';
import { createMapDocument, createMapHarness, FakeFileSystem } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 地图面板多开与同名跳转的守门用例：两个地图标签可以同时显示不同的图；资源管理器或面板列表再打开
// 一张已经开着的图时跳到已有标签，而不是新建第二个编辑者；老宿主（没有反向解析能力）保持本面板换图。

/** 第一张地图的标识 */
const MAP_ONE = 'm1';

/** 第二张地图的标识 */
const MAP_TWO = 'm2';

/** 第一张地图的文件路径 */
const MAP_ONE_PATH = 'content/map/m1.json';

/** 第二张地图的文件路径 */
const MAP_TWO_PATH = 'content/map/m2.json';

/** 地图面板类型与捕获到的实例 */
interface IMapTypeHarness {
  /** 真实工厂造出的面板类型 */
  readonly base: IEditorPanelType;
  /** 复制了真实能力、并按创建顺序收集实例的注册用类型 */
  readonly type: IEditorPanelType;
}

// 每个用例结束后卸载已挂载的组件，避免 DOM 在用例之间累积
afterEach(() => {
  cleanup();
});

/**
 * 造一份默认可用、可按用例覆盖个别回调的地图能力
 * @param overrides 覆盖能力实现
 * @returns 地图能力注入面
 */
function createCapabilities(overrides: Partial<IMapEditorCapabilities> = {}): IMapEditorCapabilities {
  const summaries: readonly IMapSummary[] = [
    { id: MAP_ONE, title: '地图一' },
    { id: MAP_TWO, title: '地图二' },
  ];

  return {
    listMaps: async () => ({ summaries: summaries, missingIds: [] }),
    openMap: async (mapId: string): Promise<IMapDocument> => createMapDocument({ id: mapId, title: mapId }),
    saveMapData: async (): Promise<void> => {},
    resolveMapFilePath: (mapId: string): string | null => `content/map/${mapId}.json`,
    ...overrides,
  };
}

/**
 * 注册一个复用真实工厂、并收集实例的地图面板类型
 * @param system 已初始化的编辑器核心
 * @param capabilities 地图能力注入面
 * @param created 按创建顺序收集面板实例的数组
 * @returns 真实类型与注册用类型
 */
function registerMapType(
  system: EditorCore,
  capabilities: IMapEditorCapabilities,
  created: MapPanel[],
): IMapTypeHarness {
  const base = createMapPanelType(capabilities);
  const type: IEditorPanelType = {
    ...base,
    create: (param: IEditorPanelFactoryParam): IEditorPanel => {
      const panel = base.create(param);

      if (panel instanceof MapPanel) created.push(panel);

      return panel;
    },
  };

  system.shellSystem.registerPanelType(type);

  return { base, type };
}

/**
 * 在指定标签里打开地图面板
 * @param system 已初始化的编辑器核心
 * @param tabId 目标标签 id
 * @param type 注册用面板类型
 * @param mapId 打开的目标地图
 * @param path 交给外壳去重用的文件路径
 * @returns 外壳的打开结果
 */
async function openMapInTab(
  system: EditorCore,
  tabId: string,
  type: IEditorPanelType,
  mapId: string,
  path: string,
): Promise<boolean> {
  let opened = false;

  await act(async () => {
    opened = await system.shellSystem.openPanelInTab(tabId, type.id, { target: { mapId } }, path);
  });

  return opened;
}

/**
 * 在暂存空白标签里打开地图面板；开空白标签与开面板必须在同一同步段内完成才能领走暂存
 * @param system 已初始化的编辑器核心
 * @param type 注册用面板类型
 * @param mapId 打开的目标地图
 * @param path 交给外壳去重用的文件路径
 * @returns 外壳的打开结果
 */
async function openMapInBlankTab(
  system: EditorCore,
  type: IEditorPanelType,
  mapId: string,
  path: string,
): Promise<boolean> {
  let opened = false;

  await act(async () => {
    const tabId = system.shellSystem.openBlankTab();

    opened = await system.shellSystem.openPanelInTab(tabId, type.id, { target: { mapId } }, path);
  });

  return opened;
}

/**
 * 只统计地图类型的标签
 * @param system 已初始化的编辑器核心
 * @returns 地图标签列表
 */
function mapTabs(system: EditorCore): readonly { readonly id: string }[] {
  return system.shellSystem.listTabs().filter((tab) => tab.typeId === MAP_PANEL_TYPE_ID);
}

/**
 * 读取外壳当前的活动标签 id
 * @param system 已初始化的编辑器核心
 * @returns 活动标签 id；没有活动标签时为 null
 */
function activeTabIdOf(system: EditorCore): string | null {
  const tabId: unknown = Reflect.get(system.shellSystem, 'activeTabId');

  return typeof tabId === 'string' ? tabId : null;
}

/**
 * 读取某个标签已经登记的路径集合
 * @param system 已初始化的编辑器核心
 * @param tabId 标签 id
 * @returns 该标签登记的路径集合；没有登记时为 undefined
 */
function registeredPathsOf(system: EditorCore, tabId: string): ReadonlySet<string> | undefined {
  const tabPaths: unknown = Reflect.get(system.shellSystem, 'tabPaths');

  if (!(tabPaths instanceof Map)) return undefined;

  const registered: unknown = tabPaths.get(tabId);

  return registered instanceof Set ? registered : undefined;
}

/**
 * 等某个面板真正打开指定地图
 * @param panel 地图面板实例
 * @param mapId 期望的文档标识
 */
async function waitForDocument(panel: MapPanel, mapId: string): Promise<void> {
  await waitFor((): void => {
    expect(panel['document']?.id).toBe(mapId);
  });
}

/**
 * 先后打开两张地图，得到两个同时存在的地图标签
 * @param system 已初始化的编辑器核心
 * @param type 注册用面板类型
 * @param created 按创建顺序收集面板实例的数组
 * @returns 第一个标签的 id
 */
async function openTwoMaps(system: EditorCore, type: IEditorPanelType, created: MapPanel[]): Promise<string> {
  const firstTab = system.shellSystem.listTabs()[0].id;

  await openMapInTab(system, firstTab, type, MAP_ONE, MAP_ONE_PATH);
  await waitForDocument(created[0], MAP_ONE);
  await openMapInBlankTab(system, type, MAP_TWO, MAP_TWO_PATH);
  await waitForDocument(created[1], MAP_TWO);

  return firstTab;
}

/**
 * 把指定标签切成活动标签
 * @param system 已初始化的编辑器核心
 * @param tabId 目标标签 id
 */
async function activateTab(system: EditorCore, tabId: string): Promise<void> {
  await act(async () => {
    await system.shellSystem.activateTab(tabId);
  });
}

describe('地图面板自报当前地图路径', () => {
  // 换图后旧地图的登记被释放：再打开旧地图会新开一个标签（多开）
  it('换图后再打开旧地图会新开一个标签', async () => {
    const system = await createMapHarness(new FakeFileSystem());
    const created: MapPanel[] = [];
    const { type } = registerMapType(system, createCapabilities(), created);

    const firstTab = system.shellSystem.listTabs()[0].id;

    await openMapInTab(system, firstTab, type, MAP_ONE, MAP_ONE_PATH);
    await waitForDocument(created[0], MAP_ONE);

    await act(async () => {
      await created[0].openMap(MAP_TWO);
    });

    await waitForDocument(created[0], MAP_TWO);

    const opened = await openMapInBlankTab(system, type, MAP_ONE, MAP_ONE_PATH);

    expect(opened).toBe(true);
    expect(mapTabs(system)).toHaveLength(2);
    expect(created).toHaveLength(2);
    await waitForDocument(created[1], MAP_ONE);
  });

  // 换到 M2 之后，M2 已经登记在本标签名下：再从资源管理器打开 M2 只切前台，不重建实例
  it('换图后打开当前地图只聚焦本标签', async () => {
    const system = await createMapHarness(new FakeFileSystem());
    const created: MapPanel[] = [];
    const { type } = registerMapType(system, createCapabilities(), created);

    const firstTab = system.shellSystem.listTabs()[0].id;

    await openMapInTab(system, firstTab, type, MAP_ONE, MAP_ONE_PATH);
    await waitForDocument(created[0], MAP_ONE);

    await act(async () => {
      await created[0].openMap(MAP_TWO);
    });

    await waitForDocument(created[0], MAP_TWO);

    const opened = await openMapInBlankTab(system, type, MAP_TWO, MAP_TWO_PATH);

    expect(opened).toBe(true);
    expect(mapTabs(system)).toHaveLength(1);
    expect(created).toHaveLength(1);
  });

  // 换图失败后本标签没有可见地图：旧地图的登记必须释放，再开旧图必然新开标签
  it('换图失败后本标签的路径登记为空', async () => {
    const openMap = async (mapId: string): Promise<IMapDocument> => {
      if (mapId === MAP_TWO) throw new Error('打开失败');

      return createMapDocument({ id: mapId, title: mapId });
    };
    const system = await createMapHarness(new FakeFileSystem());
    const created: MapPanel[] = [];
    const { type } = registerMapType(system, createCapabilities({ openMap }), created);

    const firstTab = system.shellSystem.listTabs()[0].id;

    await openMapInTab(system, firstTab, type, MAP_ONE, MAP_ONE_PATH);
    await waitForDocument(created[0], MAP_ONE);

    await act(async () => {
      await created[0].openMap(MAP_TWO);
    });

    const tabId = mapTabs(system)[0].id;

    expect(registeredPathsOf(system, tabId)?.size ?? 0).toBe(0);

    const opened = await openMapInBlankTab(system, type, MAP_ONE, MAP_ONE_PATH);

    expect(opened).toBe(true);
    expect(mapTabs(system)).toHaveLength(2);
    expect(created).toHaveLength(2);
    await waitForDocument(created[1], MAP_ONE);
  });

  // 老宿主没有注入反向解析：面板不上报路径、也不报错，换图照常工作，登记保持打开时的旧值
  it('宿主未注入反向解析时换图照常工作且不上报路径', async () => {
    const system = await createMapHarness(new FakeFileSystem());
    const created: MapPanel[] = [];
    const capabilities = createCapabilities();

    delete capabilities.resolveMapFilePath;

    const { type } = registerMapType(system, capabilities, created);

    const firstTab = system.shellSystem.listTabs()[0].id;

    await openMapInTab(system, firstTab, type, MAP_ONE, MAP_ONE_PATH);
    await waitForDocument(created[0], MAP_ONE);

    await act(async () => {
      await created[0].openMap(MAP_TWO);
    });

    await waitForDocument(created[0], MAP_TWO);

    const tabId = mapTabs(system)[0].id;

    expect([...(registeredPathsOf(system, tabId) ?? [])]).toEqual([MAP_ONE_PATH]);
  });
});

describe('地图面板可多开', () => {
  // 标签 1 显示 A、新标签显示 B：两个地图标签同时存在，各自显示不同的图
  it('同时打开两张地图时保留两个标签', async () => {
    const system = await createMapHarness(new FakeFileSystem());
    const created: MapPanel[] = [];
    const { type } = registerMapType(system, createCapabilities(), created);

    const firstTab = system.shellSystem.listTabs()[0].id;

    await openMapInTab(system, firstTab, type, MAP_ONE, MAP_ONE_PATH);
    await waitForDocument(created[0], MAP_ONE);

    const opened = await openMapInBlankTab(system, type, MAP_TWO, MAP_TWO_PATH);

    expect(opened).toBe(true);
    await waitForDocument(created[1], MAP_TWO);

    expect(mapTabs(system)).toHaveLength(2);
    expect(created).toHaveLength(2);
    expect(created[0]['document']?.id).toBe(MAP_ONE);
    expect(created[1]['document']?.id).toBe(MAP_TWO);
  });

  // 资源管理器再次打开 A：跳到已经显示 A 的标签，不再新建实例
  it('资源管理器再次打开已开地图时跳到已有标签', async () => {
    const system = await createMapHarness(new FakeFileSystem());
    const created: MapPanel[] = [];
    const { type } = registerMapType(system, createCapabilities(), created);

    const firstTab = await openTwoMaps(system, type, created);

    const opened = await openMapInBlankTab(system, type, MAP_ONE, MAP_ONE_PATH);

    expect(opened).toBe(true);
    expect(mapTabs(system)).toHaveLength(2);
    expect(created).toHaveLength(2);

    await waitFor((): void => {
      expect(activeTabIdOf(system)).toBe(firstTab);
    });

    expect(created[0]['document']?.id).toBe(MAP_ONE);
  });

  // 地图面板类型不再声明复用：每次打开都是新标签
  it('地图面板类型不再声明复用标签', () => {
    expect(createMapPanelType(createCapabilities()).reuseTab).toBeUndefined();
  });
});

describe('列表点行跳到已开标签', () => {
  // 标签 1 显示 A 时点列表里的 B：跳到已经显示 B 的标签 2，标签 1 仍显示 A
  it('在标签 1 点已开在标签 2 的图会跳过去', async () => {
    const system = await createMapHarness(new FakeFileSystem());
    const created: MapPanel[] = [];
    const { type } = registerMapType(system, createCapabilities(), created);

    await openTwoMaps(system, type, created);

    const firstTab = mapTabs(system)[0].id;
    const secondTab = mapTabs(system)[1].id;

    await activateTab(system, firstTab);
    await act(async () => {
      await created[0].openMap(MAP_TWO);
    });

    await waitFor((): void => {
      expect(activeTabIdOf(system)).toBe(secondTab);
    });

    expect(created).toHaveLength(2);
    expect(mapTabs(system)).toHaveLength(2);
    expect(created[0]['document']?.id).toBe(MAP_ONE);
    expect(created[0]['targetMapId']).toBe(MAP_ONE);
    expect(created[1]['document']?.id).toBe(MAP_TWO);
  });

  // 反向同理：标签 2 显示 B 时点列表里的 A，跳回标签 1，标签 2 仍显示 B
  it('在标签 2 点已开在标签 1 的图会跳回去', async () => {
    const system = await createMapHarness(new FakeFileSystem());
    const created: MapPanel[] = [];
    const { type } = registerMapType(system, createCapabilities(), created);

    const firstTab = await openTwoMaps(system, type, created);
    const secondTab = mapTabs(system)[1].id;

    await activateTab(system, secondTab);
    await act(async () => {
      await created[1].openMap(MAP_ONE);
    });

    await waitFor((): void => {
      expect(activeTabIdOf(system)).toBe(firstTab);
    });

    expect(created).toHaveLength(2);
    expect(mapTabs(system)).toHaveLength(2);
    expect(created[0]['document']?.id).toBe(MAP_ONE);
    expect(created[1]['document']?.id).toBe(MAP_TWO);
    expect(created[1]['targetMapId']).toBe(MAP_TWO);
  });

  // 老宿主没有反向解析：守卫直接跳过，换图照常在调用面板里完成，不跳转、不抛错
  it('宿主未注入反向解析时在本面板换图', async () => {
    const system = await createMapHarness(new FakeFileSystem());
    const created: MapPanel[] = [];
    const capabilities = createCapabilities();

    delete capabilities.resolveMapFilePath;

    const { type } = registerMapType(system, capabilities, created);

    const firstTab = await openTwoMaps(system, type, created);

    await activateTab(system, firstTab);
    await act(async () => {
      await created[0].openMap(MAP_TWO);
    });

    await waitForDocument(created[0], MAP_TWO);

    expect(created).toHaveLength(2);
    expect(mapTabs(system)).toHaveLength(2);
    expect(created[1]['document']?.id).toBe(MAP_TWO);
  });
});

describe('同一地图不会出现两个编辑者', () => {
  // 两个标签都在时，任意一边点已经开在另一边的图都只跳转：两张图始终各只有一份
  it('来回点图后两个标签的文档仍互不相同', async () => {
    const system = await createMapHarness(new FakeFileSystem());
    const created: MapPanel[] = [];
    const { type } = registerMapType(system, createCapabilities(), created);

    const firstTab = await openTwoMaps(system, type, created);
    const secondTab = mapTabs(system)[1].id;

    await activateTab(system, firstTab);
    await act(async () => {
      await created[0].openMap(MAP_TWO);
    });

    await waitFor((): void => {
      expect(activeTabIdOf(system)).toBe(secondTab);
    });
    await waitForDocument(created[0], MAP_ONE);

    const firstRound = created.map((panel) => panel['document']?.id);

    expect(new Set(firstRound).size).toBe(2);

    await activateTab(system, secondTab);
    await act(async () => {
      await created[1].openMap(MAP_ONE);
    });

    await waitFor((): void => {
      expect(activeTabIdOf(system)).toBe(firstTab);
    });
    await waitForDocument(created[1], MAP_TWO);

    const secondRound = created.map((panel) => panel['document']?.id);

    expect(new Set(secondRound).size).toBe(2);
    expect(created).toHaveLength(2);
  });
});

describe('删除当前地图后打开相邻地图', () => {
  // 删除标签 1 的 A 后要打开相邻的 B：B 已开在标签 2，应跳过去而不是在刚清空的标签里再开一份
  it('相邻地图已被另一标签打开时跳到那个标签', async () => {
    const system = await createMapHarness(new FakeFileSystem());
    const created: MapPanel[] = [];
    const deleteMap = async (): Promise<void> => {};
    const { type } = registerMapType(system, createCapabilities({ deleteMap }), created);

    const firstTab = await openTwoMaps(system, type, created);
    const secondTab = mapTabs(system)[1].id;

    await activateTab(system, firstTab);
    created[0].requestDeleteMap(MAP_ONE);

    await act(async () => {
      await created[0].confirmDeleteMap();
    });

    await waitFor((): void => {
      expect(activeTabIdOf(system)).toBe(secondTab);
    });

    expect(created).toHaveLength(2);
    expect(mapTabs(system)).toHaveLength(2);
    expect(created[0]['document']).toBeUndefined();
    expect(created[1]['document']?.id).toBe(MAP_TWO);
  });
});
