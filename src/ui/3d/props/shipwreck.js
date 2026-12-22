// Shipwreck: a wooden hull lying keel up, its planks sprung and partly gone, the broken end open so the ribs inside
// show, with coral and barnacles growing on it and a rusted anchor in the sand beside it. The hull runs along x: the
// broken end at -x, the bow at +x.
import { ConeGeometry, IcosahedronGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { vary } from '../merge.js';
import { seededRand } from '../textures.js';
import { addLandmark } from './landmark.js';

const SEED = 61;
const STERN = -4.2;
const BOW = 4.6;
const HALF_WIDTH = 2.3;
const HEIGHT = 3.5;
const STRAKES = 11;
const PLANK_RUN = 5; // points along a full plank
const RIBS = 7;
const RIB_POINTS = 9;
const MISSING = 0.2;

// Fullness of the hull along its length: full from the broken end to midships, closing to the bow.
const fullness = (x) => Math.sqrt(Math.max(0, 1 - Math.max(0, (x + 0.6) / (BOW + 0.6)) ** 2.4));

// Point on the hull at length x and angle a (0 = +z sand line, PI / 2 = keel, PI = -z sand line).
function hullPoint(x, a, inset = 0) {
  const full = fullness(x);
  const [w, h] = [HALF_WIDTH * full - inset, HEIGHT * (0.55 + 0.45 * full) - inset];
  return [x, Math.max(0, Math.sin(a)) ** 0.8 * h - 0.15, Math.cos(a) * w];
}

function plankParts(rand, colours) {
  return Array.from({ length: STRAKES }, (_, i) => i).flatMap((i) => {
    const angle = ((i + 0.5) / STRAKES) * Math.PI;
    const from = STERN + rand() * 1.5;
    const gapAt = rand() < 0.62 ? STERN + 1.8 + rand() * 4.4 : null;
    const runs = gapAt === null ? [[from, BOW]] : [[from, gapAt - 0.35 - rand() * 0.5], [gapAt + 0.35, BOW]];
    const side = [0, Math.cos(angle), -Math.sin(angle)];
    const width = (Math.PI * (HALF_WIDTH + HEIGHT) * 0.5) / STRAKES / 2;
    return runs.filter(([a, b]) => b - a > 0.8 && !(b < BOW && rand() < MISSING)).map(([a, b]) => {
      const spring = vary(rand, 0.1);
      const xs = Array.from({ length: PLANK_RUN }, (_unused, k) => a + ((b - a) * k) / (PLANK_RUN - 1));
      const points = xs.map((x, k) => {
        const [px, py, pz] = hullPoint(x, angle);
        return [px, py + (k === 0 ? spring : 0), pz + (k === 0 ? spring * 2 : 0)];
      });
      const shade = rand();
      return {
        geo: limb(points, xs.map((x) => [width * (0.3 + 0.64 * fullness(x)), 0.07]), { segs: 6, steps: 2, side }),
        gradient: [mixHex(colours.dark, colours.wood, 0.25 + shade * 0.3), mixHex(colours.wood, colours.pale, shade * 0.6)],
      };
    });
  });
}

function frameParts(colours) {
  const ribs = Array.from({ length: RIBS }, (_, i) => {
    const x = STERN - 0.9 + i * 1.15;
    const broken = i === 0 ? 0.62 : 1; // the first rib has lost one side
    const points = Array.from({ length: RIB_POINTS }, (_unused, k) => hullPoint(x, (k / (RIB_POINTS - 1)) * Math.PI * broken, 0.14));
    return { geo: limb(points, points.map(() => [0.15, 0.13]), { segs: 5, steps: 1 }), gradient: [colours.dark, colours.wood] };
  });
  const top = [STERN - 1.3, -2, 0, 2, 3.4, BOW + 0.1].map((x) => [x, hullPoint(x, Math.PI / 2)[1] + 0.12, 0]);
  const keel = { geo: limb([...top, [BOW + 0.55, 0.5, 0]], [0.17, 0.2, 0.2, 0.2, 0.2, 0.22, 0.2], { segs: 5, steps: 2, side: [0, 0, 1] }), gradient: [colours.dark, colours.pale] };
  // The rudder still hangs from the keel, and a snapped mast lies in the sand before the hull.
  const mast = { geo: limb([[-6.6, 0.15, 2.4], [-3.4, 0.5, 2.9], [-0.6, 0.95, 3.0]], [0.2, 0.24, 0.27], { segs: 7, steps: 2, side: [0, 0, 1] }), gradient: [colours.dark, colours.wood] };
  const yard = { geo: limb([[-5.0, 0.1, 1.6], [-4.4, 0.75, 4.0]], [0.1, 0.08], { segs: 5, steps: 1 }), gradient: [colours.dark, colours.wood] };
  return [...ribs, keel, mast, yard];
}

function growthParts(rand, colours) {
  const barnacles = Array.from({ length: 26 }, () => {
    const x = STERN + 0.8 + rand() * 7.4;
    const angle = 0.35 + rand() * 1.7;
    const [px, py, pz] = hullPoint(x, angle, -0.04);
    const size = 0.07 + rand() * 0.12;
    return { geo: new ConeGeometry(1, 1.4, 6, 1), x: px, y: py, z: pz, rx: Math.PI / 2 - angle, sx: size, gradient: [colours.shell, colours.shellTip] };
  });
  const coral = [[-1.9, 1.15], [1.1, 0.95], [2.5, 1.5]].flatMap(([x, angle]) => {
    const [px, py, pz] = hullPoint(x, angle);
    return Array.from({ length: 5 }, (_, i) => {
      const heading = (i / 5) * TAU + rand();
      const [reach, height] = [0.25 + rand() * 0.4, 0.55 + rand() * 0.75];
      const tip = [px + Math.cos(heading) * reach, py + height, pz + Math.sin(heading) * reach + 0.2];
      return [
        { geo: limb([[px, py - 0.1, pz], [px + Math.cos(heading) * reach * 0.8, py + height * 0.45, pz + Math.sin(heading) * reach * 0.8 + 0.1], tip], [0.13, 0.09, 0.07], { segs: 5, steps: 2, side: [0.3, 0.1, 1] }), gradient: [colours.coral, colours.coralTip] },
        { geo: new IcosahedronGeometry(0.11, 0), x: tip[0], y: tip[1], z: tip[2], color: colours.coralTip },
      ];
    }).flat();
  });
  return [...barnacles, ...coral];
}

// Anchor leaning in the sand: ring, shank, stock and two curved arms with flukes.
function anchorParts(colours) {
  const at = { x: 4.7, y: 0.75, z: 2.6, rx: -0.35, ry: 0.4, rz: 0.5 };
  const piece = (geo) => ({ geo, ...at, gradient: [colours.rustDark, colours.rust] });
  const arm = (side) => limb([[0, -1, 0], [side * 0.5, -0.92, 0], [side * 0.95, -0.4, 0]], [0.13, 0.12, 0.07], { segs: 6, steps: 3, side: [0, 0, 1] });
  const fluke = (side) => limb([[side * 0.62, -0.62, 0], [side * 1.06, -0.18, 0]], [[0.26, 0.06], [0.03, 0.03]], { segs: 6, steps: 1, side: [0, 0, 1] });
  return [
    piece(limb([[0, -1, 0], [0, 0.2, 0], [0, 1.3, 0]], [0.14, 0.12, 0.1], { segs: 6, steps: 1 })),
    piece(limb([[0, 0.95, -0.75], [0, 0.95, 0.75]], [0.09, 0.09], { segs: 6, steps: 1 })),
    piece(new TorusGeometry(0.24, 0.06, 5, 12).translate(0, 1.52, 0)),
    ...[-1, 1].flatMap((side) => [piece(arm(side)), piece(fluke(side))]),
  ];
}

export function addShipwreck(root, params, _anim, recipe) {
  const wood = mixHex(mixHex(recipe.secondaryA, recipe.accent, 0.3), BLACK, 0.42);
  const colours = {
    wood, dark: mixHex(wood, BLACK, 0.55), pale: mixHex(wood, recipe.secondaryA, 0.5),
    shell: mixHex(recipe.secondaryA, WHITE, 0.35), shellTip: mixHex(recipe.secondaryA, WHITE, 0.7),
    coral: mixHex(recipe.accent, BLACK, 0.3), coralTip: mixHex(recipe.accent, WHITE, 0.25),
    rust: mixHex(recipe.accent, BLACK, 0.5), rustDark: mixHex(recipe.accent, BLACK, 0.8),
  };
  addLandmark(root, 'shipwreck', params, recipe, [
    { name: 'hull', parts: () => [...plankParts(seededRand(SEED), colours), ...frameParts(colours)], mesh: { cast: true, roughness: 0.9 } },
    { name: 'growth', parts: () => [...growthParts(seededRand(SEED + 1), colours), ...anchorParts(colours)], mesh: { roughness: 0.7 } },
  ]);
}
