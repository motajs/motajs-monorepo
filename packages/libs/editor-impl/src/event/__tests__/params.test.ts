import { describe, expect, it } from 'vitest';
import { isTextParam, TextParam } from '../params';
import { BlockParamKind, IEventBlockParam } from '../types';

describe('参数类构造与默认值', () => {
  // TextParam 的 kind / mutable / text / textColor 与类型守卫收窄
  it('TextParam 保留文字、默认无颜色，且可被 isTextParam 收窄', () => {
    const param: IEventBlockParam = new TextParam('说明文字');

    expect(param.kind).toBe(BlockParamKind.Text);
    expect(param.mutable).toBe(false);
    expect(isTextParam(param)).toBe(true);

    if (!isTextParam(param)) throw new Error('isTextParam 未收窄');

    expect(param.text).toBe('说明文字');
    expect(param.textColor).toBeUndefined();
  });
});
