// Coral Crab (6-1), parts: legs, the two great claws and the coral that grows on its back. All of them are merge
// parts (vertex colours), built once and handed to vertexMesh by the model file.
import { ConeGeometry, Group, IcosahedronGeometry, SphereGeometry } from '../vendor/three-slim.js';
import { blob, coneAlong, tube, vertexMesh } from '../model-kit.js';
import { SEA_COLORS as C } from './sea-ruins-parts.js';

const LEG_ROWS = [0.7, 0.05, -0.6];
const LEG_RADIUS = 0.12;
const SEED = { claw: 71, palm: 73 };
const SHOULDER = { x: 1.3, y: 1.35, z: 0.55 };
const ARM_RADIUS = 0.3;
const PALM = { rx: 0.52, ry: 0.42 };

// Three legs a side: out and up to a knee, then down to the floor with a pointed foot.
export function legParts() {
  return [-1, 1].flatMap((side) => LEG_ROWS.map((z, i) => ({
    geo: tube([[side * 1.1, 1.05, z], [side * 1.85, 1.65, z + 0.1], [side * 2.55, 0.8, z + 0.25 + i * 0.05], [side * 2.75, 0.04, z + 0.35]], LEG_RADIUS, { tubular: 10, radial: 6, endScale: 0.55 }),
    color: i === 1 ? C.shellDeep : C.shell,
  })));
}

// Coral branches on the shell: teal and pink cones, each with a round tip, in a loose crown behind the eyes.
const CORAL = [
  [-0.7, 2.0, -0.1, 0.16, 1.5, C.coralTeal, 0.2], [0.55, 2.05, -0.25, 0.2, 1.8, C.coralPink, -0.15], [0.05, 2.1, -0.5, 0.17, 1.3, C.coralTeal, 0.05],
  [-0.2, 2.05, 0.15, 0.13, 1.0, C.coralPink, -0.3], [1.0, 1.9, 0.05, 0.14, 1.0, C.coralTealLight, 0.35], [-1.05, 1.85, -0.35, 0.15, 1.2, C.coralPink, -0.4],
];

export function coralParts() {
  return CORAL.flatMap(([x, y, z, radius, length, color, lean]) => [
    coneAlong([x, y, z], [Math.sin(lean), 1, 0], length, radius, 6, color),
    { geo: new IcosahedronGeometry(radius * 1.15, 0), x: x + Math.sin(lean) * length, y: y + Math.cos(lean) * length, z, color: C.shellLight },
  ]);
}

// Shell plates and barnacle lumps on the carapace.
export function plateParts() {
  const lump = (x, y, z, r, seed) => ({ geo: blob(r, r * 0.6, { rings: 6, segs: 10, seed }), x, y, z, color: C.shellLight });
  return [lump(-0.6, 2.05, 0.5, 0.34, 3), lump(0.65, 2.1, 0.35, 0.3, 4), lump(0.1, 2.15, 0.7, 0.26, 5), lump(-1.1, 1.85, 0.2, 0.24, 6), lump(1.15, 1.8, 0.3, 0.22, 7)];
}

// Jellyfish-blue anemone tufts between the coral: the only glowing part of the shell.
export function tuftParts() {
  return [[-0.35, 2.12, -0.35], [0.35, 2.15, 0.1], [-0.9, 1.95, 0.25], [0.9, 1.98, -0.2]].map(([x, y, z]) => ({
    geo: new SphereGeometry(0.13, 8, 6), x, y, z, color: C.jelly,
  }));
}

// One claw arm hanging from the shoulder: a heavy forearm, a rounded palm and two pincers.
export function buildClaw(body, flash, side) {
  const arm = new Group();
  arm.position.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
  const flip = ([x, y, z]) => [side * x, y, z];
  const hand = [0.4, -0.5, 1.15];
  const upper = coneAlong(flip([hand[0] - 0.05, hand[1] + 0.15, hand[2] + 0.1]), [-side * 0.28, 0.12, 1], 1.15, 0.27, 5, C.shellLight);
  const lower = coneAlong(flip([hand[0] - 0.05, hand[1] - 0.2, hand[2] + 0.1]), [-side * 0.12, -0.02, 1], 0.95, 0.2, 5, C.claw);
  const parts = [
    { geo: tube([[0, 0, 0], [side * 0.3, -0.25, 0.45], flip([hand[0], hand[1] + 0.1, hand[2] - 0.2])], ARM_RADIUS, { tubular: 12, radial: 8, endScale: 0.95 }), color: C.shell },
    { geo: blob(0.4, 0.3, { rings: 6, segs: 10, seed: SEED.claw + side }), y: 0.05, color: C.shellDeep },
    { geo: blob(PALM.rx, PALM.ry, { rings: 7, segs: 12, seed: SEED.palm + side }), x: side * hand[0], y: hand[1], z: hand[2], sz: 1.2, color: C.claw },
    upper, lower,
    { geo: new ConeGeometry(0.1, 0.35, 4), x: side * (hand[0] - 0.3), y: hand[1] + 0.52, z: hand[2], color: C.shellLight },
  ];
  vertexMesh(arm, parts, { baseColor: C.claw, flat: true, roughness: 0.5, metalness: 0.1 }, flash);
  body.add(arm);
  return arm;
}
