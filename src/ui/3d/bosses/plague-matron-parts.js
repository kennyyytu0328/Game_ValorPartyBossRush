// Plague Matron (7-3), parts: a hunched body of rotting reeds and roots, a moth-wing cloak, long clawed hands, the sacs
// along her back that crack open in the Hard second phase, and the hanging censer that circles her leaking plague mist.
// All body pieces are merge parts (vertex colours) built once and handed to vertexMesh by plague-matron.js. She faces +z.
import { ConeGeometry, CylinderGeometry, Group, SphereGeometry } from '../vendor/three-slim.js';
import { addDetail, hideOnDeath, mat } from '../model-parts.js';
import { blob, coneAlong, glowSprite, lathe, membrane, tube, vertexMesh } from '../model-kit.js';
import { BOG_COLORS as C } from './bog-parts.js';

const SEED = { torso: 301, hump: 303, head: 305, jaw: 307, hand: 309, sac: 311, skirt: 313 };
const TAU = Math.PI * 2;
const HUNCH = 0.5; // how far the torso leans forward, in radians
const SKIRT_PROFILE = [[0.001, 0], [0.82, 0.05], [0.95, 0.5], [0.75, 1.15], [0.58, 1.7], [0.5, 2.0]];
const ROOTS = 7;
const HEM_REEDS = 16;
export const HEAD = { y: 3.2, z: 0.9 };
export const EYES = { x: 0.13, y: 3.24, z: 1.17, radius: 0.075 };
export const SHOULDER = { x: 0.92, y: 2.75, z: 0.12 };
export const WING_ROOT = { x: 0.34, y: 2.85, z: -0.5 };
export const WING_SWEEP = 0.72;
export const SAC_SPOTS = [
  [0, 3.4, -1.0, 0.36], [0.42, 3.05, -0.98, 0.3], [-0.44, 3.08, -0.96, 0.32], [0.2, 2.6, -0.82, 0.27], [-0.22, 2.55, -0.8, 0.26],
  [0.74, 3.32, 0.02, 0.26], [-0.74, 3.32, 0.02, 0.26], [0.5, 2.5, 0.55, 0.2], [-0.5, 2.5, 0.55, 0.2],
];
export const CENSER = { orbit: 3.9, mist: 1.7 };
export const SAC_EMISSIVE = { closed: 0.12, open: 1.6 };
export const WING_PHASE = { shut: { color: 0xffffff, emissive: 0x000000, intensity: 0 }, open: { color: 0xeaffb0, emissive: 0x9bd23c, intensity: 0.4 } };
export const MIST_THICKEN = 1.9;
const WING_OUTLINE = [[0, 0.3], [0.8, 0.8], [1.8, 1.2], [2.7, 1.35], [2.5, 1.0], [2.95, 0.6], [2.4, 0.3], [2.75, -0.35], [2.0, -0.5], [2.2, -1.25], [1.4, -1.0], [1.15, -1.9], [0.6, -1.15], [0, -1.35]];
const EYESPOTS = [[1.75, 0.85, 0.34], [1.55, -0.55, 0.26]];
const FINGERS = [[0.55, -0.6, 1], [0.2, -0.75, 1], [-0.15, -0.8, 1], [-0.5, -0.65, 0.9]];

function rootParts() {
  const roots = Array.from({ length: ROOTS }, (_, i) => {
    const a = (i / ROOTS) * TAU + 0.3;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    return { geo: tube([[dx * 0.55, 1.0, dz * 0.55], [dx * 1.3, 0.5, dz * 1.3], [dx * 1.95, 0.05, dz * 1.95]], 0.1, { tubular: 8, radial: 5, endScale: 0.4 }), color: i % 2 ? C.root : C.rootLight };
  });
  const reeds = Array.from({ length: HEM_REEDS }, (_, i) => {
    const a = (i / HEM_REEDS) * TAU;
    return coneAlong([Math.cos(a) * 0.95, 0.9, Math.sin(a) * 0.95], [Math.cos(a) * 0.12, -1, Math.sin(a) * 0.12], 0.95 + (i % 3) * 0.2, 0.05, 4, i % 2 ? C.reed : C.reedDeep);
  });
  return [...roots, ...reeds];
}

