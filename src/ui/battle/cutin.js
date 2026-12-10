// Ultimate cut-in banner: a role-coloured strip with the hero's portrait and the skill name.
// Text goes through h() (textContent only).
import { t } from '../../i18n/index.js';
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

export function showComboCutIn(layer, { heroIds, comboName, colors = ['#facc15', '#f97316'], ms }) {
  if (!layer) return NOOP;
  const [heroA, heroB] = heroIds;
  const el = h('div', { class: 'cutin cutin-combo' },
    portrait('hero', heroA),
    h('div', { class: 'cutin-combo-center' },
      h('span', { class: 'cutin-combo-tag', text: t('battle.cutin.combo') }),
      h('span', { class: 'cutin-name', text: comboName })),
    portrait('hero', heroB));
  el.style.setProperty('--combo-a', colors[0]);
  el.style.setProperty('--combo-b', colors[1]);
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
