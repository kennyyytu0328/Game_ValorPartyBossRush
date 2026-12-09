// Shared pieces of the chapter 6 (sunken ruins) models: the palette and small helpers. The palette is coral pink and
// shell over deep teal, with the glowing jellyfish blue kept for lights and lures only.
import { Group } from '../vendor/three-slim.js';
import { glowSprite } from '../model-kit.js';
import { hideOnDeath } from '../model-parts.js';

export const SEA_COLORS = {
  shell: 0xe8707e, shellDeep: 0x9a2c48, shellLight: 0xffb0b8, claw: 0xf58a94, belly: 0xf4d2c8,
  coralTeal: 0x2f9a9a, coralTealLight: 0x7fe0d0, coralPink: 0xff8fa0,
  teal: 0x1f7f86, tealDeep: 0x0f4a52, tealLight: 0x4fc4c0,
  jelly: 0x5ae0ff, jellyDeep: 0x2a90c8, pearl: 0xe8fbff,
  skin: 0xbfe6dc, skinShade: 0x7fb8b0, hair: 0x23b8a8, hairDeep: 0x0f6a68, violet: 0xa070ff, eyeGold: 0xffe36a,
  scale: 0x2a5fa0, scaleDeep: 0x122c58, scaleLight: 0x4a8ad0, bone: 0xe8f4f8, gum: 0xc04058,
  fish: 0xf08a3a, fishDeep: 0xb8461c, fishBelly: 0xffd09a,
};

// A soft glow halo that goes dark with the model: `size` at `at` on `parent`, marked hideOnDeath.
export function haloAt(parent, color, size, at) {
  const sprite = hideOnDeath(glowSprite(color, size));
  sprite.position.set(...at);
  parent.add(sprite);
  return sprite;
}

// An empty pivot group at `at` on `parent`, for a part that idle(t) turns.
export function pivotAt(parent, at) {
  const group = new Group();
  group.position.set(...at);
  parent.add(group);
  return group;
}
