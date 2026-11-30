// Ultimate cut-in banner: a role-coloured strip with the hero's portrait and the skill name.
// Text goes through h() (textContent only).
import { h } from '../dom.js';
import { portrait } from '../portrait.js';

const NOOP = { remove() {} };

export function showCutIn(layer, { heroId, skillName, role, ms }) {
  if (!layer) return NOOP;
  const el = h('div', { class: `cutin role-${role}` },
    portrait('hero', heroId), h('span', { class: 'cutin-name', text: skillName }));
  layer.append(el);
  let timer = null;
  const remove = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    el.remove();
  };
  timer = setTimeout(remove, ms);
  return { remove };
}
