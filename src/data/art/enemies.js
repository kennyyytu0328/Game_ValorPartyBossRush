// Original boss and minion portraits. Hard-coded constant SVG strings only (rendered through staticSvg).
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

const stoneGolem = doc(
  grad('stone-golem-bg', '#4a6a4a', '#142018') + grad('stone-golem-rock', '#b4bcc4', '#5a6672') + grad('stone-golem-moss', '#a6e060', '#3f8a2a'),
  `<rect width="120" height="120" fill="url(#stone-golem-bg)"/>
<path d="M0 20c14 4 20 14 34 12M120 14c-14 6-20 16-34 14" stroke="#9fd68a" stroke-width="3" opacity="0.25" fill="none"/>
<path d="M2 120l4-34 22-14 32-4 32 4 22 14 4 34z" fill="url(#stone-golem-rock)" stroke="#2e3640" stroke-width="3" stroke-linejoin="round"/>
<path d="M6 86l-4-22 18-12 12 18zM114 86l4-22-18-12-12 18z" fill="#8a96a4" stroke="#2e3640" stroke-width="3" stroke-linejoin="round"/>
<path d="M2 66l-2 6 14 4zM118 66l2 6-14 4z" fill="url(#stone-golem-moss)"/>
<path d="M26 120l8-30 26 8 26-8 8 30z" fill="#6a7682" stroke="#2e3640" stroke-width="2"/>
<path d="M36 28l12-10h24l12 10 6 26-6 24-8 6H44l-8-6-6-24z" fill="url(#stone-golem-rock)" stroke="#2e3640" stroke-width="3" stroke-linejoin="round"/>
<path d="M36 28l12-10h24l12 10c-10 6-48 6-60 0z" fill="url(#stone-golem-moss)" stroke="#2e6a22" stroke-width="2"/>
<path d="M50 16c-2-8 4-12 10-12-2 4 0 8 2 10zM76 20c4-6 12-6 14-2-6 0-8 2-10 6z" fill="url(#stone-golem-moss)"/>
<path d="M38 44l16 6-16 8zM82 44L66 50l16 8z" fill="#ffd34a" stroke="#2e3640" stroke-width="3" stroke-linejoin="round"/>
<path d="M42 50l8 2-8 4zM78 50l-8 2 8 4z" fill="#fff7a8"/>
<path d="M30 40l-8 8 2 10zM90 40l8 8-2 10z" fill="#8a96a4" stroke="#2e3640" stroke-width="2"/>
<path d="M44 70h32M50 70v8M60 70v8M70 70v8" stroke="#2e3640" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M60 30l-4 10 6 6-4 10" stroke="#2e3640" stroke-width="2" fill="none"/>
<path d="M30 100l10 6M92 94l-8 8" stroke="#2e3640" stroke-width="2.5"/>
<path d="M18 112c6-4 10-2 14 2M96 114c6-4 12-2 14 2" stroke="url(#stone-golem-moss)" stroke-width="5" fill="none" stroke-linecap="round"/>`);

const sporeKing = doc(
  grad('spore-king-bg', '#5a2a7a', '#170d26') + grad('spore-king-cap', '#ff5a8a', '#8a1f6a') + grad('spore-king-stem', '#fff1d0', '#d8b888') + grad('spore-king-spore', '#e8ff7a', '#7ad03a'),
  `<rect width="120" height="120" fill="url(#spore-king-bg)"/>
<circle cx="60" cy="70" r="48" fill="#9cff5a" opacity="0.1"/>
<path d="M34 70h52l6 40c0 6-10 10-32 10s-32-4-32-10z" fill="url(#spore-king-stem)" stroke="#6a4a2a" stroke-width="3" stroke-linejoin="round"/>
<path d="M30 76c-8 4-12 12-10 22 6-2 10-8 14-14zM90 76c8 4 12 12 10 22-6-2-10-8-14-14z" fill="url(#spore-king-stem)" stroke="#6a4a2a" stroke-width="2.5"/>
<path d="M4 64C4 18 116 18 116 64c0 10-12 14-56 14S4 74 4 64z" fill="url(#spore-king-cap)" stroke="#4a0f3a" stroke-width="3" stroke-linejoin="round"/>
<path d="M10 66c12 8 28 10 50 10s38-2 50-10" stroke="#4a0f3a" stroke-width="3" fill="none"/>
<circle cx="28" cy="46" r="9" fill="#fff6c8"/><circle cx="62" cy="32" r="11" fill="#fff6c8"/><circle cx="94" cy="48" r="8" fill="#fff6c8"/>
<circle cx="46" cy="58" r="5" fill="#fff6c8"/><circle cx="80" cy="60" r="5" fill="#fff6c8"/><circle cx="14" cy="62" r="3.4" fill="#fff6c8"/>
<path d="M36 30c8-8 18-10 26-10" stroke="#fff" stroke-width="4" opacity="0.5" fill="none" stroke-linecap="round"/>
<path d="M40 84l14 6M80 84L66 90" stroke="#3a1a0a" stroke-width="3.5" stroke-linecap="round"/>
<ellipse cx="48" cy="94" rx="5" ry="5.6" fill="#6aff3a" stroke="#1a3a0a" stroke-width="2"/><ellipse cx="72" cy="94" rx="5" ry="5.6" fill="#6aff3a" stroke="#1a3a0a" stroke-width="2"/>
<circle cx="49" cy="95" r="2.2" fill="#1a3a0a"/><circle cx="73" cy="95" r="2.2" fill="#1a3a0a"/>
<path d="M48 106q12-8 24 0" stroke="#3a1a0a" stroke-width="3" fill="#6a1a3a" stroke-linecap="round"/>
<path d="M52 103l2 5 2-5zM64 103l2 5 2-5z" fill="#fff"/>
<circle cx="12" cy="30" r="5" fill="url(#spore-king-spore)" opacity="0.9"/><circle cx="22" cy="14" r="3" fill="url(#spore-king-spore)"/>
<circle cx="106" cy="26" r="6" fill="url(#spore-king-spore)" opacity="0.9"/><circle cx="96" cy="10" r="3" fill="url(#spore-king-spore)"/>
<circle cx="110" cy="92" r="4" fill="url(#spore-king-spore)"/><circle cx="8" cy="100" r="4" fill="url(#spore-king-spore)"/>`);

