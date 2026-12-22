// Frozen throne (3-2): a tall seat of blue ice on snowy steps, its back a fan of great spikes, and beside it two blocks of
// clear ice in which a sword and an axe of beaten heroes are still stuck.
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { BLACK, WHITE } from '../constants.js';
import { iceColours } from '../terrain/ice-lake.js';
import { addLandmark } from './landmark.js';

const SPIKES = [[-1.75, 2.7, 0.42], [-1.2, 3.7, 0.36], [-0.62, 4.6, 0.3], [0, 5.3, 0.36], [0.62, 4.6, 0.3], [1.2, 3.7, 0.36], [1.75, 2.7, 0.42]]; // [x, top, radius]
const BLOCKS = [[-3.6, 0.7, 0.18], [3.6, 0.7, -0.2]]; // [x, z, turn]
const BLOCK = { width: 1.5, height: 2.7, depth: 1.0 };

const box = (w, h, d, x, y, z, look) => ({ geo: new BoxGeometry(w, h, d), x, y, z, ...look });

function seatParts(c) {
  const steps = [[3.9, 0.35, 0.1, 3.4], [3.1, 0.72, -0.1, 2.7]].flatMap(([r, y, z, top]) => [
    { geo: jitter(new CylinderGeometry(r, r * 1.06, 0.42, 8), 0.05, 61), y: y - 0.21, z, sz: 0.72, gradient: [c.deep, c.ice] }, { geo: new CylinderGeometry(top, r * 0.98, 0.09, 8), y: y + 0.03, z, sz: 0.72, color: c.snow },
  ]);
  const spikes = SPIKES.map(([x, top, r], i) => ({ geo: jitter(new CylinderGeometry(0.03, r * 1.25, top, 6, 3), 0.05, 62 + i), x, y: 0.7 + top / 2 - 0.2, z: -0.9 - Math.abs(x) * 0.12, rz: -x * 0.07, gradient: [c.deep, c.pale] }));
  const seat = [box(2.1, 0.85, 1.5, 0, 1.15, 0.1, { gradient: [c.deep, c.ice] }), box(2.0, 2.4, 0.4, 0, 2.5, -0.6, { gradient: [c.ice, c.pale] }), box(1.8, 0.14, 1.3, 0, 1.63, 0.12, { color: c.snow })];
  const arms = [-1, 1].flatMap((side) => [
    box(0.42, 0.6, 1.5, side * 1.16, 1.85, 0.15, { gradient: [c.ice, c.pale] }), { geo: new SphereGeometry(0.33, 12, 9), x: side * 1.16, y: 2.24, z: 0.82, color: c.bone },
    ...[-1, 1].map((eye) => ({ geo: new SphereGeometry(0.09, 7, 5), x: side * 1.16 + eye * 0.12, y: 2.27, z: 1.1, color: c.dark })), box(0.3, 0.12, 0.2, side * 1.16, 2.0, 1.02, { color: c.bone }),
  ]);
  return [...steps, ...spikes, ...seat, ...arms];
}

function weaponParts(c) {
  const [left, right] = BLOCKS;
  const sword = [
    { geo: limb([[left[0], 0.45, left[1]], [left[0], 1.9, left[1]]], [[0.17, 0.05], [0.17, 0.05]], { segs: 6, steps: 1 }), color: c.steel }, box(0.85, 0.13, 0.17, left[0], 1.95, left[1], { color: c.gold }),
    { geo: new CylinderGeometry(0.07, 0.07, 0.5, 7), x: left[0], y: 2.24, z: left[1], color: c.wood }, { geo: new SphereGeometry(0.12, 8, 6), x: left[0], y: 2.52, z: left[1], color: c.gold },
  ];
  const axe = [
    { geo: new CylinderGeometry(0.07, 0.08, 2.2, 7), x: right[0], y: 1.45, z: right[1], rz: 0.16, color: c.wood },
    ...[-1, 1].map((side) => ({ geo: new CylinderGeometry(0.55, 0.55, 0.1, 12, 1, false, -0.8, 1.6).rotateX(Math.PI / 2), x: right[0] - 0.12 + side * 0.06, y: 2.1, z: right[1], rz: side > 0 ? -Math.PI / 2 : Math.PI / 2, color: c.steel })), { geo: new TorusGeometry(0.1, 0.05, 5, 10).rotateX(Math.PI / 2), x: right[0] - 0.12, y: 2.1, z: right[1], color: c.gold },
  ];
  return [...sword, ...axe];
}

function blockParts(c) {
  return BLOCKS.flatMap(([x, z, turn], i) => [
    { geo: jitter(new BoxGeometry(BLOCK.width, BLOCK.height, BLOCK.depth, 2, 3, 2), 0.08, 71 + i), x, y: BLOCK.height / 2 + 0.05, z, ry: turn, rz: turn * 0.3, gradient: [c.ice, mixHex(c.pale, WHITE, 0.4)] },
  ]);
}

export function addFrozenThrone(root, params, _anim, recipe) {
  const ice = iceColours(recipe);
  const c = { ...ice, bone: mixHex(recipe.dominant, recipe.secondaryB, 0.15), dark: mixHex(ice.deep, BLACK, 0.7), steel: mixHex(ice.deep, BLACK, 0.25), gold: mixHex(recipe.secondaryB, WHITE, 0.4), wood: mixHex(recipe.secondaryB, BLACK, 0.4) };
  addLandmark(root, 'frozenThrone', params, recipe, [
    { name: 'seat', parts: () => seatParts(c), mesh: { cast: true, roughness: 0.25, emissive: ice.ice, emissiveIntensity: 0.12 } },
    { name: 'weapons', parts: () => weaponParts(c), mesh: { roughness: 0.4, metalness: 0.3 } },
    { name: 'blocks', parts: () => blockParts(c), mesh: { roughness: 0.08, opacity: 0.42 } },
  ]);
}
