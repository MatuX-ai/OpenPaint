/**
 * SVG 白名单净化器。
 *
 * 图标正文来自 Iconify / 本地缓存，AI 生成的 SVG 来自模型输出，
 * 两者都会进入 v-html 或编辑器 HTML 插入路径。这里仅保留渲染所需的
 * 元素与属性，移除脚本、事件处理器和危险 URL，避免 XSS。
 */

const ALLOWED_TAGS = new Set([
  'svg',
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'defs',
  'clippath',
  'mask',
  'lineargradient',
  'radialgradient',
  'stop',
  'title',
  'desc',
  'use',
  'symbol',
  'text',
  'tspan',
]);

const ALLOWED_ATTRS = new Set([
  'xmlns',
  'xmlns:xlink',
  'viewbox',
  'width',
  'height',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'opacity',
  'fill-opacity',
  'stroke-opacity',
  'd',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'points',
  'transform',
  'class',
  'id',
  'clip-path',
  'mask',
  'gradientunits',
  'gradienttransform',
  'offset',
  'stop-color',
  'stop-opacity',
  'href',
  'xlink:href',
  'font-size',
  'font-family',
  'text-anchor',
  'preserveaspectratio',
]);

function cleanElement(node: Element): void {
  for (const attr of Array.from(node.attributes)) {
    const name = attr.name.toLowerCase();
    const value = attr.value.trim();
    if (!ALLOWED_ATTRS.has(name) || /^(javascript|vbscript|data):/i.test(value)) {
      node.removeAttributeNode(attr);
    }
  }
  for (const child of Array.from(node.children)) {
    if (!ALLOWED_TAGS.has(child.tagName.toLowerCase())) {
      child.remove();
      continue;
    }
    cleanElement(child);
  }
}

/** 返回仅含安全 SVG 标记的序列化字符串；解析失败返回空串。 */
export function sanitizeSvg(svg: string): string {
  if (!svg || !svg.trim() || !/<\/svg\s*>/i.test(svg)) return '';
  try {
    // text/html 解析在浏览器 / happy-dom / WebView 中行为一致；
    // image/svg+xml 在部分 DOM 实现下会返回 parsererror。
    const doc = new DOMParser().parseFromString(svg, 'text/html');
    const root = doc.querySelector('svg');
    if (!root) return '';
    cleanElement(root);
    return new XMLSerializer().serializeToString(root);
  } catch {
    return '';
  }
}