const goblinChief = doc(
  grad('goblin-chief-bg', '#b8601f', '#2e1208') + grad('goblin-chief-skin', '#8ae05a', '#4a9a2a') + grad('goblin-chief-horn', '#fff3d0', '#c8a468') + grad('goblin-chief-fur', '#a0663a', '#54301a'),
  `<rect width="120" height="120" fill="url(#goblin-chief-bg)"/>
<circle cx="60" cy="56" r="42" fill="#ffb23e" opacity="0.14"/>
<path d="M60 8L40 30M60 8l20 22M60 6v26M60 8L24 22M60 8l36 14" stroke="#ff5a2a" stroke-width="8" stroke-linecap="round"/>
<path d="M60 6L50 28M60 6l10 22M60 8L32 26M60 8l28 18" stroke="#ffd34a" stroke-width="4" stroke-linecap="round"/>
<path d="M4 120c0-26 16-40 56-40s56 14 56 40z" fill="url(#goblin-chief-fur)"/>
<path d="M14 90l8 4-2 6 8 2-2 8zM106 90l-8 4 2 6-8 2 2 8z" fill="url(#goblin-chief-horn)" stroke="#6a4a1a" stroke-width="2"/>
<path d="M30 82l30 14 30-14" stroke="url(#goblin-chief-horn)" stroke-width="6" fill="none" stroke-linejoin="round"/>
<circle cx="60" cy="96" r="6" fill="#ff5a2a" stroke="#ffd34a" stroke-width="2"/>
<path d="M6 40l22 6 4 20-18 2z" fill="url(#goblin-chief-skin)" stroke="#2e6a1a" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M114 40l-22 6-4 20 18 2z" fill="url(#goblin-chief-skin)" stroke="#2e6a1a" stroke-width="2.5" stroke-linejoin="round"/>
<circle cx="60" cy="56" r="28" fill="url(#goblin-chief-skin)" stroke="#2e6a1a" stroke-width="2.5"/>
<path d="M36 44c4-10 14-14 24-14s20 4 24 14c-8-4-16-6-24-6s-16 2-24 6z" fill="url(#goblin-chief-fur)"/>
<path d="M30 40l-10-22c8 0 14 6 16 14zM90 40l10-22c-8 0-14 6-16 14z" fill="url(#goblin-chief-horn)" stroke="#6a4a1a" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M38 50l12 4 2 6-14-2zM82 50l-12 4-2 6 14-2z" fill="#ffd34a" stroke="#2e3a10" stroke-width="2.5" stroke-linejoin="round"/>
<circle cx="47" cy="56" r="2" fill="#c8281c"/><circle cx="73" cy="56" r="2" fill="#c8281c"/>
<path d="M32 62l12 2M88 62l-12 2M34 68l10 2M86 68l-10 2" stroke="#c8281c" stroke-width="3" stroke-linecap="round"/>
<path d="M54 62l6 4 6-4-2 4h-8z" fill="#2e6a1a"/>
<path d="M44 72q16 10 32 0" stroke="#2a1008" stroke-width="3" fill="#5a1a1a" stroke-linecap="round"/>
<path d="M46 72l2 -9 4 8zM74 72l-2-9-4 8z" fill="#fff"/>
<g transform="rotate(-24 98 100)"><path d="M84 94c10-6 22-6 30 0l-4 10c-8-4-16-4-24 0z" fill="url(#goblin-chief-horn)" stroke="#6a4a1a" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M82 92l-6 10 8 6z" fill="#ffd34a" stroke="#6a4a1a" stroke-width="2"/><path d="M100 90v14" stroke="#ffd34a" stroke-width="3"/></g>`);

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

const lavaColossus = doc(
  grad('lava-colossus-bg', '#7f1d1d', '#1c0808') + grad('lava-colossus-rock', '#475569', '#1e293b') + grad('lava-colossus-magma', '#fde047', '#ea580c'),
  `<rect width="120" height="120" fill="url(#lava-colossus-bg)"/>
<path d="M4 120l8-36 22-14h52l22 14 8 36z" fill="url(#lava-colossus-rock)" stroke="#0f172a" stroke-width="3"/>
<path d="M36 26l14-12h20l14 12 8 28-8 22H36l-8-22z" fill="url(#lava-colossus-rock)" stroke="#0f172a" stroke-width="3"/>
<path d="M24 36l-14-18 20 4zM96 36l14-18-20 4z" fill="url(#lava-colossus-magma)"/>
<path d="M40 46l16 6-16 6zM80 46L64 52l16 6z" fill="#fef08a"/>
<path d="M54 88l6-12 6 12-6 12z" fill="url(#lava-colossus-magma)"/>
<path d="M34 78l16 14M86 78L70 92M60 22v16" stroke="#fb923c" stroke-width="3" stroke-linecap="round"/>`);

const flameShaman = doc(
  grad('flame-shaman-bg', '#9a3412', '#1f0909') + grad('flame-shaman-robe', '#dc2626', '#7f1d1d') + grad('flame-shaman-fire', '#fef08a', '#f97316'),
  `<rect width="120" height="120" fill="url(#flame-shaman-bg)"/>
<path d="M60 6c14 16 26 24 22 44H38C34 30 46 22 60 6z" fill="url(#flame-shaman-fire)" opacity="0.55"/>
<path d="M12 120c2-28 18-44 48-44s46 16 48 44z" fill="url(#flame-shaman-robe)"/>
<path d="M30 68c0-26 14-44 30-44s30 18 30 44l-12 14H42z" fill="#450a0a" stroke="#fbbf24" stroke-width="2.5"/>
<path d="M44 52l12 4-12 6zM76 52l-12 4 12 6z" fill="#fde047"/>
<circle cx="96" cy="46" r="12" fill="url(#flame-shaman-fire)"/>
<rect x="94" y="56" width="4" height="60" fill="#fbbf24"/>`);

