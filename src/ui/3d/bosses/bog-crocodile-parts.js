// Bog Crocodile (7-1), parts: a fat low body with round scutes, a big head with a broad snout, the hinged lower jaw, four
// stubby legs (the front two are its arms), a curling tail and the lime pustules on its back. All of them are merge parts
// (vertex colours) built once and handed to vertexMesh by the model file. The head points to +z.
import { CylinderGeometry, IcosahedronGeometry, SphereGeometry } from '../vendor/three-slim.js';
import { vertexMesh } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { pivotAt } from './sea-ruins-parts.js';

export const CROC = {
  back: 0x3f7a34, hide: 0x66b04a, light: 0x9ad86a, belly: 0xf4ecb4, bellyShade: 0xc8b87a, scute: 0x2f5c3a, scuteTip: 0x8ac85a,
  cheek: 0xffa08c, gum: 0xd85a70, tongue: 0xff8fa0, mouth: 0x4a1a2a, tooth: 0xfff8e0, claw: 0xf0e6bc, nostril: 0x274a24, pustule: 0xc4ff5a, iris: 0xffc62a,
};

const clamp01 = (n) => Math.min(1, Math.max(0, n));
const TORSO = { y: 0.98, z: -0.75, rx: 1.42, ry: 1.0, rz: 1.75 };
const SKULL = { y: 1.42, z: 1.0, rx: 1.22, ry: 0.86, rz: 1.12 };
const SNOUT = { y: 1.14, z: 2.05, rx: 0.98, ry: 0.5, rz: 1.12 };
export const EYES = { x: 0.6, y: 2.12, z: 1.32, radius: 0.48 };
export const JAW_PIVOT = [0, 0.86, 1.0];
export const TAIL_PIVOT = [0, 0.8, -2.1];
export const FORELEG = { x: 1.12, y: 0.82, z: 0.35 };
export const PUSTULE_EMISSIVE = 0.9;
const PUSTULES = [[0.62, -0.1, 0.16], [-0.68, -0.45, 0.19], [0.74, -1.15, 0.2], [-0.6, -1.5, 0.15], [0.42, -1.95, 0.13]];
const SCUTES = [[0, 0.1, 0.24], [0, -0.5, 0.3], [0, -1.1, 0.29], [0, -1.7, 0.23], [0.45, -0.75, 0.2], [-0.45, -0.95, 0.2], [0.42, -1.5, 0.17], [-0.36, -0.15, 0.18]];
const TEETH = { upper: 6, lower: 4 };

const topOf = (x, z) => TORSO.y + TORSO.ry * Math.sqrt(Math.max(0, 1 - (x / TORSO.rx) ** 2 - ((z - TORSO.z) / TORSO.rz) ** 2));

function hidePaint({ x, y, z }) {
  const up = clamp01((y - 0.55) / 1.1);
  const base = y < 0.62 ? mixHex(CROC.belly, CROC.hide, clamp01((y - 0.4) / 0.22)) : mixHex(CROC.light, CROC.back, up * 0.85);
  const stripe = z < 0.3 ? clamp01(Math.sin(z * 4.4 + Math.abs(x) * 1.4) * 3 - 1.6) * up : 0;
  return mixHex(base, CROC.scute, stripe * 0.45);
}

function facePaint({ x, y, z }) {
  const base = mixHex(CROC.light, CROC.hide, clamp01((y - 1.0) / 0.55));
  const cheek = Math.exp(-(((Math.abs(x) - 1.0) ** 2) + (y - 1.36) ** 2) / 0.05) * clamp01((z - 1.1) * 3);
  return mixHex(mixHex(base, CROC.back, clamp01((y - 1.75) / 0.5) * 0.6), CROC.cheek, cheek * 0.85);
}

const oval = ({ y, z, rx, ry, rz }, paint, [segs, rows] = [22, 15], shape = null) => ({
  geo: shape ? sculpt(new SphereGeometry(1, segs, rows), shape) : new SphereGeometry(1, segs, rows), y, z, sx: rx, sy: ry, sz: rz, paint,
});

