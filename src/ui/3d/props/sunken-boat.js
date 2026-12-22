// Sunken boat (7-1): a fat little rowing boat gone down by the bow, its stern in the air and a crooked mast with a torn
// flag, and beside it the crocodile's nest: a ring of sticks with speckled eggs, one of them hatching.
import { ConeGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { fan, limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { vary } from '../merge.js';
import { seededRand } from '../textures.js';
import { addLandmark } from './landmark.js';

const SEED = 71;
const LENGTH = 3.1; // half
const STRAKES = 9;
const TILT = { rx: 0.3, rz: 0.34, y: 1.05 };
const EGGS = [[-0.5, 0.2, 0.46], [0.35, 0.35, 0.5], [0.05, -0.4, 0.44], [0.72, -0.25, 0.4]];
const NEST = [2.6, 2.1]; // on the outer side, clear of the boss and the posts

const fullness = (x) => Math.max(0, 1 - Math.abs(x / LENGTH) ** 2.6) ** 0.5;
// Point on the hull at length x and angle a (0 = +z edge, PI / 2 = keel, PI = -z edge).
const hullPoint = (x, a, inset = 0) => [x, 0.5 * (x / LENGTH) ** 2 - Math.sin(a) * (1.25 * fullness(x) - inset), Math.cos(a) * (1.35 * fullness(x) + 0.05 - inset)];

function hullParts(colours) {
  const rand = seededRand(SEED);
  const xs = [-1, -0.72, -0.3, 0.2, 0.68, 1].map((n) => n * LENGTH);
  const place = { ...TILT };
  const strakes = Array.from({ length: STRAKES }, (_, i) => ((i + 0.5) / STRAKES) * Math.PI).map((a) => ({
    geo: limb(xs.map((x) => hullPoint(x, a)), xs.map((x) => [0.06 + 0.24 * fullness(x), 0.06]), { segs: 6, steps: 2, side: [0, Math.cos(a), Math.sin(a) + 0.01] }), ...place,
    gradient: [mixHex(colours.dark, colours.wood, 0.4 + rand() * 0.3), mixHex(colours.wood, colours.pale, rand())],
  }));
  const rims = [0, Math.PI].map((a) => ({ geo: limb(xs.map((x) => hullPoint(x, a)), xs.map(() => 0.12), { segs: 6, steps: 2, side: [0, 1, 0] }), ...place, color: colours.pale }));
  const seats = [-1.3, 0.9].map((x) => ({ geo: limb([[x, -0.12, -1.15], [x, -0.12, 1.15]], [[0.3, 0.06], [0.3, 0.06]], { segs: 6, steps: 1 }), ...place, color: colours.wood }));
  const mast = { geo: limb([[0.2, -1, 0], [0.1, 1.4, 0], [-0.25, 3.0, 0.1]], [0.15, 0.13, 0.08], { segs: 7, steps: 2 }), ...place, gradient: [colours.dark, colours.pale] };
  const flag = { geo: fan({ sweep: 0.7, radiusAt: (u) => 1.5 - 0.35 * Math.abs(Math.sin(u * 7)), liftAt: (u, out) => 0.14 * Math.sin(out * 5 + u), segs: 14, rows: 3 }), x: -1.0, y: 3.55, z: 0.95, rz: -1.75, color: colours.cloth };
  return [...strakes, ...rims, ...seats, mast, flag];
}

function nestParts(colours) {
  const rand = seededRand(SEED + 1);
  const [nx, nz] = NEST;
  const sticks = Array.from({ length: 30 }, (_, i) => {
    const heading = (i / 30) * TAU;
    const [r, y] = [1.05 + rand() * 0.3, 0.12 + rand() * 0.4];
    const [cx, cz, dx, dz] = [nx + Math.cos(heading) * r, nz + Math.sin(heading) * r, -Math.sin(heading) * 0.6, Math.cos(heading) * 0.6];
    return { geo: limb([[cx - dx, y - vary(rand, 0.15), cz - dz], [cx + dx, y + vary(rand, 0.15), cz + dz]], [0.07, 0.04], { segs: 4, steps: 1, side: [0.1, 1, 0] }), color: mixHex(colours.wood, colours.pale, rand()) };
  });
  const bed = { geo: new TorusGeometry(0.95, 0.36, 7, 18).rotateX(Math.PI / 2), x: nx, y: 0.12, z: nz, gradient: [colours.dark, colours.moss] };
  const eggs = EGGS.flatMap(([ex, ez, r], i) => {
    const at = { x: nx + ex, y: 0.42, z: nz + ez };
    const spots = Array.from({ length: 4 }, (_, k) => ({ geo: new SphereGeometry(0.06, 6, 4), x: at.x + Math.cos(k * 1.4 + i) * r * 0.66, y: at.y + 0.25 + (k % 2) * 0.2, z: at.z + Math.abs(Math.sin(k * 1.4 + i)) * r * 0.6, color: colours.spot }));
    return [{ geo: new SphereGeometry(r, 12, 9), ...at, sx: 0.85, sy: 1.15, sz: 0.85, rz: vary(rand, 0.25), gradient: [mixHex(colours.shell, BLACK, 0.25), colours.shell] }, ...spots];
  });
  return [bed, ...sticks, ...eggs, ...hatchling(colours, [nx - 0.35, 0.55, nz + 0.75])];
}

// A baby crocodile looking out of the broken front egg: a snout, two eyes and a ring of shell teeth.
function hatchling(colours, [x, y, z]) {
  const shards = Array.from({ length: 8 }, (_, i) => ({ geo: new ConeGeometry(0.13, 0.24, 3), x: x + Math.cos(i * 0.785) * 0.3, y: y + 0.12, z: z + Math.sin(i * 0.785) * 0.3, color: colours.shell }));
  const eyes = [-1, 1].flatMap((side) => [
    { geo: new SphereGeometry(0.1, 8, 6), x: x + side * 0.13, y: y + 0.44, z: z + 0.1, color: colours.eye },
    { geo: new SphereGeometry(0.055, 6, 5), x: x + side * 0.13, y: y + 0.45, z: z + 0.17, color: colours.pupil },
  ]);
  return [
    { geo: new SphereGeometry(0.34, 12, 8), x, y: y - 0.12, z, gradient: [mixHex(colours.shell, BLACK, 0.25), colours.shell] }, ...shards,
    { geo: new SphereGeometry(0.25, 10, 8), x, y: y + 0.25, z, color: colours.baby },
    { geo: new SphereGeometry(0.15, 8, 6), x, y: y + 0.2, z: z + 0.22, sx: 1, sy: 0.65, sz: 1.2, color: colours.baby }, ...eyes,
  ];
}

export function addSunkenBoat(root, params, _anim, recipe) {
  const wood = mixHex(recipe.dominant, WHITE, 0.12);
  const colours = {
    wood, dark: mixHex(wood, BLACK, 0.5), pale: mixHex(wood, WHITE, 0.25), cloth: mixHex(recipe.secondaryB, WHITE, 0.25), moss: recipe.secondaryA,
    shell: mixHex(recipe.key.color, WHITE, 0.45), spot: mixHex(recipe.secondaryA, recipe.accent, 0.3), baby: mixHex(recipe.secondaryA, recipe.accent, 0.45), eye: mixHex(recipe.key.color, WHITE, 0.7), pupil: mixHex(recipe.dominant, BLACK, 0.9),
  };
  addLandmark(root, 'sunkenBoat', params, recipe, [
    { name: 'boat', parts: () => hullParts(colours), mesh: { cast: true, flat: false, roughness: 0.9 } },
    { name: 'nest', parts: () => nestParts(colours), mesh: { flat: false, roughness: 0.75 } },
  ]);
}