const magmaDragon = doc(
  grad('magma-dragon-bg', '#c2410c', '#1c0707') + grad('magma-dragon-wing', '#ff6b24', '#991b1b') + grad('magma-dragon-scale', '#8c4b42', '#381a1e') + grad('magma-dragon-horn', '#fde047', '#b45309') + grad('magma-dragon-fire', '#fef08a', '#ea580c'),
  `<rect width="120" height="120" fill="url(#magma-dragon-bg)"/>
<circle cx="60" cy="64" r="46" fill="#ff7a1f" opacity="0.22"/>
<path d="M2 46L24 18l16 36-8 28L6 72zM118 46L96 18 80 54l8 28 26-10z" fill="url(#magma-dragon-wing)" stroke="#fb923c" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M8 50l18-20M112 50L94 30M10 66l20-12M110 66L90 54" stroke="#5a261e" stroke-width="2" fill="none"/>
<path d="M34 34C22 22 18 10 24 4c4 10 12 16 22 20zM86 34c12-12 16-24 10-30-4 10-12 16-22 20z" fill="url(#magma-dragon-horn)" stroke="#7c2d12" stroke-width="2" stroke-linejoin="round"/>
<path d="M26 42l-10-10 14 2zM94 42l10-10-14 2z" fill="url(#magma-dragon-horn)" stroke="#7c2d12" stroke-width="1.5"/>
<path d="M28 120l8-28 24-8 24 8 8 28z" fill="url(#magma-dragon-scale)" stroke="#5a261e" stroke-width="2.5"/>
<path d="M44 94l16 14 16-14-6 26H50z" fill="url(#magma-dragon-fire)"/>
<path d="M42 106l18 10 18-10" stroke="#fef08a" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<path d="M30 42l14-14h32l14 14-8 36-22 14-22-14z" fill="url(#magma-dragon-scale)" stroke="#f97316" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M60 28l-6 10h12z" fill="#fbbf24" stroke="#7c2d12" stroke-width="1.5"/>
<path d="M34 60l10 4M86 60l-10 4M48 34l12 8 12-8" stroke="#fb923c" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M39 48l16 6-14 6zM81 48l-16 6 14 6z" fill="#fef08a" stroke="#c2410c" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M42 70q18 14 36 0l-6 12q-12 6-24 0z" fill="url(#magma-dragon-fire)" stroke="#7c2d12" stroke-width="2" stroke-linejoin="round"/>
<path d="M48 71l3 7 3-6zM66 72l3 6 3-7zM56 80l4-6 4 6z" fill="#fff"/>`);

const emberImp = doc(
  grad('ember-imp-bg', '#7c2d12', '#1c0905') + grad('ember-imp-body', '#fb923c', '#dc2626'),
  `<rect width="120" height="120" fill="url(#ember-imp-bg)"/>
<path d="M30 34l-14-18 22 8zM90 34l14-18-22 8z" fill="#fde047" stroke="#7c2d12" stroke-width="2"/>
<circle cx="60" cy="64" r="28" fill="url(#ember-imp-body)" stroke="#7c2d12" stroke-width="2.5"/>
<path d="M42 56l14 6-14 4zM78 56l-14 6 14 4z" fill="#fef08a"/>
<path d="M46 76q14 10 28 0z" fill="#450a0a"/>
<path d="M52 77l3 5 3-5zM62 77l3 5 3-5z" fill="#fff"/>`);

const frostYeti = doc(
  grad('frost-yeti-bg', '#1e3a5f', '#0a1628') + grad('frost-yeti-fur', '#f0f9ff', '#93c5fd') + grad('frost-yeti-ice', '#7dd3fc', '#0284c7'),
  `<rect width="120" height="120" fill="url(#frost-yeti-bg)"/>
<path d="M4 120l8-38 22-14h52l22 14 8 38z" fill="url(#frost-yeti-fur)" stroke="#1e3a8a" stroke-width="3"/>
<path d="M26 38l-14-20 22 6zM94 38l14-20-22 6z" fill="url(#frost-yeti-ice)" stroke="#0369a1" stroke-width="2"/>
<path d="M32 32l14-14h28l14 14 6 26-8 20H34l-8-20z" fill="url(#frost-yeti-fur)" stroke="#1e3a8a" stroke-width="3"/>
<path d="M40 48l14 6-14 6zM80 48l-14 6 14 6z" fill="#38bdf8" stroke="#0c4a6e" stroke-width="2"/>
<path d="M44 68q16 10 32 0" stroke="#0c4a6e" stroke-width="3.5" fill="#1e3a8a"/>
<path d="M48 68l3 8 3-8zM66 68l3 8 3-8z" fill="#fff"/>
<path d="M24 92l14-12 10 14zM96 92l-14-12-10 14z" fill="url(#frost-yeti-ice)"/>`);

const iceLich = doc(
  grad('ice-lich-bg', '#1e1b4b', '#070b1e') + grad('ice-lich-robe', '#1d4ed8', '#1e1b4b') + grad('ice-lich-ice', '#a5f3fc', '#06b6d4'),
  `<rect width="120" height="120" fill="url(#ice-lich-bg)"/>
<path d="M12 120c2-28 18-44 48-44s46 16 48 44z" fill="url(#ice-lich-robe)"/>
<path d="M36 28l8-18 16 12 16-12 8 18z" fill="url(#ice-lich-ice)" stroke="#0284c7" stroke-width="2"/>
<path d="M32 66c0-24 12-40 28-40s28 16 28 40l-12 16H44z" fill="#0f172a" stroke="#38bdf8" stroke-width="2.5"/>
<circle cx="49" cy="54" r="5" fill="#67e8f9"/><circle cx="71" cy="54" r="5" fill="#67e8f9"/>
<path d="M50 70h20M54 66v8M60 66v8M66 66v8" stroke="#bae6fd" stroke-width="2.5"/>
<path d="M98 22l10 16-10 16-10-16z" fill="url(#ice-lich-ice)" stroke="#fff" stroke-width="1.5"/>
<rect x="96" y="52" width="4" height="64" fill="#38bdf8"/>`);

