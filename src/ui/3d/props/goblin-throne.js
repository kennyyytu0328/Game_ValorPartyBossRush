// Goblin throne (1-3): a chair of logs and great bones with a horned skull on top, on a platform of planks, a palisade of
// sharpened stakes behind it, and a cauldron of green stew that bubbles over a camp fire.
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { vary } from '../merge.js';
import { seededRand } from '../textures/core.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { forestColours } from '../terrain/forest.js';
import { addLandmark } from './landmark.js';

const THRONE = { x: -0.6, z: -0.4, floor: 0.5 };
const POT = { x: 2.7, z: 1.3, r: 0.85 };
const STAKES = 13;

const box = (w, h, d, x, y, z, look) => ({ geo: new BoxGeometry(w, h, d), x, y, z, ...look });

function woodParts(c) {
  const rand = seededRand(181);
  const stakes = Array.from({ length: STAKES }, (_, i) => {
    const a = Math.PI * (1.08 + (i / (STAKES - 1)) * 0.84);
    const [x, z, tall] = [Math.cos(a) * 3.9, Math.sin(a) * 2.7, 2.5 + rand() * 0.9];
    return [{ geo: new CylinderGeometry(0.23, 0.27, tall, 7), x, y: tall / 2 - 0.1, z, rx: vary(rand, 0.06), rz: vary(rand, 0.08), gradient: [c.woodDark, i % 3 ? c.wood : c.woodLight] }, { geo: new CylinderGeometry(0.01, 0.23, 0.6, 7), x, y: tall + 0.18, z, color: c.pale }];
  }).flat();
  const rails = [1.0, 2.0].map((y) => ({ geo: limb([[-3.8, y, -1.0], [-2.2, y, -2.35], [0, y, -2.85], [2.2, y, -2.35], [3.8, y, -1.0]], [0.11, 0.11, 0.11, 0.11, 0.11], { segs: 6, steps: 3, side: [0, 1, 0] }), color: c.rope }));
  const { x, z, floor } = THRONE;
  const planks = [-1.2, -0.6, 0, 0.6, 1.2].map((dx, i) => box(0.56, 0.16, 2.5, x + dx, floor - 0.08, z + 0.2, { gradient: [c.woodDark, i % 2 ? c.wood : c.woodLight] }));
  const legs = [[-1.2, 1.2], [1.2, 1.2], [-1.2, -0.8], [1.2, -0.8]].map(([dx, dz]) => ({ geo: new CylinderGeometry(0.2, 0.22, floor, 7), x: x + dx, y: floor / 2 - 0.05, z: z + dz, color: c.woodDark }));
  const chair = [
    box(1.45, 0.24, 1.1, x, floor + 0.72, z, { color: c.woodLight }), ...[-0.62, 0.62].flatMap((dx) => [-0.42, 0.42].map((dz) => ({ geo: new CylinderGeometry(0.13, 0.15, 0.75, 7), x: x + dx, y: floor + 0.35, z: z + dz, color: c.wood }))), ...[-0.45, 0, 0.45].map((dx) => box(0.4, 1.75 - Math.abs(dx) * 0.5, 0.16, x + dx, floor + 1.6 - Math.abs(dx) * 0.25, z - 0.52, { gradient: [c.woodDark, c.wood] })),
  ];
  const cushion = { geo: new SphereGeometry(0.62, 12, 7), x, y: floor + 0.9, z: z + 0.04, sy: 0.28, sz: 0.8, color: c.cloth };
  const logs = [0, 1, 2, 3].map((i) => ({ geo: new CylinderGeometry(0.14, 0.14, 1.3, 7).rotateX(Math.PI / 2), x: POT.x, y: 0.12, z: POT.z, ry: (i / 4) * Math.PI, gradient: [c.woodDark, c.wood] }));
  return [...stakes, ...rails, ...planks, ...legs, ...chair, cushion, ...logs];
}

