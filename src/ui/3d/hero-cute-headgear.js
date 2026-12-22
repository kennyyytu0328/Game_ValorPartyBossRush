// Headgear of the hero rig (hero-cute.js): what sits on the hair, and the scarf or band that goes with it. Each entry gets the
// hero's style row and returns merge parts. World units, facing +Z; the parts ride on the head.
import { CircleGeometry, CylinderGeometry, OctahedronGeometry, SphereGeometry, TorusGeometry } from './vendor/three-slim.js';
import { blend, carve, ellipsoid, meshField, once, seam, taper } from './blend.js';
import { membrane } from './model-kit.js';
import { limb, sculpt } from './sculpt.js';
import { mixHex } from './palette.js';
import { BLACK, TAU, WHITE } from './constants.js';
import { MOTIFS } from './hero-cute-motifs.js';

const HALF_PI = Math.PI / 2;
const SIDES = [-1, 1];
const GOLD = 0xffd86a;
const ICE = 0x9fe8ff;
const BRONZE = 0x9a6a42;
const HELMET_TILT = 0.3;

const orb = (radius, place, color) => ({ geo: new SphereGeometry(radius, 8, 5), ...place, color });
const gem = (radius, place, color) => ({ geo: new OctahedronGeometry(radius, 0), ...place, color });
const badge = (motif, size, place, color) => ({ geo: membrane(MOTIFS[motif](size), 0.03), ...place, color });
// A band round the head, tilted up at the front.
const band = (color, { y = 1.41, tube = 0.034, tilt = 0.24, radius = 0.462 } = {}) => ({ geo: new TorusGeometry(radius, tube, 4, 16), y, z: -0.03, rx: HALF_PI - tilt, sz: 1.5, sy: 0.95, color });
const BROW_FRONT = { y: 1.525, z: 0.425 };

const helmetShell = (color, rim) => [
  { geo: new SphereGeometry(1, 16, 5, 0, TAU, 0, HALF_PI * 0.92), y: 1.31, z: -0.06, rx: -HELMET_TILT, sx: 0.49, sy: 0.44, sz: 0.48, color },
  { geo: new TorusGeometry(0.485, 0.036, 4, 16), y: 1.345, z: -0.045, rx: HALF_PI - HELMET_TILT, sy: 0.98, color: rim },
  ...SIDES.map((s) => ({ geo: new SphereGeometry(0.075, 6, 4), x: s * 0.485, y: 1.32, z: -0.04, sx: 0.5, color: rim })),
];

function pointedHat(cloth, trim, ornaments) {
  return [
    { geo: sculpt(new CylinderGeometry(0.66, 0.68, 0.05, 22), (v) => { v.y += 0.06 * Math.sin(Math.atan2(v.z, v.x) * 2 + 0.6) * (Math.hypot(v.x, v.z) / 0.66); }), y: 1.47, z: -0.05, rx: -0.14, color: cloth },
    { geo: limb([[0, 1.42, -0.04], [0, 1.62, -0.07], [0.02, 1.86, -0.12], [0.1, 2.06, -0.22], [0.25, 2.15, -0.34], [0.36, 2.06, -0.4]], [0.43, 0.37, 0.24, 0.15, 0.09, 0.025], { segs: 12, steps: 2 }), color: cloth },
    { geo: new TorusGeometry(0.4, 0.05, 4, 16), y: 1.55, z: -0.055, rx: HALF_PI - 0.14, color: trim },
    ...ornaments,
  ];
}

// ---- hood -------------------------------------------------------------------------------------------

const HOOD_BODY = blend([
  ellipsoid([0, 1.27, -0.04], [0.535, 0.49, 0.5]),
  ellipsoid([0, 0.99, -0.12], [0.43, 0.24, 0.33]),
  taper([0, 1.6, -0.2], [0, 1.74, -0.52], 0.2, 0.05),
], 0.1);
const HOOD_WINDOW = ellipsoid([0, 1.14, 0.5], [0.4, 0.37, 0.42]);
const hoodSkin = once(() => meshField(carve(HOOD_BODY, HOOD_WINDOW, 0.03), { min: [-0.7, 0.6, -0.78], max: [0.7, 1.94, 0.66], step: 0.162 }));
const RIM_POINTS = 13;
const hoodRim = once(() => {
  const at = Array.from({ length: RIM_POINTS + 1 }, (_, i) => {
    const a = ((i % RIM_POINTS) / RIM_POINTS) * TAU;
    return seam(HOOD_BODY, HOOD_WINDOW, [Math.sin(a) * 0.36, 1.16 + Math.cos(a) * 0.36, 0.25]);
  });
  return limb(at, at.map(() => 0.034), { segs: 4, steps: 1, side: [0.02, 0.03, 1] });
});
const hood = (color, rim) => [{ geo: hoodSkin(), color }, { geo: hoodRim(), color: rim }];