const frostWyrm = doc(
  grad('frost-wyrm-bg', '#0c4a6e', '#041224') + grad('frost-wyrm-scale', '#38bdf8', '#1e3a8a') + grad('frost-wyrm-ice', '#e0f2fe', '#06b6d4'),
  `<rect width="120" height="120" fill="url(#frost-wyrm-bg)"/>
<path d="M4 50L26 18l14 36L6 78zM116 50L94 18 80 54l34 24z" fill="#075985" stroke="#7dd3fc" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M32 30L14 6l26 16zM88 30L106 6 78 22z" fill="url(#frost-wyrm-ice)" stroke="#0284c7" stroke-width="2"/>
<path d="M30 42l16-14h28l16 14-8 38-22 14-22-14z" fill="url(#frost-wyrm-scale)" stroke="#bae6fd" stroke-width="2.5"/>
<path d="M40 50l14 6-14 6zM80 50l-14 6 14 6z" fill="#e0f2fe"/>
<path d="M44 74q16 12 32 0" stroke="#7dd3fc" stroke-width="4" fill="#0c4a6e"/>
<path d="M50 74l4 8 4-8zM62 74l4 8 4-8z" fill="#fff"/>
<path d="M38 96l22 14 22-14v24H38z" fill="url(#frost-wyrm-ice)"/>`);

const abyssGargoyle = doc(
  grad('abyss-gargoyle-bg', '#3b1a6b', '#12051f') + grad('abyss-gargoyle-stone', '#8b6bc4', '#2e1a52') + grad('abyss-gargoyle-glow', '#f0abfc', '#a21caf'),
  `<rect width="120" height="120" fill="url(#abyss-gargoyle-bg)"/>
<path d="M2 40L28 14l10 34-8 30L4 70zM118 40L92 14 82 48l8 30 26-8z" fill="#2a1650" stroke="#c084fc" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M6 44l22-18M114 44L92 26M8 60l20-10M112 60L92 50" stroke="#a855f7" stroke-width="2" fill="none"/>
<path d="M36 40l-6-26 14 14zM84 40l6-26-14 14z" fill="#1e1233" stroke="#c084fc" stroke-width="2" stroke-linejoin="round"/>
<path d="M34 44l14-12h24l14 12 4 30-14 26H44L30 74z" fill="url(#abyss-gargoyle-stone)" stroke="#12051f" stroke-width="3" stroke-linejoin="round"/>
<path d="M40 52l16 6-16 8zM80 52l-16 6 16 8z" fill="url(#abyss-gargoyle-glow)" stroke="#12051f" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M44 78h32l-4 12H48z" fill="#1e1233" stroke="#12051f" stroke-width="2.5"/>
<path d="M50 78l3 8 3-8zM62 78l3 8 3-8z" fill="#f5e6ff"/>
<path d="M60 34l-4 8 6 6-4 8M46 92l-6 10M76 92l6 10" stroke="#12051f" stroke-width="2.5" fill="none"/>
<path d="M30 106l30 8 30-8v14H30z" fill="#2e1a52" stroke="#12051f" stroke-width="2.5"/>`);

const abyssAssassin = doc(
  grad('abyss-assassin-bg', '#4a1d7a', '#0f0420') + grad('abyss-assassin-cloak', '#6b21a8', '#1e0b3a') + grad('abyss-assassin-blade', '#f5d0fe', '#c026d3'),
  `<rect width="120" height="120" fill="url(#abyss-assassin-bg)"/>
<path d="M8 120c4-30 20-50 52-50s48 20 52 50z" fill="url(#abyss-assassin-cloak)" stroke="#a855f7" stroke-width="2"/>
<path d="M30 70c0-34 14-58 30-58s30 24 30 58l-14 12H44z" fill="url(#abyss-assassin-cloak)" stroke="#a855f7" stroke-width="3" stroke-linejoin="round"/>
<path d="M42 44c0-14 8-22 18-22s18 8 18 22v18c0 6-8 10-18 10s-18-4-18-10z" fill="#0b0614" stroke="#7e22ce" stroke-width="2.5"/>
<path d="M46 50l10 3-10 5zM74 50l-10 3 10 5z" fill="#f0abfc"/>
<path d="M54 64h12" stroke="#7e22ce" stroke-width="2.5" stroke-linecap="round"/>
<path d="M12 18l8-6 14 66-6 6zM108 18l-8-6-14 66 6 6z" fill="url(#abyss-assassin-blade)" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M22 84l14-6 2 8-14 6zM98 84l-14-6-2 8 14 6z" fill="#1e0b3a" stroke="#a855f7" stroke-width="2"/>
<path d="M44 90q16 8 32 0" stroke="#a855f7" stroke-width="2.5" fill="none"/>`);

const voidMage = doc(
  grad('void-mage-bg', '#2a0f4f', '#060211') + grad('void-mage-robe', '#3b0764', '#0b0318') + grad('void-mage-orb', '#fae8ff', '#c026d3'),
  `<rect width="120" height="120" fill="url(#void-mage-bg)"/>
<circle cx="60" cy="52" r="44" fill="none" stroke="#a21caf" stroke-width="1.5" stroke-dasharray="4 6" opacity="0.7"/>
<path d="M10 120c4-30 20-46 50-46s46 16 50 46z" fill="url(#void-mage-robe)" stroke="#a21caf" stroke-width="2.5"/>
<path d="M60 4l22 36-4 36H42l-4-36z" fill="url(#void-mage-robe)" stroke="#d946ef" stroke-width="3" stroke-linejoin="round"/>
<path d="M46 46c0-10 6-16 14-16s14 6 14 16v12c0 6-6 10-14 10s-14-4-14-10z" fill="#030108" stroke="#a21caf" stroke-width="2"/>
<circle cx="53" cy="50" r="3.5" fill="#f0abfc"/><circle cx="67" cy="50" r="3.5" fill="#f0abfc"/>
<circle cx="14" cy="38" r="9" fill="url(#void-mage-orb)" stroke="#fff" stroke-width="1.5"/>
<circle cx="106" cy="38" r="9" fill="url(#void-mage-orb)" stroke="#fff" stroke-width="1.5"/>
<circle cx="60" cy="10" r="6" fill="url(#void-mage-orb)" stroke="#fff" stroke-width="1.5"/>
<path d="M44 84h32M52 80v10M60 80v10M68 80v10" stroke="#d946ef" stroke-width="2.5" fill="none"/>`);

