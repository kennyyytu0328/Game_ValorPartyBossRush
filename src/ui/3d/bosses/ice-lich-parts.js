// Ice Lich (3-2), parts: a small, vain skeleton king. A huge round skull with dark sockets under a crown of ice, a tiny jaw
// with a few square teeth, a bell-shaped royal robe that hangs open over three ribs and a cold light, a high collar and
// shoulder spikes of ice, a ragged hem, bony hands in wide sleeves, and the caged phylactery that circles him.
import { OctahedronGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { addDetail } from '../model-parts.js';
import { glowSprite, vertexMesh } from '../model-kit.js';
import { fan, limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { BLACK, TAU } from '../constants.js';
import { haloAt, pivotAt } from './sea-ruins-parts.js';

export const LICH = {
  bone: 0xfaf4e4, boneShade: 0xd8d0c0, socket: 0x1c2450, robe: 0x6a5ce8, robeDark: 0x3c34a0, robeLight: 0x9a98ff, trim: 0x9ff4ff, ice: 0xb4f4ff, iceDeep: 0x4cc4ea, iceGlow: 0x1cb0dc, iris: 0x38e8ff, soul: 0x5cecff, inside: 0x141838,
};
const L = LICH;

const SKULL = { y: 2.62, z: 0.1, rx: 0.88, ry: 0.78, rz: 0.8 };
export const EYES = { x: 0.37, y: 2.54, z: 0.6, radius: 0.3 };
const JAW = { y: 2.16, z: 0.3 };
const CROWN = { y: 3.12, z: 0.02, radius: 0.62, count: 9 };
export const SHOULDER = { x: 0.52, y: 1.66, z: 0.08 };
const HAND = [0.46, -0.46, 0.56];
const HEM = { y: 0.75, radius: 0.98, count: 14 };
const PHYLACTERY = { orbit: 2.0, y: 1.7, halo: 0.7 };

const clamp01 = (n) => Math.min(1, Math.max(0, n));

export function robeParts() {
  const bell = sculpt(new SphereGeometry(1, 34, 16), (v) => {
    const low = Math.max(0, 0.4 - v.y);
    const fold = 1 + 0.06 * low * Math.cos(Math.atan2(v.z, v.x) * 8);
    v.set(v.x * (0.52 + low * 0.42) * fold, Math.max(-0.62, v.y), v.z * (0.48 + low * 0.42) * fold);
  });
  const lapels = [-1, 1].map((side) => ({ geo: limb([[side * 0.3, 1.92, 0.3], [side * 0.4, 1.5, 0.56], [side * 0.3, 1.02, 0.78], [side * 0.12, 0.55, 0.95]], [[0.12, 0.06], [0.11, 0.06], [0.1, 0.05], [0.05, 0.04]], { segs: 7, steps: 3, side: [1, 0, 0] }), color: L.trim }));
  return [{ geo: bell, y: 1.16, paint: ({ x, y, z }) => mixHex(mixHex(L.robeDark, L.robe, clamp01(y * 0.6 + 0.1)), L.robeLight, 0.25 * (0.5 + 0.5 * Math.cos(Math.atan2(z, x) * 8))) }, ...lapels];
}

// Hanging rags round the hem, in a group of their own that sways.
export function buildHem(body, look, flash) {
  const group = pivotAt(body, [0, HEM.y, 0]);
  const rags = Array.from({ length: HEM.count }, (_, i) => {
    const a = (i / HEM.count) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const length = [0.5, 0.34, 0.42][i % 3];
    const at = (r, y) => [c * HEM.radius * r, y, s * HEM.radius * r];
    return { geo: limb([at(0.86, 0.12), at(1.0, -length * 0.5), at(1.1, -length)], [[0.24, 0.05], [0.18, 0.04], [0.02, 0.02]], { segs: 6, steps: 2, side: [-s, 0, c] }), gradient: i % 2 ? [L.robeDark, L.robe] : [mixHex(L.robeDark, BLACK, 0.2), L.robeDark] };
  });
  vertexMesh(group, rags, look, flash);
  return group;
}

export function boneParts() {
  const blush = ({ x, y, z }) => (z > 0.3 ? Math.exp(-((Math.abs(x) - 0.64) ** 2 + (y - 2.28) ** 2) / 0.018) * 0.6 : 0);
  const skull = { geo: sculpt(new SphereGeometry(1, 28, 20), (v) => { const low = Math.max(0, -v.y - 0.1); v.set(v.x * SKULL.rx * (1 - low * 0.3), v.y * SKULL.ry, v.z * SKULL.rz * (1 - low * 0.12)); }), y: SKULL.y, z: SKULL.z, paint: (p) => mixHex(mixHex(L.boneShade, L.bone, clamp01((p.y - 1.75) * 1.1)), L.iceDeep, blush(p)) };
  const brows = [-1, 1].map((side) => ({ geo: limb([[side * 0.08, 2.76, 0.93], [side * 0.4, 2.93, 0.86], [side * 0.72, 2.92, 0.62]], [[0.05, 0.05], [0.08, 0.07], [0.03, 0.03]], { segs: 7, steps: 2, side: [0, 1, 0] }), color: L.bone }));
  const teeth = [-0.2, -0.07, 0.07, 0.2].map((x) => ({ geo: new SphereGeometry(1, 7, 5), x, y: 2.02, z: 0.83 - x * x * 1.2, sx: 0.058, sy: 0.085, sz: 0.045, color: L.bone }));
  const ribs = [1.68, 1.46, 1.26].map((y, i) => ({ geo: limb([[-0.3 + i * 0.02, y + 0.04, 0.42 + i * 0.06], [0, y - 0.03, 0.62 + i * 0.07], [0.3 - i * 0.02, y + 0.04, 0.42 + i * 0.06]], [0.035, 0.055, 0.035], { segs: 6, steps: 3, side: [0, 1, 0] }), color: L.bone }));
  return [skull, ...brows, ...teeth, ...ribs];
}

export function darkParts() {
  const sockets = [-1, 1].map((side) => ({ geo: new SphereGeometry(1, 18, 10), x: side * EYES.x, y: EYES.y, z: EYES.z + 0.04, sx: 0.36, sy: 0.38, sz: 0.24, ry: side * 0.3, color: L.socket }));
  const nose = [-1, 1].map((side) => ({ geo: new SphereGeometry(1, 7, 5), x: side * 0.045, y: 2.29, z: 0.88, sx: 0.035, sy: 0.055, sz: 0.03, rz: side * 0.3, color: L.socket }));
  const chest = { geo: new SphereGeometry(1, 16, 10), y: 1.46, z: 0.38, sx: 0.33, sy: 0.42, sz: 0.18, color: L.inside };
  return [...sockets, ...nose, chest];
}

export function buildJaw(body, look) {
  const jaw = pivotAt(body, [0, JAW.y, JAW.z]);
  vertexMesh(jaw, [
    { geo: limb([[-0.34, 0.02, 0.1], [-0.24, -0.16, 0.38], [0, -0.21, 0.5], [0.24, -0.16, 0.38], [0.34, 0.02, 0.1]], [0.07, 0.1, 0.115, 0.1, 0.07], { segs: 8, steps: 3, side: [0, 1, 0] }), color: L.bone },
    ...[-0.12, 0.12].map((x) => ({ geo: new SphereGeometry(1, 7, 5), x, y: -0.1, z: 0.5, sx: 0.05, sy: 0.065, sz: 0.035, color: L.bone })),
  ], look, null).castShadow = false;
  return jaw;
}

const spike = (from, to, r) => ({ geo: limb([from, from.map((v, i) => v + (to[i] - v) * 0.55), to], [r, r * 0.8, 0.012], { segs: 6, steps: 1, side: [0.3, 0, 1] }), gradient: [L.iceDeep, L.ice] });

export function iceParts() {
  const crown = Array.from({ length: CROWN.count }, (_, i) => {
    const a = (i / CROWN.count) * TAU + Math.PI / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const height = 0.42 + 0.3 * Math.max(0, s) ** 2;
    return spike([c * CROWN.radius, CROWN.y - 0.04, CROWN.z + s * CROWN.radius * 0.92], [c * CROWN.radius * 1.32, CROWN.y + height, CROWN.z + s * CROWN.radius * 1.2], 0.12);
  });
  const band = { geo: new TorusGeometry(CROWN.radius, 0.075, 7, 26).rotateX(Math.PI / 2), y: CROWN.y, z: CROWN.z, sz: 0.94, color: L.iceDeep };
  const shoulders = [-1, 1].flatMap((side) => [[0.35, 0.5, 0.13], [0.62, 0.3, 0.11], [0.12, 0.42, 0.1]].map(([out, up, r], i) => spike([side * (0.6 + i * 0.03), 1.72, -0.02 + (i - 1) * 0.16], [side * (0.6 + out), 1.72 + up, -0.08 + (i - 1) * 0.28], r)));
  const gem = { geo: new OctahedronGeometry(0.13, 0), y: CROWN.y + 0.02, z: CROWN.z + CROWN.radius * 0.97, color: L.trim };
  return [...crown, band, ...shoulders, gem];
}

// The high collar that frames the skull from behind.
export const collarPart = () => ({ geo: fan({ sweep: 3.3, radiusAt: (u) => 1.12 + 0.08 * Math.cos(u * 16), liftAt: (u, out) => u * u * 0.42 + out * out * -0.12, segs: 26, rows: 5 }), y: 1.75, z: -0.42, paint: ({ x, y }) => mixHex(L.robeDark, L.robeLight, clamp01((Math.hypot(x, y - 1.75) - 0.2) * 0.9)) });

export function buildArm(body, flash, side, looks, orbMaterial) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const [hx, hy, hz] = [side * HAND[0], HAND[1], HAND[2]];
  vertexMesh(arm, [
    { geo: limb([[-side * 0.06, 0.05, 0], [side * 0.26, -0.2, 0.2], [side * 0.4, -0.4, 0.42]], [0.2, 0.21, 0.31], { segs: 14, steps: 3, side: [0, 0.3, 1] }), gradient: [L.robeDark, L.robe] },
    { geo: new TorusGeometry(0.28, 0.045, 6, 18), x: side * 0.4, y: -0.4, z: 0.42, rx: 0.75, ry: side * 0.35, color: L.trim },
  ], looks.cloth, flash);
  const fingers = [-1, 0, 1].map((k) => ({ geo: limb([[hx + k * 0.08, hy, hz + 0.06], [hx + k * 0.14, hy - 0.02, hz + 0.22], [hx + k * 0.13, hy + 0.08, hz + 0.31]], [0.05, 0.042, 0.03], { segs: 6, steps: 2 }), color: L.bone }));
  const thumb = { geo: limb([[hx - side * 0.1, hy, hz], [hx - side * 0.2, hy + 0.09, hz + 0.1]], [0.045, 0.03], { segs: 6, steps: 1 }), color: L.bone };
  vertexMesh(arm, [{ geo: new SphereGeometry(0.13, 10, 8), x: hx, y: hy, z: hz, sy: 0.7, color: L.bone }, ...fingers, thumb], looks.bone, flash).castShadow = false;
  if (side < 0) {
    addDetail(arm, new SphereGeometry(0.2, 16, 12), orbMaterial, hx, hy + 0.27, hz + 0.16);
    haloAt(arm, L.soul, 0.85, [hx, hy + 0.27, hz + 0.16]);
  }
  return arm;
}

// The caged soul crystal: it circles him with the shards.
export function buildPhylactery(body, material, orbitals) {
  const group = pivotAt(body, [PHYLACTERY.orbit, PHYLACTERY.y, 0]);
  addDetail(group, new OctahedronGeometry(0.21, 0), material, 0, 0, 0).scale.y = 1.4;
  vertexMesh(group, [0, 1, 2].map((i) => ({ geo: new TorusGeometry(0.33, 0.032, 5, 18), ry: (i / 3) * Math.PI, color: L.trim })), { baseColor: L.trim, roughness: 0.3, metalness: 0.5 }, null).castShadow = false;
  group.add(glowSprite(L.soul, PHYLACTERY.halo));
  Object.assign(group.userData, { orbitAngle: 0, orbitRadius: PHYLACTERY.orbit });
  orbitals.push(group);
}
