import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { EditorCore, IEditorPanel, IEditorPanelFactoryParam } from '@motajs/editor-core';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deriveSchemaPath, tablePanelType, TableExternalEditor, TablePanel } from '..';
import { CapabilityProvider, ICodeFragmentOpenRequest, ICodePanelOpener, ITableEditorCapabilities } from '../../react';
import { createTableHarness, FakeFileSystem } from './fixtures';

configure({ testIdAttribute: 'data-test-id' });

// 每个用例结束后卸载已挂载的组件，避免 DOM 在用例之间累积
afterEach(() => {
  cleanup();
});

// 数据文件路径（`xxx.json`）
function tableDataPath(name: string): string {
  return `${name}.json`;
}

// schema 文件路径（按 `xxx.schema.json` 约定推导）
function tableSchemaPath(name: string): string {
  return deriveSchemaPath(tableDataPath(name));
}

// 在空白标签页打开表格面板并返回其实例
async function openPanel(system: EditorCore): Promise<TablePanel> {
  const created: TablePanel[] = [];

  system.shellSystem.registerPanelType({
    id: tablePanelType.id,
    name: tablePanelType.name,
    icon: tablePanelType.icon,
    create: (param: IEditorPanelFactoryParam): IEditorPanel => {
      const panel = new TablePanel(param);
      created.push(panel);
      return panel;
    },
  });

  const tabId = system.shellSystem.listTabs()[0].id;

  await system.shellSystem.openPanelInTab(tabId, tablePanelType.id);

  return created[0];
}

// 以文本预置一张表的数据与 schema
function seed(fs: FakeFileSystem, name: string, data: unknown, schema: unknown): void {
  fs.seed(tableDataPath(name), JSON.stringify(data));
  fs.seed(tableSchemaPath(name), JSON.stringify(schema));
}

// 把面板目标指向数据表，并等待一次切入刷新完成
async function setTarget(panel: TablePanel, name: string): Promise<void> {
  panel.setTable({ dataPath: tableDataPath(name) });
  await panel.onSwitchIn();
}

// 读取目标表的当前数据内容（面板以文本写回，读取后解析）
async function readData(system: EditorCore, name: string): Promise<unknown> {
  const text = await system.resourceSystem.readContent(tableDataPath(name));

  if (typeof text !== 'string') return undefined;

  return JSON.parse(text);
}

/**
 * 把面板内存中的未落盘改动写回资源（手动保存模型）
 * @param panel 表格面板实例
 */
async function savePanel(panel: TablePanel): Promise<void> {
  await panel.save();
}

// 用能力 Provider 包裹外壳渲染根，注入假能力包（缺省时由 Provider 补齐默认弹窗打开器）
function renderWithCapabilities(system: EditorCore, capabilities: ITableEditorCapabilities): ReturnType<typeof render> {
  return render(
    createElement(CapabilityProvider, {
      capabilities,
      children: createElement(system.shellSystem.render()),
    }),
  );
}

// 点击工具栏「更多」触发按钮展开下拉（编辑 Schema / 在代码编辑器中打开收在此下拉内）
async function openToolbarMenu(): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByTestId('table-more'));
  });
}

// 点击某字段操作列中指定文案的按钮，并等待一次分发完成
async function clickAction(field: string, name: string): Promise<void> {
  const cell = screen.getByTestId(`table-edit-${field}`);

  await act(async () => {
    fireEvent.click(within(cell).getByRole('button', { name }));
  });
}

// 连点两次某字段行，构成一次双击
async function doubleClickRow(field: string): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByTestId(`table-row-${field}`));
    fireEvent.click(screen.getByTestId(`table-row-${field}`));
  });
}

/**
 * 造一个只捕获打开请求的注入源打开器
 * @returns 打开器本身，以及它收到的全部请求
 */
function createCodePanelOpener(): { readonly opener: ICodePanelOpener; readonly requests: ICodeFragmentOpenRequest[] } {
  const requests: ICodeFragmentOpenRequest[] = [];
  const opener: ICodePanelOpener = {
    open: (request): void => {
      requests.push(request);
    },
    openRange: vi.fn(),
  };

  return { opener, requests };
}

