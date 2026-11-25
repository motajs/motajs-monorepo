import { Checkbox, ColorPicker, Segmented, Select } from 'antd';
import { memo, ReactElement, useEffect, useRef, useState } from 'react';
import {
  EVENT_PARAM_DEFAULT_WIDTH,
  EVENT_PARAM_MAX_LINES_DEFAULT,
  EVENT_PARAM_MAX_LINES_MAX,
  EVENT_PARAM_MAX_LINES_MIN,
  EVENT_PARAM_SELECT_DIALOG_THRESHOLD,
  EVENT_PARAM_WIDTH_MAX,
  EVENT_PARAM_WIDTH_MIN,
} from '../constants';
import {
  isCheckboxParam,
  isCodeParam,
  isColorParam,
  isInputParam,
  isMultiLineCodeParam,
  isMultiLineInputParam,
  isMultiPointParam,
  isMultiSelectParam,
  isPointParam,
  isSelectParam,
} from '../params/guards';
import { validateEventParamColor } from '../model/validation';
import {
  BlockParamKind,
  EventColorFormat,
  EventMapPointValue,
  IBlockParamProps,
  ICheckboxParam,
  ICodeParam,
  IColorParam,
  IEventBlockParam,
  IEventBlockParamOption,
  IEventMapPointDialogResult,
  IEventParamOptionsProvider,
  IEventParamOptionsRequest,
  IInputParam,
  IMultiLineCodeParam,
  IMultiLineInputParam,
  IMultiPointParam,
  IMultiSelectParam,
  IPointParam,
  ISelectParam,
} from '../types';
import { BlockCodePopover } from './BlockCodePopover';
import { EventMapPointDialog } from './EventMapPointDialog';
import { EventMultiSelectDialog } from './EventMultiSelectDialog';
import { EventOptionLabel, EventSelectDialog } from './EventSelectDialog';

// 参数控件：唯一分派点在 renderParamControl —— switch (param.kind) 后调用对应类型守卫收窄，再渲染具体控件。
// 参数类本身没有渲染 / 读写 / 校验方法，判定类型不使用 instanceof。
// 所有控件只经 onChange 提交；可选参数清空时提交 undefined，绝不写空字符串；文本与候选项一律走 React 文本节点。

/** 显示换行用的可见符号 */
const LINE_BREAK_SYMBOL = '↵';

/** 单行文本控件入参 */
interface IInputControlProps extends IBlockParamProps {
  /** 已收窄的单行输入参数 */
  readonly param: IInputParam;
}

/** 单行代码控件入参 */
interface ICodeControlProps extends IBlockParamProps {
  /** 已收窄的单行代码参数 */
  readonly param: ICodeParam;
}

/** 多行输入控件入参 */
interface IMultiLineInputControlProps extends IBlockParamProps {
  /** 已收窄的多行输入参数 */
  readonly param: IMultiLineInputParam;
}

/** 多行代码控件入参 */
interface IMultiLineCodeControlProps extends IBlockParamProps {
  /** 已收窄的多行代码参数 */
  readonly param: IMultiLineCodeParam;
}

/** 复选框控件入参 */
interface ICheckboxControlProps extends IBlockParamProps {
  /** 已收窄的复选框参数 */
  readonly param: ICheckboxParam;
}

/** 调色板控件入参 */
interface IColorControlProps extends IBlockParamProps {
  /** 已收窄的调色板参数 */
  readonly param: IColorParam;
}

/** 单选控件入参 */
interface ISelectControlProps extends IBlockParamProps {
  /** 已收窄的单选参数 */
  readonly param: ISelectParam;
}

/** 多选控件入参 */
interface IMultiSelectControlProps extends IBlockParamProps {
  /** 已收窄的多选参数 */
  readonly param: IMultiSelectParam;
}

/** 地图点控件入参 */
interface IPointControlProps extends IBlockParamProps {
  /** 已收窄的单点 / 多点参数 */
  readonly param: IPointParam | IMultiPointParam;
}

