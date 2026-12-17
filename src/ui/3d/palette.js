// Backdrop colours for the 3D showcases. Pure data and helpers: no WebGL, so they can be unit-tested.
// Hues follow the chapter and role palettes in styles/themes.css; values are tuned separately for lit 3D scenes.

import { WHITE } from './constants.js';

export const BYTE = 0xff;
const DARK_BASE = 0x0d1024;
const ROLE_SKY_MIX = 0.2;
const ROLE_STAGE_MIX = 0.38;

export const ROLE_HEX = Object.freeze({
  tank: 0x3b82f6,
  fighter: 0xef4444,
  assassin: 0xa855f7,
  mage: 0x06b6d4,
  marksman: 0x22c55e,
  support: 0xf59e0b,
});

// Hub screens (title, hero roster) sit in arcane indigo so no chapter looks like "the default".
export const HUB_SCENE = Object.freeze({ sky: 0x191338, stage: 0x2c2a63, tone: 'dark' });

// `sky` and `stage` colour the showcase platforms and fallback backdrops; `tone` is the chapter's brightness
// (bright chapters 1, 3 and 5, dark chapters 2, 4, 6 and 7), matching the scene recipes the maps and stages draw from.
const CHAPTER_SCENES = Object.freeze({
  1: Object.freeze({ sky: 0x5aa4dc, stage: 0x3f7a3e, tone: 'bright' }),
  2: Object.freeze({ sky: 0x2a0d10, stage: 0x4d2220, tone: 'dark' }),
  3: Object.freeze({ sky: 0x8fb4e4, stage: 0x4a6a8a, tone: 'bright' }),
  4: Object.freeze({ sky: 0x1e0a36, stage: 0x3a1860, tone: 'dark' }),
  5: Object.freeze({ sky: 0xc8b078, stage: 0x7a6a4a, tone: 'bright' }),
  6: Object.freeze({ sky: 0x06303a, stage: 0x1c5a60, tone: 'dark' }),
  7: Object.freeze({ sky: 0x1a2410, stage: 0x4a4426, tone: 'dark' }),
});

export function chapterScene(chapter) {
  const scene = CHAPTER_SCENES[chapter];
  if (!scene) throw new Error(`missing appearance: chapter scene ${chapter}`);
  return scene;
}

export const channelsOf = (hex) => [(hex >> 16) & BYTE, (hex >> 8) & BYTE, hex & BYTE];

// Canvas colour string: '#rrggbb', or rgba(...) when alpha is below 1.
export const css = (hex, alpha = 1) => {
  if (alpha >= 1) return `#${hex.toString(16).padStart(6, '0')}`;
  const [r, g, b] = channelsOf(hex);
  return `rgba(${r},${g},${b},${alpha})`;
};

export function mixHex(from, to, t) {
  const a = channelsOf(from);
  const b = channelsOf(to);
  const [r, g, bl] = a.map((value, i) => Math.round(value + (b[i] - value) * t));
  return (r << 16) | (g << 8) | bl;
}

// Colour maths. Results are rounded so exact inputs (primaries, white) give exact outputs.
const FULL_CIRCLE = 360;
const HUE_SECTOR = 60;
const HUE_GREEN_OFFSET = 2;
const HUE_BLUE_OFFSET = 4;
const MATH_DECIMALS = 6;
const SRGB_LINEAR_CUTOFF = 0.04045;
const SRGB_LINEAR_SLOPE = 12.92;
const SRGB_OFFSET = 0.055;
const SRGB_GAMMA = 2.4;
const LUMA_WEIGHTS = Object.freeze([0.2126, 0.7152, 0.0722]);

const roundMath = (value) => Number(value.toFixed(MATH_DECIMALS));
const unitChannels = (hex) => channelsOf(hex).map((c) => c / BYTE);

