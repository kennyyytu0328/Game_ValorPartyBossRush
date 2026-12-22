// Abyss Siren (6-2), parts: the armoured torso, the tail that coils once on the sand, her see-through fins, the face,
// the layered hair, the coral crown and the two arms. Merge parts handed to vertexMesh by the model file.
import { DoubleSide, IcosahedronGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { vertexMesh } from '../model-kit.js';
import { mixHex } from '../palette.js';
import { fan, limb, loft, sculpt } from '../sculpt.js';
import { TAU } from '../constants.js';
import { pivotAt } from './sea-ruins-parts.js';

export const SIREN = Object.freeze({
  skin: 0xe2f6ec, skinShade: 0xa4d2ca, blush: 0xf0a8b4, lip: 0xc8506e,
  armour: 0x2f86c0, armourDark: 0x174a7a, armourLight: 0x8fe0ec, trim: 0xf4d08a, trimDark: 0x9a6c3a,
  tail: 0x1f9a94, tailDark: 0x0e5560, tailLight: 0x8ae8d0, fin: 0xff9ab0, finEdge: 0xffe0d8,
  hair: 0x1fae9e, hairDark: 0x0b5a5e, hairLight: 0x9af0dc, shell: 0xff8fa0, shellLight: 0xffe2da, pearl: 0xf6fbff,
});

// Everything below the head is built full size and shown this much smaller, which makes her head look large.
export const FIGURE = 0.72;

const clamp01 = (n) => Math.min(1, Math.max(0, n));
const SMOOTH = { roughness: 0.5, metalness: 0 };
export const SCALE_MAIL = { baseColor: SIREN.armour, roughness: 0.32, metalness: 0.35, detail: 'scales', bump: 0.15 };
const TRIM = { baseColor: SIREN.trim, roughness: 0.28, metalness: 0.45 };

// ---------------------------------------------------------------- torso

export function skinParts() {
  return [{
    geo: loft([{ y: 2.8, rx: 0.46, rz: 0.25 }, { y: 2.95, rx: 0.42, rz: 0.22 }, { y: 3.08, rx: 0.2, rz: 0.15 }, { y: 3.22, rx: 0.12, rz: 0.12, z: 0.02 }, { y: 3.45, rx: 0.12, rz: 0.12, z: 0.04 }], { segs: 14, steps: 2 }),
    gradient: [SIREN.skinShade, SIREN.skin],
  }];
}

// The breastplate: one piece of scale mail from the hips to a high collar.
export function mailParts() {
  return [
    {
      geo: loft([
        { y: 1.72, rx: 0.5, rz: 0.42 }, { y: 1.95, rx: 0.47, rz: 0.39 }, { y: 2.26, rx: 0.35, rz: 0.28 }, { y: 2.54, rx: 0.42, rz: 0.33, z: 0.02 },
        { y: 2.76, rx: 0.51, rz: 0.36, z: 0.03 }, { y: 2.94, rx: 0.46, rz: 0.29 }, { y: 3.1, rx: 0.25, rz: 0.2 },
      ], { segs: 20, steps: 2 }),
      paint: ({ x, y }) => mixHex(mixHex(SIREN.armourDark, SIREN.armour, clamp01((y - 1.7) / 0.7)), SIREN.armourLight, clamp01(1 - Math.abs(x) * 3.2) * 0.45),
    },
    { geo: loft([{ y: 3.0, rx: 0.3, rz: 0.24 }, { y: 3.12, rx: 0.17, rz: 0.17, z: 0.02 }, { y: 3.22, rx: 0.19, rz: 0.19, z: 0.03 }], { segs: 12, steps: 2 }), gradient: [SIREN.armour, SIREN.armourLight] },
  ];
}

const flute = (count, depth) => (u, out) => Math.cos(u * count * Math.PI) * depth * out;
const scallop = (radius, count) => (u) => radius * (1 - 0.14 * u * u) * (1 + 0.04 * Math.cos(u * count * Math.PI));

// Gold edges, a scallop on the breast and a skirt of long shell plates over the hips.
export function trimParts() {
  const ring = (y, rx, rz, tube) => ({ geo: new TorusGeometry(1, tube, 5, 18), y, rx: Math.PI / 2, sx: rx, sy: rz, sz: 1, color: SIREN.trim });
  const emblem = { geo: fan({ sweep: 2.5, radiusAt: scallop(0.36, 7), liftAt: (u, out) => 0.1 * Math.sin(out * Math.PI) + flute(7, 0.025)(u, out), segs: 28, rows: 3 }), y: 2.56, z: 0.37, rx: -0.12, gradient: [SIREN.shell, SIREN.shellLight] };
  const plates = Array.from({ length: 12 }, (_, i) => {
    const angle = (i / 12) * TAU;
    const long = i % 2 ? 0.52 : 0.72;
    return {
      geo: limb([[0, 0, 0], [0, -long * 0.5, 0.13], [0, -long, 0.2]], [[0.13, 0.03], [0.16, 0.035], [0.02, 0.015]], { segs: 5, steps: 2 }),
      x: Math.sin(angle) * 0.5, y: 1.96, z: Math.cos(angle) * 0.42, ry: angle, gradient: i % 2 ? [SIREN.armourLight, SIREN.armour] : [SIREN.shellLight, SIREN.shell],
    };
  });
  const ridge = [-1, 1].map((side) => ({ geo: limb([[side * 0.1, 2.5, 0.34], [side * 0.34, 2.72, 0.33], [side * 0.5, 2.94, 0.18]], [0.03, 0.04, 0.03], { segs: 5, steps: 2, side: [0, 0, 1] }), color: SIREN.trim }));
  return [ring(1.97, 0.49, 0.41, 0.075), ring(3.22, 0.19, 0.19, 0.12), emblem, ...plates, ...ridge, { geo: new SphereGeometry(0.075, 7, 5), y: 2.55, z: 0.42, color: SIREN.pearl }];
}

// ---------------------------------------------------------------- tail and fins

const TAIL_PATH = [[0, 1.95, 0], [0, 1.4, -0.12], [0.12, 0.8, -0.42], [0.62, 0.36, -0.5], [1.02, 0.29, 0.05], [0.72, 0.25, 0.72], [-0.05, 0.21, 1.0], [-0.8, 0.18, 0.82], [-1.22, 0.32, 0.42]];
const TAIL_RADII = [0.47, 0.45, 0.42, 0.36, 0.31, 0.26, 0.21, 0.155, 0.09];
const TAIL_END = [-1.22, 0.32, 0.42];

export function tailParts() {
  const paint = ({ x, y, z }) => {
    const band = 0.5 + 0.5 * Math.sin(y * 7 + x * 4 - z * 4);
    const front = y > 0.7 ? clamp01((z + 0.1) * 2.4) : clamp01((y - 0.3) * 2.6);
    return mixHex(mixHex(SIREN.tailDark, SIREN.tail, 0.45 + band * 0.55), SIREN.tailLight, front * 0.6);
  };
  const crest = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6;
    const at = [[0, 1.55, -0.55], [0.03, 1.3, -0.6], [0.06, 1.05, -0.68], [0.14, 0.82, -0.8], [0.34, 0.62, -0.88], [0.66, 0.52, -0.84], [0.98, 0.5, -0.62]][i];
    return { geo: limb([[0, 0, 0.12], [0, 0.06, -0.05], [0, 0.12, -0.28 + t * 0.12]], [[0.03, 0.1], [0.025, 0.09], [0.008, 0.01]], { segs: 5, steps: 1 }), x: at[0], y: at[1], z: at[2], ry: -t * 0.9, gradient: [SIREN.tail, SIREN.fin] };
  });
  return [{ geo: limb(TAIL_PATH, TAIL_RADII, { segs: 13, steps: 3, side: [0.2, 0.15, 1] }), paint }, ...crest];
}

