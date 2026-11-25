import { IEditorPanelContext } from '@motajs/editor-core';
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EVENT_NEUTRAL_VERSION } from '../constants';
import { EventPanel } from '../eventPanel';
import { createEventPanelType } from '../eventPanelType';
import { BlockRegistry } from '../registry';
import { IEventBlockNode, IEventEditorCapabilities, IEventSetRecord, INeutralEvent } from '../types';
import { createFakeEventSetPort, createFakeTranslator, EVENT_TEST_SCHEMAS, createLargeEventTree } from './fixtures';

// 性能回归测试：证明参数提交只改内存与置脏标记，不再摊平整树、不再做整树序列化。
// 判据全部是可观测的调用数与对象身份，不依赖计时（避免在 CI 上抖动）。

afterEach((): void => {
  cleanup();
  vi.restoreAllMocks();
});

/**
 * 造一个最小面板上下文：事件面板不读路径资源，所有方法都返回空结果
 * @returns 可交给面板工厂的上下文
 */
function createFakeContext(): IEditorPanelContext {
  return {
    requestResource: async () => null,
    createResource: async () => null,
    deleteResource: async (): Promise<void> => {},
    moveResource: async (): Promise<void> => {},
    listDirectory: async () => [],
    flushResource: async (): Promise<void> => {},
    discardPendingResource: (): void => {},
    watchPendingChange: () => (): void => {},
    focusResourceTab: (): boolean => false,
    reportResourcePaths: (): void => {},
    addUndoContext: (): void => {},
  };
}

/**
 * 造一条内存事件记录
 * @param blocks 根块数组
 * @returns 一条挂在固定 id 上的事件记录
 */
function createRecord(blocks: readonly IEventBlockNode[]): IEventSetRecord {
  const data: INeutralEvent = { version: EVENT_NEUTRAL_VERSION, trigger: 'on-enter', blocks };

  return { id: 'perf-event', trigger: 'on-enter', data };
}

/**
 * 用给定根块造一个已初始化的真实面板
 * @param blocks 根块数组
 * @returns 已初始化、已打开事件的面板
 */
async function createPanel(blocks: readonly IEventBlockNode[]): Promise<EventPanel> {
  const registry = new BlockRegistry();

  registry.registerPack({ id: 'test', version: 1, blocks: EVENT_TEST_SCHEMAS });

  const port = createFakeEventSetPort([createRecord(blocks)]);
  const capabilities: IEventEditorCapabilities = {
    registry,
    eventSet: port,
    translator: createFakeTranslator(),
  };
  const type = createEventPanelType(capabilities);
  const created = type.create({
    context: createFakeContext(),
    instanceId: 'perf-panel',
    openParam: { target: { eventId: 'perf-event' } },
  });

  if (!(created instanceof EventPanel)) throw new Error('事件面板工厂未返回 EventPanel');

  await created.initialize();

  return created;
}

describe('参数提交的整树开销', () => {
  // 参数提交不序列化整树：JSON.stringify（serializeNeutralEvent 的底层）一次都不被调用
  it('参数提交不序列化整棵树', async () => {
    const panel = await createPanel([{ type: 'control.loop', params: ['', []] }]);
    const stringify = vi.spyOn(JSON, 'stringify');

    panel.setParam('0', 0, 'changed');

    expect(stringify).not.toHaveBeenCalled();
    expect(panel['store'].state.rows[0].node.params[0]).toBe('changed');
  });

  // 参数提交不摊平整树：未受影响的行对象保持同一引用；只有命中行换成新节点
  it('参数提交只替换命中行、复用其余行对象', async () => {
    const panel = await createPanel([
      { type: 'control.loop', params: ['', [{ type: 'data.text', params: ['子节点'] }]] },
      { type: 'data.text', params: ['第二个根块'] },
    ]);
    const before = panel['store'].state.rows;

    panel.setParam('0', 0, 'changed');

    const after = panel['store'].state.rows;

    expect(after).not.toBe(before);
    expect(after[0].node).not.toBe(before[0].node);
    expect(after[0].node.params[0]).toBe('changed');
    // 命中行之后的每一行（子块行与其它根块）都原样复用，证明没有重新摊平
    expect(after[1]).toBe(before[1]);
    expect(after[2]).toBe(before[2]);
  });

  // 500 块大树下连续提交 10 次参数都不发生整树序列化，且每次只换命中行
  it('500 块大树连续提交 10 次不序列化整树', async () => {
    const panel = await createPanel(createLargeEventTree(500));
    const beforeRows = panel['store'].state.rows;

    expect(beforeRows).toHaveLength(500);

    const stringify = vi.spyOn(JSON, 'stringify');

    for (let index = 0; index < 10; index++) panel.setParam('0', 0, `v${index}`);

    expect(stringify).not.toHaveBeenCalled();
    expect(panel['store'].state.rows[0].node.params[0]).toBe('v9');
    // 第 1 个根块之后的 9 行属于被改块子树，节点未变；第 10 行是下一个根块，也原样复用
    expect(panel['store'].state.rows[10]).toBe(beforeRows[10]);
  });
});