function hindLegs() {
  return [-1, 1].flatMap((side) => [
    { geo: limb([[side * 0.95, 0.85, -1.5], [side * 1.5, 0.62, -1.35], [side * 1.58, 0.16, -1.05]], [0.5, 0.46, 0.3], { segs: 10, steps: 3, side: [0, 0.2, 1] }), gradient: [CROC.light, CROC.back] },
    ...toes([side * 1.58, 0.13, -0.92], 0.17),
  ]);
}

// Three round toes, each with a small blunt claw.
function toes([x, y, z], radius) {
  return [-1, 0, 1].flatMap((k) => [
    { geo: new SphereGeometry(radius, 9, 7), x: x + k * radius * 1.25, y, z: z - Math.abs(k) * 0.05, sy: 0.75, sz: 1.25, color: CROC.light },
    { geo: new SphereGeometry(radius * 0.42, 7, 5), x: x + k * radius * 1.3, y: y - 0.02, z: z + radius * 1.15 - Math.abs(k) * 0.05, sz: 1.4, color: CROC.claw },
  ]);
}

export function bodyParts() {
  return [
    oval(TORSO, hidePaint, [26, 18], (v) => { if (v.y < 0) v.y *= 0.88; }),
    { geo: limb([[0, 1.1, -0.2], [0, 1.25, 0.9]], [1.12, 0.95], { segs: 14, steps: 2 }), paint: hidePaint },
    ...hindLegs(),
  ];
}

export function headParts() {
  const brows = [-1, 1].map((side) => ({
    geo: limb([[side * 0.2, 2.18, 1.62], [side * 0.56, 2.52, 1.56], [side * 1.02, 2.42, 1.3]], [[0.07, 0.08], [0.12, 0.13], [0.06, 0.07]], { segs: 8, steps: 3, side: [0, 1, 0] }), color: CROC.back,
  }));
  const sockets = [-1, 1].map((side) => ({ geo: new SphereGeometry(EYES.radius * 1.05, 14, 10), x: side * EYES.x, y: EYES.y - 0.1, z: EYES.z - 0.14, gradient: [CROC.hide, CROC.back] }));
  const nose = [-1, 1].flatMap((side) => [
    { geo: new SphereGeometry(0.2, 10, 8), x: side * 0.3, y: 1.56, z: 2.72, sy: 0.75, color: CROC.light },
    { geo: new SphereGeometry(0.075, 8, 6), x: side * 0.32, y: 1.63, z: 2.87, color: CROC.nostril },
  ]);
  return [
    oval(SKULL, facePaint, [24, 16]),
    oval(SNOUT, facePaint, [24, 14], (v) => { if (v.y < 0) v.y *= 0.42; v.x *= 1 + 0.08 * Math.max(0, v.z); }), ...sockets, ...brows, ...nose, ...smirk(),
  ];
}

// Point on the front edge of the mouth: u from -1 (its right corner) to 1.
const bite = (u, y, inset = 0) => [Math.sin(u * 1.45) * (SNOUT.rx * 1.02 - inset), y, SNOUT.z - 0.1 + Math.cos(u * 1.45) * (SNOUT.rz + 0.06 - inset)];

// The upper lip curls up at one corner, so it always looks pleased with itself.
function smirk() {
  const lift = (u) => 0.98 + 0.05 * u * u + (u > 0.55 ? (u - 0.55) * 0.42 : 0);
  const us = Array.from({ length: 9 }, (_, i) => (i / 8) * 2 - 1);
  return [{ geo: limb(us.map((u) => bite(u, lift(u), 0.02)), us.map((u) => 0.075 - 0.02 * Math.abs(u)), { segs: 7, steps: 2, side: [0, 1, 0] }), color: CROC.back }];
}

function tooth([x, y, z], length, up) {
  return { geo: limb([[x, y, z], [x, y + up * length * 0.55, z], [x, y + up * length, z]], [0.095, 0.085, 0.035], { segs: 7, steps: 1 }), color: CROC.tooth };
}

export function toothParts() {
  return Array.from({ length: TEETH.upper }, (_, i) => tooth(bite(((i + 0.5) / TEETH.upper) * 1.8 - 0.9, 0.98, 0.07), i % 2 ? 0.2 : 0.25, -1));
}

