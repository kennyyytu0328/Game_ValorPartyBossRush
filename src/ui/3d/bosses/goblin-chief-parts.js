// Goblin Chief (1-3), parts: a pot-bellied little warlord with a head as big as its belly and ears wider than its shoulders.
// Fur round its neck, ribs of bone over its chest, patched leather, a belt of trophies, a notched cleaver and a war horn.
// Merge parts with vertex colours; it faces +z.
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { membrane, vertexMesh } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { TAU } from '../constants.js';
import { pivotAt } from './sea-ruins-parts.js';

export const CHIEF = {
  skin: 0x7cc93f, skinDark: 0x4a8a26, belly: 0xb4e06e, inner: 0xf09a8a, nose: 0x9ad650, bone: 0xf6ead0, boneDark: 0xd0b484, leather: 0x8a5230, leatherDark: 0x553018, patch: 0xc07c44, stitch: 0xf0d8a8, fur: 0xa8683a, furDark: 0x6a3c1e, steel: 0xd6dfe8, steelDark: 0x8896a6, gold: 0xffc93a, ember: 0xff6a2a, paint: 0xe23a2e, dark: 0x3a1a14, hair: 0xe0482a, iris: 0xffc62a,
};
const C = CHIEF;

const HEAD = { y: 2.3, z: 0.16, rx: 1.02, ry: 0.8, rz: 0.82 };
export const EYES = { x: 0.4, y: 2.38, z: 0.72, radius: 0.33 };
export const EAR_AT = { x: 0.86, y: 2.42, z: 0.06 };
export const GEM = { y: 0.86, z: 1.0 };
const SHOULDER = { x: 0.88, y: 1.36, z: 0.14 };
const HAND = [0.56, -0.44, 0.4];

const clamp01 = (n) => Math.min(1, Math.max(0, n));

export function skinParts() {
  const belly = { geo: sculpt(new SphereGeometry(1, 22, 14), (v) => { const low = clamp01(0.3 - v.y); v.set(v.x * (0.96 + low * 0.1), v.y * 0.86, v.z * (0.84 + low * 0.18)); }), y: 1.08, paint: ({ x, y, z }) => mixHex(mixHex(C.skinDark, C.skin, clamp01(y * 0.8)), C.belly, z > 0 ? clamp01(1.5 - Math.hypot(x, (y - 1.1) * 0.9) * 1.7) : 0) };
  const navel = { geo: new SphereGeometry(0.06, 7, 5), y: 1.1, z: 0.94, sz: 0.4, color: C.skinDark };
  const legs = [-1, 1].flatMap((side) => [
    { geo: limb([[side * 0.42, 0.55, 0.05], [side * 0.48, 0.2, 0.1]], [0.3, 0.24], { segs: 10, steps: 1 }), color: C.skin }, { geo: new SphereGeometry(1, 13, 8), x: side * 0.52, y: 0.17, z: 0.3, sx: 0.31, sy: 0.19, sz: 0.46, gradient: [C.skinDark, C.skin] }, ...[-1, 0, 1].map((k) => ({ geo: new SphereGeometry(0.105, 7, 5), x: side * 0.52 + k * 0.18, y: 0.12, z: 0.72 - Math.abs(k) * 0.06, color: C.nose })),
  ]);
  return [belly, navel, ...legs];
}

