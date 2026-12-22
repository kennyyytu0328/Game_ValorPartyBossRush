// Plague Matron (7-3), parts: a small round moth witch. A striped, segmented body on a skirt of leaves, a thick fluffy
// collar, a big head with feathery feelers and little antlers, tattered moth wings with eyespots, short sleeves with
// mitten hands, the sacs on her body that crack open in the Hard second phase, and the censer that circles her.
// All body pieces are merge parts (vertex colours) built once and handed to vertexMesh by plague-matron.js. She faces +z.
import { ConeGeometry, Group, LatheGeometry, SphereGeometry, Vector2 } from '../vendor/three-slim.js';
import { addDetail, hideOnDeath, mat } from '../model-parts.js';
import { coneAlong, glowSprite, tube, vertexMesh } from '../model-kit.js';
import { fan, limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { BOG_COLORS as C } from './bog-parts.js';
import { pivotAt } from './sea-ruins-parts.js';

export const WITCH = {
  face: 0xe8d8a0, faceShade: 0xb89a62, cheek: 0xff9a8a, body: 0x8a6a3c, band: 0xe0c07a, fluff: 0xfff0c8, fluffShade: 0xc8a468, leaf: 0x7ab048, leafDark: 0x3c6a34,
  hair: 0x6a3a72, hairLight: 0xb67ac0, antler: 0xb48a54, antlerTip: 0xf0d8a0, brow: 0x3a3218, lip: 0x6a2c38, tooth: 0xfffbe8, wing: 0xf0c888, wingEdge: 0x8a4a5a, wingRoot: 0xb87a6a,
  spot: 0xffe27a, spotRing: 0x4a3a5a, iris: 0x8ae02a, glove: 0x6a4a6a, gloveLight: 0x9a749a,
};

const clamp01 = (n) => Math.min(1, Math.max(0, n));
const BODY = { y: 1.12, rx: 0.86, ry: 0.98, rz: 0.8 };
const HEAD = { y: 2.72, z: 0.16, rx: 0.98, ry: 0.84, rz: 0.86 };
export const EYES = { x: 0.42, y: 2.66, z: 0.64, radius: 0.36 };
const SHOULDER = { x: 0.78, y: 1.68, z: 0.12 };
export const WING_ROOT = { x: 0.3, y: 1.85, z: -0.5 };
export const WING_SWEEP = 0.42;
// Sacs on her back, and on her belly and sides where the battle camera sees them crack: [x, y, z, radius].
const SAC_SPOTS = [[0, 1.5, -0.92, 0.36], [0.5, 1.2, -0.72, 0.3], [-0.5, 1.16, -0.74, 0.3], [0.3, 1.24, 0.72, 0.24], [-0.4, 1.36, 0.64, 0.2], [-0.16, 0.98, 0.78, 0.2], [0.62, 1.52, 0.42, 0.19]];
export const SAC_FROM = [0, 1.45, -0.1]; // the sacs and their cracks point away from here
const CENSER = { orbit: 3.0, mist: 1.7 };
export const SAC_EMISSIVE = { closed: 0.12, open: 1.6 };
export const WING_PHASE = { shut: { color: 0xffffff, emissive: 0x000000, intensity: 0 }, open: { color: 0xeaffb0, emissive: 0x9bd23c, intensity: 0.4 } };
export const MIST_THICKEN = 1.9;
const SKIRT = { leaves: 12, from: 0.7 };
const FLUFF = { rows: [[1.86, 0.62, 12, 0.3], [2.02, 0.46, 8, 0.28]] };

export function torsoParts() {
  const body = sculpt(new SphereGeometry(1, 18, 20), (v) => {
    const fold = 1 + 0.035 * Math.cos(v.y * 15);
    v.set(v.x * BODY.rx * fold * (1 - 0.22 * Math.max(0, v.y)), v.y * BODY.ry, v.z * BODY.rz * fold * (1 - 0.22 * Math.max(0, v.y)));
  });
  const feet = [-1, 1].map((side) => ({ geo: new SphereGeometry(0.27, 9, 6), x: side * 0.36, y: 0.15, z: 0.42, sy: 0.65, sz: 1.35, color: WITCH.glove }));
  const bandAt = ({ y }) => clamp01(0.5 + 1.6 * Math.cos(((y - BODY.y) / BODY.ry) * 15));
  return [{ geo: body, y: BODY.y, paint: (p) => mixHex(mixHex(WITCH.body, WITCH.band, bandAt(p)), BLACK, clamp01(0.7 - p.y) * 0.35) }, ...feet];
}

// A skirt of big overlapping leaves and a collar of soft tufts.
export function leafParts() {
  return Array.from({ length: SKIRT.leaves }, (_, i) => {
    const a = ((i + (i % 2) * 0.12) / SKIRT.leaves) * TAU;
    const at = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    const long = i % 2 ? 0.2 : 0.32;
    return { geo: limb([at(SKIRT.from, 0.98), at(1.06, 0.62), at(1.26, long)], [[0.12, 0.05], [0.31, 0.05], [0.04, 0.03]], { segs: 7, steps: 3, side: [-Math.sin(a), 0.02, Math.cos(a)] }), gradient: i % 2 ? [WITCH.leafDark, WITCH.leaf] : [WITCH.leaf, mixHex(WITCH.leaf, WHITE, 0.25)] };
  });
}

export function fluffParts() {
  return FLUFF.rows.flatMap(([y, radius, count, size], row) => Array.from({ length: count }, (_, i) => {
    const a = ((i + row * 0.5) / count) * TAU;
    return { geo: new SphereGeometry(1, 8, 5), x: Math.cos(a) * radius, y: y - 0.05 * Math.sin(a), z: Math.sin(a) * radius * 0.92, ry: -a, sx: size * 1.15, sy: size * 0.85, sz: size * 0.95, gradient: [WITCH.fluffShade, WITCH.fluff] };
  }));
}

function facePaint({ x, y, z }) {
  const cheek = Math.exp(-(((Math.abs(x) - 0.66) ** 2) + (y - 2.36) ** 2) / 0.022) * clamp01((z - 0.3) * 4);
  return mixHex(mixHex(WITCH.faceShade, WITCH.face, clamp01((z + 0.2) * 1.6)), WITCH.cheek, cheek * 0.85);
}

export function headParts() {
  const skull = sculpt(new SphereGeometry(1, 22, 15), (v) => { const low = Math.max(0, -v.y); v.set(v.x * HEAD.rx * (1 - 0.14 * low * low), v.y * HEAD.ry, v.z * HEAD.rz); });
  const brows = [-1, 1].map((side) => ({ geo: limb([[side * 0.14, 2.98, 0.98], [side * 0.44, 3.12, 0.93], [side * 0.74, 3.08, 0.74]], [0.035, 0.055, 0.02], { segs: 6, steps: 2, side: [0, 0, 1] }), color: WITCH.brow }));
  const mouth = { geo: limb([[-0.2, 2.17, 0.88], [-0.08, 2.15, 0.905], [0.06, 2.16, 0.905], [0.2, 2.23, 0.885], [0.27, 2.29, 0.86]], [0.012, 0.028, 0.03, 0.026, 0.01], { segs: 6, steps: 2, side: [0, 0, 1] }), color: WITCH.lip };
  const fang = { geo: limb([[0.13, 2.2, 0.905], [0.13, 2.13, 0.915], [0.13, 2.08, 0.905]], [0.035, 0.028, 0.01], { segs: 6, steps: 1 }), color: WITCH.tooth };
  const nose = { geo: new SphereGeometry(0.055, 9, 7), y: 2.42, z: 1.0, color: mixHex(WITCH.face, WITCH.cheek, 0.5) };
  return [{ geo: skull, y: HEAD.y, z: HEAD.z, paint: facePaint }, ...brows, mouth, fang, nose];
}

// Plum hair with a fringe, two little antlers and two feathery moth feelers.
export function crownParts() {
  const cap = { geo: sculpt(new SphereGeometry(1, 20, 7, 0, TAU, 0, 1.5), (v) => { v.set(v.x * 1.05, v.y * 0.92 + (v.z > 0.4 ? 0.06 : 0), v.z * 0.94 - 0.03); }), y: HEAD.y + 0.02, z: HEAD.z - 0.1, gradient: [WITCH.hair, WITCH.hairLight] };
  const locks = Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI * (0.86 + (i / 9) * 1.28);
    const at = (r, y) => [Math.cos(a) * r, y, HEAD.z - 0.12 + Math.sin(a) * r * 0.92];
    return { geo: limb([at(0.94, 2.9), at(1.1, 2.4), at(1.02, 1.95 - (i % 2) * 0.16)], [[0.2, 0.12], [0.2, 0.12], [0.03, 0.03]], { segs: 7, steps: 2, side: [-Math.sin(a), 0, Math.cos(a)] }), gradient: [WITCH.hair, WITCH.hairLight] };
  });
  const fringe = [-0.62, -0.32, 0, 0.32, 0.62].map((x, i) => ({ geo: limb([[x * 0.8, 3.42, 0.5], [x, 3.28, 0.92 - x * x * 0.3], [x * 1.08, 3.05 + (i % 2) * 0.05, 1.03 - x * x * 0.5]], [[0.17, 0.07], [0.16, 0.06], [0.02, 0.02]], { segs: 7, steps: 2 }), gradient: [WITCH.hairLight, WITCH.hair] }));
  const antlers = [-1, 1].flatMap((side) => [
    { geo: limb([[side * 0.5, 3.35, 0], [side * 0.72, 3.68, -0.02], [side * 0.7, 4.02, -0.04]], [0.1, 0.085, 0.05], { segs: 7, steps: 2 }), gradient: [WITCH.antler, WITCH.antlerTip] },
    { geo: limb([[side * 0.7, 3.62, -0.02], [side * 0.96, 3.78, 0.02], [side * 1.04, 3.95, 0.04]], [0.07, 0.06, 0.04], { segs: 7, steps: 2, side: [0, 0, 1] }), gradient: [WITCH.antler, WITCH.antlerTip] },
  ]);
  return [cap, ...locks, ...fringe, ...antlers, ...[-1, 1].flatMap(feeler)];
}

