// Temple Warden (5-1), parts: a stout marble guardian. A barrel body with a gold sun on the chest and a blue tabard, short
// legs in gold boots, a huge crested helmet round a stern stone face, small marble wings, and arms with gold gauntlets, the
// right one holding a greatsword as tall as itself. Merge parts with vertex colours; it faces +z.
import { SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { vertexMesh } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { TAU } from '../constants.js';
import { SKY_COLORS as C, featherWing, ringPart } from './sky-temple-parts.js';
import { pivotAt } from './sea-ruins-parts.js';

export const STONE = {
  light: 0xf6f0e2, mid: 0xd8ceb8, shade: 0x9c927e, gold: 0xf2bf45, goldDeep: 0xa8741c, blue: 0x2f74d0, blueDeep: 0x1c4688, iris: 0x46b4ff, blade: 0xdcecff, bladeEdge: 0x8fb4e0, mouth: 0x5a5248, cheek: 0xf0b8a0,
};
const S = STONE;

const WING_ROOT = { x: 0.62, y: 1.9, z: -0.72 };
export const WING = { sweep: 0.42, lean: 0.12 };
const WING_ROWS = [
  { count: 4, length: 0.95, width: 0.23, from: 38, to: 92, color: S.light },
  { count: 5, length: 1.5, width: 0.28, from: 46, to: 108, color: S.mid, z: -0.1 },
  { count: 5, length: 1.95, width: 0.3, from: 56, to: 122, color: S.light, z: -0.2 },
];
const BODY = { y: 1.38, rx: 1.02, ry: 0.92, rz: 0.88 };
const HEAD = { rx: 0.98, ry: 0.86, rz: 0.88 };
export const HEAD_PIVOT = [0, 2.82, 0.14];
export const EYES = { x: 0.4, y: -0.16, z: 0.55, radius: 0.33 }; // in the head's frame
const SHOULDER = { x: 1.02, y: 1.86, z: 0.08 };
const HAND = [0.4, -0.72, 0.5];
const BLADE = { length: 2.5, width: 0.27, depth: 0.08, lean: 0.12 };

const chestAt = (x, y) => BODY.rz * Math.sqrt(Math.max(0, 1 - (x / BODY.rx) ** 2 - ((y - BODY.y) / BODY.ry) ** 2));

export function buildWing(body, flash, side) {
  return featherWing(body, flash, side, { root: WING_ROOT, pose: WING, rows: WING_ROWS, material: { baseColor: S.light, flat: true, roughness: 0.6, metalness: 0.05 } }).wing;
}

// Marble with a few soft grey veins.
function marblePaint({ x, y, z }) {
  const vein = Math.max(0, 1 - Math.abs(Math.sin(x * 3.1 + y * 2.3 + Math.sin(z * 4 + y * 3) * 0.9)) * 9);
  return mixHex(mixHex(S.shade, S.light, Math.min(1, Math.max(0, 0.35 + y * 0.32))), S.shade, vein * 0.55);
}

export function bodyParts() {
  const torso = sculpt(new SphereGeometry(1, 24, 16), (v) => { v.set(v.x * BODY.rx, v.y * BODY.ry, v.z * BODY.rz); });
  const legs = [-1, 1].map((side) => ({ geo: limb([[side * 0.42, 0.85, 0], [side * 0.48, 0.42, 0.06], [side * 0.48, 0.12, 0.1]], [0.42, 0.36, 0.38], { segs: 14, steps: 3 }), paint: marblePaint }));
  const guards = [-1, 1].map((side) => ({ geo: new SphereGeometry(1, 18, 12), x: side * 1.06, y: 1.98, z: 0.05, sx: 0.46, sy: 0.36, sz: 0.46, rz: -side * 0.3, gradient: [S.blueDeep, S.blue] }));
  return [{ geo: torso, y: BODY.y, paint: marblePaint }, ...legs, ...guards];
}

export function goldParts() {
  const boots = [-1, 1].flatMap((side) => [
    { geo: new SphereGeometry(1, 16, 9), x: side * 0.48, y: 0.14, z: 0.2, sx: 0.36, sy: 0.2, sz: 0.48, color: S.gold }, ringPart(0.37, 0.4, S.gold, 0.07, side * 0.48, 0.06),
  ]);
  const cuffs = [-1, 1].map((side) => ({ geo: new TorusGeometry(0.44, 0.06, 7, 20).rotateX(Math.PI / 2), x: side * 1.1, y: 1.86, z: 0.05, rz: -side * 0.3, color: S.gold }));
  const sunZ = chestAt(0, 1.72) + 0.02;
  const rays = Array.from({ length: 10 }, (_, i) => ({ geo: limb([[0, 0.17, 0], [0, 0.33, -0.02]], [[0.07, 0.03], [0.012, 0.012]], { segs: 5, steps: 1 }), y: 1.72, z: sunZ + 0.02, rx: -0.35, rz: (i / 10) * TAU, color: S.gold }));
  return [...boots, ...cuffs, { ...ringPart(1.0, 1.12, S.gold, 0.1), sy: 0.88 }, { geo: new SphereGeometry(0.17, 14, 9), y: 1.72, z: sunZ + 0.02, sz: 0.5, color: S.gold }, ...rays];
}

// The blue tabard hanging from the belt, front and back.
export function clothParts() {
  return [1, -1].map((face) => ({
    geo: limb([[0, 1.14, face * 0.86], [0, 0.8, face * 0.93], [0, 0.42, face * 0.9]], [[0.36, 0.05], [0.4, 0.05], [0.24, 0.03]], { segs: 8, steps: 4 }), paint: ({ x, y }) => (Math.abs(x) > 0.27 || y < 0.52 ? S.gold : mixHex(S.blueDeep, S.blue, Math.min(1, y))),
  }));
}

// The head in its own frame: a stone face looking out of a helmet with a gold rim that frowns, cheek guards and a crest.
export function headParts() {
  const face = { geo: new SphereGeometry(1, 24, 16), sx: HEAD.rx * 0.93, sy: HEAD.ry * 0.95, sz: HEAD.rz * 0.95, paint: ({ x, y, z }) => mixHex(mixHex(S.mid, S.light, 0.5 + z * 0.5), S.cheek, Math.exp(-((Math.abs(x) - 0.62) ** 2 + (y + 0.46) ** 2) / 0.018) * (z > 0.2 ? 0.75 : 0)) };
  const dome = { geo: sculpt(new SphereGeometry(1, 28, 12, 0, TAU, 0, 1.75), (v) => { const front = Math.max(0, v.z); v.set(v.x * HEAD.rx * 1.07, v.y * HEAD.ry * 1.1 + (v.y < 0.5 ? front * 0.34 : 0), v.z * HEAD.rz * 1.06); }), paint: ({ x, y, z }) => marblePaint({ x, y: y + 2, z }) };
  const guards = [-1, 1].map((side) => ({ geo: limb([[side * 0.95, 0.12, 0.22], [side * 0.93, -0.36, 0.34], [side * 0.66, -0.72, 0.5]], [[0.3, 0.08], [0.27, 0.08], [0.08, 0.05]], { segs: 8, steps: 3, side: [0, 0, 1] }), paint: ({ x, y, z }) => marblePaint({ x, y: y + 2.2, z }) }));
  const mouth = { geo: limb([[-0.2, -0.56, 0.68], [0, -0.52, 0.73], [0.2, -0.56, 0.68]], [0.018, 0.034, 0.018], { segs: 6, steps: 3, side: [0, 0, 1] }), color: S.mouth };
  return [face, dome, ...guards, mouth];
}

export function helmGoldParts() {
  // The brow of the helmet dips in the middle: that is its frown.
  const us = Array.from({ length: 11 }, (_, i) => (i / 10) * 2 - 1);
  const brow = { geo: limb(us.map((u) => [Math.sin(u * 1.5) * 1.05, 0.12 + 0.24 * Math.abs(u) - 0.1 * u * u, Math.cos(u * 1.5) * 0.97]), us.map((u) => [0.1 - 0.02 * Math.abs(u), 0.07]), { segs: 8, steps: 2, side: [0, 1, 0] }), color: S.gold };
  const nose = { geo: limb([[0, 0.2, 0.95], [0, -0.1, 0.96], [0, -0.32, 0.92]], [[0.09, 0.05], [0.07, 0.05], [0.02, 0.02]], { segs: 7, steps: 2 }), color: S.gold };
  const ridge = { geo: limb([[0, 0.34, 0.96], [0, 0.98, 0.42], [0, 1.06, -0.25], [0, 0.6, -0.9]], [[0.08, 0.06], [0.1, 0.1], [0.1, 0.1], [0.07, 0.05]], { segs: 7, steps: 3 }), color: S.gold };
  const studs = [-1, 1].map((side) => ({ geo: new SphereGeometry(0.15, 12, 8), x: side * 1.03, y: 0.1, z: 0.1, sx: 0.5, color: S.gold }));
  return [brow, nose, ridge, ...studs];
}

// A thick comb from the brow to the nape, so it shows from the front too.
export function crestPart() {
  const angles = [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25];
  const path = angles.map((a) => [0, 0.7 + Math.cos(a) * 0.62, -0.12 - Math.sin(a) * 0.78]);
  return { geo: limb(path, angles.map((a) => [0.33 - Math.abs(a) * 0.08, 0.13]), { segs: 8, steps: 2, side: [0, 1, 0.01] }), paint: ({ y }) => mixHex(S.blueDeep, S.blue, Math.min(1, (y - 0.7) * 1.6)) };
}

// The greatsword stands up from the right fist: a broad pale blade with a dark fuller, a gold guard and a blue gem.
function swordParts(hand) {
  const [hx, hy, hz] = hand;
  const up = (d) => [hx, hy + d, hz + d * BLADE.lean];
  const blade = { geo: limb([up(0.22), up(BLADE.length * 0.8), up(BLADE.length), up(BLADE.length + 0.22)], [[BLADE.width, BLADE.depth], [BLADE.width * 0.92, BLADE.depth], [BLADE.width * 0.55, 0.05], [0.02, 0.02]], { segs: 8, steps: 2 }), paint: ({ x }) => mixHex(S.bladeEdge, S.blade, Math.min(1, Math.abs(x - hx) * 6)) };
  const guard = { geo: limb([[hx - 0.5, hy + 0.32, hz + 0.03], [hx, hy + 0.2, hz + 0.02], [hx + 0.5, hy + 0.32, hz + 0.03]], [0.07, 0.12, 0.07], { segs: 7, steps: 3, side: [0, 0, 1] }), color: S.gold };
  return [
    blade, guard, { geo: new SphereGeometry(0.11, 10, 8), x: hx, y: hy + 0.22, z: hz + 0.13, color: S.iris },
    { geo: limb([up(-0.36), up(0.2)], [0.075, 0.075], { segs: 7, steps: 1 }), color: S.blueDeep }, { geo: new SphereGeometry(0.12, 10, 8), x: hx, y: hy - 0.38, z: hz - 0.04, color: S.gold },
  ];
}

// A short arm hanging from the shoulder pivot; the left one ends in a big stone fist.
export function buildArm(body, flash, side) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const hand = [side * HAND[0], HAND[1], HAND[2]];
  vertexMesh(arm, [
    { geo: limb([[0, 0, 0], [side * 0.34, -0.36, 0.12], hand], [0.3, 0.27, 0.26], { segs: 12, steps: 3, side: [0, 0.3, 1] }), gradient: [S.shade, S.light] },
    { geo: new SphereGeometry(0.31, 16, 11), x: hand[0], y: hand[1], z: hand[2] + 0.04, gradient: [S.shade, S.light] },
  ], { baseColor: S.light, roughness: 0.55, metalness: 0.05, detail: 'skin', bump: 0.03 }, flash);
  const cuff = { geo: new TorusGeometry(0.28, 0.08, 7, 18).rotateX(Math.PI / 2), x: hand[0] * 0.93, y: hand[1] + 0.2, z: hand[2] - 0.12, rx: -0.7, color: S.gold };
  vertexMesh(arm, side < 0 ? [cuff, ...swordParts(hand)] : [cuff], { baseColor: S.gold, roughness: 0.28, metalness: 0.35, emissive: C.goldDeep, emissiveIntensity: 0.12 }, flash);
  return arm;
}
