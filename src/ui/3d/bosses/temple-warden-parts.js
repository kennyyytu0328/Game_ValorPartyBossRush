// Temple Warden (5-1), limbs and wings: marble wings folded behind the shoulders, and arms with gold gauntlets, the
// right one holding a greatsword.
import { BoxGeometry, ConeGeometry, Group, SphereGeometry } from '../vendor/three-slim.js';
import { blob, coneAlong, tube, vertexMesh } from '../model-kit.js';
import { SKY_COLORS as C, featherFan, ringPart } from './sky-temple-parts.js';

const WING_ROOT = { x: 0.55, y: 3.25, z: -0.5 };
export const WING = { sweep: 0.55, lean: 0.12 };
const WING_ROWS = [
  { count: 6, length: 1.2, width: 0.19, from: 50, to: 100, color: C.marble },
  { count: 7, length: 1.9, width: 0.25, from: 58, to: 118, color: C.marbleShade, z: -0.1 },
  { count: 6, length: 2.4, width: 0.29, from: 68, to: 132, color: C.marble, z: -0.2 },
];
const SHOULDER = { x: 1.0, y: 3.2, z: 0.05 };
const ARM_PATH = [[0, 0, 0], [0.1, -0.55, 0.15], [0.05, -1.05, 0.5]];
const ARM_RADIUS = 0.25;
const SEED = { arm: 41, hand: 43 };
const GUARD_WIDTH = 0.9;
const BLADE = { length: 2.3, width: 0.2, depth: 0.07, lean: 0.34 };

export function buildWing(body, flash, side) {
  const wing = new Group();
  wing.position.set(side * WING_ROOT.x, WING_ROOT.y, WING_ROOT.z);
  wing.rotation.set(WING.lean, side * WING.sweep, 0);
  vertexMesh(wing, featherFan(side, WING_ROWS), { baseColor: C.marble, flat: true, roughness: 0.7, metalness: 0.05 }, flash);
  body.add(wing);
  return wing;
}

function gauntletParts(side, hand) {
  const [hx, hy, hz] = hand;
  return [
    ringPart(0.34, hy + 0.2, C.gold, 0.06, hx, hz - 0.02),
    { geo: blob(0.3, 0.26, { rings: 6, segs: 10, seed: SEED.hand + side }), x: hx, y: hy, z: hz + 0.04, color: C.marbleShade },
  ];
}

// The greatsword stands up from the right fist, leaning forward: a long pale blade with a gold guard and pommel.
function swordParts(hand) {
  const [hx, hy, hz] = hand;
  const dir = [0, 1, BLADE.lean];
  const base = [hx, hy + 0.25, hz];
  const blade = coneAlong(base, dir, BLADE.length, BLADE.width, 4, C.steel);
  const guard = { geo: new BoxGeometry(GUARD_WIDTH, 0.12, 0.14), x: hx, y: hy + 0.25, z: hz, rx: BLADE.lean * 0.5, color: C.gold };
  const pommel = { geo: new SphereGeometry(0.13, 8, 6), x: hx, y: hy - 0.18, z: hz - 0.02, color: C.gold };
  const grip = { geo: new ConeGeometry(0.07, 0.5, 6), x: hx, y: hy, z: hz, color: C.marbleDeep };
  return [{ ...blade, sz: 0.35 }, guard, pommel, grip];
}

export function buildArm(body, flash, side) {
  const arm = new Group();
  arm.position.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
  const flip = ([x, y, z]) => [side * x, y, z];
  const hand = flip(ARM_PATH[2]);
  const parts = [
    { geo: tube(ARM_PATH.map(flip), ARM_RADIUS, { tubular: 14, radial: 8, endScale: 0.9 }), color: C.marble },
    { geo: blob(0.42, 0.3, { rings: 6, segs: 10, seed: SEED.arm + side }), y: 0.04, color: C.marbleShade },
    ...gauntletParts(side, hand),
    ...(side < 0 ? swordParts(hand) : []),
  ];
  vertexMesh(arm, parts, { baseColor: C.marble, flat: true, roughness: 0.6, metalness: 0.15 }, flash);
  body.add(arm);
  return arm;
}