export function headParts() {
  const skull = { geo: sculpt(new SphereGeometry(1, 24, 15), (v) => { const jaw = clamp01(-v.y); v.set(v.x * HEAD.rx * (1 + jaw * 0.08), v.y * HEAD.ry, v.z * HEAD.rz * (1 + jaw * 0.14)); }), y: HEAD.y, z: HEAD.z, paint: ({ x, y, z }) => {
    const light = mixHex(C.skinDark, C.skin, clamp01((y - 1.4) * 1.1));
    return z > 0 && Math.abs(x) < 0.5 && y < 2.0 ? mixHex(light, C.belly, 0.35) : light;
  } };
  // Two bars of war paint on each cheek, laid on the skull.
  const cheek = (turn, y) => { const r = Math.sqrt(1 - ((y - HEAD.y) / HEAD.ry) ** 2); return [Math.sin(turn) * HEAD.rx * r * 1.03, y, HEAD.z + Math.cos(turn) * HEAD.rz * r * 1.05]; };
  const paint = [-1, 1].flatMap((side) => [2.08, 1.94].map((y) => ({ geo: limb([cheek(side * 0.95, y - 0.03), cheek(side * 1.2, y + 0.02), cheek(side * 1.45, y + 0.05)], [[0.05, 0.03], [0.055, 0.03], [0.02, 0.02]], { segs: 6, steps: 2, side: [0, 1, 0] }), color: C.paint })));
  const nose = { geo: limb([[0, 2.42, 0.92], [0, 2.24, 1.14], [0, 2.14, 1.2]], [[0.1, 0.09], [0.17, 0.15], [0.13, 0.08]], { segs: 10, steps: 3 }), color: C.nose };
  const nostrils = [-1, 1].map((side) => ({ geo: new SphereGeometry(0.11, 9, 6), x: side * 0.15, y: 2.18, z: 1.08, color: C.nose }));
  const brows = [-1, 1].map((side) => ({ geo: limb([[side * 0.08, 2.6, 1.0], [side * 0.45, 2.8, 0.96], [side * 0.86, 2.86, 0.66]], [[0.09, 0.12], [0.14, 0.13], [0.04, 0.05]], { segs: 8, steps: 2, side: [0, 1, 0] }), color: C.skinDark }));
  const lip = { geo: limb([[-0.55, 1.88, 0.84], [-0.25, 1.78, 1.04], [0.25, 1.78, 1.04], [0.55, 1.88, 0.84]], [[0.06, 0.07], [0.1, 0.1], [0.1, 0.1], [0.06, 0.07]], { segs: 8, steps: 3, side: [0, 1, 0] }), color: C.skin };
  return [skull, ...paint, nose, ...nostrils, ...brows, lip];
}

export function toothParts() {
  const mouth = { geo: new SphereGeometry(1, 14, 7), y: 1.93, z: 0.9, sx: 0.48, sy: 0.08, sz: 0.13, color: C.dark };
  const tusks = [-1, 1].map((side) => ({ geo: limb([[side * 0.36, 1.82, 1.0], [side * 0.42, 2.0, 1.1], [side * 0.4, 2.18, 1.08]], [0.09, 0.075, 0.012], { segs: 8, steps: 2 }), color: C.bone }));
  const teeth = [-0.12, 0.12].map((x) => ({ geo: limb([[x, 1.84, 1.08], [x, 1.98, 1.1]], [0.055, 0.02], { segs: 6, steps: 1 }), color: C.bone }));
  // A topknot of red hair through a ring of bone.
  const hair = [-0.3, 0, 0.3].map((lean) => ({ geo: limb([[lean * 0.2, 3.0, 0.02], [lean * 0.6, 3.28, -0.06], [lean * 1.25, 3.4 - Math.abs(lean) * 0.35, -0.2]], [0.12, 0.13, 0.015], { segs: 7, steps: 3 }), gradient: [C.paint, C.hair] }));
  return [mouth, ...tusks, ...teeth, ...hair, { geo: new TorusGeometry(0.15, 0.06, 6, 14).rotateX(Math.PI / 2), y: 3.08, z: 0, color: C.bone }];
}

// Fur: a thick collar of tufts, thickest on the shoulders and open under the chin.
export function furParts() {
  const collar = { geo: new TorusGeometry(0.74, 0.22, 6, 20).rotateX(Math.PI / 2), y: 1.6, z: -0.04, sx: 1.12, sz: 0.94, color: C.furDark };
  const tufts = [0, 1].flatMap((row) => Array.from({ length: 16 }, (_, i) => {
    const a = ((i + row * 0.5) / 16) * TAU;
    const [sx, cz] = [Math.sin(a), Math.cos(a)];
    const r = 0.86 + row * 0.06;
    const y = 1.72 - row * 0.12;
    return { geo: limb([[sx * r * 0.95, y, cz * r * 0.8 - 0.04], [sx * r * 1.22, y - 0.14, cz * r * 1.02 - 0.04], [sx * r * 1.25, y - 0.4, cz * r * 1.04 - 0.04]], [[0.18, 0.11], [0.15, 0.09], [0.01, 0.01]], { segs: 5, steps: 1, side: [cz, 0, -sx] }), gradient: [C.furDark, i % 2 ? C.fur : mixHex(C.fur, C.patch, 0.5)] };
  }));
  return [collar, ...tufts];
}

