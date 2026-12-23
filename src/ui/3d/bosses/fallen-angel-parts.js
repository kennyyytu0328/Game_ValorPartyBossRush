// Fallen Angel (5-3), parts: a big-headed little angel. A bell-shaped robe with a scalloped hem, long hair with a fringe, a
// cracked halo, great feathered wings, sleeved arms with a glowing orb, the orbiting light crystals and the two looks of the
// model. Phase 1 is white wings and a gold halo; phase 2 (`setPhase(2)`) is black wings and a dark-violet glow. The look
// table is data: every recoloured part is named here. Recoloured meshes carry white vertex colours (shaded greys at most).
import { SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { addDetail, mat } from '../model-parts.js';
import { glowSprite, orbitRing, vertexMesh } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { TAU } from '../constants.js';
import { SKY_COLORS as C, featherWing, ringPart, setLook } from './sky-temple-parts.js';
import { pivotAt } from './sea-ruins-parts.js';

export const SKIN = { base: 0xffe4d0, shade: 0xe6b8a4, cheek: 0xff9aa0, mouth: 0x8a3a4a, tooth: 0xffffff, lash: 0x6a4658 };
const [FULL, SHADED, DEEP] = [0xffffff, 0xd6d6d6, 0xa8a8a8]; // vertex greys under a look's colour

const WING_ROOT = { x: 0.24, y: 1.82, z: -0.42 };
export const WING = { sweep: 0.32, lean: 0.1 };
const WING_ROWS = [
  { count: 5, length: 1.0, width: 0.23, from: 30, to: 98, color: FULL },
  { count: 6, length: 1.6, width: 0.28, from: 38, to: 112, color: 0xe8e8e8, z: -0.08 },
  { count: 7, length: 2.15, width: 0.31, from: 46, to: 126, color: FULL, z: -0.16 },
];
const HEAD = { y: 2.72, z: 0.1, rx: 0.86, ry: 0.78, rz: 0.78 };
export const EYES = { x: 0.34, y: 2.6, z: 0.64, radius: 0.23 };
const HALO = { radius: 0.6, y: 3.92, z: -0.02, tilt: 0.26, tube: 0.065 };
const SHOULDER = { x: 0.5, y: 1.72, z: 0.12 };
const HAND = [0.5, -0.42, 0.52];
const ORB = { radius: 0.21, halo: 0.95 };
const CRYSTALS = { count: 3, orbit: 3.2, y: 1.5, size: 0.22, halo: 0.9 };

// Colours of each phase. `color` multiplies the white vertex colours of the mesh, so black wings are a dark multiplier.
export const PHASE_LOOK = Object.freeze({
  1: Object.freeze({
    wing: { color: 0xffffff, emissive: 0xfff0c0, intensity: 0.28 },
    robe: { color: 0x7fb0f4, emissive: 0x4f86dc, intensity: 0.22 },
    trim: { color: C.gold, emissive: C.goldDeep, intensity: 0.9 },
    hair: { color: 0xf4c04c, emissive: 0xb87a1c, intensity: 0.2 },
    orb: { color: C.glow, emissive: C.glow, intensity: 1.5 },
    glow: C.glow,
    iris: 0xf0a020,
  }),
  2: Object.freeze({
    wing: { color: 0x241c34, emissive: 0x6a24c8, intensity: 0.4 },
    robe: { color: 0x5c4e80, emissive: 0x4a2090, intensity: 0.32 },
    trim: { color: 0x9a5cff, emissive: 0x8a3cf0, intensity: 1.1 },
    hair: { color: 0x2a2040, emissive: 0x3a1a6a, intensity: 0.2 },
    orb: { color: 0xb070ff, emissive: 0xb070ff, intensity: 1.7 },
    glow: 0xb070ff,
    iris: 0xb070ff,
  }),
});

export function robeParts() {
  const bell = sculpt(new SphereGeometry(1, 36, 18), (v) => {
    const low = Math.max(0, 0.35 - v.y);
    const fold = 1 + 0.07 * low * Math.cos(Math.atan2(v.z, v.x) * 9);
    v.set(v.x * (0.52 + low * 0.52) * fold, v.y < -0.55 ? -0.55 - 0.05 * Math.cos(Math.atan2(v.z, v.x) * 9) : v.y, v.z * (0.48 + low * 0.5) * fold);
  });
  const feet = [-1, 1].map((side) => ({ geo: new SphereGeometry(0.15, 10, 7), x: side * 0.2, y: 0.42, z: 0.1, sy: 1.3, sz: 1.2, color: SHADED }));
  const collar = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * TAU;
    return { geo: new SphereGeometry(0.2, 9, 6), x: Math.cos(a) * 0.36, y: 1.98, z: 0.04 + Math.sin(a) * 0.34, sy: 0.6, color: FULL };
  });
  return [{ geo: bell, y: 1.22, sy: 0.98, paint: ({ x, y, z }) => mixHex(DEEP, FULL, Math.min(1, 0.35 + y * 0.4 + 0.18 * Math.cos(Math.atan2(z, x) * 9))) }, ...feet, ...collar];
}