describe('操作列显示规则', () => {
  // 「编辑」仅在字段声明 `x-editor` 时显示，其余字段不显示编辑动作
  it('「编辑」仅在声明 x-editor 的字段显示', async () => {
    const fs = new FakeFileSystem();

    seed(
      fs,
      't',
      { script: 'a', plain: 'b' },
      {
        type: 'object',
        properties: {
          script: { type: 'string', 'x-editor': TableExternalEditor.Code },
          plain: { type: 'string' },
        },
      },
    );
    const system = await createTableHarness(fs);
    const panel = await openPanel(system);

    await setTarget(panel, 't');
    renderWithCapabilities(system, {});

    expect(within(screen.getByTestId('table-edit-script')).getByRole('button', { name: '编辑' })).not.toBeNull();
    expect(within(screen.getByTestId('table-edit-plain')).queryByRole('button', { name: '编辑' })).toBeNull();
  });

  // `x-editor: MultiSelect` 显示「多选框编辑」并打开通用多选弹窗，结果经统一路径写回
  it('「多选框编辑」打开多选弹窗并写回选中 id', async () => {
    const fs = new FakeFileSystem();

    seed(
      fs,
      't',
      { tags: ['a'] },
      {
        type: 'object',
        properties: {
          tags: { type: 'array', items: { enum: ['a', 'b'] }, 'x-editor': TableExternalEditor.MultiSelect },
        },
      },
    );
    const system = await createTableHarness(fs);
    const panel = await openPanel(system);

    await setTarget(panel, 't');

    const multiSelect = { open: vi.fn(async () => ({ ids: ['a', 'b'] })) };

    renderWithCapabilities(system, { multiSelect });

    await clickAction('tags', '多选框编辑');
    await savePanel(panel);

    expect(multiSelect.open).toHaveBeenCalledTimes(1);
    expect(await readData(system, 't')).toEqual({ tags: ['a', 'b'] });
  });

  // 只读字段显示「复制」，点击经注入的剪贴板能力复制当前值文本
  it('只读字段的「复制」经注入能力复制值文本', async () => {
    const fs = new FakeFileSystem();

    seed(fs, 't', { note: 'text' }, { type: 'object', properties: { note: { type: 'string', readOnly: true } } });
    const system = await createTableHarness(fs);
    const panel = await openPanel(system);

    await setTarget(panel, 't');

    const copy = { copyText: vi.fn(async (): Promise<void> => {}) };

    renderWithCapabilities(system, { copy });

    await clickAction('note', '复制');

    expect(copy.copyText).toHaveBeenCalledWith('text');
  });
});

