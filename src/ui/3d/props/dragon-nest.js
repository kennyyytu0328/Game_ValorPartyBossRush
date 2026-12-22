// Dragon nest (2-3): the hoard the magma dragon sleeps on. A hill of gold in a ring of bones and boulders, with coins that have
// rolled off, a crown, goblets, an open chest, a hero's sword, and three spotted eggs on top.
import { BoxGeometry, CylinderGeometry, DodecahedronGeometry, OctahedronGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { vary } from '../merge.js';
import { seededRand } from '../textures/core.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { columnParts, lavaColours } from '../terrain/lava-lake.js';
import { addLandmark } from './landmark.js';

const HILL = { rx: 2.9, ry: 1.75, rz: 2.1 };
const COINS = 36;
const EGGS = [[-0.75, 1.75, 0.35, 0.62, 0.2], [0.35, 1.95, 0.15, 0.72, -0.1], [1.25, 1.55, 0.45, 0.55, -0.3]]; // [x, y, z, size, lean]
const RIBS = [-1.9, -0.65, 0.65, 1.9];

const hillAt = (x, z) => HILL.ry * Math.sqrt(Math.max(0, 1 - (x / HILL.rx) ** 2 - (z / HILL.rz) ** 2));

function goldParts(c) {
  const rand = seededRand(91);
  const hill = { geo: jitter(sculpt(new SphereGeometry(1, 22, 9, 0, TAU, 0, Math.PI / 2), (v) => { v.set(v.x * HILL.rx, v.y * HILL.ry, v.z * HILL.rz); }), 0.07, 92), paint: ({ x, y, z }) => mixHex(c.goldDark, Math.sin(x * 9) * Math.sin(z * 11 + y * 5) > 0.35 ? c.goldLight : c.gold, 0.35 + Math.min(0.65, y * 0.5)) };
  const coins = Array.from({ length: COINS }, () => {
    const [a, out] = [rand() * TAU, 0.35 + rand() * 0.9];
    const [x, z] = [Math.cos(a) * HILL.rx * out, Math.abs(Math.sin(a)) * HILL.rz * out * 1.05 - 0.2];
    return { geo: new CylinderGeometry(0.2, 0.2, 0.06, 7), x, y: hillAt(x, z) + 0.05, z, rx: vary(rand, 0.6) + z * 0.2, rz: vary(rand, 0.6) - x * 0.15, color: rand() < 0.5 ? c.gold : c.goldLight };
  });
  const goblet = (x, z, lean) => { const y = hillAt(x, z); return [{ geo: new CylinderGeometry(0.24, 0.1, 0.36, 9), x, y: y + 0.42, z, rz: lean, color: c.goldLight }, { geo: new CylinderGeometry(0.05, 0.18, 0.3, 8), x: x + lean * 0.3, y: y + 0.12, z, rz: lean, color: c.gold }]; };
  const crown = [{ geo: new TorusGeometry(0.42, 0.09, 5, 12).rotateX(Math.PI / 2), x: -1.75, y: 1.35, z: 0.9, rz: 0.35, rx: 0.3, color: c.goldLight }, ...[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * TAU; return { geo: new OctahedronGeometry(0.14, 0), x: -1.8 + Math.cos(a) * 0.42, y: 1.55 + Math.cos(a) * 0.14, z: 0.95 + Math.sin(a) * 0.42, sy: 1.5, color: i % 2 ? c.gem : c.goldLight }; })];
  return [hill, ...coins, ...goblet(1.9, 0.95, 0.4), ...goblet(-0.3, 1.6, -0.2), ...crown];
}

