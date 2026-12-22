// Weapons of the hero rig (hero-cute.js): short, chunky and rounded, held in the hand of each arm group. A focus that spins
// joins `orbitals`. Every weapon is one vertex-coloured mesh plus, where something glows, one more.
import { CylinderGeometry, OctahedronGeometry, SphereGeometry, TorusGeometry } from './vendor/three-slim.js';
import { decal, ellipsoid, oval, starOutline } from './blend.js';
import { addPart, mat } from './model-parts.js';
import { membrane, vertexMesh } from './model-kit.js';
import { mergeParts } from './merge.js';
import { limb } from './sculpt.js';
import { mixHex } from './palette.js';
import { BLACK, TAU, WHITE } from './constants.js';
import { HAND } from './hero-cute-body.js';
import { MOTIFS } from './hero-cute-motifs.js';

const HALF_PI = Math.PI / 2;
const SIDES = [-1, 1];
const BOOT = 0x2b2f45;
const LEATHER = 0x8a5a34;
const WOOD = 0x8a5a34;
const STEEL = 0xe8f0fa;
const GOLD_STAR = 0xffe27a;

const ball = (radius, place, color) => ({ geo: new SphereGeometry(radius, ...(radius < 0.08 ? [6, 4] : [8, 6])), ...place, color });
const glowing = (color, intensity) => mat(color, { emissive: color, emissiveIntensity: intensity, roughness: 0.3, metalness: 0, flat: false });
// One vertex-coloured mesh at `place` in the arm's frame.
const rounded = (parts) => (arm, baseColor, place) => {
  const mesh = vertexMesh(arm, parts, { baseColor, roughness: 0.4, metalness: 0.1 });
  mesh.position.set(...place.at);
  mesh.rotation.set(...place.turn);
  return mesh;
};
const handOf = (side) => [side * HAND[0], HAND[1], HAND[2] + 0.02];

// A rounded shield: straight across the top, a soft point below.
const SHIELD = [[0, 0.29], [-0.15, 0.3], [-0.27, 0.27], [-0.3, 0.12], [-0.28, -0.04], [-0.19, -0.2], [0, -0.35], [0.19, -0.2], [0.28, -0.04], [0.3, 0.12], [0.27, 0.27], [0.15, 0.3]];
const grown = (outline, k) => outline.map(([x, y]) => [x * k, y * k]);
const DOME = ellipsoid([0, 0, -1.5], [1.6, 1.6, 1.6]);

const SCALLOP = Array.from({ length: 15 }, (_, i) => {
  const a = -2.2 + (i / 14) * 4.4;
  const reach = 0.29 * (i % 2 ? 1.1 : 0.9);
  return [-Math.sin(a) * reach, Math.cos(a) * reach];
}).concat([[-0.07, -0.27], [0.07, -0.27]]);
const stick = (top, bottom, radius, color) => ({ geo: limb([[0, bottom, 0], [0, top, 0]], [radius, radius], { segs: 6, steps: 1 }), color });
const shieldPlace = () => ({ at: [handOf(1)[0] + 0.03, handOf(1)[1] + 0.02, handOf(1)[2] + 0.07], turn: [0, 0.3, 0] });

// The same blade and grip in both hands, mirrored.
function pair(rightArm, leftArm, blade, material, [pitch, splay], grip) {
  [[rightArm, -1], [leftArm, 1]].forEach(([arm, side]) => {
    const place = { at: handOf(side), turn: [pitch, 0, -side * splay] };
    addPart(arm, side < 0 ? blade : blade.clone(), material, ...place.at, ...place.turn);
    rounded(grip)(arm, BOOT, place);
  });
}

// Staffs lean well outward: swung back over the shoulder in a cast, an upright one would go through the big head.
const STAFF_PITCH = 0.12;
const STAFF_LEAN = 0.36;
const STAFF_TURN = [STAFF_PITCH, 0, STAFF_LEAN];
// The point `height` above the hand on a staff.
function alongStaff(height) {
  const [x, y, z] = handOf(-1);
  const up = height * Math.cos(STAFF_LEAN);
  return [x - height * Math.sin(STAFF_LEAN), y + up * Math.cos(STAFF_PITCH), z + up * Math.sin(STAFF_PITCH)];
}

