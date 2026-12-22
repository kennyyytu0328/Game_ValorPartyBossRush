// Spore King (1-2), parts: a grumpy, pear-shaped mushroom under a big spotted cap with a crown on it. Gills under the cap, a
// frill round its neck, a beard of threads, root feet, stubby arms and little mushrooms that grow where they like.
// Merge parts with vertex colours; it faces +z.
import { CylinderGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { vertexMesh } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { TAU } from '../constants.js';
import { pivotAt } from './sea-ruins-parts.js';

export const KING = {
  cap: 0xff4f86, capDark: 0xa81e62, spot: 0xfff3cf, gill: 0xffc2d4, gillDark: 0xb8567f, stem: 0xffeec4, stemDark: 0xe0b47e, blush: 0xffa9a0, brow: 0x8a5a34, root: 0xb0804e, rootDark: 0x74502e, mouth: 0x5a1a38, fang: 0xffffff, beard: 0xfffaf0, gold: 0xffca3a, goldDark: 0xd98a1c, spore: 0xb6f04a, glow: 0x7ad03a, iris: 0x3fcf4a,
};
const K = KING;

const CAP = { rx: 1.66, ry: 0.86, rz: 1.5 };
// Where the cap sits, and how far it is pushed back so that its rim never hides the eyes from the high camera.
export const CAP_AT = { y: 1.94, z: -0.12, tilt: -0.2 };
export const EYES = { x: 0.37, y: 1.5, z: 0.72, radius: 0.32 };
const SHOULDER = { x: 0.84, y: 1.2, z: 0.2 };
const HAND = [0.5, -0.42, 0.3];
const GILLS = 30;

const clamp01 = (n) => Math.min(1, Math.max(0, n));

export function stemParts() {
  // Pear: wide at the belly, narrower under the cap.
  const pear = { geo: sculpt(new SphereGeometry(1, 28, 18), (v) => { const slim = 1 - 0.18 * clamp01(v.y) ** 1.4 + 0.1 * clamp01(-v.y + 0.2); v.set(v.x * 1.0 * slim, v.y * 1.02, v.z * 0.93 * slim); }), y: 1.2, paint: ({ x, y, z }) => mixHex(mixHex(K.stemDark, K.stem, clamp01(0.15 + y * 0.6)), K.blush, 0.8 * clamp01(1 - Math.hypot(Math.abs(x) - 0.64, y - 1.18) * 5) * (z > 0.3 ? 1 : 0)) };
  const folds = [0.5, 0.78].map((y, i) => ({ geo: new TorusGeometry(1, 0.05, 6, 28).rotateX(Math.PI / 2), y, sx: 0.98 - i * -0.05, sz: 0.92 - i * -0.05, color: mixHex(K.stemDark, K.stem, 0.45) }));
  const nose = { geo: new SphereGeometry(1, 12, 8), y: 1.3, z: 0.97, sx: 0.15, sy: 0.12, sz: 0.12, color: K.blush };
  return [pear, ...folds, nose];
}

export function faceParts() {
  const brows = [-1, 1].map((side) => ({ geo: limb([[side * 0.08, 1.72, 1.0], [side * 0.4, 1.9, 0.95], [side * 0.76, 1.93, 0.66]], [[0.07, 0.1], [0.11, 0.11], [0.03, 0.04]], { segs: 7, steps: 2, side: [0, 1, 0] }), color: K.brow }));
  const mouth = { geo: limb([[-0.3, 1.0, 0.92], [0, 1.1, 0.99], [0.3, 1.0, 0.92]], [[0.03, 0.05], [0.09, 0.06], [0.03, 0.05]], { segs: 8, steps: 3, side: [0, 1, 0] }), color: K.mouth };
  const fangs = [-1, 1].map((side) => ({ geo: limb([[side * 0.15, 1.08, 1.02], [side * 0.17, 0.9, 1.04]], [0.06, 0.01], { segs: 6, steps: 1 }), color: K.fang }));
  // Threads of mycelium: a beard, longest in the middle.
  const beard = Array.from({ length: 9 }, (_, i) => {
    const u = i / 4 - 1;
    const long = 0.62 - Math.abs(u) * 0.3 - (i % 2) * 0.09;
    return { geo: limb([[u * 0.42, 0.95 + Math.abs(u) * 0.1, 0.98 - Math.abs(u) * 0.14], [u * 0.46, 0.95 - long * 0.5, 1.1 - Math.abs(u) * 0.16], [u * 0.36, 0.95 - long, 1.12 - Math.abs(u) * 0.14]], [0.085, 0.09, 0.015], { segs: 7, steps: 3 }), gradient: [K.stem, K.beard] };
  });
  return [...brows, mouth, ...fangs, ...beard];
}

export function rootParts() {
  const root = (points, radii) => ({ geo: limb(points, radii, { segs: 8, steps: 2 }), gradient: [K.rootDark, K.root] });
  const feet = [-1, 1].flatMap((side) => [
    root([[side * 0.42, 0.5, 0.15], [side * 0.52, 0.24, 0.4], [side * 0.56, 0.14, 0.74]], [0.32, 0.26, 0.12]), ...[-1, 0, 1].map((k) => root([[side * 0.54 + k * 0.12, 0.16, 0.6], [side * 0.58 + k * 0.24, 0.12, 0.86], [side * 0.6 + k * 0.32, 0.05, 1.04 - Math.abs(k) * 0.08]], [0.1, 0.08, 0.015])),
  ]);
  const runners = [1.9, 2.7, 3.6, 4.4].map((a, i) => root([[Math.cos(a) * 0.6, 0.45, -Math.abs(Math.sin(a)) * 0.6], [Math.cos(a) * 1.15, 0.2, -Math.abs(Math.sin(a)) * 1.0], [Math.cos(a) * (1.5 + (i % 2) * 0.15), 0.04, -Math.abs(Math.sin(a)) * 1.3]], [0.2, 0.13, 0.02]));
  return [...feet, ...runners];
}

// Small mushrooms: [x, y, z, size, lean].
export function miniParts() {
  return [[1.02, 0.12, -0.35, 0.62, 0.2], [0.9, 0.05, 0.72, 0.42, 0.1], [-1.0, 0.1, 0.1, 0.55, -0.2], [-0.98, 0.05, 0.62, 0.34, -0.1]].flatMap(([x, y, z, s, lean]) => [
    { geo: limb([[x, y - 0.1, z], [x + lean * 0.5 * s, y + 0.35 * s, z], [x + lean * s, y + 0.62 * s, z]], [0.14 * s, 0.11 * s, 0.12 * s], { segs: 7, steps: 1 }), color: K.stem }, { geo: new SphereGeometry(1, 12, 5, 0, TAU, 0, Math.PI * 0.56), x: x + lean * s, y: y + 0.6 * s, z, rz: -lean, sx: 0.42 * s, sy: 0.36 * s, sz: 0.42 * s, gradient: [K.capDark, K.cap] },
    { geo: new SphereGeometry(0.085 * s, 6, 4), x: x + (lean + 0.14) * s, y: y + 0.9 * s, z: z + 0.2 * s, color: K.spot },
  ]);
}

// ---- the cap, in the frame of its pivot: y 0 is the rim --------------------------------------------

const capPoint = (turn, polar, lift = 1) => [Math.sin(polar) * Math.sin(turn) * CAP.rx * lift, Math.cos(polar) * CAP.ry * lift, Math.sin(polar) * Math.cos(turn) * CAP.rz * lift];

export function capParts() {
  // The rim droops in soft waves and rolls under.
  const dome = { geo: sculpt(new SphereGeometry(1, 40, 13, 0, TAU, 0, Math.PI * 0.6), (v) => {
    const turn = Math.atan2(v.x, v.z);
    const low = clamp01(1 - v.y * 1.6);
    v.set(v.x * CAP.rx, (v.y > 0 ? v.y * CAP.ry : v.y * 0.5) + Math.sin(turn * 5) * 0.045 * low, v.z * CAP.rz);
  }), paint: ({ y }) => mixHex(K.capDark, K.cap, clamp01(0.35 + y * 1.3)) };
  const spots = [[0.25, 0.62, 0.3], [-0.75, 0.86, 0.25], [1.15, 0.95, 0.27], [-0.12, 1.2, 0.17], [0.62, 1.24, 0.14], [-1.45, 1.12, 0.22], [2.1, 0.8, 0.28], [3.0, 1.0, 0.26], [-2.3, 0.85, 0.28], [1.8, 1.25, 0.16], [-2.0, 1.28, 0.15]].map(([turn, polar, size]) => {
    const [x, y, z] = capPoint(turn, polar, 0.985);
    return { geo: new SphereGeometry(1, 10, 6), x, y, z, rx: Math.cos(turn) * polar * 0.85, rz: -Math.sin(turn) * polar * 0.85, sx: size, sy: 0.075, sz: size, color: K.spot };
  });
  return [dome, ...spots];
}

export function gillParts() {
  const disc = { geo: sculpt(new CylinderGeometry(1, 0.42, 1, GILLS * 2, 3, true), (v) => {
    const out = Math.hypot(v.x, v.z);
    const ridge = Math.cos(Math.atan2(v.x, v.z) * GILLS) * 0.03;
    v.set(v.x * CAP.rx * 0.95, -0.24 + out * 0.12 + ridge, v.z * CAP.rz * 0.95);
  }), paint: ({ x, z }) => (Math.cos(Math.atan2(x / CAP.rx, z / CAP.rz) * GILLS) > 0 ? K.gill : K.gillDark) };
  const frill = { geo: sculpt(new CylinderGeometry(0.66, 0.98, 0.26, 36, 2, true), (v) => { v.y += Math.sin(Math.atan2(v.x, v.z) * 9) * 0.05 * (v.y < 0 ? 1 : 0); }), y: -0.2, sz: 0.94, color: K.stem };
  return [disc, frill];
}

export function crownParts() {
  const band = { geo: new CylinderGeometry(0.42, 0.38, 0.17, 20, 1, true), y: 0.9, color: K.gold };
  const rims = [0.82, 0.98].map((y) => ({ geo: new TorusGeometry(y > 0.9 ? 0.42 : 0.385, 0.035, 5, 20).rotateX(Math.PI / 2), y, color: K.goldDark }));
  const points = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU; const [x, z] = [Math.sin(a) * 0.42, Math.cos(a) * 0.42]; return [{ geo: limb([[x, 0.95, z], [x * 1.12, 1.18, z * 1.12]], [[0.13, 0.04], [0.02, 0.02]], { segs: 6, steps: 1, side: [Math.cos(a), 0, -Math.sin(a)] }), color: K.gold }, { geo: new SphereGeometry(0.055, 7, 5), x: x * 1.13, y: 1.2, z: z * 1.13, color: K.spot }]; }).flat();
  return [band, ...rims, ...points, { geo: new SphereGeometry(1, 9, 6), y: 0.9, z: 0.41, sx: 0.08, sy: 0.08, sz: 0.05, color: K.spore }];
}

