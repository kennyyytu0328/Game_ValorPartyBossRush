// Spawns a themed per-skill visual (div.fxv.fxv-<name> with span.fxv-part children) inside an effect layer.
// The CSS in styles/battle-impacts.css does all the drawing; --i on each part staggers position and delay.
import { h } from '../dom.js';
import { VISUALS } from './impact-table.js';

export function playVisual(layer, name) {
  const spec = VISUALS[name];
  if (!layer || !spec) return;
  const parts = Array.from({ length: spec.parts }, (_, i) => {
    const part = h('span', { class: 'fxv-part' });
    part.style.setProperty('--i', String(i));
    return part;
  });
  const node = h('div', { class: `fxv fxv-${name}` }, parts);
  layer.append(node);
  setTimeout(() => node.remove(), spec.ms);
}