const WEAPONS = {
  'sword-shield': ({ rightArm, leftArm, style }) => {
    rounded([
      { geo: limb([[0, 0.06, 0], [0, 0.3, 0], [0, 0.56, 0], [0, 0.74, 0]], [[0.068, 0.026], [0.075, 0.028], [0.075, 0.026], [0.006, 0.006]], { segs: 6, steps: 2 }), color: STEEL },
      { geo: limb([[-0.17, 0.08, 0], [0, 0.05, 0], [0.17, 0.08, 0]], [0.03, 0.045, 0.03], { segs: 7, steps: 2, side: [0, 0, 1] }), color: style.trim },
      { geo: limb([[0, 0.05, 0], [0, -0.12, 0]], [0.028, 0.03], { segs: 7, steps: 1 }), color: LEATHER },
      ball(0.05, { y: -0.14 }, style.trim),
    ])(rightArm, STEEL, { at: handOf(-1), turn: [0.5, 0, 0.3] });
    rounded([
      { geo: membrane(grown([...SHIELD].reverse(), 1.13), 0.06), color: style.trim },
      { geo: decal(DOME, { at: [0, 0, 0.1], outline: SHIELD, rings: 2, lift: 0.004 }), color: mixHex(style.armor, WHITE, 0.18) },
      { geo: decal(DOME, { at: [0, 0, 0.1], outline: oval(0.035, 0.22, 8), lift: 0.018 }), color: style.trim },
      { geo: decal(DOME, { at: [0, 0.05, 0.1], outline: oval(0.18, 0.035, 8), lift: 0.018 }), color: style.trim },
      ball(0.065, { y: 0.05, z: 0.105, sz: 0.6 }, WHITE),
    ])(leftArm, style.armor, shieldPlace());
  },
  'star-staff': ({ rightArm, style, orbitals }) => {
    const at = handOf(-1);
    rounded([
      { geo: limb([[0, -0.42, 0], [0.012, 0, 0], [-0.01, 0.42, 0], [0, 0.62, 0]], [0.034, 0.04, 0.036, 0.045], { segs: 7, steps: 2 }), color: WOOD },
      { geo: new TorusGeometry(0.2, 0.032, 6, 16, Math.PI * 1.3), y: 0.84, rz: -Math.PI * 1.15, color: style.trim },
      ball(0.055, { y: 0.64 }, style.trim),
    ])(rightArm, WOOD, { at, turn: STAFF_TURN });
    const shape = mergeParts([{ geo: membrane(starOutline(0.145), 0.07), z: -0.035 }]);
    orbitals.push(addPart(rightArm, shape, glowing(GOLD_STAR, 0.7), ...alongStaff(0.84)));
  },
  daggers: ({ rightArm, leftArm, style }) => {
    const blade = mergeParts([{ geo: limb([[0, 0.04, 0], [0.012, 0.2, 0], [0.0, 0.36, 0], [-0.05, 0.48, 0]], [[0.045, 0.02], [0.062, 0.022], [0.05, 0.018], [0.005, 0.005]], { segs: 7, steps: 2 }) }]);
    pair(rightArm, leftArm, blade, glowing(style.projColor, 0.45), [0.95, 0.35], [
      { geo: limb([[-0.09, 0.05, 0], [0, 0.03, 0], [0.09, 0.05, 0]], [0.02, 0.032, 0.02], { segs: 6, steps: 2, side: [0, 0, 1] }), color: 0xffe9ff },
      stick(0.03, -0.1, 0.026, BOOT), ball(0.036, { y: -0.12 }, style.trim),
    ]);
  },
  greatsword: ({ rightArm, style }) => {
    const place = { at: handOf(-1), turn: [0.45, 0, 0.32] };
    const blade = mergeParts([{ geo: limb([[0, 0.08, 0], [0, 0.4, 0], [0, 0.78, 0], [0, 1.02, 0]], [[0.09, 0.034], [0.11, 0.036], [0.125, 0.032], [0.008, 0.008]], { segs: 7, steps: 2 }) }]);
    addPart(rightArm, blade, glowing(style.projColor, 0.35), ...place.at, ...place.turn);
    rounded([
      { geo: limb([[-0.22, 0.14, 0], [0, 0.06, 0], [0.22, 0.14, 0]], [0.02, 0.06, 0.02], { segs: 7, steps: 2, side: [0, 0, 1] }), color: style.trim },
      stick(0.06, -0.2, 0.034, LEATHER), ball(0.06, { y: -0.22 }, style.trim), ball(0.045, { y: 0.07, z: 0.05 }, WHITE),
    ])(rightArm, style.trim, place);
  },
  bow: ({ rightArm, leftArm, style }) => {
    const wood = mixHex(style.armor, LEATHER, 0.55);
    rounded([
      { geo: limb([[0, -0.5, -0.1], [0, -0.42, 0.04], [0, -0.2, 0.12], [0, 0, 0.09], [0, 0.2, 0.12], [0, 0.42, 0.04], [0, 0.5, -0.1]], [0.016, 0.034, 0.042, 0.036, 0.042, 0.034, 0.016], { segs: 6, steps: 2 }), color: wood },
      { geo: limb([[0, -0.49, -0.1], [0, 0.49, -0.1]], [0.008, 0.008], { segs: 4, steps: 1 }), color: WHITE },
      ...[-0.5, 0.5].map((y) => ball(0.036, { y, z: -0.1 }, style.trim)), ball(0.05, { z: 0.09 }, style.trim),
    ])(leftArm, wood, { at: [handOf(1)[0], handOf(1)[1], handOf(1)[2] - 0.05], turn: [0, 0, -0.15] });
    rounded([
      { geo: limb([[0, 0, -0.26], [0, 0, 0.3]], [0.017, 0.017], { segs: 5, steps: 1 }), color: WOOD },
      { geo: new OctahedronGeometry(1, 0), z: 0.34, sx: 0.045, sy: 0.02, sz: 0.09, color: STEEL },
      ...[0, HALF_PI].map((rz) => ({ geo: new OctahedronGeometry(1, 0), z: -0.23, rz, sx: 0.055, sy: 0.01, sz: 0.08, color: style.trim })),
    ])(rightArm, WOOD, { at: handOf(-1), turn: [0, 0.15, 0] });
  },
  'sun-staff': ({ rightArm, style, orbitals }) => {
    const at = handOf(-1);
    const wood = mixHex(style.trim, WHITE, 0.25);
    rounded([
      { geo: limb([[0, -0.42, 0], [0, 0, 0], [0, 0.6, 0]], [0.032, 0.036, 0.04], { segs: 7, steps: 1 }), color: wood },
      { geo: new TorusGeometry(0.19, 0.03, 4, 14), y: 0.83, color: style.trim },
      ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return { geo: new OctahedronGeometry(1, 0), x: Math.sin(a) * 0.25, y: 0.83 + Math.cos(a) * 0.25, rz: -a, sx: 0.034, sy: 0.07, sz: 0.026, color: style.trim }; }),
      ball(0.05, { y: 0.61 }, style.trim),
    ])(rightArm, wood, { at, turn: STAFF_TURN });
    orbitals.push(addPart(rightArm, new SphereGeometry(0.115, 10, 8), glowing(style.projColor, 0.75), ...alongStaff(0.83)));
  },
  'hammer-shield': ({ rightArm, leftArm, style }) => {
    rounded([
      stick(0.66, -0.22, 0.036, WOOD),
      { geo: limb([[-0.2, 0.7, 0], [-0.12, 0.7, 0], [0.12, 0.7, 0], [0.2, 0.7, 0]], [0.12, 0.155, 0.155, 0.12], { segs: 8, steps: 1, side: [0, 0, 1] }), color: 0x8f9a86 },
      { geo: new TorusGeometry(0.155, 0.026, 4, 10), y: 0.7, ry: HALF_PI, color: 0x6fbf4a },
      ball(0.1, { x: 0.04, y: 0.83, sy: 0.45 }, 0x6fbf4a), ball(0.045, { y: -0.23 }, style.trim),
    ])(rightArm, WOOD, { at: handOf(-1), turn: [0.45, 0, 0.35] });
    rounded([
      { geo: new CylinderGeometry(0.29, 0.29, 0.06, 14), rx: HALF_PI, color: 0xa87444 },
      { geo: new TorusGeometry(0.29, 0.04, 4, 14), color: 0x6b4426 },
      { geo: membrane(MOTIFS.leaf(0.2), 0.03), z: 0.03, color: 0x6fbf4a },
      { geo: membrane(MOTIFS.leaf(0.17).map(([x, y]) => [x * 0.12, y]), 0.03), z: 0.045, color: style.trim },
    ])(leftArm, WOOD, shieldPlace());
  },
  'frost-scepter': ({ rightArm, style, orbitals }) => {
    const at = handOf(-1);
    const shaft = mixHex(style.trim, WHITE, 0.3);
    rounded([
      { geo: limb([[0, -0.42, 0], [0, 0, 0], [0, 0.58, 0]], [0.03, 0.034, 0.038], { segs: 7, steps: 1 }), color: shaft },
      ...SIDES.map((s) => ({ geo: limb([[0, 0.56, 0], [s * 0.17, 0.66, 0], [s * 0.19, 0.86, 0], [s * 0.1, 0.98, 0]], [0.03, 0.036, 0.028, 0.006], { segs: 6, steps: 2, side: [0, 0, 1] }), color: style.trim })),
      ball(0.052, { y: 0.58 }, mixHex(style.armor, WHITE, 0.2)),
    ])(rightArm, shaft, { at, turn: STAFF_TURN });
    const shard = mergeParts([{ geo: new OctahedronGeometry(0.11, 0), sy: 1.6 }]);
    orbitals.push(addPart(rightArm, shard, glowing(style.projColor, 0.6), ...alongStaff(0.82)));
  },
  'thunder-hammer': ({ rightArm, style }) => {
    const place = { at: handOf(-1), turn: [0.45, 0, 0.35] };
    rounded([
      stick(0.62, -0.24, 0.036, WOOD), ball(0.05, { y: -0.25 }, style.trim),
      { geo: limb([[-0.24, 0.7, 0], [-0.21, 0.7, 0], [0.21, 0.7, 0], [0.24, 0.7, 0]], [0.13, 0.155, 0.155, 0.13], { segs: 8, steps: 1, side: [0, 0, 1] }), color: 0xd8e2f4 },
      ...SIDES.map((s) => ({ geo: new TorusGeometry(0.155, 0.03, 4, 10), x: s * 0.16, y: 0.7, ry: HALF_PI, color: style.trim })),
    ])(rightArm, 0xd8e2f4, place);
    addPart(rightArm, mergeParts([{ geo: membrane(MOTIFS.bolt(0.13), 0.35), y: 0.7, z: -0.175 }]), glowing(0xffd23a, 0.7), ...place.at, ...place.turn);
  },
  harp: ({ leftArm, style }) => {
    rounded([
      { geo: limb([[-0.13, -0.24, 0], [0.06, -0.22, 0], [0.22, -0.02, 0], [0.24, 0.2, 0], [0.13, 0.33, 0]], [0.034, 0.05, 0.045, 0.036, 0.03], { segs: 7, steps: 2, side: [0, 0, 1] }), color: style.trim },
      { geo: limb([[0.13, 0.33, 0], [0.0, 0.26, 0], [-0.13, 0.32, 0], [-0.13, -0.24, 0]], [0.03, 0.036, 0.034, 0.034], { segs: 7, steps: 2, side: [0, 0, 1] }), color: style.trim },
      ...[[-0.06, -0.2, 0.27], [0.01, -0.19, 0.25], [0.08, -0.17, 0.28], [0.15, -0.1, 0.29]].map(([x, low, high]) => ({ geo: limb([[x, low, 0], [x, high, 0]], [0.007, 0.007], { segs: 3, steps: 1, side: [0, 0, 1] }), color: WHITE })),
      ball(0.055, { x: -0.13, y: 0.34 }, style.projColor), ball(0.05, { x: 0.14, y: 0.34 }, style.projColor),
    ])(leftArm, style.trim, { at: [handOf(1)[0] - 0.02, handOf(1)[1] + 0.1, handOf(1)[2] + 0.08], turn: [0, 0.3, 0] });
  },
  'storm-blades': ({ rightArm, leftArm, style }) => {
    const blade = mergeParts([{ geo: limb([[0, 0.05, 0], [0.02, 0.28, 0], [0.0, 0.52, 0], [-0.08, 0.7, 0]], [[0.04, 0.02], [0.058, 0.022], [0.052, 0.018], [0.005, 0.005]], { segs: 6, steps: 2 }) }]);
    pair(rightArm, leftArm, blade, glowing(style.projColor, 0.5), [0.8, 0.35], [
      { geo: new TorusGeometry(0.07, 0.022, 4, 9), y: 0.05, rx: HALF_PI, color: style.trim },
      stick(0.05, -0.11, 0.026, BOOT), ball(0.036, { y: -0.12 }, style.trim),
    ]);
  },
  'trident-shell': ({ rightArm, leftArm, style }) => {
    const place = { at: handOf(-1), turn: [0.2, 0, 0.36] };
    rounded([
      { geo: limb([[0, -0.42, 0], [0, 0.6, 0]], [0.032, 0.038], { segs: 7, steps: 1 }), color: mixHex(style.trim, BLACK, 0.25) }, ball(0.055, { y: 0.6 }, 0xff9db0),
    ])(rightArm, style.trim, place);
    addPart(rightArm, mergeParts([
      { geo: limb([[0, 0.6, 0], [0, 0.86, 0], [0, 1.04, 0]], [0.034, 0.046, 0.006], { segs: 6, steps: 1 }) },
      ...SIDES.map((s) => ({ geo: limb([[0, 0.64, 0], [s * 0.15, 0.7, 0], [s * 0.16, 0.86, 0], [s * 0.13, 0.98, 0]], [0.034, 0.036, 0.04, 0.006], { segs: 6, steps: 2, side: [0, 0, 1] }) })),
    ]), glowing(style.projColor, 0.4), ...place.at, ...place.turn);
    rounded([
      { geo: membrane(grown(SCALLOP, 1.08), 0.05), color: 0xe0607c },
      { geo: decal(DOME, { at: [0, 0, 0.1], outline: SCALLOP, rings: 2 }), color: 0xffa9b8 },
      ...[-0.6, -0.2, 0.2, 0.6].map((a) => ({ geo: decal(DOME, { at: [Math.sin(a) * 0.12, Math.cos(a) * 0.12 - 0.08, 0.1], up: [Math.sin(a), Math.cos(a), 0], outline: oval(0.012, 0.15, 6), lift: 0.018 }), color: 0xe0607c })),
      ball(0.06, { y: -0.23, z: 0.08 }, WHITE),
    ])(leftArm, 0xffa9b8, shieldPlace());
  },
  cannon: ({ rightArm, style }) => {
    const place = { at: [handOf(-1)[0], handOf(-1)[1] + 0.03, handOf(-1)[2] + 0.1], turn: [-0.05, 0.1, 0] };
    const along = [0, 1, 0];
    rounded([
      { geo: limb([[0, 0, -0.3], [0, 0, -0.22], [0, 0, 0.1], [0, 0, 0.3], [0, 0, 0.38]], [0.08, 0.15, 0.145, 0.125, 0.165], { segs: 10, steps: 1, side: along }), color: 0x4a566e },
      { geo: new TorusGeometry(0.15, 0.028, 4, 12), z: -0.06, color: style.trim }, { geo: new TorusGeometry(0.135, 0.028, 4, 12), z: 0.2, color: style.trim },
      { geo: new TorusGeometry(0.15, 0.03, 5, 12), z: 0.38, color: style.trim }, ball(0.05, { z: -0.32 }, style.trim),
    ])(rightArm, 0x4a566e, place);
    addPart(rightArm, mergeParts([{ geo: new SphereGeometry(0.115, 10, 6), z: 0.37 }]), glowing(0xff8a2a, 1), ...place.at, ...place.turn);
  },
};

export function attachWeapon(kind, context) {
  const build = WEAPONS[kind];
  if (!build) throw new Error(`missing appearance: weapon ${kind}`);
  build(context);
}
