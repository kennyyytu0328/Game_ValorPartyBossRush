// Abyss Leviathan (6-3), parts: the dome of its body with fins, spines and coral growths, the two great tentacle arms,
// the hinged lower jaw and the glowing lure on its stalk. Merge parts (vertex colours) for vertexMesh.
import { ConeGeometry, Group, IcosahedronGeometry, SphereGeometry } from '../vendor/three-slim.js';
import { addDetail, hideOnDeath, mat } from '../model-parts.js';
import { blob, coneAlong, glowSprite, jitter, lathe, membrane, tube, vertexMesh } from '../model-kit.js';
import { SEA_COLORS as C } from './sea-ruins-parts.js';

const SEED = { body: 111, head: 113, jaw: 115, arm: 117, tip: 119 };
const BODY_PROFILE = [[0.001, 0], [2.7, 0], [2.85, 0.3], [2.6, 1.1], [2.15, 2.0], [1.6, 2.7], [0.95, 3.1], [0.001, 3.25]];
const SPINES = [[0, 3.05, 0.1, 0.22, 1.1], [0.05, 2.85, -0.6, 0.2, 1.0], [-0.05, 2.5, -1.2, 0.2, 0.95], [0, 2.1, -1.75, 0.18, 0.85], [0.05, 1.6, -2.1, 0.16, 0.7], [-0.9, 2.7, -0.2, 0.14, 0.7], [0.9, 2.7, -0.2, 0.14, 0.7]];
const FIN_OUTLINE = [[0, 0], [0.9, 0.5], [1.6, 0.2], [1.3, -0.5], [1.9, -1.0], [0.9, -1.1], [0.2, -0.6]];
const GROWTHS = [[-1.5, 2.1, -1.1, C.coralPink], [1.6, 1.9, -1.2, C.coralTealLight], [-2.1, 1.2, -0.6, C.coralTeal], [2.2, 1.3, -0.7, C.coralPink]];
const SPOTS = [[-2.0, 1.7, 0.7], [2.0, 1.7, 0.7], [-2.4, 0.9, 0.2], [2.4, 0.9, 0.2], [-1.6, 1.2, 1.5], [1.6, 1.2, 1.5], [-0.7, 3.0, -0.6], [0.7, 3.0, -0.6]];
export const SPOT_EMISSIVE = 1.2;
const SHOULDER = { x: 2.15, y: 1.9, z: 1.0 };
const ARM_RADIUS = 0.36;
const JAW_PIVOT = [0, 1.5, 1.2];
export const LURE = { pivot: [0, 3.9, 1.0], bulb: 0.28, halo: 1.8, emissive: 1.6 };
const LURE_PATH = [[0, 0, 0], [0, 0.55, 0.45], [0, 0.85, 1.0], [0, 0.55, 1.6]];
const TEETH_UP = [-1.0, -0.6, -0.2, 0.2, 0.6, 1.0];

function finPart(side) {
  return { geo: membrane(FIN_OUTLINE.map(([x, y]) => [x, y]), 0.08), x: side * 2.5, y: 1.45, z: 0.1, ry: side * (Math.PI / 2), rz: side * -0.2, color: C.scaleLight };
}

export function bodyParts() {
  return [
    { geo: jitter(lathe(BODY_PROFILE, 24), 0.05, SEED.body), z: -0.3, color: C.scale },
    { geo: blob(1.5, 0.95, { rings: 10, segs: 20, seed: SEED.head }), y: 2.6, z: 1.2, sz: 1.15, color: C.scale },
    { geo: blob(1.0, 0.5, { rings: 7, segs: 14, seed: SEED.head + 1 }), y: 3.1, z: 1.7, sz: 1.1, color: C.scaleLight },
    finPart(-1), finPart(1),
    ...SPINES.map(([x, y, z, r, len]) => coneAlong([x, y, z], [0, 1, -0.5], len, r, 5, C.bone)),
    ...GROWTHS.flatMap(([x, y, z, color]) => [
      coneAlong([x, y, z], [x * 0.2, 1, -0.1], 0.9, 0.13, 5, color),
      { geo: new IcosahedronGeometry(0.17, 0), x: x + x * 0.18, y: y + 0.9, z: z - 0.09, color: C.shellLight },
    ]),
    ...TEETH_UP.map((x) => ({ geo: new ConeGeometry(0.1, 0.5, 5), x: x * 0.9, y: 1.7, z: 2.0 - Math.abs(x) * 0.4, rx: Math.PI, color: C.bone })),
  ];
}

