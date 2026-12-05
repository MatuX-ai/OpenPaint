import { describe, it, expect } from 'vitest';
import { sanitizeSvg } from './sanitizeSvg';

describe('sanitizeSvg', () => {
  it('保留安全的 SVG 图形与属性', () => {
    const out = sanitizeSvg(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect x="1" y="1" width="8" height="8" fill="red"/></svg>',
    );
    expect(out).toContain('<rect');
    expect(out).toContain('fill="red"');
  });

  it('移除 script / 事件处理器 / javascript URL', () => {
    const out = sanitizeSvg(
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
        '<script>alert(1)</script>' +
        '<circle cx="2" cy="2" r="1" onclick="alert(1)"/>' +
        '<use xlink:href="javascript:alert(1)"/></svg>',
    );
    expect(out).not.toContain('script');
    expect(out).not.toContain('onclick');
    expect(out).not.toContain('javascript:');
  });

  it('非 SVG 或非法内容返回空串', () => {
    expect(sanitizeSvg('<div onclick="x">hi</div>')).toBe('');
    expect(sanitizeSvg('<svg><path')).toBe('');
    expect(sanitizeSvg('')).toBe('');
  });
});
