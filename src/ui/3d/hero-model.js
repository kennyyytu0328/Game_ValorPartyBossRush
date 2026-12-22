// Builds a hero's 3D model from its row in hero-styles.js: the painted materials every hero shares, then the rig for its body.
import { DoubleSide } from './vendor/three-slim.js';
import { mat } from './model-parts.js';
import { HERO_STYLE } from './hero-styles.js';
import { createSkinTexture } from './textures.js';
import { BYTE, channelsOf } from './palette.js';
import { ROLE_RING } from './shared-overlays.js';
import { createQuadrupedRig } from './hero-quadruped.js';
import { createCuteRig } from './hero-cute.js';

const GRADIENT_SPREAD = 0.3;
const HAIR_ROUGHNESS = 0.88;
const SKIN_SEEDS = Object.freeze({ skin: 31, hair: 37, cape: 41 });

const channelHex = (value) => Math.round(value).toString(16).padStart(2, '0');
const stopOf = (channels) => `#${channels.map(channelHex).join('')}`;

function gradientStops(color) {
  const channels = channelsOf(color);
  const delta = channels.map((c) => GRADIENT_SPREAD * Math.min(c, BYTE - c));
  return {
    top: stopOf(channels.map((c, i) => c + delta[i])),
    bottom: stopOf(channels.map((c, i) => c - delta[i])),
  };
}

function gradientTexture(color, pattern, seed) {
  return createSkinTexture({ ...gradientStops(color), pattern, seed });
}

// Fresh materials per rig: dimming and flashing mutate them. The textures are cached and shared.
export function heroMaterials(style) {
  const painted = (color, pattern, seed, roughness, extra = {}) => mat(0xffffff, {
    map: gradientTexture(color, pattern, seed), roughness, metalness: 0, flat: false, ...extra,
  });
  return {
    cape: painted(style.cape, 'cloth', SKIN_SEEDS.cape, 0.84, { side: DoubleSide }),
    skin: painted(style.skin, 'none', SKIN_SEEDS.skin, 0.72),
    hair: painted(style.hair, 'none', SKIN_SEEDS.hair, HAIR_ROUGHNESS),
  };
}

export function createHeroModel(hero) {
  const style = HERO_STYLE[hero.id];
  if (!style) throw new Error(`missing appearance: hero style ${hero.id}`);
  if (ROLE_RING[hero.role] === undefined) throw new Error(`missing appearance: role ring ${hero.role}`);
  const build = style.body === 'quadruped' ? createQuadrupedRig : createCuteRig;
  return build(hero, style, heroMaterials(style));
}
