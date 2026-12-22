// Coral Crab (6-1), parts: the overlapping carapace plates, belly and mouth, jointed legs, the two uneven claws, and the
// reef that grows on its back. All of them are merge parts, built once and handed to vertexMesh by the model file.
import { ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, SphereGeometry } from '../vendor/three-slim.js';
import { vertexMesh } from '../model-kit.js';
import { mixHex } from '../palette.js';
import { limb, sculpt } from '../sculpt.js';
import { seededRand } from '../textures.js';
import { BLACK, TAU } from '../constants.js';
import { SEA_COLORS as C, pivotAt } from './sea-ruins-parts.js';

export const CRAB = Object.freeze({
  shell: 0xf0505a, shellDark: 0xb02440, shellRim: 0xffb494, belly: 0xf0c8b0, bellyShade: 0xb06a60,
  joint: 0x5e1a2c, tooth: 0xfff0dc, tip: 0x3c1220, mouth: 0x2a0a14, barnacle: 0xe6dccb, barnacleDark: 0x6a5a58,
});

const clamp01 = (n) => Math.min(1, Math.max(0, n));

// ---------------------------------------------------------------- carapace

// Three plates, each tucked under the one before it: [rx, ry, rz, y, z].
const PLATES = [[1.62, 0.92, 0.95, 1.5, 0.38], [1.78, 0.96, 0.95, 1.46, -0.18], [1.48, 0.8, 0.85, 1.36, -0.78]];
const PLATE_DETAIL = [[28, 13], [24, 11], [24, 11]]; // sphere segments, front plate first
const RIM = { lobes: 13, depth: 0.05, band: 0.3 };
const RIDGE = { width: 0.24, height: 0.11 };
const HUMP = { x: 0.62, spread: 0.13, height: 0.13 };

function plate([rx, ry, rz], detail) {
  return sculpt(new SphereGeometry(1, ...detail), (v) => {
    const angle = Math.atan2(v.z, v.x);
    const rim = 1 + RIM.depth * Math.cos(angle * RIM.lobes) * Math.exp(-((v.y / RIM.band) ** 2));
    const crown = v.y > 0 ? RIDGE.height * Math.exp(-((v.x / RIDGE.width) ** 2)) + HUMP.height * Math.exp(-(((Math.abs(v.x) - HUMP.x) ** 2) / HUMP.spread)) : 0;
    const under = v.y < 0 ? 0.42 : 1; // flat below, domed above
    v.set(v.x * rx * rim, v.y * ry * under + crown * v.y, v.z * rz * rim);
  });
}

// Darker towards the rim and in the hollows between the humps, with a pale edge like a worn shell.
function shellPaint({ x, y, z }) {
  const height = clamp01((y - 1.25) / 1.1);
  const mottle = 0.5 + 0.5 * Math.sin(x * 5.1 + z * 2.3) * Math.sin(z * 6.7 - x * 1.9);
  const base = mixHex(CRAB.shellDark, CRAB.shell, clamp01(0.15 + height * 1.05 + (mottle - 0.5) * 0.4));
  return mixHex(base, CRAB.shellRim, clamp01((height - 0.72) * 1.6) * 0.55);
}

// Blunt spikes round the edge, longest at the shoulders.
function rimSpikes() {
  return [-1, 1].flatMap((side) => Array.from({ length: 6 }, (_, i) => {
    const angle = -0.75 + i * 0.36;
    const [x, z] = [side * Math.cos(angle) * 1.74, Math.sin(angle) * -1.2 - 0.12];
    const length = 0.5 - Math.abs(i - 2) * 0.05;
    const out = [side * Math.cos(angle), Math.sin(angle) * -0.8];
    return {
      geo: limb([[x, 1.42, z], [x + out[0] * length * 0.6, 1.5, z + out[1] * length * 0.6], [x + out[0] * length, 1.66, z + out[1] * length]], [0.19, 0.12, 0.015], { segs: 6, steps: 1, side: [0, 1, 0] }),
      paint: ({ y }) => mixHex(CRAB.shellDark, CRAB.shellRim, clamp01((y - 1.4) / 0.26)),
    };
  }));
}

