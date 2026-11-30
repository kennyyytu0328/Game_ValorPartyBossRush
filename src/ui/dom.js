// DOM helpers. Nothing here touches document/window at module top level.
// Text from saves or user input must only ever go through `text` / string children (textContent).

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  const { class: className, text, onClick, disabled, attrs, style } = props;
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  if (onClick) el.addEventListener('click', onClick);
  if (disabled) el.disabled = true;
  if (attrs) {
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
  }
  if (style) Object.assign(el.style, style);
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return el;
}

// Only for constant SVG strings from src/data/art/. Never pass save or user content.
export function staticSvg(svgString) {
  const doc = new DOMParser().parseFromString(svgString, 'image/svg+xml');
  return document.importNode(doc.documentElement, true);
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}