function feeler(side) {
  const path = [[side * 0.2, 3.5, 0.3], [side * 0.3, 3.85, 0.5], [side * 0.52, 4.05, 0.78]];
  const barbs = [0.3, 0.5, 0.7, 0.9].flatMap((u) => [-1, 1].map((way) => {
    const k = u < 0.5 ? 0 : 1;
    const base = path[k].map((n, i) => n + (path[k + 1][i] - n) * ((u - k * 0.5) * 2));
    return coneAlong(base, [way, 0.35, 0.1], 0.2 - Math.abs(u - 0.6) * 0.15, 0.028, 4, WITCH.fluffShade);
  }));
  return [{ geo: limb(path, [0.04, 0.035, 0.03], { segs: 5, steps: 3 }), color: WITCH.antler }, ...barbs];
}

// A moth wing seen from the front: a big upper and a small lower lobe with a worn scalloped edge, veins and eyespots.
export function wingParts(side) {
  const lobe = ({ sweep, reach, turn, y }) => ({
    geo: fan({ sweep, radiusAt: (u) => reach * (1 - 0.22 * u * u) * (1 - 0.06 * Math.abs(Math.sin(u * 7))), liftAt: (u, out) => -0.16 * out * out + 0.05 * Math.cos(u * 14) * out, segs: 22, rows: 4 }),
    y, rz: -side * turn, paint: ({ x, y: py }) => { const far = Math.hypot(x, py - y) / reach; return far > 0.86 ? WITCH.wingEdge : mixHex(WITCH.wingRoot, WITCH.wing, clamp01(far * 1.4)); },
  });
  const spot = (x, y, r) => [[r, WITCH.spotRing, -0.03], [r * 0.72, WITCH.spot, 0], [r * 0.34, WITCH.spotRing, 0.03]].map(([size, color, z]) => ({ geo: new SphereGeometry(1, 14, 4), x: side * x, y, z: z - 0.02, sx: size, sy: size, sz: 0.05, color }));
  return [lobe({ sweep: 1.35, reach: 2.35, turn: 0.95, y: 0 }), lobe({ sweep: 1.2, reach: 1.6, turn: 2.05, y: -0.1 }), ...spot(1.42, 0.98, 0.36), ...spot(1.0, -0.62, 0.24)];
}