// A heavy brow of shell above the eye stalks: low in the middle, high outside, so the crab scowls.
function brow() {
  return [-1, 1].map((side) => ({
    geo: limb([[side * 0.02, 1.98, 1.2], [side * 0.48, 2.2, 1.12], [side * 0.98, 2.24, 0.85], [side * 1.36, 1.98, 0.55]], [0.13, 0.17, 0.16, 0.07], { segs: 8, steps: 3, side: [0, 0, 1] }),
    paint: ({ y }) => mixHex(CRAB.shellDark, CRAB.shell, clamp01((y - 1.9) / 0.4)),
  }));
}

export function carapaceParts() {
  const plates = PLATES.map((spec, i) => ({ geo: plate(spec, PLATE_DETAIL[i]), y: spec[3], z: spec[4], paint: shellPaint }));
  return [...plates, ...rimSpikes(), ...brow()];
}

// ---------------------------------------------------------------- belly, mouth and legs

const BELLY_BANDS = 3;

export function bellyParts() {
  const bands = Array.from({ length: BELLY_BANDS }, (_, i) => ({
    geo: new SphereGeometry(1, 14, 6), y: 1.02 - i * 0.1, z: 0.42 - i * 0.4, sx: 1.36 - i * 0.12, sy: 0.4, sz: 0.62, gradient: [CRAB.bellyShade, CRAB.belly],
  }));
  const mouth = { geo: new SphereGeometry(1, 10, 6), y: 1.16, z: 1.02, sx: 0.5, sy: 0.24, sz: 0.24, color: CRAB.mouth };
  // Mouth legs folded over the mouth like a pair of shutters, with small feelers below.
  const shutters = [-1, 1].flatMap((side) => [
    { geo: limb([[side * 0.52, 1.36, 1.02], [side * 0.36, 1.12, 1.3], [side * 0.1, 0.92, 1.26]], [[0.17, 0.1], [0.19, 0.11], [0.06, 0.05]], { segs: 7, steps: 2 }), gradient: [CRAB.bellyShade, CRAB.shellRim] },
    { geo: limb([[side * 0.66, 1.2, 0.95], [side * 0.62, 0.84, 1.2], [side * 0.36, 0.66, 1.24]], [0.09, 0.08, 0.03], { segs: 5, steps: 2 }), gradient: [CRAB.joint, CRAB.shell] },
  ]);
  return [...bands, mouth, ...shutters];
}

// Walking legs, front to back: [z at the hip, how far back the foot stands, reach].
const LEGS = [[0.42, 0.75, 0.93], [-0.02, 0.2, 1], [-0.45, -0.5, 1], [-0.85, -1.15, 0.9]];

// Hip to knee (flat and strong), knee to ankle, then a pointed foot; a dark membrane shows at each joint.
export function legParts() {
  return [-1, 1].flatMap((side) => LEGS.flatMap(([hip, foot, reach]) => {
    const at = (x, y, share) => [side * x * reach, y, hip + foot * share];
    const [a, b, c, d] = [at(1.15, 1.08, 0), at(2.0, 1.82, 0.35), at(2.55, 0.98, 0.75), at(2.74, 0.02, 1)];
    const segment = (points, radii) => ({
      geo: limb(points, radii, { segs: 7, steps: 2, side: [0, 0, 1] }),
      paint: ({ y }) => mixHex(CRAB.shellDark, CRAB.shellRim, clamp01(y / 2.1) * 0.75),
    });
    const between = (p, q, t, lift = 0) => p.map((n, i) => n + (q[i] - n) * t + (i === 1 ? lift : 0));
    const joint = (at_, size) => ({ geo: new SphereGeometry(size, 6, 4), x: at_[0], y: at_[1], z: at_[2], color: CRAB.joint });
    return [
      segment([a, between(a, b, 0.55, 0.12), b], [[0.17, 0.13], [0.24, 0.16], [0.15, 0.12]]),
      joint(b, 0.125),
      segment([between(b, c, 0.06), between(b, c, 0.5, 0.06), c], [[0.16, 0.12], [0.17, 0.12], [0.11, 0.09]]),
      joint(c, 0.095),
      { geo: limb([between(c, d, 0.05), between(c, d, 0.45), d], [0.11, 0.09, 0.012], { segs: 6, steps: 1, side: [0, 0, 1] }), paint: ({ y }) => mixHex(CRAB.tip, CRAB.shell, clamp01((y - 0.15) / 0.6)) },
    ];
  }));
}

// ---------------------------------------------------------------- reef on the back

