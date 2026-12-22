// Forge (2-1): where the colossus was hammered together. A furnace of basalt blocks with a glowing mouth and a chimney in iron
// bands, an anvil as big as a hero with a red-hot bar on it, the hammer that leans on it, and chains that hang from a beam.
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { seededRand } from '../textures/core.js';
import { BLACK, WHITE } from '../constants.js';
import { columnParts, lavaColours } from '../terrain/lava-lake.js';
import { addLandmark } from './landmark.js';

const FURNACE = { x: -1.2, z: -0.7 };
const ANVIL = { x: 1.9, z: 0.9 };
const POST = { x: 3.1, z: -1.1, height: 3.7 };
const CHAINS = [[0.7, 6], [1.5, 9], [2.3, 5]]; // [x on the beam, links]

const box = (w, h, d, x, y, z, look) => ({ geo: new BoxGeometry(w, h, d), x, y, z, ...look });

function furnaceParts(c) {
  const { x, z } = FURNACE;
  const block = (w, h, d, dx, y, dz, seed, light) => ({ geo: jitter(new BoxGeometry(w, h, d, 2, 2, 2), 0.05, seed), x: x + dx, y, z: z + dz, gradient: [c.stone, light ? c.pale : c.light] });
  const arch = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 6) * Math.PI;
    return { geo: jitter(new BoxGeometry(0.42, 0.42, 0.5), 0.03, 20 + i), x: x + Math.cos(a) * 0.82, y: 1.05 + Math.sin(a) * 0.82, z: z + 1.12, rz: a, color: i % 2 ? c.light : c.stone };
  });
  return [
    block(3.1, 0.5, 2.5, 0, 0.25, 0, 11, false), block(0.75, 2.1, 2.1, -1.1, 1.3, 0, 12, true), block(0.75, 2.1, 2.1, 1.1, 1.3, 0, 13, true), block(2.7, 0.7, 2.1, 0, 2.35, 0, 14, false), block(1.7, 1.7, 0.4, 0, 1.2, -0.8, 15, false),
    { geo: jitter(new CylinderGeometry(0.62, 1.15, 2.5, 8, 3), 0.05, 16), x, y: 3.85, z: z - 0.1, gradient: [c.stone, c.light] }, ...arch,
  ];
}

function ironParts(c) {
  const { x, z } = FURNACE;
  const bands = [[3.1, 1.08], [4.0, 0.88], [4.95, 0.72]].map(([y, r]) => ({ geo: new CylinderGeometry(r, r, 0.2, 10), x, y, z: z - 0.1, color: c.iron }));
  const bars = [-0.36, 0, 0.36].map((dx) => ({ geo: new CylinderGeometry(0.05, 0.05, 1.3, 6), x: x + dx, y: 1.0, z: z + 1.16, color: c.iron }));
  const [ax, az] = [ANVIL.x, ANVIL.z];
  const anvil = [
    { geo: new CylinderGeometry(0.85, 0.98, 0.7, 9), x: ax, y: 0.35, z: az, gradient: [c.woodDark, c.wood] }, { geo: new TorusGeometry(0.92, 0.07, 5, 16).rotateX(Math.PI / 2), x: ax, y: 0.5, z: az, color: c.brass },
    box(1.25, 0.24, 0.85, ax, 0.82, az, { color: c.iron }), box(0.72, 0.5, 0.55, ax, 1.15, az, { color: c.iron }), box(1.65, 0.45, 0.85, ax, 1.58, az, { gradient: [c.iron, c.steel] }),
    { geo: limb([[ax - 0.75, 1.62, az], [ax - 1.25, 1.68, az], [ax - 1.7, 1.78, az]], [[0.36, 0.2], [0.24, 0.14], [0.03, 0.03]], { segs: 8, steps: 2, side: [0, 0, 1] }), gradient: [c.iron, c.steel] },
  ];
  const hammer = [{ geo: limb([[ax + 1.5, 0.1, az + 0.6], [ax + 0.95, 1.7, az + 0.3]], [0.085, 0.085], { segs: 7, steps: 1 }), color: c.wood }, { geo: new BoxGeometry(1.05, 0.52, 0.52), x: ax + 0.92, y: 1.85, z: az + 0.28, rz: 0.34, gradient: [c.iron, c.steel] }];
  return [...bands, ...bars, ...anvil, ...hammer];
}

function chainParts(c) {
  const beam = [box(0.34, POST.height, 0.34, POST.x, POST.height / 2, POST.z, { gradient: [c.woodDark, c.wood] }), box(3.7, 0.3, 0.32, POST.x - 1.5, POST.height, POST.z, { color: c.wood }), { geo: limb([[POST.x, 2.7, POST.z], [POST.x - 0.8, 3.6, POST.z]], [0.1, 0.1], { segs: 5, steps: 1 }), color: c.wood }];
  const links = CHAINS.flatMap(([x, count]) => Array.from({ length: count }, (_, i) => ({ geo: new TorusGeometry(0.13, 0.042, 5, 9), x, y: POST.height - 0.28 - i * 0.2, z: POST.z, ry: i % 2 ? Math.PI / 2 : 0, sy: 1.25, color: c.steel })));
  const hooks = CHAINS.map(([x, count]) => ({ geo: new TorusGeometry(0.17, 0.05, 5, 9, Math.PI * 1.5), x, y: POST.height - 0.36 - count * 0.2, z: POST.z, rz: Math.PI, color: c.iron }));
  return [...beam, ...links, ...hooks];
}

export function addForge(root, params, _anim, recipe) {
  const base = lavaColours(recipe);
  const c = { ...base, pale: mixHex(recipe.dominant, WHITE, 0.42), iron: mixHex(recipe.dominant, BLACK, 0.35), steel: mixHex(recipe.dominant, WHITE, 0.45), wood: mixHex(recipe.accent, BLACK, 0.55), woodDark: mixHex(recipe.accent, BLACK, 0.75), brass: recipe.accent };
  const glow = () => [
    { geo: new SphereGeometry(1, 16, 10), x: FURNACE.x, y: 0.95, z: FURNACE.z + 0.65, sx: 0.8, sy: 0.85, sz: 0.36, gradient: [c.hot, c.lava] }, { geo: new CylinderGeometry(0.5, 0.5, 0.1, 10), x: FURNACE.x, y: 5.1, z: FURNACE.z - 0.1, color: c.hot },
    box(1.3, 0.13, 0.2, ANVIL.x + 0.1, 1.87, ANVIL.z, { ry: 0.2, gradient: [c.lava, c.hot] }),
    ...[0, 1, 2, 3, 4].map((i) => ({ geo: jitter(new SphereGeometry(0.17, 6, 4), 0.04, 40 + i), x: FURNACE.x - 0.6 + i * 0.3, y: 0.56, z: FURNACE.z + 1.35 + (i % 2) * 0.16, color: i % 2 ? c.lava : c.hot })),
  ];
  addLandmark(root, 'forge', params, recipe, [
    { name: 'stone', parts: () => [...columnParts(seededRand(81), [0.6, 0, 0.1], 4.0, c), ...furnaceParts(c)], mesh: { cast: true, roughness: 0.85, emissive: recipe.dominant, emissiveIntensity: 0.15 } },
    { name: 'iron', parts: () => [...ironParts(c), ...chainParts(c)], mesh: { cast: true, roughness: 0.4, metalness: 0.35, emissive: recipe.dominant, emissiveIntensity: 0.2 } },
    { name: 'glow', parts: glow, mesh: { flat: false, roughness: 0.5, emissive: c.lava, emissiveIntensity: 1.1 } },
  ]);
}
