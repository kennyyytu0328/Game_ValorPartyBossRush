// Minimal `document` stand-in for node-side render tests (no jsdom in this project).
import { vi } from 'vitest';

class FakeNode {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attrs = {};
    this.listeners = {};
    this.className = '';
    this.disabled = false;
    this.style = { props: {}, setProperty(name, value) { this.props[name] = value; } };
    this.ownText = '';
    this.removed = false;
  }

  set textContent(value) { this.children = []; this.ownText = String(value); }

  get textContent() { return this.ownText + this.children.map((c) => c.textContent).join(''); }

  set classList(value) { this.ownClassList = value; }

  get classList() {
    if (this.ownClassList) return this.ownClassList;
    const node = this;
    const names = () => node.className.split(' ').filter(Boolean);
    return {
      toggle(name, force) {
        const on = force ?? !names().includes(name);
        node.className = [...names().filter((n) => n !== name), ...(on ? [name] : [])].join(' ');
        return on;
      },
    };
  }

  get firstChild() { return this.children[0] ?? null; }

  removeChild(child) { this.children = this.children.filter((c) => c !== child); }

  append(...kids) { this.children.push(...kids); }

  setAttribute(name, value) { this.attrs[name] = value; }

  addEventListener(type, fn) { this.listeners[type] = fn; }

  click() { this.listeners.click?.(); }

  replaceWith() {}

  remove() { this.removed = true; }

  all(predicate, out = []) {
    for (const child of this.children) {
      if (predicate(child)) out.push(child);
      child.all?.(predicate, out);
    }
    return out;
  }

  byTag(tag) { return this.all((n) => n.tag === tag); }
}

class FakeText {
  constructor(text) { this.textContent = text; }
}

export function stubDom() {
  vi.stubGlobal('document', {
    createElement: (tag) => new FakeNode(tag),
    createTextNode: (text) => new FakeText(text),
  });
}

export function unstubDom() {
  vi.unstubAllGlobals();
}
