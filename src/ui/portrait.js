// Portraits: photos of the 3D models for bosses and heroes, inline SVG art for minions (constants from src/data/art/);
// falls back to a role colour block + first character.
import { ENEMY_ART } from '../data/art/enemies.js';
import { BOSS_AVATAR } from '../data/art/boss-avatars.js';
import { HERO_AVATAR } from '../data/art/hero-avatars.js';
import { BOSS_BY_ID } from '../data/bosses.js';
import { HERO_BY_ID } from '../data/heroes.js';
import { h, staticSvg } from './dom.js';

const ENEMY_ROLE = 'enemy';

// The box around it carries the accessible name, so the photo itself is silent.
const photo = (src) => h('img', { attrs: { src, alt: '', draggable: false } });

// `label` overrides the accessible name (used for minions, whose names live in the boss definition).
export function portrait(kind, id, label) {
  const isHero = kind === 'hero';
  const def = isHero ? HERO_BY_ID[id] : BOSS_BY_ID[id];
  const role = isHero ? def?.role : ENEMY_ROLE;
  const name = label ?? def?.name ?? '?';
  const attrs = { role: 'img', 'aria-label': name };
  const svg = isHero ? null : ENEMY_ART[id];
  const avatar = (isHero ? HERO_AVATAR : BOSS_AVATAR)[id];
  if (avatar || svg) {
    return h('div', { class: `portrait portrait-${kind} portrait-art`, attrs }, avatar ? photo(avatar) : staticSvg(svg));
  }
  return h('div', { class: `portrait portrait-${kind} role-${role}`, attrs },
    h('span', { class: 'portrait-letter', text: [...name][0] }));
}
