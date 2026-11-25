import { ReactElement } from 'react';
import { createBlockNode } from '../model/blockNode';
import { flattenEventTree } from '../model/tree';
import { buildEventVisualTree } from '../model/visual';
import { IBlockPalettePreviewProps, IEventVisualBlock } from '../types';
import { BlockNode } from './BlockNode';

// 调色板完整模式的只读预览：默认值节点 → 摊平 → 视觉模型 → 现有 BlockNode，
// 复用同一条渲染链路，不另写一套块渲染规则。整块 pointer-events: none 且 inert，
// 参数控件不可修改；点击 / 拖拽热区留在外层调色板项上。带子块的积木只画空子块框示意。
// 预览路径加独立前缀，避免与树内块的 data-test-id 撞车。

/** 预览块行路径的前缀；只用于 test id，不代表真实树路径 */
const PREVIEW_PATH_PREFIX = 'palette-';

/**
 * 完整模式只读预览
 * @param props 块定义与显式传入的侧栏宽度
 * @returns 预览元素；块定义无法造出视觉块时为 null
 */
export function BlockPalettePreview(props: IBlockPalettePreviewProps): ReactElement | null {
  const node = createBlockNode(props.schema);
  const rows = flattenEventTree([node]).map((row) => ({ ...row, path: `${PREVIEW_PATH_PREFIX}${props.schema.type}` }));
  const visual = buildEventVisualTree(rows, [props.schema]);
  const root = visual.roots[0];

  if (root === undefined) return null;

  // 预览把子块区摘掉：空子块框由下面的独立容器示意，不渲染可交互的插入行
  const flow = root.flow.filter((line) => line.body === undefined);
  const header: IEventVisualBlock = { ...root, flow, bodies: [] };

  return (
    <div
      className="eevent-palette-preview"
      data-test-id={`event-palette-preview-${props.schema.type}`}
      aria-hidden="true"
      inert
      style={{ width: props.width, pointerEvents: 'none' }}
    >
      <BlockNode visual={header} expanded={false} collapsedCount={0} onParamChange={(): void => {}} />
      {root.bodies.map((body): ReactElement => (
        <div
          key={body.bodyId}
          className="eevent-palette-preview-body"
          data-test-id={`event-palette-preview-body-${props.schema.type}-${body.bodyId}`}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}