export function scuteParts() {
  return SCUTES.map(([x, z, r]) => ({ geo: new IcosahedronGeometry(1, 1), x, y: topOf(x, z) + r * 0.12, z, sx: r * 0.85, sy: r * 0.9, sz: r * 1.1, gradient: [CROC.scute, CROC.scuteTip] }));
}

export function tailParts() {
  const path = [[0, 0.05, 0.4], [0, 0, -0.5], [0.12, -0.1, -1.2], [0.55, 0.05, -1.7], [1.0, 0.45, -1.75], [1.05, 0.75, -1.5]];
  const nubs = [[0, 0.6, -0.35, 0.2], [0.08, 0.42, -0.95, 0.17], [0.36, 0.42, -1.45, 0.13]].map(([x, y, z, r]) => ({ geo: new IcosahedronGeometry(r, 1), x, y, z, gradient: [CROC.scute, CROC.scuteTip] }));
  return [{ geo: limb(path, [0.82, 0.62, 0.47, 0.34, 0.22, 0.12], { segs: 14, steps: 3, side: [1, 0.2, 0] }), gradient: [CROC.light, CROC.back] }, ...nubs];
}

// A stubby foreleg hanging from the shoulder.
export function buildForeleg(body, flash, side) {
  const arm = pivotAt(body, [side * FORELEG.x, FORELEG.y, FORELEG.z]);
  vertexMesh(arm, [
    { geo: limb([[-side * 0.15, 0.1, 0], [side * 0.36, -0.12, 0.14], [side * 0.46, -0.6, 0.42]], [0.42, 0.4, 0.27], { segs: 12, steps: 3, side: [0, 0.3, 1] }), gradient: [CROC.light, CROC.back] },
    ...toes([side * 0.46, -0.68, 0.56], 0.18),
  ], { baseColor: CROC.hide, roughness: 0.55, metalness: 0, detail: 'scales', bump: 0.05 }, flash);
  return arm;
}

// The lower jaw on its hinge under the skull: a shallow bowl with a gum, a tongue and a few round teeth.
export function buildJaw(body, flash) {
  const hinge = pivotAt(body, JAW_PIVOT);
  hinge.userData.part = 'jaw';
  const [depth, reach] = [1.06, 1.1];
  const edge = (u, y, inset) => { const [x, , z] = bite(u, 0, inset); return [x, y, z - JAW_PIVOT[2] - 0.04]; };
  const bowl = sculpt(new SphereGeometry(1, 22, 12), (v) => { v.set(v.x * SNOUT.rx * 0.98, v.y > 0 ? 0 : v.y * 0.42, v.z * reach); });
  const gum = { geo: new CylinderGeometry(0.88, 0.88, 0.04, 22), y: 0.015, z: depth - 0.1, sx: 1, sy: 1, sz: 1.12, color: CROC.mouth };
  const tongue = { geo: new SphereGeometry(1, 14, 9), y: 0.03, z: depth + 0.05, sx: 0.5, sy: 0.09, sz: 0.78, color: CROC.tongue };
  const us = Array.from({ length: 9 }, (_, i) => (i / 8) * 2 - 1);
  const lip = { geo: limb(us.map((u) => edge(u, 0.0, 0.05)), us.map(() => 0.085), { segs: 7, steps: 2, side: [0, 1, 0] }), color: CROC.gum };
  const teeth = Array.from({ length: TEETH.lower }, (_, i) => tooth(edge(((i + 0.5) / TEETH.lower) * 1.5 - 0.75, 0.03, 0.1), 0.17, 1));
  vertexMesh(hinge, [{ geo: bowl, z: depth - 0.06, gradient: [CROC.bellyShade, CROC.belly] }, gum, tongue, lip, ...teeth], { baseColor: CROC.belly, roughness: 0.5, metalness: 0 }, flash);
  return hinge;
}

export function pustuleParts() {
  return PUSTULES.map(([x, z, r]) => ({ geo: new SphereGeometry(r, 10, 8), x, y: topOf(x, z) + r * 0.25, z, color: CROC.pustule }));
}
