// Abyss Leviathan (6-3), parts: a long body that rises out of the sand and sinks back into it, a broad anglerfish skull,
// the hinged lower jaw with its uneven teeth, torn fins on bone rays, sucker-lined tentacle arms and the glowing lure.
// Merge parts handed to vertexMesh by the model file.
import { ConeGeometry, CylinderGeometry, DoubleSide, IcosahedronGeometry, PlaneGeometry, SphereGeometry } from '../vendor/three-slim.js';
import { addDetail, hideOnDeath, mat } from '../model-parts.js';
import { glowSprite, vertexMesh } from '../model-kit.js';
import { mixHex } from '../palette.js';
import { fan, limb, loft, sculpt } from '../sculpt.js';
import { seededRand } from '../textures.js';
import { TAU } from '../constants.js';
import { SEA_COLORS as C, pivotAt } from './sea-ruins-parts.js';

export const BEAST = Object.freeze({
  back: 0x15306c, hide: 0x2a64c4, hideLight: 0x5c9ae6, belly: 0xb4d4e4, bellyShade: 0x5a80a8,
  gum: 0xb83c58, mouth: 0x2c0a1c, tongue: 0xd8607a, tooth: 0xf6ecd0, toothRoot: 0xb89a70, bone: 0xe6e2d2, scar: 0x9cc4ee,
  fin: 0x4a8ce0, finEdge: 0x9ae0ff, sucker: 0xffb0a8,
});

const clamp01 = (n) => Math.min(1, Math.max(0, n));
export const HIDE = { baseColor: BEAST.hide, roughness: 0.4, metalness: 0.08, detail: 'scales', bump: 0.14 };
export const WET = { baseColor: BEAST.gum, roughness: 0.25, metalness: 0 };

// ---------------------------------------------------------------- body

const SPINE = [[0, 2.45, 1.0], [0, 2.3, 0.2], [0, 1.85, -0.9], [0, 1.1, -2.0], [0, 0.1, -2.95]];
const SPINE_RADII = [[1.5, 1.0], [1.85, 1.3], [1.9, 1.5], [1.5, 1.25], [0.85, 0.75]];

function hidePaint({ x, y, z }) {
  const blotch = 0.5 + 0.5 * Math.sin(x * 2.7 + z * 1.6) * Math.sin(z * 3.1 - y * 2.2);
  const up = clamp01((y - 1.0) / 2.3);
  const base = mixHex(BEAST.hideLight, BEAST.hide, clamp01(up * 1.6));
  return mixHex(base, BEAST.back, clamp01((up - 0.55) * 1.6) * (0.5 + blotch * 0.5) + blotch * 0.16);
}

export function trunkParts() {
  const flank = [-1, 1].map((side) => ({ geo: limb([[side * 1.3, 2.0, 0.7], [side * 1.75, 1.8, 0.35], [side * 1.75, 1.45, -0.5]], [0.62, 0.72, 0.4], { segs: 12, steps: 3, side: [0, 1, 0] }), paint: hidePaint }));
  return [{ geo: limb(SPINE, SPINE_RADII, { segs: 22, steps: 3 }), paint: hidePaint }, ...flank];
}

// Pale pleated throat, like a whale's, standing in the sand under the jaw.
export function throatParts() {
  const PLEATS = 15;
  const column = loft([{ y: -0.15, rx: 1.85, rz: 1.5, z: -0.2 }, { y: 0.6, rx: 1.72, rz: 1.42, z: 0 }, { y: 1.3, rx: 1.5, rz: 1.2, z: 0.25 }, { y: 2.0, rx: 1.3, rz: 0.95, z: 0.4 }], { segs: 45, steps: 1 });
  const pleated = sculpt(column, (v) => {
    const groove = 1 + 0.035 * Math.cos(Math.atan2(v.x, v.z) * PLEATS);
    v.x *= groove;
    v.z *= groove;
  });
  return [{ geo: pleated, paint: ({ x, y, z }) => mixHex(BEAST.bellyShade, BEAST.belly, (0.35 + 0.65 * clamp01(0.5 + 0.5 * Math.cos(Math.atan2(x, z) * PLEATS))) * clamp01(z * 0.9 + 0.7)) }];
}