export function trimParts() {
  // The halo has a gap: it cracked when she fell. Two splinters hang in it.
  const halo = { geo: new TorusGeometry(HALO.radius, HALO.tube, 8, 34, TAU * 0.84), y: HALO.y, z: HALO.z, rx: Math.PI / 2 - HALO.tilt, rz: 0.5, color: FULL };
  const splinters = [0.32, 0.12].map((a, i) => ({ geo: new SphereGeometry(0.06, 6, 4), x: Math.cos(a) * (HALO.radius + 0.07 * i), y: HALO.y - 0.02 - i * 0.08, z: HALO.z - Math.sin(a) * HALO.radius, sx: 1.4, color: FULL }));
  const gem = { geo: new SphereGeometry(0.12, 10, 8), y: 1.86, z: 0.44, color: FULL };
  return [halo, ...splinters, gem, { ...ringPart(0.6, 1.36, FULL, 0.06), sy: 0.94 }];
}

// Hair: a cap, a fringe that parts to one side, two long side locks and a curling mass behind.
export function hairParts() {
  const cap = { geo: sculpt(new SphereGeometry(1, 24, 9, 0, TAU, 0, 1.62), (v) => { v.set(v.x * 0.94, v.y * 0.88, v.z * 0.88); }), y: HEAD.y + 0.02, z: HEAD.z - 0.08, color: FULL };
  const lock = (path, radii, color, side) => ({ geo: limb(path, radii, { segs: 9, steps: 3, ...(side && { side }) }), color });
  const sides = [-1, 1].map((side) => lock([[side * 0.8, 3.0, 0.02], [side * 0.88, 2.45, -0.06], [side * 0.8, 1.9, -0.12], [side * 0.92, 1.5, -0.1]], [[0.34, 0.16], [0.36, 0.17], [0.24, 0.14], [0.02, 0.02]], SHADED, [0, 0, 1]));
  const fringe = [[-0.62, 0.0], [-0.34, 0.06], [0.0, 0.12], [0.34, 0.02], [0.64, -0.04]].map(([x, lift], i) => lock([[x * 0.55 + 0.12, 3.46, 0.42], [x, 3.26, 0.8 - x * x * 0.4], [x * 1.12, 2.98 + lift, 0.88 - x * x * 0.55]], [[0.2, 0.08], [0.2, 0.08], [0.02, 0.02]], i % 2 ? SHADED : FULL));
  const back = [-0.45, 0, 0.45].map((x, i) => lock([[x, 2.9, -0.62], [x * 1.25, 2.1, -0.82], [x * 1.1, 1.35, -0.78], [x * 1.6, 0.95, -0.95]], [[0.36, 0.2], [0.36, 0.2], [0.24, 0.16], [0.03, 0.03]], i === 1 ? FULL : SHADED));
  return [cap, ...sides, ...fringe, ...back];
}

// The face is never recoloured: skin, blush, and a crooked smile with one little fang.
export function faceParts() {
  const blush = ({ x, y, z }) => Math.exp(-((Math.abs(x) - 0.6) ** 2 + (y - 2.36) ** 2) / 0.016) * (z > 0.3 ? 0.8 : 0);
  const face = { geo: new SphereGeometry(1, 26, 18), y: HEAD.y, z: HEAD.z, sx: HEAD.rx, sy: HEAD.ry, sz: HEAD.rz, paint: (p) => mixHex(mixHex(SKIN.shade, SKIN.base, Math.min(1, 0.6 + p.z)), SKIN.cheek, blush(p)) };
  const mouth = { geo: limb([[-0.13, 2.25, 0.77], [0, 2.215, 0.795], [0.12, 2.24, 0.78], [0.2, 2.3, 0.75]], [0.012, 0.022, 0.024, 0.01], { segs: 6, steps: 3, side: [0, 0, 1] }), color: SKIN.mouth };
  const fang = { geo: limb([[0.1, 2.235, 0.79], [0.1, 2.16, 0.795]], [0.028, 0.008], { segs: 6, steps: 1 }), color: SKIN.tooth };
  return [face, mouth, fang];
}

