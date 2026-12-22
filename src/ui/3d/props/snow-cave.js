// Snow cave (3-1): the yeti's home. A great mound of snow over warm rock with a dark round mouth, a rim of icicles that
// looks like teeth, and the leftovers of a good many dinners outside: gnawed bones, a fish skeleton and a big ribcage.
import { IcosahedronGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { iceColours } from '../terrain/ice-lake.js';
import { addLandmark } from './landmark.js';

const MOUTH = { y: 1.15, z: 1.55, rx: 1.5, ry: 1.55 };
const TEETH = 9;

function moundParts(c) {
  const mound = sculpt(new SphereGeometry(1, 30, 16, 0, TAU, 0, 1.75), (v) => {
    const lump = 1 + 0.07 * Math.sin(v.x * 5 + 1) * Math.cos(v.z * 4) + 0.05 * Math.sin(v.y * 7 + v.x * 3);
    v.set(v.x * 3.9 * lump, v.y * 3.7 * lump, v.z * 2.5 * lump - 0.7);
  });
  const rocks = [[-3.1, 0.2, 0.9, 1.0], [3.2, 0.1, 0.7, 1.15], [-2.2, 2.6, 0.7, 0.8], [2.4, 2.3, 0.9, 0.75], [-3.7, 1.3, -0.4, 0.9]].map(([x, y, z, r], i) => ({ geo: jitter(new IcosahedronGeometry(r, 1), 0.16, 31 + i), x, y, z, gradient: [c.rock, mixHex(c.rock, WHITE, 0.3)] }));
  const caps = [[-3.1, 0.95, 0.9, 0.8], [3.2, 1.0, 0.7, 0.9], [2.4, 2.85, 0.9, 0.6], [-2.2, 3.15, 0.7, 0.65]].map(([x, y, z, r]) => ({ geo: new SphereGeometry(r, 10, 6), x, y, z, sy: 0.36, color: c.snow }));
  const collar = { geo: new TorusGeometry(1.5, 0.34, 8, 26), y: MOUTH.y, z: MOUTH.z + 0.05, sy: MOUTH.ry / MOUTH.rx, gradient: [c.snowShade, c.snow] };
  return [{ geo: mound, paint: ({ x, y }) => mixHex(c.snowShade, c.snow, Math.min(1, 0.25 + y * 0.3 + 0.12 * Math.sin(x * 3))) }, ...rocks, ...caps, collar];
}

function iceParts(c) {
  return Array.from({ length: TEETH }, (_, i) => {
    const u = (i / (TEETH - 1)) * 2 - 1;
    const x = u * 1.18;
    const top = MOUTH.y + Math.sqrt(1 - (x / MOUTH.rx) ** 2) * MOUTH.ry * 0.86;
    const length = (0.55 + 0.3 * ((i * 7) % 3)) * (1 - 0.35 * Math.abs(u));
    return { geo: limb([[x, top + 0.1, MOUTH.z + 0.28], [x, top - length * 0.5, MOUTH.z + 0.32], [x, top - length, MOUTH.z + 0.3]], [0.17, 0.1, 0.015], { segs: 6, steps: 1 }), gradient: [mixHex(c.pale, WHITE, 0.5), c.ice] };
  });
}

function bone([x, y, z], [dx, dz], length, thick, color) {
  const end = [x + dx * length, y, z + dz * length];
  const knob = ([a, b, d], side) => ({ geo: new SphereGeometry(thick * 1.7, 7, 5), x: a - dz * side * thick * 1.2, y: b, z: d + dx * side * thick * 1.2, color });
  return [{ geo: limb([[x, y, z], end], [thick, thick], { segs: 6, steps: 1, side: [0, 1, 0] }), color }, knob([x, y, z], 1), knob([x, y, z], -1), knob(end, 1), knob(end, -1)];
}

function leftovers(c) {
  const color = mixHex(c.rock, WHITE, 0.82);
  const ribs = [0, 1, 2, 3].flatMap((i) => [-1, 1].map((side) => {
    const z = 2.7 + i * 0.32;
    return { geo: limb([[2.6, 0.12, z], [2.6 + side * 0.62, 0.55, z], [2.6 + side * 0.34, 1.12 - i * 0.12, z]], [0.09, 0.075, 0.03], { segs: 5, steps: 2, side: [0, 0, 1] }), color };
  }));
  const fish = Array.from({ length: 5 }, (_, i) => ({ geo: limb([[-2.5 + i * 0.2, 0.32, 3.3 - (0.3 - i * 0.045)], [-2.5 + i * 0.2, 0.32, 3.3 + (0.3 - i * 0.045)]], [0.028, 0.028], { segs: 4, steps: 1, side: [0, 1, 0] }), color }));
  const fishEnds = [{ geo: new SphereGeometry(0.22, 9, 7), x: -2.85, y: 0.32, z: 3.3, sy: 0.6, color }, { geo: limb([[-2.7, 0.32, 3.3], [-1.45, 0.32, 3.3]], [0.04, 0.035], { segs: 5, steps: 1, side: [0, 1, 0] }), color }, { geo: limb([[-1.5, 0.32, 3.05], [-1.35, 0.32, 3.3], [-1.5, 0.32, 3.55]], [0.03, 0.05, 0.03], { segs: 4, steps: 1, side: [0, 1, 0] }), color }];
  return [...ribs, bone([2.6, 0.13, 2.5], [0, 1], 1.3, 0.09, color), ...fish, ...fishEnds, bone([-1.5, 0.35, 2.7], [0.9, 0.42], 0.95, 0.1, color), bone([0.9, 0.35, 3.1], [0.7, -0.7], 0.8, 0.1, color)].flat();
}

export function addSnowCave(root, params, _anim, recipe) {
  const c = iceColours(recipe);
  const dark = mixHex(c.deep, BLACK, 0.75);
  addLandmark(root, 'snowCave', params, recipe, [
    { name: 'mound', parts: () => moundParts(c), mesh: { cast: true, flat: false, roughness: 0.9 } },
    { name: 'mouth', parts: () => [{ geo: new SphereGeometry(1, 22, 12), y: MOUTH.y, z: MOUTH.z - 0.1, sx: MOUTH.rx * 0.95, sy: MOUTH.ry * 0.95, sz: 0.3, color: dark }, ...leftovers(c)], mesh: { flat: false, roughness: 0.8 } },
    { name: 'ice', parts: () => iceParts(c), mesh: { flat: false, roughness: 0.2, emissive: c.ice, emissiveIntensity: 0.2 } },
  ]);
}
