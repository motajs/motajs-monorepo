import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createCodePanelType } from '../codePanelType';
import { CodePanelTheme, ICodeEditorCapabilities } from '../types';
import { createCodeHarness, FakeFileSystem } from './fixtures';
import { setMonacoTheme } from './fakeMonaco';

// 主题只经宿主能力注入：本文件钉住「缺省浅色 / 显式深色 / 只应用一次」三条行为。
// 断言只看替身 setMonacoTheme 的调用参数，既不依赖真实 Monaco，也不去猜封装库实现。

vi.mock('@motajs/react-monaco-editor', () => import('./fakeMonaco'));

/**
 * 装配一个已注册代码面板类型的外壳
 * @param capabilities 宿主注入的代码面板能力
 * @returns 已初始化的编辑器核心
 */
async function createHarness(capabilities: ICodeEditorCapabilities) {
  const core = await createCodeHarness(new FakeFileSystem());

  core.shellSystem.registerPanelType(createCodePanelType(capabilities));
  return core;
}

describe('代码面板主题', () => {
  // 每例之间复位替身调用记录，避免上一例的 setMonacoTheme 调用串进下一例
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // 宿主不传 theme 等价于 Light：初始化时以 'light' 应用一次，修掉「浅色外壳 + 深色编辑器」
  it('缺省按浅色应用一次', async () => {
    const core = await createHarness({});

    await core.shellSystem.createPanelInstance('code');

    expect(setMonacoTheme).toHaveBeenCalledTimes(1);
    expect(setMonacoTheme).toHaveBeenCalledWith('light');
  });

  // 宿主显式注入 Dark 时以 'dark' 应用
  it('显式深色时按深色应用', async () => {
    const core = await createHarness({ theme: CodePanelTheme.Dark });

    await core.shellSystem.createPanelInstance('code');

    expect(setMonacoTheme).toHaveBeenCalledTimes(1);
    expect(setMonacoTheme).toHaveBeenCalledWith('dark');
  });

  // 同一实例重复 initialize 不重复改写全局主题（初始化自带一次性短路）
  it('同一面板实例只应用一次', async () => {
    const core = await createHarness({});
    const panel = (await core.shellSystem.createPanelInstance('code'))!;

    await panel.initialize();

    expect(setMonacoTheme).toHaveBeenCalledTimes(1);
    expect(setMonacoTheme).toHaveBeenCalledWith('light');
  });
});