/** 颜色控件交回的颜色对象：只需能按格式写成字符串 */
interface IColorValue {
  /**
   * 把颜色对象写成十六进制文本
   * @returns `#rrggbb` 形式的文本
   */
  toHexString(): string;

  /**
   * 把颜色对象写成 rgb / rgba 文本
   * @returns `rgb(...)` 或 `rgba(...)` 文本
   */
  toRgbString(): string;
}

/** 异步选项的加载状态 */
interface IParamOptionState {
  /** 当前候选清单 */
  readonly options: readonly IEventBlockParamOption[];
  /** 是否正在加载 */
  readonly loading: boolean;
}

/** 缺省选项 provider：宿主未注入时返回空数组，保证 options 函数始终拿到 provider */
const EMPTY_OPTIONS_PROVIDER: IEventParamOptionsProvider = Object.freeze({
  load(): Promise<readonly IEventBlockParamOption[]> {
    return Promise.resolve([]);
  },
});

/**
 * 把参数值转成可展示文本；undefined / null 显示为空串而不是 `undefined`
 * @param value 参数值
 * @returns 展示文本
 */
function toDisplayText(value: unknown): string {
  if (value === undefined || value === null) return '';

  return typeof value === 'string' ? value : String(value);
}

/**
 * 把文本里的换行替换成可见符号
 * @param text 原始文本
 * @returns 换行显示成符号后的文本
 */
function toVisibleText(text: string): string {
  return text.split('\n').join(LINE_BREAK_SYMBOL);
}

/**
 * 把可见符号还原成换行
 * @param text 带可见符号的文本
 * @returns 换行恢复后的文本
 */
function fromVisibleText(text: string): string {
  return text.split(LINE_BREAK_SYMBOL).join('\n');
}

/**
 * 按可选规则提交文本：可选参数（无 defaultValue）清空时提交 undefined，其余清空提交空串
 * @param param 参数实例
 * @param text 提交文本
 * @param onChange 提交回调
 */
function commitText(param: IEventBlockParam, text: string, onChange: IBlockParamProps['onChange']): void {
  if (text === '' && param.defaultValue === undefined) {
    onChange(undefined);
    return;
  }

  onChange(text);
}

/**
 * 算出一个参数的控件宽度：配置优先（夹在上下限之间），否则查参数种类的默认宽度表
 * @param width 参数配置里的宽度
 * @param kind 参数种类
 * @returns 控件宽度（像素）
 */
function resolveControlWidth(width: number | undefined, kind: BlockParamKind): number {
  if (width !== undefined && Number.isInteger(width)) {
    return Math.min(EVENT_PARAM_WIDTH_MAX, Math.max(EVENT_PARAM_WIDTH_MIN, width));
  }

  return EVENT_PARAM_DEFAULT_WIDTH[kind];
}

/**
 * 读取参数配置里的宽度：只有带宽度配置的类型才返回值，其余返回 undefined
 * @param param 参数实例
 * @returns 配置宽度；未配置或该类型不带宽度时为 undefined
 */
function readParamWidth(param: IEventBlockParam): number | undefined {
  if (
    isInputParam(param) ||
    isMultiLineInputParam(param) ||
    isCodeParam(param) ||
    isMultiLineCodeParam(param) ||
    isColorParam(param) ||
    isSelectParam(param)
  ) {
    return param.width;
  }

  return undefined;
}

/**
 * 算出多行控件的最高行数：配置优先（夹在上下限之间），否则取缺省值
 * @param maxLines 参数配置里的最高行数
 * @returns 最高行数
 */
function resolveMaxLines(maxLines: number | undefined): number {
  if (maxLines !== undefined && Number.isInteger(maxLines)) {
    return Math.min(EVENT_PARAM_MAX_LINES_MAX, Math.max(EVENT_PARAM_MAX_LINES_MIN, maxLines));
  }

  return EVENT_PARAM_MAX_LINES_DEFAULT;
}

