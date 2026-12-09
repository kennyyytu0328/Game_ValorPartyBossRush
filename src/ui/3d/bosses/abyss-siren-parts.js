// Abyss Siren (6-2), parts: the coiled fish tail, the flowing hair and the two arms (the right holds a glowing
// bubble). Merge parts (vertex colours) handed to vertexMesh by the model file.
import { Group, SphereGeometry } from '../vendor/three-slim.js';
import { blob, glowSprite, membrane, tube, vertexMesh } from '../model-kit.js';
import { addDetail, hideOnDeath, mat } from '../model-parts.js';
import { SEA_COLORS as C } from './sea-ruins-parts.js';

const SEED = { arm: 91, hand: 93 };
const SHOULDER = { x: 0.62, y: 3.0, z: 0.06 };
const ARM_RADIUS = 0.17;
export const ORB = { radius: 0.27, halo: 1.1, emissive: 1.5 };
const FIN_OUTLINE = [[0, 0], [0.55, 0.3], [1.0, 0.95], [0.4, 1.05], [0, 0.72], [-0.4, 1.05], [-1.0, 0.95], [-0.55, 0.3]];
const FIN_DEPTH = 0.06;

// The tail: a thick coil that tapers to a flat fin lying on the floor in front of the siren.
export function tailParts() {
  const path = [[0, 2.35, 0], [0, 1.7, -0.25], [0.2, 1.0, -0.05], [0.15, 0.45, 0.5]];
  return [
    { geo: tube(path, 0.52, { tubular: 18, radial: 10, endScale: 0.28 }), color: C.teal },
    { geo: tube(path.map(([x, y, z]) => [x, y, z + 0.18]), 0.2, { tubular: 14, radial: 6, endScale: 0.2 }), color: C.tealLight },
  ];
}

// The tail fin is its own group so idle(t) can swing it.
export function buildFin(body, flash) {
  const fin = new Group();
  fin.position.set(0.15, 0.1, 0.55);
  vertexMesh(fin, [
    { geo: membrane(FIN_OUTLINE, FIN_DEPTH), rx: Math.PI / 2, color: C.coralPink },
    { geo: membrane(FIN_OUTLINE.map(([x, y]) => [x * 0.55, y * 0.8]), FIN_DEPTH), y: 0.07, rx: Math.PI / 2, color: C.shellLight },
  ], { baseColor: C.coralPink, flat: true, roughness: 0.5 }, flash).castShadow = false;
  body.add(fin);
  return fin;
}

const STRANDS = [
  { x: 0, dx: 0, depth: -0.55, drop: 2.3, radius: 0.2 }, { x: -0.22, dx: -0.3, depth: -0.4, drop: 1.9, radius: 0.13 },
  { x: 0.22, dx: 0.3, depth: -0.4, drop: 1.9, radius: 0.13 }, { x: -0.3, dx: -0.55, depth: -0.15, drop: 1.4, radius: 0.1 },
  { x: 0.3, dx: 0.55, depth: -0.15, drop: 1.4, radius: 0.1 },
];

// Hair hangs from a pivot at the crown of the head, so idle(t) can sway it as one.
export function buildHair(body, flash, pivot) {
  const hair = new Group();
  hair.position.set(...pivot);
  const parts = [
    { geo: new SphereGeometry(0.36, 14, 10), y: -0.15, z: -0.04, sy: 0.9, color: C.hair },
    ...STRANDS.map(({ x, dx, depth, drop, radius }, i) => ({
      geo: tube([[x, -0.1, -0.15], [x + dx * 0.4, -drop * 0.35, depth * 0.7], [x + dx * 0.8, -drop * 0.7, depth], [x + dx, -drop, depth + 0.1]], radius, { tubular: 12, radial: 6, endScale: 0.3 }),
      color: i % 2 === 0 ? C.hair : C.hairDeep,
    })),
  ];
  vertexMesh(hair, parts, { baseColor: C.hair, flat: true, roughness: 0.55 }, flash);
  body.add(hair);
  return hair;
}

// A sleeved arm hanging from the shoulder; the right one (side -1) holds a glowing bubble above the hand.
export function buildArm(body, flash, side) {
  const arm = new Group();
  arm.position.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
  const flip = ([x, y, z]) => [side * x, y, z];
  const path = [[0, 0, 0], [0.18, -0.5, 0.2], [0.14, -0.95, 0.6]].map(flip);
  const hand = path[2];
  const parts = [
    { geo: tube(path, ARM_RADIUS, { tubular: 12, radial: 8, endScale: 0.8 }), color: C.skin },
    { geo: blob(0.26, 0.22, { rings: 6, segs: 10, seed: SEED.arm + side }), y: 0.03, color: C.coralPink },
    { geo: blob(0.17, 0.15, { rings: 6, segs: 10, seed: SEED.hand + side }), x: hand[0], y: hand[1], z: hand[2] + 0.03, color: C.skin },
  ];
  vertexMesh(arm, parts, { baseColor: C.skin, flat: false, roughness: 0.5 }, flash);
  let orb = null;
  if (side < 0) {
    orb = addDetail(arm, new SphereGeometry(ORB.radius, 14, 10), mat(C.jelly, { emissive: C.jelly, emissiveIntensity: ORB.emissive, roughness: 0.2 }), hand[0], hand[1] + 0.42, hand[2] + 0.1);
    const halo = hideOnDeath(glowSprite(C.jelly, ORB.halo));
    orb.add(halo);
  }
  body.add(arm);
  return { arm, halo: orb?.children[0] ?? null };
}