const REEF_SEED = 88;
// Coral stems: [x, z, height, colour, tip colour].
const STEMS = [
  [-0.78, -0.4, 1.6, C.coralTeal, C.coralTealLight], [0.6, -0.55, 1.75, C.coralPink, 0xffe0d8], [-0.05, -0.95, 1.2, C.violet, 0xe0ccff],
  [1.14, -0.42, 0.95, C.coralTeal, C.coralTealLight],
];

const shellTop = (x, z) => 1.42 + 0.92 * Math.sqrt(Math.max(0, 1 - (x / 1.8) ** 2 - ((z + 0.2) / 1.35) ** 2));

// One coral: a stem that forks twice, every branch ending in a pale knob.
function coralTree(rand, [x, z, height, color, tip]) {
  const parts = [];
  const root = shellTop(x, z) - 0.12;
  const grow = (from, heading, lean, length, radius, depth) => {
    const reach = Math.sin(lean) * length;
    const to = [from[0] + Math.cos(heading) * reach, from[1] + Math.cos(lean) * length, from[2] + Math.sin(heading) * reach * 0.7];
    const mid = from.map((n, i) => (n + to[i]) / 2 + (i === 1 ? -0.03 : Math.sin(heading + i) * length * 0.08));
    parts.push({ geo: limb([from, mid, to], [radius, radius * 0.75, radius * 0.6], { segs: 5, steps: 1, side: [0.3, 0.1, 1] }), paint: ({ y }) => mixHex(mixHex(color, BLACK, 0.35), tip, clamp01((y - root) / height)) });
    if (depth === 0) {
      parts.push({ geo: new IcosahedronGeometry(radius * 0.95, 0), x: to[0], y: to[1], z: to[2], color: tip });
      return;
    }
    for (const turn of [0, 2.4]) grow(to, heading + turn + rand() * 0.8, 0.42 + rand() * 0.4, length * 0.72, radius * 0.72, depth - 1);
  };
  grow([x, root, z], rand() * TAU, 0.12, height * 0.42, 0.13, 2);
  return parts;
}

export function reefParts() {
  const rand = seededRand(REEF_SEED);
  return STEMS.flatMap((stem) => coralTree(rand, stem));
}

// Barnacles in clumps: little open volcanoes with a dark mouth.
const CLUMPS = [[-1.05, 0.25, 6], [0.98, 0.18, 6], [0.1, -0.35, 4], [1.2, -0.85, 3]];

const PLATE_LIFT = 0.13; // the overlapping plates stand this far over the plain dome of shellTop

export function barnacleParts() {
  const rand = seededRand(REEF_SEED + 1);
  return CLUMPS.flatMap(([cx, cz, count]) => Array.from({ length: count }, () => {
    const [x, z] = [cx + (rand() - 0.5) * 0.62, cz + (rand() - 0.5) * 0.5];
    const size = 0.11 + rand() * 0.11;
    const place = { x, y: shellTop(x, z) + PLATE_LIFT + size * 0.3, z, rz: -x * 0.4, rx: z * 0.35 };
    return [
      { geo: new CylinderGeometry(size * 0.5, size, size * 1.3, 7), ...place, gradient: [CRAB.barnacleDark, CRAB.barnacle] },
      { geo: new CylinderGeometry(size * 0.34, size * 0.34, size * 1.36, 5), ...place, color: CRAB.mouth },
    ];
  }).flat());
}

// Jellyfish-blue anemones between the corals, the only part that glows: a ring of soft arms each.
export function anemoneParts() {
  return [[-0.28, 0.02, 0.36], [0.42, 0.12, 0.3], [0.2, -0.5, 0.28]].flatMap(([x, z, size]) => {
    const y = shellTop(x, z) - 0.04;
    return Array.from({ length: 7 }, (_, i) => {
      const heading = (i / 7) * TAU;
      const [dx, dz] = [Math.cos(heading) * size, Math.sin(heading) * size];
      return { geo: limb([[x, y, z], [x + dx * 0.55, y + size * 0.8, z + dz * 0.55], [x + dx, y + size * 1.05, z + dz]], [0.05, 0.045, 0.03], { segs: 4, steps: 1, side: [0.3, 0.1, 1] }), gradient: [C.jellyDeep, C.pearl] };
    });
  });
}

// ---------------------------------------------------------------- claws

const SHOULDER = { x: 1.34, y: 1.3, z: 0.72 };
const ELBOW = [0.62, 0.1, 0.42];
const WRIST = [0.5, 0.02, 0.98];
const FINGER = { teeth: 4, hinge: [0, 0.2, 0.42] };