/**
 * 校验异步选项的返回形状：必须是数组且每项的 value / label 都是字符串
 * @param value 待校验的返回值
 * @returns 形状合法时为 true
 */
function isParamOptionList(value: unknown): value is readonly IEventBlockParamOption[] {
  if (!Array.isArray(value)) return false;

  return value.every(
    (item): boolean =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as IEventBlockParamOption).value === 'string' &&
      typeof (item as IEventBlockParamOption).label === 'string',
  );
}

/**
 * 把颜色控件交回的颜色对象按指定格式写成字符串
 * @param color 颜色控件交回的对象
 * @param format 当前显示格式
 * @returns Hex 返回 `#RRGGBB`；RGB 在 alpha < 1 时自然得到 `rgba(...)`
 */
export function resolveColorParamValue(color: IColorValue, format: EventColorFormat): string {
  return format === EventColorFormat.Rgb ? color.toRgbString() : color.toHexString();
}

/**
 * 把颜色格式枚举翻成取色器认识的格式属性
 * @param format 颜色格式枚举
 * @returns 取色器的 `format` 属性
 */
function resolveColorPickerFormat(format: EventColorFormat): 'hex' | 'rgb' {
  return format === EventColorFormat.Rgb ? 'rgb' : 'hex';
}

/**
 * 加载参数候选项：调用参数实例的 options 函数，缺 provider 时用空返回占位
 * @param param 带 options 函数的参数实例
 * @param blockType 当前块类型 id
 * @param paramIndex 参数在块定义 params 数组中的下标
 * @param path 当前块节点的行路径
 * @param provider 宿主注入的选项 provider
 * @returns 当前候选清单与加载状态
 */
function useParamOptions(
  param: ISelectParam | IMultiSelectParam,
  blockType: string,
  paramIndex: number,
  path: string,
  provider: IEventParamOptionsProvider | undefined,
): IParamOptionState {
  const [state, setState] = useState<IParamOptionState>({ options: [], loading: true });

  useEffect((): (() => void) => {
    let cancelled = false;
    const request: IEventParamOptionsRequest = { blockType, paramIndex, path };

    setState({ options: [], loading: true });

    const run = async (): Promise<void> => {
      try {
        const result = await param.options(request, provider ?? EMPTY_OPTIONS_PROVIDER);

        if (cancelled) return;

        setState({ options: isParamOptionList(result) ? result : [], loading: false });
      } catch {
        if (cancelled) return;

        setState({ options: [], loading: false });
      }
    };

    void run();

    return (): void => {
      cancelled = true;
    };
  }, [param, blockType, paramIndex, path, provider]);

  return state;
}

/**
 * 单行输入控件：失焦或回车提交，值没变不提交，双击打开文本编辑器
 * @param props 参数 props 与已收窄的参数
 * @returns 单行输入控件
 */
function InputControl(props: IInputControlProps): ReactElement {
  const current = toDisplayText(props.value);
  const [draft, setDraft] = useState((): string => toVisibleText(current));
  const [open, setOpen] = useState(false);
  const committed = useRef(current);

  useEffect((): void => {
    committed.current = current;
    setDraft(toVisibleText(current));
  }, [current]);

  // 失焦或回车提交：先把可见符号还原成换行，未变化时不写模型
  const commitDraft = (): void => {
    const next = fromVisibleText(draft);

    if (next === committed.current) return;

    committed.current = next;
    commitText(props.param, next, props.onChange);
  };

  return (
    <>
      <input
        type="text"
        className="eevent-param-input eevent-param-input-single eevent-text-selectable"
        title={current}
        value={draft}
        data-test-id={`event-param-input-${props.path}-${props.paramIndex}`}
        onChange={(event): void => setDraft(event.target.value)}
        onBlur={commitDraft}
        onDoubleClick={(): void => setOpen(true)}
        onKeyDown={(event): void => {
          if (event.key === 'Enter') {
            commitDraft();
            return;
          }

          if (event.key !== 'Escape') return;

          setDraft(toVisibleText(committed.current));
        }}
      />
      <BlockCodePopover
        open={open}
        initialText={current}
        onConfirm={(text): void => {
          setOpen(false);
          committed.current = text;
          commitText(props.param, text, props.onChange);
        }}
        onCancel={(): void => setOpen(false)}
      />
    </>
  );
}