export function buildArm(body, flash, side, look) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const [hx, hy, hz] = [side * HAND[0], HAND[1], HAND[2]];
  vertexMesh(arm, [
    { geo: limb([[side * -0.12, 0.04, -0.04], [side * 0.26, -0.18, 0.08], [hx, hy, hz]], [0.25, 0.19, 0.2], { segs: 11, steps: 3, side: [0, 0.4, 1] }), gradient: [K.stemDark, K.stem] }, { geo: new SphereGeometry(1, 14, 10), x: hx, y: hy, z: hz + 0.04, sx: 0.27, sy: 0.25, sz: 0.27, color: K.stem },
    ...[-1, 0, 1].map((k) => ({ geo: limb([[hx + k * 0.13, hy - 0.06, hz + 0.18], [hx + k * 0.19, hy - 0.16, hz + 0.34], [hx + k * 0.17, hy - 0.28, hz + 0.4]], [0.095, 0.085, 0.03], { segs: 7, steps: 2 }), gradient: [K.root, K.stem] })), { geo: new TorusGeometry(0.2, 0.05, 6, 14).rotateX(Math.PI / 2), x: hx * 0.78, y: hy + 0.12, z: hz * 0.8, rz: -side * 0.7, color: K.gold },
  ], look, flash);
  return arm;
}
