// Outfits and arms of the hero rig (hero-cute.js): short round bodies with a few big readable details.
// Every part carries its own colour and is merged by the caller. World units, facing +Z.
import { SphereGeometry, TorusGeometry } from './vendor/three-slim.js';
import { blend, ellipsoid, meshField, once } from './blend.js';
import { lathe, membrane } from './model-kit.js';
import { MOTIFS } from './hero-cute-motifs.js';
import { limb } from './sculpt.js';
import { mixHex } from './palette.js';
import { BLACK, TAU, WHITE } from './constants.js';

const HALF_PI = Math.PI / 2;
const SIDES = [-1, 1];
const BOOT = 0x2b2f45;
const LEATHER = 0x8a5a34;

// Bodies and rings share 16 sides that start on the same axis, so a ring lies evenly on the cloth under it.
const SIDES_ROUND = 16;
const ring = (radius, tube, y, color, extra = {}) => ({ geo: new TorusGeometry(radius, tube, 4, SIDES_ROUND), y, rx: HALF_PI, color, ...extra });
const ball = (radius, place, color) => ({ geo: new SphereGeometry(radius, ...(radius < 0.08 ? [6, 4] : [8, 6])), ...place, color });

const legs = (boot, cuff) => SIDES.flatMap((s) => [
  { geo: limb([[s * 0.13, 0.36, 0], [s * 0.135, 0.2, 0], [s * 0.14, 0.08, 0.01]], [0.105, 0.11, 0.115], { segs: 8, steps: 1 }), color: boot },
  ball(0.13, { x: s * 0.145, y: 0.085, z: 0.07, sx: 0.98, sy: 0.72, sz: 1.35 }, boot),
  { geo: new TorusGeometry(0.115, 0.03, 3, 8), x: s * 0.133, y: 0.27, rx: HALF_PI, color: cuff },
]);

const emblem = (motif, size, place, color) => ({ geo: membrane(MOTIFS[motif](size), 0.03), ...place, color });

const OUTFITS = {
  heavy: ({ armor, trim, cape, motif }) => {
    const plate = mixHex(armor, WHITE, 0.12);
    return [
      ...legs(mixHex(armor, BLACK, 0.12), trim),
      { geo: lathe([[0.33, 0.3], [0.31, 0.38], [0.25, 0.52]], SIDES_ROUND), color: cape },
      { geo: new SphereGeometry(1, SIDES_ROUND, 7), y: 0.62, z: 0.01, sx: 0.285, sy: 0.26, sz: 0.245, color: plate },
      ring(0.33, 0.026, 0.31, trim),
      ring(0.262, 0.042, 0.47, LEATHER, { sy: 0.95 }),
      ball(0.06, { y: 0.47, z: 0.265, sz: 0.5 }, trim),
      emblem(motif, 0.085, { y: 0.67, z: 0.235, rx: -0.12 }, trim),
      ...SIDES.flatMap((s) => [
        { geo: new SphereGeometry(1, 10, 5), x: s * 0.31, y: 0.79, z: 0, rz: -s * 0.35, sx: 0.165, sy: 0.125, sz: 0.17, color: plate },
        { geo: new TorusGeometry(0.155, 0.026, 3, 10), x: s * 0.325, y: 0.755, z: 0, rx: HALF_PI, ry: 0, color: trim },
      ]),
    ];
  },
  robe: ({ armor, trim, motif }) => {
    const cloth = mixHex(armor, WHITE, 0.12);
    const gold = mixHex(trim, 0xffe27a, 0.7);
    const hem = Array.from({ length: 7 }, (_, i) => {
      const a = ((i + 0.5) / 7) * TAU;
      return { geo: membrane(MOTIFS[motif](0.05), 0.015), x: Math.sin(a) * 0.372, y: 0.21, z: Math.cos(a) * 0.372, ry: a, rx: -0.22, color: gold };
    });
    return [
      ...SIDES.map((s) => ball(0.11, { x: s * 0.13, y: 0.075, z: 0.27, sy: 0.7, sz: 1.3 }, BOOT)),
      { geo: lathe([[0.4, 0.05], [0.405, 0.1], [0.35, 0.28], [0.27, 0.5], [0.235, 0.66], [0.21, 0.82]], SIDES_ROUND), color: cloth },
      ring(0.4, 0.03, 0.075, trim),
      ring(0.268, 0.034, 0.52, trim),
      { geo: lathe([[0.36, 0.66], [0.37, 0.69], [0.3, 0.8], [0.2, 0.88]], SIDES_ROUND), color: mixHex(armor, BLACK, 0.15) },
      ring(0.36, 0.022, 0.67, trim),
      emblem(motif, 0.085, { y: 0.755, z: 0.32, rx: -0.45 }, gold),
      { geo: limb([[0.05, 0.52, 0.27], [0.07, 0.38, 0.34], [0.07, 0.22, 0.4]], [[0.035, 0.015], [0.045, 0.012], [0.05, 0.01]], { segs: 6, steps: 2 }), color: trim },
      ...hem,
    ];
  },
  agile: ({ armor, trim, cape, motif }) => {
    const cloth = mixHex(armor, WHITE, 0.16);
    return [
      ...legs(mixHex(cape, WHITE, 0.14), trim),
      { geo: lathe([[0.29, 0.29], [0.27, 0.38], [0.215, 0.48], [0.235, 0.62], [0.225, 0.74], [0.15, 0.82]], SIDES_ROUND), color: cloth },
      ring(0.29, 0.022, 0.3, trim),
      ring(0.225, 0.036, 0.47, LEATHER),
      emblem(motif, 0.065, { y: 0.47, z: 0.25 }, trim),
      // A strap over one shoulder, with a pouch at the hip.
      { geo: limb([[-0.17, 0.78, 0.13], [-0.03, 0.64, 0.245], [0.13, 0.52, 0.22]], [[0.03, 0.014], [0.03, 0.014], [0.03, 0.014]], { segs: 6, steps: 3 }), color: LEATHER },
      ball(0.075, { x: 0.25, y: 0.42, z: 0.05, sx: 0.7 }, LEATHER),
    ];
  },
};

