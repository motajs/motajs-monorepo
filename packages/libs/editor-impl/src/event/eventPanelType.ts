import { IEditorPanelFactoryParam, IEditorPanelType } from '@motajs/editor-core';
import { createElement, ReactNode } from 'react';
import { EVENT_PANEL_NAME, EVENT_PANEL_TYPE_ID } from './constants';
import { EventClipboard } from './eventClipboard';
import { EventPanel } from './eventPanel';
import { IEventEditorCapabilities, IEventPanelTarget } from './types';

// 事件面板类型的工厂：把注入的注册表 / 事件集 / 转译器闭包进来，返回冻结的面板类型。
// 事件集不是路径资源，故不声明 canOpen / createOpenParam；能力在组合根装配，本文件不提供 install。

/**
 * 生成事件面板类型的内联 SVG 图标
 * @returns 16px 的内联 SVG 图标节点
 */
function createEventIcon(): ReactNode {
  return createElement(
    'svg',
    { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true },
    createElement('rect', {
      x: 2,
      y: 3,
      width: 8,
      height: 3,
      rx: 1,
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.5,
    }),
    createElement('rect', {
      x: 5,
      y: 9,
      width: 9,
      height: 3.5,
      rx: 1,
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.5,
    }),
  );
}

/**
 * 判断一个未知值是否为事件面板目标：非 null 对象且 eventId 为字符串
 * @param value 来自打开参数的不透明记录
 * @returns 形状符合事件面板目标时为 true
 */
function isEventPanelTarget(value: unknown): value is IEventPanelTarget {
  if (typeof value !== 'object' || value === null) return false;

  return 'eventId' in value && typeof value.eventId === 'string';
}

/**
 * 用注入的事件能力造出事件面板类型
 * @param capabilities 事件面板能力的注入面
 * @returns 冻结的事件面板类型
 */
export function createEventPanelType(capabilities: IEventEditorCapabilities): IEditorPanelType {
  // 剪贴板在这里创建一次：同一面板类型的所有实例共享它，故可跨面板粘贴；它不是模块级状态。
  const clipboard = new EventClipboard();

  return Object.freeze({
    id: EVENT_PANEL_TYPE_ID,
    name: EVENT_PANEL_NAME,
    icon: createEventIcon(),
    create: (param: IEditorPanelFactoryParam): EventPanel => {
      const panel = new EventPanel(param, capabilities, clipboard);

      if (param.openParam !== undefined) {
        const target = param.openParam.target;

        if (isEventPanelTarget(target)) panel.setTarget(target);
      }

      return panel;
    },
  });
}
