// Ice nest (3-3): the wyrm's nest. A ring of ice spikes leans outwards round a bowl of snow with three big scaled eggs in
// it; one has cracked, and a cold light shines out of it.
import { CylinderGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { vary } from '../merge.js';
import { seededRand } from '../textures.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { iceColours } from '../terrain/ice-lake.js';
import { addLandmark } from './landmark.js';

const SEED = 33;
const SPIKES = { count: 17, radius: 2.35, tall: 4.6, low: 1.5 };
const EGGS = [[-0.95, 1.75, 0.35, 0.82, 0.16], [0.95, 1.7, 0.45, 0.78, -0.2], [0.05, 2.0, -0.6, 0.92, 0.02]]; // [x, y, z, size, lean]
const GLOW = { base: 0.9, amp: 0.35, speed: 1.4 };

function nestParts(c) {
  const rand = seededRand(SEED);
  const spikes = Array.from({ length: SPIKES.count }, (_, i) => {
    const a = ((i + vary(rand, 0.25)) / SPIKES.count) * TAU;
    const back = (1 - Math.sin(a)) / 2; // 1 behind, 0 in front: the front stays low, so the eggs show
    const height = SPIKES.low + (SPIKES.tall - SPIKES.low) * back ** 1.6 * (0.75 + rand() * 0.35);
    const lean = 0.42 - back * 0.12;
    return {
      geo: jitter(new CylinderGeometry(0.02, 0.36 + back * 0.12, height, 6, 3), 0.05, SEED + i), x: Math.cos(a) * (SPIKES.radius + Math.sin(lean) * height * 0.4), y: height * 0.45 + 0.1, z: Math.sin(a) * (SPIKES.radius + Math.sin(lean) * height * 0.4),
      rx: Math.sin(a) * lean, rz: -Math.cos(a) * lean, gradient: [c.deep, c.pale],
    };
  });
  const base = { geo: jitter(new CylinderGeometry(2.5, 3.1, 1.5, 12, 2), 0.12, SEED + 40), y: 0.1, gradient: [c.deep, c.ice] };
  return [base, ...spikes];
}

function snowParts(c) {
  const rand = seededRand(SEED + 1);
  const lumps = Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * TAU;
    return { geo: new SphereGeometry(0.62, 7, 5), x: Math.cos(a) * 1.95, y: 0.95 + rand() * 0.16, z: Math.sin(a) * 1.95, sy: 0.55, color: rand() < 0.5 ? c.snow : c.snowShade };
  });
  return [{ geo: new TorusGeometry(1.6, 0.62, 7, 20).rotateX(Math.PI / 2), y: 0.85, sy: 0.7, gradient: [c.snowShade, c.snow] }, { geo: new CylinderGeometry(1.7, 1.7, 0.2, 14), y: 0.9, color: c.snowShade }, ...lumps];
}

// Eggs with rows of round scales; the third has a bite of light where the shell is broken.
function eggParts(c) {
  return EGGS.flatMap(([x, y, z, size, lean], i) => {
    const [dark, light] = [mixHex(c.egg, BLACK, 0.3), mixHex(c.egg, WHITE, 0.2 + i * 0.12)];
    const scale = (v, k) => {
      const [t, a] = [0.7 + v * 0.55, ((k + (v % 2) * 0.5) / 6) * Math.PI];
      const [sx, sy, sz] = [Math.cos(a) * Math.sin(t), Math.cos(t), Math.sin(a) * Math.sin(t)];
      return { geo: new SphereGeometry(size * 0.17, 5, 3), x: x + sx * size * 0.86, y: y + sy * size * 1.22, z: z + sz * size * 0.86, color: light };
    };
    return [{ geo: new SphereGeometry(size, 14, 10), x, y, z, sx: 0.88, sy: 1.25, sz: 0.88, rz: lean, gradient: [dark, light] }, ...[0, 1, 2].flatMap((v) => Array.from({ length: 6 }, (_, k) => scale(v, k)))];
  });
}

function crackParts(c) {
  const [x, y, z, size] = EGGS[0];
  const path = [[-0.5, 0.35], [-0.25, 0.6], [-0.02, 0.32], [0.22, 0.62], [0.45, 0.3]].map(([dx, dy]) => [x + dx * size, y + dy * size, z + size * 0.93 * Math.sqrt(Math.max(0.05, 1 - dx * dx - (dy / 1.25) ** 2))]);
  return [{ geo: limb(path, [0.02, 0.1, 0.11, 0.1, 0.02], { segs: 5, steps: 2, side: [0, 0, 1] }), color: mixHex(c.pale, WHITE, 0.6) }];
}

export function addIceNest(root, params, anim, recipe) {
  const c = { ...iceColours(recipe), egg: mixHex(mixHex(recipe.accent, recipe.liquidColor, 0.55), WHITE, 0.25) };
  const meshes = addLandmark(root, 'iceNest', params, recipe, [
    { name: 'spikes', parts: () => nestParts(c), mesh: { cast: true, roughness: 0.22, emissive: c.ice, emissiveIntensity: 0.14 } },
    { name: 'eggs', parts: () => [...snowParts(c), ...eggParts(c)], mesh: { cast: true, flat: false, roughness: 0.6 } },
    { name: 'light', parts: () => crackParts(c), mesh: { flat: false, roughness: 0.4, emissive: c.pale, emissiveIntensity: GLOW.base } },
  ]);
  anim.tickers.push((t) => meshes.forEach((mesh, i) => { if (i % 3 === 2) mesh.material.emissiveIntensity = GLOW.base + Math.sin(t * GLOW.speed) * GLOW.amp; }));
}
