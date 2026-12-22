// Void Mage (4-3), parts: a round little sorcerer that hovers. A bell robe with a starry front panel, a flared collar, a tall
// bent hood with nothing but dark in it, wide sleeves, a staff with a caged star, a ring of rune tablets, a hem that frays
// into wisps, and the three orbs. Merge parts with vertex colours; it faces +z.
import { OctahedronGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { addDetail, addPart, hideOnDeath, mat } from '../model-parts.js';
import { glowSprite, membrane, vertexMesh } from '../model-kit.js';
import { fan, limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { BLACK, TAU } from '../constants.js';
import { pivotAt } from './sea-ruins-parts.js';

export const MAGE = {
  robe: 0x3a4ad8, robeLight: 0x7a90ff, robeDark: 0x1c2080, teal: 0x1fd0c4, tealDark: 0x0c6a9a, gold: 0xffc648, goldGlow: 0x9a6410, void: 0x0a0618, voidLight: 0x2a1a5c, hand: 0xe6d6ff, lilac: 0xf0abfc, star: 0xfff2b0, wood: 0x5a3a9a, orb: 0xe88cff, orbGlow: 0xc026d3, iris: 0xf08cff,
};
const M = MAGE;

const HOOD = { y: 2.42, z: 0.0, rx: 1.02, ry: 0.88, rz: 0.92 };
const FACE = { y: 2.36, z: 0.28, rx: 0.84, ry: 0.7, rz: 0.78 };
export const EYES = { x: 0.37, y: 2.38, z: 0.76, radius: 0.31 };
const SHOULDER = { x: 0.62, y: 1.62, z: 0.1 };
const HAND = [0.6, -0.44, 0.46];
const STAFF = { down: -0.85, up: 1.35, star: 1.72, splay: 0.12 };
const RING = { y: 0.98, radius: 1.75, tilt: 0.16, tablets: 6, dashes: 12, arc: 0.3 };
const ORBS = { count: 3, orbit: 2.5, y: 1.65, size: 0.27, halo: 0.95 }; // the battle loop owns their height
export const HALO = { staff: 1.1, palm: 0.7 };
const WISPS = 9;

const clamp01 = (n) => Math.min(1, Math.max(0, n));

export function robeParts() {
  const bell = sculpt(new SphereGeometry(1, 36, 18), (v) => {
    const low = Math.max(0, 0.4 - v.y);
    const fold = 1 + 0.06 * low * Math.cos(Math.atan2(v.z, v.x) * 8);
    v.set(v.x * (0.62 + low * 0.36) * fold, Math.max(-0.7, v.y), v.z * (0.56 + low * 0.38) * fold);
  });
  return [{ geo: bell, y: 1.2, paint: ({ x, y, z }) => mixHex(mixHex(M.robeDark, M.robe, clamp01(y * 0.6)), M.robeLight, 0.3 * (0.5 + 0.5 * Math.cos(Math.atan2(z, x) * 8))) }];
}

// The starry front panel and the lining of the collar.
export function starryParts() {
  const panel = { geo: limb([[0, 1.82, 0.5], [0, 1.4, 0.76], [0, 0.95, 0.95], [0, 0.5, 0.98]], [[0.2, 0.05], [0.26, 0.05], [0.32, 0.05], [0.36, 0.03]], { segs: 10, steps: 4 }), gradient: [M.tealDark, M.teal] };
  return [panel, { ...collar(1.5), z: -0.36, paint: ({ x, y }) => mixHex(M.tealDark, M.teal, clamp01(Math.hypot(x, y - 2.05) - 0.7)) }];
}

// It stands round the hood like the frame of a mirror.
const collar = (reach) => ({ geo: fan({ sweep: 3.7, radiusAt: (u) => reach * (1 + 0.12 * Math.cos(u * 5.1)), liftAt: (u, out) => u * u * 0.3 - out * out * 0.1, segs: 26, rows: 4 }), y: 2.05 });
export const collarBack = () => ({ ...collar(1.56), z: -0.42, paint: ({ y }) => mixHex(M.robeDark, M.robe, clamp01((y - 1.6) * 0.8)) });

export function hoodParts() {
  const shell = { geo: sculpt(new SphereGeometry(1, 30, 20), (v) => { const up = Math.max(0, v.y - 0.45); v.set(v.x * HOOD.rx * (1 - up * 0.35), v.y * HOOD.ry + up * 0.35, v.z * HOOD.rz * (1 - up * 0.3)); }), y: HOOD.y, z: HOOD.z, paint: ({ x, y }) => mixHex(mixHex(M.robeDark, M.robe, clamp01((y - 1.4) * 0.8)), M.robeLight, clamp01(Math.sin(x * 8) * 0.4) * clamp01(y - 2.4)) };
  const tip = { geo: limb([[0, 3.15, -0.05], [0.02, 3.6, -0.12], [0.16, 3.92, -0.16], [0.46, 3.98, -0.14], [0.7, 3.74, -0.08]], [0.52, 0.34, 0.2, 0.12, 0.05], { segs: 13, steps: 3, side: [0, 0, 1] }), gradient: [M.robe, M.robeLight] };
  return [shell, tip];
}

export const facePart = () => ({ geo: new SphereGeometry(1, 24, 16), y: FACE.y, z: FACE.z, sx: FACE.rx, sy: FACE.ry, sz: FACE.rz, paint: ({ x, y }) => mixHex(M.void, M.voidLight, clamp01((2.3 - y) * 1.3) * (0.6 + 0.4 * Math.cos(x * 5))) });

const starShape = (r, depth = 0.03) => membrane(Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU + Math.PI / 2; const k = i % 2 ? r * 0.34 : r; return [Math.cos(a) * k, Math.sin(a) * k]; }), depth);