/**
 * 单行代码控件：排版同单行输入，双击打开代码编辑器的文本模式
 * @param props 参数 props 与已收窄的参数
 * @returns 单行代码控件
 */
function CodeControl(props: ICodeControlProps): ReactElement {
  const current = toDisplayText(props.value);
  const [draft, setDraft] = useState((): string => toVisibleText(current));
  const [open, setOpen] = useState(false);
  const committed = useRef(current);

  useEffect((): void => {
    committed.current = current;
    setDraft(toVisibleText(current));
  }, [current]);

  // 失焦或回车提交：代码只作为字符串保存，不求值、不解析
  const commitDraft = (): void => {
    const next = fromVisibleText(draft);

    if (next === committed.current) return;

    committed.current = next;
    commitText(props.param, next, props.onChange);
  };

  return (
    <>
      <input
        type="text"
        className="eevent-param-input eevent-param-code-single eevent-text-selectable"
        title={current}
        value={draft}
        data-test-id={`event-param-code-${props.path}-${props.paramIndex}`}
        onChange={(event): void => setDraft(event.target.value)}
        onBlur={commitDraft}
        onDoubleClick={(): void => setOpen(true)}
        onKeyDown={(event): void => {
          if (event.key === 'Enter') {
            commitDraft();
            return;
          }

          if (event.key !== 'Escape') return;

          setDraft(toVisibleText(committed.current));
        }}
      />
      <BlockCodePopover
        open={open}
        initialText={current}
        onConfirm={(text): void => {
          setOpen(false);
          committed.current = text;
          commitText(props.param, text, props.onChange);
        }}
        onCancel={(): void => setOpen(false)}
      />
    </>
  );
}

/**
 * 多行输入控件：回车换行、失焦提交、最高行数内自动变高、超出内部滚动、双击打开文本编辑器
 * @param props 参数 props 与已收窄的参数
 * @returns 多行输入控件
 */
function MultiLineInputControl(props: IMultiLineInputControlProps): ReactElement {
  const current = toDisplayText(props.value);
  const [draft, setDraft] = useState(current);
  const [open, setOpen] = useState(false);
  const committed = useRef(current);
  const maxLines = resolveMaxLines(props.param.maxLines);
  const lineCount = draft === '' ? 1 : draft.split('\n').length;
  const rows = Math.min(Math.max(1, lineCount), maxLines);

  useEffect((): void => {
    committed.current = current;
    setDraft(current);
  }, [current]);

  // 多行输入只在失焦时提交；回车是换行，不是提交
  const commitDraft = (): void => {
    if (draft === committed.current) return;

    committed.current = draft;
    commitText(props.param, draft, props.onChange);
  };

  return (
    <>
      <textarea
        className="eevent-param-input eevent-param-input-multi eevent-param-input-scroll eevent-text-selectable"
        title={current}
        value={draft}
        rows={rows}
        data-test-id={`event-param-multiline-${props.path}-${props.paramIndex}`}
        onChange={(event): void => setDraft(event.target.value)}
        onBlur={commitDraft}
        onDoubleClick={(): void => setOpen(true)}
      />
      <BlockCodePopover
        open={open}
        initialText={current}
        onConfirm={(text): void => {
          setOpen(false);
          committed.current = text;
          commitText(props.param, text, props.onChange);
        }}
        onCancel={(): void => setOpen(false)}
      />
    </>
  );
}

/**
 * 多行代码控件：排版同多行输入，双击打开代码编辑器的文本模式
 * @param props 参数 props 与已收窄的参数
 * @returns 多行代码控件
 */
