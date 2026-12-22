// Frost Yeti (3-1), parts: one round ball of white fur with a blue face, curled ram horns of ice, an icicle beard, big blue
// feet and long furry arms with huge fists. Merge parts with vertex colours; it faces +z.
import { SphereGeometry } from '../vendor/three-slim.js';
import { vertexMesh } from '../model-kit.js';
import { limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { vary } from '../merge.js';
import { seededRand } from '../textures/core.js';
import { TAU } from '../constants.js';
import { pivotAt } from './sea-ruins-parts.js';

export const YETI = {
  fur: 0xffffff, furShade: 0x9cc4ec, furTip: 0xd4e8fa, skin: 0x5ab4f0, skinDark: 0x2f7cc4, cheek: 0xff9ab4, mouth: 0x14305a, tusk: 0xffffff, ice: 0x9fe0ff, iceDeep: 0x3f9ae0, iceGlow: 0x2a8ad8, claw: 0xe8f8ff, iris: 0x2ec4ff,
};
const Y = YETI;

const BALL = { y: 1.72, rx: 1.42, ry: 1.36, rz: 1.24 };
const FACE = { y: 2.0, z: 0.82, rx: 0.86, ry: 0.7, rz: 0.5 };
export const EYES = { x: 0.38, y: 2.18, z: 1.08, radius: 0.31 };
const FUR = { seed: 17, inset: 0.12, rows: [[0.93, 7], [0.72, 12], [0.45, 14], [0.16, 15], [-0.14, 15], [-0.42, 14], [-0.68, 11]] };
const HORN = [[0.72, 2.85, 0.1], [1.12, 3.2, -0.05], [1.52, 3.05, 0.1], [1.56, 2.62, 0.35], [1.3, 2.46, 0.52]];
const BEARD = { y: 1.5, z: 1.2, count: 7, half: 0.52 };
export const SHOULDER = { x: 1.22, y: 2.0, z: 0.16 };
const ARM = [[0, 0, 0], [0.42, -0.5, 0.12], [0.5, -1.1, 0.42]];
const FIST = 0.4;

const ballAt = (ux, uy, uz, grow = 1) => [ux * BALL.rx * grow, BALL.y + uy * BALL.ry * grow, uz * BALL.rz * grow];
const clamp01 = (n) => Math.min(1, Math.max(0, n));

// One lock of fur that grows at `root` and hangs along `out`, bending down; its tip is tinted like shaded snow.
function lock(root, out, [width, length], rand) {
  const at = (u, drop) => root.map((p, i) => p + out[i] * length * u - (i === 1 ? length * drop : 0));
  const tint = mixHex(Y.furShade, Y.furTip, rand());
  return { geo: limb([at(-0.15, 0), at(0.4, 0.2), at(0.72, 0.72)], [[width, width * 0.6], [width * 0.85, width * 0.5], [0.015, 0.015]], { segs: 5, steps: 1, side: [-out[2] || 0.01, 0, out[0] || 1] }), paint: ({ y }) => mixHex(tint, Y.fur, clamp01((y - root[1] + length * 0.75) / length)) };
}

export function furParts() {
  const rand = seededRand(FUR.seed);
  const ball = { geo: new SphereGeometry(1, 26, 18), y: BALL.y, sx: BALL.rx, sy: BALL.ry, sz: BALL.rz, gradient: [Y.furShade, Y.fur] };
  const locks = FUR.rows.flatMap(([height, count], row) => Array.from({ length: count }, (_, i) => {
    const a = ((i + (row % 2) * 0.5) / count) * TAU + vary(rand, 0.12);
    const ring = Math.sqrt(1 - height * height);
    const [ux, uz] = [Math.sin(a) * ring, Math.cos(a) * ring];
    if (uz > 0.42 && Math.abs(ux) < 0.68 && height > -0.3 && height < 0.6) return null; // the face
    return lock(ballAt(ux, height, uz, 1 - FUR.inset * 0.4), [ux, height * 0.5, uz], [0.26 + rand() * 0.08, 0.62 + rand() * 0.2], rand);
  }).filter(Boolean));
  const quiff = [-0.3, 0, 0.3].map((x) => lock([x, 3.0, 0.45], [x * 0.7, 0.75, 0.75], [0.22, 0.5], rand));
  const brows = [-1, 1].map((side) => ({ geo: limb([[side * 0.08, 2.36, 1.36], [side * 0.42, 2.56, 1.3], [side * 0.8, 2.66, 1.0]], [[0.08, 0.09], [0.13, 0.12], [0.03, 0.03]], { segs: 7, steps: 2, side: [0, 1, 0] }), color: Y.fur }));
  return [ball, ...locks, ...quiff, ...brows];
}

export function skinParts() {
  const blush = ({ x, y }) => Math.exp(-((Math.abs(x) - 0.66) ** 2 + (y - 1.88) ** 2) / 0.02);
  const face = { geo: new SphereGeometry(1, 24, 16), y: FACE.y, z: FACE.z, sx: FACE.rx, sy: FACE.ry, sz: FACE.rz, paint: (p) => mixHex(mixHex(Y.skinDark, Y.skin, clamp01(0.45 + (p.y - 1.4) * 0.7)), Y.cheek, p.z > 0.9 ? blush(p) * 0.75 : 0) };
  const nose = { geo: new SphereGeometry(1, 12, 9), y: 1.98, z: 1.36, sx: 0.15, sy: 0.11, sz: 0.1, color: Y.skinDark };
  const feet = [-1, 1].flatMap((side) => [
    { geo: new SphereGeometry(1, 14, 10), x: side * 0.62, y: 0.24, z: 0.32, sx: 0.44, sy: 0.27, sz: 0.62, gradient: [Y.skinDark, Y.skin] },
    ...[-1, 0, 1].map((k) => ({ geo: new SphereGeometry(0.15, 9, 7), x: side * 0.62 + k * 0.24, y: 0.17, z: 0.88 - Math.abs(k) * 0.08, color: Y.skin })),
  ]);
  return [face, nose, ...feet];
}

// A wide grin with two tusks that stick up over the lip.
export function mouthParts() {
  const smile = { geo: limb([[-0.42, 1.74, 1.2], [-0.2, 1.63, 1.3], [0.2, 1.63, 1.3], [0.42, 1.74, 1.2]], [[0.02, 0.02], [0.085, 0.03], [0.085, 0.03], [0.02, 0.02]], { segs: 7, steps: 3, side: [0, 1, 0] }), color: Y.mouth };
  const tusks = [-1, 1].map((side) => ({ geo: limb([[side * 0.27, 1.56, 1.29], [side * 0.29, 1.72, 1.34], [side * 0.27, 1.88, 1.35]], [0.075, 0.065, 0.015], { segs: 7, steps: 2 }), color: Y.tusk }));
  return [smile, ...tusks];
}

export function hornParts() {
  const radii = [0.27, 0.25, 0.2, 0.13, 0.03];
  return [-1, 1].map((side) => ({
    geo: limb(HORN.map(([x, y, z]) => [side * x, y, z]), radii, { segs: 9, steps: 4, side: [0, 0, 1] }), paint: ({ x, y, z }) => mixHex(Y.ice, Y.iceDeep, 0.5 + 0.5 * Math.sin(Math.atan2(y - 2.85, Math.abs(x) - 1.1) * 9 + z)),
  }));
}

// Icicles hanging from the chin, longest in the middle; the group's origin is the chin so it sways from there.
export function buildBeard(body, look) {
  const beard = pivotAt(body, [0, BEARD.y, BEARD.z]);
  const parts = Array.from({ length: BEARD.count }, (_, i) => {
    const u = (i / (BEARD.count - 1)) * 2 - 1;
    const length = 0.62 - 0.3 * Math.abs(u) + (i % 2) * 0.08;
    return { geo: limb([[u * BEARD.half, 0.05, -Math.abs(u) * 0.18], [u * BEARD.half * 0.95, -length * 0.5, -Math.abs(u) * 0.16], [u * BEARD.half * 0.85, -length, -Math.abs(u) * 0.14]], [0.1, 0.075, 0.01], { segs: 6, steps: 1 }), gradient: [Y.ice, 0xffffff] };
  });
  vertexMesh(beard, parts, look, null).castShadow = false;
  return beard;
}

export function buildArm(body, flash, side, furLook, iceLook) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const path = ARM.map(([x, y, z]) => [side * x, y, z]);
  const rand = seededRand(FUR.seed + side);
  const locks = [0.05, 0.35, 0.65].flatMap((u, row) => Array.from({ length: 6 }, (_, i) => {
    const a = ((i + row * 0.5) / 6) * TAU;
    const root = [side * (0.05 + 0.45 * u) + Math.cos(a) * 0.3, -0.05 - 0.95 * u, 0.02 + 0.3 * u + Math.sin(a) * 0.3];
    return lock(root, [Math.cos(a), 0.1, Math.sin(a)], [0.2, 0.46], rand);
  }));
  vertexMesh(arm, [{ geo: limb(path, [0.4, 0.38, 0.34], { segs: 12, steps: 3, side: [0, 0.3, 1] }), gradient: [Y.furShade, Y.fur] }, ...locks], furLook, flash);
  const [hx, hy, hz] = [side * 0.52, -1.22, 0.5];
  const knuckles = [-1.5, -0.5, 0.5, 1.5].map((k) => ({ geo: new SphereGeometry(0.14, 9, 7), x: hx + k * 0.19, y: hy - 0.05, z: hz + 0.32, color: Y.skin }));
  vertexMesh(arm, [{ geo: new SphereGeometry(FIST, 14, 11), x: hx, y: hy, z: hz, sy: 0.86, gradient: [Y.skinDark, Y.skin] }, ...knuckles], { baseColor: Y.skin, roughness: 0.6, metalness: 0 }, flash);
  const claws = [-1.5, -0.5, 0.5, 1.5].map((k) => ({ geo: limb([[hx + k * 0.19, hy - 0.06, hz + 0.42], [hx + k * 0.2, hy - 0.14, hz + 0.62]], [0.065, 0.012], { segs: 5, steps: 1 }), color: Y.claw }));
  vertexMesh(arm, claws, iceLook, null).castShadow = false;
  return arm;
}
