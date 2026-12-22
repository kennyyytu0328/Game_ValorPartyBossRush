// Hawk nest (5-2): a crooked tower of broken marble drums rising from the cloud with a huge nest of sticks on top, speckled
// eggs and one hungry chick, and two poles whose long wind flags stream sideways.
import { CylinderGeometry, IcosahedronGeometry, PlaneGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { mergedMesh, mergeParts, placed, vary } from '../merge.js';
import { seededRand } from '../textures.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { marbleColours } from '../terrain/terrace.js';
import { cachedBuild, keyOf } from './geometry-cache.js';
import { addLandmark } from './landmark.js';

const SEED = 52;
const NEST_Y = 2.75;
const DRUMS = [[0, -1.4, 2.1, 3.4], [0.15, 0.85, 1.75, 1.15], [-0.12, 1.85, 1.55, 0.95], [0.1, 2.5, 1.75, 0.35]]; // [x, y, radius, height]
const POLES = [[-2.9, 0.6, 5.4], [3.0, -0.2, 6.0]];
const FLAG = { length: 2.6, width: 0.7, speed: 2.4, bob: 0.05 };

function towerParts(c) {
  const drums = DRUMS.map(([x, y, r, h], i) => ({ geo: jitter(new CylinderGeometry(r * 0.96, r, h, 14, 2), 0.09, SEED + i), x, y, z: 0, ry: i * 0.7, gradient: [c.shade, c.marble] }));
  const bands = [0.35, 1.38].map((y) => ({ geo: new TorusGeometry(1.72, 0.09, 5, 22).rotateX(Math.PI / 2), y, x: 0.05, color: c.gold }));
  const rubble = [[-1.9, 0.5, 0.7], [1.9, 0.9, 0.6], [1.5, 1.6, 0.45]].map(([x, z, r], i) => ({ geo: jitter(new IcosahedronGeometry(r, 1), 0.2, SEED + 9 + i), x, y: 0.1, z, gradient: [c.shade, c.marble] }));
  const poles = POLES.flatMap(([x, z, h]) => [
    { geo: new CylinderGeometry(0.07, 0.11, h + 3, 7), x, y: h / 2 - 1.5, z, color: c.wood }, { geo: new SphereGeometry(0.17, 9, 7), x, y: h + 0.08, z, color: c.gold },
  ]);
  return [...drums, ...bands, ...rubble, ...poles];
}

function nestParts(c) {
  const rand = seededRand(SEED);
  const sticks = Array.from({ length: 46 }, (_, i) => {
    const a = (i / 46) * TAU * 2;
    const [r, y] = [1.65 + rand() * 0.35, NEST_Y + 0.1 + (i / 46) * 0.7];
    const [cx, cz, dx, dz] = [Math.cos(a) * r, Math.sin(a) * r, -Math.sin(a) * 0.85, Math.cos(a) * 0.85];
    return { geo: limb([[cx - dx, y - vary(rand, 0.2), cz - dz], [cx + dx * 1.1, y + vary(rand, 0.25), cz + dz * 1.1]], [0.08, 0.045], { segs: 4, steps: 1, side: [0.1, 1, 0] }), color: mixHex(c.wood, c.straw, rand()) };
  });
  const bowl = { geo: new TorusGeometry(1.5, 0.5, 7, 20).rotateX(Math.PI / 2), y: NEST_Y + 0.32, gradient: [mixHex(c.wood, BLACK, 0.4), c.straw] };
  const eggs = [[-0.75, 0.5, 0.5], [0.55, -0.35, 0.52]].flatMap(([x, z, r], i) => [
    { geo: new SphereGeometry(r, 12, 9), x, y: NEST_Y + 0.85, z, sy: 1.25, rz: 0.2 - i * 0.4, gradient: [mixHex(c.egg, BLACK, 0.18), c.egg] },
    ...[0.2, 0.9, 1.7].map((a, k) => ({ geo: new SphereGeometry(0.065, 6, 4), x: x + Math.cos(a) * r * 0.75, y: NEST_Y + 1.0 + k * 0.12, z: z + Math.sin(a) * r * 0.72, color: c.speck })),
  ]);
  return [bowl, ...sticks, ...eggs, ...chick(c, [0.5, NEST_Y + 1.0, 0.75])];
}

function chick(c, [x, y, z]) {
  const eyes = [-1, 1].map((side) => ({ geo: new SphereGeometry(0.09, 8, 6), x: x + side * 0.19, y: y + 0.42, z: z + 0.36, color: mixHex(c.wood, BLACK, 0.85) }));
  const beak = [[0.1, 0.36, 0.09], [-0.12, 0.24, 0.07]].map(([lift, dy, h]) => ({ geo: limb([[x, y + dy, z + 0.34], [x, y + dy + lift, z + 0.62]], [[0.13, h], [0.02, 0.02]], { segs: 6, steps: 1 }), color: c.gold }));
  const tuft = [-0.1, 0, 0.1].map((dx) => ({ geo: limb([[x + dx, y + 0.66, z], [x + dx * 2.4, y + 0.98, z - 0.05]], [0.06, 0.015], { segs: 5, steps: 1 }), color: c.down }));
  return [{ geo: new SphereGeometry(0.42, 14, 10), x, y: y + 0.32, z, color: c.down }, { geo: new SphereGeometry(0.45, 12, 8), x, y: y - 0.2, z: z - 0.05, color: mixHex(c.down, BLACK, 0.12) }, ...eyes, ...beak, ...tuft];
}

function flagPart([x, z, h], c) {
  const geo = sculpt(new PlaneGeometry(1, 1, 14, 3), (v) => {
    const u = v.x + 0.5;
    v.set(u * FLAG.length, v.y * FLAG.width * (1 - 0.55 * u) + 0.2 * Math.sin(u * 5), 0.28 * Math.sin(u * 6) * u);
  });
  return { geo, x: x + 0.08, y: h - 0.5, z, paint: (p) => (Math.abs(p.y - (h - 0.5) - 0.2 * Math.sin(((p.x - x) / FLAG.length) * 5)) < 0.07 ? c.gold : c.flag) };
}

export function addHawkNest(root, params, anim, recipe) {
  const c = {
    ...marbleColours(recipe), wood: mixHex(recipe.secondaryA, BLACK, 0.5), straw: mixHex(recipe.secondaryA, WHITE, 0.15), egg: mixHex(recipe.liquidColor, WHITE, 0.45), speck: mixHex(recipe.accent, WHITE, 0.15),
    down: mixHex(recipe.secondaryB, WHITE, 0.5), flag: mixHex(recipe.accent, WHITE, 0.1),
  };
  addLandmark(root, 'hawkNest', params, recipe, [
    { name: 'tower', parts: () => towerParts(c), mesh: { cast: true, roughness: 0.75 } },
    { name: 'nest', parts: () => nestParts(c), mesh: { cast: true, flat: false, roughness: 0.85 } },
  ]);
  params.spots.forEach((spot) => {
    const [x, z, scale, rotation = 0, lift = 0] = spot;
    const geometry = cachedBuild(recipe, keyOf('hawkNest-flags', spot), () => placed(mergeParts(POLES.map((pole) => flagPart(pole, c))), { x, y: lift, z, ry: rotation, sx: scale }));
    const flags = mergedMesh(geometry, { flat: false, roughness: 0.8, twoSided: true });
    root.add(flags);
    anim.tickers.push((t) => { flags.position.y = Math.sin(t * FLAG.speed) * FLAG.bob; });
  });
}
