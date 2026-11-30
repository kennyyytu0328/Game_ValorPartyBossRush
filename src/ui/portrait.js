// Portraits: inline SVG art from src/data/art/ (constants only); falls back to a role colour block + first character.
import { HERO_ART } from '../data/art/heroes.js';
import { ENEMY_ART } from '../data/art/enemies.js';
import { BOSS_BY_ID } from '../data/bosses.js';
import { HERO_BY_ID } from '../data/heroes.js';
import { h, staticSvg } from './dom.js';

const ENEMY_ROLE = 'enemy';

// `label` overrides the accessible name (used for minions, whose names live in the boss definition).
export function portrait(kind, id, label) {
  const isHero = kind === 'hero';
  const def = isHero ? HERO_BY_ID[id] : BOSS_BY_ID[id];
  const role = isHero ? def?.role : ENEMY_ROLE;
  const name = label ?? def?.name ?? '?';
  const art = (isHero ? HERO_ART : ENEMY_ART)[id];
  const attrs = { role: 'img', 'aria-label': name };
  if (art) return h('div', { class: `portrait portrait-${kind} portrait-art`, attrs }, staticSvg(art));
  return h('div', { class: `portrait portrait-${kind} role-${role}`, attrs },
    h('span', { class: 'portrait-letter', text: [...name][0] }));
}
