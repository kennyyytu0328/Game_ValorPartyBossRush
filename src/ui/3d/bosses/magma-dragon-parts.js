// Magma Dragon (2-3), parts: a fat young dragon that sits like a dog. A round body with glowing belly plates, a big head with a
// blunt snout and a jaw that opens, swept horns, frilled cheeks, a row of back spines, a tail with a flame-shaped fin and two
// spread bat wings. Merge parts with vertex colours; it faces +z.
import { DoubleSide, Group, SphereGeometry } from '../vendor/three-slim.js';
import { addPart, mat } from '../model-parts.js';
import { batWingBones, batWingWeb, vertexMesh } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { pivotAt } from './sea-ruins-parts.js';

export const DRAGON = {
  scale: 0xff5b38, light: 0xff9a58, shade: 0xc02a34, deep: 0x7a1830, belly: 0xffd566, bellyDeep: 0xff9a2a, cheek: 0xffb08a, horn: 0xfff0c0, hornDark: 0xe09a3a, spine: 0xffb52e, mouth: 0x6a1024, tongue: 0xff7a90, tooth: 0xffffff, claw: 0xfff0d0, glow: 0xff5a10, iris: 0x38e0a0,
  webNear: 0xe0402a, webFar: 0xffc04a, webEdge: 0xc83020, bone: 0xc02a34, ember: 0xffa030,
};
const D = DRAGON;

const BODY = { y: 1.28, z: -0.2, rx: 1.02, ry: 1.12, rz: 0.92 };
const HEAD = { y: 3.02, z: 0.42, rx: 0.98, ry: 0.8, rz: 0.84 };
export const EYES = { x: 0.45, y: 3.14, z: 0.86, radius: 0.34 };
export const JAW = { at: [0, 2.58, 0.82], rest: 0.06, open: 0.2 };
export const TAIL = [0, 0.55, -0.9];
const SHOULDER = { x: 0.72, y: 1.72, z: 0.4 };
const PAW = [0.12, -1.5, 0.28];
export const WING = { x: 0.6, y: 2.05, z: -0.6, sweep: 0.3, lean: 0.05, scale: 0.78 };
// Wing outline in the wing plane (x outward, y up), scalloped between the finger tips.
const WING_SHAPE = {
  outline: [[0.1, -0.7], [0.9, -0.95], [1.45, -0.45], [2.1, -0.55], [2.25, 0.05], [2.9, 0.25], [2.5, 0.8], [2.85, 1.6], [1.3, 1.7], [0.55, 0.95], [0, 0]],
  armBones: [[0, 0, 0], [0.55, 0.95, -0.1], [1.3, 1.7, -0.2]],
  fingerTips: [[2.85, 1.6], [2.9, 0.25], [2.1, -0.55], [0.9, -0.95]],
};
const WEB = { edgeSteps: 3, curveSteps: 6, rings: 4, boneSpan: 0.6, billow: 0.28, edgeDarken: 0.3, cup: 0.8 };
const BONE_RADIUS = { arm: 0.15, finger: 0.07 };

const clamp01 = (n) => Math.min(1, Math.max(0, n));
// Rows of scales: light above, dark below.
const scalePaint = ({ x, y, z }) => mixHex(mixHex(D.shade, D.scale, clamp01(0.3 + y * 0.34)), D.light, 0.45 * clamp01(Math.sin(Math.atan2(x, z) * 13 + Math.floor(y * 6) * 1.57) * Math.sin(y * 37) * 1.6));

export function bodyParts() {
  const body = { geo: sculpt(new SphereGeometry(1, 26, 18), (v) => { const low = Math.max(0, -v.y); v.set(v.x * BODY.rx * (1 + low * 0.12), v.y * BODY.ry, v.z * BODY.rz * (1 + low * 0.14)); }), y: BODY.y, z: BODY.z, paint: scalePaint };
  const neck = { geo: limb([[0, 1.9, 0.0], [0, 2.5, 0.25]], [0.66, 0.62], { segs: 14, steps: 2 }), color: D.scale };
  const haunches = [-1, 1].flatMap((side) => [
    { geo: new SphereGeometry(1, 15, 10), x: side * 0.88, y: 0.66, z: -0.05, sx: 0.44, sy: 0.6, sz: 0.66, paint: scalePaint }, { geo: new SphereGeometry(1, 12, 8), x: side * 1.0, y: 0.2, z: 0.62, sx: 0.32, sy: 0.21, sz: 0.46, gradient: [D.shade, D.scale] },
  ]);
  return [body, neck, ...haunches];
}

