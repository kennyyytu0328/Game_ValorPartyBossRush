// Backdrop colours for the 3D showcases. Pure data and helpers: no WebGL, so they can be unit-tested.
// Hues follow the chapter and role palettes in styles/themes.css; values are tuned separately for lit 3D scenes.

const BYTE = 0xff;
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

const channelsOf = (hex) => [(hex >> 16) & BYTE, (hex >> 8) & BYTE, hex & BYTE];

export function mixHex(from, to, t) {
  const a = channelsOf(from);
  const b = channelsOf(to);
  const [r, g, bl] = a.map((value, i) => Math.round(value + (b[i] - value) * t));
  return (r << 16) | (g << 8) | bl;
}

const ROLE_SCENES = Object.freeze(Object.fromEntries(Object.entries(ROLE_HEX).map(([role, hex]) => [
  role,
  Object.freeze({ sky: mixHex(DARK_BASE, hex, ROLE_SKY_MIX), stage: mixHex(DARK_BASE, hex, ROLE_STAGE_MIX) }),
])));

export function roleBackdrop(role) {
  return ROLE_SCENES[role] ?? HUB_SCENE;
}
