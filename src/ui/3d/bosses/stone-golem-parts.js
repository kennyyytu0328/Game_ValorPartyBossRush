// Stone Golem (1-1), parts: a chubby giant of round, mossy boulders. A big head on a round body, a cap of moss with flowers
// and a sapling, a shawl of moss, vines in the joints, one huge arm and one small one. Merge parts with vertex colours; it faces +z.
import { BoxGeometry, IcosahedronGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { jitter, vertexMesh } from '../model-kit.js';
import { limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { TAU } from '../constants.js';
import { pivotAt } from './sea-ruins-parts.js';

export const GOLEM = {
  stone: 0xc2c4b4, light: 0xe6e4d2, shade: 0x7d8478, deep: 0x4c544e, mouth: 0x2a2c26, moss: 0x8ed043, mossDark: 0x4f9a2c, leaf: 0xa9e25a, vine: 0x5fa833, bark: 0x9a6a3c, amber: 0xffc93a, glow: 0xff9d00, iris: 0xffb52a, petals: [0xffffff, 0xff9cc4, 0xffe066],
};
const G = GOLEM;

const BODY = { y: 1.32, z: 0, rx: 1.26, ry: 1.0, rz: 1.02 };
const HEAD = { y: 2.72, z: 0.22, rx: 1.2, ry: 0.92, rz: 0.96 };
export const EYES = { x: 0.46, y: 2.76, z: 0.98, radius: 0.34 };
export const CRYSTAL = { y: 1.5, z: 1.08, size: 0.3 };
export const ARMS = {
  big: { side: -1, at: [-1.5, 1.98, 0.0], stones: [[0, 0, 0, 0.66], [-0.2, -0.62, 0.12, 0.5]], fist: [-0.22, -1.18, 0.34, 0.74], knuckle: 0.3 },
  small: { side: 1, at: [1.3, 1.82, 0.16], stones: [[0, 0, 0, 0.42], [0.18, -0.42, 0.1, 0.31]], fist: [0.28, -0.84, 0.26, 0.42], knuckle: 0.17 },
};

const clamp01 = (n) => Math.min(1, Math.max(0, n));
// Pale on top, dark below, with patches of moss where rain would sit.
const stonePaint = (foot, tall) => ({ x, y, z }) => {
  const patch = clamp01(Math.sin(x * 2.9 + z * 1.7) * Math.sin(z * 2.3 - y * 1.9) * 3 - 1.4);
  return mixHex(mixHex(G.shade, G.light, clamp01((y - foot) / tall)), G.moss, patch * 0.75);
};

function boulder(x, y, z, [sx, sy, sz], seed, detail = 2, rough = 0.05) {
  return { geo: jitter(new IcosahedronGeometry(1, detail), rough, seed), x, y, z, sx, sy, sz, paint: stonePaint(y - sy, sy * 1.7) };
}

export function bodyParts() {
  const belly = boulder(0, BODY.y, BODY.z, [BODY.rx, BODY.ry, BODY.rz], 11, 3, 0.03);
  const plates = [[-0.72, 0.95, 0.62, 0.42], [0.74, 1.0, 0.6, 0.4], [0.62, 1.74, 0.6, 0.36], [-0.6, 1.8, 0.58, 0.38], [0, 0.72, 0.8, 0.42]].map(([x, y, z, r], i) => boulder(x, y, z, [r, r * 0.8, r * 0.75], 13 + i));
  const legs = [-1, 1].flatMap((side) => [boulder(side * 0.62, 0.42, 0.06, [0.5, 0.44, 0.54], 21 + side), ...[-1, 0, 1].map((k) => boulder(side * 0.62 + k * 0.28, 0.16, 0.56 - Math.abs(k) * 0.07, [0.17, 0.15, 0.2], 25 + k, 1))]);
  return [belly, ...plates, ...legs];
}

export function headParts() {
  const brows = [-1, 1].map((side) => ({ geo: limb([[side * 0.06, 2.98, 1.24], [side * 0.48, 3.16, 1.16], [side * 0.98, 3.2, 0.78]], [[0.14, 0.16], [0.18, 0.17], [0.09, 0.09]], { segs: 7, steps: 2, side: [0, 1, 0] }), color: G.shade }));
  const jaw = boulder(0, 2.2, 0.62, [0.84, 0.3, 0.6], 34);
  const cheeks = [-1, 1].map((side) => boulder(side * 0.98, 2.5, 0.42, [0.32, 0.36, 0.42], 36 + side));
  const nose = boulder(0, 2.6, 1.2, [0.17, 0.14, 0.16], 39, 1);
  return [boulder(0, HEAD.y, HEAD.z, [HEAD.rx, HEAD.ry, HEAD.rz], 31, 3, 0.03), jaw, ...cheeks, nose, ...brows];
}

// The dark of the mouth and the two blunt teeth that stand up out of the under-bite.
export function mouthParts() {
  const line = { geo: limb([[-0.5, 2.42, 1.0], [-0.2, 2.35, 1.2], [0.2, 2.35, 1.2], [0.5, 2.42, 1.0]], [[0.04, 0.05], [0.08, 0.06], [0.08, 0.06], [0.04, 0.05]], { segs: 7, steps: 2, side: [0, 1, 0] }), color: G.mouth };
  const teeth = [-0.26, 0.26].map((x) => ({ geo: new BoxGeometry(0.19, 0.22, 0.13), x, y: 2.42, z: 1.21, rz: x * 0.3, color: G.light }));
  return [line, ...teeth];
}

// A flower: five petals round a heart, lying on the moss at (x, y, z) and tipped towards the front.
function flower([x, y, z], size, tint) {
  const petals = Array.from({ length: 5 }, (_, i) => ({ geo: new SphereGeometry(1, 6, 4), x: x + Math.cos((i / 5) * TAU) * size * 0.8, y: y + Math.sin((i / 5) * TAU) * size * 0.35, z: z + Math.sin((i / 5) * TAU) * -size * 0.6, sx: size * 0.55, sy: size * 0.3, sz: size * 0.55, color: G.petals[tint] }));
  return [...petals, { geo: new SphereGeometry(size * 0.42, 6, 4), x, y: y + size * 0.12, z: z + 0.02, color: G.amber }];
}

export function mossParts() {
  const clump = (x, y, z, [sx, sy, sz], seed) => ({ geo: jitter(new SphereGeometry(1, 14, 8), 0.05, seed), x, y, z, sx, sy, sz, gradient: [G.mossDark, G.moss] });
  const cap = [clump(0, 3.4, 0.05, [0.98, 0.34, 0.84], 41), clump(-0.62, 3.28, 0.3, [0.48, 0.26, 0.42], 42), clump(0.56, 3.36, -0.2, [0.5, 0.3, 0.5], 43)];
  // The shawl hangs over the shoulders and down the back in drips.
  const shawl = [clump(0, 2.02, -0.42, [1.32, 0.34, 0.8], 44), clump(-0.95, 1.98, 0.3, [0.46, 0.22, 0.42], 45), clump(0.92, 1.98, 0.3, [0.44, 0.2, 0.42], 46)];
  const drips = [-0.95, -0.5, 0, 0.5, 0.95].map((x, i) => ({ geo: limb([[x, 2.0, -0.85 + Math.abs(x) * 0.25], [x, 1.55 - (i % 2) * 0.2, -1.05 + Math.abs(x) * 0.3], [x, 1.25 - (i % 2) * 0.3, -1.04 + Math.abs(x) * 0.3]], [0.2, 0.14, 0.02], { segs: 7, steps: 2 }), gradient: [G.mossDark, G.moss] }));
  const vines = [-1, 1].map((side) => ({ geo: limb([[side * 1.18, 1.75, 0.45], [side * 0.62, 1.2, 1.0], [side * -0.1, 0.92, 1.1], [side * -0.9, 1.02, 0.72]], [0.05, 0.065, 0.065, 0.03], { segs: 6, steps: 4, side: [0, 0, 1] }), color: side > 0 ? G.vine : G.mossDark }));
  const leaves = [[0.72, 1.27, 0.98, 0.7], [0.18, 0.99, 1.15, -0.5], [-0.42, 1.02, 1.12, 0.8], [-0.86, 1.42, 0.88, -0.6]].map(([x, y, z, turn]) => ({ geo: new SphereGeometry(1, 7, 5), x, y, z, rz: turn, sx: 0.17, sy: 0.09, sz: 0.05, color: G.leaf }));
  // A sapling that has taken root in the cap.
  const sapling = [{ geo: limb([[0.22, 3.55, 0.05], [0.26, 3.86, 0.06], [0.2, 4.14, 0.08]], [0.07, 0.05, 0.03], { segs: 6, steps: 2 }), color: G.bark }, ...[[-0.1, 4.16, 0.5], [0.5, 4.2, -0.5], [0.2, 4.28, 1.55]].map(([x, y, turn]) => ({ geo: new SphereGeometry(1, 9, 6), x, y, z: 0.08, rz: -turn, sx: turn > 1 ? 0.15 : 0.26, sy: 0.11, sz: 0.09, gradient: [G.moss, G.leaf] }))];
  const flowers = [...flower([-0.62, 3.56, 0.42], 0.17, 0), ...flower([-0.24, 3.72, 0.3], 0.13, 1), ...flower([0.68, 3.64, 0.12], 0.15, 2), ...flower([0.98, 2.2, 0.42], 0.13, 0), ...flower([-0.98, 2.22, 0.48], 0.12, 1)];
  return [...cap, ...shawl, ...drips, ...vines, ...leaves, ...sapling, ...flowers];
}

// Amber light in the cracks round the crystal.
export function crackParts() {
  const crack = (points, thick) => ({ geo: limb(points, points.map((_, i) => thick * (1 - i / points.length)), { segs: 5, steps: 1 }), color: G.amber });
  return [
    crack([[0.24, 1.62, 1.05], [0.46, 1.76, 0.97], [0.52, 1.98, 0.8]], 0.05), crack([[-0.24, 1.6, 1.05], [-0.5, 1.62, 0.98], [-0.62, 1.4, 0.95], [-0.88, 1.36, 0.76]], 0.05), crack([[0.18, 1.28, 1.1], [0.36, 1.08, 1.04], [0.62, 1.04, 0.94]], 0.045),
    { geo: new TorusGeometry(0.27, 0.05, 5, 10), y: CRYSTAL.y, z: CRYSTAL.z - 0.02, sy: 1.2, color: G.amber },
  ];
}

export function buildArm(body, flash, { side, at, stones, fist: [fx, fy, fz, r], knuckle }, looks) {
  const arm = pivotAt(body, at);
  const chain = stones.map(([x, y, z, size], i) => boulder(x, y, z, [size, size * 0.9, size], 51 + i * 3 + side));
  const fingers = [-1, 0, 1].map((k) => boulder(fx + k * knuckle * 1.35, fy - r * 0.16, fz + r * 0.72 - Math.abs(k) * r * 0.1, [knuckle * 0.8, knuckle, knuckle * 0.75], 61 + k + side, 1));
  const thumb = boulder(fx - side * r * 0.85, fy + r * 0.12, fz + r * 0.38, [knuckle * 0.7, knuckle * 0.85, knuckle * 0.75], 66 + side, 1);
  vertexMesh(arm, [...chain, boulder(fx, fy, fz, [r, r * 0.84, r * 0.92], 57 + side, 2, 0.04), ...fingers, thumb], looks.stone, flash);
  const [sx, sy, sz, size] = stones[0];
  const [ex, ey, ez, low] = stones[1];
  vertexMesh(arm, [
    { geo: jitter(new SphereGeometry(1, 12, 7), 0.05, 71 + side), x: sx, y: sy + size * 0.62, z: sz, sx: size * 0.86, sy: size * 0.36, sz: size * 0.84, gradient: [G.mossDark, G.moss] }, { geo: new TorusGeometry(low * 1.02, 0.055, 5, 14).rotateX(Math.PI / 2 + 0.25), x: ex, y: ey, z: ez, color: G.vine }, { geo: new TorusGeometry(low * 0.96, 0.05, 5, 14).rotateX(Math.PI / 2 - 0.3), x: ex, y: ey - 0.06, z: ez, color: G.mossDark },
    ...flower([sx + side * 0.1, sy + size * 0.95, sz + size * 0.3], size * 0.24, side < 0 ? 1 : 0),
  ], looks.moss, null).castShadow = false;
  return arm;
}
