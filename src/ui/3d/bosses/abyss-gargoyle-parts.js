// Abyss Gargoyle (4-1), parts: a pudgy stone imp. A round body with belly plates, a big head with bat ears, curled horns and a
// blunt muzzle, stubby feet, heavy stone fists, small bat wings and violet light in its cracks. Merge parts with vertex
// colours; it faces +z.
import { DoubleSide, Group, OctahedronGeometry, SphereGeometry } from '../vendor/three-slim.js';
import { addPart, mat } from '../model-parts.js';
import { batWingBones, batWingWeb, vertexMesh } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { pivotAt } from './sea-ruins-parts.js';

export const GARGOYLE = {
  stone: 0xb4a6e6, shade: 0x6a58a8, deep: 0x3e2f72, belly: 0xe2d8fa, moss: 0x8fa8d8, cheek: 0xff8ad0, mouth: 0x2a1a50, tooth: 0xffffff, claw: 0xf4ecff, horn: 0x4a3a80, hornTip: 0xcdbff0, ear: 0xe07ad8, glow: 0xff5cf0, glowDeep: 0xc026d3, iris: 0xffc93a,
  webNear: 0x6a2aa0, webFar: 0xd45ae0, webEdge: 0x7a30a8, bone: 0x5a489a,
};
const G = GARGOYLE;

const BODY = { y: 1.2, z: -0.05, rx: 1.12, ry: 1.0, rz: 0.96 };
const HEAD = { y: 2.62, z: 0.25, rx: 1.06, ry: 0.86, rz: 0.86 };
export const EYES = { x: 0.43, y: 2.68, z: 0.8, radius: 0.34 };
export const GEM = { at: [0, 1.62, 0.92], size: 0.2 };
const SHOULDER = { x: 1.0, y: 1.72, z: 0.16 };
const FIST = [0.42, -0.86, 0.5];
export const WING = { x: 0.55, y: 2.0, z: -0.62, sweep: 0.42, lean: 0.12, scale: 0.72 };
// Wing outline in the wing plane (x outward, y up), scalloped between the finger tips.
const WING_SHAPE = {
  outline: [[0.2, -0.8], [0.95, -1.2], [1.55, -0.7], [2.15, -0.9], [2.3, -0.35], [2.95, -0.2], [2.55, 0.35], [3.05, 1.0], [1.55, 1.75], [0.7, 1.0], [0, 0]],
  armBones: [[0, 0, 0], [0.7, 1.0, -0.1], [1.55, 1.75, -0.2]],
  fingerTips: [[3.05, 1.0], [2.95, -0.2], [2.15, -0.9], [0.95, -1.2]],
};
const WEB = { edgeSteps: 3, curveSteps: 6, rings: 4, boneSpan: 0.6, billow: 0.28, edgeDarken: 0.35, cup: 0.9 };
const BONE_RADIUS = { arm: 0.17, finger: 0.08 };

const clamp01 = (n) => Math.min(1, Math.max(0, n));
// Weathered stone: light from above, dark below, with cloudy patches.
const stonePaint = ({ x, y, z }) => mixHex(mixHex(G.shade, G.stone, clamp01(0.25 + y * 0.32)), G.moss, 0.3 * clamp01(Math.sin(x * 4.1 + z * 2.3) * Math.sin(y * 3.7 + z * 1.9) * 2));

export function bodyParts() {
  const body = { geo: sculpt(new SphereGeometry(1, 26, 18), (v) => { const low = Math.max(0, -v.y); v.set(v.x * BODY.rx * (1 + low * 0.1), v.y * BODY.ry, v.z * BODY.rz * (1 + low * 0.12)); }), y: BODY.y, z: BODY.z, paint: stonePaint };
  const thighs = [-1, 1].map((side) => ({ geo: new SphereGeometry(1, 14, 10), x: side * 0.78, y: 0.62, z: 0.3, sx: 0.5, sy: 0.54, sz: 0.58, paint: stonePaint }));
  const feet = [-1, 1].flatMap((side) => [
    { geo: new SphereGeometry(1, 12, 8), x: side * 0.76, y: 0.2, z: 0.62, sx: 0.36, sy: 0.22, sz: 0.46, gradient: [G.shade, G.stone] }, ...[-1, 0, 1].map((k) => ({ geo: new SphereGeometry(0.14, 9, 7), x: side * 0.76 + k * 0.22, y: 0.15, z: 1.0 - Math.abs(k) * 0.08, color: G.stone })),
  ]);
  const tail = { geo: limb([[0, 0.5, -0.85], [0.35, 0.28, -1.4], [0.95, 0.3, -1.65], [1.35, 0.62, -1.6]], [0.3, 0.2, 0.13, 0.08], { segs: 9, steps: 3 }), gradient: [G.shade, G.stone] };
  const barb = { geo: limb([[1.25, 0.55, -1.6], [1.45, 0.78, -1.58], [1.6, 1.1, -1.55]], [[0.1, 0.05], [0.26, 0.06], [0.01, 0.01]], { segs: 6, steps: 2, side: [1, -0.5, 0] }), color: G.horn };
  return [body, ...thighs, ...feet, tail, barb];
}