export function headParts() {
  const blush = ({ x, y, z }) => (z > 0.4 ? Math.exp(-((Math.abs(x) - 0.76) ** 2 + (y - 2.8) ** 2) / 0.02) * 0.85 : 0);
  const skull = { geo: sculpt(new SphereGeometry(1, 28, 20), (v) => { v.set(v.x * HEAD.rx * (1 - Math.max(0, -v.y) * 0.14), v.y * HEAD.ry, v.z * HEAD.rz); }), y: HEAD.y, z: HEAD.z, paint: (p) => mixHex(scalePaint(p), D.cheek, blush(p)) };
  const snout = { geo: limb([[0, 2.86, 0.95], [0, 2.82, 1.35], [0, 2.78, 1.62]], [[0.5, 0.28], [0.44, 0.24], [0.26, 0.15]], { segs: 14, steps: 3 }), gradient: [D.scale, D.light] };
  const nostrils = [-1, 1].map((side) => ({ geo: new SphereGeometry(0.075, 8, 6), x: side * 0.17, y: 2.98, z: 1.62, sy: 0.7, color: D.deep }));
  const brows = [-1, 1].map((side) => ({ geo: limb([[side * 0.12, 3.36, 1.12], [side * 0.5, 3.56, 1.02], [side * 0.95, 3.58, 0.6]], [[0.08, 0.1], [0.13, 0.13], [0.03, 0.04]], { segs: 7, steps: 2, side: [0, 1, 0] }), color: D.shade }));
  const frills = [-1, 1].flatMap((side) => [[2.95, 0.62, 0.3], [2.66, 0.5, 0.36]].map(([y, long, z]) => ({ geo: limb([[side * 0.84, y, z], [side * (0.84 + long * 0.6), y + 0.06, z - 0.18], [side * (0.86 + long), y + 0.22, z - 0.36]], [[0.15, 0.06], [0.13, 0.05], [0.015, 0.015]], { segs: 7, steps: 2, side: [0, 1, 0] }), gradient: [D.scale, D.spine] })));
  return [skull, snout, ...nostrils, ...brows, ...frills];
}

// Pale and hard: horns, spines, the fangs of the upper jaw, claws of the hind feet.
export function hornParts() {
  const horns = [-1, 1].map((side) => ({ geo: limb([[side * 0.48, 3.62, 0.2], [side * 0.78, 4.0, -0.1], [side * 0.84, 4.3, -0.42], [side * 0.72, 4.5, -0.66]], [0.2, 0.17, 0.11, 0.015], { segs: 9, steps: 3, side: [0, 0, 1] }), paint: ({ y }) => mixHex(mixHex(D.hornDark, D.horn, clamp01((y - 3.6) * 1.8)), D.hornDark, Math.sin(y * 24) > 0.55 ? 0.35 : 0) }));
  const spines = [[3.86, 0.2, 0.34], [3.62, -0.28, 0.4], [2.95, -0.42, 0.38], [2.4, -0.72, 0.42], [1.8, -1.0, 0.44], [1.2, -1.12, 0.38]].map(([y, z, tall], i) => ({ geo: limb([[0, y - 0.12, z + 0.06], [0, y + tall * 0.35, z - tall * 0.3], [0, y + tall * 0.55, z - tall * 0.95]], [[0.05, 0.2], [0.05, 0.14], [0.012, 0.012]], { segs: 7, steps: 2 }), gradient: [D.bellyDeep, i % 2 ? D.spine : D.belly] }));
  const fangs = [-1, 1].flatMap((side) => [[0.3, 1.3, 0.2], [0.16, 1.5, 0.13]].map(([x, z, long]) => ({ geo: limb([[side * x, 2.68, z], [side * x, 2.66 - long, z + 0.02]], [0.06, 0.01], { segs: 6, steps: 1 }), color: D.tooth })));
  const claws = [-1, 1].flatMap((side) => [-1, 0, 1].map((k) => ({ geo: limb([[side * 1.0 + k * 0.17, 0.14, 0.98 - Math.abs(k) * 0.06], [side * 1.0 + k * 0.18, 0.06, 1.18 - Math.abs(k) * 0.06]], [0.07, 0.012], { segs: 6, steps: 1 }), color: D.claw })));
  return [...horns, ...spines, ...fangs, ...claws];
}

// Glowing belly plates from the throat down.
export const bellyParts = () => Array.from({ length: 6 }, (_, i) => {
  const y = 0.52 + i * 0.3;
  const v = Math.min(0.96, Math.abs(y - BODY.y) / BODY.ry);
  const out = BODY.rz * Math.sqrt(1 - v * v) * (y < BODY.y ? 1 + v * 0.14 : 1);
  return { geo: new SphereGeometry(1, 16, 8), y, z: BODY.z + out - 0.08 + (i > 4 ? 0.1 : 0), sx: 0.56 - Math.abs(i - 1.8) * 0.055, sy: 0.18, sz: 0.2, rx: (BODY.y - y) * 0.5, color: mixHex(D.bellyDeep, D.belly, i % 2 ? 1 : 0.7) };
});

