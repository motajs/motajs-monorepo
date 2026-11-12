import { CSSProperties, ReactElement, RefObject, useEffect, useRef, useState } from 'react';
import { vi } from 'vitest';

// Monaco 封装库的测试替身：只渲染一个容器与一个文本输入框，全部状态留在实例里。
// 本模块不加载真 Monaco，也不写任何 data-test-id —— code-editor / code-editor-input
// 由代码面板在挂载回调里写到这里的 DOM 节点，保证每个面板内只有一个来源。

export interface IFakeDisposable {
  /** 释放订阅 */
  dispose(): void;
}

export interface IFakeModelDescriptor {
  /** 模型标识 */
  readonly id: string;

  /** 模型初始文本 */
  readonly value: string;

  /** Monaco 语言 id */
  readonly language?: string;

  /** 模型地址 */
  readonly uri?: string;
}

export class FakeMonacoModel {
  /** 当前文本 */
  private value: string;

  /** 当前语言 id */
  private readonly language: string;

  /** 是否已被释放 */
  private disposed: boolean = false;

  /** 内容变化监听集合 */
  private readonly listeners: Set<() => void> = new Set();

  /** 模型地址 */
  readonly uri: string;

  constructor(descriptor: IFakeModelDescriptor) {
    this.value = descriptor.value;
    this.language = descriptor.language ?? 'plaintext';
    this.uri = descriptor.uri ?? `inmemory://fake/${encodeURIComponent(descriptor.id)}`;
  }

  /**
   * 取模型当前文本
   * @returns 当前文本
   */
  getValue(): string {
    return this.value;
  }

  /**
   * 替换模型文本并通知内容变化监听
   * @param next 新文本
   */
  setValue(next: string): void {
    this.value = next;

    for (const listener of [...this.listeners]) listener();
  }

  /**
   * 判断模型是否已释放
   * @returns 已释放时为 true
   */
  isDisposed(): boolean {
    return this.disposed;
  }

  /**
   * 取模型语言 id
   * @returns 语言 id
   */
  getLanguageId(): string {
    return this.language;
  }

  /**
   * 订阅模型内容变化
   * @param listener 内容变化回调
   * @returns 可释放的订阅句柄
   */
  onDidChangeContent(listener: () => void): IFakeDisposable {
    this.listeners.add(listener);

    return {
      dispose: (): void => {
        this.listeners.delete(listener);
      },
    };
  }

  /**
   * 取模型文本长度
   * @returns 字符数
   */
  getValueLength(): number {
    return this.value.length;
  }

  /**
   * 按字符偏移取行列
   * @param offset 字符偏移
   * @returns 行号与列号
   */
  getPositionAt(offset: number): { readonly lineNumber: number; readonly column: number } {
    const before = this.value.slice(0, offset);
    const lines = before.split('\n');

    return { lineNumber: lines.length, column: lines[lines.length - 1].length + 1 };
  }

  /** 释放模型并清空订阅 */
  dispose(): void {
    this.disposed = true;
    this.listeners.clear();
  }
}

export class MonacoModelScope {
  /** 模型标识到模型实例的映射 */
  private readonly models: Map<string, FakeMonacoModel> = new Map();

  /**
   * 取或造一个模型：同标识复用未释放的模型，文本不同才覆盖
   * @param descriptor 模型描述
   * @returns 复用的或新建的模型
   */
  get(descriptor: IFakeModelDescriptor): FakeMonacoModel {
    const current = this.models.get(descriptor.id);

    if (current !== undefined && !current.isDisposed()) {
      if (current.getValue() !== descriptor.value) current.setValue(descriptor.value);

      return current;
    }

    const model = new FakeMonacoModel(descriptor);

    this.models.set(descriptor.id, model);
    return model;
  }

  /** 释放全部模型 */
  dispose(): void {
    for (const model of this.models.values()) model.dispose();

    this.models.clear();
  }
}

interface IFakeEditorAction {
  /** 执行动作 */
  run(): void;
}

/** 替身记录的选区区间形状：与 Monaco 的 IRange 同形，全部为 1 起始的行列号 */
export interface IFakeEditorRange {
  /** 选区起始行号 */
  readonly startLineNumber: number;

  /** 选区起始列号 */
  readonly startColumn: number;

  /** 选区结束行号 */
  readonly endLineNumber: number;

  /** 选区结束列号 */
  readonly endColumn: number;
}

