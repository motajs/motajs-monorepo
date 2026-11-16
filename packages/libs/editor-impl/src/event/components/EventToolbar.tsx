import { Button, Select, Spin } from 'antd';
import { ReactElement } from 'react';
import { EVENT_INTERNAL_ID_PREFIX } from '../constants';
import { IEventToolbarProps, IEventTriggerOption } from '../types';

// 事件面板工具栏：左侧事件 id，中间「触发器」下拉，右侧未保存标记与保存按钮。
// 工具栏不读端口、不算脏：触发器选择与保存都只上报给面板；无清单 / 内部事件时触发器降级为只读文本。

/** 未知触发器在选项里的显示前缀 */
const UNKNOWN_TRIGGER_PREFIX = '(未知触发器) ';

interface IEventTriggerSelectOption {
  /** 写回事件的触发器 id */
  readonly value: string;
  /** 下拉显示文案 */
  readonly label: string;
}

/**
 * 渲染锁图标
 * @returns 16px 内联 SVG
 */
function createLockIcon(): ReactElement {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <rect x="3.5" y="7" width="9" height="6" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * 组装触发器下拉选项：当前值不在清单里时补一个「(未知触发器) 原值」选项
 * @param current 当前触发器字符串 id
 * @param options 宿主注入的触发器候选清单
 * @returns 下拉选项
 */
function createTriggerOptions(current: string, options: readonly IEventTriggerOption[]): IEventTriggerSelectOption[] {
  const mapped = options.map((option) => ({ value: option.id, label: option.label }));

  if (current.length === 0) return mapped;
  if (options.some((option) => option.id === current)) return mapped;

  return [{ value: current, label: `${UNKNOWN_TRIGGER_PREFIX}${current}` }, ...mapped];
}

/**
 * 给出保存按钮的禁用原因
 * @param saving 是否正在保存
 * @param dirty 是否有未保存改动
 * @param hasInvalidTextDraft 中立结构文本草稿是否存在未应用且非法的修改
 * @returns 禁用原因；可保存时为 undefined
 */
function resolveSaveDisabledReason(saving: boolean, dirty: boolean, hasInvalidTextDraft: boolean): string | undefined {
  if (saving) return '正在保存，请稍候。';
  if (hasInvalidTextDraft) return '结构文本存在未应用且非法的修改。';
  if (!dirty) return '没有未保存的改动。';

  return undefined;
}

/**
 * 渲染触发器控件：内部事件与「无清单」都降级为只读文本并给出 title
 * @param props 工具栏 props
 * @param internal 当前事件是否为内部事件
 * @returns 触发器控件元素
 */
function renderTrigger(props: IEventToolbarProps, internal: boolean): ReactElement {
  if (internal) {
    return (
      <span
        className="eevent-trigger-readonly"
        data-test-id="event-trigger-readonly"
        title="内部事件的触发器不可修改。"
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12 }}
      >
        {createLockIcon()}
        {props.trigger}
      </span>
    );
  }

  if (!props.triggerCatalogAvailable) {
    return (
      <span
        className="eevent-trigger-readonly"
        data-test-id="event-trigger-readonly"
        title="宿主未提供触发器清单，无法修改触发器。"
        style={{ fontSize: 12 }}
      >
        {props.trigger}
      </span>
    );
  }

  return (
    <span className="eevent-trigger" data-test-id="event-trigger" style={{ display: 'inline-flex', minWidth: 0 }}>
      <Select
        size="small"
        placeholder="选择触发器"
        style={{ width: 180 }}
        value={props.trigger.length === 0 ? undefined : props.trigger}
        options={createTriggerOptions(props.trigger, props.triggerOptions)}
        onChange={(value: string): void => props.onSetTrigger(value)}
      />
    </span>
  );
}

/**
 * 事件面板工具栏
 * @param props 工具栏的全部输入与回调
 * @returns 工具栏元素
 */
export function EventToolbar(props: IEventToolbarProps): ReactElement {
  const internal = props.id !== null && props.id.startsWith(EVENT_INTERNAL_ID_PREFIX);
  const disabledReason = resolveSaveDisabledReason(props.saving, props.dirty, Boolean(props.textError));

  return (
    <div
      className="eevent-toolbar"
      data-test-id="event-toolbar"
      style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 auto', minWidth: 0, overflow: 'hidden' }}
    >
      <span
        className="eevent-id"
        data-test-id="event-id"
        title={props.id ?? ''}
        style={{
          fontFamily: 'monospace',
          fontSize: 13,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {props.id ?? ''}
      </span>
      <span className="eevent-trigger-label" style={{ fontSize: 12, color: '#8c8c8c' }}>
        触发器
      </span>
      {renderTrigger(props, internal)}
      <span style={{ flex: '1 1 auto' }} />
      {props.dirty ? (
        <span className="eevent-unsaved" data-test-id="event-unsaved" style={{ fontSize: 12, color: '#d46b08' }}>
          未保存
        </span>
      ) : null}
      {props.saving ? (
        <span className="eevent-saving" data-test-id="event-saving" style={{ display: 'inline-flex', gap: 4 }}>
          <Spin size="small" />
          正在保存…
        </span>
      ) : null}
      <Button
        type="primary"
        size="small"
        autoInsertSpace={false}
        data-test-id="event-save"
        disabled={disabledReason !== undefined}
        title={disabledReason}
        onClick={props.onSave}
      >
        保存
      </Button>
    </div>
  );
}
