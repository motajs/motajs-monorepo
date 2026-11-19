import { ReactElement } from 'react';
import { EventSidebarView, IEventSideBarProps } from '../types';
import { BlockPalette } from './BlockPalette';
import { EventActivityBar } from './EventActivityBar';
import { EventList } from './EventList';

// 侧栏外壳：左侧活动栏 + 右侧视图区；两个视图互斥，同一时刻只渲染一个。

/**
 * 侧栏外壳
 * @param props 当前视图、切换回调、事件列表入参与调色板入参
 * @returns 侧栏元素
 */
export function EventSideBar(props: IEventSideBarProps): ReactElement {
  return (
    <div className="eevent-sidebar" data-test-id="event-sidebar">
      <EventActivityBar view={props.view} onChange={props.onChangeView} />
      <div className="eevent-sidebar-view" data-test-id="event-sidebar-view">
        {props.view === EventSidebarView.Events ? (
          <EventList {...props.list} />
        ) : (
          <BlockPalette
            schemas={props.schemas}
            pendingType={props.pendingType}
            onPick={props.onPick}
            onDragItemPointerDown={props.onDragItemPointerDown}
          />
        )}
      </div>
    </div>
  );
}
