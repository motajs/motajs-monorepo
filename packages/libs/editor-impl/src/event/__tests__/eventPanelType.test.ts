import { IEditorPanelContext } from '@motajs/editor-core';
import { describe, expect, it } from 'vitest';
import { EVENT_PANEL_NAME, EVENT_PANEL_TYPE_ID } from '../constants';
import { EventPanel } from '../eventPanel';
import { createEventPanelType } from '../eventPanelType';
import { BlockRegistry } from '../registry';
import { createFakeEventSetPort, createFakeTranslator } from './fixtures';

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

describe('事件面板类型', () => {
  // id 与 name 符合接口登记
  it('id 与 name 符合登记', () => {
    const type = createEventPanelType({
      registry: new BlockRegistry(),
      eventSet: createFakeEventSetPort([]),
      translator: createFakeTranslator(),
    });

    expect(type.id).toBe(EVENT_PANEL_TYPE_ID);
    expect(type.name).toBe(EVENT_PANEL_NAME);
  });

  // 内联 SVG 图标存在
  it('带内联 SVG 图标', () => {
    const type = createEventPanelType({
      registry: new BlockRegistry(),
      eventSet: createFakeEventSetPort([]),
      translator: createFakeTranslator(),
    });

    expect(type.icon).toBeTruthy();
  });

  // create 返回真实的事件面板实例
  it('create 返回事件面板实例', () => {
    const type = createEventPanelType({
      registry: new BlockRegistry(),
      eventSet: createFakeEventSetPort([]),
      translator: createFakeTranslator(),
    });
    const panel = type.create({ context: createFakeContext(), instanceId: 'instance-1' });

    expect(panel).toBeInstanceOf(EventPanel);
    expect(panel.id).toBe('instance-1');
  });

  // 事件集不是路径资源：不声明 canOpen
  it('不声明 canOpen', () => {
    const type = createEventPanelType({
      registry: new BlockRegistry(),
      eventSet: createFakeEventSetPort([]),
      translator: createFakeTranslator(),
    });

    expect(type.canOpen).toBeUndefined();
  });

  // 事件集不是路径资源：不声明 createOpenParam
  it('不声明 createOpenParam', () => {
    const type = createEventPanelType({
      registry: new BlockRegistry(),
      eventSet: createFakeEventSetPort([]),
      translator: createFakeTranslator(),
    });

    expect(type.createOpenParam).toBeUndefined();
  });
});