export function browParts() {
  return [-1, 1].map((side) => ({ geo: limb([[side * 0.14, 2.94, 0.85], [side * 0.4, 3.03, 0.8], [side * 0.64, 2.99, 0.66]], [0.018, 0.03, 0.012], { segs: 6, steps: 2, side: [0, 0, 1] }), color: SKIN.lash }));
}

export function buildWing(inner, flash, side) {
  return featherWing(inner, flash, side, {
    root: WING_ROOT, pose: WING, rows: WING_ROWS, material: { baseColor: 0xffffff, flat: false, roughness: 0.6, metalness: 0 },
  });
}

// Wide-sleeved arm with a little bare hand; the right hand cups the orb (the recolourable glow of a ranged caster).
export function buildArm(body, flash, side, orbMaterial, sprites) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const hand = [side * HAND[0], HAND[1], HAND[2]];
  const sleeve = vertexMesh(arm, [
    { geo: limb([[-side * 0.08, 0.04, -0.02], [side * 0.22, -0.18, 0.18], [side * 0.36, -0.36, 0.4]], [0.17, 0.2, 0.27], { segs: 12, steps: 3, side: [0, 0.3, 1] }), gradient: [SHADED, FULL] },
  ], { baseColor: 0xffffff, roughness: 0.7, metalness: 0 }, flash);
  vertexMesh(arm, [{ geo: new SphereGeometry(0.15, 12, 9), x: hand[0], y: hand[1], z: hand[2], color: SKIN.base }], { baseColor: SKIN.base, roughness: 0.5, metalness: 0 }, flash);
  if (side < 0) {
    const at = [hand[0], hand[1] + 0.3, hand[2] + 0.1];
    addDetail(arm, new SphereGeometry(ORB.radius, 16, 12), orbMaterial, ...at).userData.part = 'orb';
    const halo = glowSprite(C.glow, ORB.halo);
    halo.position.set(...at);
    arm.add(halo);
    sprites.push(halo);
  }
  return { arm, sleeve };
}

export function buildCrystals(body, orbitals, sprites) {
  const material = mat(C.glow, { emissive: C.glow, emissiveIntensity: PHASE_LOOK[1].orb.intensity, roughness: 0.2, flat: true });
  const before = orbitals.length;
  orbitRing(body, orbitals, { count: CRYSTALS.count, orbit: CRYSTALS.orbit, y: CRYSTALS.y, size: CRYSTALS.size, material, halo: [C.glow, CRYSTALS.halo] });
  orbitals.slice(before).forEach((crystal) => sprites.push(...crystal.children.filter((n) => n.userData.isGlow)));
  return material;
}

// The function stored as `setPhase`: recolours the named parts (and their glow sprites) to that phase's look. A phase
// without a look is ignored.
export function makePhaseSetter({ wingMeshes, robes, trim, hair, orbMaterials, irises = [], sprites }) {
  const apply = (mesh, look) => setLook(mesh, look);
  const applyOrb = (material, look) => {
    material.color.setHex(look.color);
    material.emissive.setHex(look.emissive);
    material.emissiveIntensity = look.intensity;
  };
  return (phase) => {
    const look = PHASE_LOOK[phase];
    if (!look) return;
    wingMeshes.forEach((mesh) => apply(mesh, look.wing));
    robes.forEach((mesh) => apply(mesh, look.robe));
    apply(trim, look.trim);
    apply(hair, look.hair);
    orbMaterials.forEach((material) => applyOrb(material, look.orb));
    irises.forEach((material) => applyOrb(material, { color: look.iris, emissive: look.iris, intensity: material.emissiveIntensity }));
    sprites.forEach((sprite) => sprite.material.color.setHex(look.glow));
  };
}