class FakeMonacoEditor {
  /** 编辑器容器节点 */
  private readonly container: RefObject<HTMLDivElement | null>;

  /** 当前模型的只读引用来源 */
  private readonly currentModel: RefObject<FakeMonacoModel | undefined>;

  /** 内容变化监听集合 */
  private readonly listeners: Set<() => void> = new Set();

  /** revealRangeInCenter 被调用的次数 */
  private revealedCount: number = 0;

  constructor(container: RefObject<HTMLDivElement | null>, currentModel: RefObject<FakeMonacoModel | undefined>) {
    this.container = container;
    this.currentModel = currentModel;
  }

  /**
   * 取编辑器容器 DOM 节点
   * @returns 容器节点；尚未挂载时为 null
   */
  getDomNode(): HTMLDivElement | null {
    return this.container.current;
  }

  /**
   * 取编辑器当前模型
   * @returns 当前模型；没有模型时为 undefined
   */
  getModel(): FakeMonacoModel | undefined {
    return this.currentModel.current;
  }

  /**
   * 订阅编辑器内容变化
   * @param listener 内容变化回调
   * @returns 可释放的订阅句柄
   */
  onDidChangeModelContent(listener: () => void): IFakeDisposable {
    this.listeners.add(listener);

    return {
      dispose: (): void => {
        this.listeners.delete(listener);
      },
    };
  }

  /** 手动触发一次内容变化通知 */
  emitContentChange(): void {
    for (const listener of [...this.listeners]) listener();
  }

  /**
   * 取编辑器动作
   * @returns 动作；替身不提供任何动作
   */
  getAction(): IFakeEditorAction | undefined {
    return undefined;
  }

  /**
   * 注册编辑器命令
   * @returns 可释放的句柄
   */
  addCommand(): IFakeDisposable {
    return { dispose: (): void => {} };
  }

  /** 更新编辑器选项（替身无视觉效果） */
  updateOptions(): void {}

  /**
   * 记录一次选区设置，并把最近一次区间镜像到容器节点
   * @param range 要选中的区间
   */
  setSelection(range: IFakeEditorRange): void {
    this.container.current?.setAttribute('data-fake-selection', JSON.stringify(range));
  }

  /** 记录一次「滚动到可见」并递增镜像到容器节点的调用次数 */
  revealRangeInCenter(): void {
    this.revealedCount += 1;

    this.container.current?.setAttribute('data-fake-revealed', String(this.revealedCount));
  }

  /** 聚焦编辑器并把焦点标记镜像到容器节点 */
  focus(): void {
    this.container.current?.setAttribute('data-fake-focused', 'true');
  }

  /** 释放编辑器并清空监听 */
  dispose(): void {
    this.listeners.clear();
  }
}

export interface IFakeMonacoEditorProps {
  /** 要显示的模型 */
  readonly model?: FakeMonacoModel;

  /** 编辑器选项 */
  readonly options?: Record<string, unknown>;

  /** 容器样式 */
  readonly style?: CSSProperties;

  /** 容器类名 */
  readonly className?: string;

  /**
   * 编辑器挂载回调
   * @param editor 挂载完成的编辑器实例
   * @param monacoModule 本替身模块对象
   * @returns 可选的清理函数
   */
  onMount?(editor: FakeMonacoEditor, monacoModule?: unknown): void | (() => void);

  /**
   * 编辑器实例变化回调
   * @param editor 当前编辑器实例；卸载时为 undefined
   */
  getEditorInstance?(editor?: FakeMonacoEditor): void;
}

export function MonacoEditor(props: IFakeMonacoEditorProps): ReactElement {
  const containerRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<FakeMonacoModel | undefined>(undefined);
  const editorRef = useRef<FakeMonacoEditor | undefined>(undefined);
  const onMountRef = useRef(props.onMount);
  const getEditorInstanceRef = useRef(props.getEditorInstance);
  const [, refresh] = useState(0);

  modelRef.current = props.model;
  onMountRef.current = props.onMount;
  getEditorInstanceRef.current = props.getEditorInstance;

  if (editorRef.current === undefined) editorRef.current = new FakeMonacoEditor(containerRef, modelRef);

  useEffect(() => {
    const editor = editorRef.current;

    if (editor === undefined) return;

    const cleanup = onMountRef.current?.(editor, monaco);

    getEditorInstanceRef.current?.(editor);

    return (): void => {
      if (typeof cleanup === 'function') cleanup();

      getEditorInstanceRef.current?.(undefined);
    };
  }, []);

  return (
    <div className={props.className} style={props.style} ref={containerRef}>
      <textarea
        value={props.model?.getValue() ?? ''}
        onChange={(event): void => {
          props.model?.setValue(event.target.value);
          editorRef.current?.emitContentChange();
          refresh((tick) => tick + 1);
        }}
      />
    </div>
  );
}