// A thick fur collar over the shoulders.
const furCollar = once(() => meshField(blend(Array.from({ length: 9 }, (_, i) => {
  const a = (i / 9) * TAU;
  return ellipsoid([Math.sin(a) * 0.27, 0.815 + (i % 2) * 0.025, Math.cos(a) * 0.21], [0.13, 0.095, 0.12]);
}), 0.05), { min: [-0.5, 0.64, -0.42], max: [0.5, 0.99, 0.42], step: 0.135 }));

// Folded angel wings behind the shoulders: three rows of round feathers each.
const FEATHERS = [[0.62, 0.42, 0.12], [0.6, 0.2, 0.115], [0.5, 0.0, 0.105], [0.36, -0.16, 0.095]];
const angelWings = () => SIDES.flatMap((s) => FEATHERS.map(([out, up, width], i) => ({
  geo: limb([[s * 0.08, 0.76, -0.24], [s * (0.1 + out * 0.6), 0.82 + up * 0.75, -0.34], [s * (0.12 + out), 0.78 + up, -0.4]], [[0.03, 0.05], [0.028, width], [0.008, 0.03]], { segs: 5, steps: 2, side: [0, 0, 1] }), color: i % 2 ? 0xdcebff : WHITE,
})));

export function outfitParts(style) {
  const build = OUTFITS[style.body];
  if (!build) throw new Error(`missing appearance: outfit ${style.body}`);
  return [...build(style), ...(style.fur ? [{ geo: furCollar(), color: 0xe9e4dc }] : []), ...(style.wings ? angelWings() : [])];
}

// ---- arms -------------------------------------------------------------------------------------------

export const SHOULDER = [0.285, 0.74, 0.02];
export const HAND = [0.085, -0.27, 0.11]; // from the shoulder, mirrored

export function armParts(side, body, { armor, trim, skin }) {
  const [hx, hy, hz] = [side * HAND[0], HAND[1], HAND[2]];
  const wide = body === 'robe';
  const sleeve = mixHex(armor, WHITE, wide ? 0.2 : 0.1);
  const cuff = [hx * 0.86, hy * 0.78, hz * 0.78];
  return [
    { geo: limb([[0, 0, 0], [side * 0.05, -0.12, 0.03], cuff], wide ? [0.085, 0.1, 0.135] : [0.085, 0.082, 0.08], { segs: 8, steps: 2 }), color: sleeve },
    { geo: new TorusGeometry(wide ? 0.128 : 0.082, 0.026, 3, 9), x: cuff[0], y: cuff[1], z: cuff[2], rx: HALF_PI - 0.45, color: trim },
    ball(0.085, { x: hx, y: hy, z: hz }, body === 'heavy' ? mixHex(armor, WHITE, 0.3) : skin),
  ];
}
