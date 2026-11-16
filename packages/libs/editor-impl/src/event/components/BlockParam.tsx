import { Checkbox, Input, InputNumber, Select } from 'antd';
import { ReactElement, useRef, useState } from 'react';
import { BlockParamKind, IBlockParamProps, IEventMeta } from '../types';
import { BlockCodePopover } from './BlockCodePopover';

// 参数控件：按 BlockParamKind 的十个成员穷尽分派，所有提交都只走 onChange 一条出口。
// 组件不直接改节点；数字非有限值、能力缺失都在此优雅降级，用户文本一律走 React 文本节点。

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

/** 代码芯片的入参 */
interface ICodeChipProps {
  /** 当前文本 */
  readonly text: string;
  /** 确认前的文本解析；缺省时把文本原样交回 */
  readonly parse?: (text: string) => IJsonParamParseResult;
  /** 确认后交回参数值 */
  readonly onChange: IBlockParamProps['onChange'];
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
 * 布尔参数：复选框，勾选 / 取消即提交一次
 * @param props 参数 props
 * @returns 复选框控件
 */
function BoolParam(props: IBlockParamProps): ReactElement {
  return <Checkbox checked={Boolean(props.value)} onChange={(event): void => props.onChange(event.target.checked)} />;
}

/**
 * 枚举参数：当前项小按钮 + 受控下拉，选中即提交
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
      style={{ minWidth: 96 }}
      onOpenChange={setOpen}
      onChange={(value: string): void => {
        setOpen(false);
        props.onChange(value);
      }}
    />
  );
}

/**
 * 数字参数：窄输入框，失焦 / Enter 提交，Escape 还原；非有限值标红且不写模型
 * @param props 参数 props
 * @returns 数字输入框
 */
function NumberParam(props: IBlockParamProps): ReactElement {
  const initial = isFiniteNumber(props.value) ? props.value : null;
  const [draft, setDraft] = useState<number | null>(initial);
  const [invalid, setInvalid] = useState(
    !isFiniteNumber(props.value) && props.value !== undefined && props.value !== null,
  );

  // 只有有限数字才提交；清空或非有限值保持输入并标红
  const commit = (): void => {
    if (draft === null || !Number.isFinite(draft)) {
      setInvalid(true);
      return;
    }

    setInvalid(false);
    props.onChange(draft);
  };

  return (
    <InputNumber
      size="small"
      status={invalid ? 'error' : undefined}
      style={{ width: 64 }}
      changeOnBlur={false}
      value={draft}
      onChange={(next): void => {
        setDraft(next);
        if (next !== null) setInvalid(!Number.isFinite(next));
      }}
      onBlur={commit}
      onPressEnter={commit}
      onKeyDown={(event): void => {
        if (event.key !== 'Escape') return;

        setDraft(initial);
        setInvalid(false);
      }}
    />
  );
}

/**
 * 短文本参数：只读 chip，单击变输入框；失焦 / Enter 提交，Escape 取消
 * @param props 参数 props
 * @returns 短文本芯片或输入框
 */
function TextParam(props: IBlockParamProps): ReactElement {
  const text = toDisplayText(props.value);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  const cancelled = useRef(false);

  // 提交草稿：Escape 已经把 cancelled 置位时不写模型
  const commit = (): void => {
    if (cancelled.current) {
      cancelled.current = false;
      return;
    }

    setEditing(false);
    props.onChange(draft);
  };

  if (!editing) {
    return (
      <button
        type="button"
        className="eevent-chip eevent-chip-text"
        title={text}
        style={{ maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
        onClick={(): void => {
          cancelled.current = false;
          setDraft(text);
          setEditing(true);
        }}
      >
        {text}
      </button>
    );
  }

  return (
    <Input
      size="small"
      autoFocus
      value={draft}
      style={{ width: 160 }}
      onChange={(event): void => setDraft(event.target.value)}
      onBlur={commit}
      onPressEnter={commit}
      onKeyDown={(event): void => {
        if (event.key !== 'Escape') return;

        cancelled.current = true;
        setDraft(text);
        setEditing(false);
      }}
    />
  );
}

/**
 * 代码 / JSON 参数的共享芯片与弹层：芯片显示首行，空文本显示「空代码」
 * @param props 参数 props 与当前文本
 * @returns 代码芯片与手写 JS 弹层
 */
function CodeChip(props: ICodeChipProps): ReactElement {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const head = firstLine(props.text);

  // 确认弹层文本：带解析器时先解析，失败只记错误并保持弹层打开
  const confirm = (text: string): void => {
    if (props.parse === undefined) {
      setError('');
      setOpen(false);
      props.onChange(text);
      return;
    }

    const result = props.parse(text);
    if (!result.ok) {
      setError(result.error);
      return;
    }

    setError('');
    setOpen(false);
    props.onChange(result.value);
  };

  return (
    <>
      <button
        type="button"
        className="eevent-chip eevent-chip-code"
        title={props.text}
        style={{
          maxWidth: 160,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          fontFamily: 'monospace',
        }}
        onClick={(): void => {
          setError('');
          setOpen(true);
        }}
      >
        {head === '' ? '空代码' : head}
      </button>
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
 * 代码参数：等宽芯片 + 手写 JS 弹层，只保存原文
 * @param props 参数 props
 * @returns 代码芯片
 */
function CodeParam(props: IBlockParamProps): ReactElement {
  return <CodeChip text={toDisplayText(props.value)} onChange={props.onChange} />;
}

/**
 * JSON 参数：与代码参数同款芯片，对象值按格式化 JSON 往返
 * @param props 参数 props
 * @returns JSON 芯片
 */
function JsonParam(props: IBlockParamProps): ReactElement {
  return <CodeChip text={toJsonDisplayText(props.value)} parse={parseJsonParamText} onChange={props.onChange} />;
}

/**
 * 坐标参数：`(x, y)` 芯片 + 准星按钮；能力缺失时按钮禁用
 * @param props 参数 props
 * @returns 坐标芯片与选点按钮
 */
function PointParam(props: IBlockParamProps): ReactElement {
  const point = isPointValue(props.value) ? props.value : null;
  const label = point === null ? '(未设置)' : `(${point.x}, ${point.y})`;

  return (
    <>
      <span className="eevent-chip eevent-chip-point" title={label}>
        {label}
      </span>
      <button
        type="button"
        className="eevent-icon-button"
        aria-label="选择坐标"
        title={props.onPickPoint === undefined ? '宿主未提供选点能力。' : undefined}
        disabled={props.onPickPoint === undefined}
        onClick={(): void => props.onPickPoint?.(props.path, props.param.id)}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 1v3M8 12v3M1 8h3M12 8h3" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </button>
    </>
  );
}

/**
 * 素材参数：素材芯片 + 图片按钮；能力缺失时按钮禁用
 * @param props 参数 props
 * @returns 素材芯片与选择按钮
 */
function AssetParam(props: IBlockParamProps): ReactElement {
  const text = toDisplayText(props.value);

  return (
    <>
      <span className="eevent-chip eevent-chip-asset" title={text}>
        {text}
      </span>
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
    return <Select size="small" disabled placeholder="没有可插入的事件。" />;
  }

  return (
    <Select
      size="small"
      showSearch
      optionFilterProp="label"
      style={{ minWidth: 120 }}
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
    return <Select mode="multiple" size="small" disabled placeholder="没有可插入的事件。" />;
  }

  return (
    <Select
      mode="multiple"
      size="small"
      showSearch
      optionFilterProp="label"
      style={{ minWidth: 120 }}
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
      return <TextParam {...props} />;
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
    default: {
      const exhaustive: never = props.param.kind;
      return <span>{String(exhaustive)}</span>;
    }
  }
}

/**
 * 一个参数的标签与控件；参数标签缺失时显示原始 key
 * @param props 参数 props
 * @returns 参数行片段
 */
export function BlockParam(props: IBlockParamProps): ReactElement {
  return (
    <span
      className="eevent-block-param"
      data-test-id={`event-block-param-${props.path}-${props.param.id}`}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
    >
      {props.param.label === undefined ? (
        <span className="eevent-param-key" style={{ fontFamily: 'monospace', fontSize: 12 }}>
          {props.param.id}
        </span>
      ) : (
        <span className="eevent-param-label" style={{ fontSize: 12, opacity: 0.65 }}>
          {props.param.label}
        </span>
      )}
      {renderParamControl(props)}
    </span>
  );
}
