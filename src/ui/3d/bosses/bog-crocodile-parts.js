// Bog Crocodile (7-1), parts: the long low body with its back scutes and hind legs, the tail, the two forelegs that stand
// in for its arms, the hinged lower jaw and the lime pustules along the back. All of them are merge parts (vertex colours)
// built once and handed to vertexMesh by the model file. The head points to +z, the tail trails to -z.
import { ConeGeometry, Group, SphereGeometry } from '../vendor/three-slim.js';
import { blob, coneAlong, tube, vertexMesh } from '../model-kit.js';
import { BOG_COLORS as C } from './bog-parts.js';

const SEED = { torso: 131, belly: 133, hump: 135, skull: 137, snout: 139, thigh: 141, jaw: 143, shoulder: 145 };
const TORSO = { y: 0.85, z: -0.3, rx: 1.25, ry: 0.72, stretch: 1.7 };
const SKULL_Z = 2.0;
const SNOUT = { y: 0.88, z: 3.1 };
const SCUTE_ROWS = [[0, 1.0], [0.46, 0.8], [-0.46, 0.8]];
const SCUTE_COUNT = 9;
const SCUTE_START_Z = 1.5;
const SCUTE_STEP = 0.42;
const TOOTH_COUNT = 7;

export const FORELEG = { x: 1.0, y: 0.95, z: 1.35 };
export const JAW_PIVOT = [0, 0.62, 2.2];
export const TAIL_PIVOT = [0, 0.75, -2.2];
export const EYES = { x: 0.46, y: 1.42, z: 2.45, radius: 0.2, halo: 0.9 };
export const PUSTULE_EMISSIVE = 1.1;
const PUSTULES = [[0.5, 1.5, 0.9], [-0.55, 1.45, 0.2], [0.6, 1.42, -0.5], [-0.5, 1.4, -1.0], [0.55, 1.34, -1.5], [0, 1.72, 0.55], [0, 1.68, -0.4], [0.2, 1.12, 3.95], [-0.2, 1.12, 3.95]];

// Height of the torso's back at depth z, so the scutes sit on it.
const backY = (z) => TORSO.y + TORSO.ry * Math.sqrt(Math.max(0, 1 - ((z - TORSO.z) / (TORSO.rx * TORSO.stretch)) ** 2));

function scuteParts() {
  return SCUTE_ROWS.flatMap(([x, size]) => Array.from({ length: SCUTE_COUNT }, (_, i) => {
    const z = SCUTE_START_Z - i * SCUTE_STEP;
    const drop = Math.abs(x) * 0.5;
    const radius = 0.17 * size * (1 - i * 0.04);
    return coneAlong([x, backY(z) - 0.08 - drop, z], [0, 1, -0.25], 0.42 * size, radius, 5, i % 2 ? C.scuteLight : C.scute);
  }));
}

function toothRow(z0, y, spread, flipped) {
  return [-1, 1].flatMap((side) => Array.from({ length: TOOTH_COUNT }, (_, i) => ({
    geo: new ConeGeometry(0.05, 0.27 + (i % 2) * 0.08, 4),
    x: side * (spread - i * 0.035), y: flipped ? y + 0.1 : y - 0.1, z: z0 + i * 0.29, rx: flipped ? 0 : Math.PI, color: C.tooth,
  })));
}

function hindLegParts() {
  return [-1, 1].flatMap((side) => [
    { geo: blob(0.5, 0.42, { rings: 7, segs: 12, seed: SEED.thigh + side }), x: side * 1.15, y: 0.62, z: -1.7, sz: 1.4, color: C.hide },
    { geo: tube([[side * 1.25, 0.55, -1.5], [side * 1.85, 0.35, -1.2], [side * 2.15, 0.06, -0.85]], 0.22, { tubular: 8, radial: 6, endScale: 0.7 }), color: C.hideDeep },
    ...[-0.3, 0, 0.3].map((dx) => coneAlong([side * (2.15 + dx * 0.6), 0.1, -0.85], [dx, 0, 1], 0.45, 0.07, 4, C.tooth)),
  ]);
}