const FIN_SHEET = { baseColor: SIREN.fin, roughness: 0.35, metalness: 0, opacity: 0.72, side: DoubleSide };

// A fin of skin between rays: `sheet` for the see-through mesh and `rays` for the solid one, in the same place.
function finPair({ sweep, radiusAt, liftAt, rays, segs, ray = 0.022 }, place) {
  const paint = place.paint ?? null;
  const sheet = { geo: fan({ sweep, radiusAt, liftAt, segs, rows: 3 }), gradient: [SIREN.fin, SIREN.finEdge], ...(paint ? { paint } : {}), ...place };
  const bones = Array.from({ length: rays }, (_, i) => {
    const u = rays === 1 ? 0 : (i / (rays - 1)) * 1.9 - 0.95;
    const at = (out) => {
      const reach = radiusAt(u) * out;
      return [Math.sin((u * sweep) / 2) * reach, Math.cos((u * sweep) / 2) * reach, liftAt(u, out)];
    };
    return { geo: limb([at(0.02), at(0.5), at(0.98)], [ray * 1.6, ray, ray * 0.4], { segs: 4, steps: 1, side: [0, 0, 1] }), ...place, color: SIREN.shell };
  });
  return { sheet, bones };
}

// The tail fin: two broad lobes on a pivot at the end of the tail, so idle(t) can swing it.
export function buildTailFin(body, flash) {
  const fin = pivotAt(body, TAIL_END);
  fin.userData.part = 'fin';
  const lobes = (u) => 1.12 * (0.5 + 0.5 * Math.min(1, Math.abs(u) * 1.9)) * (1 - 0.3 * u ** 6) * (1 + 0.035 * Math.cos(u * 10 * Math.PI));
  const { sheet, bones } = finPair({ sweep: 2.7, radiusAt: lobes, liftAt: (u, out) => 0.1 * Math.sin(u * 6) * out * out - 0.18 * out * out, rays: 9, segs: 30 }, { rx: 0.35, ry: -0.35, rz: 0.5 });
  vertexMesh(fin, [sheet], FIN_SHEET, flash).castShadow = false;
  vertexMesh(fin, bones, { baseColor: SIREN.shell, ...SMOOTH }, null).castShadow = false;
  return fin;
}