describe('外部编辑器分发', () => {
  // `x-editor: Material` 的「编辑」分发到多选弹窗（而非代码面板），选中结果写回
  it('material 字段分发到多选弹窗而非代码面板', async () => {
    const fs = new FakeFileSystem();

    seed(
      fs,
      't',
      { pic: [] },
      { type: 'object', properties: { pic: { type: 'array', 'x-editor': TableExternalEditor.Material } } },
    );
    const system = await createTableHarness(fs);
    const panel = await openPanel(system);

    await setTarget(panel, 't');

    const multiSelect = { open: vi.fn(async () => ({ ids: ['a'] })) };
    const codePanel = { open: vi.fn(), openRange: vi.fn() };

    renderWithCapabilities(system, { multiSelect, codePanel });

    await clickAction('pic', '编辑');
    await savePanel(panel);

    expect(multiSelect.open).toHaveBeenCalledTimes(1);
    expect(codePanel.open).not.toHaveBeenCalled();
    expect(await readData(system, 't')).toEqual({ pic: ['a'] });
  });

  // `x-editor: Code` 的「编辑」打开注入源面板，保存文本经校验后可撤销路径写回
  it('code 字段打开注入源面板并经可撤销路径提交', async () => {
    const fs = new FakeFileSystem();

    seed(
      fs,
      't',
      { script: 'old' },
      { type: 'object', properties: { script: { type: 'string', 'x-editor': TableExternalEditor.Code } } },
    );
    const system = await createTableHarness(fs);
    const panel = await openPanel(system);

    await setTarget(panel, 't');

    const { opener, requests } = createCodePanelOpener();

    renderWithCapabilities(system, { codePanel: opener });

    await clickAction('script', '编辑');

    expect(requests).toHaveLength(1);
    expect(requests[0]).toEqual({
      title: 'script',
      content: 'old',
      onSave: expect.any(Function),
      onCancel: expect.any(Function),
    });

    await act(async () => {
      await requests[0].onSave!('new');
    });
    await savePanel(panel);

    expect(await readData(system, 't')).toEqual({ script: 'new' });

    await system.undoSystem.undo();
    await savePanel(panel);
    expect(await readData(system, 't')).toEqual({ script: 'old' });
  });

  // 用户取消时回传 undefined，字段值与资源都不变、不出现行内拒绝
  it('取消字段编辑时字段值不变', async () => {
    const fs = new FakeFileSystem();

    seed(
      fs,
      't',
      { script: 'old' },
      { type: 'object', properties: { script: { type: 'string', 'x-editor': TableExternalEditor.Code } } },
    );
    const system = await createTableHarness(fs);
    const panel = await openPanel(system);

    await setTarget(panel, 't');

    const { opener, requests } = createCodePanelOpener();

    renderWithCapabilities(system, { codePanel: opener });

    await clickAction('script', '编辑');

    await act(async () => {
      requests[0].onCancel!();
    });

    expect(screen.queryByTestId('table-error-script')).toBeNull();

    await savePanel(panel);
    expect(await readData(system, 't')).toEqual({ script: 'old' });
  });

  // 双击行与「编辑」按钮走同一条分发：双击代码字段同样打开注入源面板
  it('双击代码字段同样打开面板', async () => {
    const fs = new FakeFileSystem();

    seed(
      fs,
      't',
      { script: 'old' },
      { type: 'object', properties: { script: { type: 'string', 'x-editor': TableExternalEditor.Code } } },
    );
    const system = await createTableHarness(fs);
    const panel = await openPanel(system);

    await setTarget(panel, 't');

    const codePanel = { open: vi.fn(), openRange: vi.fn() };

    renderWithCapabilities(system, { codePanel });

    await doubleClickRow('script');

    expect(codePanel.open).toHaveBeenCalledTimes(1);
  });

  // 能力缺失时「编辑」按钮禁用并在 title 中给出中文提示
  it('能力缺失时「编辑」禁用并提示', async () => {
    const fs = new FakeFileSystem();

    seed(
      fs,
      't',
      { script: 'old' },
      { type: 'object', properties: { script: { type: 'string', 'x-editor': TableExternalEditor.Code } } },
    );
    const system = await createTableHarness(fs);
    const panel = await openPanel(system);

    await setTarget(panel, 't');
    renderWithCapabilities(system, {});

    const button = within(screen.getByTestId('table-edit-script')).getByRole('button', { name: '编辑' });

    expect(button.hasAttribute('disabled')).toBe(true);
    expect(button.getAttribute('title')).toBe('未注入代码编辑器能力');
  });

  // 只读字段缺少剪贴板能力时「复制」禁用并提示
  it('剪贴板能力缺失时「复制」禁用并提示', async () => {
    const fs = new FakeFileSystem();

    seed(fs, 't', { note: 'text' }, { type: 'object', properties: { note: { type: 'string', readOnly: true } } });
    const system = await createTableHarness(fs);
    const panel = await openPanel(system);

    await setTarget(panel, 't');
    renderWithCapabilities(system, {});

    const button = within(screen.getByTestId('table-edit-note')).getByRole('button', { name: '复制' });

    expect(button.hasAttribute('disabled')).toBe(true);
    expect(button.getAttribute('title')).toBe('未注入剪贴板能力');
  });

  // D-22 的「在代码编辑器中打开」与字段级代码编辑复用同一个注入源打开器
  it('整份文件打开与字段级代码编辑共用同一个注入源打开器', async () => {
    const fs = new FakeFileSystem();

    seed(
      fs,
      't',
      { script: 'old' },
      { type: 'object', properties: { script: { type: 'string', 'x-editor': TableExternalEditor.Code } } },
    );
    const system = await createTableHarness(fs);
    const panel = await openPanel(system);

    await setTarget(panel, 't');

    const { opener, requests } = createCodePanelOpener();

    renderWithCapabilities(system, { codePanel: opener });

    await openToolbarMenu();

    await act(async () => {
      fireEvent.click(screen.getByTestId('table-open-code'));
    });
    await clickAction('script', '编辑');

    await act(async () => {
      requests[1].onCancel!();
    });

    expect(requests).toHaveLength(2);
    expect(requests[0].title).toBe(tableDataPath('t'));
    expect(requests[0].language).toBe('json');
    expect(requests[0].extension).toBe('jsonc');
    expect(requests[1].title).toBe('script');
    expect(requests[1].language).toBeUndefined();
    expect(requests[1].extension).toBeUndefined();
  });
});

