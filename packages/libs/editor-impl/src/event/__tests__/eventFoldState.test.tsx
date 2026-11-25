import { EditorEntryKind, IEditorPanelContext, IFileEntry, IResource, ResourceContent } from '@motajs/editor-core';
import { Store } from '@tanstack/store';
import { describe, expect, it } from 'vitest';
import {
  EVENT_FOLD_MAX_EVENTS,
  EVENT_FOLD_MAX_PATH_LENGTH,
  EVENT_FOLD_MAX_PATHS_PER_EVENT,
  EVENT_FOLD_STATE_PATH,
  EVENT_NEUTRAL_VERSION,
} from '../constants';
import { EventPanel } from '../eventPanel';
import { createEventPanelType } from '../eventPanelType';
import { flattenEventTree, normalizeEventFoldState, remapEventFoldPaths, serializeEventFoldState } from '../model';
import { BlockRegistry } from '../registry';
import {
  EventPanelStatus,
  IEventBlockNode,
  IEventEditorCapabilities,
  IEventPanelViewState,
  IEventSetRecord,
} from '../types';
import {
  createFakeEventSetPort,
  createFakeTranslator,
  createLoopBlock,
  createTextBlock,
  EVENT_TEST_SCHEMAS,
} from './fixtures';

// 折叠状态纯函数测试：坏输入归一、按对象身份迁移路径、只序列化折叠条目。

describe('fold state normalization', () => {
  // 非对象输入直接回空；值不是数组、数组里混入非字符串与空串时逐条丢弃
  it('drops non-object input and invalid entries', () => {
    expect(normalizeEventFoldState(undefined)).toEqual({});
    expect(normalizeEventFoldState('0')).toEqual({});
    expect(normalizeEventFoldState([])).toEqual({});
    expect(normalizeEventFoldState({ e1: '0', e2: [0, '', '0.1'] })).toEqual({ e2: ['0.1'] });
  });

  // 危险键一律丢弃，正常事件保留
  it('filters dangerous keys', () => {
    const raw = JSON.parse('{"__proto__":["0"],"constructor":["1"],"prototype":["2"],"e1":["0.1"]}');
    const state = normalizeEventFoldState(raw);

    expect(Object.keys(state)).toEqual(['e1']);
    expect(state.e1).toEqual(['0.1']);
  });

  // 超长路径与空事件 id 被丢弃；单事件条目数截到上限
  it('caps path length, event count and paths per event', () => {
    const longPath = '0'.repeat(EVENT_FOLD_MAX_PATH_LENGTH + 1);
    const paths = Array.from({ length: EVENT_FOLD_MAX_PATHS_PER_EVENT + 3 }, (_unused, index): string => `${index}`);

    expect(normalizeEventFoldState({ e1: [longPath] })).toEqual({});
    expect(normalizeEventFoldState({ '': ['0'] })).toEqual({});
    expect(normalizeEventFoldState({ e1: paths }).e1).toHaveLength(EVENT_FOLD_MAX_PATHS_PER_EVENT);
  });

  // 事件总数超出上限时只保留前面的合法事件
  it('caps total event count', () => {
    const raw: Record<string, readonly string[]> = {};

    for (let index = 0; index < EVENT_FOLD_MAX_EVENTS + 5; index++) raw[`e${index}`] = ['0'];

    expect(Object.keys(normalizeEventFoldState(raw))).toHaveLength(EVENT_FOLD_MAX_EVENTS);
  });
});

describe('fold path remap', () => {
  // 同容器插入：折叠的块按对象身份跟随到新下标
  it('remaps paths after insert', () => {
    const first = createTextBlock('a');
    const second = createTextBlock('b');
    const before = flattenEventTree([createLoopBlock([first, second])]);
    const after = flattenEventTree([createLoopBlock([createTextBlock('new'), first, second])]);

    expect(remapEventFoldPaths(before, after, ['0.0', '0.1'])).toEqual(['0.1', '0.2']);
  });

  // 删除前面的兄弟：折叠的块下标前移；被删块自己的折叠记录丢弃
  it('remaps paths after delete and drops removed nodes', () => {
    const first = createTextBlock('a');
    const second = createTextBlock('b');
    const before = flattenEventTree([createLoopBlock([first, second])]);
    const after = flattenEventTree([createLoopBlock([second])]);

    expect(remapEventFoldPaths(before, after, ['0.1'])).toEqual(['0.0']);
    expect(remapEventFoldPaths(before, after, ['0.0'])).toEqual([]);
  });

  // 跨父级移动：折叠的块按对象身份找到新路径
  it('remaps paths after move', () => {
    const first = createTextBlock('a');
    const second = createTextBlock('b');
    const before = flattenEventTree([createLoopBlock([first, second])]);
    const after = flattenEventTree([createLoopBlock([second]), first]);

    expect(remapEventFoldPaths(before, after, ['0.0'])).toEqual(['1']);
  });

  // 原路径不存在或新树找不到同一个节点时丢弃
  it('drops missing paths and nodes', () => {
    const before = flattenEventTree([createTextBlock('a')]);
    const after = flattenEventTree([createTextBlock('a')]);

    expect(remapEventFoldPaths(before, after, ['9'])).toEqual([]);
    expect(remapEventFoldPaths(before, after, ['0'])).toEqual([]);
  });

  // 重复映射到同一新路径时只保留一次
  it('dedupes remapped paths', () => {
    const shared = createTextBlock('shared');
    const before = flattenEventTree([createLoopBlock([shared])]);
    const after = flattenEventTree([shared]);

    expect(remapEventFoldPaths(before, after, ['0.0', '0.0'])).toEqual(['0']);
  });
});

