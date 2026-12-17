// Swarms: several small creatures in one model, built from the same rig. The piranha swarm (the siren's minion) is six
// small orange fish; the leech swarm (the bog crocodile's minion) is six wet black leeches arching over the mud.
//
// Piranha Swarm (the siren's minion): six small orange fish swimming in a tight loose school, one model. Two fish swim
// in the body group, two in each arm group (so they dart forward when it attacks). Each fish is a flat ellipsoid with a
// forked tail, a back fin, white eyes and a few white teeth; the two in the middle glow red-eyed.
import { ConeGeometry, Group, SphereGeometry } from '../vendor/three-slim.js';
import { tube, vertexMesh } from '../model-kit.js';
import { settle } from '../merge.js';
import { SEA_COLORS as C } from './sea-ruins-parts.js';
import { BOG_COLORS as B } from './bog-parts.js';

// Measured top of the model at rest (the highest fish fin); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 1.55;
const RADIUS = 0.95;
const EYE_GLOW = 1.2;
const IDLE = { turn: 0.9, turnAmp: 0.35 };
const EYE_RED = 0xff3b3b;

// [x, y, z, heading, scale] of each fish, by group.
const SCHOOL = [[0.0, 0.85, 0.2, 0.3, 1.0], [-0.1, 1.2, -0.35, -0.5, 0.85]];
const LEFT = [[0.5, 0.6, 0.3, 0.2, 0.9], [0.65, 1.1, -0.15, 0.7, 0.8]];
const RIGHT = [[-0.5, 0.65, 0.35, -0.3, 0.9], [-0.7, 1.05, -0.1, -0.8, 0.8]];

// One fish built around the origin, nose towards +x, then turned to `heading` and lifted to `y`.
function fishParts([x, y, z, heading, s], eyeColor) {
  const pieces = [
    { geo: new SphereGeometry(1, 8, 5), sx: 0.36 * s, sy: 0.22 * s, sz: 0.15 * s, color: C.fish },
    { geo: new SphereGeometry(1, 7, 4), y: -0.06 * s, sx: 0.3 * s, sy: 0.12 * s, sz: 0.13 * s, color: C.fishBelly },
    { geo: new ConeGeometry(0.17 * s, 0.34 * s, 4), x: -0.4 * s, rz: Math.PI / 2, sz: 0.4, color: C.fishDeep },
    { geo: new ConeGeometry(0.1 * s, 0.26 * s, 4), x: -0.02 * s, y: 0.24 * s, sz: 0.4, color: C.fishDeep },
    ...[-1, 1].map((side) => ({ geo: new SphereGeometry(0.05 * s, 5, 3), x: 0.24 * s, y: 0.07 * s, z: side * 0.11 * s, color: eyeColor })),
    ...[-1, 1].map((side) => ({ geo: new ConeGeometry(0.025 * s, 0.09 * s, 3), x: 0.36 * s, y: -0.06 * s, z: side * 0.05 * s, rz: Math.PI, color: C.bone })),
  ];
  return pieces.map((piece) => ({ ...settle(piece, x, z, heading), y: (piece.y ?? 0) + y }));
}

const fishGroup = (fish, eyeColor) => fish.flatMap((spec) => fishParts(spec, eyeColor));
const LOOK = { baseColor: C.fish, flat: true, roughness: 0.55, metalness: 0.05 };

function buildArm(body, flash, fish) {
  const arm = new Group();
  vertexMesh(arm, fishGroup(fish, 0xffffff), LOOK, flash).castShadow = false;
  body.add(arm);
  return arm;
}

export function buildPiranhaSwarm(body, flashMeshes) {
  const school = new Group();
  vertexMesh(school, fishGroup(SCHOOL, EYE_RED), { ...LOOK, emissive: EYE_RED, emissiveIntensity: EYE_GLOW * 0.25 }, flashMeshes);
  body.add(school);
  const leftArm = buildArm(body, flashMeshes, LEFT);
  const rightArm = buildArm(body, flashMeshes, RIGHT);
  const idle = (t) => { school.rotation.y = Math.sin(t * IDLE.turn) * IDLE.turnAmp; };
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle };
}

// ---------------------------------------------------------------- leech swarm

const LEECH_HEAD_HEIGHT = 1.0;
const LEECH_RADIUS = 0.95;
const LEECH_IDLE = { turn: 0.7, turnAmp: 0.3, rear: 1.3, rearAmp: 0.05 };
const LEECH_LOOK = { baseColor: B.leech, flat: true, roughness: 0.35, metalness: 0.1 };
// The body of one leech seen from the side, nose to +x: tail on the mud, an arch, the head and mouth lifted.
const LEECH_PATH = [[-0.55, 0.07, 0], [-0.3, 0.38, 0.05], [0.0, 0.5, 0], [0.3, 0.36, -0.05], [0.52, 0.66, 0]];
const LEECH_LEFT = [[0.5, 0, 0.3, 0.3, 0.9], [0.7, 0, -0.1, -0.5, 0.75]];
const LEECH_RIGHT = [[-0.5, 0, 0.35, -0.2, 0.9], [-0.7, 0, -0.15, 0.6, 0.75]];
const LEECH_SCHOOL = [[0.0, 0, 0.15, 0.2, 1.1], [-0.05, 0, -0.45, -0.6, 0.9]];

// One leech built around the origin, then turned to `heading` and moved to (x, z).
function leechParts([x, , z, heading, s]) {
  const path = LEECH_PATH.map(([px, py, pz]) => [px * s, py * s, pz * s]);
  const head = path[path.length - 1];
  const pieces = [
    { geo: tube(path, 0.13 * s, { tubular: 10, radial: 6, endScale: 0.45 }), color: B.leech },
    { geo: new SphereGeometry(0.1 * s, 7, 4), x: head[0], y: head[1], z: head[2], color: B.leechBelly },
    { geo: new ConeGeometry(0.06 * s, 0.14 * s, 4), x: head[0] + 0.07 * s, y: head[1] + 0.06 * s, z: head[2], rz: -1.1, color: B.leechMouth },
  ];
  return pieces.map((piece) => settle(piece, x, z, heading));
}

const leechGroup = (leeches) => leeches.flatMap(leechParts);

export function buildLeechSwarm(body, flashMeshes) {
  const school = new Group();
  vertexMesh(school, leechGroup(LEECH_SCHOOL), LEECH_LOOK, flashMeshes);
  body.add(school);
  const arm = (leeches) => {
    const group = new Group();
    vertexMesh(group, leechGroup(leeches), LEECH_LOOK, flashMeshes).castShadow = false;
    body.add(group);
    return group;
  };
  const leftArm = arm(LEECH_LEFT);
  const rightArm = arm(LEECH_RIGHT);
  const idle = (t) => {
    school.rotation.y = Math.sin(t * LEECH_IDLE.turn) * LEECH_IDLE.turnAmp;
    school.position.y = Math.sin(t * LEECH_IDLE.rear) * LEECH_IDLE.rearAmp;
  };
  return { leftArm, rightArm, headHeight: LEECH_HEAD_HEIGHT, radius: LEECH_RADIUS, idle };
}
