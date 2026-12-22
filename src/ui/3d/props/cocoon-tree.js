// Cocoon tree (7-3): the plague matron's home. A vast old trunk with a round hollow in its front, silk stretched over it,
// and fat striped cocoons hanging in the hollow and from two heavy branches. The cocoons glow softly from within.
import { SphereGeometry } from '../vendor/three-slim.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { addLandmark } from './landmark.js';

const HOLLOW = { y: 2.25, z: 1.35, rx: 1.15, ry: 1.5 };
const COCOONS = [[0, 2.35, 1.6, 0.56], [-0.62, 1.75, 1.6, 0.4], [0.62, 1.8, 1.62, 0.42], [-3.3, 2.5, 0.7, 0.52], [-2.5, 3.1, 1.0, 0.38], [3.1, 2.9, 0.8, 0.5], [3.8, 3.3, 0.5, 0.36]];
const GLOW = { base: 0.38, amp: 0.14, speed: 1.1 };
const ROOTS = 7;

function trunkParts(colours) {
  const trunk = { geo: limb([[0, -0.6, 0], [0, 0.6, 0], [0.05, 2.2, -0.05], [-0.1, 4, -0.2], [-0.3, 5.1, -0.4]], [2.35, 1.95, 1.72, 1.6, 1.25], { segs: 14, steps: 2 }), gradient: [colours.dark, colours.bark] };
  const roots = Array.from({ length: ROOTS }, (_, i) => {
    const a = 0.45 + (i / ROOTS) * TAU;
    const at = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    return { geo: limb([at(1.3, 1.7), at(2.3, 0.7), at(3.7, -0.2)], [[0.28, 0.5], [0.3, 0.42], [0.12, 0.14]], { segs: 6, steps: 2, side: [-Math.sin(a), 0.05, Math.cos(a)] }), gradient: [colours.dark, colours.bark] };
  });
  const branches = [[[-1.1, 3.9, 0], [-2.4, 4.4, 0.6], [-4.1, 4.05, 0.7]], [[0.9, 4.0, 0], [2.4, 4.75, 0.5], [4.3, 4.5, 0.5]]].map((path) => ({ geo: limb(path, [0.62, 0.42, 0.18], { segs: 8, steps: 3, side: [0, 1, 0.1] }), gradient: [colours.dark, colours.bark] }));
  const rim = { geo: limb(Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * TAU) * HOLLOW.rx, HOLLOW.y + Math.sin((i / 12) * TAU) * HOLLOW.ry, HOLLOW.z + 0.24]), Array.from({ length: 13 }, () => 0.24), { segs: 7, steps: 1, side: [0, 0, 1] }), gradient: [colours.dark, colours.pale] };
  const dark = { geo: new SphereGeometry(1, 18, 12), y: HOLLOW.y, z: HOLLOW.z, sx: HOLLOW.rx, sy: HOLLOW.ry, sz: 0.34, color: colours.hole };
  const moss = [[-0.9, 4.6, 0.7, 0.8], [0.8, 4.75, 0.4, 0.9], [-3.6, 4.35, 0.7, 0.5], [3.7, 4.85, 0.5, 0.55]].map(([x, y, z, r]) => ({ geo: new SphereGeometry(r, 10, 7), x, y, z, sx: 1.4, sy: 0.4, sz: 1.1, gradient: [mixHex(colours.moss, BLACK, 0.4), colours.moss] }));
  return [trunk, ...roots, ...branches, rim, dark, ...moss];
}

// A fat spindle wound in bands of silk.
const cocoon = (colours) => ([x, y, z, r]) => ({
  geo: sculpt(new SphereGeometry(1, 12, 13), (v) => {
    const band = 1 + 0.07 * Math.cos(v.y * 16);
    v.set(v.x * band, v.y * 1.45, v.z * band);
  }),
  x, y, z, sx: r, paint: (p) => mixHex(colours.silk, colours.stripe, 0.5 + 0.5 * Math.cos(((p.y - y) / r / 1.45) * 16)),
});

function silkParts(colours) {
  const threads = COCOONS.slice(3).map(([x, y, z, r]) => ({ geo: limb([[x, y + r, z], [x, 4.35, z - 0.1]], [0.05, 0.04], { segs: 5, steps: 1 }), color: colours.silk }));
  const web = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * TAU + 0.2;
    const b = a + 1.9;
    const at = (n) => [Math.cos(n) * HOLLOW.rx, HOLLOW.y + Math.sin(n) * HOLLOW.ry, HOLLOW.z + 0.45];
    return { geo: limb([at(a), at(b)], [0.022, 0.022], { segs: 4, steps: 1, side: [0, 0, 1] }), color: colours.silk };
  });
  return [...threads, ...web];
}

export function addCocoonTree(root, params, anim, recipe) {
  const bark = mixHex(recipe.dominant, WHITE, 0.1);
  const colours = {
    bark, dark: mixHex(bark, BLACK, 0.5), pale: mixHex(bark, WHITE, 0.25), hole: mixHex(recipe.dominant, BLACK, 0.88), moss: mixHex(recipe.secondaryA, recipe.accent, 0.15),
    silk: mixHex(recipe.key.color, WHITE, 0.4), stripe: mixHex(recipe.accent, recipe.key.color, 0.45),
  };
  const meshes = addLandmark(root, 'cocoonTree', params, recipe, [
    { name: 'trunk', parts: () => trunkParts(colours), mesh: { cast: true, flat: false, roughness: 0.95 } },
    { name: 'cocoons', parts: () => [...COCOONS.map(cocoon(colours)), ...silkParts(colours)], mesh: { flat: false, roughness: 0.6, emissive: colours.stripe, emissiveIntensity: GLOW.base } },
  ]);
  anim.tickers?.push((t) => meshes.forEach((mesh, i) => { if (i % 2 === 1) mesh.material.emissiveIntensity = GLOW.base + Math.sin(t * GLOW.speed) * GLOW.amp; }));
}
