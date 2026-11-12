import { IEditorPanelFactoryParam, IEditorPanelType } from '@motajs/editor-core';
import { createElement, ReactNode } from 'react';
import { ICodeFragmentOpenRequest } from '../react/types';
import { CodePanel } from './codePanel';
import { CODE_PANEL_NAME, CODE_PANEL_TYPE_ID, DEFAULT_CODE_EXTENSIONS } from './constants';
import { codeExtensionOf } from './monaco/language';
import { readCodeRangeOpenParam } from './openParam';
import { ICodeEditorCapabilities, ICodePanelTarget } from './types';

// 代码面板类型的工厂：把宿主注入的扩展名集合与语言映射闭包进来。
// 能力包只在顶层注册，不自行装配进 core；本文件不提供 install。

/**
 * 生成代码面板类型的内联 SVG 文档图标
 * @returns 16px 的内联 SVG 图标节点
 */
function createCodeIcon(): ReactNode {
  return createElement(
    'svg',
    { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true },
    createElement('path', {
      d: 'M4 1.5H9.5L12.5 4.5V14.5H4V1.5Z',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.5,
      strokeLinejoin: 'round',
    }),
    createElement('path', {
      d: 'M9.5 1.5V4.5H12.5',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.5,
      strokeLinejoin: 'round',
    }),
  );
}

/**
 * 判断一个未知值是否为代码面板目标：非 null 对象且 `path` 为字符串
 * @param value 待判断的值，来自打开参数的不透明记录
 * @returns 形状符合代码面板目标时为 true
 */
function isCodePanelTarget(value: unknown): value is ICodePanelTarget {
  if (typeof value !== 'object' || value === null) return false;

  return 'path' in value && typeof value.path === 'string';
}

/**
 * 用注入的代码面板配置造出代码面板类型；能力包只在顶层注册，不自行装配进 core
 * @param capabilities 代码面板能力的注入面
 * @returns 冻结的代码面板类型
 */
export function createCodePanelType(capabilities: ICodeEditorCapabilities): IEditorPanelType {
  const extensions = capabilities.extensions ?? DEFAULT_CODE_EXTENSIONS;
  const allowed: ReadonlySet<string> = new Set(extensions.map((extension) => extension.toLowerCase()));

  return Object.freeze({
    id: CODE_PANEL_TYPE_ID,
    name: CODE_PANEL_NAME,
    icon: createCodeIcon(),
    create: (param: IEditorPanelFactoryParam): CodePanel => {
      const panel = new CodePanel(param, capabilities);

      if (param.openParam !== undefined) {
        const target = param.openParam.target;

        if (isCodePanelTarget(target)) panel.setTarget(target);

        // 文件还没打开时选区随首次打开一起生效；打开完成后的编辑器挂载会兜底应用
        const range = readCodeRangeOpenParam(param.openParam);

        if (range !== undefined) panel.setSelectionRange(range.selection);

        // 注入源请求含函数，工厂只按存在性转交，形状由 CodePanel 自己解释
        const fragment = param.openParam.fragment;

        if (fragment !== undefined) panel.setFragment(fragment as ICodeFragmentOpenRequest);
      }

      return panel;
    },
    canOpen: (path: string): boolean => allowed.has(codeExtensionOf(path)),
    createOpenParam: (path: string): Record<string, unknown> => {
      const target: ICodePanelTarget = { path };

      return { target };
    },
  });
}