export function bodyParts() {
  return [
    { geo: blob(TORSO.rx, TORSO.ry, { rings: 12, segs: 22, seed: SEED.torso }), y: TORSO.y, z: TORSO.z, sz: TORSO.stretch, color: C.hide },
    { geo: blob(1.2, 0.45, { rings: 8, segs: 18, seed: SEED.belly }), y: 0.5, z: TORSO.z, sz: TORSO.stretch, color: C.belly },
    { geo: blob(0.95, 0.6, { rings: 8, segs: 16, seed: SEED.hump }), y: 0.98, z: 1.5, sz: 1.1, color: C.hide },
    { geo: blob(0.78, 0.46, { rings: 9, segs: 16, seed: SEED.skull }), y: 0.95, z: SKULL_Z, sz: 1.15, color: C.hide },
    { geo: blob(0.5, 0.26, { rings: 8, segs: 14, seed: SEED.snout }), y: SNOUT.y, z: SNOUT.z, sz: 2.0, color: C.hideLight },
    ...[-1, 1].flatMap((side) => [
      { geo: blob(0.24, 0.17, { rings: 6, segs: 10, seed: SEED.skull + side }), x: side * EYES.x, y: EYES.y - 0.08, z: EYES.z - 0.05, color: C.hideDeep },
      { geo: new SphereGeometry(0.09, 7, 5), x: side * 0.2, y: 1.09, z: 3.95, color: C.hideDeep },
    ]),
    ...scuteParts(),
    ...toothRow(2.3, 0.68, 0.46, false),
    ...hindLegParts(),
  ];
}

// The tail is its own group so idle can sweep it: a thick root tapering to a point, with scutes down the top.
export function tailParts() {
  const path = [[0, 0, 0], [0, -0.05, -0.9], [0.05, -0.12, -1.8], [0, -0.2, -2.7]];
  const scutes = [0.2, 0.7, 1.2, 1.7, 2.2].map((back, i) => coneAlong([0, 0.36 - back * 0.1 - 0.05, -back], [0, 1, -0.3], 0.34 - i * 0.04, 0.14 - i * 0.015, 5, C.scute));
  return [{ geo: tube(path, 0.62, { tubular: 12, radial: 8, endScale: 0.12 }), color: C.hide }, ...scutes];
}

// A foreleg hanging from the shoulder: a heavy upper arm, a short forearm and three claws.
export function buildForeleg(body, flash, side) {
  const arm = new Group();
  arm.position.set(side * FORELEG.x, FORELEG.y, FORELEG.z);
  const path = [[0, 0, 0], [side * 0.4, -0.3, 0.2], [side * 0.6, -0.62, 0.45], [side * 0.65, -0.88, 0.62]];
  const foot = path[3];
  vertexMesh(arm, [
    { geo: tube(path, 0.3, { tubular: 10, radial: 6, endScale: 0.6 }), color: C.hide },
    { geo: blob(0.42, 0.36, { rings: 7, segs: 12, seed: SEED.shoulder + side }), color: C.hideDeep },
    ...[-0.22, 0, 0.22].map((dx) => coneAlong([foot[0] + dx, foot[1] + 0.02, foot[2]], [dx * 0.5, -0.1, 1], 0.42, 0.07, 4, C.tooth)),
  ], { baseColor: C.hide, flat: true, roughness: 0.7, metalness: 0.05 }, flash);
  body.add(arm);
  return arm;
}

// The lower jaw hangs from a hinge under the skull; it opens when the foreleg swings (see idle in bog-crocodile.js).
export function buildJaw(body, flash) {
  const jaw = new Group();
  jaw.position.set(...JAW_PIVOT);
  vertexMesh(jaw, [
    { geo: blob(0.46, 0.17, { rings: 7, segs: 14, seed: SEED.jaw }), y: -0.05, z: 1.0, sz: 2.2, color: C.belly },
    { geo: blob(0.36, 0.05, { rings: 5, segs: 12, seed: SEED.jaw + 1 }), y: 0.1, z: 1.0, sz: 2.4, color: C.gum },
    ...toothRow(0.25, 0.0, 0.42, true).map((tooth) => ({ ...tooth, y: tooth.y + 0.08 })),
  ], { baseColor: C.belly, flat: true, roughness: 0.65, metalness: 0.05 }, flash);
  body.add(jaw);
  return jaw;
}

// Glowing pustules along the back and snout: the only part of the hide that gives off light (with the eyes).
export function pustuleParts() {
  return PUSTULES.map(([x, y, z]) => ({ geo: new SphereGeometry(0.13, 8, 6), x, y, z, color: C.pustule }));
}