function headParts() {
  const antler = (side) => {
    const path = [[side * 0.14, HEAD.y + 0.3, HEAD.z - 0.05], [side * 0.34, HEAD.y + 0.7, HEAD.z - 0.2], [side * 0.5, HEAD.y + 1.05, HEAD.z - 0.55]];
    return [
      { geo: tube(path, 0.05, { tubular: 8, radial: 4, endScale: 0.3 }), color: C.reed },
      coneAlong(path[1], [side * 0.9, 0.5, 0.1], 0.5, 0.035, 4, C.reedDeep),
    ];
  };
  const hair = Array.from({ length: 8 }, (_, i) => {
    const x = (i - 3.5) * 0.09;
    return { geo: tube([[x, HEAD.y + 0.2, HEAD.z - 0.25], [x * 1.6, HEAD.y - 0.4, HEAD.z - 0.55], [x * 2.2, HEAD.y - 1.2, HEAD.z - 0.5]], 0.025, { tubular: 8, radial: 4, endScale: 0.5 }), color: i % 2 ? C.reedDeep : C.reed };
  });
  return [
    { geo: blob(0.3, 0.4, { rings: 8, segs: 14, seed: SEED.head }), y: HEAD.y, z: HEAD.z, rx: 0.5, color: C.rootLight },
    { geo: blob(0.2, 0.3, { rings: 6, segs: 10, seed: SEED.jaw }), y: HEAD.y - 0.38, z: HEAD.z + 0.12, rx: 0.9, color: C.root },
    ...[-1, 1].flatMap(antler),
    ...hair,
  ];
}

export function bodyParts() {
  return [
    { geo: lathe(SKIRT_PROFILE, 12), color: C.root },
    { geo: blob(0.62, 1.05, { rings: 10, segs: 16, seed: SEED.torso }), y: 2.15, z: -0.1, rx: HUNCH, color: C.reedDeep },
    { geo: blob(0.5, 0.45, { rings: 8, segs: 14, seed: SEED.hump }), y: 3.0, z: -0.62, color: C.root },
    { geo: tube([[0, 2.9, 0.1], [0, 3.1, 0.45], [0, HEAD.y - 0.05, HEAD.z - 0.1]], 0.18, { tubular: 6, radial: 6, endScale: 0.8 }), color: C.reedDeep },
    ...[2.3, 2.7].flatMap((y) => [0.5, 0.7].map((r, k) => ({ geo: new CylinderGeometry(r * 0.5, r * 0.5, 0.06, 10), y: y + k * 0.18, z: 0.15 + (y - 2.3) * 0.5, rx: HUNCH, color: C.reed }))),
    ...rootParts(),
    ...headParts(),
  ];
}

// A moth wing in its own plane (x outward, y up), tattered at the edge, with two pale eyespots. Mirror with side = -1.
export function wingParts(side) {
  const outline = WING_OUTLINE.map(([x, y]) => [side * x, y]);
  return [
    { geo: membrane(outline, 0.05), color: C.cloak },
    { geo: membrane(outline.map(([x, y]) => [x * 0.55, y * 0.6 + 0.1]), 0.07), z: -0.01, color: C.cloakDeep },
    ...EYESPOTS.flatMap(([x, y, r]) => [
      { geo: new CylinderGeometry(r, r, 0.06, 10), x: side * x, y, z: 0.05, rx: Math.PI / 2, color: C.eyespot },
      { geo: new CylinderGeometry(r * 0.5, r * 0.5, 0.07, 8), x: side * x, y, z: 0.06, rx: Math.PI / 2, color: C.cloakDeep },
    ]),
  ];
}