function MultiLineCodeControl(props: IMultiLineCodeControlProps): ReactElement {
  const current = toDisplayText(props.value);
  const [draft, setDraft] = useState(current);
  const [open, setOpen] = useState(false);
  const committed = useRef(current);
  const maxLines = resolveMaxLines(props.param.maxLines);
  const lineCount = draft === '' ? 1 : draft.split('\n').length;
  const rows = Math.min(Math.max(1, lineCount), maxLines);

  useEffect((): void => {
    committed.current = current;
    setDraft(current);
  }, [current]);

  // 多行代码只在失焦时提交；代码只作为字符串保存
  const commitDraft = (): void => {
    if (draft === committed.current) return;

    committed.current = draft;
    commitText(props.param, draft, props.onChange);
  };

  return (
    <>
      <textarea
        className="eevent-param-input eevent-param-code-multi eevent-param-input-scroll eevent-text-selectable"
        title={current}
        value={draft}
        rows={rows}
        data-test-id={`event-param-multiline-code-${props.path}-${props.paramIndex}`}
        onChange={(event): void => setDraft(event.target.value)}
        onBlur={commitDraft}
        onDoubleClick={(): void => setOpen(true)}
      />
      <BlockCodePopover
        open={open}
        initialText={current}
        onConfirm={(text): void => {
          setOpen(false);
          committed.current = text;
          commitText(props.param, text, props.onChange);
        }}
        onCancel={(): void => setOpen(false)}
      />
    </>
  );
}

/**
 * 复选框控件：勾选即提交布尔值
 * @param props 参数 props 与已收窄的参数
 * @returns 复选框
 */
function CheckboxControl(props: ICheckboxControlProps): ReactElement {
  return (
    <span className="eevent-param-checkbox">
      <Checkbox
        checked={props.value === true}
        data-test-id={`event-param-checkbox-${props.path}-${props.paramIndex}`}
        onChange={(event): void => props.onChange(event.target.checked)}
      />
    </span>
  );
}

/**
 * 调色板控件：按当前格式原样提交，启用 alpha，提交前走参数颜色校验
 * @param props 参数 props 与已收窄的参数
 * @returns 调色板控件
 */
function ColorControl(props: IColorControlProps): ReactElement {
  const committed = typeof props.value === 'string' ? props.value : '';
  const [preview, setPreview] = useState(committed);
  const [format, setFormat] = useState<EventColorFormat>(EventColorFormat.Hex);

  useEffect((): void => {
    setPreview(committed);
  }, [committed]);

  // 拖动过程中只刷新预览；onChangeComplete 才提交一次，避免一次取色写满撤销栈
  const handleChange = (color: IColorValue): void => {
    setPreview(resolveColorParamValue(color, format));
  };

  // 松手提交：按格式原样写回，非法值丢弃；Hex 只写 #RRGGBB，RGB 允许 rgba(...)
  const handleChangeComplete = (color: IColorValue): void => {
    const next = resolveColorParamValue(color, format);
    const valid = validateEventParamColor(next);

    setPreview(valid ?? committed);
    if (valid !== undefined && valid !== committed) props.onChange(valid);
  };

  return (
    <span
      className="eevent-param-color eevent-text-selectable"
      data-test-id={`event-param-color-${props.path}-${props.paramIndex}`}
      title={committed}
    >
      <span className="eevent-param-color-text">
        <ColorPicker
          size="small"
          allowClear
          showText
          disabledFormat
          format={resolveColorPickerFormat(format)}
          value={preview}
          onChange={handleChange}
          onChangeComplete={handleChangeComplete}
          onClear={(): void => {
            setPreview('');
            commitText(props.param, '', props.onChange);
          }}
        />
      </span>
      <span className="eevent-param-color-format">
        <Segmented
          size="small"
          data-test-id={`event-param-color-format-${props.path}-${props.paramIndex}`}
          value={format}
          options={[
            { value: EventColorFormat.Hex, label: 'Hex' },
            { value: EventColorFormat.Rgb, label: 'RGB' },
          ]}
          onChange={(value: EventColorFormat): void => setFormat(value)}
        />
      </span>
    </span>
  );
}

