// Slime cauldron (7-2): a huge iron pot tipped on its side, still glowing inside, with the goo that became the slime
// running out over the rim into a puddle, and the bottles and spoon of whoever was brewing it.
import { CylinderGeometry, LatheGeometry, SphereGeometry, TorusGeometry, Vector2 } from '../vendor/three-slim.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { BLACK, WHITE } from '../constants.js';
import { addLandmark } from './landmark.js';

const POT = { x: 0.3, y: 1.75, z: 0, rx: 1.22, rz: 0.28 };
const PROFILE = [[0.02, -1.75], [0.9, -1.6], [1.6, -0.95], [1.85, 0], [1.68, 0.8], [1.4, 1.2], [1.62, 1.42], [1.5, 1.5], [1.26, 1.2], [1.45, 0.7], [1.6, 0], [1.3, -0.9], [0.02, -1.4]];
const GOO_PULSE = { base: 0.5, amp: 0.18, speed: 1.3 };
const BOTTLES = [[-3.0, 1.6, 0.9, 0], [3.0, 2.3, 0.75, 1], [3.7, 1.5, 1.05, 2]];

function potParts(colours) {
  const ring = (y, radius, tube) => ({ geo: new TorusGeometry(radius, tube, 6, 24).rotateX(Math.PI / 2).translate(0, y, 0), ...POT, color: colours.edge });
  const feet = [0.4, 2.5, 4.6].map((a) => ({ geo: limb([[Math.cos(a) * 1.0, -1.4, Math.sin(a) * 1.0], [Math.cos(a) * 1.35, -2.1, Math.sin(a) * 1.35]], [0.24, 0.14], { segs: 7, steps: 1 }), ...POT, color: colours.edge }));
  const handles = [0, Math.PI].map((a) => ({ geo: new TorusGeometry(0.42, 0.1, 6, 14).translate(Math.cos(a) * 1.95, 0.55, 0), ...POT, color: colours.edge }));
  const spoon = { geo: limb([[-2.9, 0.1, 0.9], [-1.9, 1.7, 0.3], [-1.35, 3.3, -0.3]], [[0.34, 0.12], [0.1, 0.09], [0.12, 0.1]], { segs: 7, steps: 3, side: [0.2, 0, 1] }), gradient: [colours.wood, mixHex(colours.wood, WHITE, 0.25)] };
  return [
    { geo: new LatheGeometry(PROFILE.map(([r, y]) => new Vector2(r, y)), 28), ...POT, gradient: [colours.iron, colours.shine] },
    ring(1.42, 1.58, 0.13), ring(0.2, 1.84, 0.08), ...feet, ...handles, spoon,
  ];
}

// The goo inside the pot, the tongue of it over the rim, its puddle and the bubbles on top.
function gooParts(colours) {
  const puddle = sculpt(new CylinderGeometry(2.4, 2.6, 0.16, 32, 1), (v) => {
    const wave = 1 + 0.14 * Math.sin(Math.atan2(v.z, v.x) * 5 + 1);
    v.set(v.x * wave, v.y, v.z * wave * 0.62);
  });
  const bubbles = [[-0.9, 0.3, 3.1, 0.24], [0.9, 0.26, 3.6, 0.17], [1.7, 0.28, 2.8, 0.28], [-0.2, 0.75, 2.5, 0.22], [0.6, 1.3, 1.9, 0.2]].map(([x, y, z, r]) => ({ geo: new SphereGeometry(r, 9, 7), x, y, z, color: colours.gooLight }));
  return [
    { geo: new CylinderGeometry(1.4, 1.4, 0.1, 24), x: POT.x - 0.08, y: POT.y + 0.32, z: 0.95, rx: POT.rx, rz: POT.rz, color: colours.goo },
    { geo: limb([[0.2, 1.5, 0.9], [0.1, 1.05, 1.75], [0, 0.4, 2.2], [0, 0.1, 2.9]], [[0.95, 0.3], [0.85, 0.28], [0.95, 0.22], [1.3, 0.1]], { segs: 10, steps: 3 }), gradient: [colours.goo, colours.gooLight] },
    { geo: puddle, x: 0.2, y: 0.08, z: 3.0, gradient: [colours.gooDark, colours.goo] }, ...bubbles,
  ];
}

function bottleParts(colours) {
  return BOTTLES.flatMap(([x, z, size, i]) => [
    { geo: new LatheGeometry([[0.01, 0], [0.4, 0.02], [0.5, 0.35], [0.36, 0.7], [0.14, 0.88], [0.14, 1.2], [0.2, 1.24], [0.01, 1.25]].map(([r, y]) => new Vector2(r, y)), 14), x, z, sx: size, gradient: [colours.glass[i], mixHex(colours.glass[i], WHITE, 0.4)] },
    { geo: new CylinderGeometry(0.13, 0.11, 0.2, 8), x, y: 1.32 * size, z, sx: size, color: colours.wood },
  ]);
}

export function addSlimeCauldron(root, params, anim, recipe) {
  const goo = mixHex(recipe.secondaryB, recipe.accent, 0.25);
  const iron = mixHex(mixHex(recipe.skyHorizon, recipe.fill.sky, 0.3), BLACK, 0.35);
  const colours = {
    iron, shine: mixHex(iron, WHITE, 0.25), edge: mixHex(iron, WHITE, 0.14), wood: mixHex(recipe.dominant, WHITE, 0.15),
    goo, gooDark: mixHex(goo, BLACK, 0.35), gooLight: mixHex(goo, WHITE, 0.4), glass: [recipe.accent, recipe.secondaryB, mixHex(recipe.key.color, recipe.accent, 0.3)],
  };
  const meshes = addLandmark(root, 'slimeCauldron', params, recipe, [
    { name: 'pot', parts: () => potParts(colours), mesh: { cast: true, flat: false, roughness: 0.45, metalness: 0.35 } },
    { name: 'goo', parts: () => gooParts(colours), mesh: { flat: false, roughness: 0.12, emissive: goo, emissiveIntensity: GOO_PULSE.base } },
    { name: 'bottles', parts: () => bottleParts(colours), mesh: { flat: false, roughness: 0.2 } },
  ]);
  anim.tickers?.push((t) => meshes.forEach((mesh, i) => { if (i % 3 === 1) mesh.material.emissiveIntensity = GOO_PULSE.base + Math.sin(t * GOO_PULSE.speed) * GOO_PULSE.amp; }));
}