// Spots of cold light along the flanks: the only part of the body that glows (together with the lure).
export function spotParts() {
  return SPOTS.map(([x, y, z]) => ({ geo: new SphereGeometry(0.14, 8, 6), x, y, z, color: C.jelly }));
}

// The lower jaw hangs from a hinge under the head and swings a little in idle.
export function buildJaw(body, flash) {
  const jaw = new Group();
  jaw.position.set(...JAW_PIVOT);
  const teeth = TEETH_UP.map((x) => ({ geo: new ConeGeometry(0.09, 0.42, 5), x: x * 0.8, y: 0.4, z: 1.7 - Math.abs(x) * 0.55, color: C.bone }));
  vertexMesh(jaw, [
    { geo: blob(1.15, 0.38, { rings: 7, segs: 16, seed: SEED.jaw }), z: 0.9, sz: 0.95, color: C.scaleDeep },
    { geo: blob(0.95, 0.2, { rings: 6, segs: 12, seed: SEED.jaw + 1 }), y: 0.22, z: 0.85, sz: 0.95, color: C.gum },
    ...teeth,
  ], { baseColor: C.scaleDeep, flat: true, roughness: 0.55 }, flash);
  body.add(jaw);
  return jaw;
}

// The lure: an arched stalk from the crown of the head ending in a bulb of jellyfish-blue light.
export function buildLure(body, flash) {
  const lure = new Group();
  lure.position.set(...LURE.pivot);
  vertexMesh(lure, [{ geo: tube(LURE_PATH, 0.07, { tubular: 14, radial: 6, endScale: 0.8 }), color: C.scaleLight }], { baseColor: C.scaleLight, flat: true, roughness: 0.5 }, flash);
  const [bx, by, bz] = LURE_PATH[LURE_PATH.length - 1];
  const bulb = addDetail(lure, new SphereGeometry(LURE.bulb, 14, 10), mat(C.jelly, { emissive: C.jelly, emissiveIntensity: LURE.emissive, roughness: 0.2 }), bx, by - 0.05, bz);
  const halo = hideOnDeath(glowSprite(C.jelly, LURE.halo));
  bulb.add(halo);
  body.add(lure);
  return { lure, halo };
}

// A tentacle arm hanging from the flank: it tapers to a tip with a pair of spurs.
export function buildTentacle(body, flash, side) {
  const arm = new Group();
  arm.position.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
  const flip = ([x, y, z]) => [side * x, y, z];
  const path = [[0, 0, 0], [0.5, -0.45, 0.45], [0.7, -1.1, 1.15], [0.55, -1.7, 1.9]].map(flip);
  const tip = path[3];
  vertexMesh(arm, [
    { geo: tube(path, ARM_RADIUS, { tubular: 16, radial: 8, endScale: 0.35 }), color: C.scaleLight },
    { geo: blob(0.55, 0.42, { rings: 7, segs: 12, seed: SEED.arm + side }), y: 0.05, color: C.scale },
    { geo: blob(0.24, 0.2, { rings: 6, segs: 10, seed: SEED.tip + side }), x: tip[0], y: tip[1], z: tip[2], color: C.shellLight },
    coneAlong([tip[0], tip[1], tip[2]], [side * 0.3, -0.2, 1], 0.45, 0.07, 5, C.bone),
  ], { baseColor: C.scaleLight, flat: true, roughness: 0.5 }, flash);
  body.add(arm);
  return arm;
}