export function goldParts() {
  const rim = { geo: sculpt(new TorusGeometry(0.83, 0.075, 7, 30), (v) => { v.set(v.x, v.y * 0.86 + (v.y > 0 ? Math.max(0, 0.3 - Math.abs(v.x)) * 0.35 : 0), v.z); }), y: HOOD.y - 0.04, z: 0.54, color: M.gold };
  const band = (radius, y, tube, z = 0) => ({ geo: new TorusGeometry(radius, tube, 6, 30).rotateX(Math.PI / 2), y, z, sz: 0.96, color: M.gold });
  const clasp = { geo: starShape(0.2, 0.08), y: 1.74, z: 0.62, color: M.gold };
  const hat = { geo: starShape(0.2, 0.08), x: 0.74, y: 3.6, z: -0.08, rz: 0.3, color: M.gold };
  const stars = [[-0.08, 1.38, 0.86, 0.09], [0.1, 1.08, 0.98, 0.12], [-0.12, 0.76, 1.04, 0.1]].map(([x, y, z, r]) => ({ geo: starShape(r), x, y, z, rx: -0.2, color: M.gold }));
  return [rim, ...stars, band(0.97, 0.66, 0.05), { geo: new TorusGeometry(0.8, 0.06, 6, 32).rotateX(Math.PI / 2 - 0.35), y: 3.12, z: 0.0, sx: 0.98, sz: 0.92, color: M.gold }, clasp, hat];
}

// A four-pointed star of light in each pupil: the mark of the void mage. `eye` is the group made by cuteEye.
export function addStarPupil(eye) {
  const star = addDetail(eye, starShape(EYES.radius * 0.42, 0.012), mat(M.star, { roughness: 0.3, metalness: 0, flat: false, emissive: M.star, emissiveIntensity: 0.9 }), 0, 0, EYES.radius * 1.14);
  return star;
}

export function buildWisps(body) {
  const group = pivotAt(body, [0, 0.62, 0]);
  const parts = Array.from({ length: WISPS }, (_, i) => {
    const a = (i / WISPS) * TAU;
    const long = 0.42 + (i % 3) * 0.08;
    const at = (turn, r, y) => [Math.sin(a + turn) * r, y, Math.cos(a + turn) * r];
    return { geo: limb([at(0, 0.8, 0.08), at(0.25, 0.86, -long * 0.5), at(0.6, 0.78, -long)], [0.19, 0.12, 0.012], { segs: 7, steps: 3, side: [Math.cos(a), 0, -Math.sin(a)] }), gradient: [M.lilac, M.robe] };
  });
  vertexMesh(group, parts, { baseColor: M.robe, roughness: 0.8, metalness: 0, emissive: M.orbGlow, emissiveIntensity: 0.25 }, null).castShadow = false;
  return group;
}