describe('表格工具栏的注入源代码面板', () => {
  // 打开请求携带数据路径、序列化内容，语言为 json、扩展名为 jsonc
  it('打开请求携带数据路径、序列化内容与 json / jsonc', async () => {
    const fs = new FakeFileSystem();

    seed(
      fs,
      't',
      { script: 'old' },
      { type: 'object', properties: { script: { type: 'string', 'x-editor': TableExternalEditor.Code } } },
    );
    const system = await createTableHarness(fs);
    const panel = await openPanel(system);

    await setTarget(panel, 't');

    const { opener, requests } = createCodePanelOpener();

    await panel.openCurrentViewInCodeEditor(opener);

    expect(requests).toHaveLength(1);
    expect(requests[0].title).toBe(tableDataPath('t'));
    expect(requests[0].content).toBe(JSON.stringify({ script: 'old' }, null, 2));
    expect(requests[0].language).toBe('json');
    expect(requests[0].extension).toBe('jsonc');
  });

  // 保存合法文本后写回资源、表格显示未保存，撤销一次即回到旧数据
  it('保存合法文本后写回、标记未保存并可撤销', async () => {
    const fs = new FakeFileSystem();

    seed(
      fs,
      't',
      { script: 'old' },
      { type: 'object', properties: { script: { type: 'string', 'x-editor': TableExternalEditor.Code } } },
    );
    const system = await createTableHarness(fs);
    const panel = await openPanel(system);

    await setTarget(panel, 't');
    renderWithCapabilities(system, {});

    const { opener, requests } = createCodePanelOpener();

    await panel.openCurrentViewInCodeEditor(opener);

    await act(async () => {
      await requests[0].onSave!('{\n  "script": "new"\n}');
    });

    expect(screen.getByTestId('table-unsaved')).not.toBeNull();

    await savePanel(panel);
    expect(await readData(system, 't')).toEqual({ script: 'new' });

    expect(await system.undoSystem.undo()).toBe(true);
    await savePanel(panel);
    expect(await readData(system, 't')).toEqual({ script: 'old' });
  });

  // 保存非法文本时 Promise 拒绝，资源不变，且不留下任何撤销记录
  it('保存非法文本时拒绝且不写回、不登记撤销', async () => {
    const fs = new FakeFileSystem();

    seed(
      fs,
      't',
      { script: 'old' },
      { type: 'object', properties: { script: { type: 'string', 'x-editor': TableExternalEditor.Code } } },
    );
    const system = await createTableHarness(fs);
    const panel = await openPanel(system);

    await setTarget(panel, 't');

    const { opener, requests } = createCodePanelOpener();

    await panel.openCurrentViewInCodeEditor(opener);

    await expect(requests[0].onSave!('{not json')).rejects.toThrow('内容不是合法的 JSON');

    expect(await system.undoSystem.undo()).toBe(false);

    await savePanel(panel);
    expect(await readData(system, 't')).toEqual({ script: 'old' });
  });

  // 保存前本栏已换成另一张表：按数据路径找不到原栏时拒绝，绝不写到别的表
  it('保存前本栏已换表时拒绝写回且不动其它表', async () => {
    const fs = new FakeFileSystem();
    const schema = { type: 'object', properties: { script: { type: 'string' } } };

    seed(fs, 't', { script: 'old' }, schema);
    seed(fs, 'other', { script: 'other' }, schema);

    const system = await createTableHarness(fs);
    const panel = await openPanel(system);

    await setTarget(panel, 't');

    const { opener, requests } = createCodePanelOpener();

    await panel.openCurrentViewInCodeEditor(opener);
    await setTarget(panel, 'other');

    await expect(requests[0].onSave!('{\n  "script": "new"\n}')).rejects.toThrow('表格已关闭');

    await savePanel(panel);
    expect(await readData(system, 't')).toEqual({ script: 'old' });
    expect(await readData(system, 'other')).toEqual({ script: 'other' });
  });

  // 未注入 codePanel 时「在代码编辑器中打开」菜单项禁用
  it('未注入 codePanel 时工具栏菜单项禁用', async () => {
    const fs = new FakeFileSystem();

    seed(fs, 't', { script: 'old' }, { type: 'object', properties: { script: { type: 'string' } } });
    const system = await createTableHarness(fs);
    const panel = await openPanel(system);

    await setTarget(panel, 't');
    renderWithCapabilities(system, {});

    await openToolbarMenu();

    const item = screen.getByTestId('table-open-code').closest('[role="menuitem"]');

    expect(item?.getAttribute('aria-disabled')).toBe('true');
  });
});