// Fins that do not move: one at each hip.
export function hipFins() {
  const pairs = [-1, 1].map((side) => finPair(
    { sweep: 1.5, radiusAt: (u) => 0.72 * (1 - 0.25 * u * u) * (1 + 0.04 * Math.cos(u * 6 * Math.PI)), liftAt: (u, out) => 0.05 * Math.sin(u * 8) * out, rays: 5, segs: 16, ray: 0.016 },
    { x: side * 0.44, y: 1.74, z: -0.1, ry: side * 0.5, rz: -side * 1.95 },
  ));
  return { sheets: pairs.map(({ sheet }) => sheet), bones: pairs.flatMap(({ bones }) => bones) };
}

export const finSheet = (parent, parts, flash) => vertexMesh(parent, parts, FIN_SHEET, flash);

// ---------------------------------------------------------------- head

export const HEAD = Object.freeze({ y: 2.86, z: 0.06 });
export const EYES = Object.freeze({ x: 0.155, y: -0.035, z: 0.228, radius: 0.125 });

function facePaint({ x, y, z }) {
  const cheek = Math.exp(-(((Math.abs(x) - 0.235) ** 2) + (y + 0.17) ** 2) / 0.007) * (z > 0.05 ? 1 : 0);
  return mixHex(mixHex(SIREN.skinShade, SIREN.skin, clamp01((z + 0.15) * 3.2)), SIREN.blush, cheek * 0.85);
}

// A round child-like face: soft cheeks, a button nose, a small knowing smile and short brows.
export function faceParts() {
  const skull = sculpt(new SphereGeometry(1, 18, 13), (v) => {
    const low = Math.max(0, -v.y);
    v.set(v.x * 0.38 * (1 - 0.24 * low * low), v.y * 0.36, v.z * (0.34 - 0.03 * low));
  });
  const brows = [-1, 1].map((side) => ({ geo: limb([[side * 0.08, 0.125, 0.315], [side * 0.16, 0.155, 0.3], [side * 0.235, 0.15, 0.265]], [0.01, 0.015, 0.006], { segs: 5, steps: 2, side: [0, 0, 1] }), color: SIREN.hairDark }));
  const smile = { geo: limb([[-0.062, -0.195, 0.288], [-0.03, -0.216, 0.29], [0, -0.222, 0.29], [0.03, -0.216, 0.29], [0.066, -0.186, 0.288]], [0.006, 0.013, 0.015, 0.013, 0.006], { segs: 5, steps: 2, side: [0, 0, 1] }), color: SIREN.lip };
  const nose = { geo: new SphereGeometry(0.02, 8, 6), y: -0.135, z: 0.322, color: mixHex(SIREN.skin, SIREN.blush, 0.35) };
  return [{ geo: skull, paint: facePaint }, nose, smile, ...brows];
}

