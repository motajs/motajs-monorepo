import { Button, Checkbox, Input, Modal } from 'antd';
import { ReactElement, useState } from 'react';
import { EventOptionLabel } from './EventSelectDialog';
import {
  IEventBlockParamOption,
  IEventMultiSelectDialogProps,
  IEventMultiSelectDialogState,
} from '../types';

// 多选对话框：块上只有一个入口按钮，点击弹出本对话框。输入框只负责过滤，绝不允许手动新增值；
// 提交值是字符串数组，按候选清单顺序输出；取消不写。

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
 * 多选对话框
 * @param props 打开态、候选清单、当前值数组与确认 / 取消回调
 * @returns 受控 antd Modal
 */
export function EventMultiSelectDialog(props: IEventMultiSelectDialogProps): ReactElement {
  const [state, setState] = useState<IEventMultiSelectDialogState>((): IEventMultiSelectDialogState => ({
    filter: '',
    selected: new Set<string>(props.value),
  }));
  const visibleOptions = props.options.filter((option): boolean => matchesEventOption(option, state.filter));

  // 过滤输入只改过滤词：输入框不提供新增值入口
  const handleFilterChange = (text: string): void => {
    setState((previous): IEventMultiSelectDialogState => ({ ...previous, filter: text }));
  };

  // 勾选 / 取消勾选只改草稿集合，等「确定」才写回
  const handleToggle = (value: string): void => {
    setState((previous): IEventMultiSelectDialogState => {
      const selected = new Set(previous.selected);

      if (selected.has(value)) selected.delete(value);
      else selected.add(value);

      return { ...previous, selected };
    });
  };

  // 按候选清单顺序输出已选值，保证提交结果稳定
  const handleConfirm = (): void => {
    const ordered = props.options
      .map((option): string => option.value)
      .filter((value): boolean => state.selected.has(value));

    props.onConfirm(ordered);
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
        <Button key="cancel" data-test-id="event-multiselect-cancel" onClick={props.onCancel}>
          取消
        </Button>,
        <Button key="confirm" type="primary" data-test-id="event-multiselect-confirm" onClick={handleConfirm}>
          确定
        </Button>,
      ]}
    >
      <div className="eevent-select-dialog" data-test-id="event-multiselect-dialog">
        <Input
          allowClear
          value={state.filter}
          placeholder="输入以过滤"
          data-test-id="event-select-filter"
          onChange={(event): void => handleFilterChange(event.target.value)}
        />
        <div className="eevent-select-options">
          {visibleOptions.map((option, index): ReactElement => (
            <label
              key={option.value}
              className="eevent-select-option"
              data-test-id={`event-select-option-${index}`}
            >
              <Checkbox
                checked={state.selected.has(option.value)}
                onChange={(): void => handleToggle(option.value)}
              />
              <EventOptionLabel label={option.label} value={option.value} />
            </label>
          ))}
        </div>
      </div>
    </Modal>
  );
}