const frostWisp = doc(
  grad('frost-wisp-bg', '#0f294a', '#061124') + grad('frost-wisp-body', '#a5f3fc', '#0284c7'),
  `<rect width="120" height="120" fill="url(#frost-wisp-bg)"/>
<path d="M60 16l26 42-26 44-26-44z" fill="url(#frost-wisp-body)" stroke="#e0f2fe" stroke-width="2.5" stroke-linejoin="round"/>
<circle cx="50" cy="56" r="5" fill="#fff"/><circle cx="70" cy="56" r="5" fill="#fff"/>
<circle cx="50" cy="56" r="2.2" fill="#0c4a6e"/><circle cx="70" cy="56" r="2.2" fill="#0c4a6e"/>
<path d="M22 44l10 6-6 10zM98 44l-10 6 6 10z" fill="#7dd3fc" opacity="0.8"/>`);

const templeWarden = doc(
  grad('temple-warden-bg', '#3b6fa8', '#0e1f3a') + grad('temple-warden-stone', '#e2e8f0', '#7a8aa0') + grad('temple-warden-gold', '#ffe08a', '#d9a21f'),
  `<rect width="120" height="120" fill="url(#temple-warden-bg)"/>
<path d="M0 30c20-14 34 8 54-4s44-6 66 4" stroke="#e0f2fe" stroke-width="7" opacity="0.2" fill="none"/>
<path d="M8 120l6-36 20-14h52l20 14 6 36z" fill="url(#temple-warden-stone)" stroke="#334155" stroke-width="3" stroke-linejoin="round"/>
<path d="M90 8l8 6-4 54-8-4z" fill="url(#temple-warden-gold)" stroke="#334155" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M82 62h26l-4 8H86z" fill="url(#temple-warden-gold)" stroke="#334155" stroke-width="2"/>
<path d="M38 24l10-10h24l10 10 4 28-6 22-10 8H46l-10-8-6-22z" fill="url(#temple-warden-stone)" stroke="#334155" stroke-width="3" stroke-linejoin="round"/>
<path d="M38 24h44l-4 10H42z" fill="url(#temple-warden-gold)" stroke="#334155" stroke-width="2"/>
<path d="M42 46h14l-2 8H44zM64 46h14l-2 8H66z" fill="#7dd3fc" stroke="#334155" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M50 70h20M60 62v14" stroke="#334155" stroke-width="2.5" fill="none"/>
<path d="M16 96h24M80 96h24" stroke="url(#temple-warden-gold)" stroke-width="4"/>`);

const stormHawkKnight = doc(
  grad('storm-hawk-knight-bg', '#1d4ed8', '#0b1230') + grad('storm-hawk-knight-armor', '#cbd5e1', '#475569') + grad('storm-hawk-knight-wing', '#f8fafc', '#60a5fa'),
  `<rect width="120" height="120" fill="url(#storm-hawk-knight-bg)"/>
<path d="M4 40c20 0 36 8 50 22l-6 14C34 66 18 56 4 40zM116 40c-20 0-36 8-50 22l6 14c14-10 30-20 44-36z" fill="url(#storm-hawk-knight-wing)" stroke="#1e3a8a" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M10 44l32 18M110 44L78 62" stroke="#3b82f6" stroke-width="2" fill="none"/>
<path d="M22 120c0-28 14-42 38-42s38 14 38 42z" fill="url(#storm-hawk-knight-armor)" stroke="#1e293b" stroke-width="3"/>
<path d="M42 84l18 16 18-16" stroke="#fbbf24" stroke-width="4" fill="none" stroke-linejoin="round"/>
<path d="M40 54c0-22 8-34 20-34s20 12 20 34l-6 14H46z" fill="url(#storm-hawk-knight-armor)" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
<path d="M60 8l-8 14h16zM44 38l-10-8 2 14zM76 38l10-8-2 14z" fill="#fbbf24" stroke="#92400e" stroke-width="2" stroke-linejoin="round"/>
<path d="M46 48h28v8H46z" fill="#0b1230" stroke="#60a5fa" stroke-width="2"/>
<path d="M52 52h6M62 52h6" stroke="#fde68a" stroke-width="3" stroke-linecap="round"/>`);

const stormHawk = doc(
  grad('storm-hawk-bg', '#1e40af', '#0b1230') + grad('storm-hawk-body', '#e0f2fe', '#3b82f6'),
  `<rect width="120" height="120" fill="url(#storm-hawk-bg)"/>
<path d="M6 34c24 2 40 14 54 36C74 48 90 36 114 34c-6 26-30 40-54 48C36 74 12 60 6 34z" fill="url(#storm-hawk-body)" stroke="#e0f2fe" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M60 44l-12 22 12 30 12-30z" fill="#bfdbfe" stroke="#1e3a8a" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M54 50l6 10 6-10-6 4z" fill="#f59e0b" stroke="#92400e" stroke-width="2" stroke-linejoin="round"/>
<circle cx="54" cy="46" r="3" fill="#0b1230"/><circle cx="66" cy="46" r="3" fill="#0b1230"/>
<path d="M30 56l10 4M90 56l-10 4" stroke="#1e3a8a" stroke-width="2.5" fill="none"/>`);

