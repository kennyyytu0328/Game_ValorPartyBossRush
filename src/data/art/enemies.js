// Original minion portraits (bosses use photos, see boss-avatars.js). Hard-coded constant SVG strings only (rendered through staticSvg).
// Gradient ids are prefixed with the unit id so they stay unique when several portraits share a document.

import { t } from '../../i18n/index.js';
import { hasText } from '../../i18n/data-text.js';

// aria-label is filled in at read time from the catalog (see ENEMY_ART below).
const doc = (defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="100%" height="100%" role="img" aria-label="">`
  + `<defs>${defs}</defs>${body}</svg>`;

const grad = (id, a, b) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">`
  + `<stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

const goblin = doc(
  grad('goblin-bg', '#3a6a2a', '#0e1e0e') + grad('goblin-skin', '#a0e66a', '#5aa83a'),
  `<rect width="120" height="120" fill="url(#goblin-bg)"/>
<path d="M14 116c0-22 18-30 46-30s46 8 46 30z" fill="#7a4a2a"/>
<path d="M14 54l26 8 2 18-22-2zM106 54l-26 8-2 18 22-2z" fill="url(#goblin-skin)" stroke="#2e6a1a" stroke-width="2.5" stroke-linejoin="round"/>
<circle cx="60" cy="64" r="26" fill="url(#goblin-skin)" stroke="#2e6a1a" stroke-width="2.5"/>
<path d="M36 50c4-12 14-16 24-16s20 4 24 16c-8-6-16-8-24-8s-16 2-24 8z" fill="#8a5a3a" stroke="#4a2a14" stroke-width="2"/>
<ellipse cx="49" cy="62" rx="5" ry="6" fill="#fff"/><ellipse cx="71" cy="62" rx="5" ry="6" fill="#fff"/>
<circle cx="50" cy="63" r="2.6" fill="#2a1008"/><circle cx="72" cy="63" r="2.6" fill="#2a1008"/>
<path d="M42 54l12 4M78 54l-12 4" stroke="#2a1008" stroke-width="3" stroke-linecap="round"/>
<path d="M56 68l4 5 4-5z" fill="#3a8a1a"/>
<path d="M44 78q16 10 32 0z" fill="#5a1a1a" stroke="#2a1008" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M48 79l2 5 3-4zM67 80l3 4 2-5z" fill="#fff"/>`);

const emberImp = doc(
  grad('ember-imp-bg', '#7c2d12', '#1c0905') + grad('ember-imp-body', '#fb923c', '#dc2626'),
  `<rect width="120" height="120" fill="url(#ember-imp-bg)"/>
<path d="M30 34l-14-18 22 8zM90 34l14-18-22 8z" fill="#fde047" stroke="#7c2d12" stroke-width="2"/>
<circle cx="60" cy="64" r="28" fill="url(#ember-imp-body)" stroke="#7c2d12" stroke-width="2.5"/>
<path d="M42 56l14 6-14 4zM78 56l-14 6 14 4z" fill="#fef08a"/>
<path d="M46 76q14 10 28 0z" fill="#450a0a"/>
<path d="M52 77l3 5 3-5zM62 77l3 5 3-5z" fill="#fff"/>`);

const frostWisp = doc(
  grad('frost-wisp-bg', '#0f294a', '#061124') + grad('frost-wisp-body', '#a5f3fc', '#0284c7'),
  `<rect width="120" height="120" fill="url(#frost-wisp-bg)"/>
<path d="M60 16l26 42-26 44-26-44z" fill="url(#frost-wisp-body)" stroke="#e0f2fe" stroke-width="2.5" stroke-linejoin="round"/>
<circle cx="50" cy="56" r="5" fill="#fff"/><circle cx="70" cy="56" r="5" fill="#fff"/>
<circle cx="50" cy="56" r="2.2" fill="#0c4a6e"/><circle cx="70" cy="56" r="2.2" fill="#0c4a6e"/>
<path d="M22 44l10 6-6 10zM98 44l-10 6 6 10z" fill="#7dd3fc" opacity="0.8"/>`);

const stormHawk = doc(
  grad('storm-hawk-bg', '#1e40af', '#0b1230') + grad('storm-hawk-body', '#e0f2fe', '#3b82f6'),
  `<rect width="120" height="120" fill="url(#storm-hawk-bg)"/>
<path d="M6 34c24 2 40 14 54 36C74 48 90 36 114 34c-6 26-30 40-54 48C36 74 12 60 6 34z" fill="url(#storm-hawk-body)" stroke="#e0f2fe" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M60 44l-12 22 12 30 12-30z" fill="#bfdbfe" stroke="#1e3a8a" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M54 50l6 10 6-10-6 4z" fill="#f59e0b" stroke="#92400e" stroke-width="2" stroke-linejoin="round"/>
<circle cx="54" cy="46" r="3" fill="#0b1230"/><circle cx="66" cy="46" r="3" fill="#0b1230"/>
<path d="M30 56l10 4M90 56l-10 4" stroke="#1e3a8a" stroke-width="2.5" fill="none"/>`);

const piranhaSwarm = doc(
  grad('piranha-swarm-bg', '#0e7490', '#0c4a6e') + grad('piranha-swarm-fish', '#fb923c', '#c2410c'),
  `<rect width="120" height="120" fill="url(#piranha-swarm-bg)"/>
<g fill="url(#piranha-swarm-fish)" stroke="#7c2d12" stroke-width="2">
<path d="M20 40c10-12 30-12 40 0-10 12-30 12-40 0zM60 40l12-10v20z"/>
<path d="M50 74c10-12 30-12 40 0-10 12-30 12-40 0zM90 74l12-10v20z"/>
<path d="M14 96c8-9 22-9 30 0-8 9-22 9-30 0zM44 96l9-7v14z"/>
</g>
<circle cx="30" cy="38" r="2.5" fill="#fff"/><circle cx="60" cy="72" r="2.5" fill="#fff"/><circle cx="22" cy="94" r="2" fill="#fff"/>
<path d="M26 44l4-3 4 3 4-3M56 78l4-3 4 3 4-3" stroke="#fff" stroke-width="1.5" fill="none"/>`);

const leechSwarm = doc(
  grad('leech-swarm-bg', '#3a4a22', '#141a0c') + grad('leech-swarm-body', '#573a24', '#2e2218'),
  `<rect width="120" height="120" fill="url(#leech-swarm-bg)"/>
<ellipse cx="60" cy="104" rx="52" ry="12" fill="#232b12"/>
<circle cx="20" cy="22" r="4" fill="none" stroke="#b8f030" stroke-width="1.6" opacity="0.6"/><circle cx="102" cy="30" r="5" fill="none" stroke="#b8f030" stroke-width="1.6" opacity="0.5"/>
<g fill="none" stroke="url(#leech-swarm-body)" stroke-width="11" stroke-linecap="round">
<path d="M14 96c14-34 32-34 44-6s20 6 26-20"/>
<path d="M34 100c8-26 26-30 36-16"/>
<path d="M62 100c12-12 30-6 40 2"/>
</g>
<g fill="none" stroke="#9a7a2c" stroke-width="2.5" stroke-linecap="round" opacity="0.8">
<path d="M20 86c12-26 26-28 38-6s20 4 26-14"/>
</g>
<circle cx="84" cy="62" r="7" fill="#a3573a" stroke="#2e2218" stroke-width="2"/>
<circle cx="84" cy="62" r="3" fill="#d8cfa8"/><circle cx="84" cy="62" r="1.2" fill="#5b1020"/>
<circle cx="70" cy="76" r="5.5" fill="#a3573a" stroke="#2e2218" stroke-width="2"/>
<circle cx="70" cy="76" r="2.2" fill="#d8cfa8"/>
<circle cx="76" cy="84" r="4.5" fill="#a3573a" stroke="#2e2218" stroke-width="2"/>
<circle cx="76" cy="84" r="1.8" fill="#d8cfa8"/>`);

const ART_DEFS = {
  goblin,
  'ember-imp': emberImp,
  'storm-hawk': stormHawk,
  'piranha-swarm': piranhaSwarm,
  'leech-swarm': leechSwarm,
  'frost-wisp': frostWisp,
};

// Portraits whose name is in the catalog re-read it on every access, so aria-label follows the language.
const escapeAttr = (text) => text.replace(/[&"<>]/g, (c) => `&#${c.charCodeAt(0)};`);

export const ENEMY_ART = {};
for (const [id, svg] of Object.entries(ART_DEFS)) {
  const key = `enemy.${id}.name`;
  const key2 = `boss.${id}.name`;
  const nameKey = hasText(key) ? key : hasText(key2) ? key2 : null;
  Object.defineProperty(ENEMY_ART, id, {
    enumerable: true,
    get: () => (nameKey
      ? svg.replace(/aria-label="[^"]*"/, () => `aria-label="${escapeAttr(t(nameKey))}"`)
      : svg),
  });
}
