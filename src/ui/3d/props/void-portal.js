// Void portal (4-3): a tear in the air above a floating dais. A swirl of nebula light with a ragged bright rim turns in it, the
// stones of the gate that once held it hang round it, each with a gold rune, and splinters are being pulled in.
import { BoxGeometry, CylinderGeometry, OctahedronGeometry, RingGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { mixHex } from '../palette.js';
import { seededRand } from '../textures/core.js';
import { TAU, WHITE } from '../constants.js';
import { islandParts, voidColours } from '../terrain/void-ruin.js';
import { addLandmark } from './landmark.js';

const RIFT = { y: 3.1, rx: 1.55, ry: 2.15, segs: 48, rings: 9, arms: 3, twist: 5.5 };
const STONES = 11;
const GAP = [1, 2]; // stones of the ring that are gone, counted from the right side upwards
const PULSE = { base: 0.65, amp: 0.2, speed: 1.4 };

const ragged = (a) => 1 + 0.07 * Math.sin(a * 7) + 0.06 * Math.sin(a * 11 + 1);

function riftParts(c) {
  const swirl = new RingGeometry(0.01, 1, RIFT.segs, RIFT.rings);
  const pos = swirl.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const [x, y] = [pos.getX(i), pos.getY(i)];
    const [a, r] = [Math.atan2(y, x), Math.hypot(x, y)];
    const edge = 1 + (ragged(a) - 1) * r;
    pos.setXYZ(i, x * edge * RIFT.rx, y * edge * RIFT.ry, -0.7 * (1 - r) ** 2);
  }
  swirl.computeVertexNormals();
  const paint = ({ x, y }) => {
    const [u, v] = [x / RIFT.rx, (y - RIFT.y) / RIFT.ry];
    const r = Math.hypot(u, v);
    const arm = 0.5 + 0.5 * Math.sin(Math.atan2(v, u) * RIFT.arms + r * RIFT.twist);
    return r > 0.9 ? mixHex(c.glow, WHITE, 0.65) : mixHex(mixHex(c.night, c.glow, arm * (0.3 + r * 0.7)), c.cloth, 0.45 * (1 - arm) * r);
  };
  return [{ geo: swirl, y: RIFT.y, paint }];
}

function stoneParts(c) {
  const stones = Array.from({ length: STONES }, (_, i) => i).filter((i) => !GAP.includes(i)).flatMap((i) => {
    const a = -0.35 + (i / STONES) * TAU;
    const out = 1.27 + (i % 3) * 0.05;
    const place = { x: Math.cos(a) * RIFT.rx * out, y: RIFT.y + Math.sin(a) * RIFT.ry * out * 0.97, z: (i % 2) * 0.12, rz: a };
    return [
      { geo: jitter(new BoxGeometry(0.55, 0.95, 0.6, 1, 2, 1), 0.06, 71 + i), ...place, gradient: [c.stone, c.light] },
      { geo: new TorusGeometry(0.13, 0.035, 4, 4), ...place, z: place.z + 0.33, color: c.gold }, { geo: new BoxGeometry(0.06, 0.4, 0.05), ...place, z: place.z + 0.33, color: c.gold },
    ];
  });
  const dais = [[2.5, 0.3, 0.15], [1.9, 0.34, 0.42]].map(([r, h, y]) => ({ geo: new CylinderGeometry(r * 0.95, r, h, 10), y, sz: 0.7, gradient: [c.dark, c.light] }));
  return [...dais, ...stones, ...islandParts(seededRand(81), [0, 0, 0], 3.3, c)];
}

const splinterParts = (c) => [[2.7, 4.9, 0.8, 0.26], [2.2, 5.6, 0.4, 0.2], [3.2, 4.2, 0.5, 0.18], [2.0, 4.6, 1.0, 0.15], [-2.8, 5.0, 0.6, 0.2], [-3.1, 2.4, 0.7, 0.17], [2.9, 2.3, 0.9, 0.16]].map(([x, y, z, r], i) => ({
  geo: new OctahedronGeometry(r, 0), x, y, z, sy: 1.8, rz: Math.atan2(RIFT.y - y, -x) + Math.PI / 2, color: i % 2 ? c.gold : c.star,
}));

export function addVoidPortal(root, params, anim, recipe) {
  const c = voidColours(recipe);
  const meshes = addLandmark(root, 'voidPortal', params, recipe, [
    { name: 'stone', parts: () => stoneParts(c), mesh: { cast: true, roughness: 0.75, emissive: recipe.dominant, emissiveIntensity: 0.2 } },
    { name: 'light', parts: () => [...riftParts(c), ...splinterParts(c)], mesh: { flat: false, roughness: 0.4, twoSided: true, emissive: c.glow, emissiveIntensity: PULSE.base } },
  ]);
  anim.tickers?.push((t) => meshes.forEach((mesh, i) => { if (i % 2) mesh.material.emissiveIntensity = PULSE.base + Math.sin(t * PULSE.speed) * PULSE.amp; }));
}