const fallenAngel = doc(
  grad('fallen-angel-bg', '#5b1a6e', '#0a0212') + grad('fallen-angel-wing', '#3b0f4f', '#0d0314') + grad('fallen-angel-halo', '#fff7ae', '#f59e0b') + grad('fallen-angel-robe', '#f5f3ff', '#7e4aa8'),
  `<rect width="120" height="120" fill="url(#fallen-angel-bg)"/>
<circle cx="60" cy="52" r="42" fill="#c026d3" opacity="0.12"/>
<path d="M58 84C38 80 8 62 2 20c18 6 34 16 48 34zM62 84c20-4 50-22 56-64-18 6-34 16-48 34z" fill="url(#fallen-angel-wing)" stroke="#d946ef" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M12 36l26 22M108 36L82 58M8 52l30 16M112 52L82 68" stroke="#a21caf" stroke-width="1.8" fill="none"/>
<path d="M18 120c0-26 16-40 42-40s42 14 42 40z" fill="url(#fallen-angel-robe)" stroke="#a21caf" stroke-width="2"/>
<path d="M42 84l18 16 18-16" stroke="#d946ef" stroke-width="4" fill="none" stroke-linejoin="round"/>
<rect x="53" y="66" width="14" height="16" rx="5" fill="#d8c4e8"/>
<circle cx="60" cy="50" r="22" fill="#e6d4f0"/>
<path d="M46 52l8 2M74 52l-8 2" stroke="#1a0620" stroke-width="3" stroke-linecap="round"/>
<ellipse cx="51" cy="56" rx="3.4" ry="2.4" fill="#f0abfc"/><ellipse cx="69" cy="56" rx="3.4" ry="2.4" fill="#f0abfc"/>
<path d="M55 64q5 3 10 0" stroke="#5b1a6e" stroke-width="1.8" fill="none" stroke-linecap="round"/>
<path d="M36 52c-4-28 8-34 24-34s28 6 24 34c-4-12-12-18-24-18s-20 6-24 18z" fill="#1a0620" stroke="#a21caf" stroke-width="2"/>
<ellipse cx="62" cy="12" rx="17" ry="5" fill="none" stroke="url(#fallen-angel-halo)" stroke-width="3.5" stroke-dasharray="14 5" transform="rotate(-8 62 12)"/>`);

const coralCrab = doc(
  grad('coral-crab-bg', '#0e7490', '#082f49') + grad('coral-crab-shell', '#fb7185', '#9f1239') + grad('coral-crab-claw', '#fda4af', '#e11d48'),
  `<rect width="120" height="120" fill="url(#coral-crab-bg)"/>
<path d="M8 120c4-14 2-26 8-34M22 120c2-10 8-18 6-30M98 120c-4-12 0-22-6-32" stroke="#f472b6" stroke-width="4" fill="none" stroke-linecap="round"/>
<ellipse cx="60" cy="78" rx="40" ry="26" fill="url(#coral-crab-shell)" stroke="#881337" stroke-width="2.5"/>
<path d="M30 72c10-6 50-6 60 0M36 86c8 4 40 4 48 0" stroke="#fecdd3" stroke-width="2" fill="none" opacity="0.7"/>
<path d="M22 64C6 58 4 34 18 26c4 10 10 14 20 12-6 6-8 14-4 22z" fill="url(#coral-crab-claw)" stroke="#881337" stroke-width="2"/>
<path d="M98 64c16-6 18-30 4-38-4 10-10 14-20 12 6 6 8 14 4 22z" fill="url(#coral-crab-claw)" stroke="#881337" stroke-width="2"/>
<path d="M48 56v-14M72 56v-14" stroke="#881337" stroke-width="3" stroke-linecap="round"/>
<circle cx="48" cy="40" r="6" fill="#fff"/><circle cx="72" cy="40" r="6" fill="#fff"/>
<circle cx="49" cy="41" r="3" fill="#1e1b4b"/><circle cx="73" cy="41" r="3" fill="#1e1b4b"/>
<path d="M52 70q8 5 16 0" stroke="#4c0519" stroke-width="2.5" fill="none" stroke-linecap="round"/>`);

const abyssSiren = doc(
  grad('abyss-siren-bg', '#155e75', '#020617') + grad('abyss-siren-hair', '#2dd4bf', '#0f766e') + grad('abyss-siren-tail', '#22d3ee', '#1e3a8a'),
  `<rect width="120" height="120" fill="url(#abyss-siren-bg)"/>
<circle cx="18" cy="30" r="6" fill="none" stroke="#a5f3fc" stroke-width="2" opacity="0.7"/><circle cx="100" cy="22" r="8" fill="none" stroke="#a5f3fc" stroke-width="2" opacity="0.6"/><circle cx="94" cy="44" r="4" fill="none" stroke="#a5f3fc" stroke-width="1.5" opacity="0.6"/>
<path d="M24 120c4-24 16-38 36-38s32 14 36 38z" fill="url(#abyss-siren-tail)"/>
<path d="M38 96c8 6 36 6 44 0M42 108c6 4 30 4 36 0" stroke="#67e8f9" stroke-width="2" fill="none" opacity="0.7"/>
<rect x="53" y="66" width="14" height="16" rx="5" fill="#bfe3dc"/>
<circle cx="60" cy="50" r="22" fill="#cdeee8"/>
<ellipse cx="51" cy="53" rx="3.6" ry="4.6" fill="#7c3aed"/><ellipse cx="69" cy="53" rx="3.6" ry="4.6" fill="#7c3aed"/>
<circle cx="52.2" cy="51.4" r="1.4" fill="#fff"/><circle cx="70.2" cy="51.4" r="1.4" fill="#fff"/>
<path d="M54 62q6 3 12 0" stroke="#134e4a" stroke-width="1.8" fill="none" stroke-linecap="round"/>
<path d="M34 54c-8-30 6-40 26-40s34 10 26 40c-2-14-10-24-26-24s-24 10-26 24zM34 54c-6 14-4 28-10 40M86 54c6 14 4 28 10 40" fill="url(#abyss-siren-hair)" stroke="#0f766e" stroke-width="2"/>
<path d="M46 20l6-8 8 6 8-6 6 8" stroke="#f9a8d4" stroke-width="3" fill="none" stroke-linejoin="round"/>`);