// Three gill slits a side, dark inside a pale lip.
export function gillParts() {
  return [-1, 1].flatMap((side) => [0, 1, 2].flatMap((i) => {
    const z = 0.35 - i * 0.34;
    const path = [[side * (1.55 + i * 0.03), 2.75 - i * 0.08, z], [side * (1.98 + i * 0.02), 2.25 - i * 0.05, z + 0.12], [side * (2.12 + i * 0.01), 1.7, z + 0.06]];
    const outer = path.map(([x, y, pz]) => [x + side * 0.02, y, pz]);
    return [
      { geo: limb(path, [[0.03, 0.05], [0.09, 0.12], [0.03, 0.05]], { segs: 5, steps: 2, side: [0, 0, 1] }), color: BEAST.hideLight },
      { geo: limb(outer.map(([x, y, pz]) => [x + side * 0.05, y, pz + 0.03]), [[0.01, 0.03], [0.05, 0.09], [0.01, 0.03]], { segs: 5, steps: 2, side: [0, 0, 1] }), color: BEAST.mouth },
    ];
  }));
}

// ---------------------------------------------------------------- skull

const SKULL = { y: 2.72, z: 1.2, rx: 1.62, ry: 0.92, rz: 1.42 };
const BITE = { x: 1.36, z: 1.3, reach: 1.25 }; // arc of the upper teeth; reach is how far round it goes, in radians

export function skullParts() {
  const skull = sculpt(new SphereGeometry(1, 24, 14), (v) => {
    const front = Math.max(0, v.z);
    const snout = 0.12 * Math.exp(-((v.x / 0.3) ** 2)) * front;
    const socket = 0.16 * Math.exp(-(((Math.abs(v.x) - 0.52) ** 2) / 0.03 + ((v.y - 0.32) ** 2) / 0.04)) * front;
    const y = v.y < 0 ? v.y * 0.4 : v.y * (1 - 0.18 * front) + snout;
    v.set(v.x * SKULL.rx, y * SKULL.ry, v.z * SKULL.rz * (1 + 0.06 * Math.cos(v.x * 2)) - socket);
  });
  const brows = [-1, 1].map((side) => ({
    geo: limb([[side * 0.1, 3.16, 2.36], [side * 0.62, 3.36, 2.28], [side * 1.16, 3.4, 1.86], [side * 1.5, 3.12, 1.2]], [[0.15, 0.17], [0.23, 0.22], [0.22, 0.2], [0.08, 0.08]], { segs: 9, steps: 3, side: [0, 1, 0] }), paint: hidePaint,
  }));
  const lip = { geo: limb(Array.from({ length: 9 }, (_, i) => bitePoint((i / 8) * 2 - 1, 2.47, 0.06)), Array.from({ length: 9 }, () => [0.17, 0.14]), { segs: 6, steps: 2, side: [0, 1, 0] }), paint: ({ y }) => mixHex(BEAST.gum, BEAST.hide, clamp01((y - 2.32) / 0.14)) };
  const scars = [[[-0.52, 3.24, 2.36], [-0.34, 3.03, 2.57], [-0.24, 2.74, 2.68]], [[-0.24, 3.26, 2.38], [-0.08, 3.05, 2.61], [0.0, 2.8, 2.72]], [[0.95, 2.72, 2.25], [1.2, 2.76, 1.98], [1.42, 2.72, 1.6]]]
    .map((points) => ({ geo: limb(points, [0.015, 0.045, 0.015], { segs: 5, steps: 2, side: [1, 0, 0.3] }), color: BEAST.scar }));
  return [{ geo: skull, y: SKULL.y, z: SKULL.z, paint: hidePaint }, ...brows, lip, ...scars];
}