// Fins where ears would be.
export function earFins() {
  const pairs = [-1, 1].map((side) => finPair(
    { sweep: 1.3, radiusAt: (u) => 0.36 * (1 - 0.3 * u * u) * (1 + 0.06 * Math.cos(u * 4 * Math.PI)), liftAt: () => 0, rays: 4, segs: 12, ray: 0.012 },
    { x: side * 0.35, y: -0.02, z: 0.0, ry: side * 0.6, rz: -side * 1.15 },
  ));
  return { sheets: pairs.map(({ sheet }) => sheet), bones: pairs.flatMap(({ bones }) => bones) };
}

// Crown of coral on a gold band: a tall middle stem, each stem forked, with pearls on the band.
const CROWN_STEMS = [[-1.25, 0.3], [-0.82, 0.42], [-0.4, 0.5], [0, 0.6], [0.4, 0.5], [0.82, 0.42], [1.25, 0.3]];

export function crownParts() {
  const band = { geo: new TorusGeometry(1, 0.1, 5, 18), y: 0.2, z: -0.01, rx: Math.PI / 2 - 0.16, sx: 0.35, sy: 0.33, sz: 0.31, color: SIREN.trim };
  const stems = CROWN_STEMS.flatMap(([angle, height]) => {
    const base = [Math.sin(angle) * 0.33, 0.2 + Math.cos(angle) * 0.04, Math.cos(angle) * 0.31];
    const [ox, oz] = [Math.sin(angle) * 0.3, Math.cos(angle) * 0.1 - 0.05];
    const point = (t, spread = 0) => [base[0] + ox * height * t + spread, base[1] + height * 0.95 * t, base[2] + oz * height * t];
    const stem = (points, radii) => ({ geo: limb(points, radii, { segs: 5, steps: 1, side: [0.2, 0.1, 1] }), paint: ({ y }) => mixHex(SIREN.shell, SIREN.shellLight, clamp01((y - 0.25) * 1.9)) });
    return [
      stem([point(0), point(0.5, 0.015), point(1)], [0.052, 0.036, 0.012]),
      stem([point(0.38), point(0.62, 0.05), point(0.8, 0.075)], [0.032, 0.024, 0.01]),
      stem([point(0.5), point(0.68, -0.04), point(0.86, -0.06)], [0.028, 0.02, 0.01]),
    ];
  });
  const pearls = CROWN_STEMS.slice(1, -1).map(([angle], i) => ({ geo: new SphereGeometry(i === 2 ? 0.05 : 0.034, 6, 4), x: Math.sin(angle + 0.2 * (i < 2 ? 1 : i > 2 ? -1 : 0)) * 0.37, y: 0.24, z: Math.cos(angle) * 0.345, color: SIREN.pearl }));
  return [band, ...stems, ...pearls];
}

// ---------------------------------------------------------------- hair

// Locks from the crown: [heading (0 = straight back), length, outward swing, radius, layer].
const LOCKS = [
  [0, 2.1, 0.5, 0.17, 0], [0.4, 2.0, 0.5, 0.15, 0], [-0.4, 2.0, 0.5, 0.15, 0], [0.8, 1.85, 0.46, 0.14, 0], [-0.8, 1.85, 0.46, 0.14, 0],
  [0.2, 1.65, 0.62, 0.11, 1], [-0.2, 1.65, 0.62, 0.11, 1], [0.62, 1.5, 0.62, 0.1, 1], [-0.62, 1.5, 0.62, 0.1, 1],
  [1.2, 1.55, 0.36, 0.115, 0], [-1.2, 1.55, 0.36, 0.115, 0], [1.6, 1.2, 0.26, 0.085, 1], [-1.6, 1.2, 0.26, 0.085, 1],
];

const LOCK_LENGTH = 0.56; // her head is large, so the hair is short against it