// Great ribs that bend over the hoard from behind, a skull with horns, and long bones thrown about.
function boneParts(c) {
  const ribs = RIBS.map((x) => ({ geo: limb([[x * 1.25, -0.1, -1.7], [x * 1.45, 1.7, -2.0], [x * 1.25, 3.2, -1.5], [x * 0.95, 3.9, -0.5]], [0.2, 0.24, 0.17, 0.03], { segs: 6, steps: 2 }), gradient: [c.boneDark, c.bone] }));
  const skull = [
    { geo: new SphereGeometry(0.62, 11, 8), x: 2.9, y: 0.6, z: 1.35, sy: 0.85, color: c.bone }, { geo: new SphereGeometry(0.42, 9, 6), x: 2.75, y: 0.38, z: 1.95, sy: 0.65, sz: 1.2, color: c.bone },
    ...[-1, 1].flatMap((side) => [{ geo: new SphereGeometry(0.18, 8, 6), x: 2.86 + side * 0.27, y: 0.7, z: 1.82, color: c.deep }, { geo: limb([[2.95 + side * 0.4, 0.95, 1.2], [2.95 + side * 0.75, 1.3, 1.0], [2.95 + side * 0.8, 1.75, 0.9]], [0.15, 0.12, 0.02], { segs: 6, steps: 2, side: [0, 0, 1] }), color: c.boneDark }]),
  ];
  const long = [[-2.9, 1.5, 0.5], [0.9, 2.25, -0.4]].flatMap(([x, z, turn]) => [{ geo: new CylinderGeometry(0.1, 0.1, 1.2, 7).rotateZ(Math.PI / 2), x, y: 0.14, z, ry: turn, color: c.bone }, ...[-1, 1].map((end) => ({ geo: new SphereGeometry(0.18, 7, 5), x: x + Math.cos(turn) * end * 0.62, y: 0.15, z: z - Math.sin(turn) * end * 0.62, color: c.bone }))]);
  const eggs = EGGS.map(([x, y, z, size, lean]) => ({ geo: sculpt(new SphereGeometry(size, 12, 9), (v) => { v.set(v.x, v.y * (v.y > 0 ? 1.45 : 1.05), v.z); }), x, y, z, rz: lean, paint: (p) => (Math.sin(p.x * 9 + p.y * 3) * Math.sin(p.y * 8 - p.x * 2) > 0.45 ? c.gemDark : c.gem) }));
  return [...ribs, ...skull, ...long, ...eggs];
}

function stoneParts(c) {
  const boulders = [[-3.0, -0.6, 0.75], [-2.3, -1.7, 0.6], [2.9, -0.5, 0.8], [2.3, -1.7, 0.65], [-3.2, 0.7, 0.5]].map(([x, z, r], i) => ({ geo: jitter(new DodecahedronGeometry(r, 0), 0.1, 94 + i), x, y: r * 0.6, z, gradient: [c.dark, c.light] }));
  const chest = [{ geo: new BoxGeometry(1.1, 0.6, 0.72), x: -2.3, y: 0.42, z: 1.95, ry: 0.4, gradient: [c.woodDark, c.wood] }, { geo: new BoxGeometry(1.1, 0.14, 0.72), x: -2.45, y: 0.98, z: 1.55, ry: 0.4, rx: -1.1, color: c.wood }, { geo: new BoxGeometry(0.94, 0.16, 0.56), x: -2.3, y: 0.7, z: 1.95, ry: 0.4, color: c.goldLight }];
  const sword = [{ geo: limb([[1.1, 0.9, 1.1], [1.45, 2.0, 1.25], [1.75, 2.95, 1.4]], [[0.1, 0.04], [0.13, 0.04], [0.13, 0.04]], { segs: 6, steps: 1 }), color: c.steel }, { geo: new BoxGeometry(0.72, 0.13, 0.16), x: 1.77, y: 3.0, z: 1.4, rz: -0.3, color: c.goldLight }, { geo: new CylinderGeometry(0.06, 0.06, 0.42, 6), x: 1.86, y: 3.27, z: 1.43, rz: -0.3, color: c.wood }];
  return [...boulders, ...chest, ...sword];
}

export function addDragonNest(root, params, _anim, recipe) {
  const base = lavaColours(recipe);
  const c = {
    ...base, gold: recipe.secondaryA, goldLight: mixHex(recipe.secondaryA, WHITE, 0.45), goldDark: mixHex(recipe.secondaryA, BLACK, 0.45), gem: mixHex(recipe.accent, WHITE, 0.25), gemDark: mixHex(recipe.accent, BLACK, 0.35), bone: mixHex(recipe.secondaryA, WHITE, 0.75), boneDark: mixHex(recipe.secondaryA, recipe.dominant, 0.6),
    wood: mixHex(recipe.secondaryB, BLACK, 0.55), woodDark: mixHex(recipe.secondaryB, BLACK, 0.75), steel: mixHex(recipe.dominant, WHITE, 0.6),
  };
  addLandmark(root, 'dragonNest', params, recipe, [
    { name: 'stone', parts: () => [...columnParts(seededRand(93), [0, 0, 0], 4.0, c), ...stoneParts(c)], mesh: { cast: true, roughness: 0.8, emissive: recipe.dominant, emissiveIntensity: 0.15 } },
    { name: 'gold', parts: () => goldParts(c), mesh: { roughness: 0.3, metalness: 0.45, emissive: c.goldDark, emissiveIntensity: 0.55 } },
    { name: 'bones', parts: () => boneParts(c), mesh: { cast: true, flat: false, roughness: 0.7, emissive: c.boneDark, emissiveIntensity: 0.12 } },
  ]);
}