export function headParts() {
  const blush = ({ x, y, z }) => (z > 0.4 ? Math.exp(-((Math.abs(x) - 0.78) ** 2 + (y - 2.36) ** 2) / 0.02) * 0.8 : 0);
  const skull = { geo: sculpt(new SphereGeometry(1, 28, 20), (v) => { const low = Math.max(0, -v.y); v.set(v.x * HEAD.rx * (1 - low * 0.12), v.y * HEAD.ry, v.z * HEAD.rz); }), y: HEAD.y, z: HEAD.z, paint: (p) => mixHex(stonePaint(p), G.cheek, blush(p)) };
  const muzzle = { geo: new SphereGeometry(1, 16, 11), y: 2.27, z: 0.98, sx: 0.46, sy: 0.25, sz: 0.27, gradient: [G.stone, G.belly] };
  const nose = { geo: new SphereGeometry(1, 10, 7), y: 2.43, z: 1.2, sx: 0.14, sy: 0.09, sz: 0.09, color: G.deep };
  const brows = [-1, 1].map((side) => ({ geo: limb([[side * 0.1, 2.86, 1.12], [side * 0.46, 3.06, 1.04], [side * 0.9, 3.12, 0.68]], [[0.08, 0.1], [0.14, 0.13], [0.03, 0.04]], { segs: 7, steps: 2, side: [0, 1, 0] }), color: G.shade }));
  const ears = [-1, 1].map((side) => ({ geo: limb([[side * 0.82, 2.7, 0.12], [side * 1.3, 3.05, 0.02], [side * 1.72, 3.5, -0.12]], [[0.3, 0.1], [0.34, 0.08], [0.02, 0.02]], { segs: 9, steps: 3, side: [-side * 0.6, 0.8, 0] }), gradient: [G.shade, G.stone] }));
  return [skull, muzzle, nose, ...brows, ...ears];
}

// Everything smooth and pale: belly plates, inner ears, claws, fangs and the line of the grin.
export function paleParts() {
  const plates = [0, 1, 2, 3].map((i) => ({ geo: new SphereGeometry(1, 14, 8), y: 0.62 + i * 0.27, z: 0.8 + Math.sin(i * 0.9) * 0.07 - (i === 3 ? 0.03 : 0), sx: 0.6 - Math.abs(i - 1) * 0.07, sy: 0.17, sz: 0.2, rx: 0.2 - i * 0.14, color: i % 2 ? G.belly : mixHex(G.belly, G.shade, 0.25) }));
  const ears = [-1, 1].map((side) => ({ geo: limb([[side * 0.92, 2.78, 0.2], [side * 1.3, 3.05, 0.1], [side * 1.58, 3.36, -0.02]], [[0.16, 0.05], [0.21, 0.05], [0.02, 0.02]], { segs: 7, steps: 2, side: [-side * 0.6, 0.8, 0] }), color: G.ear }));
  const grin = { geo: limb([[-0.34, 2.24, 1.13], [-0.16, 2.15, 1.23], [0.16, 2.15, 1.23], [0.34, 2.24, 1.13]], [0.015, 0.035, 0.035, 0.015], { segs: 6, steps: 3, side: [0, 1, 0] }), color: G.mouth };
  const fangs = [-1, 1].map((side) => ({ geo: limb([[side * 0.24, 2.12, 1.19], [side * 0.25, 2.24, 1.23], [side * 0.24, 2.36, 1.24]], [0.06, 0.05, 0.01], { segs: 6, steps: 1 }), color: G.tooth }));
  const claws = [-1, 1].flatMap((side) => [-1, 0, 1].map((k) => ({ geo: limb([[side * 0.76 + k * 0.22, 0.13, 1.08 - Math.abs(k) * 0.08], [side * 0.76 + k * 0.23, 0.06, 1.27 - Math.abs(k) * 0.08]], [0.065, 0.012], { segs: 5, steps: 1 }), color: G.claw })));
  return [...plates, ...ears, grin, ...fangs, ...claws];
}

