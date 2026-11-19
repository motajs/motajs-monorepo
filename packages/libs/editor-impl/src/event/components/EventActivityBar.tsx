import { ReactElement } from 'react';
import { EventSidebarView, IEventActivityBarProps } from '../types';

// 侧栏活动栏：40px 竖排两个图标，在事件列表与积木调色板之间切换。
// 活动态只用 aria-pressed 表达，不额外加活动态类名；图标是内联 SVG，不引入图标依赖。

/**
 * 渲染事件列表图标：三条横线
 * @returns 内联 SVG
 */
function renderEventsIcon(): ReactElement {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
      <rect x="2" y="3" width="12" height="2" />
      <rect x="2" y="7" width="12" height="2" />
      <rect x="2" y="11" width="12" height="2" />
    </svg>
  );
}

/**
 * 渲染积木调色板图标：2×2 方块
 * @returns 内联 SVG
 */
function renderPaletteIcon(): ReactElement {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
      <rect x="2" y="2" width="5" height="5" />
      <rect x="9" y="2" width="5" height="5" />
      <rect x="2" y="9" width="5" height="5" />
      <rect x="9" y="9" width="5" height="5" />
    </svg>
  );
}

/**
 * 侧栏活动栏
 * @param props 当前视图与切换回调
 * @returns 活动栏元素
 */
export function EventActivityBar(props: IEventActivityBarProps): ReactElement {
  return (
    <div className="eevent-activity-bar" data-test-id="event-activity-bar">
      <button
        type="button"
        className="eevent-activity-toggle"
        data-test-id="event-activity-toggle-events"
        aria-pressed={props.view === EventSidebarView.Events}
        aria-label="事件列表"
        title="事件列表"
        onClick={(): void => props.onChange(EventSidebarView.Events)}
      >
        {renderEventsIcon()}
      </button>
      <button
        type="button"
        className="eevent-activity-toggle"
        data-test-id="event-activity-toggle-palette"
        aria-pressed={props.view === EventSidebarView.Palette}
        aria-label="积木"
        title="积木"
        onClick={(): void => props.onChange(EventSidebarView.Palette)}
      >
        {renderPaletteIcon()}
      </button>
    </div>
  );
}
