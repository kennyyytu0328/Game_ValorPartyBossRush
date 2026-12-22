// Sticky Slime (7-2), parts: a wide glassy jelly dome with a dripping skirt, a pale nucleus with swallowed treasure round
// it, a cheeky face, a sprout on top, two jelly nubs for arms and the puddle it sits in. Every list here is a set of merge
// parts (vertex colours) built once and handed to vertexMesh by the model file. The face points to +z.
import { CylinderGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { vertexMesh } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { TAU, WHITE } from '../constants.js';
import { pivotAt } from './sea-ruins-parts.js';

export const SLIME_COLORS = {
  jelly: 0xa8f0fa, jellyDeep: 0x3aa0d8, nucleus: 0xfff6c4, lid: 0x74cfe8, iris: 0x2a78e0, cheek: 0xff9ab4, mouth: 0x3a2850, tongue: 0xff8fa8, tooth: 0xffffff,
  sprout: 0x4fae3a, sproutLight: 0x9ae05a, coin: 0xffd24a, bone: 0xfff4d8, puddle: 0x46b4cc,
};
const C = SLIME_COLORS;

export const SHELL = { rx: 1.5, ry: 1.22, y: 1.12 };
export const EYES = { x: 0.54, y: 1.42, radius: 0.43, sink: 0.24 };
export const NUCLEUS = { y: 0.95, z: -0.25 };
export const ARM = { x: 1.4, y: 0.86, z: 0.45 };
export const GLOW_EMISSIVE = 0.45;
const DRIPS = 9;
const BUBBLES = [[-0.95, 1.7, 0.09], [1.02, 1.6, 0.07], [-0.2, 2.02, 0.08], [0.35, 2.05, 0.05], [1.15, 1.05, 0.06], [-1.2, 1.1, 0.07]];

// Depth of the jelly's front at (x, y), so the face lies on it.
export const frontAt = (x, y) => SHELL.rx * Math.sqrt(Math.max(0, 1 - (x / SHELL.rx) ** 2 - ((y - SHELL.y) / SHELL.ry) ** 2));

// The dome: flat below, with a wavy skirt that runs out over the puddle.
export function shellParts() {
  const dome = sculpt(new SphereGeometry(1, 40, 26), (v) => {
    const low = Math.max(0, -v.y);
    const drip = 1 + low * low * (0.16 + 0.12 * Math.sin(Math.atan2(v.z, v.x) * DRIPS));
    v.set(v.x * SHELL.rx * drip, v.y * SHELL.ry * (v.y < 0 ? 0.86 : 1), v.z * SHELL.rx * drip);
  });
  return [{ geo: dome, y: SHELL.y, paint: ({ x, y, z }) => mixHex(mixHex(C.jellyDeep, C.jelly, Math.min(1, y / 1.1)), WHITE, Math.max(0, (y - 1.9) * 0.6) + (z > 0 && Math.abs(x) < 0.8 ? 0.06 : 0)) }];
}

// What floats inside: the glowing nucleus, a crown, coins, a bone and a key it has swallowed. Built round the nucleus pivot.
export function nucleusParts() {
  const coin = (x, y, z, rx, rz) => [{ geo: new CylinderGeometry(0.19, 0.19, 0.05, 16), x, y, z, rx, rz, color: C.coin }, { geo: new TorusGeometry(0.19, 0.03, 5, 16).rotateX(Math.PI / 2), x, y, z, rx, rz, color: mixHex(C.coin, WHITE, 0.4) }];
  const boneEnds = [[-0.3, 0.05], [-0.3, -0.07], [0.3, 0.05], [0.3, -0.07]].map(([dx, dy]) => ({ geo: new SphereGeometry(0.085, 8, 6), x: -0.78 + dx * 0.8, y: 0.52 + dy + dx * 0.35, z: 0.1, color: C.bone }));
  const crown = Array.from({ length: 5 }, (_, i) => ({ geo: limb([[0, -0.02, 0.19], [0, 0.12, 0.19], [0, 0.24, 0.21]], [[0.12, 0.03], [0.07, 0.03], [0.015, 0.015]], { segs: 6, steps: 1 }), x: 0.72, y: 0.5, z: -0.35, ry: (i / 5) * TAU, rz: 0, color: C.coin }));
  return [
    { geo: new SphereGeometry(0.46, 20, 14), color: C.nucleus }, ...coin(0.8, -0.25, 0.3, 1.1, 0.3), ...coin(-0.6, -0.42, 0.45, 0.6, -0.5), ...coin(0.2, 0.78, -0.4, 1.4, 0.2),
    { geo: limb([[-1.0, 0.44, 0.1], [-0.56, 0.6, 0.1]], [0.055, 0.055], { segs: 7, steps: 1 }), color: C.bone }, ...boneEnds, ...crown,
  ];
}

// Cheeks and a lopsided open grin with one little fang.
export function faceParts() {
  const cheeks = [-1, 1].map((side) => ({ geo: new SphereGeometry(1, 14, 9), x: side * 0.98, y: 1.1, z: frontAt(0.98, 1.1) - 0.02, ry: side * 0.72, sx: 0.2, sy: 0.12, sz: 0.06, color: C.cheek }));
  const us = Array.from({ length: 9 }, (_, i) => (i / 8) * 2 - 1);
  const at = (u, drop, out = 0.02) => { const [x, y] = [u * 0.3, 0.92 + 0.05 * u - drop]; return [x, y, frontAt(x, y) + out]; };
  const lips = [0, 1].map((low) => ({ geo: limb(us.map((u) => at(u, low * 0.2 * (1 - u * u))), us.map(() => 0.028), { segs: 6, steps: 1, side: [0, 0, 1] }), color: C.mouth }));
  const inside = { geo: limb(us.map((u) => at(u, 0.1 * (1 - u * u), 0)), us.map((u) => [0.1 * (1 - u * u) + 0.01, 0.025]), { segs: 8, steps: 1, side: [0, 1, 0] }), color: C.mouth };
  const tongue = { geo: new SphereGeometry(1, 10, 7), x: -0.03, y: 0.79, z: frontAt(0, 0.79) + 0.015, sx: 0.12, sy: 0.05, sz: 0.04, color: C.tongue };
  const [fx, fy, fz] = at(0.5, 0.0, 0.045);
  const fang = { geo: limb([[fx, fy, fz], [fx, fy - 0.07, fz], [fx, fy - 0.12, fz - 0.01]], [0.045, 0.035, 0.012], { segs: 6, steps: 1 }), color: C.tooth };
  return [...cheeks, ...lips, inside, tongue, fang];
}

// Bubbles caught under the skin, two shine marks, and the sprout with its two leaves.
export function topParts() {
  const bubbles = BUBBLES.map(([x, y, r]) => ({ geo: new SphereGeometry(r, 9, 7), x, y, z: frontAt(x, y) - r * 0.6, color: mixHex(C.jelly, WHITE, 0.6) }));
  const top = SHELL.y + SHELL.ry;
  const stem = { geo: limb([[0, top - 0.1, -0.05], [0.03, top + 0.12, -0.05], [0, top + 0.24, -0.03]], [0.06, 0.045, 0.04], { segs: 7, steps: 2 }), color: C.sprout };
  const leaves = [-1, 1].map((side) => ({
    geo: limb([[0, top + 0.2, -0.03], [side * 0.26, top + 0.36, 0], [side * 0.56, top + 0.26, 0.04]], [[0.03, 0.03], [0.045, 0.17], [0.015, 0.03]], { segs: 8, steps: 4, side: [0, 1, 0] }), gradient: [C.sprout, C.sproutLight],
  }));
  return { bubbles, sprout: [stem, ...leaves] };
}

export function puddleParts() {
  const puddle = sculpt(new SphereGeometry(1, 36, 10), (v) => {
    const wave = 1 + 0.09 * Math.sin(Math.atan2(v.z, v.x) * 6 + 0.6);
    v.set(v.x * 1.95 * wave, Math.max(0, v.y) * 0.16, v.z * 1.95 * wave);
  });
  const drops = [[2.15, 0.9, 0.16], [-2.2, 0.5, 0.2], [-1.6, -1.6, 0.18], [1.5, 1.75, 0.13]].map(([x, z, r]) => ({ geo: new SphereGeometry(r, 10, 7), x, y: 0.03, z, sx: 1.3, sy: 0.5, sz: 1.1, color: C.puddle }));
  return [{ geo: puddle, y: 0.03, gradient: [C.jellyDeep, C.puddle] }, ...drops];
}

// A short jelly arm with a round mitten, swung by the battle loop.
export function buildNub(body, flash, side) {
  const arm = pivotAt(body, [side * ARM.x, ARM.y, ARM.z]);
  vertexMesh(arm, [
    { geo: limb([[-side * 0.12, 0.05, 0], [side * 0.2, -0.1, 0.14], [side * 0.34, -0.34, 0.32]], [0.24, 0.2, 0.2], { segs: 12, steps: 3, side: [0, 0.3, 1] }), gradient: [C.jellyDeep, C.jelly] },
    { geo: new SphereGeometry(0.29, 16, 12), x: side * 0.36, y: -0.42, z: 0.36, gradient: [C.jellyDeep, C.jelly] },
    { geo: new SphereGeometry(0.12, 10, 8), x: side * 0.14, y: -0.28, z: 0.52, color: C.jelly },
  ], { baseColor: C.jelly, roughness: 0.2, metalness: 0, emissive: C.jellyDeep, emissiveIntensity: 0.2 }, flash);
  return arm;
}
