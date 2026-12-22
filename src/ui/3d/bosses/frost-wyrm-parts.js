// Frost Wyrm (3-3), parts: a chubby young ice dragon without wings. A fat coil lies on the ice, a short thick neck rises out of
// it to a big round head with a crystal crest, ear fins, a blunt snout and long whiskers; two stubby forelegs rest on
// the coil, and ice fins run down its back. Merge parts with vertex colours; it faces +z.
import { SphereGeometry } from '../vendor/three-slim.js';
import { vertexMesh } from '../model-kit.js';
import { fan, limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { TAU } from '../constants.js';
import { pivotAt } from './sea-ruins-parts.js';

export const WYRM = {
  back: 0x3a86ea, coat: 0x5cb8ff, light: 0x8fd4ff, belly: 0xf2fbff, bellyShade: 0xb4dcf4, ice: 0xd8f8ff, iceDeep: 0x74c8f8, iceGlow: 0x38b0f0, mouth: 0x2a2f6e, tongue: 0xff8fa8, tooth: 0xffffff, cheek: 0xff9ec0, claw: 0xf4fcff, iris: 0xffc23a, whisker: 0xc8f0ff,
};
const W = WYRM;

const COIL = { turns: 1.25, start: Math.PI, from: 1.62, to: 0.72, points: 14 }; // from the tail tip on its right to under the neck
const NECK = [[0.1, 0.75, -0.75], [0.0, 1.35, -0.62], [0, 1.95, -0.3], [0, 2.45, 0.02]];
const NECK_RADII = [0.72, 0.64, 0.52, 0.46];
export const HEAD_PIVOT = [0, 3.0, 0.35];
const HEAD = { rx: 0.96, ry: 0.8, rz: 0.84 };
export const EYES = { x: 0.45, y: 0.1, z: 0.46, radius: 0.34 }; // in the head's frame
const JAW = { y: -0.34, z: 0.3 };
export const SHOULDER = { x: 0.52, y: 1.6, z: 0.0 };
export const PAW = [0.24, -0.2, 1.02]; // on top of the coil

const clamp01 = (n) => Math.min(1, Math.max(0, n));

// Centre and thickness of the coil at u (0 the tail tip, 1 where it goes over into the neck).
function coilAt(u) {
  const a = COIL.start + u * COIL.turns * TAU;
  const radius = COIL.from + (COIL.to - COIL.from) * u;
  const thick = 0.1 + 0.56 * Math.sin(Math.min(1, u * 1.35) * Math.PI * 0.5);
  return { at: [Math.cos(a) * radius, thick * 0.92 + u * 0.12, Math.sin(a) * radius * 0.95 - 0.1], out: [Math.cos(a), Math.sin(a)], thick };
}

export function scaleParts() {
  const spots = Array.from({ length: COIL.points }, (_, i) => coilAt(i / (COIL.points - 1)));
  const coil = { geo: limb(spots.map((s) => s.at), spots.map((s) => s.thick), { segs: 15, steps: 3, side: [0, 1, 0] }), paint: ({ y }) => (y < 0.22 ? mixHex(W.bellyShade, W.coat, clamp01(y * 3)) : mixHex(W.coat, W.back, clamp01((y - 0.5) * 0.9))) };
  const neck = { geo: limb(NECK, NECK_RADII, { segs: 18, steps: 4 }), paint: ({ y, z }) => mixHex(W.back, W.coat, clamp01(z * 0.9 + 0.8 - (y - 1) * 0.1)) };
  return [coil, neck];
}

export function bellyParts() {
  return Array.from({ length: 6 }, (_, i) => {
    const u = i / 5;
    return { geo: new SphereGeometry(1, 14, 8), y: 0.98 + u * 1.28, z: 0.0 + u * 0.32 - (1 - u) * 0.02, sx: 0.45 - u * 0.08, sy: 0.17, sz: 0.17, rx: -0.45, color: i % 2 ? W.belly : W.bellyShade };
  });
}

const cone = (from, to, r, side = [0.3, 0, 1]) => ({ geo: limb([from, from.map((v, i) => v + (to[i] - v) * 0.5), to], [[r, r * 0.45], [r * 0.7, r * 0.35], [0.012, 0.012]], { segs: 6, steps: 1, side }), gradient: [W.iceDeep, W.ice] });

// Where a fin of ice stands on the ridge of the coil. The two places where a paw rests stay free.
const PAW_ROOM = 0.45;
export function coilFins() {
  const fins = Array.from({ length: 9 }, (_, i) => {
    const u = 0.16 + i * 0.085;
    const { at: [x, y, z], out, thick } = coilAt(u);
    const height = 0.22 + thick * 0.55;
    return { from: [x + out[0] * thick * 0.25, y + thick * 0.85, z + out[1] * thick * 0.25], to: [x + out[0] * (thick * 0.4 + 0.12), y + thick * 0.85 + height, z + out[1] * (thick * 0.4 + 0.12)], side: [-out[1], 0, out[0]] };
  });
  const nearPaw = ([x, , z]) => Math.hypot(Math.abs(x) - SHOULDER.x - PAW[0], z - SHOULDER.z - PAW[2]) < PAW_ROOM;
  return fins.filter(({ from, to }) => !nearPaw(from) && !nearPaw(to));
}

// Fins of ice along the ridge of the coil and up the back of the neck.
export function finParts() {
  const coil = coilFins().map(({ from, to, side }) => cone(from, to, 0.17, side));
  const neck = [[1.15, -1.22], [1.55, -1.02], [1.95, -0.76], [2.32, -0.42]].map(([y, z]) => cone([0, y, z + 0.1], [0, y + 0.3, z - 0.42], 0.2, [0, 1, 0.6]));
  return [...coil, ...neck];
}

// The head in its own frame: a round skull that runs out into a blunt pale snout, blush, brow ridges and small horns.
export function headParts() {
  const blush = ({ x, y, z }) => (z > 0.2 ? Math.exp(-((Math.abs(x) - 0.74) ** 2 + (y + 0.22) ** 2) / 0.018) * 0.8 : 0);
  const skull = {
    geo: sculpt(new SphereGeometry(1, 30, 20), (v) => {
      const snout = Math.max(0, v.z) ** 3 * Math.exp(-((v.y + 0.32) ** 2) / 0.13) * Math.exp(-(v.x ** 2) / 0.22);
      v.set(v.x * HEAD.rx * (1 - snout * 0.05), v.y * HEAD.ry, v.z * HEAD.rz + snout * 0.42);
    }),
    paint: (p) => mixHex(mixHex(mixHex(W.coat, W.back, clamp01(p.y * 1.3)), W.belly, clamp01((-0.08 - p.y) * 5) * clamp01(p.z * 3)), W.cheek, blush(p)),
  };
  const brows = [-1, 1].map((side) => ({ geo: limb([[side * 0.12, 0.32, 0.8], [side * 0.5, 0.52, 0.7], [side * 0.88, 0.56, 0.4]], [[0.06, 0.06], [0.1, 0.08], [0.03, 0.03]], { segs: 7, steps: 2, side: [0, 1, 0] }), color: W.back }));
  const nostrils = [-1, 1].map((side) => ({ geo: new SphereGeometry(0.05, 7, 5), x: side * 0.14, y: -0.12, z: 1.17, color: W.back }));
  const fangs = [-1, 1].map((side) => ({ geo: limb([[side * 0.26, -0.38, 1.0], [side * 0.26, -0.55, 1.02]], [0.06, 0.012], { segs: 6, steps: 1 }), color: W.tooth }));
  return [skull, ...brows, ...nostrils, ...fangs];
}

export function crestParts() {
  const crest = [-2, -1, 0, 1, 2].map((i) => cone([i * 0.2, 0.68 - Math.abs(i) * 0.06, -0.08 - Math.abs(i) * 0.05], [i * 0.36, 1.42 - Math.abs(i) * 0.22, -0.5], 0.17, [1, 0, 0]));
  const horns = [-1, 1].map((side) => ({ geo: limb([[side * 0.62, 0.5, -0.1], [side * 0.92, 0.78, -0.32], [side * 0.98, 1.08, -0.62]], [0.14, 0.11, 0.02], { segs: 7, steps: 2, side: [0, 0, 1] }), gradient: [W.iceDeep, W.ice] }));
  return [...crest, ...horns];
}

export function earParts() {
  return [-1, 1].map((side) => ({
    geo: fan({ sweep: 1.7, radiusAt: (u) => 0.72 + 0.09 * Math.cos(u * 13), liftAt: (_u, out) => -0.2 * out * out, segs: 14, rows: 4 }), x: side * 0.82, y: 0.0, z: -0.12, rz: -side * 1.45, ry: side * 0.35, paint: ({ x }) => mixHex(W.coat, W.ice, clamp01((Math.abs(x) - 0.9) * 2)),
  }));
}

export function buildJaw(head, look) {
  const jaw = pivotAt(head, [0, JAW.y, JAW.z]);
  const chin = { geo: limb([[0, -0.06, 0.0], [0, -0.12, 0.38], [0, -0.08, 0.7]], [[0.5, 0.18], [0.42, 0.13], [0.2, 0.07]], { segs: 12, steps: 3 }), paint: ({ y }) => mixHex(W.bellyShade, W.belly, clamp01((y + 0.3) * 4)) };
  const inside = { geo: new SphereGeometry(1, 12, 6), y: 0.02, z: 0.42, sx: 0.34, sy: 0.05, sz: 0.3, color: W.mouth };
  const tongue = { geo: new SphereGeometry(1, 10, 6), y: 0.05, z: 0.46, sx: 0.16, sy: 0.045, sz: 0.22, color: W.tongue };
  vertexMesh(jaw, [chin, inside, tongue], look, null).castShadow = false;
  return jaw;
}

// Long drifting whiskers; each side is its own group with its origin at the snout, so it can sway.
export function buildWhiskers(head, look) {
  return [-1, 1].map((side) => {
    const group = pivotAt(head, [side * 0.3, -0.18, 0.95]);
    vertexMesh(group, [{ geo: limb([[0, 0, 0], [side * 0.6, 0.12, 0.05], [side * 1.15, -0.12, -0.25], [side * 1.55, 0.05, -0.65]], [0.05, 0.045, 0.035, 0.01], { segs: 6, steps: 4, side: [0, 1, 0] }), color: W.whisker }], look, null).castShadow = false;
    return { group, side };
  });
}

export function buildForeleg(body, flash, side, look) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const [px, py, pz] = [side * PAW[0], PAW[1], PAW[2]];
  const toes = [-1, 0, 1].flatMap((k) => [
    { geo: new SphereGeometry(0.12, 9, 7), x: px + k * 0.15, y: py - 0.03, z: pz + 0.18, color: W.light }, { geo: limb([[px + k * 0.15, py - 0.04, pz + 0.27], [px + k * 0.16, py - 0.09, pz + 0.42]], [0.055, 0.012], { segs: 5, steps: 1 }), color: W.claw },
  ]);
  vertexMesh(arm, [
    { geo: limb([[0, 0, 0], [side * 0.28, -0.06, 0.5], [px, py, pz]], [0.27, 0.23, 0.2], { segs: 11, steps: 3, side: [0, 0.4, 1] }), gradient: [W.coat, W.back] }, { geo: new SphereGeometry(0.25, 13, 9), x: px, y: py, z: pz, sy: 0.75, color: W.coat }, ...toes,
  ], look, flash);
  return arm;
}