export interface IFakeWorkerDiagnostic {
  /** 诊断起始偏移 */
  readonly start: number;

  /** 诊断长度 */
  readonly length: number;

  /** 诊断文案，可能是字符串或分段链 */
  readonly messageText: unknown;
}

interface IFakeLanguageWorker {
  /** 返回预置的语法诊断 */
  getSyntacticDiagnostics(uri: string): Promise<readonly IFakeWorkerDiagnostic[]>;

  /** 记录调用并抛错，保证面板从不请求语义诊断 */
  getSemanticDiagnostics(uri: string): Promise<readonly IFakeWorkerDiagnostic[]>;
}

/** 假 worker 工厂：忽略传入的 uri，直接给出同一份 worker */
type FakeWorkerFactory = (uri?: unknown) => Promise<IFakeLanguageWorker>;

export class FakeWorkerController {
  /** 任意模型都会返回的语法诊断 */
  private diagnostics: readonly IFakeWorkerDiagnostic[] = [];

  /** 是否让 worker 创建抛错 */
  private failing: boolean = false;

  /** 挂起开关：非空时 worker 创建会等它解决 */
  private gate?: Promise<void>;

  /** 打开挂起开关的回调 */
  private openGate?: () => void;

  /** 语义诊断被请求的次数 */
  semanticCalls: number = 0;

  /**
   * 预置任意模型都会返回的语法诊断
   * @param diagnostics 诊断列表
   */
  setDiagnostics(diagnostics: readonly IFakeWorkerDiagnostic[]): void {
    this.diagnostics = diagnostics;
  }

  /** 让后续 worker 创建抛错 */
  fail(): void {
    this.failing = true;
  }

  /** 挂起后续 worker 创建，直到 release 被调用 */
  hold(): void {
    this.gate = new Promise<void>((resolve): void => {
      this.openGate = resolve;
    });
  }

  /** 释放被挂起的 worker 创建 */
  release(): void {
    this.openGate?.();
    this.gate = undefined;
    this.openGate = undefined;
  }

  /** 复位全部预置与计数 */
  reset(): void {
    this.diagnostics = [];
    this.failing = false;
    this.gate = undefined;
    this.openGate = undefined;
    this.semanticCalls = 0;
  }

  readonly createWorker = async (): Promise<FakeWorkerFactory> => {
    const gate = this.gate;

    if (gate !== undefined) await gate;
    if (this.failing) throw new Error('fake worker: failed');

    return async (): Promise<IFakeLanguageWorker> => ({
      getSyntacticDiagnostics: async (): Promise<readonly IFakeWorkerDiagnostic[]> => this.diagnostics,
      getSemanticDiagnostics: async (): Promise<readonly IFakeWorkerDiagnostic[]> => {
        this.semanticCalls += 1;
        throw new Error('fake worker: semantic diagnostics must not be requested');
      },
    });
  };
}

export const fakeWorker = new FakeWorkerController();

export const monaco = Object.freeze({
  editor: Object.freeze({ setModelMarkers: vi.fn() }),
  MarkerSeverity: Object.freeze({ Error: 8 }),
  typescript: Object.freeze({
    getTypeScriptWorker: vi.fn((): Promise<FakeWorkerFactory> => fakeWorker.createWorker()),
    getJavaScriptWorker: vi.fn((): Promise<FakeWorkerFactory> => fakeWorker.createWorker()),
    typescriptDefaults: Object.freeze({ setDiagnosticsOptions: vi.fn() }),
  }),
});

export const jsonDefaults = Object.freeze({
  diagnosticsOptions: Object.freeze({}),
  setDiagnosticsOptions: vi.fn(),
});

/** 主题切换替身：只记录调用参数，不触碰真实 Monaco */
export const setMonacoTheme = vi.fn();

/**
 * 格式化替身：永远成功
 * @returns 恒为 true
 */
export async function formatMonacoDocument(): Promise<boolean> {
  return true;
}
