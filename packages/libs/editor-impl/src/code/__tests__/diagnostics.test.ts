import { beforeEach, describe, expect, it, vi } from 'vitest';
import { publishSyntaxDiagnostics } from '../monaco/diagnostics';

vi.mock('@motajs/react-monaco-editor', () => import('./fakeMonaco'));

// 语法诊断纯映射测试：worker 结果 → marker 行列、片段范围裁剪、message 链、失败降级与 owner 固定。
// Monaco 模块由 fakeMonaco 替身提供，模型直接来自替身的模型作用域，因此不需要加载真 Monaco。

const monacoModule = await import('@motajs/react-monaco-editor');
const fake = await import('./fakeMonaco');

/**
 * 在替身模型作用域里造一个模型
 * @param id 模型标识
 * @param value 模型文本
 * @param language Monaco 语言 id
 * @returns 模型实例（运行时是替身模型）
 */
function createModel(id: string, value: string, language: string) {
  const scope = new monacoModule.MonacoModelScope();

  return scope.get({ id, value, language, uri: `inmemory://test/${id}` });
}

/**
 * 取最近一次 marker 发布调用的参数
 * @returns 目标模型、owner 与 marker 列表
 */
function lastMarkerCall() {
  const calls = fake.monaco.editor.setModelMarkers.mock.calls;

  return calls[calls.length - 1];
}

describe('publishSyntaxDiagnostics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fake.fakeWorker.reset();
  });

  // 没有片段范围时按字符偏移映射到行列，owner 固定为 motajs-code
  it('按字符偏移把诊断映射成 marker 行列', async () => {
    const model = createModel('item.ts', 'abc\ndef', 'typescript');

    fake.fakeWorker.setDiagnostics([{ start: 4, length: 3, messageText: 'boom' }]);

    await publishSyntaxDiagnostics({ monaco: monacoModule, checkModel: model, languageId: 'typescript' });

    const [target, owner, markers] = lastMarkerCall();

    expect(target).toBe(model);
    expect(owner).toBe('motajs-code');
    expect(markers).toEqual([
      {
        severity: 8,
        message: 'boom',
        startLineNumber: 2,
        startColumn: 1,
        endLineNumber: 2,
        endColumn: 4,
      },
    ]);
  });

  // messageText 是分段链时只取首段文案
  it('messageText 是分段链时取首段文案', async () => {
    const model = createModel('chain.ts', 'const a = 1;\n', 'typescript');

    fake.fakeWorker.setDiagnostics([
      { start: 0, length: 5, messageText: { messageText: 'chain head', category: 1, code: 1 } },
    ]);

    await publishSyntaxDiagnostics({ monaco: monacoModule, checkModel: model, languageId: 'typescript' });

    expect(lastMarkerCall()[2][0].message).toBe('chain head');
  });

  // 给出片段包裹时只保留片段内的诊断，并把坐标换算到可见片段模型
  it('片段包裹模式下裁剪片段外的诊断并映射到片段坐标', async () => {
    const checkModel = createModel('fragment-check.ts', 'const x = a b;', 'typescript');
    const visibleModel = createModel('fragment-visible.ts', 'a b', 'typescript');

    fake.fakeWorker.setDiagnostics([
      { start: 10, length: 3, messageText: 'in fragment' },
      { start: 0, length: 5, messageText: 'outside fragment' },
    ]);

    await publishSyntaxDiagnostics({
      monaco: monacoModule,
      checkModel,
      languageId: 'typescript',
      markerModel: visibleModel,
      fragmentWrapper: { prefix: 'const x = ', suffix: ';' },
    });

    const [target, owner, markers] = lastMarkerCall();

    expect(target).toBe(visibleModel);
    expect(owner).toBe('motajs-code');
    expect(markers).toEqual([
      {
        severity: 8,
        message: 'in fragment',
        startLineNumber: 1,
        startColumn: 1,
        endLineNumber: 1,
        endColumn: 4,
      },
    ]);
  });

  // json / plaintext 不请求 worker，只清空本 owner 的 marker
  it('非 TS / JS 语言不请求 worker 且清空 marker', async () => {
    const model = createModel('data.json', '{ "a": 1 }', 'json');

    await publishSyntaxDiagnostics({ monaco: monacoModule, checkModel: model, languageId: 'json' });

    expect(fake.monaco.typescript.getTypeScriptWorker).not.toHaveBeenCalled();
    expect(fake.monaco.typescript.getJavaScriptWorker).not.toHaveBeenCalled();
    expect(lastMarkerCall()[2]).toEqual([]);
  });

  // javascript 语言走 JavaScript worker
  it('javascript 语言走 JavaScript worker', async () => {
    const model = createModel('script.js', 'const a = 1;\n', 'javascript');

    await publishSyntaxDiagnostics({ monaco: monacoModule, checkModel: model, languageId: 'javascript' });

    expect(fake.monaco.typescript.getJavaScriptWorker).toHaveBeenCalledTimes(1);
    expect(fake.monaco.typescript.getTypeScriptWorker).not.toHaveBeenCalled();
    expect(fake.fakeWorker.semanticCalls).toBe(0);
  });

  // worker 抛错时清空 marker 且不把错误抛给调用方
  it('worker 抛错时清空 marker 且不抛错', async () => {
    const model = createModel('broken.ts', 'const a = ;\n', 'typescript');

    fake.fakeWorker.fail();

    await expect(
      publishSyntaxDiagnostics({ monaco: monacoModule, checkModel: model, languageId: 'typescript' }),
    ).resolves.toBeUndefined();

    expect(lastMarkerCall()[2]).toEqual([]);
  });

  // 结果晚到（isCurrent 为假）时不发布 marker
  it('isCurrent 为假时丢弃结果', async () => {
    const model = createModel('late.ts', 'const a = ;\n', 'typescript');

    fake.fakeWorker.setDiagnostics([{ start: 0, length: 5, messageText: 'late' }]);

    await publishSyntaxDiagnostics({
      monaco: monacoModule,
      checkModel: model,
      languageId: 'typescript',
      isCurrent: (): boolean => false,
    });

    expect(fake.monaco.editor.setModelMarkers).not.toHaveBeenCalled();
  });

  // 自定义 owner 只影响本面板这一次发布，不改默认值
  it('允许指定 marker owner', async () => {
    const model = createModel('owner.ts', 'const a = ;\n', 'typescript');

    fake.fakeWorker.setDiagnostics([{ start: 0, length: 5, messageText: 'owned' }]);

    await publishSyntaxDiagnostics({
      monaco: monacoModule,
      checkModel: model,
      languageId: 'typescript',
      markerOwner: 'custom-owner',
    });

    expect(lastMarkerCall()[1]).toBe('custom-owner');
  });
});