// Point on the arc of the upper teeth: u from -1 (right corner) to 1 (left corner).
function bitePoint(u, y, out = 0) {
  const angle = u * BITE.reach;
  return [Math.sin(angle) * (BITE.x + out), y + 0.12 * u * u, BITE.z + Math.cos(angle) * (BITE.z + out)];
}

// A long curved tooth: root in the gum, leaning out and back in at the tip. `up` is 1 for the lower jaw.
function tooth([x, y, z], length, radius, up) {
  const [ox, oz] = [x * 0.1, 0.09];
  return {
    geo: limb([[x, y - up * 0.1, z], [x + ox * 0.8, y + up * length * 0.5, z + oz], [x + ox * 0.3, y + up * length, z + oz * 0.2]], [radius, radius * 0.72, 0.008], { segs: 5, steps: 1, side: [1, 0, 0.1] }),
    paint: (p) => mixHex(BEAST.toothRoot, BEAST.tooth, clamp01(Math.abs(p.y - y) / 0.2)),
  };
}

const TEETH_SEED = 119;

// Outer row of long uneven teeth and an inner row of short ones, between them.
function teethRows(count, place, longest, up, seed) {
  const rand = seededRand(seed);
  const row = (n, inset, share) => Array.from({ length: n }, (_, i) => {
    const u = ((i + 0.5) / n) * 2 - 1;
    const length = longest * share * (0.55 + rand() * 0.45) * (1 - 0.35 * u * u);
    return tooth(place(u, inset), length, 0.085 * (0.6 + 0.4 * share), up);
  });
  return [...row(count, 0, 1), ...row(count - 3, -0.2, 0.55)];
}

export function upperMouthParts() {
  const palate = { geo: new SphereGeometry(1, 16, 6), y: 2.34, z: 1.2, sx: 1.34, sy: 0.24, sz: 1.3, color: BEAST.gum };
  const gullet = { geo: new SphereGeometry(1, 16, 10), y: 1.98, z: 0.85, sx: 1.22, sy: 0.55, sz: 0.85, color: BEAST.mouth };
  return [palate, gullet, ...teethRows(13, (u, inset) => bitePoint(u, 2.36, inset), 0.52, -1, TEETH_SEED)];
}

// ---------------------------------------------------------------- lower jaw

const JAW_PIVOT = [0, 1.72, 0.55];
const JAW_TILT = 0.16;
const JAW = { rx: 1.5, rz: 2.12, depth: 0.62 };

function jawPoint(u, y, out = 0) {
  const angle = u * 1.3;
  return [Math.sin(angle) * (JAW.rx - 0.08 + out), y, Math.cos(angle) * (JAW.rz - 0.1 + out)];
}

// A deep bowl of a jaw that juts out past the snout. It hangs from a hinge under the skull; idle(t) swings `hinge`.
export function buildJaw(body, flash) {
  const mount = pivotAt(body, JAW_PIVOT);
  mount.rotation.x = JAW_TILT;
  const hinge = pivotAt(mount, [0, 0, 0]);
  hinge.userData.part = 'jaw';
  const bowl = sculpt(new SphereGeometry(1, 26, 7, 0, TAU, Math.PI / 2, Math.PI / 2), (v) => {
    v.set(v.x * JAW.rx, v.y * JAW.depth * (1 - 0.25 * Math.max(0, v.z)), v.z * (v.z > 0 ? JAW.rz : 0.7));
  });
  const jawPaint = ({ y, z }) => mixHex(BEAST.belly, BEAST.hide, clamp01((y + 0.5) / 0.55 - z * 0.04));
  const lip = { geo: limb(Array.from({ length: 9 }, (_, i) => jawPoint((i / 8) * 2 - 1, 0.02, 0.06)), Array.from({ length: 9 }, () => [0.12, 0.13]), { segs: 6, steps: 2, side: [0, 1, 0] }), paint: ({ y }) => mixHex(BEAST.hide, BEAST.gum, clamp01(y / 0.12)) };
  const barbels = [-0.55, 0, 0.55].map((x) => ({ geo: limb([[x, -0.36, 1.75], [x * 1.1, -0.62, 1.95], [x * 1.2, -0.92, 1.88]], [0.07, 0.05, 0.015], { segs: 5, steps: 2 }), gradient: [BEAST.hideLight, BEAST.belly] }));
  vertexMesh(hinge, [{ geo: bowl, paint: jawPaint }, lip, ...barbels], HIDE, flash);
  const floor = { geo: new SphereGeometry(1, 18, 6), y: -0.06, z: 0.72, sx: 1.34, sy: 0.12, sz: 1.24, color: BEAST.gum };
  const tongue = { geo: limb([[0, 0, 0.1], [0, 0.16, 0.7], [0.05, 0.12, 1.25], [0.12, 0.17, 1.6]], [[0.4, 0.14], [0.44, 0.15], [0.36, 0.11], [0.1, 0.05]], { segs: 10, steps: 3 }), gradient: [BEAST.gum, BEAST.tongue] };
  vertexMesh(hinge, [floor, tongue, ...teethRows(12, (u, inset) => jawPoint(u, 0.06, inset), 0.6, 1, TEETH_SEED + 1)], WET, flash);
  return hinge;
}