// A curved finger from the palm to a dark tip, `up` = 1 above the bite and -1 below it, with teeth along the bite.
// `base` is how far along the bite the finger is placed, because `paint` sees placed positions.
function fingerParts(up, base = 0) {
  const curve = [[0, up * 0.12, 0], [0, up * 0.36, 0.42], [0, up * 0.3, 0.84], [0, up * 0.03, 1.18]];
  const radii = [[0.2, 0.2], [0.18, 0.2], [0.13, 0.15], [0.015, 0.02]];
  const teeth = Array.from({ length: FINGER.teeth }, (_, i) => {
    const z = 0.26 + i * 0.2;
    const size = 0.095 - i * 0.01;
    return { geo: new ConeGeometry(size, 0.2, 6), y: up * (0.17 - Math.abs(i - 2) * 0.012), z, rx: up > 0 ? Math.PI : 0, color: CRAB.tooth };
  });
  return [
    { geo: limb(curve, radii, { segs: 8, steps: 2 }), paint: ({ z }) => mixHex(CRAB.shell, CRAB.tip, clamp01((z - base - 0.55) / 0.5)) },
    ...teeth,
  ];
}

function palmPaint({ y, z }) {
  return mixHex(CRAB.shellDark, CRAB.shellRim, clamp01((y + 0.45) / 1.1) * 0.8 + clamp01(z) * 0.1);
}

function palmParts() {
  const palm = sculpt(new SphereGeometry(1, 16, 10), (v) => {
    const knuckle = 1 + 0.1 * Math.exp(-(((v.z - 0.45) ** 2) + (v.y - 0.5) ** 2) / 0.12);
    v.set(v.x * 0.42 * knuckle, v.y * 0.55 * knuckle, v.z * 0.66);
  });
  const bumps = [[0.55, -0.2], [0.58, 0.08], [0.48, 0.34]].map(([y, z]) => ({ geo: new ConeGeometry(0.1, 0.24, 6), y, z, color: CRAB.shellRim }));
  return [{ geo: palm, paint: palmPaint }, ...bumps, ...fingerParts(-1, FINGER.hinge[2]).map((part) => ({ ...part, y: (part.y ?? 0) - 0.12, z: (part.z ?? 0) + FINGER.hinge[2] }))];
}

// One claw arm. `size` makes the crusher bigger than the cutter. Returns the arm and the hinge of its moving finger.
export function buildClaw(body, flash, side, size) {
  const arm = new Group();
  arm.position.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
  body.add(arm);
  const flip = ([x, y, z]) => [side * x, y, z];
  const paint = ({ y }) => mixHex(CRAB.shellDark, CRAB.shellRim, clamp01((y + 0.35) / 0.8) * 0.8);
  vertexMesh(arm, [
    { geo: new SphereGeometry(0.3, 8, 6), color: CRAB.joint },
    { geo: limb([[0, 0, 0], flip([0.34, 0.12, 0.14]), flip(ELBOW)], [0.24, 0.32, 0.25], { segs: 9, steps: 2, side: [0, 1, 0] }), paint },
    { geo: new SphereGeometry(0.22, 8, 5), x: side * ELBOW[0], y: ELBOW[1], z: ELBOW[2], color: CRAB.joint },
    { geo: limb([flip([ELBOW[0], ELBOW[1], ELBOW[2] + 0.06]), flip([0.6, 0.12, 0.72]), flip(WRIST)], [0.21, 0.29, 0.2], { segs: 9, steps: 2, side: [0, 1, 0] }), paint },
    { geo: new SphereGeometry(0.2, 8, 5), x: side * WRIST[0], y: WRIST[1], z: WRIST[2], color: CRAB.joint },
  ], { baseColor: CRAB.shell, roughness: 0.38, metalness: 0.05, detail: 'shell' }, flash);
  const hand = pivotAt(arm, flip([WRIST[0] - 0.06, WRIST[1] + 0.06, WRIST[2] + 0.42 * size]));
  hand.rotation.set(-0.28, -side * 0.42, side * 0.3, 'YXZ');
  hand.scale.setScalar(size);
  const shell = { baseColor: CRAB.shell, roughness: 0.32, metalness: 0.05, detail: 'shell' };
  vertexMesh(hand, palmParts(), shell, flash);
  const finger = pivotAt(hand, FINGER.hinge);
  vertexMesh(finger, fingerParts(1), shell, flash);
  return { arm, finger };
}