/**
 * 单选控件：选项来自参数实例的 options 函数；不超过阈值用下拉，超过阈值打开专用对话框
 * @param props 参数 props 与已收窄的参数
 * @returns 单选控件
 */
function SelectControl(props: ISelectControlProps): ReactElement {
  const state = useParamOptions(
    props.param,
    props.blockType ?? '',
    props.paramIndex,
    props.path,
    props.optionsProvider,
  );
  const [open, setOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const current = typeof props.value === 'string' ? props.value : undefined;
  const disabled = state.loading || state.options.length === 0;
  const currentOption = state.options.find((option): boolean => option.value === current);
  const selectOptions = state.options.map((option) => ({
    value: option.value,
    label: <EventOptionLabel label={option.label} value={option.value} />,
    searchLabel: option.label.toLowerCase(),
    searchValue: option.value.toLowerCase(),
  }));
  const normalizedSearch = searchText.trim().toLowerCase();
  const canAdopt =
    normalizedSearch !== '' &&
    !state.options.some(
      (option): boolean =>
        option.value.toLowerCase() === normalizedSearch || option.label.trim().toLowerCase() === normalizedSearch,
    );

  // 下拉里补一条「采用」候选：输入不在列表里时可直接选中它，把原始输入当作值
  if (canAdopt) {
    selectOptions.push({
      value: searchText.trim(),
      label: <span className="eevent-select-adopt">使用「{searchText.trim()}」</span>,
      searchLabel: normalizedSearch,
      searchValue: normalizedSearch,
    });
  }

  // 选项过多：块上只放一个入口按钮，点击打开专用对话框
  if (state.options.length > EVENT_PARAM_SELECT_DIALOG_THRESHOLD) {
    return (
      <>
        <button
          type="button"
          className="eevent-param-select-button"
          data-test-id={`event-param-select-open-${props.path}-${props.paramIndex}`}
          disabled={disabled}
          onClick={(): void => setOpen(true)}
        >
          {renderSelectButtonText(state.loading, currentOption, current)}
        </button>
        {open ? (
          <EventSelectDialog
            open
            title="选择选项"
            options={state.options}
            value={current}
            onConfirm={(next): void => {
              setOpen(false);

              if (next !== current) props.onChange(next);
            }}
            onCancel={(): void => setOpen(false)}
          />
        ) : null}
      </>
    );
  }

  // 选项不多：antd 下拉，搜索同时匹配显示文本与值
  return (
    <span
      className="eevent-param-select eevent-text-selectable"
      data-test-id={`event-param-select-${props.path}-${props.paramIndex}`}
    >
      <Select
        size="small"
        loading={state.loading}
        disabled={disabled}
        style={{ width: '100%' }}
        value={current}
        placeholder="选择…"
        options={selectOptions}
        showSearch={{
          filterOption: (input, option): boolean => {
            if (option === undefined) return false;

            const text = input.trim().toLowerCase();

            if (text === '') return true;

            const searchLabel = String(option.searchLabel ?? '').toLowerCase();
            const searchValue = String(option.searchValue ?? '').toLowerCase();

            return searchLabel.includes(text) || searchValue.includes(text);
          },
          onSearch: (text): void => setSearchText(text),
        }}
        onChange={(next: string | undefined): void => props.onChange(next)}
      />
    </span>
  );
}

/**
 * 算出单选入口按钮上的显示文本：加载中 / 无可选项 / 已选（显示文本 + 浅灰值）/ 未选
 * @param loading 是否正在加载
 * @param currentOption 当前值对应的候选项
 * @param current 当前值
 * @returns 按钮内容
 */
function renderSelectButtonText(
  loading: boolean,
  currentOption: IEventBlockParamOption | undefined,
  current: string | undefined,
): ReactElement | string {
  if (loading) return '正在加载…';

  if (currentOption !== undefined) return <EventOptionLabel label={currentOption.label} value={currentOption.value} />;

  return current === undefined ? '选择…' : current;
}

/**
 * 多选控件：块上只有一个按钮，点击打开 checkbox 对话框；提交字符串数组
 * @param props 参数 props 与已收窄的参数
 * @returns 多选控件
 */
function MultiSelectControl(props: IMultiSelectControlProps): ReactElement {
  const state = useParamOptions(
    props.param,
    props.blockType ?? '',
    props.paramIndex,
    props.path,
    props.optionsProvider,
  );
  const [open, setOpen] = useState(false);
  const value = Array.isArray(props.value)
    ? props.value.filter((item): item is string => typeof item === 'string')
    : [];
  const disabled = state.loading || state.options.length === 0;

  return (
    <>
      <button
        type="button"
        className="eevent-param-multiselect-open"
        data-test-id={`event-param-multiselect-open-${props.path}-${props.paramIndex}`}
        disabled={disabled}
        onClick={(): void => setOpen(true)}
      >
        {renderMultiSelectButtonText(state.loading, value.length)}
      </button>
      {open ? (
        <EventMultiSelectDialog
          open
          title="选择多个选项"
          options={state.options}
          value={value}
          onConfirm={(next): void => {
            setOpen(false);
            props.onChange(next);
          }}
          onCancel={(): void => setOpen(false)}
        />
      ) : null}
    </>
  );
}

/**
 * 算出多选入口按钮上的显示文本
 * @param loading 是否正在加载
 * @param count 已选数量
 * @returns 按钮文案
 */
function renderMultiSelectButtonText(loading: boolean, count: number): string {
  if (loading) return '正在加载…';
  if (count === 0) return '选择…';

  return `已选 ${count} 项`;
}

/**
 * 读取一个地图点值：只留前两项有限数，第三项楼层 id 本期不保留
 * @param value 参数当前值
 * @returns 点元组；不是长度至少 2 的有限数元组时为 undefined
 */
function readEventMapPoint(value: unknown): EventMapPointValue | undefined {
  if (!Array.isArray(value) || value.length < 2) return undefined;

  const x = value[0];
  const y = value[1];

  if (typeof x !== 'number' || typeof y !== 'number') return undefined;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined;

  return [x, y];
}

/**
 * 读取多点参数的当前值：逐个校验，非法项丢弃
 * @param value 参数当前值
 * @returns 合法点元组数组
 */
function readEventMapPointList(value: unknown): readonly EventMapPointValue[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item): EventMapPointValue | undefined => readEventMapPoint(item))
    .filter((item): item is EventMapPointValue => item !== undefined);
}