// ---------------------------------------------------------------- fins

// Rays of the dorsal fin, front to back: [z, foot height, ray length].
const DORSAL = [[0.35, 3.3, 0.55], [-0.05, 3.42, 1.0], [-0.5, 3.36, 1.22], [-1.0, 3.12, 1.2], [-1.5, 2.75, 1.05], [-2.0, 2.3, 0.85], [-2.45, 1.8, 0.6]];
const TEARS = [0.14, 0.4, 0.2, 0.62, 0.25, 0.45]; // how deep the web is torn between each pair of rays

const rayTip = ([z, y, length]) => [0, y + length * 0.86, z - length * 0.5];

function dorsalSheet() {
  const spans = DORSAL.length - 1;
  return sculpt(new PlaneGeometry(1, 1, spans * 4, 3), (v) => {
    const along = (v.x + 0.5) * spans;
    const i = Math.min(spans - 1, Math.floor(along));
    const f = along - i;
    const mix = (a, b) => a + (b - a) * f;
    const [a, b] = [DORSAL[i], DORSAL[i + 1]];
    const [tipA, tipB] = [rayTip(a), rayTip(b)];
    const out = (v.y + 0.5) * (1 - (0.12 + TEARS[i]) * Math.sin(f * Math.PI) ** 0.8);
    const [footZ, footY] = [mix(a[0], b[0]), mix(a[1], b[1]) - 0.12];
    v.set(0.06 * Math.sin(along * 2.6) * out, footY + (mix(tipA[1], tipB[1]) - footY) * out, footZ + (mix(tipA[2], tipB[2]) - footZ) * out);
  });
}

// Frills behind the cheeks, spread like ears.
const FRILL = { sweep: 1.5, rays: 5 };
const frillReach = (u) => 1.15 * (1 - 0.22 * u * u) * (1 - 0.1 * Math.abs(Math.sin(u * 2 * Math.PI)));
const frillPlace = (side) => ({ x: side * 1.42, y: 2.98, z: 0.7, ry: side * 0.55, rz: -side * 0.72 });