// A short sleeve and a mitten hand with three blunt claws, hanging from the shoulder pivot.
export function buildArm(body, flash, side) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const claws = [-1, 0, 1].map((k) => ({ geo: limb([[side * 0.42 + k * 0.1, -0.66, 0.6], [side * 0.42 + k * 0.13, -0.72, 0.76], [side * 0.42 + k * 0.13, -0.79, 0.85]], [0.065, 0.055, 0.02], { segs: 6, steps: 1 }), color: C.claw }));
  vertexMesh(arm, [
    { geo: limb([[-side * 0.1, 0.05, -0.02], [side * 0.26, -0.26, 0.12], [side * 0.4, -0.54, 0.4]], [0.23, 0.22, 0.27], { segs: 9, steps: 3, side: [0, 0.3, 1] }), gradient: [WITCH.fluffShade, WITCH.body] },
    { geo: new SphereGeometry(0.21, 10, 7), x: side * 0.42, y: -0.62, z: 0.5, gradient: [WITCH.glove, WITCH.gloveLight] }, ...claws,
  ], { baseColor: WITCH.body, roughness: 0.8, metalness: 0, detail: 'skin' }, flash);
  return arm;
}

// The sacs on her body. Shut they are dull and brown; setPhase(2) lights them and shows the bright cracks.
export function buildSacs(parent, flash) {
  const sacs = vertexMesh(parent, SAC_SPOTS.map(([x, y, z, r]) => ({ geo: new SphereGeometry(r, 11, 8), x, y, z, sy: 0.92, color: C.sacShut })), {
    baseColor: C.sacShut, roughness: 0.4, metalness: 0, emissive: C.sacShut, emissiveIntensity: SAC_EMISSIVE.closed,
  }, flash);
  sacs.userData.plagueSacs = true;
  sacs.userData.part = 'sacs';
  sacs.material.color.setHex(0x9a9a9a);
  return sacs;
}

