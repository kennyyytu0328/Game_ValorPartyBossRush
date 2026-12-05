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
export const HUB_SCENE = Object.freeze({ sky: 0x191338, stage: 0x2c2a63 });

const CHAPTER_SCENES = Object.freeze({
  1: Object.freeze({ sky: 0x0f2e2a, stage: 0x1d4a40 }),
  2: Object.freeze({ sky: 0x2a0d10, stage: 0x4d2220 }),
  3: Object.freeze({ sky: 0x0c2440, stage: 0x1a3d5e }),
  4: Object.freeze({ sky: 0x1e0a36, stage: 0x3a1860 }),
});

export function chapterScene(chapter) {
  return CHAPTER_SCENES[chapter] ?? HUB_SCENE;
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

// Below this HSL saturation a colour is "neutral" (grey, near-white, slate): its hue is noise, so hue rules skip it.
// Near-white and slate blues score 0.16-0.22 in HSL, hence the value; every recipe colour is above 0.4.
export const NEUTRAL_SATURATION = 0.25;
export const isNeutral = (hex) => saturationOf(hex) < NEUTRAL_SATURATION;

const linearChannel = (c) => (c <= SRGB_LINEAR_CUTOFF
  ? c / SRGB_LINEAR_SLOPE
  : ((c + SRGB_OFFSET) / (1 + SRGB_OFFSET)) ** SRGB_GAMMA);

export function luminanceOf(hex) {
  const linear = unitChannels(hex).map(linearChannel);
  return roundMath(linear.reduce((sum, c, i) => sum + c * LUMA_WEIGHTS[i], 0));
}

const ROLE_SCENES = Object.freeze(Object.fromEntries(Object.entries(ROLE_HEX).map(([role, hex]) => [
  role,
  Object.freeze({ sky: mixHex(DARK_BASE, hex, ROLE_SKY_MIX), stage: mixHex(DARK_BASE, hex, ROLE_STAGE_MIX) }),
])));

export function roleBackdrop(role) {
  return ROLE_SCENES[role] ?? HUB_SCENE;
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
