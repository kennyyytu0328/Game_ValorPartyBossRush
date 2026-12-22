// Hollow log (1-2): a fallen giant, as thick as a house, whose open end gapes at the clearing like a cave. Moss lies on its
// back, shelf fungus climbs its side and glowing mushrooms crowd round the mouth and inside it.
import { CylinderGeometry, LatheGeometry, SphereGeometry, Vector2 } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { forestColours } from '../terrain/forest.js';
import { addLandmark } from './landmark.js';

const LOG = { radius: 1.75, hole: 1.4, length: 6.6, turn: 0.5, y: 1.45 };
// [x, y, z, size, tint, lean] of the glowing mushrooms: at the mouth, on the back and inside.
const SHROOMS = [
  [-2.0, 0, 1.0, 1.15, 0, 0.1], [-2.7, 0, 0.3, 0.75, 1, 0.2], [1.9, 0, 1.2, 0.9, 1, -0.15], [2.5, 0, 0.5, 1.25, 0, -0.1], [1.35, 0, 1.75, 0.5, 2, 0], [-1.3, 0, 1.6, 0.5, 2, 0.1],
  [-0.5, 3.05, -0.9, 0.8, 1, 0.12], [0.35, 3.1, -1.9, 1.05, 0, -0.1], [-0.75, 2.95, -2.6, 0.7, 2, 0.2], [-0.45, 0.3, -0.7, 0.6, 2, 0.05], [0.5, 0.28, -1.1, 0.75, 1, -0.05],
];

// Along the log: z runs from the mouth (0) back to -length; everything is turned a little towards the clearing.
const inLog = (parts) => parts.map((part) => ({ ...part, geo: sculpt(part.geo, (v) => { const [x, z] = [v.x, v.z]; v.x = Math.cos(LOG.turn) * x + Math.sin(LOG.turn) * z; v.z = Math.cos(LOG.turn) * z - Math.sin(LOG.turn) * x; }) }));

function logParts(c) {
  const wavy = (v) => { const a = Math.atan2(v.x, v.y); const k = 1 + 0.045 * Math.sin(a * 7) + 0.03 * Math.sin(a * 3 + v.z); v.set(v.x * k, v.y * k + LOG.y, v.z); };
  // One skin: over the bark, round the broken rim and into the hole.
  const skin = new LatheGeometry([[0.02, -LOG.length], [LOG.radius * 0.72, -LOG.length], [LOG.radius * 0.86, -LOG.length * 0.7], [LOG.radius * 0.93, -LOG.length * 0.35], [LOG.radius, -0.5], [LOG.radius * 1.06, 0], [LOG.radius * 0.96, 0.12], [LOG.hole, 0.02], [LOG.hole * 0.94, -1.2], [LOG.hole * 0.84, -2.6], [0.02, -2.8]].map(([r, y]) => new Vector2(r, y)), 22).rotateX(Math.PI / 2);
  const paint = ({ x, y, z }) => {
    const out = Math.hypot(x, y - LOG.y);
    if (z > -0.02) return c.wood;
    if (out < LOG.hole * 1.03 && z > -2.9) return mixHex(c.woodDark, c.night, clamp(-z * 0.55));
    return mixHex(mixHex(c.barkDark, c.bark, clamp(y * 0.32)), c.moss, y > LOG.y * 1.72 ? 0.9 : 0.2 * (0.5 + 0.5 * Math.sin(z * 4)));
  };
  const branch = { geo: limb([[1.4, 2.3, -3.6], [2.4, 3.1, -3.9], [2.9, 3.9, -3.7]], [0.42, 0.3, 0.2], { segs: 8, steps: 2 }), gradient: [c.barkDark, c.bark] };
  const roots = [[-1.2, 2.4, -6.3, -2.6, 3.3, -7.0], [0.4, 3.0, -6.4, 0.7, 4.3, -7.1], [1.4, 1.9, -6.3, 2.8, 2.5, -7.0]].map(([ax, ay, az, bx, by, bz]) => ({ geo: limb([[ax, ay, az], [(ax + bx) / 2, (ay + by) / 2 + 0.2, (az + bz) / 2], [bx, by, bz]], [0.36, 0.26, 0.07], { segs: 7, steps: 2 }), gradient: [c.barkDark, c.bark] }));
  const moss = [[-0.4, -1.4, 1.1], [0.3, -3.2, 1.3], [-0.2, -5.0, 1.0]].map(([x, z, r], i) => ({ geo: jitter(new SphereGeometry(r, 10, 5), 0.08, 171 + i), x, y: LOG.y + LOG.radius * 0.88, z, sy: 0.24, color: i % 2 ? c.moss : c.grassLight }));
  const shelves = [[0.3, -0.7, 0.42], [0.72, -1.3, 0.34], [0.12, -1.9, 0.38], [0.55, -2.5, 0.3]].flatMap(([lift, z, r]) => [1, -1].map((side) => ({ geo: new SphereGeometry(r, 9, 5), x: side * LOG.radius * Math.cos(lift), y: LOG.y + LOG.radius * Math.sin(lift), z, sy: 0.3, color: c.shelf })));
  return inLog([{ geo: sculpt(skin, wavy), paint }, branch, ...roots, ...moss, ...shelves]);
}