// Bright slits on the outer side of each sac: the cracks, drawn only in the second phase.
export function buildCracks(parent) {
  const slits = SAC_SPOTS.flatMap(([x, y, z, r]) => {
    const away = [x - SAC_FROM[0], (y - SAC_FROM[1]) * 0.5, z - SAC_FROM[2]];
    const length = Math.hypot(...away);
    const [cx, cy, cz] = [x, y, z].map((n, i) => n + (away[i] / length) * r * 0.93);
    return [-0.45, 0.45].map((lean) => ({ geo: new ConeGeometry(r * 0.13, r * 1.1, 4), x: cx, y: cy, z: cz, ry: Math.atan2(away[0], away[2]), rz: lean, color: C.sacOpen }));
  });
  const cracks = vertexMesh(parent, slits, { baseColor: C.sacOpen, flat: true, roughness: 0.3, emissive: C.sacOpen, emissiveIntensity: 1.6 }, null);
  cracks.userData.part = 'cracks';
  cracks.castShadow = false;
  cracks.visible = false;
  return cracks;
}

const outline = (points) => points.map(([r, y]) => new Vector2(r, y));

// The censer on its chain: a round bronze pot gone green, with a lid and a mist sprite that the second phase thickens.
// The group joins `orbitals`, so the battle loop circles it round her.
export function buildCenser(orbitals) {
  const censer = new Group();
  addDetail(censer, new LatheGeometry(outline([[0.001, 0], [0.22, 0.02], [0.36, 0.2], [0.33, 0.4], [0.2, 0.48]]), 16), mat(C.bronze, { roughness: 0.4, metalness: 0.5, emissive: C.verdigris, emissiveIntensity: 0.15 }), 0, 0, 0);
  addDetail(censer, new LatheGeometry(outline([[0.34, 0], [0.3, 0.14], [0.14, 0.26], [0.05, 0.3], [0.08, 0.38], [0.001, 0.42]]), 16), mat(C.verdigris, { roughness: 0.5, metalness: 0.3 }), 0, 0.42, 0);
  addDetail(censer, tube([[0, 0.8, 0], [0.02, 1.1, 0], [0, 1.5, 0]], 0.025, { tubular: 6, radial: 5 }), mat(C.root, { roughness: 0.9, metalness: 0.1 }), 0, 0, 0);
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
