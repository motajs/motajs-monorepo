import { describe, expect, it } from 'vitest';
import eventCss from '../event.css?inline';
import {
  EVENT_ACTIVITY_BAR_WIDTH,
  EVENT_INDENT_STEP,
  EVENT_PALETTE_GROUP_FONT_SIZE,
  EVENT_PALETTE_GROUP_HEIGHT,
  EVENT_SIDEBAR_WIDTH,
  EVENT_SLOT_MIN_HEIGHT,
  EVENT_TYPE_CELL_MIN_WIDTH,
} from '../constants';

// 事件编辑器视觉契约：jsdom 不做布局，块矩形、类型格、缩进、分隔线这些「具体数字」只能靠读 CSS 源码钉死。
// 断言里的数字全部来自 constants.ts，CSS 与常量一旦不同步，用例就变红。

/**
 * 从事件样式源码里截出「选择器本身」那条规则的声明体。
 * 只有选择器之后紧跟 `{` 才算命中：`.eevent-block` 因此不会读到 `.eevent-block-head {`、
 * `.eevent-block-type {`、`.eevent-block:hover {`、`.eevent-block[aria-selected='true'] {`
 * 这些更长选择器的规则体——它们都以 `.eevent-block` 开头，是最常见的误读来源。
 * @param selector 完整选择器文本（含伪类与属性选择器）
 * @returns 规则体文本（不含花括号）；找不到时为空串
 */
function readRuleBody(selector: string): string {
  let from = 0;

  while (from < eventCss.length) {
    const index = eventCss.indexOf(selector, from);

    if (index === -1) return '';

    let cursor = index + selector.length;

    while (cursor < eventCss.length && /\s/.test(eventCss[cursor])) cursor++;

    if (eventCss[cursor] === '{') {
      let depth = 0;

      for (let scan = cursor; scan < eventCss.length; scan++) {
        if (eventCss[scan] === '{') depth++;
        else if (eventCss[scan] === '}') {
          depth--;

          if (depth === 0) return eventCss.slice(cursor + 1, scan);
        }
      }

      return '';
    }

    from = index + 1;
  }

  return '';
}