describe('fold state serialization', () => {
  // 只写被折叠的条目；空事件与危险键不写
  it('writes only collapsed entries', () => {
    const text = serializeEventFoldState({ e1: ['0', '0.1'], e2: [] });

    expect(JSON.parse(text)).toEqual({ e1: ['0', '0.1'] });
    expect(text).not.toContain('e2');
  });

  // 没有任何折叠条目时输出空对象
  it('writes an empty object when nothing is collapsed', () => {
    expect(JSON.parse(serializeEventFoldState({ e1: [] }))).toEqual({});
    expect(JSON.parse(serializeEventFoldState({}))).toEqual({});
  });
});

interface IMemoryContext {
  /** 交给面板的资源上下文 */
  readonly context: IEditorPanelContext;
  /** 每一次 flush 的路径 */
  readonly flushes: string[];
}

/**
 * 一个用内存 Map 模拟项目文件的面板上下文
 * @param files 路径到文本内容的映射
 * @returns 资源上下文与 flush 记录
 */
function createMemoryContext(files: Map<string, string>): IMemoryContext {
  const flushes: string[] = [];

  const makeResource = (path: string): IResource => ({
    identifier: path,
    async request(): Promise<ResourceContent | undefined> {
      return files.get(path);
    },
    async requestBinary(): Promise<Uint8Array | undefined> {
      const text = files.get(path);

      return text === undefined ? undefined : new TextEncoder().encode(text);
    },
    async write(data: ResourceContent): Promise<void> {
      if (typeof data === 'string') files.set(path, data);
    },
  });

  const context: IEditorPanelContext = {
    async requestResource(path): Promise<IResource | null> {
      return files.has(path) ? makeResource(path) : null;
    },
    async createResource(path, content): Promise<IResource | null> {
      if (typeof content === 'string') files.set(path, content);

      return makeResource(path);
    },
    async deleteResource(path): Promise<void> {
      files.delete(path);
    },
    async moveResource(source, destination): Promise<void> {
      const text = files.get(source);

      if (text === undefined) return;

      files.delete(source);
      files.set(destination, text);
    },
    async listDirectory(path): Promise<readonly IFileEntry[]> {
      const prefix = path.length === 0 ? '' : `${path}/`;
      const seen = new Set<string>();
      const entries: IFileEntry[] = [];

      for (const filePath of files.keys()) {
        if (!filePath.startsWith(prefix)) continue;

        const rest = filePath.slice(prefix.length);

        if (rest.length === 0) continue;

        const slash = rest.indexOf('/');
        const name = slash < 0 ? rest : rest.slice(0, slash);

        if (seen.has(name)) continue;

        seen.add(name);
        entries.push({
          path: path.length === 0 ? name : `${path}/${name}`,
          name,
          kind: slash < 0 ? EditorEntryKind.File : EditorEntryKind.Directory,
        });
      }

      return entries;
    },
    async flushResource(path): Promise<void> {
      flushes.push(path);
    },
    discardPendingResource(): void {},
    watchPendingChange(): () => void {
      return () => {};
    },
    focusResourceTab(): boolean {
      return false;
    },
    reportResourcePaths(): void {},
    addUndoContext(): void {},
  };

  return { context, flushes };
}

/**
 * 造一条可用假转译器读出的真实事件记录
 * @param id 事件 id
 * @param blocks 根块数组
 * @returns 事件记录
 */
function createFoldRecord(id: string, blocks: readonly IEventBlockNode[]): IEventSetRecord {
  return { id, trigger: 'on-enter', data: { version: EVENT_NEUTRAL_VERSION, trigger: 'on-enter', blocks } };
}

/**
 * 用记录与内存上下文造一个真实事件面板
 * @param records 事件记录
 * @param context 面板上下文
 * @param targetEventId 打开的事件 id
 * @returns 已构造但未初始化的面板
 */
function createFoldPanel(
  records: readonly IEventSetRecord[],
  context: IEditorPanelContext,
  targetEventId: string,
): EventPanel {
  const registry = new BlockRegistry();

  registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

  const capabilities: IEventEditorCapabilities = {
    registry,
    eventSet: createFakeEventSetPort(records),
    translator: createFakeTranslator(),
  };
  const created = createEventPanelType(capabilities).create({
    context,
    instanceId: 'fold-panel',
    openParam: { target: { eventId: targetEventId } },
  });

  if (!(created instanceof EventPanel)) throw new Error('事件面板工厂未返回 EventPanel');

  return created;
}