// The lower jaw hangs from a hinge at the back of the mouth.
export function buildJaw(body, looks, flash) {
  const jaw = pivotAt(body, JAW.at);
  vertexMesh(jaw, [
    { geo: limb([[0, -0.02, 0.05], [0, -0.03, 0.42], [0, 0.0, 0.66]], [[0.4, 0.13], [0.36, 0.12], [0.2, 0.09]], { segs: 12, steps: 2 }), gradient: [D.shade, D.scale] }, { geo: limb([[0, 0.075, 0.05], [0, 0.07, 0.4], [0, 0.07, 0.6]], [[0.33, 0.05], [0.29, 0.05], [0.13, 0.04]], { segs: 10, steps: 2 }), color: D.mouth }, { geo: limb([[0, 0.11, 0.1], [0, 0.13, 0.4], [0, 0.11, 0.55]], [[0.16, 0.05], [0.15, 0.05], [0.06, 0.03]], { segs: 8, steps: 2 }), color: D.tongue },
    ...[-1, 1].map((side) => ({ geo: limb([[side * 0.27, 0.05, 0.5], [side * 0.27, 0.24, 0.52]], [0.055, 0.01], { segs: 6, steps: 1 }), color: D.tooth })),
  ], looks.soft, flash);
  return jaw;
}

export function buildTail(body, looks, flash) {
  const tail = pivotAt(body, TAIL);
  const path = [[0, 0, 0.1], [0.35, -0.22, -0.55], [1.05, -0.28, -0.85], [1.7, -0.02, -0.7], [1.95, 0.45, -0.5]];
  vertexMesh(tail, [{ geo: limb(path, [0.42, 0.32, 0.22, 0.14, 0.08], { segs: 11, steps: 4 }), paint: ({ y }) => mixHex(D.shade, D.scale, clamp01(0.6 + y)) }], looks.scale, flash);
  const fin = [[0, 1], [-0.22, 0.72], [0.22, 0.78]].map(([dx, tall]) => ({ geo: limb([[1.93, 0.36, -0.52], [1.98 + dx, 0.36 + tall * 0.5, -0.46], [2.0 + dx * 1.5, 0.36 + tall, -0.4]], [[0.09, 0.05], [0.2, 0.05], [0.012, 0.012]], { segs: 7, steps: 2, side: [1, 0, 0] }), gradient: [D.bellyDeep, D.belly] }));
  vertexMesh(tail, fin, looks.glow, null).castShadow = false;
  return tail;
}

export function buildArm(body, flash, side, looks) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const [hx, hy, hz] = [side * PAW[0], PAW[1], PAW[2]];
  vertexMesh(arm, [
    { geo: limb([[-side * 0.1, 0.05, -0.1], [side * 0.14, -0.6, 0.02], [side * 0.1, -1.15, 0.1], [hx, hy, hz - 0.08]], [0.36, 0.29, 0.21, 0.24], { segs: 12, steps: 3 }), paint: ({ y }) => mixHex(D.scale, D.shade, clamp01(-y - 0.4) * 0.7) }, { geo: new SphereGeometry(1, 13, 9), x: hx, y: hy, z: hz, sx: 0.31, sy: 0.2, sz: 0.4, color: D.scale },
  ], looks.scale, flash);
  vertexMesh(arm, [-1, 0, 1].map((k) => ({ geo: limb([[hx + k * 0.17, hy - 0.03, hz + 0.3 - Math.abs(k) * 0.05], [hx + k * 0.18, hy - 0.12, hz + 0.52 - Math.abs(k) * 0.05]], [0.075, 0.012], { segs: 6, steps: 1 }), color: D.claw })), looks.pale, null).castShadow = false;
  return arm;
}

function webMaterial() {
  const material = mat(0xffffff, { roughness: 0.65, metalness: 0, flat: false, emissive: D.webNear, emissiveIntensity: 0.25, side: DoubleSide });
  material.vertexColors = true;
  material.userData.baseColor = D.webFar;
  return material;
}

// One bat wing. Its group is not an arm: `idle` flaps it, the battle loop never touches it.
export function buildWing(body, flash, side) {
  const wing = pivotAt(body, [side * WING.x, WING.y, WING.z]);
  wing.rotation.set(WING.lean, side * WING.sweep, 0);
  const frame = new Group();
  frame.scale.setScalar(WING.scale);
  wing.add(frame);
  addPart(frame, batWingWeb(side, WING_SHAPE, WEB, { near: D.webNear, far: D.webFar, edge: D.webEdge }), webMaterial(), 0, 0, 0, 0, 0, 0, flash).castShadow = false;
  const bones = batWingBones(side, WING_SHAPE, { bone: D.bone, claw: D.claw, armRadius: BONE_RADIUS.arm, fingerRadius: BONE_RADIUS.finger, cup: WEB.cup });
  vertexMesh(frame, bones, { baseColor: D.bone, flat: false, roughness: 0.6 }, flash).castShadow = false;
  return wing;
}