describe('事件编辑器视觉契约', () => {
  // 类型格最小宽度取常量，不再散落 96 字面量
  it('.eevent-block-type 的最小宽度等于 EVENT_TYPE_CELL_MIN_WIDTH', () => {
    expect(readRuleBody('.eevent-block-type')).toMatch(new RegExp(`min-width:\\s*${EVENT_TYPE_CELL_MIN_WIDTH}px`));
  });

  // 表头是「手柄 + 类型格 + 参数格 + 尾部操作」四列 grid，类型格与参数格都拉伸到同一行高
  it('.eevent-block-head 是可拉伸的多列 grid', () => {
    const body = readRuleBody('.eevent-block-head');

    expect(body).toMatch(/grid-template-columns:\s*max-content\s+max-content\s+minmax\(0,\s*1fr\)\s+max-content/);
    expect(body).toContain('align-items: stretch');
    expect(readRuleBody('.eevent-block-leading')).toContain('display: flex');
    expect(readRuleBody('.eevent-block-tail')).toContain('display: flex');
  });

  // 内容区横向内边距 8px：顶层块与插入线的左边界同一个原点
  it('.eevent-tree 的内容区内边距为 8px 8px', () => {
    expect(readRuleBody('.eevent-tree')).toMatch(/padding:\s*8px 8px/);
  });

  // 子块缩进量等于拖拽吸附步长
  it('.eevent-block-body 的缩进等于 EVENT_INDENT_STEP', () => {
    expect(readRuleBody('.eevent-block-body')).toMatch(new RegExp(`margin-left:\\s*${EVENT_INDENT_STEP}px`));
  });

  // 子块区只负责左竖线与缩进，横向分隔线由每个子块自己的 border-top 提供
  it('.eevent-block-body 不画横向分隔线', () => {
    expect(readRuleBody('.eevent-block-body')).not.toContain('border-top');
  });

  // 块矩形：有 border-top、无圆角、无定位上下文（精确命中 `.eevent-block {`，不误读 `.eevent-block-head {` 等）
  it('.eevent-block 有横向分隔线、无圆角、无相对定位', () => {
    const body = readRuleBody('.eevent-block');

    expect(body).toContain('border-top');
    expect(body).not.toContain('border-radius');
    expect(body).not.toContain('position: relative');
  });

  // 插入行高度取常量，并靠自身 border-top 画上方分隔线
  it('.eevent-slot 的高度等于 EVENT_SLOT_MIN_HEIGHT 且有 border-top', () => {
    const body = readRuleBody('.eevent-slot');

    expect(body).toMatch(new RegExp(`min-height:\\s*${EVENT_SLOT_MIN_HEIGHT}px`));
    expect(body).toContain('border-top');
  });

  // 同一个块的多行参数之间没有横线
  it('.eevent-block-param-row 不画横向分隔线', () => {
    expect(readRuleBody('.eevent-block-param-row')).not.toContain('border-top');
  });

  // 新变量族真的在用：`var(--eevent-` 至少出现 12 次
  it('event.css 里 var(--eevent- 出现次数不少于 12', () => {
    expect(eventCss.split('var(--eevent-').length - 1).toBeGreaterThanOrEqual(12);
  });

  // 面板主行 `.eevent-body` 与子块区 `.eevent-block-body` 两个类名共存、互不覆盖
  it('event.css 同时保留面板主行与子块区两条规则', () => {
    expect(eventCss).toContain('.eevent-body {');
    expect(eventCss).toContain('.eevent-block-body {');
  });

  // 选中高亮没随类名从 .eevent-block-row 改成 .eevent-block 而丢失
  it('选中的块仍有左侧竖条与表头底色', () => {
    expect(readRuleBody(".eevent-block[aria-selected='true']")).toContain('box-shadow');
    expect(readRuleBody(".eevent-block[aria-selected='true'] > .eevent-block-head")).toContain('background');
  });

  // hover 与键盘聚焦两态同样已迁移到 .eevent-block
  it('hover 与键盘聚焦两态已迁移到 .eevent-block', () => {
    expect(eventCss).toContain('.eevent-block:hover');
    expect(eventCss).toContain('.eevent-block:focus-visible');
  });

  // 弹层锚点不再 display:none，而是参与布局的零宽可见元素（UAT 第 5 条的根因）
  it('弹层锚点参与布局而不是 display:none', () => {
    expect(readRuleBody('.eevent-code-anchor')).toContain('display: inline-block');
    expect(readRuleBody('.eevent-search-anchor')).toContain('display: inline-block');
    expect(/\.eevent-code-anchor\s*\{[^}]*display:\s*none/.test(eventCss)).toBe(false);
    expect(/\.eevent-search-anchor\s*\{[^}]*display:\s*none/.test(eventCss)).toBe(false);
  });

  // `.eevent-block-param` 只定义一次，避免后一条规则悄悄覆盖前一条
  it('.eevent-block-param 只有一条规则且为 inline-flex', () => {
    const ruleCount = eventCss.split('\n').filter((line): boolean => line.startsWith('.eevent-block-param {')).length;

    expect(ruleCount).toBe(1);
    expect(readRuleBody('.eevent-block-param')).toContain('display: inline-flex');
  });

  // 参数输入框与失效态样式落地，颜色只走变量链
  it('参数输入框与失效态样式落地且颜色走变量', () => {
    const input = readRuleBody('.eevent-param-input');
    const invalid = readRuleBody(".eevent-param-input[data-invalid='true']");

    expect(input).toContain('width: 100%');
    expect(input).toContain('var(--');
    expect(invalid).toContain('border-color');
    expect(invalid).toContain('var(--');
  });

  // 无裸色值：任何含 #hex 的声明行都必须写成 var(…, #hex)
  it('没有直接写在声明里的裸色值', () => {
    const bareHexLines = eventCss
      .split('\n')
      .filter((line): boolean => /^\s*[a-z-]+\s*:\s*[^;]*#[0-9a-fA-F]{3,8}/.test(line))
      .filter((line): boolean => !line.includes('var('));

    expect(bareHexLines).toEqual([]);
  });

  // 侧栏视图区宽度取常量：CSS 变量兜底值必须与 EVENT_SIDEBAR_WIDTH 同值
  it('.eevent-sidebar-view 的宽度来自 EVENT_SIDEBAR_WIDTH', () => {
    expect(readRuleBody('.eevent-sidebar-view')).toMatch(
      new RegExp(`width:\\s*var\\(--eevent-sidebar-width,\\s*${EVENT_SIDEBAR_WIDTH}px\\)`),
    );
  });

  // 活动栏宽度取常量：CSS 变量兜底值必须与 EVENT_ACTIVITY_BAR_WIDTH 同值
  it('.eevent-activity-bar 的宽度来自 EVENT_ACTIVITY_BAR_WIDTH', () => {
    expect(readRuleBody('.eevent-activity-bar')).toMatch(
      new RegExp(`width:\\s*var\\(--eevent-activity-bar-width,\\s*${EVENT_ACTIVITY_BAR_WIDTH}px\\)`),
    );
  });

  // 单侧栏外壳不再写死固定宽度，宽度只由视图区那条规则决定
  it('.eevent-sidebar 不写死宽度与最小 / 最大宽度', () => {
    const body = readRuleBody('.eevent-sidebar');

    expect(body).not.toMatch(/width:\s*220px/);
    expect(body).not.toContain('min-width');
    expect(body).not.toContain('max-width');
  });

  // 视图区是手柄的定位上下文：绝对定位的手柄必须贴在这一列里，而不是跑到面板外
  it('.eevent-sidebar-view 是手柄的定位上下文且宽度仍取常量', () => {
    const body = readRuleBody('.eevent-sidebar-view');

    expect(body).toContain('position: relative');
    expect(body).toMatch(new RegExp(`width:\\s*var\\(--eevent-sidebar-width,\\s*${EVENT_SIDEBAR_WIDTH}px\\)`));
  });

  // 拖宽手柄：命中热区是手柄本体 8px（整块在 overflow: hidden 之内，不会被裁成一半），
  // 可见的 4px 分隔条由伪元素画出来；断言的是生效尺寸，而不是只锁一个可能被裁掉的伪元素意图
  it('.eevent-sidebar-resize 的命中热区是本体 8px、可见条 4px', () => {
    const handle = readRuleBody('.eevent-sidebar-resize');
    const bar = readRuleBody('.eevent-sidebar-resize::before');

    expect(handle).toContain('position: absolute');
    expect(handle).toContain('cursor: col-resize');
    expect(handle).toMatch(/width:\s*8px/);
    expect(handle).toContain('background: transparent');
    expect(bar).toMatch(/width:\s*4px/);
    expect(bar).toContain('var(--eevent-separator');
  });

  // R-13 / G-06.1-24：手柄不再可聚焦，焦点环规则随之退役；有人加回去就变红
  it('退役的手柄焦点环零残留', () => {
    expect(eventCss).not.toContain('eevent-sidebar-resize:focus-visible');
  });

  // 行内值槽格：与参数格同一条左竖线，且可收缩不撑破参数区
  it('.eevent-block-value-cell 有左竖线且可收缩', () => {
    const body = readRuleBody('.eevent-block-value-cell');

    expect(body).toContain('border-left');
    expect(body).toContain('min-width: 0');
  });

  // 流水线里的参数行与续接参数容器都不画横向分隔线
  it('参数行与续接参数容器都不画横向分隔线', () => {
    expect(readRuleBody('.eevent-block-param-row')).not.toContain('border-top');
    expect(readRuleBody('.eevent-block-flow > .eevent-block-params')).not.toContain('border-top');
  });

  // D-08 的另一半：续接参数行与子块一起缩进，缩进量同样取 EVENT_INDENT_STEP
  it('.eevent-block-flow > .eevent-block-params 的缩进等于 EVENT_INDENT_STEP', () => {
    expect(readRuleBody('.eevent-block-flow > .eevent-block-params')).toMatch(
      new RegExp(`margin-left:\\s*${EVENT_INDENT_STEP}px`),
    );
  });

  // D-08 回归锁：24px 子块缩进仍在，且没有任何含 .eevent-block-body 的规则把它清零
  it('.eevent-block-body 的 24px 缩进不会被任何规则清零', () => {
    expect(readRuleBody('.eevent-block-body')).toMatch(new RegExp(`margin-left:\\s*${EVENT_INDENT_STEP}px`));

    const bodyRules = eventCss.split('}').filter((rule): boolean => rule.includes('.eevent-block-body'));

    expect(bodyRules.filter((rule): boolean => /margin-left:\s*0(?![.\d])/.test(rule))).toEqual([]);
  });

  // D-02 的结构前提：参数容器与子块区永远不出现在同一个选择器里
  it('没有任何选择器同时包含参数容器与子块区', () => {
    expect(/\.eevent-block-params[^{]*\.eevent-block-body/.test(eventCss)).toBe(false);
    expect(/\.eevent-block-body[^{]*\.eevent-block-params/.test(eventCss)).toBe(false);
  });

  // 分组标题字号与行高取常量：CSS 变量兜底值必须与常量同值
  it('.eevent-palette-group-label 的字号与行高来自常量', () => {
    const body = readRuleBody('.eevent-palette-group-label');

    expect(body).toMatch(
      new RegExp(`font-size:\\s*var\\(--eevent-palette-group-font-size,\\s*${EVENT_PALETTE_GROUP_FONT_SIZE}px\\)`),
    );
    expect(body).toMatch(
      new RegExp(`height:\\s*var\\(--eevent-palette-group-height,\\s*${EVENT_PALETTE_GROUP_HEIGHT}px\\)`),
    );
    expect(body).not.toContain('opacity');
  });

  // 分类整块有底色：分组容器与五套分类类都只读 --eevent-palette-cat-* 变量
  it('.eevent-palette-group 的底色来自分类底色变量', () => {
    const body = readRuleBody('.eevent-palette-group');

    expect(body).toContain('background');
    expect(body).toContain('var(--eevent-palette-cat-');
  });

  // 分组之间同时有 16px 间距与一条分隔线
  it('相邻分组之间是 16px 间距加 border-top', () => {
    const body = readRuleBody('.eevent-palette-group + .eevent-palette-group');

    expect(body).toMatch(/margin-top:\s*16px/);
    expect(body).toContain('border-top');
  });

  // 五个分类类各写两级底色：主体较浅 -bg、标题行较深 -head
  it('五个分类底色类各提供主体与标题行两档颜色', () => {
    for (const key of ['flow', 'data', 'call', 'comment', 'default']) {
      expect(readRuleBody(`.eevent-palette-group-${key}`)).toContain(`var(--eevent-palette-cat-${key}-bg`);
      expect(readRuleBody(`.eevent-palette-group-${key} > .eevent-palette-group-label`)).toContain(
        `var(--eevent-palette-cat-${key}-head`,
      );
    }
  });

  // 积木项是普通指针；分组标题用正文深色而不是继承色
  it('.eevent-palette-item 用 pointer 且分组标题是正文深色', () => {
    expect(readRuleBody('.eevent-palette-item')).toContain('cursor: pointer');
    expect(readRuleBody('.eevent-palette-group-label')).toContain('color: var(--editor-fg');
  });

  // 参数标签是正文深色：不再降透明度，也不再退回弱化灰
  it('.eevent-param-label 用正文深色且没有半透明', () => {
    const body = readRuleBody('.eevent-param-label');

    expect(body).not.toContain('opacity');
    expect(body).toContain('var(--editor-fg');
  });

  // `.eevent-param-label` 只定义一次，避免后一条规则悄悄覆盖前一条
  it('.eevent-param-label 只有一条规则', () => {
    const ruleCount = eventCss.split('\n').filter((line): boolean => line.startsWith('.eevent-param-label {')).length;

    expect(ruleCount).toBe(1);
  });

  // 值槽标签不换行也不参与收缩：中文标签不会被按字拆成两行
  it('.eevent-value-label 不换行且不收缩', () => {
    const body = readRuleBody('.eevent-value-label');

    expect(body).toMatch(/white-space:\s*nowrap/);
    expect(body).toMatch(/flex:\s*0 0 auto/);
  });

  // 只读输入框用普通箭头光标，不再显示可点击手势
  it('.eevent-param-input[readonly] 用普通箭头光标', () => {
    const body = readRuleBody('.eevent-param-input[readonly]');

    expect(body).toMatch(/cursor:\s*auto/);
    expect(body).not.toMatch(/cursor:\s*pointer/);
  });

  // 块自身不再有内边距：纵向留白搬到参数行，带子块的块不会被整块上下撑开
  it('.eevent-block 没有内边距、仍有分隔线且无圆角', () => {
    const body = readRuleBody('.eevent-block');

    expect(body).not.toContain('padding');
    expect(body).toContain('border-top');
    expect(body).not.toContain('border-radius');
  });

  // 上下 4px 落在参数行上：表头那条 grid 行随之变高，类型格靠 stretch 铺满整条表头
  it('.eevent-block-param-row 有上下 4px 内边距，表头保持可拉伸', () => {
    const row = readRuleBody('.eevent-block-param-row');

    expect(row).toMatch(/padding:\s*4px 0/);
    expect(row).toMatch(/min-height:\s*24px/);
    expect(row).not.toContain('border-top');
    expect(readRuleBody('.eevent-block-head')).toContain('align-items: stretch');
  });

  // 退役的 .eevent-value-brace 零残留：花括号 span 与它那条规则必须一起消失
  it('退役的 .eevent-value-brace 零残留', () => {
    expect(eventCss).not.toContain('eevent-value-brace');
  });

  // 退役的六个装饰色片类名在新样式里零残留：任何一个回来都会点名失败
  it('退役的装饰色片类名零残留', () => {
    for (const retired of [
      '.eevent-chip',
      '.eevent-chip-text',
      '.eevent-chip-code',
      '.eevent-chip-code-tag',
      '.eevent-chip-point',
      '.eevent-chip-asset',
    ]) {
      expect(eventCss).not.toContain(retired);
    }
  });

  // 参数级横向分隔线是独立元素，绝不改成 .eevent-block-body 的 border-top
  it('.eevent-param-row-break 是参数级横向分隔线', () => {
    const body = readRuleBody('.eevent-param-row-break');

    expect(body).toContain('border-top');
    expect(body).toMatch(/height:\s*0/);
    expect(readRuleBody('.eevent-block-body')).not.toContain('border-top');
  });

  // 竖向分隔线只作用于本行
  it('.eevent-param-divider 是行内竖向分隔线', () => {
    const body = readRuleBody('.eevent-param-divider');

    expect(body).toContain('border-left');
    expect(body).toMatch(/min-height:\s*16px/);
  });

  // 多行参数撑满整行并在超出最高行数后内部滚动
  it('.eevent-param-input-multi 撑满整行且内部滚动', () => {
    const body = readRuleBody('.eevent-param-input-multi');

    expect(body).toMatch(/width:\s*100%/);
    expect(body).toContain('overflow-y: auto');
    expect(readRuleBody('.eevent-param-input-scroll')).toContain('overflow-y: auto');
  });

  // 参数级样式类全部落地，且颜色只走变量链
  it('新增参数样式类全部落地', () => {
    for (const selector of [
      '.eevent-param-input-single',
      '.eevent-param-code-single',
      '.eevent-param-code-multi',
      '.eevent-param-checkbox',
      '.eevent-param-fill',
    ]) {
      expect(readRuleBody(selector)).not.toBe('');
    }
  });

  // D-36 / T-06.2-07：事件编辑器根容器不可选中文字
  it('.eevent-surface 让编辑器根不可选中文字', () => {
    expect(readRuleBody('.eevent-surface')).toContain('user-select: none');
  });

  // D-36 / T-06.2-07：真实输入控件用白名单类恢复可选
  it('.eevent-text-selectable 恢复输入控件可选', () => {
    expect(readRuleBody('.eevent-text-selectable')).toContain('user-select: text');
  });

  // D-31 / T-06.2-06：颜色块半边修复——容器不再用 max-width + overflow 挤压文字
  it('颜色块容器不再挤压色块与文字', () => {
    const container = readRuleBody('.eevent-param-color');

    expect(container).not.toMatch(/max-width:\s*100%/);
    expect(container).not.toContain('overflow: hidden');
    expect(readRuleBody('.eevent-param-color-text')).toContain('white-space: nowrap');
  });
});