function lock([heading, full, swing, radius, layer], index) {
  const length = full * LOCK_LENGTH;
  const [out, back] = [Math.sin(heading), -Math.cos(heading)];
  const wave = (index % 2 ? 1 : -1) * 0.07;
  const at = (reach, y, bend = 0) => [out * reach + back * bend, y, back * reach - out * bend];
  const points = [at(0.12, 0.05), at(0.35, -0.12), at(swing * 0.86, -length * 0.38, wave), at(swing * 1.02, -length * 0.68, -wave), at(swing * 1.1, -length, wave * 1.4)];
  const geo = limb(points, [[radius * 0.9, radius * 0.6], [radius * 1.25, radius * 0.7], [radius * 1.3, radius * 0.7], [radius, radius * 0.6], [0.015, 0.012]], { segs: 5, steps: 2, side: [-back, 0, out] });
  const [low, high] = layer ? [SIREN.hairLight, SIREN.hair] : [SIREN.hair, SIREN.hairDark];
  return { geo, gradient: [low, high] };
}

// Hair hangs from a pivot on top of the head, so idle(t) can sway it as one.
export function buildHair(head, flash) {
  const hair = pivotAt(head, [0, 0.18, -0.03]);
  const cap = sculpt(new SphereGeometry(1, 16, 8, 0, TAU, 0, 1.9), (v) => {
    const front = Math.max(0, v.z);
    const part = 0.05 * Math.exp(-((v.x / 0.12) ** 2)) * front;
    v.set(v.x * 0.425, Math.max(v.y, -0.5 + front * 0.72) * 0.27 - part, v.z * 0.385);
  });
  const fringe = [-1, 1].flatMap((side) => [
    { geo: limb([[side * 0.04, 0.17, 0.33], [side * 0.27, 0.06, 0.34], [side * 0.39, -0.14, 0.2], [side * 0.42, -0.36, 0.15], [side * 0.36, -0.56, 0.2]], [[0.06, 0.05], [0.095, 0.05], [0.09, 0.055], [0.065, 0.05], [0.012, 0.012]], { segs: 7, steps: 2, side: [1, 0.2, 0] }), gradient: [SIREN.hairLight, SIREN.hair] },
    { geo: limb([[side * 0.03, 0.16, 0.34], [side * 0.1, 0.06, 0.385], [side * 0.19, -0.01, 0.36]], [[0.05, 0.03], [0.055, 0.03], [0.008, 0.008]], { segs: 6, steps: 2, side: [1, 0.2, 0] }), gradient: [SIREN.hairLight, SIREN.hair] },
  ]);
  const parts = [{ geo: cap, gradient: [SIREN.hairDark, SIREN.hair] }, ...LOCKS.map(lock), ...fringe];
  vertexMesh(hair, parts, { baseColor: SIREN.hair, roughness: 0.42, metalness: 0.05 }, flash);
  return hair;
}

// ---------------------------------------------------------------- arms

const SHOULDER = { x: 0.55, y: 2.9, z: 0.02 };
// The right arm (side -1) lifts the bubble before her, the left one opens in a commanding gesture.
const POSES = {
  '-1': { elbow: [0.42, -0.46, 0.14], wrist: [0.6, -0.34, 0.66], palm: [0.15, 0.35, 0.92], up: 1 },
  1: { elbow: [0.34, -0.48, 0.02], wrist: [0.62, -0.62, 0.52], palm: [0.55, -0.15, 0.82], up: 0 },
};

const add = (a, b, k = 1) => a.map((n, i) => n + b[i] * k);

