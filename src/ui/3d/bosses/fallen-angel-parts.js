// Fallen Angel (5-3), parts: great feathered wings, sleeved arms with a glowing orb, the orbiting light crystals and
// the two looks of the model. Phase 1 is white wings and a gold halo; phase 2 (`setPhase(2)`) is black wings and a
// dark-violet glow. The look table is data: every recoloured part is named here.
import { Group, SphereGeometry } from '../vendor/three-slim.js';
import { addDetail, mat } from '../model-parts.js';
import { blob, glowSprite, orbitRing, tube, vertexMesh } from '../model-kit.js';
import { SKY_COLORS as C, featherFan, setLook } from './sky-temple-parts.js';

const WING_ROOT = { x: 0.3, y: 3.15, z: -0.3 };
export const WING = { sweep: 0.35, lean: 0.1 };
const WING_ROWS = [
  { count: 6, length: 1.1, width: 0.17, from: 30, to: 100, color: 0xffffff },
  { count: 7, length: 1.7, width: 0.22, from: 40, to: 115, color: 0xf2f2f2, z: -0.08 },
  { count: 7, length: 2.3, width: 0.27, from: 52, to: 128, color: 0xffffff, z: -0.16 },
];
const SHOULDER = { x: 0.55, y: 3.1, z: 0.1 };
const SLEEVE_RADIUS = 0.2;
const ORB = { radius: 0.2, halo: 0.9 };
const CRYSTALS = { count: 3, orbit: 3.5, y: 1.6, size: 0.22, halo: 0.9 };
const SEED = { hand: 51 };

// Colours of each phase. `color` multiplies the white vertex colours of the mesh, so black wings are a dark multiplier.
export const PHASE_LOOK = Object.freeze({
  1: Object.freeze({
    wing: { color: 0xffffff, emissive: 0xfff0c0, intensity: 0.28 },
    robe: { color: 0xf6f0e4, emissive: 0xe8d8b0, intensity: 0.22 },
    trim: { color: C.gold, emissive: C.goldDeep, intensity: 0.9 },
    hair: { color: 0xf0d070, emissive: 0xb8902c, intensity: 0.2 },
    orb: { color: C.glow, emissive: C.glow, intensity: 1.5 },
    glow: C.glow,
  }),
  2: Object.freeze({
    wing: { color: 0x241c34, emissive: 0x6a24c8, intensity: 0.4 },
    robe: { color: 0x5c4e80, emissive: 0x4a2090, intensity: 0.32 },
    trim: { color: 0x9a5cff, emissive: 0x8a3cf0, intensity: 1.1 },
    hair: { color: 0x2a2040, emissive: 0x3a1a6a, intensity: 0.2 },
    orb: { color: 0xb070ff, emissive: 0xb070ff, intensity: 1.7 },
    glow: 0xb070ff,
  }),
});

export function buildWing(inner, flash, side) {
  const wing = new Group();
  wing.position.set(side * WING_ROOT.x, WING_ROOT.y, WING_ROOT.z);
  wing.rotation.set(WING.lean, side * WING.sweep, 0);
  const mesh = vertexMesh(wing, featherFan(side, WING_ROWS), { baseColor: 0xffffff, flat: false, roughness: 0.6, metalness: 0 }, flash);
  inner.add(wing);
  return { wing, mesh };
}

// Sleeved arm with a bare hand; the right hand cups the orb (the recolourable glow of a ranged caster).
export function buildArm(body, flash, side, orbMaterial, sprites) {
  const arm = new Group();
  arm.position.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
  const flip = ([x, y, z]) => [side * x, y, z];
  const path = [[0, 0, 0], [0.12, -0.5, 0.18], [0.08, -0.95, 0.5]].map(flip);
  const hand = path[2];
  const parts = [
    { geo: tube(path, SLEEVE_RADIUS, { tubular: 12, radial: 8, endScale: 0.8 }), color: 0xffffff },
    { geo: blob(0.26, 0.22, { rings: 6, segs: 10, seed: SEED.hand + side }), x: hand[0], y: hand[1], z: hand[2] + 0.04, color: 0xffe6d2 },
  ];
  const sleeve = vertexMesh(arm, parts, { baseColor: 0xffffff, flat: false, roughness: 0.55, metalness: 0 }, flash);
  if (side < 0) {
    addDetail(arm, new SphereGeometry(ORB.radius, 12, 10), orbMaterial, hand[0], hand[1] + 0.3, hand[2] + 0.18);
    const halo = glowSprite(C.glow, ORB.halo);
    halo.position.set(hand[0], hand[1] + 0.3, hand[2] + 0.18);
    arm.add(halo);
    sprites.push(halo);
  }
  body.add(arm);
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
    irises.forEach((material) => applyOrb(material, { color: look.glow, emissive: look.glow, intensity: material.emissiveIntensity }));
    sprites.forEach((sprite) => sprite.material.color.setHex(look.glow));
  };
}
