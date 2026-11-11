import { Checkbox, InputNumber } from 'antd';
import { FocusEvent, ReactElement, useEffect, useState } from 'react';
import { CODE_FONT_SIZE_MAX, CODE_FONT_SIZE_MIN } from '../constants';
import { ICodeAppearancePopoverProps } from '../types';

// 编辑器外观浮层：字号输入与「字体加粗」勾选，两块都立即生效、没有「应用」按钮。
// 合法字号在输入时立刻回调；越界或清空不写非法值给 Monaco，失焦后回到上一个合法值。

/**
 * 编辑器外观浮层
 * @param props 当前字号、加粗状态与两个变更回调
 * @returns 外观浮层内容
 */
export function CodeAppearancePopover(props: ICodeAppearancePopoverProps): ReactElement {
  const [draft, setDraft] = useState<number | null>(props.fontSize);
  const [resetKey, setResetKey] = useState(0);

  useEffect((): void => {
    setDraft(props.fontSize);
  }, [props.fontSize]);

  const handleChange = (value: number | null): void => {
    if (value === null) {
      setDraft(null);
      return;
    }

    const next = Math.round(value);

    if (!Number.isFinite(next) || next < CODE_FONT_SIZE_MIN || next > CODE_FONT_SIZE_MAX) {
      setDraft(next);
      return;
    }

    setDraft(next);
    props.onChangeFontSize(next);
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>): void => {
    const text = event.currentTarget.value;
    const value = Number(text);
    const legal = text !== '' && Number.isFinite(value) && value >= CODE_FONT_SIZE_MIN && value <= CODE_FONT_SIZE_MAX;

    if (legal) return;

    // 越界文本不会触发 onChange（由 InputNumber 自己过滤），只能在这里读输入框文本回退；
    // 换 key 让 InputNumber 内部文本一起复位到上一个合法值
    setDraft(props.fontSize);
    setResetKey((current) => current + 1);
  };

  return (
    <div className="ecode-appearance">
      <label className="ecode-appearance-field">
        <span>字号</span>
        <InputNumber
          key={resetKey}
          size="small"
          min={CODE_FONT_SIZE_MIN}
          max={CODE_FONT_SIZE_MAX}
          precision={0}
          changeOnBlur={false}
          value={draft}
          data-test-id="code-font-size"
          onChange={handleChange}
          onBlur={handleBlur}
        />
      </label>
      <Checkbox
        checked={props.bold}
        data-test-id="code-font-bold"
        onChange={(event): void => props.onChangeBold(event.target.checked)}
      >
        字体加粗
      </Checkbox>
    </div>
  );
}
