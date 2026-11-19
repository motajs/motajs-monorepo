import { Checkbox, ColorPicker, Segmented, Select } from 'antd';
import { ReactElement, useEffect, useRef, useState } from 'react';
import { EVENT_PARAM_DEFAULT_WIDTH, EVENT_PARAM_WIDTH_MAX, EVENT_PARAM_WIDTH_MIN } from '../constants';
import {
  BlockParamKind,
  EventColorFormat,
  IBlockParamProps,
  IEventBlockParamOption,
  IEventBlockParamSchema,
  IEventMeta,
} from '../types';
import { BlockCodePopover } from './BlockCodePopover';

// 参数控件：按 BlockParamKind 的十二个成员穷尽分派，所有提交都只走 onChange 一条出口。
// 组件不直接改节点；宽度只来自常量表 / schema 配置，数字非有限值、能力缺失、异步失败都在此优雅降级。
// 标签与候选项一律走 React 文本节点；代码 / JSON / 坐标参数双击控件打开弹层或选点，界面不给双击提示。

/** 坐标参数的展示形状 */
interface IEventPointValue {
  /** 横坐标 */
  readonly x: number;
  /** 纵坐标 */
  readonly y: number;
}

/** 事件引用下拉的选项 */
interface IEventSelectOption {
  /** 写回参数的 id */
  readonly value: string;
  /** 下拉显示文案 */
  readonly label: string;
}

/** JSON 参数确认成功的解析结果 */
interface IJsonParamParseSuccess {
  /** 解析成功标记 */
  readonly ok: true;
  /** 解析后的参数值 */
  readonly value: unknown;
}

/** JSON 参数确认失败的解析结果 */
interface IJsonParamParseFailure {
  /** 解析失败标记 */
  readonly ok: false;
  /** 可读的失败原因 */
  readonly error: string;
}

/** JSON 参数确认时的解析结果 */
type IJsonParamParseResult = IJsonParamParseSuccess | IJsonParamParseFailure;

/** 文本 / 代码 / JSON 参数输入框的入参 */
interface IEditTextChipProps {
  /** 当前完整文本 */
  readonly text: string;
  /** 提交前的文本解析；缺省时把文本原样交回 */
  readonly parse?: (text: string) => IJsonParamParseResult;
  /** 提交后交回参数值 */
  readonly onChange: IBlockParamProps['onChange'];
}

/** 颜色控件的入参形状：只要求能把颜色对象写成十六进制文本 */
interface IColorValue {
  /**
   * 把颜色对象写成十六进制文本
   * @returns `#rrggbb` 形式的文本
   */
  toHexString(): string;
}

/**
 * 判断一个未知值是否为普通对象
 * @param value 待判断的值
 * @returns 是普通对象时为 true
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * 把一个参数值转成可展示文本；undefined / null 显示为空串而不是 `undefined`
 * @param value 参数值
 * @returns 展示文本
 */
function toDisplayText(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;

  return String(value);
}

/**
 * 把 JSON 参数值转成展示 / 弹层初值文本；对象按两空格缩进格式化
 * @param value 参数值
 * @returns 展示文本；undefined / null 为空串
 */
function toJsonDisplayText(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;

  return JSON.stringify(value, null, 2) ?? String(value);
}

/**
 * 解析 JSON 参数弹层文本；解析失败不抛异常
 * @param text 弹层文本
 * @returns 解析结果；空白文本按空串成功处理
 */
