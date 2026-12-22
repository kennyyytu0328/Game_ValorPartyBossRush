// Temple gate (5-1): the great double doors the warden guards, one of them a little open on a warm light, in a marble
// frame under a gabled roof with a gold sun, on its own steps above the cloud.
import { BoxGeometry, CylinderGeometry, PlaneGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { marbleColours } from '../terrain/terrace.js';
import { addLandmark } from './landmark.js';

const DOOR = { width: 1.75, height: 3.9, depth: 0.28, y: 0.5 };
const HALF = 3.3;
const ROOF = 4.75;

const box = (w, h, d, x, y, z, look) => ({ geo: new BoxGeometry(w, h, d), x, y, z, ...look });

function frameParts(c) {
  const steps = [[9.6, -1.6, 4.4], [8.8, -0.1, 3.6], [8.0, 0.2, 2.8]].map(([w, y, d], i) => box(w, i ? 0.32 : 3, d, 0, y, 0.3, { gradient: [c.shade, c.marble] }));
  const piers = [-1, 1].flatMap((side) => [
    box(0.9, 4.2, 1.1, side * 2.35, 2.4, 0, { gradient: [c.shade, c.marble] }),
    { geo: new CylinderGeometry(0.36, 0.44, 3.8, 14), x: side * HALF, y: 2.3, z: 0.75, gradient: [c.shade, c.marble] },
    box(1.1, 0.28, 1.1, side * HALF, 0.5, 0.75, { color: c.marble }), box(1.15, 0.3, 1.15, side * HALF, 4.3, 0.75, { color: c.marble }), box(0.98, 0.14, 0.98, side * HALF, 4.1, 0.75, { color: c.gold }),
  ]);
  const roof = [-1, 1].map((side) => box(4.6, 0.32, 2.3, side * 2.06, ROOF + 0.86, 0.35, { rz: -side * 0.36, gradient: [c.shade, c.marble] }));
  const gable = { geo: new CylinderGeometry(4.1, 4.1, 1.2, 3).rotateX(Math.PI / 2).rotateZ(Math.PI), y: ROOF + 0.55, z: 0.3, sy: 0.36, color: c.shade };
  return [...steps, ...piers, box(8.4, 0.55, 2.0, 0, ROOF - 0.05, 0.3, { gradient: [c.shade, c.marble] }), box(8.45, 0.12, 2.05, 0, ROOF - 0.05, 0.3, { color: c.gold }), gable, ...roof, ...sun(c)];
}

function sun(c) {
  const rays = Array.from({ length: 12 }, (_, i) => ({ geo: limb([[0, 0.42, 0], [0, 0.75, 0]], [[0.09, 0.05], [0.015, 0.02]], { segs: 5, steps: 1 }), y: ROOF + 0.85, z: 1.0, rz: (i / 12) * TAU, color: c.gold }));
  return [{ geo: new SphereGeometry(0.36, 14, 8), y: ROOF + 0.85, z: 0.95, sz: 0.4, color: c.gold }, ...rays];
}

// A door leaf hinged at its outer edge: gold rails, a round boss and a ring handle.
function leafParts(c, side, open) {
  const turn = { x: side * (DOOR.width + 0.12), z: 0.1, ry: side * open };
  const on = (w, h, d, x, y, z, color) => ({ geo: new BoxGeometry(w, h, d).translate(-side * x, y, z), ...turn, color });
  const { width: w, height: h, depth: d, y } = DOOR;
  const rails = [0.12, 0.5, 0.88].map((u) => on(w * 0.98, 0.16, d + 0.1, w / 2, y + h * u, 0, c.gold));
  const panels = [0.31, 0.69].map((u) => on(w * 0.66, h * 0.26, d + 0.06, w / 2, y + h * u, 0, c.panel));
  const ring = { geo: new TorusGeometry(0.2, 0.045, 6, 16).translate(-side * w * 0.84, y + h * 0.42, d), ...turn, color: c.gold };
  return [on(w, h, d, w / 2, y + h / 2, 0, c.door), ...rails, ...panels, ring];
}

export function addTempleGate(root, params, anim, recipe) {
  const c = { ...marbleColours(recipe), door: mixHex(recipe.accent, BLACK, 0.25), panel: mixHex(recipe.accent, WHITE, 0.18) };
  const light = mixHex(recipe.secondaryB, WHITE, 0.55);
  addLandmark(root, 'templeGate', params, recipe, [
    { name: 'frame', parts: () => frameParts(c), mesh: { cast: true, roughness: 0.6 } },
    { name: 'doors', parts: () => [...leafParts(c, -1, 0.05), ...leafParts(c, 1, 0.5)], mesh: { roughness: 0.4, metalness: 0.2 } },
    { name: 'light', parts: () => [{ geo: new PlaneGeometry(3.8, DOOR.height), y: DOOR.y + DOOR.height / 2, z: -0.25, color: light }], mesh: { roughness: 1, emissive: light, emissiveIntensity: 0.9 } },
  ]);
}