// ---- scarf ------------------------------------------------------------------------------------------

const scarf = (trim) => [
  { geo: new TorusGeometry(0.27, 0.095, 5, 12), y: 0.83, z: 0.03, rx: HALF_PI + 0.12, color: trim },
  { geo: limb([[-0.1, 0.84, -0.26], [-0.24, 0.8, -0.5], [-0.34, 0.86, -0.72], [-0.44, 0.76, -0.9]], [[0.07, 0.04], [0.1, 0.03], [0.11, 0.03], [0.08, 0.015]], { segs: 5, steps: 2 }), color: trim },
  { geo: limb([[0.04, 0.82, -0.26], [-0.04, 0.68, -0.48], [-0.1, 0.7, -0.66], [-0.14, 0.58, -0.8]], [[0.06, 0.04], [0.085, 0.03], [0.09, 0.03], [0.06, 0.015]], { segs: 5, steps: 2 }), color: mixHex(trim, BLACK, 0.22) },
];

// ---- crowns, wings, horns ---------------------------------------------------------------------------

// Points standing on the band, tallest at the front.
function crownPoints(count, tall, short, color) {
  return Array.from({ length: count }, (_, i) => {
    const a = ((i - (count - 1) / 2) / count) * (count > 5 ? TAU : 2.1);
    const height = short + (tall - short) * ((1 + Math.cos(a)) / 2) ** 2;
    const y = 1.41 + 0.11 * Math.cos(a) + height * 0.42;
    return { geo: new OctahedronGeometry(1, 0), x: Math.sin(a) * 0.45, y, z: -0.03 + Math.cos(a) * 0.43, ry: a, sx: 0.07, sy: height * 0.62, sz: 0.045, color };
  });
}

const headWing = (s, color, tip) => [[0.34, 0.5, 0.075], [0.29, 0.34, 0.066], [0.22, 0.19, 0.055]].map(([out, up, width], i) => ({
  geo: limb([[s * 0.46, 1.4 - i * 0.05, -0.02], [s * (0.5 + out * 0.45), 1.42 + up * 0.45 - i * 0.05, -0.08], [s * (0.46 + out), 1.4 + up - i * 0.05, -0.2]], [[0.03, 0.05], [0.022, width], [0.005, 0.01]], { segs: 6, steps: 2, side: [0, 0, 1] }), color: i ? color : tip,
}));

const branch = (points, radii) => ({ geo: limb(points, radii, { segs: 5, steps: 1 }), color: BRONZE });
const antler = (s) => [
  branch([[s * 0.2, 1.56, 0.02], [s * 0.32, 1.76, 0], [s * 0.36, 1.94, 0.04], [s * 0.5, 2.1, 0.06]], [0.055, 0.05, 0.042, 0.012]),
  branch([[s * 0.33, 1.78, 0], [s * 0.48, 1.84, 0.02], [s * 0.58, 1.94, 0.04]], [0.04, 0.034, 0.01]),
  branch([[s * 0.36, 1.92, 0.04], [s * 0.3, 2.04, 0.08], [s * 0.3, 2.12, 0.1]], [0.036, 0.028, 0.01]),
];
const leafAt = (a, color) => ({ geo: new OctahedronGeometry(1, 0), x: Math.sin(a) * 0.475, y: 1.43 + 0.11 * Math.cos(a), z: -0.03 + Math.cos(a) * 0.45, ry: a + 0.9, rx: 0.5, sx: 0.045, sy: 0.022, sz: 0.1, color });
const horn = (s) => ({ geo: limb([[s * 0.4, 1.46, -0.02], [s * 0.58, 1.54, 0], [s * 0.66, 1.7, 0.03], [s * 0.6, 1.86, 0.06]], [0.085, 0.078, 0.055, 0.008], { segs: 5, steps: 2 }), color: 0xf3ead2 });