export function armourParts() {
  const ribs = [1.42, 1.24].flatMap((y, i) => [-1, 1].map((side) => ({ geo: limb([[side * 0.06, y - 0.02, 0.98 - i * -0.02], [side * 0.42, y + 0.05, 0.9], [side * 0.74, y - 0.02, 0.62]], [0.075, 0.07, 0.03], { segs: 7, steps: 3, side: [0, 1, 0] }), color: C.bone })));
  const spine = { geo: limb([[0, 1.5, 0.92], [0, 1.18, 1.04]], [0.08, 0.055], { segs: 7, steps: 1 }), color: C.boneDark };
  // The trophy belt: small skulls and fangs that hang from it.
  const skulls = [-0.62, 0.62].flatMap((x) => [{ geo: new SphereGeometry(0.15, 10, 7), x, y: 0.7, z: 0.86, color: C.bone }, { geo: new BoxGeometry(0.15, 0.09, 0.1), x, y: 0.58, z: 0.92, color: C.bone }, ...[-1, 1].map((e) => ({ geo: new SphereGeometry(0.042, 6, 4), x: x + e * 0.06, y: 0.71, z: 0.995, color: C.dark }))]);
  const fangs = [-0.36, 0.36, -0.92, 0.92].map((x) => ({ geo: limb([[x, 0.74, 1.0 - Math.abs(x) * 0.42], [x, 0.52, 1.03 - Math.abs(x) * 0.42]], [0.06, 0.01], { segs: 6, steps: 1 }), color: C.bone }));
  return [...ribs, spine, ...skulls, ...fangs];
}

export function leatherParts() {
  const belt = { geo: new CylinderGeometry(1.0, 1.02, 0.19, 28, 1, true), y: 0.82, sz: 0.97, gradient: [C.leatherDark, C.leather] };
  const kilt = { geo: sculpt(new CylinderGeometry(0.99, 1.08, 0.46, 32, 3, true), (v) => { const low = clamp01(0.5 - v.y / 0.46); v.y += Math.sin(Math.atan2(v.x, v.z) * 8) * 0.07 * low; }), y: 0.58, sz: 0.95, paint: ({ x, y, z }) => { const a = Math.atan2(x, z); return Math.abs(Math.sin(a * 2.5 + 0.6)) > 0.86 && y > 0.45 ? C.patch : mixHex(C.leatherDark, C.leather, clamp01((y - 0.3) * 2.2)); } };
  const stitches = [-0.5, 0.18, 0.5].flatMap((x) => [0, 1, 2].map((k) => ({ geo: new BoxGeometry(0.1, 0.025, 0.03), x: x + 0.05, y: 0.5 + k * 0.08, z: 1.06 - Math.abs(x) * 0.28, rz: 0.5, color: C.stitch })));
  return [belt, kilt, ...stitches];
}

export function goldParts() {
  const buckle = { geo: new TorusGeometry(0.17, 0.05, 6, 18), y: GEM.y - 0.03, z: GEM.z + 0.02, color: C.gold };
  return [buckle];
}

export function buildEar(body, side, flash, look) {
  const ear = pivotAt(body, [side * EAR_AT.x, EAR_AT.y, EAR_AT.z]);
  const shape = (wide, thick, z) => limb([[side * -0.1, 0, z], [side * 0.34, 0.16, z], [side * 0.78, 0.36, z - 0.04], [side * 1.16, 0.7, z - 0.12]], [[wide * 0.7, thick], [wide, thick], [wide * 0.62, thick * 0.8], [0.015, 0.015]], { segs: 8, steps: 3, side: [0, 1, 0] });
  vertexMesh(ear, [
    { geo: shape(0.36, 0.09, 0), gradient: [C.skinDark, C.skin] }, { geo: shape(0.24, 0.05, 0.07), color: C.inner }, { geo: new TorusGeometry(0.12, 0.03, 6, 14), x: side * 0.5, y: -0.16, z: 0.04, color: C.gold },
  ], look, flash);
  return ear;
}

