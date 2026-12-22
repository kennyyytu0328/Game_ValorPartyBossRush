// Storm Hawk Knight (5-2), parts: a fat, fluffy hawk with a cream chest, a big frowning head and stubby yellow feet, and the
// tiny armoured knight who sits on its back with a lance and a round shield. Merge parts with vertex colours, facing +z.
import { CylinderGeometry, IcosahedronGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { vertexMesh } from '../model-kit.js';
import { hideOnDeath } from '../model-parts.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { SKY_COLORS as C, featherWing, ringPart } from './sky-temple-parts.js';
import { haloAt, pivotAt } from './sea-ruins-parts.js';

export const HAWK = {
  back: 0x7a4426, coat: 0xb06a38, light: 0xe0a060, cream: 0xfff0d0, creamShade: 0xe0c08a, dark: 0x4e2c1c, beak: 0xffb52e, beakTip: 0x8a5210, foot: 0xffc040, claw: 0x4a3420, iris: 0xffa81e,
  steel: 0xcfdcee, steelShade: 0x74869e, blue: 0x3a66d8, blueDeep: 0x20387e, gold: 0xf6c044, slit: 0x182040, eye: 0xffe890,
};
const H = HAWK;

const WING_ROOT = { x: 1.0, y: 1.95, z: -0.35 };
export const WING = { sweep: 0.3, lean: 0.1 };
const WING_ROWS = [
  { count: 5, length: 1.05, width: 0.26, from: 36, to: 104, color: H.light },
  { count: 6, length: 1.7, width: 0.3, from: 44, to: 116, color: H.coat, z: -0.1 },
  { count: 6, length: 2.2, width: 0.33, from: 54, to: 126, color: H.back, z: -0.2 },
];
const BODY = { y: 1.42, z: -0.2, rx: 1.16, ry: 1.02, rz: 1.12 };
const HEAD = { rx: 0.95, ry: 0.82, rz: 0.84 };
export const HEAD_PIVOT = [0, 2.42, 0.42];
export const EYES = { x: 0.44, y: 0.06, z: 0.48, radius: 0.36 }; // in the head's frame
export const HELM_PIVOT = [0, 3.86, -0.5];
const SEAT = { y: 3.05, z: -0.52 };
const SHOULDER = { x: 0.44, y: 3.34, z: -0.46 };
const LANCE = { back: 0.55, length: 2.3, lean: 0.42, splay: 0.3 }; // up and outwards, past the hawk's brow
const WIND_ARCS = [[2.3, 2.3, 0.9], [2.5, 3.1, 1.3], [2.1, 1.5, 1.1]];
const WIND_EMISSIVE = 0.7;
const SPARK = 0.7;

const clamp01 = (n) => Math.min(1, Math.max(0, n));

// Cream chest with rows of darker scallops, a brown back.
function coatPaint({ x, y, z }) {
  const chest = clamp01((z - 0.05 - Math.abs(x) * 0.42) * 3.2);
  const scallop = clamp01(Math.sin(y * 13 + Math.cos(x * 11) * 1.1) * 4 - 2.4);
  return mixHex(mixHex(H.back, H.coat, clamp01(y * 0.55)), mixHex(H.cream, H.creamShade, scallop * 0.9), chest);
}

export function hawkBodyParts() {
  const body = sculpt(new SphereGeometry(1, 24, 16), (v) => { const low = Math.max(0, -v.y); v.set(v.x * BODY.rx * (1 + low * 0.08), v.y * BODY.ry, v.z * BODY.rz * (1 + low * 0.05)); });
  const thighs = [-1, 1].map((side) => ({ geo: new SphereGeometry(0.42, 11, 8), x: side * 0.52, y: 0.62, z: 0.24, sy: 0.85, gradient: [H.creamShade, H.cream] }));
  const tail = [-2, -1, 0, 1, 2].map((i) => ({ geo: limb([[i * 0.13, 1.25, -1.05], [i * 0.3, 1.3, -1.6], [i * 0.42, 1.5, -2.1]], [[0.17, 0.05], [0.24, 0.05], [0.07, 0.03]], { segs: 6, steps: 1 }), gradient: i % 2 ? [H.dark, H.back] : [H.back, H.light] }));
  const ruff = Array.from({ length: 11 }, (_, i) => {
    const a = ((i + 0.5) / 11) * Math.PI;
    return { geo: new IcosahedronGeometry(1, 1), x: Math.cos(a) * 0.82, y: 1.98 - Math.sin(a) * 0.16, z: 0.12 + Math.sin(a) * 0.72, sx: 0.27, sy: 0.24, sz: 0.24, gradient: [H.creamShade, H.cream] };
  });
  return [{ geo: body, y: BODY.y, z: BODY.z, paint: coatPaint }, ...thighs, ...tail, ...ruff];
}

export function footParts() {
  return [-1, 1].flatMap((side) => [
    { geo: limb([[side * 0.52, 0.5, 0.26], [side * 0.54, 0.16, 0.34]], [0.15, 0.15], { segs: 9, steps: 1 }), color: H.foot },
    ...[-1, 0, 1].flatMap((k) => [
      { geo: new SphereGeometry(0.15, 8, 6), x: side * 0.54 + k * 0.19, y: 0.12, z: 0.56 - Math.abs(k) * 0.07, sy: 0.75, sz: 1.5, color: H.foot }, { geo: new SphereGeometry(0.075, 6, 4), x: side * 0.54 + k * 0.21, y: 0.09, z: 0.79 - Math.abs(k) * 0.07, sz: 1.4, color: H.claw },
    ]),
  ]);
}

// The head in its own frame: cream cheeks, dark brow feathers that frown over the eyes, a tufted crown and a hooked beak.
export function hawkHeadParts() {
  const skull = { geo: new SphereGeometry(1, 22, 15), sx: HEAD.rx, sy: HEAD.ry, sz: HEAD.rz, paint: ({ x, y, z }) => mixHex(mixHex(H.coat, H.back, clamp01(y * 1.4)), H.cream, clamp01((0.12 - y) * 3) * clamp01(z * 3 + 0.8 - Math.abs(x) * 0.4)) };
  const brows = [-1, 1].flatMap((side) => [0, 1, 2].map((k) => ({
    geo: limb([[side * (0.1 + k * 0.02), 0.26 + k * 0.1, 0.86 - k * 0.09], [side * 0.52, 0.5 + k * 0.1, 0.72 - k * 0.1], [side * (0.98 + k * 0.03), 0.6 + k * 0.11, 0.3 - k * 0.14]], [[0.07, 0.06], [0.13, 0.07], [0.02, 0.02]], { segs: 6, steps: 2, side: [0, 1, 0] }), color: k === 1 ? H.back : H.dark,
  })));
  const tuft = [-1, 0, 1].map((i) => ({ geo: limb([[i * 0.1, 0.7, 0.1], [i * 0.24, 1.0, -0.1], [i * 0.34, 1.08, -0.42]], [[0.15, 0.07], [0.12, 0.06], [0.02, 0.02]], { segs: 6, steps: 2 }), gradient: [H.back, H.light] }));
  return [skull, ...brows, ...tuft];
}

export function beakParts() {
  const upper = { geo: limb([[0, -0.1, 0.62], [0, -0.1, 0.95], [0, -0.22, 1.18], [0, -0.42, 1.2]], [[0.25, 0.19], [0.2, 0.17], [0.12, 0.12], [0.02, 0.02]], { segs: 12, steps: 3 }), paint: ({ y }) => mixHex(H.beak, H.beakTip, clamp01((-0.2 - y) * 5)) };
  const lower = { geo: limb([[0, -0.32, 0.62], [0, -0.35, 0.96]], [[0.18, 0.08], [0.06, 0.04]], { segs: 9, steps: 2 }), color: mixHex(H.beak, BLACK, 0.18) };
  const nostrils = [-1, 1].map((side) => ({ geo: new SphereGeometry(0.03, 6, 5), x: side * 0.13, y: -0.02, z: 0.94, color: H.beakTip }));
  return [upper, lower, ...nostrils];
}

export function buildHawkWing(body, flash, side) {
  return featherWing(body, flash, side, { root: WING_ROOT, pose: WING, rows: WING_ROWS, material: { baseColor: H.coat, flat: true, roughness: 0.75, metalness: 0 } }).wing;
}

// ---------------------------------------------------------------- the knight

export function knightParts() {
  const legs = [-1, 1].flatMap((side) => [
    { geo: limb([[side * 0.2, SEAT.y - 0.1, SEAT.z], [side * 0.55, SEAT.y - 0.28, SEAT.z + 0.22], [side * 0.68, SEAT.y - 0.72, SEAT.z + 0.24]], [0.19, 0.17, 0.15], { segs: 9, steps: 2, side: [0, 0.2, 1] }), gradient: [H.steelShade, H.steel] },
    { geo: new SphereGeometry(0.17, 10, 7), x: side * 0.7, y: SEAT.y - 0.78, z: SEAT.z + 0.32, sz: 1.5, color: H.gold },
  ]);
  const torso = { geo: new SphereGeometry(1, 15, 10), y: SEAT.y + 0.16, z: SEAT.z, sx: 0.44, sy: 0.44, sz: 0.38, gradient: [H.steelShade, H.steel] };
  const guards = [-1, 1].map((side) => ({ geo: new SphereGeometry(0.21, 10, 7), x: side * SHOULDER.x, y: SHOULDER.y + 0.05, z: SHOULDER.z, sy: 0.8, gradient: [H.steelShade, H.steel] }));
  const saddle = { geo: new TorusGeometry(0.5, 0.13, 6, 16).rotateX(Math.PI / 2), y: SEAT.y - 0.3, z: SEAT.z, sy: 0.8, color: H.blueDeep };
  const blanket = { geo: new SphereGeometry(1, 14, 7), y: SEAT.y - 0.5, z: SEAT.z, sx: 0.6, sy: 0.3, sz: 0.56, gradient: [H.gold, H.blue] };
  return [torso, ...guards, ...legs, saddle, blanket, { ...ringPart(0.43, SEAT.y + 0.02, H.gold, 0.05, 0, SEAT.z), sy: 0.88 }, { geo: new SphereGeometry(0.09, 10, 7), y: SEAT.y + 0.24, z: SEAT.z + 0.37, color: H.gold }];
}

export function capePart() {
  return { geo: limb([[0, SEAT.y + 0.42, SEAT.z - 0.3], [0, SEAT.y - 0.05, SEAT.z - 0.66], [0, SEAT.y - 0.35, SEAT.z - 1.15]], [[0.34, 0.05], [0.52, 0.05], [0.66, 0.03]], { segs: 10, steps: 4 }), gradient: [H.blueDeep, H.blue] };
}

// The helmet in its own frame: a round bucket with a dark slit, two bright eyes inside it, gold trim and a big plume.
export function helmParts() {
  const bucket = { geo: sculpt(new SphereGeometry(1, 18, 11), (v) => { v.set(v.x * 0.46, v.y * (v.y > 0 ? 0.42 : 0.36), v.z * 0.45); }), gradient: [H.steelShade, H.steel] };
  const bar = (y, w, h, color, out) => ({ geo: limb([-1, -0.5, 0, 0.5, 1].map((u) => [Math.sin(u * w) * out, y, Math.cos(u * w) * out]), [-1, -0.5, 0, 0.5, 1].map(() => [h, 0.02]), { segs: 6, steps: 2, side: [0, 1, 0] }), color });
  const eyes = [-1, 1].map((side) => ({ geo: new SphereGeometry(0.055, 8, 6), x: side * 0.15, y: 0.0, z: 0.445, color: H.eye }));
  const plume = { geo: limb([[0, 0.36, 0.06], [0, 0.66, -0.06], [0, 0.66, -0.42], [0, 0.32, -0.68]], [[0.08, 0.1], [0.13, 0.16], [0.12, 0.15], [0.02, 0.03]], { segs: 9, steps: 3 }), gradient: [H.blueDeep, H.blue] };
  return [bucket, bar(0, 0.95, 0.085, H.slit, 0.452), bar(0.14, 1.5, 0.035, H.gold, 0.47), bar(-0.14, 1.1, 0.03, H.gold, 0.46), ...eyes, plume, { geo: new SphereGeometry(0.09, 9, 7), y: 0.41, z: 0.08, color: H.gold }];
}

const lancePoint = ([x, y, z], d) => [x - d * LANCE.splay, y + d * LANCE.lean, z + d];

function lanceParts([x, y, z]) {
  const at = (d) => lancePoint([x, y, z], d);
  return [
    { geo: limb([at(-LANCE.back), at(0.35), at(LANCE.length * 0.85), at(LANCE.length)], [0.06, 0.1, 0.05, 0.012], { segs: 9, steps: 2 }), paint: (p) => (Math.sin((p.z + p.x * 2) * 9) > 0.1 ? H.blue : WHITE) },
    { geo: new CylinderGeometry(0.07, 0.24, 0.24, 12).rotateX(Math.PI / 2), x: x - 0.07, y: y + 0.1, z: z + 0.24, rx: -0.39, ry: -0.29, color: H.gold },
  ];
}

function shieldParts([x, y, z]) {
  const face = { x: x + 0.24, y: y + 0.12, z: z + 0.16, ry: 0.35 };
  return [
    { geo: new SphereGeometry(0.42, 16, 8), ...face, sz: 0.24, color: H.blue }, { geo: new TorusGeometry(0.41, 0.05, 5, 18), ...face, color: H.gold }, { geo: new SphereGeometry(0.13, 10, 7), ...face, x: face.x + 0.03, z: face.z + 0.09, color: H.gold },
  ];
}

export function buildKnightArm(body, flash, side) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const hand = side < 0 ? [-0.48, -0.1, 0.36] : [0.42, -0.24, 0.34];
  vertexMesh(arm, [
    { geo: limb([[0, 0, 0], [side * 0.26, -0.2, 0.08], hand], [0.14, 0.13, 0.12], { segs: 9, steps: 2, side: [0, 0.3, 1] }), gradient: [H.steelShade, H.steel] }, { geo: new SphereGeometry(0.15, 10, 8), x: hand[0], y: hand[1], z: hand[2], color: H.steelShade },
    ...(side < 0 ? lanceParts(hand) : shieldParts(hand)),
  ], { baseColor: H.steel, roughness: 0.35, metalness: 0.35 }, flash);
  // A spark of the storm on the point of the lance.
  if (side < 0) haloAt(arm, C.wind, SPARK, lancePoint(hand, LANCE.length));
  return arm;
}

// Pale ribbons of wind that circle the rider; `idle` turns the group, and the death look hides it.
export function buildWind(body) {
  const group = pivotAt(body, [0, 0, 0]);
  const parts = WIND_ARCS.map(([radius, y, arc], i) => ({ geo: new TorusGeometry(radius, 0.035, 4, 24, arc), y, rx: Math.PI / 2, ry: (i / 3) * TAU, color: C.wind }));
  vertexMesh(group, parts, { baseColor: C.wind, emissive: C.wind, emissiveIntensity: WIND_EMISSIVE, roughness: 0.4 }, null).castShadow = false;
  return hideOnDeath(group);
}
