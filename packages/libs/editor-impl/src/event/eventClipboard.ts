import { cloneEventBlockSubtree } from './model';
import { IEventBlockNode } from './types';

// 同页面内存剪贴板：只保存复制出来的子树，绝不读写系统剪贴板（D-15）。
// 实例由 createEventPanelType 在闭包里创建一次、传给同类型的每个面板实例，因此可跨事件 / 跨面板；
// 它是函数作用域里的对象，不是模块级可变绑定，满足 coreModuleState 门禁。

export interface IEventClipboard {
  /**
   * 深拷贝一组子树写入剪贴板，覆盖旧内容；复制不跑整树规范化
   * @param nodes 要复制的子树根节点
   */
  copy(nodes: readonly IEventBlockNode[]): void;

  /**
   * 取出剪贴板内容并清空
   * @returns 之前复制的内容；剪贴板为空时为 null
   */
  take(): readonly IEventBlockNode[] | null;

  /**
   * 判断剪贴板是否为空
   * @returns 没有可粘贴内容时为 true
   */
  isEmpty(): boolean;
}

export class EventClipboard implements IEventClipboard {
  /** 当前剪贴板内容；取出后清空 */
  private blocks: readonly IEventBlockNode[] | null = null;

  copy(nodes: readonly IEventBlockNode[]): void {
    this.blocks = nodes.map((node): IEventBlockNode => cloneEventBlockSubtree(node));
  }

  take(): readonly IEventBlockNode[] | null {
    const blocks = this.blocks;

    this.blocks = null;

    return blocks;
  }

  isEmpty(): boolean {
    return this.blocks === null || this.blocks.length === 0;
  }
}