const HEADGEAR = {
  // An open helmet pushed back over the hair, with a brow gem and a curling plume.
  helm: ({ armor, trim, cape }) => [
    ...helmetShell(mixHex(armor, WHITE, 0.12), trim),
    { geo: limb([[0, 1.7, 0.2], [0, 1.76, -0.05], [0, 1.64, -0.34], [0, 1.4, -0.52]], [[0.03, 0.03], [0.045, 0.06], [0.05, 0.06], [0.03, 0.03]], { segs: 4, steps: 2 }), color: trim },
    { geo: limb([[0, 1.74, 0.16], [0, 1.92, -0.06], [0, 1.85, -0.36], [0, 1.58, -0.6], [0, 1.42, -0.62]], [[0.035, 0.03], [0.09, 0.1], [0.11, 0.13], [0.08, 0.1], [0.01, 0.01]], { segs: 6, steps: 2 }), color: mixHex(cape, 0xff5a5a, 0.85) },
    orb(0.06, { y: 1.5, z: 0.41, sz: 0.6 }, 0x7fe0ff),
  ],
  // The same helmet with a fish fin down the middle and fins for ears.
  finHelm: ({ armor, trim }) => [
    ...helmetShell(mixHex(armor, WHITE, 0.16), trim),
    { geo: membrane([[0.24, 0], [0.3, 0.16], [0.16, 0.15], [0.12, 0.34], [-0.02, 0.24], [-0.12, 0.38], [-0.22, 0.2], [-0.38, 0.24], [-0.4, 0.02], [-0.48, -0.16], [-0.36, -0.3], [-0.1, -0.05]], 0.05), x: 0.025, y: 1.72, z: -0.05, ry: -HALF_PI, color: 0xff9db0 },
    ...SIDES.map((s) => ({ geo: membrane([[0, -0.08], [0.2, -0.04], [0.14, 0.04], [0.24, 0.14], [0.12, 0.15], [0.1, 0.26], [0, 0.1]].map(([x, y]) => [s * x, y]), 0.03), x: s * 0.48, y: 1.32, z: -0.05, ry: s * 0.5, color: 0xff9db0 })),
    orb(0.06, { y: 1.5, z: 0.41, sz: 0.6 }, 0xfff4f0),
  ],
  wizard: ({ armor, trim }) => pointedHat(mixHex(armor, WHITE, 0.14), trim, [
    badge('star', 0.13, { y: 1.62, z: 0.375, rx: -0.3 }, GOLD),
    badge('star', 0.07, { x: 0.24, y: 1.76, z: 0.13, ry: 0.9, rx: -0.4 }, GOLD),
    badge('star', 0.06, { x: -0.21, y: 1.82, z: 0.1, ry: -0.9, rx: -0.4 }, GOLD),
    badge('star', 0.09, { x: 0.36, y: 1.94, z: -0.42 }, GOLD),
  ]),
  moonHat: ({ armor, trim }) => pointedHat(mixHex(armor, WHITE, 0.2), trim, [
    badge('moon', 0.17, { y: 1.65, z: 0.375, rx: -0.3 }, 0xfff3c4),
    badge('moon', 0.1, { x: 0.36, y: 1.94, z: -0.42 }, 0xfff3c4),
    orb(0.03, { x: 0.22, y: 1.77, z: 0.15 }, WHITE), orb(0.026, { x: -0.19, y: 1.83, z: 0.13 }, WHITE),
  ]),
  // A hood with a long feather.
  hood: ({ armor, trim }) => [
    ...hood(mixHex(armor, WHITE, 0.2), trim),
    { geo: limb([[0.44, 1.48, -0.02], [0.54, 1.68, -0.14], [0.6, 1.9, -0.34]], [[0.015, 0.02], [0.018, 0.085], [0.004, 0.01]], { segs: 6, steps: 2, side: [0, 0, 1] }), color: 0xff6a4a },
    { geo: limb([[0.45, 1.45, -0.06], [0.52, 1.56, -0.22], [0.54, 1.68, -0.4]], [[0.015, 0.02], [0.016, 0.065], [0.004, 0.01]], { segs: 6, steps: 2, side: [0, 0, 1] }), color: GOLD },
  ],
  // A hood with a gold crest and a red stone on the brow.
  crestHood: ({ armor, trim }) => [
    ...hood(mixHex(armor, WHITE, 0.1), trim),
    { geo: new OctahedronGeometry(1, 0), y: 1.67, z: 0.36, rx: -0.4, sx: 0.09, sy: 0.17, sz: 0.04, color: trim },
    gem(0.05, { y: 1.64, z: 0.405 }, 0xff5a7a),
  ],
  // Shadow Blade: hood, scarf up to the mask, and a ribbon round the ponytail that comes out of the hood.
  ninja: ({ armor, trim }) => [
    ...hood(mixHex(armor, WHITE, 0.24), trim), ...scarf(trim),
    { geo: new TorusGeometry(0.095, 0.042, 4, 8), y: 1.58, z: -0.51, rx: 0.5, color: trim },
  ],
  scarf: ({ trim }) => scarf(trim),
  halo: () => [{ geo: new TorusGeometry(0.33, 0.04, 5, 18), y: 1.9, z: -0.06, rx: HALF_PI - 0.18, color: GOLD }],
  antlers: ({ cape, trim }) => [
    ...SIDES.flatMap(antler), band(mixHex(cape, BLACK, 0.1)),
    ...Array.from({ length: 10 }, (_, i) => leafAt((i / 10) * TAU, i % 2 ? 0x6fbf4a : trim)),
  ],
  crown: ({ trim }) => [band(mixHex(trim, WHITE, 0.4)), ...crownPoints(9, 0.5, 0.2, ICE), orb(0.055, { ...BROW_FRONT, sz: 0.6 }, 0xff8ad0)],
  tiara: ({ trim }) => [band(trim), ...crownPoints(3, 0.34, 0.2, 0x4fb4f5), gem(0.055, { y: 1.53, z: 0.44 }, 0x1f7fd8)],
  circlet: ({ trim }) => [
    band(trim), orb(0.085, { y: 1.55, z: 0.42, sz: 0.7 }, 0x4fe0b0),
    ...SIDES.map((s) => ({ geo: limb([[s * 0.1, 1.54, 0.4], [s * 0.24, 1.62, 0.32], [s * 0.36, 1.62, 0.2]], [[0.03, 0.02], [0.045, 0.02], [0.006, 0.006]], { segs: 5, steps: 2 }), color: 0x4fe0b0 })),
  ],
  // The valkyrie's gold band with a wing on each side.
  wings: ({ trim }) => [band(trim, { tube: 0.045 }), ...SIDES.flatMap((s) => headWing(s, 0xfff6da, WHITE)), badge('bolt', 0.13, { y: 1.53, z: 0.43, rx: -0.2 }, 0x5f8cff)],
  beret: ({ cape, trim }) => [
    { geo: new SphereGeometry(1, 14, 7), x: -0.08, y: 1.63, z: -0.06, rz: 0.24, rx: -0.12, sx: 0.5, sy: 0.17, sz: 0.48, color: mixHex(cape, WHITE, 0.18) },
    band(trim, { y: 1.5, radius: 0.4, tilt: 0.12 }),
    badge('star', 0.1, { x: 0.22, y: 1.6, z: 0.34, ry: 0.5 }, GOLD),
    { geo: limb([[0.3, 1.6, 0.18], [0.46, 1.8, 0.02], [0.44, 2.0, -0.2]], [[0.015, 0.02], [0.018, 0.085], [0.004, 0.01]], { segs: 6, steps: 2, side: [0, 0, 1] }), color: 0xfff0c8 },
  ],
  flameBand: () => [band(0xfff0d0, { tube: 0.042 }), badge('flame', 0.12, { y: 1.55, z: 0.43, rx: -0.2 }, 0xffc03a)],
  boltBand: ({ cape }) => [band(mixHex(cape, WHITE, 0.12), { tube: 0.042 }), badge('bolt', 0.12, { y: 1.53, z: 0.43, rx: -0.2 }, 0xffe066)],
  goggles: ({ trim }) => [
    band(0x5a3a24, { tube: 0.04 }),
    ...SIDES.flatMap((s) => [
      { geo: new TorusGeometry(0.105, 0.034, 5, 12), x: s * 0.13, y: 1.52, z: 0.42, rx: -0.3, ry: s * 0.3, color: trim },
      { geo: new CircleGeometry(0.095, 12), x: s * 0.13, y: 1.52, z: 0.435, rx: -0.3, ry: s * 0.3, color: 0x5fd4ff },
      { geo: new CircleGeometry(0.026, 6), x: s * 0.13 - 0.035, y: 1.56, z: 0.44, rx: -0.3, ry: s * 0.3, color: WHITE },
    ]),
  ],
  horns: ({ trim }) => [band(mixHex(trim, 0x5a4636, 0.7), { tube: 0.05 }), ...SIDES.map(horn), gem(0.05, { y: 1.53, z: 0.44 }, 0x8fdcff)],
};

export function headgearParts(style) {
  const build = HEADGEAR[style.headgear];
  if (!build) throw new Error(`missing appearance: headgear ${style.headgear}`);
  return build(style);
}