// Palm, four fingers and a thumb. `up` = 1 curls the fingers upwards round the bubble.
function handParts(wrist, palm, up, side) {
  const centre = add(wrist, palm, 0.13);
  const across = [side, 0, 0];
  const fingers = Array.from({ length: 4 }, (_, i) => {
    const base = add(add(centre, palm, 0.06), across, (i - 1.5) * 0.05);
    const mid = add(add(base, palm, 0.11), [side * (i - 1.5) * 0.02, up * 0.03 + 0.01, 0]);
    const tip = add(add(mid, palm, up ? 0.05 : 0.11), [side * (i - 1.5) * 0.02, up * 0.12 - (1 - up) * 0.03, 0]);
    return { geo: limb([base, mid, tip], [0.031, 0.027, 0.012], { segs: 4, steps: 1, side: [0, 1, 0.2] }), gradient: [SIREN.skinShade, SIREN.skin] };
  });
  const thumb = { geo: limb([add(centre, across, -0.08), add(add(centre, across, -0.15), palm, 0.07), add(add(centre, across, -0.16), [0, up * 0.08, 0.12])], [0.034, 0.03, 0.013], { segs: 4, steps: 1, side: [0, 1, 0.2] }), color: SIREN.skin };
  const palmPart = { geo: limb([wrist, centre, add(centre, palm, 0.09)], [[0.062, 0.055], [0.105, 0.05], [0.09, 0.035]], { segs: 7, steps: 2, side: [1, 0, 0] }), color: SIREN.skin };
  return [palmPart, ...fingers, thumb];
}

// Shoulder guard of two overlapping scallops, edged in gold.
function guardParts(side) {
  const guard = (radius, y, tilt) => ({
    geo: sculpt(new SphereGeometry(1, 16, 3, 0, TAU, 0, 1.45), (v) => {
      const angle = Math.atan2(v.z, v.x);
      const groove = 1 + 0.05 * Math.cos(angle * 5) * (1 - v.y);
      v.set(v.x * radius * groove, v.y * radius * 0.72, v.z * radius * groove);
    }),
    x: side * 0.03, y, rz: -side * tilt, gradient: [SIREN.shell, SIREN.shellLight],
  });
  return [guard(0.3, -0.06, 0.75), guard(0.25, 0.03, 0.45), { geo: new IcosahedronGeometry(0.06, 0), x: side * 0.1, y: 0.2, z: 0.02, color: SIREN.trim }];
}

// The guards belong to the breastplate, not to the arm: an arm swung up must not carry them onto her back.
export function shoulderGuards() {
  return [-1, 1].flatMap((side) => guardParts(side).map((part) => ({ ...part, x: part.x + side * SHOULDER.x, y: part.y + SHOULDER.y, z: (part.z ?? 0) + SHOULDER.z })));
}

// One arm. Returns the group and where the bubble floats above the palm.
export function buildArm(body, flash, side) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z].map((n) => n * FIGURE));
  arm.scale.setScalar(FIGURE);
  const pose = POSES[side];
  const flip = ([x, y, z]) => [side * x, y, z];
  const [elbow, wrist, palm] = [pose.elbow, pose.wrist, pose.palm].map(flip);
  const middle = add(elbow.map((n, i) => (n + wrist[i]) / 2), [0, 0.01, 0]);
  vertexMesh(arm, [
    { geo: limb([[0, 0, 0], elbow.map((n) => n * 0.52), elbow], [0.135, 0.12, 0.092], { segs: 9, steps: 2, side: [0, 0, 1] }), gradient: [SIREN.skinShade, SIREN.skin] },
    { geo: limb([elbow, middle, wrist], [0.095, 0.095, 0.062], { segs: 9, steps: 2, side: [0, 1, 0.1] }), color: SIREN.skin },
    ...handParts(wrist, palm, pose.up, side),
  ], { baseColor: SIREN.skin, ...SMOOTH }, flash);
  const near = add(elbow, add(wrist, elbow, -1), 0.3);
  vertexMesh(arm, [
    { geo: limb([near, add(near, add(wrist, near, -1), 0.5), add(near, add(wrist, near, -1), 0.95)], [0.13, 0.108, 0.088], { segs: 12, steps: 2, side: [0, 1, 0.1] }), gradient: [SIREN.armourDark, SIREN.armourLight] },
  ], { ...TRIM, baseColor: SIREN.shell }, flash);
  const web = finPair(
    { sweep: 1.7, radiusAt: (u) => 0.34 * (1 - 0.3 * u * u) * (1 + 0.05 * Math.cos(u * 4 * Math.PI)), liftAt: () => 0, rays: 4, segs: 14, ray: 0.012 },
    { x: middle[0] + side * 0.03, y: middle[1] - 0.04, z: middle[2], ry: side * 1.2, rz: -side * 2.0 },
  );
  finSheet(arm, [web.sheet], null).castShadow = false;
  return { arm, bubble: add(add(wrist, palm, 0.2), [0, 0.36, 0]) };
}