export function hueOf(hex) {
  const [r, g, b] = unitChannels(hex);
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  if (delta === 0) return 0;
  let sector;
  if (max === r) sector = ((g - b) / delta + 6) % 6;
  else if (max === g) sector = (b - r) / delta + HUE_GREEN_OFFSET;
  else sector = (r - g) / delta + HUE_BLUE_OFFSET;
  return roundMath((sector * HUE_SECTOR) % FULL_CIRCLE);
}

export function hueDistance(a, b) {
  const gap = Math.abs(hueOf(a) - hueOf(b));
  return roundMath(Math.min(gap, FULL_CIRCLE - gap));
}

export function saturationOf(hex) {
  const [r, g, b] = unitChannels(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta === 0) return 0;
  const lightness = (max + min) / 2;
  return roundMath(delta / (1 - Math.abs(2 * lightness - 1)));
}

const linearChannel = (c) => (c <= SRGB_LINEAR_CUTOFF
  ? c / SRGB_LINEAR_SLOPE
  : ((c + SRGB_OFFSET) / (1 + SRGB_OFFSET)) ** SRGB_GAMMA);

export function luminanceOf(hex) {
  const linear = unitChannels(hex).map(linearChannel);
  return roundMath(linear.reduce((sum, c, i) => sum + c * LUMA_WEIGHTS[i], 0));
}

const ROLE_SCENES = Object.freeze(Object.fromEntries(Object.entries(ROLE_HEX).map(([role, hex]) => [
  role,
  Object.freeze({ sky: mixHex(DARK_BASE, hex, ROLE_SKY_MIX), stage: mixHex(DARK_BASE, hex, ROLE_STAGE_MIX), tone: 'dark' }),
])));

export function roleBackdrop(role) {
  const scene = ROLE_SCENES[role];
  if (!scene) throw new Error(`missing appearance: role backdrop ${role}`);
  return scene;
}

// Sandstone in a bright scene, lilac-grey in a dark one: the stone colour every prop in a scene shares.
const STONE_WHITE_DARK = 0.62;
const STONE_WHITE_BRIGHT = 0.12;
const HUE_LIGHTEN = 0.4;

export const stoneTint = (recipe) => (recipe.tone === 'dark'
  ? mixHex(recipe.dominant, WHITE, STONE_WHITE_DARK)
  : mixHex(recipe.secondaryA, WHITE, STONE_WHITE_BRIGHT));

// Hues that crystals and shards cycle through: secondary blue-ish, a lightened dominant, and the accent.
export const crystalHues = (recipe) => [recipe.secondaryA, mixHex(recipe.dominant, WHITE, HUE_LIGHTEN), recipe.accent];

// OKLCH chroma (Ottosson's OKLab): how colourful a colour looks, independent of its lightness.
const OKLAB_LMS = Object.freeze([
  Object.freeze([0.4122214708, 0.5363325363, 0.0514459929]),
  Object.freeze([0.2119034982, 0.6806995451, 0.1073969566]),
  Object.freeze([0.0883024619, 0.2817188376, 0.6299787005]),
]);
const OKLAB_AB = Object.freeze([
  Object.freeze([1.9779984951, -2.428592205, 0.4505937099]),
  Object.freeze([0.0259040371, 0.7827717662, -0.8086757660]),
]);

export function chromaOf(hex) {
  const linear = unitChannels(hex).map(linearChannel);
  const [l, m, s] = OKLAB_LMS.map((row) => Math.cbrt(row.reduce((sum, w, i) => sum + w * linear[i], 0)));
  const [a, b] = OKLAB_AB.map(([wl, wm, ws]) => wl * l + wm * m + ws * s);
  return roundMath(Math.hypot(a, b));
}

// Below this chroma a colour is "neutral" (grey, snow, slate): its hue is noise, so hue rules skip it.
// HSL saturation cannot draw this line: it inflates near white and near black.
export const NEUTRAL_CHROMA = 0.03;
export const isNeutral = (hex) => chromaOf(hex) < NEUTRAL_CHROMA;
