// Stone circle (1-1): seven mossy standing stones, some still carrying their lintels, round a low altar. The eighth has got up
// and left: there is a hole where it stood and two big footprints that lead to the clearing.
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { mixHex } from '../palette.js';
import { vary } from '../merge.js';
import { seededRand } from '../textures/core.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { forestColours } from '../terrain/forest.js';
import { addLandmark } from './landmark.js';

const RING = 2.9;
const STONES = 8;
const GAP = 1; // the place in the ring that is empty: front right, seen from the clearing
const LINTELS = [4, 6]; // each lies on this stone and the next one
const heading = (i) => (i / STONES) * TAU + 0.12;
const place = (i) => [Math.cos(heading(i)) * RING, Math.sin(heading(i)) * RING];
const HEIGHTS = [2.3, 0, 1.6, 2.7, 3.3, 3.3, 3.2, 3.2];

function circleParts(c) {
  const rand = seededRand(101);
  const stones = HEIGHTS.flatMap((tall, i) => {
    if (i === GAP) return [];
    const [x, z] = place(i);
    const [ry, lean] = [-heading(i) + Math.PI / 2, LINTELS.some((l) => l === i || l + 1 === i) ? 0 : vary(rand, 0.09)];
    const stone = { geo: jitter(new BoxGeometry(1.05, tall + 0.6, 0.66, 2, 4, 2), 0.09, 102 + i), x, y: tall / 2 - 0.3, z, ry, rz: lean, gradient: [c.stoneDark, c.pale] };
    const foot = { geo: jitter(new SphereGeometry(0.75, 8, 4), 0.09, 112 + i), x, y: 0, z, sy: 0.3, color: c.moss };
    const cap = { geo: jitter(new SphereGeometry(0.58, 9, 4), 0.06, 122 + i), x: x - Math.sin(lean) * tall, y: tall, z, ry, sx: 1.05, sy: 0.3, sz: 0.7, color: c.grassLight };
    return LINTELS.some((l) => l === i || l + 1 === i) ? [stone, foot] : [stone, foot, cap];
  });
  const lintels = LINTELS.flatMap((i) => {
    const [[ax, az], [bx, bz]] = [place(i), place(i + 1)];
    const at = { x: (ax + bx) / 2, z: (az + bz) / 2, ry: -Math.atan2(bz - az, bx - ax) };
    return [{ geo: jitter(new BoxGeometry(3.3, 0.55, 0.78, 4, 2, 2), 0.07, 132 + i), ...at, y: HEIGHTS[i] + 0.2, gradient: [c.stone, c.pale] }, { geo: jitter(new BoxGeometry(2.6, 0.2, 0.7, 4, 1, 2), 0.09, 142 + i), ...at, y: HEIGHTS[i] + 0.55, color: c.moss }];
  });
  const altar = [{ geo: jitter(new CylinderGeometry(1.0, 1.15, 0.5, 9, 1), 0.05, 151), y: 0.2, gradient: [c.stoneDark, c.stone] }, { geo: jitter(new CylinderGeometry(0.85, 0.95, 0.18, 9, 1), 0.04, 152), y: 0.52, color: c.pale }];
  const [gx, gz] = place(GAP);
  const hole = [{ geo: new CylinderGeometry(0.72, 0.62, 0.05, 11), x: gx, y: 0.05, z: gz, sz: 0.8, color: c.soil }, ...Array.from({ length: 8 }, (_, i) => ({ geo: jitter(new SphereGeometry(0.26, 6, 4), 0.06, 161 + i), x: gx + Math.cos((i / 8) * TAU) * 0.86, y: 0.04, z: gz + Math.sin((i / 8) * TAU) * 0.72, sy: 0.7, color: c.earth }))];
  const prints = [[3.1, 3.5, 0.3], [2.2, 4.4, -0.1]].flatMap(([x, z, turn]) => [{ geo: new CylinderGeometry(0.42, 0.42, 0.05, 10), x, y: 0.05, z, ry: turn, sz: 1.35, color: c.soil }, ...[-0.28, 0, 0.28].map((dx) => ({ geo: new CylinderGeometry(0.13, 0.13, 0.05, 7), x: x + dx, y: 0.05, z: z + 0.72 - Math.abs(dx) * 0.4, color: c.soil }))]);
  return [...stones, ...lintels, ...altar, ...hole, ...prints];
}

// Signs that still glow on the inner faces and the altar.
function runeParts(c) {
  const signs = [3, 4, 5, 6, 7].flatMap((i) => {
    const [x, z] = [Math.cos(heading(i)) * (RING - 0.37), Math.sin(heading(i)) * (RING - 0.37)];
    const ry = -heading(i) - Math.PI / 2;
    return [{ geo: new TorusGeometry(0.2, 0.045, 5, 12), x, y: HEIGHTS[i] * 0.64, z, ry, color: c.glow }, { geo: new BoxGeometry(0.08, 0.62, 0.07), x, y: HEIGHTS[i] * 0.4, z, ry, color: c.glow }];
  });
  return [...signs, { geo: new TorusGeometry(0.55, 0.05, 5, 20).rotateX(Math.PI / 2), y: 0.62, color: c.glow }];
}

export function addStoneCircle(root, params, _anim, recipe) {
  const base = forestColours(recipe);
  const c = { ...base, pale: mixHex(base.stone, WHITE, 0.38), soil: mixHex(base.earth, BLACK, 0.45) };
  addLandmark(root, 'stoneCircle', params, recipe, [
    { name: 'stones', parts: () => circleParts(c), mesh: { cast: true, roughness: 0.9 } },
    { name: 'runes', parts: () => runeParts(c), mesh: { flat: false, roughness: 0.4, emissive: c.glow, emissiveIntensity: 0.9 } },
  ]);
}
