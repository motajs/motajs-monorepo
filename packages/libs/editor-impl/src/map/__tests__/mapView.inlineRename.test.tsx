import { cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IMapListPageProps, MapListPage } from '../components/MapListPage';
import { IMapSummary, MapPanelStatus } from '../types';

configure({ testIdAttribute: 'data-test-id' });

// 内联改名测试：双击 / 铅笔进入，Enter 与失焦提交、Esc 取消；
// 空名与重名保持编辑态并在行内显示 12px 错误；同一时刻只允许一行编辑。

/** 默认的两张地图清单 */
const SUMMARIES: readonly IMapSummary[] = [
  { id: 'm1', title: '地图一' },
  { id: 'm2', title: '地图二' },
];

/**
 * 造一份地图页 props，可按用例覆盖个别字段
 * @param overrides 覆盖的 props
 * @returns 地图页 props
 */
function createProps(overrides: Partial<IMapListPageProps> = {}): IMapListPageProps {
  return {
    status: MapPanelStatus.Ready,
    summaries: SUMMARIES,
    missingIds: [],
    currentMapId: 'm1',
    canCreateMap: true,
    canRename: true,
    canReorder: true,
    canDelete: true,
    onCreate: vi.fn(),
    onSelectMap: vi.fn(),
    onRenameMap: vi.fn(() => null),
    onReorderMaps: vi.fn(),
    onRequestDelete: vi.fn(),
    onRetryList: vi.fn(),
    ...overrides,
  };
}

/**
 * 双击某行标题进入编辑态并取到输入框
 * @param mapId 目标地图标识
 * @returns 输入框元素
 */
async function openRenameInput(mapId: string): Promise<HTMLInputElement> {
  fireEvent.doubleClick(screen.getByTestId(`map-list-title-${mapId}`));

  const input = screen.getByTestId<HTMLInputElement>('map-list-rename-input');

  await waitFor(() => expect(input.ownerDocument.activeElement).toBe(input));

  return input;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('内联改名', () => {
  // 双击标题进入编辑：输入框出现、值是当前名、焦点在输入框
  it('双击标题进入编辑并预选当前名', async () => {
    render(<MapListPage {...createProps()} />);

    const input = await openRenameInput('m1');

    expect(input.value).toBe('地图一');
    expect(screen.getAllByTestId('map-list-rename-input')).toHaveLength(1);
  });

  // Enter 提交成功：输入框消失、收到新名、焦点回到该行标题按钮
  it('Enter 提交成功且焦点回到标题按钮', async () => {
    const onRenameMap = vi.fn(() => null);

    render(<MapListPage {...createProps({ onRenameMap })} />);

    const input = await openRenameInput('m1');

    fireEvent.change(input, { target: { value: '新名字' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onRenameMap).toHaveBeenCalledWith('m1', '新名字');
    expect(screen.queryByTestId('map-list-rename-input')).toBeNull();
    await waitFor(() => expect(input.ownerDocument.activeElement).toBe(screen.getByTestId('map-list-title-m1')));
  });

  // Esc 取消：不提交、退出编辑态、焦点回到标题按钮
  it('Esc 取消不提交且焦点回到标题按钮', async () => {
    const onRenameMap = vi.fn(() => null);

    render(<MapListPage {...createProps({ onRenameMap })} />);

    const input = await openRenameInput('m1');

    fireEvent.change(input, { target: { value: '改成别的' } });
    fireEvent.keyDown(input, { key: 'Escape' });

    expect(onRenameMap).not.toHaveBeenCalled();
    expect(screen.queryByTestId('map-list-rename-input')).toBeNull();
    await waitFor(() => expect(input.ownerDocument.activeElement).toBe(screen.getByTestId('map-list-title-m1')));
  });

  // 空名：行内错误、保持编辑态、不提交
  it('空名显示行内错误并保持编辑态', async () => {
    const onRenameMap = vi.fn(() => null);

    render(<MapListPage {...createProps({ onRenameMap })} />);

    const input = await openRenameInput('m1');

    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onRenameMap).not.toHaveBeenCalled();
    expect(screen.getByTestId('map-list-rename-error').textContent).toBe('请输入地图名称。');
    expect(screen.getByTestId('map-list-rename-input')).not.toBeNull();
  });

  // 重名：面板返回错误文案 → 行内错误、保持编辑态
  it('重名显示行内错误并保持编辑态', async () => {
    const onRenameMap = vi.fn(() => '名称已存在。');

    render(<MapListPage {...createProps({ onRenameMap })} />);

    const input = await openRenameInput('m1');

    fireEvent.change(input, { target: { value: '地图二' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onRenameMap).toHaveBeenCalledWith('m1', '地图二');
    expect(screen.getByTestId('map-list-rename-error').textContent).toBe('名称已存在。');
    expect(screen.getByTestId('map-list-rename-input')).not.toBeNull();
  });

  // 失焦：与 Enter 同一条提交逻辑
  it('失焦提交成功', async () => {
    const onRenameMap = vi.fn(() => null);

    render(<MapListPage {...createProps({ onRenameMap })} />);

    const input = await openRenameInput('m1');

    fireEvent.change(input, { target: { value: '失焦改名' } });
    fireEvent.blur(input);

    expect(onRenameMap).toHaveBeenCalledWith('m1', '失焦改名');
    expect(screen.queryByTestId('map-list-rename-input')).toBeNull();
  });

  // 当前行非法时点另一行铅笔：editingId 不切走、错误仍在、只剩下一个输入框
  it('当前行非法时点另一行不切换编辑行', async () => {
    const onRenameMap = vi.fn(() => null);

    render(<MapListPage {...createProps({ onRenameMap })} />);

    const input = await openRenameInput('m1');

    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);

    expect(screen.getByTestId('map-list-rename-error')).not.toBeNull();

    fireEvent.click(screen.getByTestId('map-list-rename-m2'));

    expect(screen.getAllByTestId('map-list-rename-input')).toHaveLength(1);
    expect(screen.getByTestId('map-list-rename-error').textContent).toBe('请输入地图名称。');
    expect(screen.getByTestId<HTMLInputElement>('map-list-rename-input').value).toBe('');
  });

  // 编辑态输入框带布局类；错误块带错误类并独占行尾，换行只服务它
  it('改名输入框与错误块保持行内结构', async () => {
    render(<MapListPage {...createProps()} />);

    const input = await openRenameInput('m1');

    expect(input.classList.contains('emap-map-list-edit')).toBe(true);

    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    const error = screen.getByTestId('map-list-rename-error');

    expect(error.classList.contains('emap-map-list-error')).toBe(true);
    expect(error.parentElement?.lastElementChild).toBe(error);
  });
});