const abyssLeviathan = doc(
  grad('abyss-leviathan-bg', '#0c4a6e', '#020617') + grad('abyss-leviathan-skin', '#1d4ed8', '#172554') + grad('abyss-leviathan-wave', '#7dd3fc', '#0284c7'),
  `<rect width="120" height="120" fill="url(#abyss-leviathan-bg)"/>
<path d="M0 30c20-14 40-14 60 0s40 14 60 0V0H0z" fill="url(#abyss-leviathan-wave)" opacity="0.45"/>
<path d="M10 120c0-44 22-74 50-74s50 30 50 74z" fill="url(#abyss-leviathan-skin)" stroke="#38bdf8" stroke-width="2.5"/>
<path d="M30 56l-12-22 22 12M90 56l12-22-22 12M60 46V22" stroke="#38bdf8" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M28 78c10 4 54 4 64 0" stroke="#60a5fa" stroke-width="2" fill="none"/>
<ellipse cx="44" cy="70" rx="7" ry="5" fill="#fde047"/><ellipse cx="76" cy="70" rx="7" ry="5" fill="#fde047"/>
<ellipse cx="44" cy="70" rx="2" ry="4" fill="#020617"/><ellipse cx="76" cy="70" rx="2" ry="4" fill="#020617"/>
<path d="M36 94c8 10 40 10 48 0l-6 4-6-4-6 4-6-4-6 4-6-4-6 4z" fill="#e0f2fe" stroke="#0c4a6e" stroke-width="1.5"/>
<path d="M14 104c8-4 14-4 20 0M86 104c8-4 14-4 20 0" stroke="#bae6fd" stroke-width="2.5" fill="none" stroke-linecap="round"/>`);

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

const bogCrocodile = doc(
  grad('bog-crocodile-bg', '#4d5a24', '#1a2010') + grad('bog-crocodile-hide', '#7d8f4a', '#3a4522') + grad('bog-crocodile-jaw', '#e2d9a8', '#a89a64'),
  `<rect width="120" height="120" fill="url(#bog-crocodile-bg)"/>
<path d="M6 120c2-20 0-34 6-48M20 120c0-14 4-26 2-40M104 120c2-18 0-32 6-46M114 120c-2-10 0-22-4-32" stroke="#6b7a34" stroke-width="3.5" fill="none" stroke-linecap="round"/>
<ellipse cx="60" cy="108" rx="54" ry="10" fill="#2a3318"/>
<path d="M18 84c-4-30 14-52 42-52s46 22 42 52c-10 14-24 22-42 22S28 98 18 84z" fill="url(#bog-crocodile-hide)" stroke="#232b12" stroke-width="2.5"/>
<path d="M36 40l4-12 6 10M52 34l5-12 5 11M70 34l5-11 5 12M86 40l6-10 3 12" fill="#3f2f1c" stroke="#231a0e" stroke-width="1.5" stroke-linejoin="round"/>
<circle cx="38" cy="50" r="10" fill="#5b6b3a" stroke="#232b12" stroke-width="2"/><circle cx="82" cy="50" r="10" fill="#5b6b3a" stroke="#232b12" stroke-width="2"/>
<circle cx="38" cy="50" r="6" fill="#b8f030"/><circle cx="82" cy="50" r="6" fill="#b8f030"/>
<ellipse cx="38" cy="50" rx="1.8" ry="5" fill="#1a2010"/><ellipse cx="82" cy="50" rx="1.8" ry="5" fill="#1a2010"/>
<circle cx="52" cy="66" r="2.4" fill="#232b12"/><circle cx="68" cy="66" r="2.4" fill="#232b12"/>
<circle cx="30" cy="76" r="3" fill="#a6ff3a" opacity="0.85"/><circle cx="92" cy="72" r="2.4" fill="#a6ff3a" opacity="0.85"/><circle cx="60" cy="38" r="2.2" fill="#a6ff3a" opacity="0.85"/>
<path d="M24 84c12 6 24 8 36 8s24-2 36-8c-2 12-16 22-36 22S26 96 24 84z" fill="#7a2f3a" stroke="#4a1a22" stroke-width="2"/>
<path d="M28 84l4 10 4-10 4 10 4-10 4 10 4-10 4 10 4-10 4 10 4-10 4 10 4-10 4 10 4-10 4 10 4-10" stroke="#e9e2c0" stroke-width="3.2" fill="none" stroke-linejoin="round"/>
<path d="M32 100l5-9 5 9 5-9 5 9 5-9 5 9 5-9 5 9 5-9 5 9 5-9 4 8" fill="#e9e2c0" stroke="#a89a64" stroke-width="1" stroke-linejoin="round"/>`);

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

const stickySlime = doc(
  grad('sticky-slime-bg', '#2a3f4a', '#101a22') + grad('sticky-slime-jelly', '#d4f8ff', '#3a8fc8'),
  `<rect width="120" height="120" fill="url(#sticky-slime-bg)"/>
<path d="M8 120c0-16 2-28 6-40M18 120c0-10 2-18 0-28M106 120c2-14 0-26 6-38" stroke="#4f7a34" stroke-width="3.5" fill="none" stroke-linecap="round"/>
<ellipse cx="60" cy="104" rx="50" ry="10" fill="#2f7a9a" stroke="#1d4a5a" stroke-width="2"/>
<path d="M12 104c-4 6-4 10 0 12M108 104c4 6 4 10 0 12" stroke="#86dcec" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M18 100c-6-34 8-70 42-70s48 36 42 70c-8 6-24 8-42 8s-34-2-42-8z" fill="url(#sticky-slime-jelly)" stroke="#1d3a5a" stroke-width="2.5" opacity="0.95"/>
<ellipse cx="60" cy="74" rx="20" ry="14" fill="#fff6c4" opacity="0.7"/>
<circle cx="76" cy="80" r="4" fill="#e8c64a" stroke="#a88a28" stroke-width="1"/><circle cx="44" cy="84" r="3" fill="#e9e2c0"/>
<circle cx="30" cy="52" r="3" fill="#e8fff0" opacity="0.8"/><circle cx="92" cy="46" r="2.2" fill="#e8fff0" opacity="0.8"/>
<path d="M60 30c-2-8-8-14-14-14 2 8 6 12 14 14zM60 30c2-8 8-12 14-12-2 8-6 11-14 12z" fill="#4f9a3a" stroke="#2c5a22" stroke-width="1.5" stroke-linejoin="round"/>
<circle cx="44" cy="58" r="11" fill="#fff" stroke="#1d3a5a" stroke-width="2"/><circle cx="76" cy="58" r="11" fill="#fff" stroke="#1d3a5a" stroke-width="2"/>
<circle cx="46" cy="60" r="6.5" fill="#1d3a5a"/><circle cx="74" cy="60" r="6.5" fill="#1d3a5a"/>
<circle cx="48" cy="57" r="2.4" fill="#fff"/><circle cx="76" cy="57" r="2.4" fill="#fff"/>
<ellipse cx="29" cy="74" rx="6" ry="3.6" fill="#f59ab0" opacity="0.85"/><ellipse cx="91" cy="74" rx="6" ry="3.6" fill="#f59ab0" opacity="0.85"/>
<path d="M50 76c4 6 16 6 20 0" stroke="#2a3a5a" stroke-width="2.6" fill="none" stroke-linecap="round"/>
<path d="M104 70c8 4 12 10 10 18" stroke="#86dcec" stroke-width="4" fill="none" stroke-linecap="round"/>`);