const clamp = (n) => Math.min(1, Math.max(0, n));

function shroomParts(c) {
  const stalks = SHROOMS.map(([x, y, z, s, , lean]) => ({ geo: limb([[x, y - 0.1, z], [x + lean * 0.3 * s, y + 0.45 * s, z], [x + lean * s, y + 0.95 * s, z]], [0.16 * s, 0.12 * s, 0.14 * s], { segs: 6, steps: 1 }), color: c.stalk }));
  const caps = SHROOMS.map(([x, y, z, s, tint, lean]) => ({ geo: sculpt(new SphereGeometry(1, 10, 5, 0, TAU, 0, Math.PI * 0.62), (v) => { v.set(v.x * 0.58 * s, (v.y > 0 ? v.y * 0.5 : v.y * 0.25) * s, v.z * 0.58 * s); }), x: x + lean * s, y: y + 0.95 * s, z, rz: -lean, gradient: [mixHex(c.caps[tint], BLACK, 0.25), c.caps[tint]] }));
  return inLog([...stalks, ...caps]);
}

function glowParts(c) {
  const spots = SHROOMS.flatMap(([x, y, z, s, , lean]) => [[0, 0.5, 0], [0.34, 0.36, 0.2], [-0.3, 0.38, 0.24], [0.05, 0.34, -0.38]].map(([dx, dy, dz]) => ({ geo: new SphereGeometry(0.1 * s, 5, 3), x: x + (lean + dx) * s, y: y + (0.93 + dy) * s, z: z + dz * s, sy: 0.6, color: c.glow })));
  const disc = { geo: new CylinderGeometry(LOG.hole * 0.6, LOG.hole * 0.6, 0.04, 12).rotateX(Math.PI / 2), y: LOG.y - 0.15, z: -2.5, color: mixHex(c.glow, BLACK, 0.45) };
  return inLog([...spots.map(({ x, y, z, ...part }) => ({ ...part, geo: sculpt(part.geo, (v) => { v.set(v.x + x, v.y + y, v.z + z); }) })), { ...disc, y: 0, z: 0, geo: sculpt(disc.geo, (v) => { v.set(v.x, v.y + LOG.y - 0.15, v.z - 2.5); }) }]);
}

export function addHollowLog(root, params, _anim, recipe) {
  const base = forestColours(recipe);
  const c = {
    ...base, bark: mixHex(recipe.secondaryA, recipe.dominant, 0.35), barkDark: mixHex(mixHex(recipe.secondaryA, recipe.dominant, 0.35), BLACK, 0.6), wood: mixHex(recipe.secondaryA, WHITE, 0.55), woodDark: mixHex(recipe.secondaryA, BLACK, 0.4), night: mixHex(recipe.skyTop, BLACK, 0.6), shelf: mixHex(recipe.accent, WHITE, 0.45), stalk: mixHex(recipe.secondaryA, WHITE, 0.72),
    caps: [recipe.accent, recipe.secondaryA, mixHex(recipe.accent, recipe.secondaryA, 0.5)],
  };
  addLandmark(root, 'hollowLog', params, recipe, [
    { name: 'log', parts: () => logParts(c), mesh: { cast: true, flat: false, roughness: 0.95 } },
    { name: 'shrooms', parts: () => shroomParts(c), mesh: { cast: true, flat: false, roughness: 0.6, emissive: recipe.accent, emissiveIntensity: 0.12 } },
    { name: 'glow', parts: () => glowParts(c), mesh: { flat: false, roughness: 0.4, emissive: c.glow, emissiveIntensity: 1.1 } },
  ]);
}
