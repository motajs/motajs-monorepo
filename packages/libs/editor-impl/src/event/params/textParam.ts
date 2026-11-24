import { BlockParamKind, ITextParam } from '../types';

export class TextParam implements ITextParam {
  /** 参数类型标签：固定文字 */
  readonly kind: BlockParamKind.Text = BlockParamKind.Text;

  /** 固定文字不占事件数据下标 */
  readonly mutable = false as const;

  /** 固定文字内容 */
  readonly text: string;

  /** 文字颜色；缺省跟随主题文字色 */
  readonly textColor?: string;

  constructor(text: string, textColor?: string) {
    this.text = text;
    this.textColor = textColor;
  }
}
