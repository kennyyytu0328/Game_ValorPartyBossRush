// Original hero bust portraits. Hard-coded constant SVG strings only (rendered through staticSvg).
// Gradient ids are prefixed with the hero id so they stay unique when several portraits share a document.

import { t } from '../../i18n/index.js';

const doc = (defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="100%" height="100%" role="img" aria-label="">`
  + `<defs>${defs}</defs>${body}</svg>`;

const grad = (id, a, b) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">`
  + `<stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

const NECK_SHADE = 'rgba(0,0,0,0.12)';

// Round chibi face centred at (60,50); female gets lashes, male gets brows.
const face = (skin, eye, female) => `
<rect x="53" y="66" width="14" height="16" rx="5" fill="${skin}"/><rect x="53" y="66" width="14" height="6" fill="${NECK_SHADE}"/>
<circle cx="60" cy="50" r="22" fill="${skin}"/>
<ellipse cx="51" cy="53" rx="3.6" ry="4.6" fill="${eye}"/><ellipse cx="69" cy="53" rx="3.6" ry="4.6" fill="${eye}"/>
<circle cx="52.2" cy="51.4" r="1.4" fill="#fff"/><circle cx="70.2" cy="51.4" r="1.4" fill="#fff"/>
${female
    ? '<path d="M46 49l-3-2M74 49l3-2" stroke="#2a1a24" stroke-width="1.6" stroke-linecap="round"/>'
    : '<path d="M46 46l9-2M74 46l-9-2" stroke="#2a1a24" stroke-width="2.4" stroke-linecap="round"/>'}
<ellipse cx="45" cy="60" rx="4" ry="2.4" fill="#ff7a8a" opacity="0.45"/><ellipse cx="75" cy="60" rx="4" ry="2.4" fill="#ff7a8a" opacity="0.45"/>
<path d="M55 61q5 4.5 10 0" stroke="#7a2e3a" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;

const shieldKnight = doc(
  grad('shield-knight-bg', '#6b8fe0', '#1f2c63') + grad('shield-knight-armor', '#ffffff', '#b9c6d8') + grad('shield-knight-gold', '#ffe08a', '#d9a21f'),
  `<rect width="120" height="120" fill="url(#shield-knight-bg)"/>
<circle cx="60" cy="52" r="42" fill="#fff" opacity="0.12"/>
<path d="M76 38c24-4 28 30 14 48 2-18-6-26-14-28z" fill="#f2c14e"/>
<path d="M18 120c0-28 16-40 42-40s42 12 42 40z" fill="url(#shield-knight-armor)"/>
<path d="M34 86c10 8 42 8 52 0" stroke="url(#shield-knight-gold)" stroke-width="5" fill="none" stroke-linecap="round"/>
<ellipse cx="29" cy="90" rx="15" ry="9" fill="url(#shield-knight-armor)" stroke="url(#shield-knight-gold)" stroke-width="3"/>
<ellipse cx="91" cy="90" rx="15" ry="9" fill="url(#shield-knight-armor)" stroke="url(#shield-knight-gold)" stroke-width="3"/>
<path d="M60 90l-6 8h12z" fill="#e8b93c"/>
${face('#ffd9b8', '#2b3a7a', true)}
<path d="M38 50c-2-24 12-28 22-28s24 4 22 28c-6-12-14-18-22-18s-16 6-22 18z" fill="#f2c14e"/>
<path d="M36 44c0-20 14-26 24-26s24 6 24 26l-5-3c-4-8-10-12-19-12s-15 4-19 12z" fill="url(#shield-knight-armor)" stroke="#9fb0c6" stroke-width="1.5"/>
<path d="M36 44l-3 14 7-4zM84 44l3 14-7-4z" fill="#c9d4e3" stroke="#9fb0c6" stroke-width="1.5"/>
<path d="M40 38c10-4 30-4 40 0" stroke="url(#shield-knight-gold)" stroke-width="4" fill="none"/>
<path d="M60 24c-8-14 8-18 16-10-8 0-10 6-10 12z" fill="url(#shield-knight-gold)"/>
<path d="M8 74h38v28c0 12-19 18-19 18s-19-6-19-18z" fill="url(#shield-knight-armor)" stroke="url(#shield-knight-gold)" stroke-width="4" stroke-linejoin="round"/>
<rect x="25" y="78" width="4" height="36" fill="url(#shield-knight-gold)"/><rect x="12" y="90" width="30" height="4" fill="url(#shield-knight-gold)"/>`);

const flameSwordsman = doc(
  grad('flame-swordsman-bg', '#c8451f', '#3a0f14') + grad('flame-swordsman-blade', '#fff4d0', '#ff8a2a') + grad('flame-swordsman-hair', '#ff9a2e', '#d1281c'),
  `<rect width="120" height="120" fill="url(#flame-swordsman-bg)"/>
<circle cx="60" cy="56" r="40" fill="#ffb23e" opacity="0.18"/>
<g transform="rotate(32 60 60)"><path d="M92 -4l9 8-3 60-6 6-6-6z" fill="url(#flame-swordsman-blade)" stroke="#8a2210" stroke-width="2"/>
<path d="M88 66h18v5H88z" fill="#5a2a14"/><path d="M92 66h10v26h-10z" fill="#3b2418"/></g>
<path d="M18 120c0-28 16-40 42-40s42 12 42 40z" fill="#b8332a"/>
<path d="M30 120c0-14 8-26 16-30l14 14 14-14c8 4 16 16 16 30z" fill="#6a2418"/>
<path d="M44 82l16 18 16-18" stroke="#ffb23e" stroke-width="4" fill="none"/>
<path d="M22 96c0-10 10-16 18-14l-4 14zM98 96c0-10-10-16-18-14l4 14z" fill="#8c5a2e"/>
${face('#f5c49a', '#3a1a10', false)}
<path d="M34 54c-8-8-4-22 6-30-2 8 2 12 6 12 0-12 6-22 14-24-2 8 2 14 6 16 4-8 12-12 18-12-2 8 0 12 4 14 6-4 12-4 14-2-6 6-6 12-2 18 6 6 6 14 2 20-2-10-8-14-14-14-8-6-12-12-18-12-10 0-22 6-36 14z" fill="url(#flame-swordsman-hair)"/>
<path d="M36 34h48v7H36z" fill="#fff4d0"/><path d="M36 34l-8 10 8 0zM84 34l8 10-8 0z" fill="#fff4d0"/>
<path d="M60 26c-4 6 0 10 0 10s6-4 0-10z" fill="#fff7a8"/>`);

const starMage = doc(
  grad('star-mage-bg', '#3a3f9e', '#0b0f33') + grad('star-mage-hat', '#3a4fd0', '#1a1f6e') + grad('star-mage-orb', '#fff7b0', '#ffb520'),
  `<rect width="120" height="120" fill="url(#star-mage-bg)"/>
<path d="M14 24l2 5 5 1-4 4 1 5-4-3-4 3 1-5-4-4 5-1zM100 20l1.5 4 4 .8-3 3 .8 4-3.3-2.4-3.3 2.4.8-4-3-3 4-.8zM104 70l1 3 3 .6-2.2 2.2.6 3-2.4-1.8-2.4 1.8.6-3-2.2-2.2 3-.6z" fill="#ffe27a"/>
<path d="M14 120c0-28 16-40 46-40s46 12 46 40z" fill="url(#star-mage-hat)"/>
<path d="M36 90l24 12 24-12" stroke="#ffd34a" stroke-width="4" fill="none"/>
<circle cx="60" cy="102" r="5" fill="#ffd34a"/>
<path d="M24 104l2 4 4 .6-3 3 .7 4-3.7-2-3.7 2 .7-4-3-3 4-.6zM96 106l1.6 3.4 3.6.5-2.6 2.6.6 3.6-3.2-1.8-3.2 1.8.6-3.6-2.6-2.6 3.6-.5z" fill="#ffe27a"/>
${face('#f3c9a5', '#1d2a66', false)}
<path d="M38 50c-2-12 6-20 22-20s24 8 22 20c-4-6-10-12-22-12s-18 6-22 12z" fill="#2a2f8a"/>
<path d="M30 40c10-6 50-6 60 0-2 6-14 10-30 10S32 46 30 40z" fill="url(#star-mage-hat)" stroke="#ffd34a" stroke-width="2"/>
<path d="M42 38C44 22 56 8 78 2c-4 8-4 16-2 26 2 4 0 8-2 10z" fill="url(#star-mage-hat)"/>
<path d="M44 34c10 4 24 4 34 0" stroke="#ffd34a" stroke-width="4" fill="none"/>
<path d="M58 22l1.6 3.6 3.8.5-2.8 2.7.7 3.7-3.3-1.9-3.3 1.9.7-3.7-2.8-2.7 3.8-.5z" fill="#ffe27a"/>
<circle cx="96" cy="92" r="14" fill="url(#star-mage-orb)" opacity="0.4"/>
<circle cx="96" cy="92" r="9" fill="url(#star-mage-orb)" stroke="#fff" stroke-width="1.5"/>
<path d="M96 86l1.4 3.4 3.4.4-2.6 2.4.8 3.4-3-1.8-3 1.8.8-3.4-2.6-2.4 3.4-.4z" fill="#fff"/>`);

const galeRanger = doc(
  grad('gale-ranger-bg', '#3fb8a0', '#0d3a3a') + grad('gale-ranger-hood', '#8be04a', '#3d9a2a') + grad('gale-ranger-hair', '#e8a23a', '#a85f1c'),
  `<rect width="120" height="120" fill="url(#gale-ranger-bg)"/>
<path d="M0 30c14-4 26 4 40 0M80 18c14 4 26-2 40 2M0 98c18-6 30 4 44 0" stroke="#fff" stroke-width="3" opacity="0.25" fill="none" stroke-linecap="round"/>
<path d="M74 42c22 4 28 38 6 62 6-20 0-34-6-40z" fill="url(#gale-ranger-hair)"/>
<path d="M18 120c0-26 16-40 42-40s42 14 42 40z" fill="#c98a3c"/>
<path d="M30 120c2-14 10-24 30-24s28 10 30 24z" fill="#e8c27a"/>
<path d="M36 84l24 16 24-16" stroke="url(#gale-ranger-hood)" stroke-width="7" fill="none" stroke-linejoin="round"/>
<path d="M22 118l22-28M98 118L76 90" stroke="#6a3f1a" stroke-width="4" opacity="0.8"/>
${face('#ffd9b8', '#14503f', true)}
<path d="M36 48c0-20 12-28 24-28s24 8 24 28c-4-8-8-14-12-16-6 8-24 8-30 0z" fill="url(#gale-ranger-hair)"/>
<path d="M32 52c-2-28 14-38 28-38s30 10 28 38l-8-4c0-14-8-22-20-22s-20 8-20 22z" fill="url(#gale-ranger-hood)" stroke="#2e7a22" stroke-width="1.5"/>
<path d="M82 24l26-16-8 24z" fill="#ff5a4a"/><path d="M82 24l18-10-4 12z" fill="#ffd34a"/>
<path d="M12 22c-8 24-8 56 0 80" stroke="#6a3f1a" stroke-width="5" fill="none" stroke-linecap="round"/>
<path d="M12 22l0 80" stroke="#fff" stroke-width="1.2" opacity="0.8"/>
<path d="M14 98h38" stroke="#9a6a3a" stroke-width="2.4"/><path d="M50 94l10 4-10 4z" fill="#e0e6ee"/><path d="M14 98l-3-4M14 98l-3 4" stroke="#ff5a4a" stroke-width="2"/>`);

const shadowBlade = doc(
  grad('shadow-blade-bg', '#6a2fa8', '#150a30') + grad('shadow-blade-hood', '#8a3fd8', '#3a1470') + grad('shadow-blade-steel', '#ffffff', '#9fb0c6'),
  `<rect width="120" height="120" fill="url(#shadow-blade-bg)"/>
<circle cx="60" cy="54" r="40" fill="#d36bff" opacity="0.16"/>
<path d="M16 120c0-26 16-40 44-40s44 14 44 40z" fill="#2a1450"/>
<path d="M34 84c6 10 46 10 52 0l4 8c-10 12-50 12-60 0z" fill="#d93f9a"/>
<path d="M60 96l-8 24h16z" fill="#1a0a36"/>
<circle cx="60" cy="52" r="23" fill="#1a0a36"/>
<rect x="38" y="48" width="44" height="14" rx="6" fill="#ffd9b8"/>
<ellipse cx="50" cy="55" rx="4" ry="4.4" fill="#ff3fae"/><ellipse cx="70" cy="55" rx="4" ry="4.4" fill="#ff3fae"/>
<circle cx="51.2" cy="53.6" r="1.4" fill="#fff"/><circle cx="71.2" cy="53.6" r="1.4" fill="#fff"/>
<path d="M44 50l7 3M76 50l-7 3" stroke="#1a0a36" stroke-width="2.4" stroke-linecap="round"/>
<path d="M36 60c4 12 12 18 24 18s20-6 24-18c-6 4-14 6-24 6s-18-2-24-6z" fill="#d93f9a"/>
<path d="M30 52c-2-26 12-38 30-38s32 12 30 38l-8-2c-2-10-6-18-22-18s-20 8-22 18z" fill="url(#shadow-blade-hood)" stroke="#c88cff" stroke-width="1.5"/>
<path d="M60 14l-12 8h24z" fill="#3a1470"/>
<path d="M86 30c6-6 14-6 18 0-8 0-12 4-14 10z" fill="#d93f9a"/>
<g transform="rotate(-38 28 94)"><path d="M22 52l6-2 6 2 2 40h-16z" fill="url(#shadow-blade-steel)" stroke="#5a4a80" stroke-width="1.5"/><rect x="18" y="92" width="20" height="5" fill="#d93f9a"/><rect x="25" y="97" width="6" height="14" fill="#2a1450"/></g>
<g transform="rotate(38 92 94)"><path d="M86 52l6-2 6 2 2 40h-16z" fill="url(#shadow-blade-steel)" stroke="#5a4a80" stroke-width="1.5"/><rect x="82" y="92" width="20" height="5" fill="#d93f9a"/><rect x="89" y="97" width="6" height="14" fill="#2a1450"/></g>`);

const dawnPriest = doc(
  grad('dawn-priest-bg', '#ffb35a', '#7a2f3a') + grad('dawn-priest-robe', '#fffbe8', '#f6c860') + grad('dawn-priest-halo', '#fff7a8', '#ffb520'),
  `<rect width="120" height="120" fill="url(#dawn-priest-bg)"/>
<path d="M60 56L4 20M60 56L28 0M60 56L60 0M60 56L92 0M60 56L116 20" stroke="#fff" stroke-width="7" opacity="0.14" stroke-linecap="round"/>
<path d="M16 120c0-26 16-40 44-40s44 14 44 40z" fill="url(#dawn-priest-robe)"/>
<path d="M44 82l16 20 16-20" fill="none" stroke="#e8902a" stroke-width="5" stroke-linejoin="round"/>
<path d="M60 100v20" stroke="#e8902a" stroke-width="5"/>
<path d="M22 96c10 4 18 10 22 24M98 96c-10 4-18 10-22 24" stroke="#e8c27a" stroke-width="3" fill="none"/>
<circle cx="60" cy="100" r="5" fill="#ff7a3a" stroke="#fff" stroke-width="1.5"/>
${face('#f6cfa8', '#5a3a14', false)}
<path d="M38 48c0-18 10-26 22-26s22 8 22 26c-4-6-8-12-12-14-8 6-20 6-28 0-2 4-2 10-4 14z" fill="#d89a4a"/>
<path d="M38 48l-4 12 6-2zM82 48l4 12-6-2z" fill="#d89a4a"/>
<ellipse cx="60" cy="14" rx="20" ry="6.5" fill="none" stroke="url(#dawn-priest-halo)" stroke-width="5"/>
<ellipse cx="60" cy="14" rx="20" ry="6.5" fill="none" stroke="#fff" stroke-width="1.4" opacity="0.8"/>
<rect x="100" y="34" width="5" height="86" rx="2.5" fill="#9a6a3a"/>
<circle cx="102.5" cy="30" r="12" fill="url(#dawn-priest-halo)" stroke="#fff" stroke-width="2"/>
<circle cx="102.5" cy="30" r="5" fill="#fff"/>`);

const forestGuardian = doc(
  grad('forest-guardian-bg', '#5a8a3a', '#14261a') + grad('forest-guardian-bark', '#a8743c', '#5a3a1c') + grad('forest-guardian-moss', '#9fe05a', '#3f8a2a'),
  `<rect width="120" height="120" fill="url(#forest-guardian-bg)"/>
<path d="M0 10c10 0 14 8 24 8M96 6c10 4 14 10 24 10M0 106c8-4 14 0 20 6" stroke="#cfe88a" stroke-width="3" opacity="0.3" fill="none" stroke-linecap="round"/>
<path d="M6 120c0-30 14-42 54-42s54 12 54 42z" fill="url(#forest-guardian-bark)"/>
<path d="M12 96c-2-14 8-22 22-20 4 6 2 16-6 22zM108 96c2-14-8-22-22-20-4 6-2 16 6 22z" fill="url(#forest-guardian-moss)"/>
<path d="M34 88l26 10 26-10" stroke="#3a2410" stroke-width="4" fill="none"/>
<path d="M60 98v22" stroke="#3a2410" stroke-width="4"/>
<circle cx="60" cy="100" r="5" fill="url(#forest-guardian-moss)" stroke="#3a2410" stroke-width="1.5"/>
${face('#e0a878', '#1a2a10', false)}
<path d="M42 62c2 20 8 26 18 26s16-6 18-26c-4 8-10 12-18 12s-14-4-18-12z" fill="#7a4a24"/>
<path d="M38 48c0-16 8-24 22-24s22 8 22 24c-6-6-12-10-22-10s-16 4-22 10z" fill="#7a4a24"/>
<path d="M36 40c-8-4-12-14-10-24 4 6 8 8 14 8M84 40c8-4 12-14 10-24-4 6-8 8-14 8" fill="#8c5a2c" stroke="#5a3a1c" stroke-width="2"/>
<path d="M26 16c-6-2-8-8-6-12 4 2 6 6 6 12zM94 16c6-2 8-8 6-12-4 2-6 6-6 12z" fill="url(#forest-guardian-moss)"/><path d="M30 28l-10-2M33 20l-8-8M90 28l10-2M87 20l8-8" stroke="#5a3a1c" stroke-width="3" stroke-linecap="round"/>
<path d="M42 28c4-4 12-6 18-6s14 2 18 6c-8-2-12-2-18-2s-10 0-18 2z" fill="url(#forest-guardian-moss)"/>
<circle cx="92" cy="94" r="22" fill="url(#forest-guardian-bark)" stroke="#3a2410" stroke-width="4"/>
<circle cx="92" cy="94" r="15" fill="none" stroke="#c89a5a" stroke-width="2"/>
<path d="M92 80c10 6 10 20 0 28-10-8-10-22 0-28z" fill="url(#forest-guardian-moss)" stroke="#2e6a22" stroke-width="1.5"/>
<path d="M92 84v22" stroke="#2e6a22" stroke-width="1.5"/>`);

const frostQueen = doc(
  grad('frost-queen-bg', '#7fd0ff', '#1a3f8a') + grad('frost-queen-gown', '#ffffff', '#9fd6ff') + grad('frost-queen-ice', '#e8faff', '#5ac8ff') + grad('frost-queen-hair', '#f0fbff', '#9fd0f0'),
  `<rect width="120" height="120" fill="url(#frost-queen-bg)"/>
<path d="M20 20l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM98 56l1.6 5 5 1.6-5 1.6-1.6 5-1.6-5-5-1.6 5-1.6z" fill="#fff" opacity="0.7"/>
<path d="M34 46c-14 16-14 46-6 70l14-4V60zM86 46c14 16 14 46 6 70l-14-4V60z" fill="url(#frost-queen-hair)"/>
<path d="M18 120c0-26 16-40 42-40s42 14 42 40z" fill="url(#frost-queen-gown)"/>
<path d="M30 86l8 12 8-14 14 18 14-18 8 14 8-12" fill="#5ac8ff" opacity="0.55"/>
<path d="M36 84c8 10 40 10 48 0" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>
<path d="M60 96l5 8-5 8-5-8z" fill="url(#frost-queen-ice)" stroke="#2f8ad8" stroke-width="1.5"/>
${face('#fde4d6', '#1f5fc8', true)}
<path d="M36 52c-2-22 10-32 24-32s26 10 24 32c-4-10-10-18-24-18s-20 8-24 18z" fill="url(#frost-queen-hair)"/>
<path d="M40 30l-4-18 12 12 6-18 6 18 6-18 6 18 12-12-4 18z" fill="url(#frost-queen-ice)" stroke="#2f8ad8" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M40 30h40" stroke="#fff" stroke-width="3"/>
<circle cx="60" cy="30" r="3.4" fill="#ff7ad9"/>
<rect x="99" y="44" width="4" height="76" rx="2" fill="#cfeaff" stroke="#6ab6f0" stroke-width="1"/>
<path d="M101 16l12 14-12 16-12-16z" fill="url(#frost-queen-ice)" stroke="#2f8ad8" stroke-width="2" stroke-linejoin="round"/>
<path d="M101 20l5 10-5 12-5-12z" fill="#fff" opacity="0.7"/>`);

const thunderValkyrie = doc(
  grad('thunder-valkyrie-bg', '#4a3d9c', '#121030') + grad('thunder-valkyrie-armor', '#ffe066', '#d97706') + grad('thunder-valkyrie-hair', '#fff3a8', '#e5a930'),
  `<rect width="120" height="120" fill="url(#thunder-valkyrie-bg)"/>
<path d="M18 14l-6 18h10l-8 20 20-26h-10l6-12zM96 18l-5 14h8l-6 16 16-20h-8l5-10z" fill="#ffe066" opacity="0.5"/>
<path d="M16 120c0-26 16-40 44-40s44 14 44 40z" fill="#2e3a78"/>
<path d="M26 92l34 14 34-14v28H26z" fill="url(#thunder-valkyrie-armor)"/>
${face('#ffe2c6', '#1e3a8a', true)}
<path d="M34 52c0-22 12-30 26-30s26 8 26 30c-6-10-14-16-26-16s-20 6-26 16z" fill="url(#thunder-valkyrie-hair)"/>
<path d="M26 34l-14-14 8 20 12-2zM94 34l14-14-8 20-12-2z" fill="#fff7cc" stroke="#d97706" stroke-width="2" stroke-linejoin="round"/>
<path d="M36 32h48l-6-10H42z" fill="url(#thunder-valkyrie-armor)" stroke="#7c2d12" stroke-width="1.5"/>
<rect x="92" y="56" width="6" height="60" rx="2" fill="#7c4a1e"/>
<rect x="82" y="42" width="26" height="18" rx="4" fill="#cbd5e1" stroke="#ffe066" stroke-width="2"/>`);

const starlightBard = doc(
  grad('starlight-bard-bg', '#7b3fa8', '#1f1042') + grad('starlight-bard-robe', '#f472b6', '#9d174d') + grad('starlight-bard-hair', '#fda4af', '#db2777'),
  `<rect width="120" height="120" fill="url(#starlight-bard-bg)"/>
<circle cx="24" cy="28" r="3" fill="#ffe066"/><circle cx="96" cy="22" r="4" fill="#a5f3fc"/><circle cx="102" cy="72" r="3" fill="#ffe066"/>
<path d="M16 120c0-26 16-40 44-40s44 14 44 40z" fill="url(#starlight-bard-robe)"/>
<path d="M38 84l22 16 22-16" stroke="#ffe066" stroke-width="4" fill="none"/>
${face('#ffe6d4', '#7e22ce', true)}
<path d="M34 52c-2-22 12-32 26-32s28 10 26 32c-4-10-12-16-26-16s-22 6-26 16z" fill="url(#starlight-bard-hair)"/>
<path d="M34 30c12-10 40-10 52 0l-6-12c-12-6-28-6-40 0z" fill="#4c1d95" stroke="#ffe066" stroke-width="2"/>
<path d="M84 68c14 0 22 10 22 24s-8 24-22 24c-8 0-12-6-12-14V82c0-8 4-14 12-14z" fill="none" stroke="#ffe066" stroke-width="4"/>
<path d="M82 72v40M88 72v40M94 74v36" stroke="#fff7cc" stroke-width="1.5"/>`);

const stormDuelist = doc(
  grad('storm-duelist-bg', '#1e40af', '#0b1026') + grad('storm-duelist-coat', '#38bdf8', '#1d4ed8') + grad('storm-duelist-hair', '#e0f2fe', '#60a5fa'),
  `<rect width="120" height="120" fill="url(#storm-duelist-bg)"/>
<path d="M12 22l22 14-14 10 20 14" stroke="#7dd3fc" stroke-width="3" fill="none" opacity="0.5"/>
<path d="M16 120c0-26 16-40 44-40s44 14 44 40z" fill="url(#storm-duelist-coat)"/>
<path d="M40 82l20 18 20-18" stroke="#0f172a" stroke-width="5" fill="none"/>
${face('#f7d4b2', '#0284c7', false)}
<path d="M32 50l6-24 14 10 10-18 10 16 16-10 4 26c-8-10-16-14-30-14s-22 4-30 14z" fill="url(#storm-duelist-hair)"/>
<path d="M14 66l24 44M106 66l-24 44" stroke="#7dd3fc" stroke-width="5" stroke-linecap="round"/>
<path d="M14 66l24 44M106 66l-24 44" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`);

const emberGunner = doc(
  grad('ember-gunner-bg', '#9a3412', '#260b07') + grad('ember-gunner-coat', '#ea580c', '#7c2d12') + grad('ember-gunner-hair', '#451a03', '#1c0a00'),
  `<rect width="120" height="120" fill="url(#ember-gunner-bg)"/>
<circle cx="96" cy="28" r="14" fill="#fb923c" opacity="0.35"/>
<path d="M16 120c0-26 16-40 44-40s44 14 44 40z" fill="url(#ember-gunner-coat)"/>
<path d="M36 82l24 14 24-14" stroke="#fbbf24" stroke-width="4" fill="none"/>
${face('#f4cca4', '#7c2d12', false)}
<path d="M34 48c0-20 12-28 26-28s26 8 26 28c-8-8-16-12-26-12s-18 4-26 12z" fill="url(#ember-gunner-hair)"/>
<rect x="36" y="34" width="48" height="10" rx="4" fill="#92400e" stroke="#fbbf24" stroke-width="1.5"/>
<circle cx="48" cy="39" r="5" fill="#38bdf8" stroke="#fbbf24" stroke-width="2"/>
<circle cx="72" cy="39" r="5" fill="#38bdf8" stroke="#fbbf24" stroke-width="2"/>
<rect x="78" y="80" width="36" height="14" rx="4" fill="#334155" stroke="#fbbf24" stroke-width="2"/>
<circle cx="114" cy="87" r="6" fill="#ff7a29"/>`);

const glacierPaladin = doc(
  grad('glacier-paladin-bg', '#0e7490', '#0b192c') + grad('glacier-paladin-armor', '#e0f2fe', '#38bdf8') + grad('glacier-paladin-hair', '#f8fafc', '#93c5fd'),
  `<rect width="120" height="120" fill="url(#glacier-paladin-bg)"/>
<path d="M18 18l4 10 10 4-10 4-4 10-4-10-10-4 10-4zM100 26l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#e0f2fe" opacity="0.4"/>
<path d="M16 120c0-28 16-40 44-40s44 12 44 40z" fill="url(#glacier-paladin-armor)"/>
<path d="M36 84l24 14 24-14" stroke="#0284c7" stroke-width="5" fill="none"/>
<path d="M60 94l6 10-6 10-6-10z" fill="#bae6fd" stroke="#0369a1" stroke-width="1.5"/>
${face('#fde4d0', '#0369a1', true)}
<path d="M34 52c0-24 12-30 26-30s26 6 26 30c-6-10-14-14-26-14s-20 4-26 14z" fill="url(#glacier-paladin-hair)"/>
<path d="M40 34l8-16 12 10 12-10 8 16z" fill="url(#glacier-paladin-armor)" stroke="#0284c7" stroke-width="2" stroke-linejoin="round"/>
<path d="M8 72l20-8 20 8v26c0 12-20 20-20 20S8 110 8 98z" fill="url(#glacier-paladin-armor)" stroke="#0284c7" stroke-width="3" stroke-linejoin="round"/>
<path d="M28 70v42M14 90h28" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`);

const auroraOracle = doc(
  grad('aurora-oracle-bg', '#065f46', '#0f172a') + grad('aurora-oracle-robe', '#d1fae5', '#34d399') + grad('aurora-oracle-hair', '#ccfbf1', '#5eead4'),
  `<rect width="120" height="120" fill="url(#aurora-oracle-bg)"/>
<path d="M0 36c24-18 48 14 72-4s36-10 48 2" stroke="#5eead4" stroke-width="8" opacity="0.25" fill="none"/>
<path d="M16 120c0-26 16-40 44-40s44 14 44 40z" fill="url(#aurora-oracle-robe)"/>
<path d="M42 82l18 20 18-20" stroke="#059669" stroke-width="4.5" fill="none"/>
${face('#f6d4b8', '#047857', false)}
<path d="M36 50c0-20 10-28 24-28s24 8 24 28c-6-8-14-12-24-12s-18 4-24 12z" fill="url(#aurora-oracle-hair)"/>
<path d="M40 32c10-6 30-6 40 0" stroke="#34d399" stroke-width="4" fill="none" stroke-linecap="round"/>
<circle cx="60" cy="24" r="5" fill="#a7f3d0" stroke="#059669" stroke-width="2"/>
<rect x="98" y="34" width="5" height="86" rx="2.5" fill="#047857"/>
<path d="M100.5 14l10 14-10 14-10-14z" fill="#6ee7b7" stroke="#ecfdf5" stroke-width="2"/>`);

const winterBerserker = doc(
  grad('winter-berserker-bg', '#1e3a8a', '#0f172a') + grad('winter-berserker-fur', '#f1f5f9', '#94a3b8') + grad('winter-berserker-hair', '#cbd5e1', '#475569'),
  `<rect width="120" height="120" fill="url(#winter-berserker-bg)"/>
<path d="M12 120c0-28 16-42 48-42s48 14 48 42z" fill="#334155"/>
<path d="M16 92c12-10 76-10 88 0l-6 16c-20-6-56-6-76 0z" fill="url(#winter-berserker-fur)" stroke="#475569" stroke-width="2"/>
${face('#efc29a', '#1e3a8a', false)}
<path d="M32 52l6-26 14 12 8-18 10 18 14-12 4 26c-8-10-18-14-28-14s-20 4-28 14z" fill="url(#winter-berserker-hair)"/>
<path d="M44 62c4 10 28 10 32 0" stroke="#64748b" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M90 14l22 16-14 26-14-10z" fill="#bae6fd" stroke="#0284c7" stroke-width="2.5" stroke-linejoin="round"/>
<rect x="86" y="42" width="7" height="74" rx="3" fill="#78350f"/>`);

const moonMystic = doc(
  grad('moon-mystic-bg', '#4c3a9e', '#140c35') + grad('moon-mystic-robe', '#c4b5fd', '#6d4fc2') + grad('moon-mystic-hair', '#f1f5f9', '#a8b3c9'),
  `<rect width="120" height="120" fill="url(#moon-mystic-bg)"/>
<circle cx="92" cy="26" r="13" fill="#e5e7f5"/><circle cx="97" cy="22" r="11" fill="#4c3a9e"/>
<path d="M14 120c0-26 16-40 46-40s46 14 46 40z" fill="url(#moon-mystic-robe)"/>
<path d="M40 84l20 18 20-18" stroke="#e5e7f5" stroke-width="4.5" fill="none"/>
<path d="M60 96l5 8-5 8-5-8z" fill="#c4b5fd" stroke="#f1f5f9" stroke-width="1.5"/>
${face('#ffe6d6', '#5b3fb0', true)}
<path d="M34 54c-2-26 10-32 26-32s28 6 26 32c-6-10-14-14-26-14s-20 4-26 14z" fill="url(#moon-mystic-hair)"/>
<path d="M30 40c4-6 14-10 30-10s26 4 30 10l-6 4c-6-4-14-6-24-6s-18 2-24 6z" fill="#5b3fb0" stroke="#c4b5fd" stroke-width="2" stroke-linejoin="round"/>
<path d="M60 8l8 22H52z" fill="#6d4fc2" stroke="#c4b5fd" stroke-width="2" stroke-linejoin="round"/>
<path d="M62 14a6 6 0 1 0 4 8 5 5 0 1 1-4-8z" fill="#f1f5f9"/>`);

const curseBreaker = doc(
  grad('curse-breaker-bg', '#8a1c3a', '#2a0a14') + grad('curse-breaker-hood', '#e11d48', '#7f1230') + grad('curse-breaker-gold', '#ffe08a', '#d9a21f'),
  `<rect width="120" height="120" fill="url(#curse-breaker-bg)"/>
<circle cx="60" cy="52" r="40" fill="#ffd166" opacity="0.14"/>
<path d="M92 12c20 20 20 70 0 96" stroke="url(#curse-breaker-gold)" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M92 12v96" stroke="#fde68a" stroke-width="1.5"/>
<path d="M16 120c0-26 16-40 44-40s44 14 44 40z" fill="#4a0d1a"/>
<path d="M36 84c8 8 40 8 48 0" stroke="url(#curse-breaker-gold)" stroke-width="4.5" fill="none" stroke-linecap="round"/>
<path d="M60 90l-5 9 5 9 5-9z" fill="#ffd166" stroke="#b45309" stroke-width="1.5"/>
${face('#f6d3b6', '#7f1230', true)}
<path d="M32 58c-4-30 8-42 28-42s32 12 28 42l-8-6c0-14-8-24-20-24s-20 10-20 24z" fill="url(#curse-breaker-hood)" stroke="#ffd166" stroke-width="2" stroke-linejoin="round"/>
<path d="M44 38c6-6 26-6 32 0" stroke="#3a1a14" stroke-width="7" fill="none" stroke-linecap="round"/>
<path d="M54 14l6-8 6 8" stroke="#ffd166" stroke-width="3" fill="none" stroke-linejoin="round"/>`);

const voidWalker = doc(
  grad('void-walker-bg', '#4a1d8f', '#0d0620') + grad('void-walker-cloak', '#7e22ce', '#2a0f55') + grad('void-walker-hair', '#6b21a8', '#1e0b3a'),
  `<rect width="120" height="120" fill="url(#void-walker-bg)"/>
<circle cx="60" cy="52" r="36" fill="none" stroke="#e040fb" stroke-width="2" stroke-dasharray="6 5" opacity="0.5"/>
<path d="M10 20l40 40M110 10L74 50" stroke="#e040fb" stroke-width="2.5" opacity="0.55" stroke-linecap="round"/>
<path d="M12 120c0-28 16-42 48-42s48 14 48 42z" fill="url(#void-walker-cloak)"/>
<path d="M30 80c10 12 50 12 60 0l4 18c-20 12-48 12-68 0z" fill="#e040fb" stroke="#f5b8ff" stroke-width="2" stroke-linejoin="round"/>
${face('#e9cdb5', '#c026d3', false)}
<path d="M34 52c-2-22 8-30 26-30s28 8 26 30l-8-8-8 6-10-8-10 8-8-6z" fill="url(#void-walker-hair)"/>
<path d="M42 62c4 8 32 8 36 0l-4 20c-8 6-20 6-28 0z" fill="#e040fb" stroke="#f5b8ff" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M96 40l12 40" stroke="#f5b8ff" stroke-width="4" stroke-linecap="round"/><path d="M104 36l10 36" stroke="#e040fb" stroke-width="3" stroke-linecap="round"/>`);

const seraphHealer = doc(
  grad('seraph-healer-bg', '#fde68a', '#7c5cc4') + grad('seraph-healer-robe', '#ffffff', '#e9d5ff') + grad('seraph-healer-wing', '#ffffff', '#bfdbfe') + grad('seraph-healer-hair', '#fef3c7', '#f2c14e'),
  `<rect width="120" height="120" fill="url(#seraph-healer-bg)"/>
<circle cx="60" cy="50" r="44" fill="#fff" opacity="0.2"/>
<path d="M58 80C40 76 12 60 4 24c18 4 34 14 48 30zM62 80c18-4 46-20 54-56-18 4-34 14-48 30z" fill="url(#seraph-healer-wing)" stroke="#93c5fd" stroke-width="2" stroke-linejoin="round"/>
<path d="M14 36l22 20M106 36L84 56M10 50l26 16M110 50L84 66" stroke="#93c5fd" stroke-width="1.5" fill="none"/>
<path d="M18 120c0-26 16-40 42-40s42 14 42 40z" fill="url(#seraph-healer-robe)"/>
<path d="M44 84l16 14 16-14" stroke="#d9a21f" stroke-width="4.5" fill="none" stroke-linejoin="round"/>
<path d="M60 96l-4 6 4 6 4-6z" fill="#f2c14e" stroke="#b45309" stroke-width="1.5"/>
${face('#ffe3cf', '#2f6fb5', true)}
<path d="M36 52c-4-26 8-32 24-32s28 6 24 32c-4-10-12-16-24-16s-20 6-24 16z" fill="url(#seraph-healer-hair)"/>
<ellipse cx="60" cy="12" rx="17" ry="5" fill="none" stroke="url(#seraph-healer-hair)" stroke-width="3.5"/>`);

const tideWarden = doc(
  grad('tide-warden-bg', '#38bdf8', '#0c3a5c') + grad('tide-warden-armor', '#5eead4', '#0f766e') + grad('tide-warden-shell', '#fecdd3', '#fb7185'),
  `<rect width="120" height="120" fill="url(#tide-warden-bg)"/>
<path d="M0 96c14-8 26-8 40 0s26 8 40 0 26-8 40 0v24H0z" fill="#e0f2fe" opacity="0.35"/>
<path d="M0 104c14-8 26-8 40 0s26 8 40 0 26-8 40 0" stroke="#bae6fd" stroke-width="2.5" fill="none"/>
<path d="M98 8v86M90 18l8-12 8 12M88 30v-10M108 30v-10" stroke="#67e8f9" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M14 120c0-26 18-40 46-40s46 14 46 40z" fill="url(#tide-warden-armor)"/>
<path d="M40 84l20 12 20-12" stroke="#67e8f9" stroke-width="3.5" fill="none" stroke-linejoin="round"/>
${face('#e8c6a4', '#0e7490', false)}
<path d="M34 48c-2-22 10-30 26-30s28 8 26 30c-6-8-14-12-26-12s-20 4-26 12z" fill="#1e3a5f"/>
<path d="M36 40c4-14 14-20 24-20s20 6 24 20l-6-4-6 6-6-8-6 8-6-6-6 8-6-6z" fill="url(#tide-warden-armor)" stroke="#67e8f9" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M6 70c0-14 10-24 22-24s22 10 22 24c-8 10-36 10-44 0z" fill="url(#tide-warden-shell)" stroke="#be123c" stroke-width="2"/>
<path d="M28 48v28M17 54l6 20M39 54l-6 20" stroke="#be123c" stroke-width="1.6" fill="none"/>`);

const swampJaguar = doc(
  grad('swamp-jaguar-bg', '#2f6b4f', '#0b1f19') + grad('swamp-jaguar-fur', '#fbbf24', '#b45309') + grad('swamp-jaguar-muzzle', '#fef3c7', '#f2c14e'),
  `<rect width="120" height="120" fill="url(#swamp-jaguar-bg)"/>
<path d="M0 98c14-6 26-6 40 0s26 6 40 0 26-6 40 0v22H0z" fill="#134e3a" opacity="0.7"/>
<path d="M14 100l4-34M24 100l2-26M104 100l-4-34M94 100l-2-26" stroke="#4ade80" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
<circle cx="96" cy="22" r="3" fill="#bef264" opacity="0.8"/><circle cx="20" cy="30" r="2" fill="#bef264" opacity="0.6"/>
<path d="M26 40L22 12l22 12zM94 40l4-28-22 12z" fill="url(#swamp-jaguar-fur)" stroke="#78350f" stroke-width="2" stroke-linejoin="round"/>
<path d="M30 34l-2-14 12 8zM90 34l2-14-12 8z" fill="#451a03"/>
<path d="M60 98C30 98 18 76 20 52c2-20 18-30 40-30s38 10 40 30c2 24-10 46-40 46z" fill="url(#swamp-jaguar-fur)" stroke="#78350f" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M60 22v14M50 24l2 10M70 24l-2 10" stroke="#451a03" stroke-width="3.5" stroke-linecap="round"/>
<path d="M24 56l8 2M22 66l9-1M26 76l8-4M96 56l-8 2M98 66l-9-1M94 76l-8-4" stroke="#451a03" stroke-width="3" stroke-linecap="round"/>
<circle cx="34" cy="46" r="3" fill="none" stroke="#451a03" stroke-width="2.5"/><circle cx="86" cy="46" r="3" fill="none" stroke="#451a03" stroke-width="2.5"/>
<path d="M60 62c-18 0-26 8-24 20 2 12 12 18 24 18s22-6 24-18c2-12-6-20-24-20z" fill="url(#swamp-jaguar-muzzle)" stroke="#78350f" stroke-width="2"/>
<path d="M33 52c6-8 16-10 22-4-2 8-8 12-14 12-4 0-7-3-8-8zM87 52c-6-8-16-10-22-4 2 8 8 12 14 12 4 0 7-3 8-8z" fill="#1c1917"/>
<ellipse cx="45" cy="52" rx="6.5" ry="5" fill="#86efac"/><ellipse cx="75" cy="52" rx="6.5" ry="5" fill="#86efac"/>
<ellipse cx="45" cy="52" rx="1.8" ry="4.6" fill="#052e16"/><ellipse cx="75" cy="52" rx="1.8" ry="4.6" fill="#052e16"/>
<circle cx="47" cy="50" r="1.4" fill="#f0fdf4"/><circle cx="77" cy="50" r="1.4" fill="#f0fdf4"/>
<path d="M52 66h16l-8 9z" fill="#9f1239" stroke="#451a03" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M60 75v8M48 86q6 5 12-3 6 8 12 3" stroke="#451a03" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M50 84l-1 7M70 84l1 7" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
<path d="M38 74h-14M38 79l-12 3M82 74h14M82 79l12 3" stroke="#fef3c7" stroke-width="1.4" stroke-linecap="round"/>`);

const ART_DEFS = {
  'shield-knight': shieldKnight,
  'flame-swordsman': flameSwordsman,
  'star-mage': starMage,
  'gale-ranger': galeRanger,
  'shadow-blade': shadowBlade,
  'dawn-priest': dawnPriest,
  'forest-guardian': forestGuardian,
  'frost-queen': frostQueen,
  'thunder-valkyrie': thunderValkyrie,
  'starlight-bard': starlightBard,
  'storm-duelist': stormDuelist,
  'ember-gunner': emberGunner,
  'glacier-paladin': glacierPaladin,
  'aurora-oracle': auroraOracle,
  'winter-berserker': winterBerserker,
  'moon-mystic': moonMystic,
  'curse-breaker': curseBreaker,
  'void-walker': voidWalker,
  'seraph-healer': seraphHealer,
  'tide-warden': tideWarden,
  'swamp-jaguar': swampJaguar,
};

// aria-label is read from the catalog on every access, so it follows the active language.
const escapeAttr = (text) => text.replace(/[&"<>]/g, (c) => `&#${c.charCodeAt(0)};`);

export const HERO_ART = {};
for (const [id, svg] of Object.entries(ART_DEFS)) {
  Object.defineProperty(HERO_ART, id, {
    enumerable: true,
    get: () => svg.replace(/aria-label="[^"]*"/, () => `aria-label="${escapeAttr(t(`hero.${id}.name`))}"`),
  });
}
