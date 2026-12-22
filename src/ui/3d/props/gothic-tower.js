// Gothic tower (4-1): the ruined front of a chapel on a floating island: a tall pointed window with violet light behind its
// bars between two turrets, one with its spire and one broken off, and before it the empty plinth the gargoyle climbed down from.
import { BoxGeometry, CylinderGeometry, SphereGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb } from '../sculpt.js';
import { seededRand } from '../textures/core.js';
import { islandParts, voidColours } from '../terrain/void-ruin.js';
import { addLandmark } from './landmark.js';

const WINDOW = { half: 0.95, sill: 1.1, spring: 2.7, top: 4.5 };
const TURRETS = [{ x: -1.95, height: 4.6, spire: 2.1 }, { x: 1.95, height: 3.1, spire: 0 }];
const PLINTH = { x: 3.3, z: 2.0 };

const box = (w, h, d, x, y, z, look) => ({ geo: new BoxGeometry(w, h, d), x, y, z, ...look });
// Outline of the pointed arch from the left foot over the tip to the right foot.
const arch = (grow, z) => [[-1, 0], [-1, 1], [-0.72, 1.5], [0, 2.02], [0.72, 1.5], [1, 1], [1, 0]].map(([x, h]) => [x * (WINDOW.half + grow), h <= 1 ? WINDOW.sill + h * (WINDOW.spring - WINDOW.sill) : WINDOW.spring + (h - 1) * (WINDOW.top - WINDOW.spring + grow), z]);

function turretParts({ x, height, spire }, c, i) {
  const bands = [0.3, height * 0.55, height].map((y) => ({ geo: new CylinderGeometry(0.76, 0.8, 0.2, 8), x, y, color: c.light }));
  const shaft = { geo: jitter(new CylinderGeometry(0.62, 0.7, height, 8, 4), 0.05, 31 + i), x, y: height / 2, gradient: [c.dark, c.stone] };
  const top = spire
    ? [{ geo: new CylinderGeometry(0.02, 0.82, spire, 8), x, y: height + spire / 2 + 0.1, gradient: [c.dark, c.nebula] }, { geo: new SphereGeometry(0.13, 8, 6), x, y: height + spire + 0.12, color: c.gold }]
    : [-0.35, 0.05, 0.4].map((dx, k) => ({ geo: jitter(new BoxGeometry(0.36, 0.7 - k * 0.2, 0.5), 0.12, 33 + k), x: x + dx, y: height + 0.3 - k * 0.1, z: k * 0.12 - 0.1, rz: dx * 0.3, gradient: [c.stone, c.light] }));
  return [shaft, ...bands, ...top];
}

function wallParts(c) {
  const wall = [
    box(3.4, 1.1, 0.7, 0, 0.55, 0, { gradient: [c.dark, c.stone] }), ...[-1, 1].map((side) => ({ geo: jitter(new BoxGeometry(0.6, 3.1, 0.6, 1, 3, 1), 0.04, 41), x: side * 1.25, y: 2.4, gradient: [c.stone, c.light] })),
    { geo: limb(arch(0.22, 0.05), [0.24, 0.24, 0.24, 0.2, 0.24, 0.24, 0.24], { segs: 6, steps: 2, side: [0, 0, 1] }), gradient: [c.stone, c.light] },
  ];
  const bars = [
    ...[-0.32, 0.32].map((x) => ({ geo: limb([[x, WINDOW.sill, 0.1], [x, WINDOW.spring + 0.95, 0.1]], [0.055, 0.055], { segs: 5, steps: 1 }), color: c.dark })),
    ...[1.75, 2.6].map((y) => box(WINDOW.half * 2, 0.1, 0.1, 0, y, 0.1, { color: c.dark })),
  ];
  return [...wall, ...bars];
}

function plinthParts(c) {
  const { x, z } = PLINTH;
  const steps = [[1.9, 0.35, 0.17], [1.5, 0.95, 0.8], [1.75, 0.24, 1.38]].map(([w, h, y], i) => box(w, h, w, x, y, z, { ry: 0.3, gradient: [c.dark, i === 1 ? c.stone : c.light] }));
  // Two stone feet are still there: the rest of the statue walked off.
  const feet = [-1, 1].flatMap((side) => [-1, 0, 1].map((k) => ({ geo: new SphereGeometry(0.13, 7, 5), x: x + side * 0.36 + k * 0.15, y: 1.57, z: z + 0.32 - Math.abs(k) * 0.05, sz: 1.5, color: c.stone })));
  const stumps = [-1, 1].map((side) => ({ geo: jitter(new CylinderGeometry(0.2, 0.26, 0.4, 7), 0.05, 47), x: x + side * 0.36, y: 1.66, z, gradient: [c.stone, c.light] }));
  return [...steps, ...feet, ...stumps];
}

export function addGothicTower(root, params, _anim, recipe) {
  const c = voidColours(recipe);
  const glass = () => {
    const outline = arch(-0.02, 0);
    return [
      box(WINDOW.half * 1.96, WINDOW.spring - WINDOW.sill, 0.06, 0, (WINDOW.spring + WINDOW.sill) / 2, 0, { gradient: [c.haze, c.glow] }),
      { geo: new CylinderGeometry(0.02, WINDOW.half * 1.36, outline[3][1] - WINDOW.spring, 4), y: (outline[3][1] + WINDOW.spring) / 2, ry: Math.PI / 4, sz: 0.06, gradient: [c.glow, c.star] },
    ];
  };
  addLandmark(root, 'gothicTower', params, recipe, [
    { name: 'stone', parts: () => [...islandParts(seededRand(51), [0.6, 0, 0.6], 4.1, c), ...TURRETS.flatMap((turret, i) => turretParts(turret, c, i)), ...wallParts(c), ...plinthParts(c)], mesh: { cast: true, roughness: 0.8, emissive: recipe.dominant, emissiveIntensity: 0.2 } },
    { name: 'glass', parts: glass, mesh: { flat: false, roughness: 0.3, emissive: c.glow, emissiveIntensity: 0.75 } },
  ]);
}