export function buildRing(body, goldLook) {
  const tilt = hideOnDeath(pivotAt(body, [0, RING.y, 0]));
  tilt.rotation.x = RING.tilt;
  const ring = pivotAt(tilt, [0, 0, 0]);
  const dashes = Array.from({ length: RING.dashes }, (_, i) => ({ geo: new TorusGeometry(RING.radius, 0.03, 4, 5, RING.arc).rotateX(Math.PI / 2), ry: (i / RING.dashes) * TAU, color: M.gold }));
  const around = (geo, lift, color) => Array.from({ length: RING.tablets }, (_, i) => { const a = (i / RING.tablets) * TAU; const r = RING.radius + lift; return { geo, x: Math.sin(a) * r, z: Math.cos(a) * r, ry: a, color }; });
  const slab = membrane([[-0.16, -0.23], [0.16, -0.23], [0.2, 0.1], [0, 0.29], [-0.2, 0.1]], 0.07);
  vertexMesh(ring, [...dashes, ...around(slab, -0.035, mixHex(M.gold, BLACK, 0.15))], goldLook, null).castShadow = false;
  vertexMesh(ring, around(starShape(0.13), 0.05, M.lilac), { baseColor: M.lilac, roughness: 0.3, metalness: 0, emissive: M.lilac, emissiveIntensity: 1.3 }, null).castShadow = false;
  return ring;
}

function addStaff(arm, hand, looks, starMaterial) {
  const at = (d) => [hand[0] - d * STAFF.splay, hand[1] + d, hand[2] + 0.12];
  vertexMesh(arm, [{ geo: limb([at(STAFF.down), at(0), at(STAFF.up)], [0.05, 0.07, 0.06], { segs: 8, steps: 1 }), color: M.wood }], looks.robe, null).userData.part = 'held';
  const [sx, sy, sz] = at(STAFF.star);
  const horns = [-1, 1].map((side) => ({ geo: limb([at(STAFF.up - 0.05), [sx + side * 0.3, sy - 0.14, sz], [sx + side * 0.3, sy + 0.18, sz], [sx + side * 0.1, sy + 0.38, sz]], [0.06, 0.06, 0.045, 0.012], { segs: 7, steps: 3, side: [0, 0, 1] }), color: M.gold }));
  const knobs = [STAFF.down, STAFF.up - 0.08].map((d) => ({ geo: new SphereGeometry(0.1, 10, 7), x: at(d)[0], y: at(d)[1], z: at(d)[2], color: M.gold }));
  vertexMesh(arm, [...horns, ...knobs], looks.gold, null).userData.part = 'held';
  const star = hideOnDeath(addDetail(arm, new OctahedronGeometry(0.17, 0), starMaterial, sx, sy + 0.04, sz));
  star.scale.y = 1.35;
  const halo = hideOnDeath(glowSprite(M.lilac, HALO.staff));
  halo.position.set(sx, sy + 0.04, sz);
  arm.add(halo);
  return { star, halo };
}

export function buildArm(body, flash, side, looks, starMaterial) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const hand = [side * HAND[0], HAND[1], HAND[2]];
  const [hx, hy, hz] = hand;
  vertexMesh(arm, [{ geo: limb([[-side * 0.08, 0.05, 0], [side * 0.3, -0.18, 0.16], [side * 0.5, -0.36, 0.36]], [0.22, 0.22, 0.32], { segs: 13, steps: 3, side: [0, 0.3, 1] }), gradient: [M.robeDark, M.robe] }], looks.robe, flash);
  vertexMesh(arm, [{ geo: new TorusGeometry(0.31, 0.05, 6, 20), x: side * 0.5, y: -0.36, z: 0.36, rx: 0.65, ry: side * 0.75, color: M.gold }], looks.gold, flash).castShadow = false;
  const fingers = [-1, 0, 1].map((k) => ({ geo: new SphereGeometry(0.07, 8, 6), x: hx + k * 0.09, y: hy + 0.02, z: hz + 0.15, sz: 1.4, color: M.hand }));
  vertexMesh(arm, [{ geo: new SphereGeometry(0.17, 12, 9), x: hx, y: hy, z: hz, color: M.hand }, ...fingers], { baseColor: M.hand, roughness: 0.5, metalness: 0 }, flash);
  if (side < 0) return { arm, ...addStaff(arm, hand, looks, starMaterial) };
  const halo = hideOnDeath(glowSprite(M.lilac, HALO.palm));
  halo.position.set(hx, hy + 0.22, hz + 0.14);
  arm.add(halo);
  return { arm, halo };
}

export function addOrbs(body, orbitals) {
  const material = mat(M.orb, { emissive: M.orb, emissiveIntensity: 0.9, roughness: 0.25, flat: false });
  for (let i = 0; i < ORBS.count; i += 1) {
    const a = (i / ORBS.count) * TAU;
    const orb = addPart(body, new SphereGeometry(ORBS.size, 12, 8), material, Math.cos(a) * ORBS.orbit, ORBS.y, Math.sin(a) * ORBS.orbit);
    Object.assign(orb.userData, { orbitAngle: a, orbitRadius: ORBS.orbit });
    orb.add(glowSprite(M.orbGlow, ORBS.halo));
    orbitals.push(orb);
  }
}