/**
 * 地图单点 / 多点控件：只读显示当前值，点击打开内建棋盘格对话框；本期不调用宿主选点能力
 * @param props 参数 props 与已收窄的参数
 * @returns 地图点控件
 */
function PointControl(props: IPointControlProps): ReactElement {
  const multiple = isMultiPointParam(props.param);
  const [open, setOpen] = useState(false);
  const current = readEventMapPoint(props.value);
  const list = multiple ? readEventMapPointList(props.value) : [];
  const initialPoints: readonly EventMapPointValue[] = multiple ? list : current === undefined ? [] : [current];
  const label = multiple
    ? `${list.length} 个点`
    : current === undefined
      ? '(未设置)'
      : `(${current[0]}, ${current[1]})`;
  const kind = multiple ? 'multipoint' : 'point';

  // 打开内建对话框；单点与多点共用同一个组件，靠 multiple 区分提交形状
  const openDialog = (): void => setOpen(true);

  // 确定：单点只写一个二元组，多点一次性写入元组数组；两者都不写第三项
  const handleConfirm = (result: IEventMapPointDialogResult): void => {
    setOpen(false);

    if (multiple) {
      const points = result.points ?? [];

      props.onChange(points.map((point): EventMapPointValue => [point[0], point[1]]));

      return;
    }

    const first = result.points?.[0];

    if (first === undefined) return;

    props.onChange([first[0], first[1]]);
  };

  return (
    <>
      <input
        type="text"
        readOnly
        className="eevent-param-input eevent-text-selectable"
        title={label}
        value={label}
        data-test-id={`event-param-${kind}-${props.path}-${props.paramIndex}`}
        onClick={openDialog}
        onKeyDown={(event): void => {
          if (event.key !== 'Enter' && event.key !== ' ') return;

          event.preventDefault();
          openDialog();
        }}
      />
      {open ? (
        <EventMapPointDialog
          open
          title="选择坐标"
          multiple={multiple}
          points={initialPoints}
          onConfirm={handleConfirm}
          onCancel={(): void => setOpen(false)}
        />
      ) : null}
    </>
  );
}