/**
 * 造一个可复用的折叠场景：事件 id 为 `e1`，根块是一个带两个文本子块的循环
 * @returns 内存文件表、面板上下文、flush 记录与事件记录
 */
function createFoldScene(): {
  readonly files: Map<string, string>;
  readonly context: IEditorPanelContext;
  readonly flushes: string[];
  readonly records: readonly IEventSetRecord[];
} {
  const files = new Map<string, string>();
  const memory = createMemoryContext(files);
  const records = [createFoldRecord('e1', [createLoopBlock([createTextBlock('a'), createTextBlock('b')])])];

  return { files, context: memory.context, flushes: memory.flushes, records };
}

/**
 * 把面板内部 store 暴露给测试读取
 * @param panel 事件面板
 * @returns 面板视图状态订阅源
 */
function readState(panel: EventPanel): Store<IEventPanelViewState> {
  return panel['store'];
}

describe('event fold persistence', () => {
  // 折叠后保存、重开同一事件仍保持折叠，并在切走时 flush 折叠文件
  it('persists folding through save and reopen', async () => {
    const scene = createFoldScene();
    const first = createFoldPanel(scene.records, scene.context, 'e1');

    await first.initialize();
    first.toggleFold('0');

    expect(readState(first).state.collapsedPaths.has('0')).toBe(true);
    expect(await first.save()).toBe(true);
    expect(scene.flushes).toContain(EVENT_FOLD_STATE_PATH);

    const second = createFoldPanel(scene.records, scene.context, 'e1');

    await second.initialize();

    expect(readState(second).state.collapsedPaths.has('0')).toBe(true);
  });

  // 文件缺失 / 坏 JSON / 路径对不上时静默全展开，不进入错误态也不写通知
  it('silently expands on missing, corrupt and mismatched fold files', async () => {
    const corrupt = createFoldScene();

    corrupt.files.set(EVENT_FOLD_STATE_PATH, '{');

    const corruptPanel = createFoldPanel(corrupt.records, corrupt.context, 'e1');

    await corruptPanel.initialize();

    expect(readState(corruptPanel).state.status).toBe(EventPanelStatus.Ready);
    expect(readState(corruptPanel).state.notice).toBeNull();
    expect(readState(corruptPanel).state.collapsedPaths.size).toBe(0);

    const mismatch = createFoldScene();

    mismatch.files.set(EVENT_FOLD_STATE_PATH, JSON.stringify({ e1: ['9.9'], e2: ['0'] }));

    const mismatchPanel = createFoldPanel(mismatch.records, mismatch.context, 'e1');

    await mismatchPanel.initialize();

    expect(readState(mismatchPanel).state.status).toBe(EventPanelStatus.Ready);
    expect(readState(mismatchPanel).state.notice).toBeNull();
    expect(readState(mismatchPanel).state.collapsedPaths.size).toBe(0);
  });

  // 只影响画面：折叠切换不改变脏状态
  it('keeps fold state out of the dirty flag', async () => {
    const scene = createFoldScene();
    const panel = createFoldPanel(scene.records, scene.context, 'e1');

    await panel.initialize();
    panel.toggleFold('0');

    expect(readState(panel).state.dirty).toBe(false);
    expect(panel.isDirty()).toBe(false);
  });

  // 内部插入后折叠跟随原块到新路径
  it('remaps folding after insert', async () => {
    const scene = createFoldScene();
    const panel = createFoldPanel(scene.records, scene.context, 'e1');

    await panel.initialize();
    panel.toggleFold('0.0');
    panel.insertBlockAt('data.text', { parentPath: '0', bodyId: '1', index: 0, depth: 1 });

    expect([...readState(panel).state.collapsedPaths]).toEqual(['0.1']);
  });

  // 内部删除前面的兄弟后折叠跟随原块前移
  it('remaps folding after delete', async () => {
    const scene = createFoldScene();
    const panel = createFoldPanel(scene.records, scene.context, 'e1');

    await panel.initialize();
    panel.toggleFold('0.1');
    panel.deleteBlock('0.0');

    expect([...readState(panel).state.collapsedPaths]).toEqual(['0.0']);
  });

  // 内部移动后折叠跟随原块到新路径
  it('remaps folding after move', async () => {
    const scene = createFoldScene();
    const panel = createFoldPanel(scene.records, scene.context, 'e1');

    await panel.initialize();
    panel.toggleFold('0.0');
    panel.moveBlockTo('0.0', { parentPath: null, bodyId: null, index: 1, depth: 0 });

    expect([...readState(panel).state.collapsedPaths]).toEqual(['1']);
  });

  // 切走时写一次折叠文件并 flush
  it('flushes the fold file on switch-out', async () => {
    const scene = createFoldScene();
    const panel = createFoldPanel(scene.records, scene.context, 'e1');

    await panel.initialize();
    panel.toggleFold('0');
    await panel.onSwitchOut();

    expect(scene.files.has(EVENT_FOLD_STATE_PATH)).toBe(true);
    expect(scene.files.get(EVENT_FOLD_STATE_PATH)).toContain('"e1"');
    expect(scene.flushes).toContain(EVENT_FOLD_STATE_PATH);
  });
});
