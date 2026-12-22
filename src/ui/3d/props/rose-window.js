// Rose window (5-3): the great round stained-glass window of a fallen chapel wall. Its stone ring still stands on a broken
// piece of wall, but the upper right of the glass burst when the angel fell through it: petals are gone and splinters
// hang in the air beside the hole. The glass glows with the sky behind it.
import { BoxGeometry, CylinderGeometry, IcosahedronGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { fan, limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { marbleColours } from '../terrain/terrace.js';
import { addLandmark } from './landmark.js';

const CENTRE = 3.35;
const RADIUS = 2.55;
const PETALS = 12;
const BROKEN = [0, 1, 2]; // petals gone, counted from the top towards +x
const GLOW = { base: 0.55, amp: 0.15, speed: 0.9 };
const SPLINTERS = [[2.3, 5.6, 0.9, 0.42], [3.1, 4.9, 0.6, 0.34], [2.9, 6.3, 0.2, 0.28], [3.8, 5.7, 0.7, 0.26], [1.6, 6.2, 1.2, 0.3], [3.7, 4.1, 1.1, 0.3], [2.6, 3.9, 1.5, 0.24]];

const headingOf = (i) => ((i + 0.5) / PETALS) * TAU;

function stoneParts(c) {
  const arc = (TAU * (PETALS - BROKEN.length)) / PETALS;
  // The ring starts where the broken stretch ends and runs on to the top again.
  const start = Math.PI / 2;
  const ring = (radius, tube, depth, color) => ({ geo: new TorusGeometry(radius, tube, 7, 40, arc), y: CENTRE, z: depth, rz: start, color });
  const spokes = Array.from({ length: PETALS }, (_, i) => i).filter((i) => i === 0 || i > BROKEN.length - 1).map((i) => {
    const a = (i / PETALS) * TAU;
    return { geo: limb([[Math.sin(a) * 0.6, CENTRE + Math.cos(a) * 0.6, 0], [Math.sin(a) * RADIUS, CENTRE + Math.cos(a) * RADIUS, 0]], [0.09, 0.09], { segs: 5, steps: 1, side: [0, 0, 1] }), color: c.shade };
  });
  const wall = [
    { geo: jitter(new BoxGeometry(6.4, 1.5, 1.2, 6, 2, 2), 0.08, 53), y: 0.35, gradient: [c.deep, c.marble] }, { geo: new BoxGeometry(6.9, 3.2, 1.9), y: -1.8, gradient: [c.deep, c.shade] },
    { geo: jitter(new BoxGeometry(0.95, 3.4, 1.1, 2, 4, 2), 0.1, 54), x: -3.05, y: 2.4, gradient: [c.shade, c.marble] }, { geo: jitter(new BoxGeometry(0.95, 1.7, 1.1, 2, 3, 2), 0.12, 55), x: 3.05, y: 1.6, gradient: [c.shade, c.marble] },
    { geo: new CylinderGeometry(0.01, 0.85, 1.1, 4), x: -3.05, y: 4.6, ry: Math.PI / 4, color: c.gold },
  ];
  const rubble = [[3.9, 0.7, 0.55], [2.9, 1.3, 0.42], [-3.7, 1.0, 0.4]].map(([x, z, r], i) => ({ geo: jitter(new IcosahedronGeometry(r, 1), 0.2, 56 + i), x, y: 0.0, z, gradient: [c.shade, c.marble] }));
  return [ring(RADIUS + 0.22, 0.32, 0, c.marble), ring(RADIUS - 0.02, 0.1, 0.18, c.gold), { geo: new TorusGeometry(0.62, 0.13, 7, 22), y: CENTRE, color: c.gold }, ...spokes, ...wall, ...rubble];
}

function glassParts(glass) {
  const petals = Array.from({ length: PETALS }, (_, i) => i).filter((i) => !BROKEN.includes(i)).flatMap((i) => [[0.62, 1.6, i], [1.6, RADIUS, i + 1]].map(([from, to, tint]) => ({
    geo: fan({ sweep: (TAU / PETALS) * 0.94, radiusAt: () => to, liftAt: (_u, out) => (out * to < from ? -0.04 : 0), segs: 5, rows: 4 }), y: CENTRE, z: from > 1 ? -0.05 : 0.03, rz: -headingOf(i), color: glass[tint % glass.length],
  })));
  const heart = { geo: new CylinderGeometry(0.6, 0.6, 0.06, 18).rotateX(Math.PI / 2), y: CENTRE, z: 0.06, color: glass[1] };
  const splinters = SPLINTERS.map(([x, y, z, r], i) => ({ geo: new CylinderGeometry(r, r * 0.4, 0.05, 3), x, y, z, rx: 1.2 + i * 0.3, rz: i * 1.1, color: glass[i % glass.length] }));
  return [...petals, heart, ...splinters];
}

export function addRoseWindow(root, params, anim, recipe) {
  const glass = [recipe.accent, mixHex(recipe.secondaryA, recipe.accent, 0.15), recipe.secondaryB, mixHex(recipe.skyTop, WHITE, 0.15)].map((hex) => mixHex(hex, BLACK, 0.05));
  const meshes = addLandmark(root, 'roseWindow', params, recipe, [
    { name: 'stone', parts: () => stoneParts(marbleColours(recipe)), mesh: { cast: true, roughness: 0.7 } },
    { name: 'glass', parts: () => glassParts(glass), mesh: { flat: false, roughness: 0.15, twoSided: true, emissive: recipe.accent, emissiveIntensity: GLOW.base } },
  ]);
  anim.tickers?.push((t) => meshes.forEach((mesh, i) => { if (i % 2) mesh.material.emissiveIntensity = GLOW.base + Math.sin(t * GLOW.speed) * GLOW.amp; }));
}