function parseJsonParamText(text: string): IJsonParamParseResult {
  if (text.trim() === '') return { ok: true, value: '' };

  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * 把一段文本压成单行摘要
 * @param text 原始文本
 * @returns 第一行文本；空文本为空串
 */
function firstLine(text: string): string {
  return text.split('\n')[0];
}

/**
 * 判断一个值是否为带 x / y 的坐标对象
 * @param value 待判断的值
 * @returns 是坐标对象时为 true
 */
function isPointValue(value: unknown): value is IEventPointValue {
  if (!isRecord(value)) return false;

  return typeof value.x === 'number' && typeof value.y === 'number';
}

/**
 * 判断一个值是否为有限的数字
 * @param value 待判断的值
 * @returns 是有限数字时为 true
 */
function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * 算出一个参数的控件宽度：schema 配置优先（夹在上下限之间），否则查参数种类的默认宽度表
 * @param param 参数说明书
 * @returns 控件宽度（像素）
 */
function resolveParamControlWidth(param: IEventBlockParamSchema): number {
  const width = param.width;

  if (width !== undefined && Number.isInteger(width)) {
    return Math.min(EVENT_PARAM_WIDTH_MAX, Math.max(EVENT_PARAM_WIDTH_MIN, width));
  }

  return EVENT_PARAM_DEFAULT_WIDTH[param.kind];
}

/**
 * 校验异步选项的返回形状：必须是数组且每项的 value / label 都是字符串
 * @param value 待校验的返回值
 * @returns 形状合法时为 true
 */
function isParamOptionList(value: unknown): value is readonly IEventBlockParamOption[] {
  if (!Array.isArray(value)) return false;

  return value.every(
    (item): boolean => isRecord(item) && typeof item.value === 'string' && typeof item.label === 'string',
  );
}

/**
 * 把颜色控件交回的颜色对象写成十六进制字符串，作为参数的确定写回值
 * @param color 颜色控件交回的对象
 * @returns `#rrggbb` 文本；清空时控件给出的空文本原样返回
 */
export function resolveColorParamValue(color: IColorValue): string {
  return color.toHexString();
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
 * 布尔参数：复选框，勾选 / 取消即提交一次
 * @param props 参数 props
 * @returns 复选框控件
 */
function BoolParam(props: IBlockParamProps): ReactElement {
  return <Checkbox checked={Boolean(props.value)} onChange={(event): void => props.onChange(event.target.checked)} />;
}

/**
 * 枚举参数：受控下拉，选中即提交
 * @param props 参数 props
 * @returns 枚举下拉
 */
function EnumParam(props: IBlockParamProps): ReactElement {
  const [open, setOpen] = useState(false);
  const options = (props.param.options ?? []).map((option) => ({ value: option.value, label: option.label }));
  const current = typeof props.value === 'string' ? props.value : undefined;

  return (
    <Select
      size="small"
      open={open}
      value={current}
      options={options}
      style={{ width: '100%' }}
      onOpenChange={setOpen}
      onChange={(value: string): void => {
        setOpen(false);
        props.onChange(value);
      }}
    />
  );
}

/**
 * 数字参数：常显数字输入框，失焦 / Enter 提交，Escape 还原；非有限值标红且不写模型
 * @param props 参数 props
 * @returns 数字输入框
 */
function NumberParam(props: IBlockParamProps): ReactElement {
  const initial = isFiniteNumber(props.value) ? String(props.value) : '';
  const [draft, setDraft] = useState(initial);
  const [invalid, setInvalid] = useState(
    !isFiniteNumber(props.value) && props.value !== undefined && props.value !== null,
  );
  const committed = useRef(initial);

  useEffect((): void => {
    const text = isFiniteNumber(props.value) ? String(props.value) : '';

    committed.current = text;
    setDraft(text);
    setInvalid(false);
  }, [props.value]);

  // 只有有限数字才提交；空文本与非数字都保持输入并标红
  const commit = (): void => {
    const parsed = draft.trim() === '' ? Number.NaN : Number(draft);

    if (!Number.isFinite(parsed)) {
      setInvalid(true);
      return;
    }

    setInvalid(false);
    if (draft === committed.current) return;

    committed.current = draft;
    props.onChange(parsed);
  };

  return (
    <input
      type="number"
      className="eevent-param-input"
      style={{ width: '100%' }}
      data-invalid={invalid ? 'true' : undefined}
      value={draft}
      onChange={(event): void => {
        setDraft(event.target.value);
        setInvalid(false);
      }}
      onBlur={commit}
      onKeyDown={(event): void => {
        if (event.key === 'Enter') {
          commit();
          return;
        }

        if (event.key !== 'Escape') return;

        setDraft(committed.current);
        setInvalid(false);
      }}
    />
  );
}

/**
 * 文本 / 代码 / JSON 参数的输入框与弹层：常显输入框始终可直接编辑，双击另开多行弹层
 * @param props 参数 props 与当前完整文本
 * @returns 可 inline 编辑的输入框与手写 JS 弹层
 */
function EditTextChip(props: IEditTextChipProps): ReactElement {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState(firstLine(props.text));
  const [invalid, setInvalid] = useState(false);
  const committed = useRef(props.text);

  // 外部文本变化时重新同步草稿与「上次提交的完整文本」，避免弹层写回后草稿落后一代
  useEffect((): void => {
    committed.current = props.text;
    setDraft(firstLine(props.text));
    setInvalid(false);
  }, [props.text]);

  // 把首行草稿拼回完整文本：多行值只替换第一行，其余行原样保留
  const compose = (head: string): string => {
    const rest = props.text.split('\n').slice(1);

    return rest.length === 0 ? head : `${head}\n${rest.join('\n')}`;
  };

  // 写回一份完整文本：带解析器时先解析，非法只标红不写模型；弹层与 inline 提交共用这一条出口
  const commit = (text: string): boolean => {
    const result: IJsonParamParseResult = props.parse === undefined ? { ok: true, value: text } : props.parse(text);

    if (!result.ok) {
      setInvalid(true);
      return false;
    }

    setInvalid(false);
    committed.current = text;
    setDraft(firstLine(text));
    props.onChange(result.value);
    return true;
  };

  // inline 提交：草稿只覆盖首行；拼出的文本与上次提交相同就不写模型，避免 Enter 后再失焦重复提交
  const commitDraft = (): void => {
    const text = compose(draft);

    if (text === committed.current) {
      setInvalid(false);
      return;
    }

    commit(text);
  };

  // Escape 放弃草稿：还原到上次提交的首行，不写模型
  const revertDraft = (): void => {
    setDraft(firstLine(committed.current));
    setInvalid(false);
  };

  // 弹层确认：带解析器时先解析，失败只记错误并保持弹层打开
  const confirm = (text: string): void => {
    if (props.parse !== undefined) {
      const result = props.parse(text);

      if (!result.ok) {
        setError(result.error);
        return;
      }
    }

    setError('');
    setOpen(false);
    commit(text);
  };

  // 双击打开多行弹层；单击只聚焦，不打开
  const openEditor = (): void => {
    setError('');
    setOpen(true);
  };

  return (
    <>
      <input
        type="text"
        className="eevent-param-input"
        style={{ width: '100%' }}
        title={props.text}
        value={draft}
        placeholder={draft === '' ? '空代码' : undefined}
        data-invalid={invalid ? 'true' : undefined}
        onChange={(event): void => {
          setDraft(event.target.value);
          setInvalid(false);
        }}
        onBlur={commitDraft}
        onDoubleClick={openEditor}
        onKeyDown={(event): void => {
          if (event.key === 'Enter') {
            commitDraft();
            return;
          }

          if (event.key !== 'Escape') return;

          revertDraft();
        }}
      />
      {error !== '' && (
        <span
          data-test-id="event-json-param-error"
          style={{ fontSize: 12, color: 'var(--editor-destructive, #cf1322)' }}
        >
          {`JSON 解析失败：${error}。未写入参数。`}
        </span>
      )}
      <BlockCodePopover
        open={open}
        initialText={props.text}
        onConfirm={confirm}
        onCancel={(): void => setOpen(false)}
      />
    </>
  );
}

/**
 * 代码参数：常显输入框 + 多行弹层，只保存原文
 * @param props 参数 props
 * @returns 代码参数控件
 */
function CodeParam(props: IBlockParamProps): ReactElement {
  return <EditTextChip text={toDisplayText(props.value)} onChange={props.onChange} />;
}

/**
 * JSON 参数：与代码参数同款输入框，对象值按格式化 JSON 往返，提交前必须解析成功
 * @param props 参数 props
 * @returns JSON 参数控件
 */
function JsonParam(props: IBlockParamProps): ReactElement {
  return <EditTextChip text={toJsonDisplayText(props.value)} parse={parseJsonParamText} onChange={props.onChange} />;
}

/**
 * 坐标参数：只读输入框显示 `(x, y)`，双击或 Enter / Space 打开选点；能力缺失时不动作
 * @param props 参数 props
 * @returns 坐标参数控件
 */
function PointParam(props: IBlockParamProps): ReactElement {
  const point = isPointValue(props.value) ? props.value : null;
  const label = point === null ? '(未设置)' : `(${point.x}, ${point.y})`;

  // 打开选点：未提供能力时什么也不做，界面不额外渲染按钮
  const pick = (): void => {
    props.onPickPoint?.(props.path, props.param.id);
  };

  return (
    <input
      type="text"
      readOnly
      className="eevent-param-input"
      style={{ width: '100%' }}
      title={props.onPickPoint === undefined ? '宿主未提供选点能力。' : label}
      value={label}
      onDoubleClick={pick}
      onKeyDown={(event): void => {
        if (event.key !== 'Enter' && event.key !== ' ') return;

        event.preventDefault();
        pick();
      }}
    />
  );
}

/**
 * 素材参数：只读输入框 + 图片按钮；能力缺失时按钮禁用
 * @param props 参数 props
 * @returns 素材参数控件
 */
function AssetParam(props: IBlockParamProps): ReactElement {
  const text = toDisplayText(props.value);

  return (
    <>
      <input
        type="text"
        readOnly
        className="eevent-param-input"
        style={{ flex: '1 1 auto', minWidth: 0 }}
        title={text}
        value={text}
      />
      <button
        type="button"
        className="eevent-icon-button"
        aria-label="选择素材"
        title={props.onPickAsset === undefined ? '宿主未提供素材选择能力。' : undefined}
        disabled={props.onPickAsset === undefined}
        onClick={(): void => props.onPickAsset?.(props.path, props.param.id)}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <rect x="1.5" y="2.5" width="13" height="11" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="5" cy="6" r="1.2" fill="currentColor" />
          <path d="M2 12l3.5-3.5L9 12M8 10l2-2 4 4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </button>
    </>
  );
}

/**
 * 颜色参数：颜色选择器，拖动中只更新本地预览，松手后写回十六进制字符串
 * @param props 参数 props
 * @returns 颜色参数控件
 */
function ColorParam(props: IBlockParamProps): ReactElement {
  const committed = typeof props.value === 'string' ? props.value : '';
  const [preview, setPreview] = useState(committed);
  const [format, setFormat] = useState<EventColorFormat>(EventColorFormat.Hex);

  useEffect((): void => {
    setPreview(committed);
  }, [committed]);

  // 拖动过程中只刷新预览；onChangeComplete 才提交一次，避免一次取色写满撤销栈
  const handleChange = (color: IColorValue): void => {
    setPreview(resolveColorParamValue(color));
  };

  const handleChangeComplete = (color: IColorValue): void => {
    const next = resolveColorParamValue(color);

    setPreview(next);
    if (next !== committed) props.onChange(next);
  };

  return (
    <span
      className="eevent-param-color"
      data-test-id={`event-param-color-${props.path}-${props.param.id}`}
      title={committed}
    >
      <ColorPicker
        size="small"
        allowClear
        showText
        disabledAlpha
        disabledFormat
        format={resolveColorPickerFormat(format)}
        value={preview}
        onChange={handleChange}
        onChangeComplete={handleChangeComplete}
        onClear={(): void => {
          setPreview('');
          if (committed !== '') props.onChange('');
        }}
      />
      <span
        className="eevent-param-color-format"
        data-test-id={`event-param-color-format-${props.path}-${props.param.id}`}
      >
        <Segmented
          size="small"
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
 * 多选参数：候选来自宿主注入的异步 provider；缺 provider 时禁用，加载失败时降级为空候选
 * @param props 参数 props
 * @returns 多选下拉控件
 */
function MultiSelectParam(props: IBlockParamProps): ReactElement {
  const provider = props.optionsProvider;
  const source = props.param.optionsSource;
  const unavailable = provider === undefined || source === undefined;
  const [options, setOptions] = useState<readonly IEventBlockParamOption[]>([]);
  const [failed, setFailed] = useState(false);
  const value = Array.isArray(props.value)
    ? props.value.filter((item): item is string => typeof item === 'string')
    : [];

  useEffect((): (() => void) => {
    let cancelled = false;

    if (provider === undefined || source === undefined) {
      setOptions([]);
      setFailed(false);
      return (): void => {
        cancelled = true;
      };
    }

    const run = async (): Promise<void> => {
      try {
        const result = await provider.load({
          blockType: props.blockType ?? '',
          paramId: props.param.id,
          source,
          path: props.path,
        });

        if (cancelled) return;

        if (!isParamOptionList(result)) {
          setOptions([]);
          setFailed(true);
          return;
        }

        setOptions(result);
        setFailed(false);
      } catch {
        if (cancelled) return;

        setOptions([]);
        setFailed(true);
      }
    };

    void run();

    return (): void => {
      cancelled = true;
    };
  }, [provider, source, props.blockType, props.param.id, props.path]);

  return (
    <span
      data-test-id={`event-param-multiselect-${props.path}-${props.param.id}`}
      title={unavailable ? '宿主未提供该参数的选项来源。' : failed ? '选项加载失败。' : undefined}
    >
      <Select
        mode="multiple"
        size="small"
        allowClear
        disabled={unavailable || failed}
        placeholder={failed ? '选项加载失败。' : undefined}
        style={{ width: '100%' }}
        value={value}
        options={options.map((option) => ({ value: option.value, label: option.label }))}
        onChange={(next: string[]): void => props.onChange(next)}
      />
    </span>
  );
}

/**
 * 把事件元信息转成下拉选项，只列作者事件
 * @param events 候选事件
 * @returns 下拉选项
 */
function toAuthorEventOptions(events: readonly IEventMeta[]): IEventSelectOption[] {
  return events
    .filter((event) => !event.isInternal)
    .map((event) => ({ value: event.id, label: `${event.id}（${event.trigger}）` }));
}

/**
 * 单个事件引用参数：可搜索下拉，只列作者事件；无事件时禁用
 * @param props 参数 props
 * @returns 事件下拉
 */
function EventRefParam(props: IBlockParamProps): ReactElement {
  const options = toAuthorEventOptions(props.events ?? []);

  if (options.length === 0) {
    return <Select size="small" disabled placeholder="没有可插入的事件。" style={{ width: '100%' }} />;
  }

  return (
    <Select
      size="small"
      showSearch
      optionFilterProp="label"
      style={{ width: '100%' }}
      value={typeof props.value === 'string' ? props.value : undefined}
      options={options}
      onChange={(value: string): void => props.onChange(value)}
    />
  );
}

/**
 * 事件引用列表参数：多选下拉，只列作者事件；无事件时禁用
 * @param props 参数 props
 * @returns 多选事件下拉
 */
function EventRefListParam(props: IBlockParamProps): ReactElement {
  const options = toAuthorEventOptions(props.events ?? []);
  const value = Array.isArray(props.value)
    ? props.value.filter((item): item is string => typeof item === 'string')
    : [];

  if (options.length === 0) {
    return <Select mode="multiple" size="small" disabled placeholder="没有可插入的事件。" style={{ width: '100%' }} />;
  }

  return (
    <Select
      mode="multiple"
      size="small"
      showSearch
      optionFilterProp="label"
      style={{ width: '100%' }}
      value={value}
      options={options}
      onChange={(next: string[]): void => props.onChange(next)}
    />
  );
}

/**
 * 按参数种类分派控件；switch 穷尽全部 BlockParamKind 成员，漏一支时 tsc 直接报错
 * @param props 参数 props
 * @returns 对应种类的控件
 */
function renderParamControl(props: IBlockParamProps): ReactElement {
  switch (props.param.kind) {
    case BlockParamKind.Bool:
      return <BoolParam {...props} />;
    case BlockParamKind.Enum:
      return <EnumParam {...props} />;
    case BlockParamKind.Number:
      return <NumberParam {...props} />;
    case BlockParamKind.Text:
      return <EditTextChip text={toDisplayText(props.value)} onChange={props.onChange} />;
    case BlockParamKind.Code:
      return <CodeParam {...props} />;
    case BlockParamKind.Point:
      return <PointParam {...props} />;
    case BlockParamKind.Asset:
      return <AssetParam {...props} />;
    case BlockParamKind.EventRef:
      return <EventRefParam {...props} />;
    case BlockParamKind.EventRefList:
      return <EventRefListParam {...props} />;
    case BlockParamKind.Json:
      return <JsonParam {...props} />;
    case BlockParamKind.Color:
      return <ColorParam {...props} />;
    case BlockParamKind.MultiSelect:
      return <MultiSelectParam {...props} />;
    default: {
      const exhaustive: never = props.param.kind;
      return <span>{String(exhaustive)}</span>;
    }
  }
}

/**
 * 一个参数的常显标签与定宽控件；宽度取 schema 配置或参数种类默认表
 * @param props 参数 props
 * @returns 参数行片段
 */
export function BlockParam(props: IBlockParamProps): ReactElement {
  const width = resolveParamControlWidth(props.param);

  return (
    <span className="eevent-block-param" data-test-id={`event-block-param-${props.path}-${props.param.id}`}>
      {props.param.label === undefined ? (
        <span className="eevent-param-key">{props.param.id}</span>
      ) : (
        <span className="eevent-param-label">{props.param.label}</span>
      )}
      <span className="eevent-param-control" style={{ width }}>
        {renderParamControl(props)}
      </span>
    </span>
  );
}
