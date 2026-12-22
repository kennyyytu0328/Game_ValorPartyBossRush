// Totem altar (2-2): a stepped round altar with a great bowl of fire, watched by three carved totem poles. Every pole is a pile
// of grumpy painted faces: round eyes, a beak or teeth, and wings or horns on the top one.
import { BoxGeometry, ConeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { placed } from '../merge.js';
import { seededRand } from '../textures/core.js';
import { BLACK, WHITE } from '../constants.js';
import { columnParts, lavaColours } from '../terrain/lava-lake.js';
import { addLandmark } from './landmark.js';

const HEAD = { height: 1.3, radius: 0.62 };
// [x, z, turn, faces from the ground up, what the top one wears]
const POLES = [[-2.35, -0.9, 0.35, ['teeth', 'beak'], 'horns'], [0.1, -2.0, 0, ['beak', 'teeth', 'beak'], 'wings'], [2.45, -0.8, -0.35, ['teeth', 'beak'], 'wings']];
const FLAMES = [[0, 0, 1.6, 0.42], [-0.34, 0.12, 1.05, 0.28], [0.36, 0.08, 1.15, 0.28], [0.05, 0.32, 0.8, 0.24], [-0.1, -0.3, 1.2, 0.3]]; // [x, z, height, width]

function faceParts(kind, y, paints) {
  const { base, trim, mark, bone, dark } = paints;
  const eyes = [-1, 1].flatMap((side) => [
    { geo: new SphereGeometry(0.2, 7, 4), x: side * 0.25, y: y + 0.82, z: 0.5, sz: 0.6, color: bone }, { geo: new SphereGeometry(0.11, 6, 4), x: side * 0.23, y: y + 0.81, z: 0.6, sz: 0.5, color: dark }, { geo: new BoxGeometry(0.46, 0.13, 0.2), x: side * 0.26, y: y + 1.04, z: 0.55, rz: side * 0.26, color: mark },
  ]);
  const mouth = kind === 'beak'
    ? [{ geo: limb([[0, y + 0.62, 0.5], [0, y + 0.55, 0.85], [0, y + 0.3, 1.0]], [[0.2, 0.18], [0.14, 0.14], [0.02, 0.02]], { segs: 7, steps: 2 }), color: trim }]
    : [{ geo: new BoxGeometry(0.72, 0.3, 0.2), y: y + 0.36, z: 0.54, color: dark }, ...[-0.24, 0, 0.24].map((x) => ({ geo: new BoxGeometry(0.17, 0.17, 0.08), x, y: y + 0.42, z: 0.65, color: bone }))];
  return [{ geo: new CylinderGeometry(HEAD.radius, HEAD.radius * 0.94, HEAD.height - 0.14, 10), y: y + HEAD.height / 2 - 0.07, color: base }, { geo: new CylinderGeometry(HEAD.radius * 1.1, HEAD.radius * 1.1, 0.16, 10), y: y + HEAD.height - 0.07, color: trim }, ...eyes, ...mouth];
}

const crowns = {
  horns: (y, { bone }) => [-1, 1].map((side) => ({ geo: limb([[side * 0.4, y - 0.2, 0], [side * 0.95, y + 0.05, 0], [side * 1.05, y + 0.7, 0.05]], [0.2, 0.16, 0.02], { segs: 7, steps: 3, side: [0, 0, 1] }), color: bone })),
  wings: (y, { trim, mark }) => [-1, 1].flatMap((side) => [0, 1, 2].map((i) => ({ geo: limb([[side * 0.45, y - 0.5 - i * 0.16, -0.1], [side * (1.1 - i * 0.1), y - 0.35 - i * 0.2, -0.12], [side * (1.6 - i * 0.24), y - 0.1 - i * 0.34, -0.15]], [[0.1, 0.05], [0.17, 0.05], [0.03, 0.03]], { segs: 6, steps: 2, side: [0, 1, 0] }), color: i % 2 ? mark : trim }))),
};

function poleParts([x, z, turn, faces, top], c) {
  const sets = [{ base: c.red, trim: c.gold, mark: c.dark }, { base: c.teal, trim: c.gold, mark: c.red }, { base: c.gold, trim: c.red, mark: c.dark }];
  const parts = faces.flatMap((kind, i) => faceParts(kind, 0.25 + i * HEAD.height, { ...sets[(i + faces.length) % sets.length], bone: c.bone, dark: c.dark }));
  const all = [{ geo: new CylinderGeometry(0.78, 0.9, 0.3, 8), y: 0.13, color: c.stone }, ...parts, ...crowns[top](0.25 + faces.length * HEAD.height, { trim: c.gold, mark: c.red, bone: c.bone })];
  // First every part into its pole, then the pole to its place.
  return all.map(({ geo, color, ...at }) => ({ geo: placed(geo, at), x, z, ry: turn, color }));
}

function altarParts(c) {
  const steps = [[1.75, 0.35], [1.35, 0.7], [0.95, 1.05]].map(([r, y], i) => ({ geo: new CylinderGeometry(r, r * 1.05, 0.36, 12), y: y - 0.18, z: 0.7, gradient: [c.dark, i % 2 ? c.light : c.stone] }));
  const bowl = { geo: new CylinderGeometry(1.0, 0.5, 0.6, 14), y: 1.4, z: 0.7, gradient: [c.dark, c.gold] };
  const rim = { geo: new TorusGeometry(1.0, 0.09, 5, 16).rotateX(Math.PI / 2), y: 1.7, z: 0.7, color: c.gold };
  const spikes = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return { geo: new ConeGeometry(0.1, 0.42, 6), x: Math.cos(a) * 1.08, y: 1.9, z: 0.7 + Math.sin(a) * 1.08, color: c.bone }; });
  return [...steps, bowl, rim, ...spikes];
}

export function addTotemAltar(root, params, _anim, recipe) {
  const base = lavaColours(recipe);
  const c = { ...base, red: mixHex(recipe.accent, BLACK, 0.12), teal: mixHex(recipe.secondaryA, BLACK, 0.25), gold: recipe.secondaryB, bone: mixHex(recipe.secondaryB, WHITE, 0.78), dark: mixHex(recipe.dominant, BLACK, 0.7) };
  const fire = () => FLAMES.map(([x, z, height, width], i) => ({ geo: limb([[x, 1.6, 0.7 + z], [x * 1.3, 1.6 + height * 0.35, 0.7 + z], [x * 0.9 + 0.08, 1.6 + height * 0.7, 0.7 + z], [x * 1.2, 1.6 + height, 0.7 + z]], [width * 0.8, width, width * 0.55, 0.02], { segs: 6, steps: 1 }), gradient: [c.hot, i ? c.lava : c.hot] }));
  addLandmark(root, 'totemAltar', params, recipe, [
    { name: 'stone', parts: () => [...columnParts(seededRand(83), [0, 0, -0.2], 4.0, c), ...altarParts(c)], mesh: { cast: true, roughness: 0.85, emissive: recipe.dominant, emissiveIntensity: 0.15 } },
    { name: 'poles', parts: () => POLES.flatMap((pole) => poleParts(pole, c)), mesh: { cast: true, flat: false, roughness: 0.75, emissive: recipe.accent, emissiveIntensity: 0.08 } },
    { name: 'fire', parts: fire, mesh: { flat: false, roughness: 0.6, emissive: c.lava, emissiveIntensity: 1.1 } },
  ]);
}