// A long arm to the clawed hand, hanging from the shoulder pivot (the battle loop swings it for attacks).
export function buildArm(body, flash, side) {
  const arm = new Group();
  arm.position.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
  const path = [[0, 0, 0], [side * 0.28, -0.75, 0.2], [side * 0.22, -1.5, 0.8]];
  const hand = path[2];
  vertexMesh(arm, [
    { geo: tube(path, 0.12, { tubular: 10, radial: 5, endScale: 0.65 }), color: C.reedDeep },
    { geo: blob(0.4, 0.34, { rings: 6, segs: 10, seed: SEED.hand + side }), y: -0.02, color: C.root },
    { geo: blob(0.17, 0.16, { rings: 6, segs: 10, seed: SEED.hand + side + 2 }), x: hand[0], y: hand[1], z: hand[2], color: C.rootLight },
    ...FINGERS.map(([dx, dy, dz]) => coneAlong([hand[0] + side * dx * 0.12, hand[1], hand[2]], [side * dx, dy, dz], 0.85, 0.035, 4, C.claw)),
  ], { baseColor: C.reedDeep, flat: true, roughness: 0.8, metalness: 0.02 }, flash);
  body.add(arm);
  return arm;
}

// The sacs on her back. Shut they are dull and brown; setPhase(2) lights them and shows the bright cracks.
export function buildSacs(parent, flash) {
  const sacs = vertexMesh(parent, SAC_SPOTS.map(([x, y, z, r], i) => ({
    geo: blob(r, r * 0.9, { rings: 6, segs: 10, seed: SEED.sac + i }), x, y, z, color: C.sacShut,
  })), { baseColor: C.sacShut, flat: false, roughness: 0.5, emissive: C.sacShut, emissiveIntensity: SAC_EMISSIVE.closed }, flash);
  sacs.userData.plagueSacs = true;
  sacs.material.color.setHex(0x9a9a9a);
  return sacs;
}

// Jagged lime slits over each sac: the cracks, drawn only in the second phase.
export function buildCracks(parent) {
  const slits = SAC_SPOTS.flatMap(([x, y, z, r]) => [-0.4, 0.4].map((lean) => ({
    geo: new ConeGeometry(r * 0.16, r * 1.5, 3), x, y, z: z - r * 0.85, rz: lean, color: C.sacOpen,
  })));
  const cracks = vertexMesh(parent, slits, { baseColor: C.sacOpen, flat: true, roughness: 0.3, emissive: C.sacOpen, emissiveIntensity: 1.6 }, null);
  cracks.castShadow = false;
  cracks.visible = false;
  return cracks;
}

// The censer on its chain: a bronze bowl gone green with a lid and a mist sprite that the second phase thickens. The
// group joins `orbitals`, so the battle loop circles it round her.
export function buildCenser(orbitals) {
  const censer = new Group();
  const bowl = mat(C.bronze, { roughness: 0.5, metalness: 0.4, emissive: C.verdigris, emissiveIntensity: 0.15 });
  addDetail(censer, lathe([[0.001, 0], [0.2, 0.02], [0.32, 0.2], [0.28, 0.4], [0.14, 0.47]], 10), bowl, 0, 0, 0);
  addDetail(censer, new SphereGeometry(0.26, 8, 5, 0, TAU, 0, Math.PI / 2), mat(C.verdigris, { roughness: 0.6, metalness: 0.2 }), 0, 0.42, 0);
  addDetail(censer, tube([[0, 0.7, 0], [0.02, 1.1, 0], [0, 1.5, 0]], 0.02, { tubular: 6, radial: 4 }), mat(C.root, { roughness: 0.9, metalness: 0.1 }), 0, 0, 0);
  const mist = hideOnDeath(glowSprite(C.mist, CENSER.mist));
  mist.position.set(0, 0.25, 0);
  mist.userData.plagueMist = true;
  mist.userData.baseSize = CENSER.mist;
  censer.add(mist);
  censer.userData.orbitAngle = 0;
  censer.userData.orbitRadius = CENSER.orbit;
  orbitals.push(censer);
  return { censer, mist };
}
