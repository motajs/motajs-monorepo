import { Button, Input, Modal } from 'antd';
import { ReactElement, useState } from 'react';
import {
  IEventBlockParamOption,
  IEventOptionLabelProps,
  IEventSelectDialogProps,
  IEventSelectDialogState,
} from '../types';

// 单选对话框：选项超过阈值时使用。输入框既可过滤，也可直接采用列表外的值；只有点「确定」才提交，取消不写。
// 选项文本一律作为 React 文本节点渲染，不使用 dangerouslySetInnerHTML。

/**
 * 统一的选项渲染片段：显示文本（正常色）+ 值（浅灰）
 * @param props 选项显示文本与提交值
 * @returns 选项片段
 */
export function EventOptionLabel(props: IEventOptionLabelProps): ReactElement {
  return (
    <span className="eevent-option-label">
      <span className="eevent-option-label-text">{props.label}</span>
      <span className="eevent-option-value-text">{props.value}</span>
    </span>
  );
}

/**
 * 判断一个选项是否命中过滤文本：值或显示文本都能实时匹配
 * @param option 候选项
 * @param filter 过滤文本
 * @returns 命中（或过滤文本为空）时为 true
 */
function matchesEventOption(option: IEventBlockParamOption, filter: string): boolean {
  const text = filter.trim().toLowerCase();

  if (text === '') return true;

  return option.label.toLowerCase().includes(text) || option.value.toLowerCase().includes(text);
}

/**
 * 单选对话框
 * @param props 打开态、候选清单、当前值与确认 / 取消回调
 * @returns 受控 antd Modal
 */
export function EventSelectDialog(props: IEventSelectDialogProps): ReactElement {
  const [state, setState] = useState<IEventSelectDialogState>((): IEventSelectDialogState => ({
    filter: '',
    draftValue: props.value,
  }));
  const normalized = state.filter.trim().toLowerCase();
  const visibleOptions = props.options.filter((option): boolean => matchesEventOption(option, state.filter));
  const canAdopt =
    normalized !== '' &&
    !props.options.some(
      (option): boolean =>
        option.value.toLowerCase() === normalized || option.label.trim().toLowerCase() === normalized,
    );

  // 过滤输入只改草稿过滤词，不提交任何值
  const handleFilterChange = (text: string): void => {
    setState((previous): IEventSelectDialogState => ({ ...previous, filter: text }));
  };

  // 点候选项只改草稿值，等「确定」才写回
  const handlePick = (value: string): void => {
    setState((previous): IEventSelectDialogState => ({ ...previous, draftValue: value }));
  };

  // 采用列表外输入：直接把过滤框里的原始文本当作值
  const handleAdopt = (): void => {
    setState((previous): IEventSelectDialogState => ({ ...previous, draftValue: previous.filter.trim() }));
  };

  const handleConfirm = (): void => {
    props.onConfirm(state.draftValue);
  };

  return (
    <Modal
      open={props.open}
      title={props.title}
      width={480}
      style={{ maxWidth: 'calc(100vw - 32px)' }}
      closable={false}
      maskClosable={false}
      onCancel={props.onCancel}
      footer={[
        <Button key="cancel" data-test-id="event-select-cancel" onClick={props.onCancel}>
          取消
        </Button>,
        <Button key="confirm" type="primary" data-test-id="event-select-confirm" onClick={handleConfirm}>
          确定
        </Button>,
      ]}
    >
      <div className="eevent-select-dialog" data-test-id="event-select-dialog">
        <Input
          allowClear
          value={state.filter}
          placeholder="输入以过滤，或直接输入列表外的值"
          data-test-id="event-select-filter"
          onChange={(event): void => handleFilterChange(event.target.value)}
        />
        <div className="eevent-select-options">
          {visibleOptions.map((option, index): ReactElement => (
            <button
              key={option.value}
              type="button"
              className="eevent-select-option"
              data-test-id={`event-select-option-${index}`}
              aria-selected={state.draftValue === option.value}
              onClick={(): void => handlePick(option.value)}
            >
              <EventOptionLabel label={option.label} value={option.value} />
            </button>
          ))}
          {canAdopt ? (
            <button
              type="button"
              className="eevent-select-option eevent-select-adopt"
              data-test-id="event-select-adopt"
              onClick={handleAdopt}
            >
              使用「{state.filter.trim()}」
            </button>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
