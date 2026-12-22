// Lava Colossus (2-1), parts: a chubby furnace golem. A round body and head of overlapping basalt plates with the lava inside
// showing between them, a barred furnace in its belly, a dark visor, horned shoulder guards, chimneys on its back and fists
// as big as its feet. Merge parts with vertex colours; it faces +z.
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { vertexMesh } from '../model-kit.js';
import { limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { TAU } from '../constants.js';
import { pivotAt } from './sea-ruins-parts.js';

export const COLOSSUS = {
  stone: 0x9ca6be, light: 0xc9cfe0, shade: 0x5c6480, deep: 0x2a3150, visor: 0x1c1a2e, gold: 0xffc04a, horn: 0xffe2a0, hornDark: 0xe0903a, tooth: 0xfff4dc, lava: 0xff6a20, hot: 0xffc040, glow: 0xff4a10, iris: 0xffa51f, smoke: 0x6a6478,
};
const K = COLOSSUS;

const BODY = { y: 1.22, z: 0, rx: 1.08, ry: 0.94, rz: 0.92 };
const HEAD = { y: 2.52, z: 0.12, rx: 0.98, ry: 0.8, rz: 0.84 };
export const EYES = { x: 0.4, y: 2.52, z: 0.66, radius: 0.33 };
export const FURNACE = { y: 1.2, z: 0.93, radius: 0.46 };
const SHOULDER = { x: 1.28, y: 1.78, z: 0.05 };
const FIST = [0.22, -0.98, 0.34];
export const CHIMNEY = { x: 0.56, z: -0.78, top: 2.98 };

const clamp01 = (n) => Math.min(1, Math.max(0, n));
const stonePaint = ({ x, y, z }) => mixHex(mixHex(K.shade, K.stone, clamp01(0.3 + y * 0.3)), K.light, 0.4 * clamp01(Math.sin(x * 3.7 + z * 2.1) * Math.sin(y * 4.3 - z * 1.7) * 2));

// A plate: a band of an ellipsoid from polar angle `from` to `to` (0 is the top), a little larger than what it covers.
function plate(ball, from, to, grow, segs = 26) {
  const band = new SphereGeometry(1, segs, 3, 0, TAU, from * Math.PI, (to - from) * Math.PI);
  return { geo: band, x: 0, y: ball.y, z: ball.z, sx: ball.rx * grow, sy: ball.ry * grow, sz: ball.rz * grow, paint: stonePaint };
}
// Its thick lower edge, so that it does not look like paper.
function rim(ball, at, grow, thick, color) {
  const ring = Math.sin(at * Math.PI) * grow;
  return { geo: new TorusGeometry(1, thick, 6, 28).rotateX(Math.PI / 2), x: 0, y: ball.y + Math.cos(at * Math.PI) * ball.ry * grow, z: ball.z, sx: ball.rx * ring, sy: 1, sz: ball.rz * ring, color };
}

export function lavaParts() {
  const core = (ball) => ({ geo: new SphereGeometry(1, 22, 14), y: ball.y, z: ball.z, sx: ball.rx * 0.985, sy: ball.ry * 0.985, sz: ball.rz * 0.985, gradient: [K.lava, K.hot] });
  const mouth = { geo: new SphereGeometry(1, 16, 8), y: FURNACE.y, z: FURNACE.z - 0.04, sx: FURNACE.radius, sy: FURNACE.radius * 0.95, sz: 0.12, gradient: [K.hot, K.lava] };
  return [core(BODY), mouth];
}

export function bodyParts() {
  const bands = [[0.1, 0.36, 1.1], [0.4, 0.62, 1.12], [0.66, 0.96, 1.08]];
  const plates = bands.flatMap(([from, to, grow]) => [plate(BODY, from, to, grow), rim(BODY, to, grow, 0.045, K.shade)]);
  const legs = [-1, 1].flatMap((side) => [
    { geo: new CylinderGeometry(0.34, 0.42, 0.5, 12), x: side * 0.5, y: 0.42, z: 0.05, gradient: [K.shade, K.stone] }, { geo: new SphereGeometry(1, 14, 8), x: side * 0.55, y: 0.2, z: 0.25, sx: 0.44, sy: 0.24, sz: 0.56, paint: stonePaint },
    ...[-1, 0, 1].map((k) => ({ geo: new SphereGeometry(0.14, 8, 6), x: side * 0.55 + k * 0.24, y: 0.14, z: 0.74 - Math.abs(k) * 0.07, color: K.light })),
  ]);
  const pipes = [-1, 1].flatMap((side) => [{ geo: new CylinderGeometry(0.17, 0.21, 1.4, 10), x: side * CHIMNEY.x, y: CHIMNEY.top - 0.7, z: CHIMNEY.z, gradient: [K.deep, K.stone] }, { geo: new TorusGeometry(0.18, 0.055, 6, 14).rotateX(Math.PI / 2), x: side * CHIMNEY.x, y: CHIMNEY.top, z: CHIMNEY.z, color: K.light }]);
  return [...plates, ...legs, ...pipes];
}

export const visorPart = () => ({ geo: new SphereGeometry(1, 22, 14), y: HEAD.y, z: HEAD.z, sx: HEAD.rx, sy: HEAD.ry, sz: HEAD.rz, color: K.visor });

export function headParts() {
  const brows = [-1, 1].map((side) => ({ geo: limb([[side * 0.08, 2.76, 1.02], [side * 0.45, 2.92, 0.95], [side * 0.9, 3.0, 0.56]], [[0.09, 0.12], [0.13, 0.13], [0.05, 0.05]], { segs: 7, steps: 2, side: [0, 1, 0] }), color: K.light }));
  const ridge = { geo: limb([[0, 2.86, 0.92], [0, 3.32, 0.5], [0, 3.42, 0.0], [0, 3.1, -0.62]], [[0.1, 0.07], [0.13, 0.08], [0.13, 0.08], [0.08, 0.05]], { segs: 7, steps: 3 }), color: K.shade };
  // The back of the helmet closes the visor from ear to ear.
  const back = { geo: new SphereGeometry(1, 16, 3, 0, Math.PI, 0.34 * Math.PI, 0.36 * Math.PI).rotateY(Math.PI), y: HEAD.y, z: HEAD.z, sx: HEAD.rx * 1.06, sy: HEAD.ry * 1.06, sz: HEAD.rz * 1.06, paint: stonePaint };
  return [back, plate(HEAD, 0, 0.36, 1.07), rim(HEAD, 0.36, 1.07, 0.05, K.shade), plate(HEAD, 0.67, 1, 1.12), rim(HEAD, 0.67, 1.12, 0.06, K.light), ...brows, ridge];
}

// Gold trim: the ring and bars of the furnace, rivets on the plates, and the under-bite.
export function trimParts() {
  const ring = { geo: new TorusGeometry(FURNACE.radius, 0.085, 7, 24), y: FURNACE.y, z: FURNACE.z + 0.03, color: K.gold };
  const bars = [-0.24, 0, 0.24].map((x) => ({ geo: new BoxGeometry(0.075, Math.sqrt(FURNACE.radius ** 2 - x * x) * 1.95, 0.08), x, y: FURNACE.y, z: FURNACE.z + 0.08, color: K.deep }));
  const rivet = (ball, polar, turn, grow) => ({ geo: new SphereGeometry(0.06, 7, 5), x: Math.sin(polar * Math.PI) * Math.sin(turn) * ball.rx * grow, y: ball.y + Math.cos(polar * Math.PI) * ball.ry * grow, z: ball.z + Math.sin(polar * Math.PI) * Math.cos(turn) * ball.rz * grow, color: K.gold });
  const rivets = [-1, 1].flatMap((side) => [0.75, 1.25, 1.75].map((turn) => rivet(BODY, 0.5, side * turn, 1.13))).concat([-1.1, -0.55, 0.55, 1.1].map((turn) => rivet(HEAD, 0.27, turn, 1.08)));
  const teeth = [-0.36, -0.13, 0.13, 0.36].map((x, i) => ({ geo: limb([[x, 2.1, 0.98 - Math.abs(x) * 0.18], [x, 2.32, 1.0 - Math.abs(x) * 0.18]], [0.09, i % 3 ? 0.05 : 0.015], { segs: 7, steps: 1 }), color: K.tooth }));
  return [ring, ...bars, ...rivets, ...teeth];
}

export function buildArm(body, flash, side, looks) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const [hx, hy, hz] = [side * FIST[0], FIST[1], FIST[2]];
  const guard = [0, 1].map((i) => ({ geo: new SphereGeometry(1, 16, 5, 0, TAU, 0, Math.PI * 0.52), x: side * i * 0.06, y: 0.08 - i * 0.17, sx: 0.44 + i * 0.08, sy: 0.38, sz: 0.46 + i * 0.07, rz: -side * 0.35, paint: ({ y }) => mixHex(K.shade, i ? K.stone : K.light, clamp01(0.4 + y * 2)) }));
  vertexMesh(arm, [
    ...guard, { geo: limb([[0, -0.05, 0], [side * 0.16, -0.5, 0.1], [hx, hy + 0.2, hz - 0.06]], [0.24, 0.2, 0.24], { segs: 10, steps: 2, side: [0, 0.3, 1] }), gradient: [K.shade, K.stone] }, { geo: new SphereGeometry(1, 14, 10), x: hx, y: hy, z: hz, sx: 0.42, sy: 0.4, sz: 0.44, paint: ({ y }) => mixHex(K.shade, K.stone, clamp01((y + 1.3) * 1.6)) },
    ...[-1, 0, 1].map((k) => ({ geo: new BoxGeometry(0.21, 0.24, 0.2), x: hx + k * 0.23, y: hy - 0.05, z: hz + 0.36 - Math.abs(k) * 0.05, rx: 0.2, color: K.light })),
  ], looks.stone, flash);
  vertexMesh(arm, [
    { geo: limb([[side * 0.26, 0.28, 0], [side * 0.56, 0.52, 0], [side * 0.62, 0.92, 0.04]], [0.16, 0.13, 0.015], { segs: 8, steps: 3, side: [0, 0, 1] }), gradient: [K.hornDark, K.horn] }, { geo: new TorusGeometry(0.34, 0.06, 6, 16).rotateX(Math.PI / 2), x: hx * 0.9, y: hy + 0.36, z: hz - 0.1, color: K.gold },
  ], looks.trim, null).castShadow = false;
  vertexMesh(arm, [{ geo: new SphereGeometry(1, 12, 8), x: hx, y: hy + 0.04, z: hz, sx: 0.44, sy: 0.07, sz: 0.46, color: K.lava }, { geo: new SphereGeometry(0.27, 10, 7), x: side * 0.17, y: -0.48, z: 0.1, sy: 0.4, color: K.lava }], looks.lava, null).castShadow = false;
  return arm;
}
