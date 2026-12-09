// Storm Hawk Knight (5-2), hawk parts: the head with its hooked beak, the tail fan, talons on a floating perch and
// the spread wings. The knight and the wind live in storm-hawk-knight.js.
import { Group, TorusGeometry } from '../vendor/three-slim.js';
import { blob, coneAlong, eye, glowSprite, jitter, lathe, tube, vertexMesh } from '../model-kit.js';
import { hideOnDeath } from '../model-parts.js';
import { SKY_COLORS as C, featherFan } from './sky-temple-parts.js';

const WING_ROOT = { x: 0.85, y: 2.65, z: -0.2 };
export const WING = { sweep: 0.3, lean: 0.1 };
const WING_ROWS = [
  { count: 6, length: 1.3, width: 0.2, from: 40, to: 110, color: C.hawk },
  { count: 7, length: 2.1, width: 0.27, from: 50, to: 124, color: C.hawkDark, z: -0.1 },
  { count: 7, length: 2.7, width: 0.3, from: 62, to: 132, color: C.hawk, z: -0.2 },
];
const SEED = { body: 21, belly: 23, head: 25, perch: 27, leg: 29 };
const PERCH_PROFILE = [[0.001, 0], [1.2, 0.05], [1.3, 0.25], [1.0, 0.5], [0.8, 0.62], [0.001, 0.66]];
const HEAD_PIVOT = [0, 2.8, 0.95];
const EYE = { x: 0.2, y: 0.08, z: 0.3, radius: 0.09, halo: 0.5 };
const WIND_ARCS = [[2.3, 2.6, 0.9], [2.55, 3.4, 1.3], [2.1, 1.8, 1.1]];
const WIND_EMISSIVE = 0.7;

export function hawkBodyParts() {
  const tail = [-2, -1, 0, 1, 2].map((i) => coneAlong([0, 1.55, -0.85], [i * 0.28, -0.35, -1], 1.7, 0.22, 4, i % 2 ? C.hawkDark : C.hawk));
  const leg = (side) => ({ geo: tube([[side * 0.45, 1.6, 0.05], [side * 0.5, 1.1, 0.4], [side * 0.5, 0.75, 0.55]], 0.2, { tubular: 10, radial: 6, endScale: 0.8 }), color: C.beak });
  const talons = [-1, 1].flatMap((side) => [-0.16, 0, 0.16].map((dx) => coneAlong([side * 0.5 + dx, 0.72, 0.6], [dx * 1.5, -0.3, 1], 0.4, 0.06, 4, C.hawkDark)));
  return [
    { geo: jitter(lathe(PERCH_PROFILE, 20), 0.03, SEED.perch), color: C.marbleDeep },
    { geo: blob(0.95, 1.15, { rings: 10, segs: 16, seed: SEED.body }), y: 2.0, z: -0.1, rx: 0.8, color: C.hawk },
    { geo: blob(0.62, 0.78, { rings: 8, segs: 14, seed: SEED.belly }), y: 1.85, z: 0.3, rx: 0.8, color: C.hawkCream },
    ...tail, leg(-1), leg(1), ...talons,
  ];
}

export function buildHawkHead(body, flash) {
  const head = new Group();
  head.position.set(...HEAD_PIVOT);
  const crest = [-1, 0, 1].map((i) => coneAlong([i * 0.14, 0.34, -0.08], [i * 0.4, 0.5, -1], 0.5, 0.07, 4, C.hawkDark));
  const parts = [
    { geo: blob(0.42, 0.42, { rings: 8, segs: 14, seed: SEED.head }), color: C.hawk },
    coneAlong([0, -0.02, 0.3], [0, -0.2, 1], 0.55, 0.2, 5, C.beak),
    coneAlong([0, -0.04, 0.82], [0, -1, 0.4], 0.28, 0.09, 4, C.goldDeep),
    ...crest,
  ];
  vertexMesh(head, parts, { baseColor: C.hawk, flat: true, roughness: 0.7 }, flash);
  for (const side of [-1, 1]) {
    eye(head, { x: side * EYE.x, y: EYE.y, z: EYE.z, radius: EYE.radius, iris: C.glow, glow: 1.4 });
    const halo = glowSprite(C.glow, EYE.halo);
    halo.position.set(side * EYE.x, EYE.y, EYE.z + 0.1);
    head.add(halo);
  }
  body.add(head);
  return head;
}

export function buildHawkWing(body, flash, side) {
  const wing = new Group();
  wing.position.set(side * WING_ROOT.x, WING_ROOT.y, WING_ROOT.z);
  wing.rotation.set(WING.lean, side * WING.sweep, 0);
  vertexMesh(wing, featherFan(side, WING_ROWS), { baseColor: C.hawk, flat: true, roughness: 0.75, metalness: 0 }, flash);
  body.add(wing);
  return wing;
}

// Pale ribbons of wind that circle the rider; `idle` turns the group, and the death look hides it.
export function buildWind(body) {
  const group = new Group();
  const parts = WIND_ARCS.map(([radius, y, arc], i) => ({ geo: new TorusGeometry(radius, 0.035, 4, 24, arc), y, rx: Math.PI / 2, ry: i * 2.1, color: C.wind }));
  const ribbons = vertexMesh(group, parts, { baseColor: C.wind, emissive: C.wind, emissiveIntensity: WIND_EMISSIVE, roughness: 0.4, flat: false }, null);
  ribbons.castShadow = false;
  hideOnDeath(group);
  body.add(group);
  return group;
}