function armParts(side) {
  const [hx, hy, hz] = [side * HAND[0], HAND[1], HAND[2]];
  return [
    { geo: limb([[side * -0.06, 0.02, -0.04], [side * 0.34, -0.22, 0.1], [hx, hy, hz]], [0.28, 0.24, 0.17], { segs: 11, steps: 3, side: [0, 0.4, 1] }), gradient: [C.skinDark, C.skin] }, { geo: new SphereGeometry(1, 13, 9), x: hx, y: hy, z: hz, sx: 0.24, sy: 0.22, sz: 0.24, color: C.skin },
    ...[-1, 0, 1].map((k) => ({ geo: new SphereGeometry(0.095, 8, 6), x: hx - side * 0.04, y: hy + k * 0.13, z: hz + 0.2 - Math.abs(k) * 0.03, sx: 1.35, color: C.nose })), { geo: new CylinderGeometry(0.21, 0.24, 0.2, 12), x: hx * 0.8, y: hy + 0.12, z: hz * 0.74, rz: side * 0.7, color: C.leather },
  ];
}

// Outline of the cleaver from the hand up: the back edge is straight, the notches are on the front.
const BLADE = [[-0.1, 0.32], [0.16, 0.32], [0.34, 0.5], [0.27, 0.62], [0.42, 0.72], [0.33, 0.86], [0.46, 0.96], [0.34, 1.12], [0.42, 1.28], [-0.02, 1.36], [-0.16, 1.2]];

// The sword arm: the cleaver points up and away from the head.
export function buildCleaverArm(body, flash, looks) {
  const arm = pivotAt(body, [-SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  vertexMesh(arm, armParts(-1), looks.skin, flash);
  const place = { x: -HAND[0], y: HAND[1], z: HAND[2] + 0.06, rz: 0.42, rx: 0.2 };
  const held = vertexMesh(arm, [
    { geo: membrane(BLADE.map(([x, y]) => [-x, y]), 0.09), ...place, color: C.steel }, { geo: limb([[0, -0.3, 0], [0, 0.34, 0]], [0.07, 0.075], { segs: 8, steps: 1 }), ...place, color: C.leatherDark }, { geo: limb([[0.16, 0.34, 0], [-0.2, 0.34, 0]], [0.06, 0.06], { segs: 7, steps: 1, side: [0, 1, 0] }), ...place, color: C.gold }, { geo: sculpt(new SphereGeometry(0.1, 8, 6), (v) => { v.y -= 0.32; }), ...place, color: C.bone },
  ], looks.steel, flash);
  held.userData.part = 'held';
  return arm;
}

// The other arm holds a curled war horn, its bell turned up and out.
export function buildHornArm(body, flash, looks) {
  const arm = pivotAt(body, [SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  vertexMesh(arm, armParts(1), looks.skin, flash);
  const [hx, hy, hz] = HAND;
  const horn = vertexMesh(arm, [
    { geo: limb([[hx - 0.32, hy - 0.02, hz + 0.18], [hx - 0.04, hy - 0.14, hz + 0.16], [hx + 0.26, hy - 0.04, hz + 0.12], [hx + 0.46, hy + 0.28, hz + 0.08], [hx + 0.5, hy + 0.56, hz + 0.06]], [0.045, 0.085, 0.13, 0.19, 0.27], { segs: 9, steps: 2, side: [0, 0, 1] }), paint: ({ x }) => mixHex(C.leatherDark, C.bone, clamp01((x - hx + 0.3) * 1.7)) }, { geo: new TorusGeometry(0.27, 0.05, 6, 18).rotateX(Math.PI / 2), x: hx + 0.505, y: hy + 0.58, z: hz + 0.06, rz: -0.12, color: C.gold }, { geo: new TorusGeometry(0.14, 0.035, 6, 14).rotateY(Math.PI / 2), x: hx + 0.24, y: hy - 0.05, z: hz + 0.12, color: C.gold }, { geo: new SphereGeometry(1, 10, 6), x: hx + 0.505, y: hy + 0.57, z: hz + 0.06, sx: 0.25, sy: 0.03, sz: 0.25, color: C.dark },
  ], looks.bone, flash);
  horn.userData.part = 'held';
  return arm;
}
