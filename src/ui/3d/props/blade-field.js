// Blade field (4-2): a floating mound where the assassin plants the weapons of its victims: swords, axes and spears stuck in
// the stone at every angle, with torn rags tied to them.
import { BoxGeometry, CylinderGeometry, SphereGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { placed } from '../merge.js';
import { seededRand } from '../textures/core.js';
import { BLACK, WHITE } from '../constants.js';
import { islandParts, voidColours } from '../terrain/void-ruin.js';
import { addLandmark } from './landmark.js';

// [kind, x, z, size, lean to the side, lean to the front, turn]
const WEAPONS = [
  ['sword', 0, 0, 1.5, 0.05, 0.02, 0.2], ['sword', -1.5, 0.5, 1.1, 0.26, 0.1, -0.4], ['axe', 1.4, 0.4, 1.15, -0.22, 0.05, 0.3], ['spear', -0.8, -0.9, 1.25, 0.12, -0.1, 0], ['spear', 2.3, -0.5, 1.1, -0.3, -0.05, 0.4],
  ['sword', 0.8, 1.5, 0.85, -0.35, 0.2, 0.6], ['axe', -2.5, -0.4, 0.95, 0.3, 0, -0.2], ['sword', 2.7, 0.9, 0.8, -0.15, 0.25, 0.1], ['sword', -0.7, 1.7, 0.75, 0.4, 0.15, -0.8], ['sword', 1.0, -1.2, 1.2, -0.1, -0.15, 0.9],
];
const RAGS = [[0, 2.55, 0.12, 1.5, 1], [-0.95, 3.2, -0.8, 1.8, -1], [2.75, 2.75, -0.45, 1.5, 1], [-2.25, 1.75, -0.3, 1.0, -1]]; // [x, y, z, length, way]

// Every weapon stands with its point at the origin and its grip up.
const SHAPES = {
  sword: (c) => [
    { geo: limb([[0, -0.15, 0], [0, 0.5, 0], [0, 1.75, 0]], [[0.12, 0.035], [0.15, 0.045], [0.16, 0.05]], { segs: 6, steps: 1 }), gradient: [c.steelDark, c.steel] }, { geo: new BoxGeometry(0.72, 0.13, 0.17), y: 1.8, color: c.gold },
    { geo: new CylinderGeometry(0.06, 0.07, 0.46, 7), y: 2.08, color: c.wood }, { geo: new SphereGeometry(0.11, 8, 6), y: 2.35, color: c.gold },
  ],
  axe: (c) => [
    { geo: new CylinderGeometry(0.065, 0.075, 2.3, 7), y: 1.05, color: c.wood }, { geo: new SphereGeometry(0.1, 7, 5), y: 2.2, color: c.gold },
    ...[-1, 1].map((side) => ({ geo: limb([[side * 0.05, 0.35, 0], [side * 0.3, 0.35, 0], [side * 0.55, 0.32, 0]], [[0.12, 0.07], [0.26, 0.05], [0.46, 0.015]], { segs: 6, steps: 2, side: [0, 1, 0] }), gradient: [c.steelDark, c.steel] })),
  ],
  spear: (c) => [{ geo: new CylinderGeometry(0.05, 0.06, 2.9, 6), y: 1.3, color: c.wood }, { geo: limb([[0, 2.65, 0], [0, 2.95, 0], [0, 3.4, 0]], [[0.07, 0.05], [0.19, 0.05], [0.01, 0.01]], { segs: 6, steps: 2 }), gradient: [c.steel, c.steelDark] }],
};

function weaponParts(c) {
  return WEAPONS.flatMap(([kind, x, z, size, side, front, turn]) => SHAPES[kind](c).map((part) => {
    // First the part into its weapon, then the weapon into the mound.
    const { geo, x: px = 0, y: py = 0, z: pz = 0, ...look } = part;
    return { geo: placed(geo, { x: px, y: py, z: pz }), x, y: 0.25, z, sx: size, sy: size, sz: size, rx: front, ry: turn, rz: side, ...look };
  }));
}

const ragParts = (c) => RAGS.map(([x, y, z, length, way], i) => ({
  geo: limb([[x, y, z], [x + way * length * 0.4, y - 0.12, z + 0.12], [x + way * length * 0.75, y - 0.5, z - 0.05], [x + way * length, y - 0.45, z + 0.15]], [[0.2, 0.03], [0.24, 0.025], [0.2, 0.02], [0.05, 0.01]], { segs: 6, steps: 3, side: [0, 1, 0] }), color: i % 2 ? c.ragDark : c.rag,
}));

export function addBladeField(root, params, _anim, recipe) {
  const base = voidColours(recipe);
  const c = { ...base, steel: mixHex(recipe.secondaryB, WHITE, 0.6), steelDark: mixHex(recipe.secondaryB, base.stone, 0.6), wood: mixHex(recipe.secondaryA, BLACK, 0.55), rag: recipe.secondaryA, ragDark: mixHex(recipe.secondaryA, BLACK, 0.35), gold: mixHex(recipe.accent, base.light, 0.35) };
  const mound = () => [
    ...islandParts(seededRand(61), [0, 0, 0.2], 3.7, c), { geo: jitter(new CylinderGeometry(1.7, 3.1, 0.5, 9, 1), 0.12, 62), y: 0.2, z: 0.1, gradient: [c.stone, c.light] },
    ...[[-2.6, 1.6, 0.5], [2.0, 2.0, 0.42], [3.0, -0.8, 0.55]].map(([x, z, r], i) => ({ geo: jitter(new CylinderGeometry(r * 0.6, r, r * 1.2, 6), 0.1, 63 + i), x, y: r * 0.5, z, rz: 0.2, gradient: [c.dark, c.light] })),
  ];
  addLandmark(root, 'bladeField', params, recipe, [
    { name: 'mound', parts: mound, mesh: { cast: true, roughness: 0.85, emissive: recipe.dominant, emissiveIntensity: 0.2 } },
    { name: 'weapons', parts: () => weaponParts(c), mesh: { cast: true, roughness: 0.3, metalness: 0.35, emissive: recipe.secondaryB, emissiveIntensity: 0.12 } },
    { name: 'rags', parts: () => ragParts(c), mesh: { flat: false, roughness: 0.9, emissive: recipe.secondaryA, emissiveIntensity: 0.25 } },
  ]);
}
