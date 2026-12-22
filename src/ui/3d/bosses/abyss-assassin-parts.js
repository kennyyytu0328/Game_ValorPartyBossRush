// Abyss Assassin (4-2), parts: a small thief in a hood far too big for it. A dark face in the hood, a short tunic with straps,
// a cloak with a torn hem that is open in front, boots, a thick scarf with two long tails, and a curved glowing blade in
// each fist. Merge parts with vertex colours; it faces +z.
import { SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { vertexMesh } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { TAU } from '../constants.js';
import { pivotAt } from './sea-ruins-parts.js';

export const ASSASSIN = {
  cloth: 0xa060ff, clothLight: 0xcfa4ff, clothDark: 0x6a34c8, inside: 0x2a1260, face: 0x1a0e36, faceLight: 0x34205e, tunic: 0x38247a, strap: 0xd8a24a, boot: 0x2c1c5c, wrap: 0xcfc0f4,
  scarf: 0xff3f74, scarfDark: 0xb81e58, steel: 0xeef6ff, steelDark: 0x8fa4d8, edge: 0x5ef2ff, edgeGlow: 0x18c4e8, iris: 0x5ef2ff,
};
const A = ASSASSIN;

const HOOD = { y: 2.48, z: 0.02, rx: 1.08, ry: 0.92, rz: 0.94 };
const FACE = { y: 2.42, z: 0.3, rx: 0.86, ry: 0.7, rz: 0.78 };
export const EYES = { x: 0.37, y: 2.46, z: 0.78, radius: 0.31 };
const CLOAK = { y: 1.12, gap: 0.62, teeth: 13 };
export const SHOULDER = { x: 0.6, y: 1.56, z: 0.12 };
const FIST = [0.56, -0.5, 0.46];
const SCARF = { y: 1.74, tails: [[0.34, 1.62, 0.95, 0.24], [0.2, 1.5, 0.45, 0.19]] }; // [x, y, reach to the side, width]
export const BROOCH = [0, 1.62, 0.66];

const clamp01 = (n) => Math.min(1, Math.max(0, n));

// A hood pulled to a floppy point at the back, darker in its folds.
export function hoodParts() {
  const shell = { geo: sculpt(new SphereGeometry(1, 30, 20), (v) => { const back = Math.max(0, -v.z); v.set(v.x * HOOD.rx, v.y * HOOD.ry + back * Math.max(0, v.y) * 0.16, v.z * HOOD.rz * (1 + back * 0.1)); }), y: HOOD.y, z: HOOD.z, paint: ({ x, y }) => mixHex(mixHex(A.clothDark, A.cloth, clamp01((y - 1.5) * 0.7)), A.clothLight, clamp01(Math.sin(x * 7) * 0.5) * clamp01(y - 2.5)) };
  const tip = { geo: limb([[0, 3.05, -0.35], [0.05, 3.32, -0.72], [0.16, 3.24, -1.12], [0.28, 2.92, -1.32]], [0.42, 0.28, 0.16, 0.04], { segs: 11, steps: 3 }), gradient: [A.clothDark, A.cloth] };
  const rim = { geo: sculpt(new TorusGeometry(0.86, 0.12, 8, 36), (v) => { v.set(v.x, v.y * 0.86 - (v.y > 0 ? Math.max(0, 0.35 - Math.abs(v.x)) * 0.3 : 0), v.z); }), y: HOOD.y - 0.03, z: 0.56, color: A.clothLight };
  return [shell, tip, rim];
}

export function facePart() {
  return { geo: new SphereGeometry(1, 24, 16), y: FACE.y, z: FACE.z, sx: FACE.rx, sy: FACE.ry, sz: FACE.rz, paint: ({ y, z }) => mixHex(A.face, A.faceLight, clamp01((2.5 - y) * 1.2) * clamp01(z)) };
}

export function bodyParts() {
  const tunic = { geo: sculpt(new SphereGeometry(1, 22, 14), (v) => { const low = Math.max(0, -v.y); v.set(v.x * 0.6 * (1 + low * 0.22), v.y * 0.72, v.z * 0.54 * (1 + low * 0.2)); }), y: 1.16, z: 0.06, gradient: [mixHex(A.tunic, A.face, 0.4), A.tunic] };
  const legs = [-1, 1].flatMap((side) => [
    { geo: limb([[side * 0.3, 0.72, 0.06], [side * 0.34, 0.3, 0.1]], [0.23, 0.21], { segs: 10, steps: 1 }), color: A.tunic }, { geo: new SphereGeometry(1, 14, 9), x: side * 0.36, y: 0.19, z: 0.24, sx: 0.27, sy: 0.21, sz: 0.42, gradient: [A.face, A.boot] },
    { geo: new TorusGeometry(0.22, 0.06, 6, 16).rotateX(Math.PI / 2), x: side * 0.34, y: 0.4, z: 0.1, color: A.wrap },
  ]);
  return [tunic, ...legs];
}

export function strapParts() {
  const belt = { geo: new TorusGeometry(0.67, 0.07, 6, 26).rotateX(Math.PI / 2), y: 0.92, z: 0.08, sz: 0.9, color: A.strap };
  const sash = { geo: limb([[-0.44, 1.66, 0.42], [-0.05, 1.3, 0.66], [0.36, 0.98, 0.66]], [[0.07, 0.03], [0.08, 0.03], [0.07, 0.03]], { segs: 6, steps: 3, side: [0.6, 0.8, 0] }), color: A.strap };
  const buckle = { geo: new SphereGeometry(0.11, 10, 7), y: 0.92, z: 0.71, sz: 0.5, color: A.steel };
  const pouches = [-0.48, 0.52].map((x) => ({ geo: new SphereGeometry(0.15, 9, 7), x, y: 0.8, z: 0.52, sy: 1.1, sz: 0.7, color: mixHex(A.strap, A.face, 0.45) }));
  return [belt, sash, buckle, ...pouches];
}

// The cloak: a bell round the back and sides with a torn hem. It is one sheet, drawn double-sided.
export function cloakPart() {
  const shell = new SphereGeometry(1, 34, 14, Math.PI / 2 + CLOAK.gap, TAU - CLOAK.gap * 2, 0.25, 1.75);
  const geo = sculpt(shell, (v) => {
    const low = Math.max(0, 0.75 - v.y);
    const turn = Math.atan2(v.x, -v.z);
    const fold = 1 + 0.05 * low * Math.cos(turn * 9);
    const tooth = v.y < -0.3 ? 0.18 * Math.abs(((turn * CLOAK.teeth) / TAU + 50) % 1 - 0.5) * 2 : 0;
    v.set(v.x * (0.72 + low * 0.3) * fold, v.y * (v.y < 0 ? 1.75 : 0.72) - tooth, v.z * (0.66 + low * 0.32) * fold - 0.05);
  });
  return { geo, y: CLOAK.y, paint: ({ x, y, z }) => mixHex(mixHex(A.inside, A.cloth, clamp01(0.3 + y * 0.45)), A.clothLight, 0.3 * clamp01(Math.cos(Math.atan2(x, -z) * 9))) };
}

export const scarfPart = () => ({ geo: sculpt(new TorusGeometry(0.58, 0.21, 9, 26).rotateX(Math.PI / 2), (v) => { v.set(v.x * 1.05, v.y * 0.9 + Math.sin(Math.atan2(v.z, v.x) * 5) * 0.03, v.z); }), y: SCARF.y, z: 0.1, gradient: [A.scarfDark, A.scarf] });

// Long tails that stream to the left behind the shoulder; each is a group with its origin at the knot, so it can sway.
export function buildTails(body, look, flash) {
  return SCARF.tails.map(([x, y, reach, width], i) => {
    const group = pivotAt(body, [x, y, -0.5]);
    const path = [[0, 0, 0], [reach * 0.45, 0.16, -0.42], [reach * 0.95, -0.06, -0.72], [reach * 1.5, 0.14, -1.05], [reach * 1.85, 0.02, -1.35]];
    vertexMesh(group, [{ geo: limb(path, [[width * 0.7, 0.07], [width, 0.05], [width, 0.045], [width * 0.8, 0.035], [0.02, 0.015]], { segs: 7, steps: 4, side: [0, 1, 0] }), gradient: i ? [A.scarfDark, A.scarf] : [A.scarf, A.scarfDark] }], look, flash).castShadow = false;
    return group;
  });
}

// The curve of a blade from the fist, forwards, up and outwards.
const bladeAt = ([x, y, z], side) => [[0, 0, 0.1], [0.06, 0.1, 0.52], [0.18, 0.4, 0.9], [0.34, 0.86, 1.08]].map(([out, up, ahead]) => [x + side * out, y + up, z + ahead]);

export function buildArm(body, flash, side, looks) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const hand = [side * FIST[0], FIST[1], FIST[2]];
  const [hx, hy, hz] = hand;
  vertexMesh(arm, [
    { geo: limb([[-side * 0.05, 0.04, 0], [side * 0.34, -0.2, 0.14], hand], [0.24, 0.2, 0.16], { segs: 11, steps: 3, side: [0, 0.3, 1] }), gradient: [A.clothDark, A.cloth] }, { geo: new SphereGeometry(0.19, 12, 9), x: hx, y: hy, z: hz, color: A.wrap },
    ...[0.62, 0.8].map((u) => ({ geo: new SphereGeometry(0.2, 9, 5), x: side * (0.34 + 0.22 * u), y: -0.2 - 0.3 * u, z: 0.14 + 0.32 * u, sy: 0.35, rx: 0.9, color: A.wrap })),
  ], looks.cloth, flash);
  const path = bladeAt(hand, side);
  const blade = vertexMesh(arm, [
    { geo: limb(path, [[0.09, 0.04], [0.15, 0.045], [0.15, 0.04], [0.012, 0.012]], { segs: 8, steps: 4, side: [0, 1, -0.6] }), gradient: [A.steelDark, A.steel] },
    { geo: limb([[hx, hy, hz - 0.28], [hx, hy, hz + 0.14]], [0.06, 0.07], { segs: 7, steps: 1 }), color: A.boot }, { geo: new TorusGeometry(0.12, 0.045, 6, 14), x: hx, y: hy + 0.01, z: hz + 0.2, color: A.strap },
  ], looks.steel, flash);
  blade.userData.part = 'held';
  const edge = path.map(([x, y, z], i) => [x, y - 0.13 + i * 0.012, z + 0.07]);
  const glow = vertexMesh(arm, [{ geo: limb(edge, [0.025, 0.045, 0.045, 0.008], { segs: 6, steps: 4 }), color: A.edge }], looks.glow, null);
  glow.castShadow = false;
  glow.userData.part = 'held';
  return arm;
}
