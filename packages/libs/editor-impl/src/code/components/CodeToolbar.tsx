import { Button, Dropdown, Popover } from 'antd';
import { ReactElement } from 'react';
import { CodePanelMode, ICodeToolbarProps } from '../types';
import { CodeAppearancePopover } from './CodeAppearancePopover';

// 代码面板工具栏：保存 / 格式化 / 常用命令 / 路径或模式标记 / 未保存 / 外观。
// 六项常用命令是固定表，写成模块级 Object.freeze 以便 coreModuleState 门禁识别为不可变。

interface ICodeCommandClickInfo {
  /** 被点击菜单项的标识 */
  readonly key: string;
}

interface ICodeCommandEntry {
  /** 菜单项标识，同时是 `code-command-{key}` 的后缀 */
  readonly key: string;

  /** 菜单项文案（含快捷键提示） */
  readonly label: string;

  /** 点击后交给 Monaco 的动作标识 */
  readonly actionId: string;
}

/** 常用命令下拉的固定六项 */
const CODE_COMMANDS: readonly ICodeCommandEntry[] = Object.freeze([
  { key: 'comment', label: '注释当前行（Ctrl+/）', actionId: 'editor.action.commentLine' },
  { key: 'definition', label: '跳转到定义（Ctrl+B）', actionId: 'editor.action.revealDefinition' },
  { key: 'rename', label: '重命名符号（Ctrl+Q）', actionId: 'editor.action.rename' },
  { key: 'find', label: '查找（Ctrl+F）', actionId: 'actions.find' },
  { key: 'replace', label: '查找并替换（Ctrl+R）', actionId: 'editor.action.startFindReplaceAction' },
  { key: 'fold', label: '折叠或展开块（Ctrl+D）', actionId: 'editor.action.fold' },
]);

/**
 * 外观按钮里的齿轮图标（16×16，跟随文字颜色）
 * @returns 内联 SVG 图标
 */
function createGearIcon(): ReactElement {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="2.25" />
      <path
        d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M12.6 3.4l-1.4 1.4M4.8 11.2l-1.4 1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * 代码面板工具栏
 * @param props 工具栏的全部输入与回调
 * @returns 工具栏元素
 */
export function CodeToolbar(props: ICodeToolbarProps): ReactElement {
  const menu = {
    items: CODE_COMMANDS.map((entry) => ({
      key: entry.key,
      disabled: !props.canRunAction,
      label: <span data-test-id={`code-command-${entry.key}`}>{entry.label}</span>,
    })),
    onClick: ({ key }: ICodeCommandClickInfo): void => {
      const entry = CODE_COMMANDS.find((item) => item.key === key);

      if (entry !== undefined) props.onRunAction(entry.actionId);
    },
  };

  return (
    <div className="ecode-toolbar" data-test-id="code-toolbar">
      <Button
        type="primary"
        size="small"
        autoInsertSpace={false}
        loading={props.saving}
        disabled={!props.canSave}
        title={props.canSave ? undefined : props.saveDisabledReason}
        data-test-id="code-save"
        onClick={props.onSave}
      >
        {props.saving ? '保存中…' : '保存'}
      </Button>
      <Button
        size="small"
        autoInsertSpace={false}
        disabled={!props.canFormat}
        title={props.canFormat ? undefined : props.formatDisabledReason}
        data-test-id="code-format"
        onClick={props.onFormat}
      >
        格式化
      </Button>
      <Dropdown trigger={['click']} menu={menu}>
        <Button size="small" autoInsertSpace={false} data-test-id="code-commands">
          常用命令
          <span className="ecode-command-caret" aria-hidden="true" />
        </Button>
      </Dropdown>
      {props.mode === CodePanelMode.FileSource ? (
        <span className="ecode-path" data-test-id="code-path" title={props.path ?? ''}>
          {props.path ?? ''}
        </span>
      ) : null}
      <span className="ecode-toolbar-spacer" />
      {props.dirty ? (
        <span className="ecode-unsaved" data-test-id="code-unsaved">
          未保存
        </span>
      ) : null}
      {props.mode === CodePanelMode.FragmentSource ? (
        <span className="ecode-mode" data-test-id="code-mode">
          {props.readOnly ? '只读' : '片段编辑'}
        </span>
      ) : null}
      <Popover
        placement="bottomRight"
        trigger="click"
        content={
          <CodeAppearancePopover
            fontSize={props.fontSize}
            bold={props.bold}
            onChangeFontSize={props.onChangeFontSize}
            onChangeBold={props.onChangeBold}
          />
        }
      >
        <Button
          size="small"
          autoInsertSpace={false}
          aria-label="编辑器外观设置"
          title="编辑器外观设置"
          data-test-id="code-appearance"
        >
          {createGearIcon()}
        </Button>
      </Popover>
    </div>
  );
}