export function finParts() {
  const sheets = [
    { geo: dorsalSheet(), gradient: [BEAST.fin, BEAST.finEdge] },
    ...[-1, 1].map((side) => ({ geo: fan({ sweep: FRILL.sweep, radiusAt: frillReach, liftAt: (u, out) => -0.22 * out * out, segs: 16, rows: 3 }), ...frillPlace(side), gradient: [BEAST.fin, BEAST.finEdge] })),
  ];
  const rays = DORSAL.map((ray) => ({ geo: limb([[0, ray[1] - 0.2, ray[0]], [0, ray[1] + ray[2] * 0.5, ray[0] - ray[2] * 0.2], rayTip(ray)], [0.085, 0.055, 0.01], { segs: 6, steps: 1 }), gradient: [BEAST.toothRoot, BEAST.bone] }));
  const frills = [-1, 1].flatMap((side) => Array.from({ length: FRILL.rays }, (_, i) => {
    const u = (i / (FRILL.rays - 1)) * 2 - 1;
    const at = (out) => [Math.sin((u * FRILL.sweep) / 2) * frillReach(u) * out, Math.cos((u * FRILL.sweep) / 2) * frillReach(u) * out, -0.22 * out * out];
    return { geo: limb([at(0), at(0.55), at(1.08)], [0.065, 0.04, 0.008], { segs: 5, steps: 1, side: [0, 0, 1] }), ...frillPlace(side), gradient: [BEAST.toothRoot, BEAST.bone] };
  }));
  return { sheets, rays: [...rays, ...frills] };
}

export const FIN_SHEET = { baseColor: BEAST.fin, roughness: 0.4, metalness: 0, opacity: 0.8, side: DoubleSide };

// ---------------------------------------------------------------- lights and crust

// Rows of cold light along the flanks: the only part of the body that glows, together with the lure.
export function spotParts() {
  return [-1, 1].flatMap((side) => [
    ...Array.from({ length: 6 }, (_, i) => ({ geo: new SphereGeometry(0.095 - i * 0.007, 6, 5), x: side * (1.86 - i * i * 0.022), y: 2.62 - i * 0.24, z: -0.45 - i * 0.36, color: C.jelly })),
    ...Array.from({ length: 4 }, (_, i) => ({ geo: new SphereGeometry(0.065, 6, 4), x: side * (0.42 + i * 0.3), y: 3.62 - i * i * 0.035, z: 1.3 - i * 0.12, color: C.jelly })),
  ]);
}

// Barnacles and a little coral that have settled on the old hide.
export function crustParts() {
  const rand = seededRand(TEETH_SEED + 2);
  return [[-1.05, 3.02, 0.1], [1.1, 2.98, -0.35], [-1.15, 2.5, -1.35], [1.02, 2.2, -1.75]].flatMap(([cx, cy, cz]) => Array.from({ length: 3 }, () => {
    const size = 0.12 + rand() * 0.1;
    const place = { x: cx + (rand() - 0.5) * 0.4, y: cy + (rand() - 0.5) * 0.12, z: cz + (rand() - 0.5) * 0.5, rz: -cx * 0.55 };
    return [
      { geo: new CylinderGeometry(size * 0.5, size, size * 1.5, 6), ...place, gradient: [BEAST.bellyShade, BEAST.bone] },
      { geo: new CylinderGeometry(size * 0.3, size * 0.3, size * 1.56, 5), ...place, color: BEAST.mouth },
    ];
  }).flat());
}

// ---------------------------------------------------------------- lure and arms

export const LURE = { pivot: [0, 3.45, 1.55], bulb: 0.24, halo: 1.8, emissive: 1.6 };
const LURE_PATH = [[0, -0.1, 0], [0, 0.72, 0.1], [0, 1.2, 0.62], [0, 1.12, 1.2], [0, 0.72, 1.5]];

// A jointed stalk that arches over the brow and holds a bulb in a cage of small fronds.
export function buildLure(body, flash) {
  const lure = pivotAt(body, LURE.pivot);
  const [bx, by, bz] = LURE_PATH[LURE_PATH.length - 1];
  const fronds = Array.from({ length: 5 }, (_, i) => {
    const angle = (i / 5) * TAU;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    return { geo: limb([[bx, by + 0.06, bz], [bx + dx * 0.27, by - 0.12, bz + dz * 0.27], [bx + dx * 0.2, by - 0.5, bz + dz * 0.2]], [0.045, 0.03, 0.008], { segs: 5, steps: 2, side: [0.2, 0.1, 1] }), gradient: [BEAST.finEdge, BEAST.hide] };
  });
  vertexMesh(lure, [{ geo: limb(LURE_PATH, [0.15, 0.085, 0.065, 0.055, 0.075], { segs: 7, steps: 3 }), gradient: [BEAST.back, BEAST.hideLight] }, ...fronds], { baseColor: BEAST.hide, roughness: 0.45 }, flash);
  const bulb = addDetail(lure, new SphereGeometry(LURE.bulb, 14, 10), mat(C.jelly, { emissive: C.jelly, emissiveIntensity: LURE.emissive, roughness: 0.2, flat: false }), bx, by - 0.2, bz);
  const halo = hideOnDeath(glowSprite(C.jelly, LURE.halo));
  bulb.add(halo);
  return { lure, halo };
}

