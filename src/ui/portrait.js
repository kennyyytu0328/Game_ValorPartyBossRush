// Placeholder portraits until the SVG art lands (Task 14): role colour block + first character of the name.
import { BOSS_BY_ID } from '../data/bosses.js';
import { HERO_BY_ID } from '../data/heroes.js';
import { h } from './dom.js';

const ENEMY_ROLE = 'enemy';

export function portrait(kind, id) {
  const def = kind === 'hero' ? HERO_BY_ID[id] : BOSS_BY_ID[id];
  const role = kind === 'hero' ? def?.role : ENEMY_ROLE;
  const name = def?.name ?? '?';
  return h('div', { class: `portrait portrait-${kind} role-${role}`, attrs: { role: 'img', 'aria-label': name } },
    h('span', { class: 'portrait-letter', text: [...name][0] }));
}