function boneParts(c) {
  const { x, z, floor } = THRONE;
  const tusks = [-1, 1].flatMap((side) => [
    { geo: limb([[x + side * 0.75, floor + 0.7, z - 0.5], [x + side * 1.3, floor + 1.7, z - 0.55], [x + side * 1.25, floor + 2.7, z - 0.45], [x + side * 0.8, floor + 3.3, z - 0.25]], [0.24, 0.22, 0.15, 0.03], { segs: 8, steps: 3, side: [0, 0, 1] }), gradient: [c.boneDark, c.bone] },
    { geo: new CylinderGeometry(0.12, 0.12, 1.05, 7).rotateX(Math.PI / 2), x: x + side * 0.72, y: floor + 1.15, z: z + 0.05, color: c.bone }, ...[-0.55, 0.62].map((dz) => ({ geo: new SphereGeometry(0.2, 8, 6), x: x + side * 0.72, y: floor + 1.15, z: z + dz, color: c.bone })),
  ]);
  const top = floor + 2.75;
  const skull = [
    { geo: new SphereGeometry(0.46, 13, 9), x, y: top, z: z - 0.42, sy: 0.9, color: c.bone }, box(0.5, 0.3, 0.36, x, top - 0.4, z - 0.24, { color: c.bone }), ...[-1, 1].flatMap((side) => [
      { geo: new SphereGeometry(0.14, 8, 6), x: x + side * 0.18, y: top + 0.02, z: z - 0.03, color: c.dark }, { geo: limb([[x + side * 0.36, top + 0.16, z - 0.45], [x + side * 0.85, top + 0.3, z - 0.45], [x + side * 1.0, top + 0.85, z - 0.4]], [0.14, 0.11, 0.015], { segs: 7, steps: 3, side: [0, 0, 1] }), color: c.boneDark },
    ]),
  ];
  const heap = [[-2.9, 1.5, 0.4], [-2.4, 2.0, -0.6]].flatMap(([hx, hz, turn]) => [{ geo: new CylinderGeometry(0.09, 0.09, 1.0, 6).rotateZ(Math.PI / 2), x: hx, y: 0.12, z: hz, ry: turn, color: c.bone }, ...[-1, 1].map((end) => ({ geo: new SphereGeometry(0.16, 7, 5), x: hx + Math.cos(turn) * end * 0.52, y: 0.13, z: hz - Math.sin(turn) * end * 0.52, color: c.bone }))]);
  return [...tusks, ...skull, ...heap];
}

function potParts(c) {
  const { x, z, r } = POT;
  const poles = [-1, 1].map((side) => ({ geo: limb([[x + side * 1.35, -0.1, z], [x + side * 1.3, 2.3, z]], [0.1, 0.09], { segs: 6, steps: 1 }), color: c.woodDark }));
  return [
    { geo: jitter(new SphereGeometry(r, 14, 9), 0.02, 191), x, y: 0.98, z, sy: 0.86, gradient: [c.dark, c.iron] }, { geo: new TorusGeometry(r * 0.86, 0.11, 6, 18).rotateX(Math.PI / 2), x, y: 1.46, z, color: c.iron }, ...poles, { geo: new CylinderGeometry(0.08, 0.08, 2.9, 6).rotateZ(Math.PI / 2), x, y: 2.25, z, color: c.wood },
    ...[-1, 1].map((side) => ({ geo: limb([[x + side * 0.72, 1.5, z], [x + side * 0.1, 2.25, z]], [0.035, 0.035], { segs: 5, steps: 1 }), color: c.iron })),
  ];
}

function hotParts(c) {
  const { x, z, r } = POT;
  const bubbles = [[-0.3, 0.1, 0.2], [0.25, 0.28, 0.15], [0.1, -0.3, 0.24], [-0.1, 0.42, 0.11]].map(([dx, dz, size]) => ({ geo: new SphereGeometry(size, 8, 6), x: x + dx, y: 1.5, z: z + dz, color: c.stewLight }));
  const flames = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * TAU;
    const [fx, fz] = [x + Math.cos(a) * 0.55, z + Math.sin(a) * 0.55];
    return { geo: limb([[fx, 0.1, fz], [fx + Math.cos(a) * 0.14, 0.42, fz + Math.sin(a) * 0.14], [fx, 0.85 + (i % 2) * 0.2, fz]], [0.14, 0.18, 0.015], { segs: 6, steps: 2 }), gradient: [c.fireLight, c.fire] };
  });
  return [{ geo: new CylinderGeometry(r * 0.8, r * 0.8, 0.08, 16), x, y: 1.45, z, color: c.stew }, ...bubbles, ...flames];
}

export function addGoblinThrone(root, params, _anim, recipe) {
  const base = forestColours(recipe);
  const c = {
    ...base, wood: mixHex(recipe.secondaryA, BLACK, 0.18), woodLight: mixHex(recipe.secondaryA, WHITE, 0.12), woodDark: mixHex(recipe.secondaryA, BLACK, 0.5), pale: mixHex(recipe.secondaryA, WHITE, 0.55), rope: mixHex(recipe.secondaryA, WHITE, 0.35), cloth: recipe.accent, bone: mixHex(recipe.skyHorizon, WHITE, 0.4), boneDark: mixHex(recipe.skyHorizon, recipe.secondaryA, 0.35),
    dark: mixHex(recipe.secondaryA, BLACK, 0.82), iron: mixHex(mixHex(recipe.secondaryA, recipe.accent, 0.4), BLACK, 0.55), stew: mixHex(recipe.dominant, WHITE, 0.1), stewLight: mixHex(recipe.dominant, WHITE, 0.45), fire: recipe.secondaryB, fireLight: mixHex(recipe.secondaryB, WHITE, 0.5),
  };
  addLandmark(root, 'goblinThrone', params, recipe, [
    { name: 'wood', parts: () => [...woodParts(c), ...potParts(c)], mesh: { cast: true, roughness: 0.9 } },
    { name: 'bones', parts: () => boneParts(c), mesh: { cast: true, flat: false, roughness: 0.7 } },
    { name: 'hot', parts: () => hotParts(c), mesh: { flat: false, roughness: 0.5, emissive: c.fire, emissiveIntensity: 0.35 } },
  ]);
}