const SHOULDER = { x: 1.8, y: 1.75, z: 0.85 };
const ARM_PATH = [[0, 0, 0], [0.72, 0.12, 0.3], [1.12, -0.5, 0.95], [0.98, -1.28, 1.7], [0.42, -1.5, 2.3], [-0.02, -1.12, 2.62]];
const ARM_RADII = [0.48, 0.42, 0.34, 0.25, 0.16, 0.05];
const SUCKERS = 7;

// A tentacle arm: thick at the shoulder, thinning to a tip that curls up, with paired suckers along the inside.
export function buildTentacle(body, flash, side) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const flip = ([x, y, z]) => [side * x, y, z];
  const path = ARM_PATH.map(flip);
  const paint = ({ x, y, z }) => mixHex(mixHex(BEAST.hide, BEAST.back, 0.5 + 0.5 * Math.sin(z * 6 + y * 3)), BEAST.belly, clamp01(0.75 - side * x * 0.55 - y * 0.12) * clamp01(z * 0.6));
  const suckers = Array.from({ length: SUCKERS }, (_, i) => {
    const t = 1.7 + (i / (SUCKERS - 1)) * 2.9;
    const k = Math.min(ARM_PATH.length - 2, Math.floor(t));
    const mix = (a, b) => a + (b - a) * (t - k);
    const at = ARM_PATH[k].map((n, axis) => mix(n, ARM_PATH[k + 1][axis]));
    const radius = mix(ARM_RADII[k], ARM_RADII[k + 1]);
    return [-1, 1].map((row) => ({
      geo: new CylinderGeometry(radius * 0.36, radius * 0.24, 0.07, 6), x: side * (at[0] - radius * 0.86), y: at[1] + row * radius * 0.42, z: at[2] + radius * 0.25, rz: side * Math.PI / 2, gradient: [BEAST.sucker, BEAST.belly],
    }));
  }).flat();
  const tip = path[path.length - 1];
  vertexMesh(arm, [{ geo: limb(path, ARM_RADII, { segs: 10, steps: 3, side: [0, 1, 0.3] }), paint }], { ...HIDE, baseColor: BEAST.hide }, flash);
  vertexMesh(arm, [
    ...suckers,
    { geo: limb([[tip[0], tip[1] - 0.05, tip[2]], [tip[0] - side * 0.1, tip[1] + 0.22, tip[2] + 0.02], [tip[0] - side * 0.02, tip[1] + 0.42, tip[2] - 0.1]], [0.075, 0.06, 0.008], { segs: 6, steps: 2 }), gradient: [BEAST.toothRoot, BEAST.tooth] },
    ...[0.2, 0.75, 1.3].map((z, i) => ({ geo: new ConeGeometry(0.1 - i * 0.015, 0.34 - i * 0.05, 5), x: side * (0.5 + i * 0.33), y: 0.42 - i * 0.42, z: 0.15 + i * 0.5, rz: -side * (0.35 + i * 0.35), color: BEAST.bone })),
    { geo: new IcosahedronGeometry(0.1, 0), x: side * 0.2, y: 0.42, z: 0.1, color: BEAST.bone },
  ], { baseColor: BEAST.sucker, roughness: 0.55 }, flash);
  return arm;
}
