// Sticky Slime (7-2), parts: a round, glassy jelly dome with a pale nucleus, a few swallowed treasures floating inside it,
// a lily-pad sprout on top, sticky strings of goo hanging from its sides and a puddle it sits in. Every list here is a set of
// merge parts (vertex colours) built once and handed to vertexMesh by the model file. The face points to +z.
import { CylinderGeometry, Group, SphereGeometry } from '../vendor/three-slim.js';
import { blob, coneAlong, tube, vertexMesh } from '../model-kit.js';

export const SLIME_COLORS = {
  jelly: 0x9cf0a8, jellyDeep: 0x2f9a78, nucleus: 0xe2ff86, goo: 0x6fd070, gooDeep: 0x2f7a46,
  iris: 0x1d4a3a, cheek: 0xf59ab0, mouth: 0x2a4a2a, sprout: 0x4f9a3a, sproutLight: 0x86c85a,
  coin: 0xe8c64a, bone: 0xe9e2c0, puddle: 0x3f9a62,
};
const C = SLIME_COLORS;

const SEED = { shell: 211, nucleus: 213, puddle: 215, arm: 217, goo: 219, cheek: 221 };
export const SHELL = { rx: 1.4, ry: 1.18, y: 1.18 };
export const EYES = { x: 0.52, y: 1.5, z: 1.12, radius: 0.34 };
export const NUCLEUS = { y: 1.0, z: -0.1 };
export const ARM = { x: 1.32, y: 0.92, z: 0.5 };
export const SPROUT_AT = [0, 2.3, -0.2];
export const GLOW_EMISSIVE = 0.55;
const ITEM_COUNT = 5;
const SWALLOWED = [[0.62, 0.78, 0.2, C.coin], [-0.7, 1.3, -0.1, C.bone], [0.3, 1.7, -0.5, C.coin], [-0.45, 0.65, 0.5, C.bone], [0.85, 1.38, -0.35, C.bone]];
const BUBBLES = [[-0.9, 1.9, 0.45, 0.11], [0.95, 1.95, 0.2, 0.09], [-0.3, 2.1, 0.65, 0.07], [0.1, 0.5, 0.9, 0.08]];
const GOO_STRANDS = [[1.15, 0.2, 0.0], [-1.2, 0.3, -0.1], [0.5, 0.25, -1.2], [-0.6, 0.2, 1.15]];

// The jelly dome: a smooth glassy shell, drawn translucent by the model file, with a darker rim at the bottom.
export function shellParts() {
  return [
    { geo: blob(SHELL.rx, SHELL.ry, { rings: 18, segs: 32, amount: 0.03, seed: SEED.shell }), y: SHELL.y, gradient: [C.jellyDeep, C.jelly] },
  ];
}

// What sits inside the shell, around the nucleus pivot: the glowing nucleus and the things it has swallowed (coins and bones).
export function nucleusParts() {
  const items = SWALLOWED.slice(0, ITEM_COUNT).map(([x, y, z, color], i) => (color === C.coin
    ? { geo: new CylinderGeometry(0.2, 0.2, 0.05, 10), x, y: y - NUCLEUS.y, z: z - NUCLEUS.z, rx: 1.1 + i * 0.3, rz: 0.4 * i, color }
    : { geo: new SphereGeometry(0.16, 8, 6), x, y: y - NUCLEUS.y, z: z - NUCLEUS.z, sx: 1.5, color }));
  return [
    { geo: blob(0.55, 0.5, { rings: 12, segs: 20, amount: 0.02, seed: SEED.nucleus }), color: C.nucleus },
    ...items,
  ];
}

// Face details that sit in front of the eyes' shell: two pink cheeks and a small open smile.
export function faceParts() {
  const mouth = tube([[-0.28, 0, 0], [-0.14, -0.1, 0.05], [0.14, -0.1, 0.05], [0.28, 0, 0]], 0.04, { tubular: 10, radial: 4, endScale: 0.8 });
  return [
    ...[-1, 1].map((side) => ({ geo: blob(0.19, 0.11, { rings: 7, segs: 12, seed: SEED.cheek + side }), x: side * 0.88, y: 1.2, z: 0.98, ry: side * 0.8, color: C.cheek })),
    { geo: mouth, y: 1.08, z: 1.34, color: C.mouth },
    { geo: blob(0.12, 0.07, { rings: 6, segs: 10, seed: SEED.cheek }), y: 1.0, z: 1.32, color: C.cheek },
  ];
}

// Bubbles trapped under the surface, plus a small sprout on top that makes the slime look like a tiny pond.
export function topParts() {
  const bubbles = BUBBLES.map(([x, y, z, r]) => ({ geo: new SphereGeometry(r, 8, 6), x, y, z, color: 0xe8fff0 }));
  const leaf = (side) => coneAlong([SPROUT_AT[0], SPROUT_AT[1] - 0.15, SPROUT_AT[2]], [side * 0.9, 0.7, 0.1], 0.62, 0.17, 4, side > 0 ? C.sprout : C.sproutLight);
  return [...bubbles, leaf(1), leaf(-1), coneAlong([0, SPROUT_AT[1] - 0.15, SPROUT_AT[2]], [0, 1, -0.2], 0.5, 0.13, 4, C.sprout)];
}

// The puddle it sits in and the sticky strings of goo reaching out from it.
export function puddleParts() {
  const strings = GOO_STRANDS.flatMap(([x, y, z], i) => {
    const out = [x * 1.5, 0.12, z * 1.5];
    return [
      { geo: tube([[x * 0.8, y + 0.7, z * 0.8], [x * 1.1, y + 0.2, z * 1.1], out], 0.1, { tubular: 8, radial: 5, endScale: 0.7 }), color: C.goo },
      { geo: blob(0.26, 0.13, { rings: 7, segs: 12, seed: SEED.goo + i }), x: out[0], y: 0.1, z: out[2], color: C.gooDeep },
    ];
  });
  return [
    { geo: blob(1.95, 0.22, { rings: 10, segs: 28, amount: 0.05, seed: SEED.puddle }), y: 0.12, color: C.puddle },
    ...strings,
  ];
}

// A short jelly arm hanging at the side: a rounded stub with a fat fingertip, swung by the battle loop.
export function buildNub(body, flash, side) {
  const arm = new Group();
  arm.position.set(side * ARM.x, ARM.y, ARM.z);
  vertexMesh(arm, [
    { geo: tube([[0, 0, 0], [side * 0.22, -0.2, 0.15], [side * 0.3, -0.42, 0.32]], 0.2, { tubular: 8, radial: 6, endScale: 0.8 }), color: C.jelly },
    { geo: blob(0.3, 0.26, { rings: 9, segs: 14, seed: SEED.arm + side }), x: side * 0.3, y: -0.5, z: 0.36, color: C.jelly },
  ], { baseColor: C.jelly, flat: false, roughness: 0.25, metalness: 0, emissive: C.jellyDeep, emissiveIntensity: 0.2 }, flash);
  body.add(arm);
  return arm;
}