/**
 * 按参数种类分派控件：switch 后先调用类型守卫收窄，再渲染具体控件；漏一支时 tsc 直接报错
 * @param props 参数 props
 * @returns 对应种类的控件；不变参数与子块参数不在此渲染
 */
function renderParamControl(props: IBlockParamProps): ReactElement | null {
  const param = props.param;

  switch (param.kind) {
    case BlockParamKind.Input:
      return isInputParam(param) ? <InputControl {...props} param={param} /> : null;
    case BlockParamKind.MultiLineInput:
      return isMultiLineInputParam(param) ? <MultiLineInputControl {...props} param={param} /> : null;
    case BlockParamKind.Code:
      return isCodeParam(param) ? <CodeControl {...props} param={param} /> : null;
    case BlockParamKind.MultiLineCode:
      return isMultiLineCodeParam(param) ? <MultiLineCodeControl {...props} param={param} /> : null;
    case BlockParamKind.Checkbox:
      return isCheckboxParam(param) ? <CheckboxControl {...props} param={param} /> : null;
    case BlockParamKind.Color:
      return isColorParam(param) ? <ColorControl {...props} param={param} /> : null;
    case BlockParamKind.Select:
      return isSelectParam(param) ? <SelectControl {...props} param={param} /> : null;
    case BlockParamKind.MultiSelect:
      return isMultiSelectParam(param) ? <MultiSelectControl {...props} param={param} /> : null;
    case BlockParamKind.Point:
      return isPointParam(param) ? <PointControl {...props} param={param} /> : null;
    case BlockParamKind.MultiPoint:
      return isMultiPointParam(param) ? <PointControl {...props} param={param} /> : null;
    case BlockParamKind.SubBlock:
    case BlockParamKind.Text:
    case BlockParamKind.Divider:
    case BlockParamKind.LineBreak:
      return null;
    default: {
      const exhaustive: never = param.kind;

      return <span>{String(exhaustive)}</span>;
    }
  }
}

/**
 * 判断参数是否撑满整行：多行输入 / 多行代码前后强制换行并独占一行
 * @param param 参数实例
 * @returns 需要撑满整行时为 true
 */
function isFillingParam(param: IEventBlockParam): boolean {
  return param.kind === BlockParamKind.MultiLineInput || param.kind === BlockParamKind.MultiLineCode;
}

/**
 * 一个参数的可编辑控件；宽度取配置或参数种类默认表，多行参数撑满整行
 * @param props 参数 props
 * @returns 参数片段
 */
export const BlockParam = memo(function BlockParam(props: IBlockParamProps): ReactElement {
  const filling = isFillingParam(props.param);
  const width = resolveControlWidth(readParamWidth(props.param), props.param.kind);
  const className = filling ? 'eevent-block-param eevent-param-fill' : 'eevent-block-param';

  return (
    <span className={className} data-test-id={`event-block-param-${props.path}-${props.paramIndex}`}>
      <span className="eevent-param-control" style={{ width: filling ? '100%' : width }}>
        {renderParamControl(props)}
      </span>
    </span>
  );
});