export function hornParts() {
  return [-1, 1].map((side) => ({
    geo: limb([[side * 0.46, 3.28, 0.2], [side * 0.62, 3.68, 0.08], [side * 0.52, 4.0, 0.14], [side * 0.3, 4.14, 0.32]], [0.2, 0.17, 0.11, 0.02], { segs: 9, steps: 4, side: [0, 0, 1] }), paint: ({ y }) => mixHex(mixHex(G.horn, G.hornTip, clamp01((y - 3.3) * 1.1)), G.deep, Math.sin(y * 26) > 0.5 ? 0.3 : 0),
  }));
}

// Zigzag cracks that let the violet light out, laid on the round body, the head and the chest gem.
export function crackParts() {
  const on = ({ x, y, z, rx, ry, rz }, u, v) => {
    const ring = Math.cos(v);
    return [x + Math.sin(u) * ring * rx * 1.005, y + Math.sin(v) * ry * 1.005, z + Math.cos(u) * ring * rz * 1.005];
  };
  const crack = (ball, points) => ({ geo: limb(points.map(([u, v]) => on(ball, u, v)), points.map((_, i) => (i === 0 || i === points.length - 1 ? 0.012 : 0.035)), { segs: 5, steps: 1, side: [0.3, 0.2, 1] }), color: G.glow });
  const [body, head] = [{ x: 0, ...BODY }, { x: 0, ...HEAD }];
  return [
    crack(body, [[0.75, 0.6], [0.95, 0.35], [0.8, 0.12], [1.05, -0.12]]), crack(body, [[-0.8, 0.5], [-1.0, 0.25], [-0.86, 0.02]]), crack(body, [[2.6, 0.5], [2.9, 0.2], [2.7, -0.1]]),
    crack(head, [[0.12, 1.25], [0.3, 1.0], [0.1, 0.8], [0.2, 0.62]]), crack(head, [[-1.25, 0.6], [-1.05, 0.4], [-1.2, 0.18]]), { geo: new OctahedronGeometry(GEM.size, 0), x: GEM.at[0], y: GEM.at[1], z: GEM.at[2], sy: 1.3, sz: 0.6, color: G.glow },
  ];
}

export function buildArm(body, flash, side, looks) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const [hx, hy, hz] = [side * FIST[0], FIST[1], FIST[2]];
  const knuckles = [-1, 0, 1].map((k) => ({ geo: new SphereGeometry(0.16, 9, 7), x: hx + k * 0.23, y: hy - 0.06, z: hz + 0.26, color: G.stone }));
  vertexMesh(arm, [
    { geo: new SphereGeometry(0.4, 14, 10), gradient: [G.shade, G.stone] }, { geo: limb([[0, 0, 0], [side * 0.3, -0.42, 0.12], [hx, hy, hz]], [0.32, 0.26, 0.28], { segs: 12, steps: 3, side: [0, 0.3, 1] }), gradient: [G.shade, G.stone] },
    { geo: new SphereGeometry(0.38, 14, 10), x: hx, y: hy, z: hz, sy: 0.85, gradient: [G.shade, G.stone] }, ...knuckles,
  ], looks.stone, flash);
  vertexMesh(arm, [-1, 0, 1].map((k) => ({ geo: limb([[hx + k * 0.23, hy - 0.08, hz + 0.37], [hx + k * 0.25, hy - 0.18, hz + 0.6]], [0.075, 0.014], { segs: 6, steps: 1 }), color: G.claw })), looks.pale, null).castShadow = false;
  return arm;
}

function webMaterial() {
  const material = mat(0xffffff, { roughness: 0.65, metalness: 0, flat: false, emissive: G.glowDeep, emissiveIntensity: 0.25, side: DoubleSide });
  material.vertexColors = true;
  material.userData.baseColor = G.webFar;
  return material;
}

// One small bat wing. Its group is not an arm: `idle` flaps it, the battle loop never touches it.
export function buildWing(body, flash, side) {
  const wing = pivotAt(body, [side * WING.x, WING.y, WING.z]);
  wing.rotation.set(WING.lean, side * WING.sweep, 0);
  const frame = new Group();
  frame.scale.setScalar(WING.scale);
  wing.add(frame);
  addPart(frame, batWingWeb(side, WING_SHAPE, WEB, { near: G.webNear, far: G.webFar, edge: G.webEdge }), webMaterial(), 0, 0, 0, 0, 0, 0, flash).castShadow = false;
  const bones = batWingBones(side, WING_SHAPE, { bone: G.bone, claw: G.claw, armRadius: BONE_RADIUS.arm, fingerRadius: BONE_RADIUS.finger, cup: WEB.cup });
  vertexMesh(frame, bones, { baseColor: G.bone, flat: false, roughness: 0.6 }, flash).castShadow = false;
  return wing;
}
