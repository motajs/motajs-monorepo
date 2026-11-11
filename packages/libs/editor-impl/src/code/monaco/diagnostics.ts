import { ICodeFragmentWrapper } from '../../react/types';
import { CODE_MARKER_OWNER } from '../constants';
import { ICodeMonacoModule } from '../types';
import { clipDiagnosticsToFragment, ICodeFragmentDiagnostic, ICodeFragmentMarkerSpan } from './fragment';

// 语法诊断接线：面板自己向 TypeScript / JavaScript worker 要语法诊断，再以固定 owner 发布 marker。
// 不接触 DOM、文件系统，也不请求语义 / 建议诊断。

/** 面板持有的 Monaco 文本模型类型；从封装库的模型作用域推导，避免静态引入 Monaco */
type CodeEditorModel = ReturnType<InstanceType<ICodeMonacoModule['MonacoModelScope']>['get']>;

interface ICodeSyntaxDiagnosticsOptions {
  /** 懒加载得到的 Monaco 封装库模块 */
  readonly monaco: ICodeMonacoModule;

  /** 参与语法检查的模型；片段模式下是拼好前后缀的检查模型 */
  readonly checkModel: CodeEditorModel;

  /** 当前语言 id；只有 typescript / javascript 会请求 worker */
  readonly languageId: string;

  /** 发布 marker 的模型；缺省与检查模型相同，片段模式下是可见片段模型 */
  readonly markerModel?: CodeEditorModel;

  /** 片段两侧的包裹文本；给出时只保留落在片段范围内的诊断 */
  readonly fragmentWrapper?: ICodeFragmentWrapper;

  /** marker owner；缺省为本面板的固定 owner */
  readonly markerOwner?: string;

  /** 结果落地前的有效性判断；返回假时丢弃本次结果 */
  readonly isCurrent?: () => boolean;
}

interface ICodeWorkerDiagnostic {
  /** 诊断起始偏移 */
  readonly start?: number;

  /** 诊断长度 */
  readonly length?: number;

  /** 诊断文案，可能是字符串或分段链 */
  readonly messageText: unknown;
}

/**
 * 取诊断文案的首段
 * @param message 诊断的 messageText
 * @returns 可直接显示的文案
 */
function firstDiagnosticMessage(message: unknown): string {
  if (typeof message === 'string') return message;

  if (Array.isArray(message)) {
    const first = message[0];

    return first === undefined ? '' : firstDiagnosticMessage(first);
  }

  if (message !== null && typeof message === 'object' && 'messageText' in message) {
    return firstDiagnosticMessage(message.messageText);
  }

  return String(message);
}

/**
 * 把 worker 诊断换算成发布模型上的 marker 跨度
 * @param diagnostics worker 返回的语法诊断
 * @param checkModel 检查模型，片段模式下用来算片段长度
 * @param fragmentWrapper 片段两侧的包裹文本
 * @returns 待发布的 marker 跨度；片段模式下已裁剪到片段坐标
 */
function markerSpansOf(
  diagnostics: readonly ICodeWorkerDiagnostic[],
  checkModel: CodeEditorModel,
  fragmentWrapper: ICodeFragmentWrapper | undefined,
): ICodeFragmentMarkerSpan[] {
  const mapped: ICodeFragmentDiagnostic[] = diagnostics.map((diagnostic) => ({
    start: diagnostic.start ?? 0,
    length: diagnostic.length ?? 0,
    message: firstDiagnosticMessage(diagnostic.messageText),
  }));

  if (fragmentWrapper === undefined) {
    return mapped.map((diagnostic) => ({
      start: diagnostic.start,
      end: diagnostic.start + diagnostic.length,
      message: diagnostic.message,
    }));
  }

  const fragmentLength = Math.max(
    0,
    checkModel.getValueLength() - fragmentWrapper.prefix.length - fragmentWrapper.suffix.length,
  );

  return clipDiagnosticsToFragment(mapped, fragmentWrapper.prefix.length, fragmentLength);
}

/**
 * 取指定语言的语法诊断；非 TS / JS 语言不请求 worker
 * @param options 诊断输入
 * @returns worker 返回的语法诊断；该语言不做语法检查时为 undefined
 */
async function readSyntacticDiagnostics(
  options: ICodeSyntaxDiagnosticsOptions,
): Promise<readonly ICodeWorkerDiagnostic[] | undefined> {
  const typescript = options.monaco.monaco.typescript;

  let factory: Awaited<ReturnType<typeof typescript.getTypeScriptWorker>>;

  if (options.languageId === 'typescript') {
    factory = await typescript.getTypeScriptWorker();
  } else if (options.languageId === 'javascript') {
    factory = await typescript.getJavaScriptWorker();
  } else {
    return undefined;
  }

  const worker = await factory(options.checkModel.uri);

  return await worker.getSyntacticDiagnostics(options.checkModel.uri.toString());
}

/**
 * 清空指定 owner 在某个模型上的 marker
 * @param monaco Monaco 封装库模块
 * @param model 要清理的模型
 * @param owner marker owner
 */
function clearMarkers(monaco: ICodeMonacoModule, model: CodeEditorModel, owner: string): void {
  monaco.monaco.editor.setModelMarkers(model, owner, []);
}

/**
 * 向 worker 要一次语法诊断并以固定 owner 发布 marker
 *
 * 语言不是 typescript / javascript 时只清空本 owner 的 marker；worker 抛错或结果晚到（`isCurrent` 为假）
 * 时同样只清空 marker，绝不抛给调用方，因此编辑与保存都不受诊断失败影响。
 * @param options 诊断输入
 */
export async function publishSyntaxDiagnostics(options: ICodeSyntaxDiagnosticsOptions): Promise<void> {
  const markerModel = options.markerModel ?? options.checkModel;
  const owner = options.markerOwner ?? CODE_MARKER_OWNER;

  try {
    const diagnostics = await readSyntacticDiagnostics(options);

    if (diagnostics === undefined) {
      clearMarkers(options.monaco, markerModel, owner);
      return;
    }

    if (options.isCurrent !== undefined && !options.isCurrent()) return;

    const spans = markerSpansOf(diagnostics, options.checkModel, options.fragmentWrapper);
    const markers = spans.map((span) => {
      const start = markerModel.getPositionAt(span.start);
      const end = markerModel.getPositionAt(span.end);

      return {
        severity: options.monaco.monaco.MarkerSeverity.Error,
        message: span.message,
        startLineNumber: start.lineNumber,
        startColumn: start.column,
        endLineNumber: end.lineNumber,
        endColumn: end.column,
      };
    });

    options.monaco.monaco.editor.setModelMarkers(markerModel, owner, markers);
  } catch {
    clearMarkers(options.monaco, markerModel, owner);
  }
}