const plagueMatron = doc(
  grad('plague-matron-bg', '#2c3a1c', '#0c1208') + grad('plague-matron-wing', '#8a9a54', '#34402a') + grad('plague-matron-body', '#6a5a30', '#2a2012'),
  `<rect width="120" height="120" fill="url(#plague-matron-bg)"/>
<ellipse cx="60" cy="108" rx="52" ry="9" fill="#9bd23c" opacity="0.18"/>
<path d="M58 40C42 18 18 14 4 20c4 12 2 20 10 30-4 12 4 24 12 30 4-10 14-14 22-12 4-8 6-14 10-28z" fill="url(#plague-matron-wing)" stroke="#1c2410" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M62 40c16-22 40-26 54-20-4 12-2 20-10 30 4 12-4 24-12 30-4-10-14-14-22-12-4-8-6-14-10-28z" fill="url(#plague-matron-wing)" stroke="#1c2410" stroke-width="2.5" stroke-linejoin="round"/>
<circle cx="26" cy="38" r="7" fill="#c8b86a" stroke="#1c2410" stroke-width="1.5"/><circle cx="26" cy="38" r="3" fill="#2c3320"/>
<circle cx="94" cy="38" r="7" fill="#c8b86a" stroke="#1c2410" stroke-width="1.5"/><circle cx="94" cy="38" r="3" fill="#2c3320"/>
<path d="M40 112c2-26 4-44 14-56h12c10 12 14 30 14 56z" fill="url(#plague-matron-body)" stroke="#1c1608" stroke-width="3" stroke-linejoin="round"/>
<path d="M44 112v-14M52 112v-20M60 112v-16M68 112v-20M76 112v-14" stroke="#8a7a44" stroke-width="2.5" stroke-linecap="round"/>
<g fill="#c8ff4a" stroke="#4a6a10" stroke-width="1.5"><circle cx="60" cy="62" r="4.5"/><circle cx="52" cy="72" r="3.5"/><circle cx="68" cy="72" r="3.5"/><circle cx="60" cy="82" r="3"/></g>
<path d="M60 30c-12 0-18 8-16 18 4 6 10 8 16 8s12-2 16-8c2-10-4-18-16-18z" fill="#5a4a2c" stroke="#1c1608" stroke-width="3" stroke-linejoin="round"/>
<path d="M48 26c-4-8-6-14-4-20M42 14l-8-2M44 20l-8 2M72 26c4-8 6-14 4-20M78 14l8-2M76 20l8 2" stroke="#8a7a44" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M50 40l8 3-8 3zM70 40l-8 3 8 3z" fill="#b8f030" stroke="#1c1608" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M52 52c4 3 12 3 16 0" stroke="#1c1608" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<path d="M40 64c-8 8-14 18-14 30M80 64c8 8 14 18 14 30" stroke="#3a2d1c" stroke-width="5" fill="none" stroke-linecap="round"/>
<path d="M26 94l-6 12M26 94l2 14M26 94l8 10M94 94l6 12M94 94l-2 14M94 94l-8 10" stroke="#d8cf9a" stroke-width="2.5" stroke-linecap="round"/>
<path d="M104 52v22" stroke="#3a2d1c" stroke-width="2"/>
<path d="M98 76c0-4 12-4 12 0l-2 8h-8z" fill="#6e5a2c" stroke="#1c1608" stroke-width="2" stroke-linejoin="round"/>
<circle cx="104" cy="72" r="9" fill="#9bd23c" opacity="0.4"/><circle cx="108" cy="62" r="5" fill="#9bd23c" opacity="0.3"/>`);

const ART_DEFS = {
  'stone-golem': stoneGolem,
  'spore-king': sporeKing,
  'goblin-chief': goblinChief,
  goblin,
  'lava-colossus': lavaColossus,
  'flame-shaman': flameShaman,
  'magma-dragon': magmaDragon,
  'ember-imp': emberImp,
  'frost-yeti': frostYeti,
  'ice-lich': iceLich,
  'frost-wyrm': frostWyrm,
  'abyss-gargoyle': abyssGargoyle,
  'abyss-assassin': abyssAssassin,
  'void-mage': voidMage,
  'temple-warden': templeWarden,
  'storm-hawk-knight': stormHawkKnight,
  'storm-hawk': stormHawk,
  'fallen-angel': fallenAngel,
  'coral-crab': coralCrab,
  'abyss-siren': abyssSiren,
  'piranha-swarm': piranhaSwarm,
  'abyss-leviathan': abyssLeviathan,
  'bog-crocodile': bogCrocodile,
  'leech-swarm': leechSwarm,
  'sticky-slime': stickySlime,
  'plague-matron': plagueMatron,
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
