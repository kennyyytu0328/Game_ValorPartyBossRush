// Whale ribs: the skeleton of something huge, ribs standing in the sand on both sides and meeting under a line of spine
// blocks, so it makes an archway. The skull lies half buried at the front, and a dark trench is cut behind. The
// skeleton runs back along -z from the origin.
import { CircleGeometry, IcosahedronGeometry, SphereGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb, loft, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { BLACK, SEED_RANGE, TAU, WHITE } from '../constants.js';
import { vary } from '../merge.js';
import { seededRand } from '../textures.js';
import { addLandmark } from './landmark.js';

const SEED = 83;
const ARCHES = 6;
const ARCH_GAP = 1.35;
const ARCH_SHAPE = [[4.15, -0.4], [4.6, 1.5], [4.05, 3.3], [2.5, 4.6], [0.35, 5.05]]; // [out, up] from sand to spine
const RIB_RADII = [0.17, 0.27, 0.26, 0.23, 0.2];
const archSize = (i) => 1 - 0.075 * i;

function ribParts(rand, colours) {
  return Array.from({ length: ARCHES }, (_, i) => i).flatMap((i) => [-1, 1].map((side) => {
    const size = archSize(i);
    const lean = vary(rand, 0.25);
    const broken = i === 1 && side === 1; // one rib has snapped off half way up
    const shape = broken ? ARCH_SHAPE.slice(0, 3) : ARCH_SHAPE;
    const points = shape.map(([out, up], k) => [side * out * size, up * size, -i * ARCH_GAP + lean * (1 - k / 4)]);
    const radii = shape.map((_unused, k) => [RIB_RADII[k] * 1.25 * size, RIB_RADII[k] * 0.8 * size]);
    return { geo: limb(points, radii, { segs: 7, steps: 3, side: [0, 0, 1] }), gradient: [colours.stain, colours.bone] };
  }));
}

function spineParts(colours) {
  return Array.from({ length: ARCHES * 2 }, (_, k) => {
    const i = k / 2;
    const size = archSize(i);
    const at = { y: 5.05 * size, z: -i * ARCH_GAP + 0.3 };
    return [
      { geo: loft([{ y: -0.3, rx: 0.34, rz: 0.26 }, { y: 0, rx: 0.27, rz: 0.2 }, { y: 0.3, rx: 0.36, rz: 0.26 }], { segs: 7, steps: 1 }), ...at, rx: Math.PI / 2, sx: size, gradient: [colours.shade, colours.bone] },
      { geo: limb([[0, 0.2, 0], [0, 0.85, -0.25]], [[0.12, 0.2], [0.05, 0.12]], { segs: 5, steps: 1 }), ...at, sx: size, gradient: [colours.shade, colours.bone] },
    ];
  }).flat();
}

const TRENCH_TOP = 1.3;
const SKULL_AT = { x: -6.3, y: 1.05, z: 1.5, ry: 0.6, rx: 0.12, rz: 0.14, sx: 1.25 };

// A long toothed skull: a domed brain case, a beak that narrows forwards, a jaw bone fallen open in the sand.
function skullParts(colours) {
  const bone = [colours.stain, colours.bone];
  const head = sculpt(new SphereGeometry(1, 18, 12), (v) => {
    const front = Math.max(0, v.z);
    const narrow = 1 - 0.62 * Math.min(1, front * 1.25);
    v.set(v.x * 1.25 * narrow, v.y * (1.05 - 0.5 * front) - front * 0.12, v.z * (v.z > 0 ? 2.5 : 1.05));
  });
  const sockets = [-1, 1].map((side) => ({ geo: new SphereGeometry(0.34, 10, 8).translate(side * 0.93, 0.18, 0.42), ...SKULL_AT, color: colours.hollow }));
  const brows = [-1, 1].map((side) => ({ geo: limb([[side * 0.7, 0.62, 0.05], [side * 1.12, 0.6, 0.45], [side * 0.72, 0.36, 1.05]], [0.1, 0.16, 0.08], { segs: 6, steps: 3, side: [0, 1, 0] }), ...SKULL_AT, gradient: bone }));
  const jaw = { geo: limb([[1.15, -0.35, -0.2], [1.0, -0.42, 1.2], [0.42, -0.3, 2.7]], [0.24, 0.19, 0.09], { segs: 6, steps: 3, side: [0, 1, 0] }), ...SKULL_AT, gradient: bone };
  const teeth = Array.from({ length: 12 }, (_, k) => {
    const side = k % 2 ? 1 : -1;
    const z = 0.95 + Math.floor(k / 2) * 0.24;
    const x = side * 1.12 * (1 - 0.62 * Math.min(1, z / 2)) * 0.9;
    return { geo: limb([[x, -0.22, z], [x * 1.08, -0.62, z + 0.04]], [0.075, 0.012], { segs: 4, steps: 1 }), ...SKULL_AT, color: colours.bone };
  });
  return [{ geo: head, ...SKULL_AT, gradient: bone }, ...sockets, ...brows, jaw, ...teeth];
}

// The trench: a black gash in a mound of broken stone across the back, high enough to show over the dunes in front of it.
function trenchParts(rand, colours) {
  const [cx, cz, wide, deep] = [0, -ARCHES * ARCH_GAP - 1.6, 5.6, 1.7];
  // The side towards the camera stays open, so the dark shows.
  const lip = Array.from({ length: 16 }, (_, i) => {
    const angle = Math.PI - 0.35 + (i / 15) * (Math.PI + 0.7);
    const size = 0.6 + rand() * 0.5;
    return {
      geo: jitter(new IcosahedronGeometry(1, 0), 0.18, Math.floor(rand() * SEED_RANGE)),
      x: cx + Math.cos(angle) * wide, y: 0.75, z: cz + Math.sin(angle) * deep, ry: rand() * TAU, sx: size * 1.3, sy: 0.75 + size * 0.35, sz: size, gradient: [colours.hollow, colours.rock],
    };
  });
  return [{ geo: new CircleGeometry(1, 24), x: cx, y: TRENCH_TOP, z: cz, rx: -Math.PI / 2 + 0.32, sx: wide, sy: deep, sz: 1, color: colours.hollow }, ...lip];
}

// `trench: false` leaves the trench out: it needs dunes to stand in, and the chapter map is flat.
export function addWhaleRibs(root, params, _anim, recipe) {
  const old = mixHex(recipe.secondaryA, WHITE, 0.45);
  const colours = {
    bone: mixHex(old, recipe.key.color, 0.35), shade: mixHex(old, BLACK, 0.3), stain: mixHex(recipe.dominant, old, 0.3),
    hollow: mixHex(recipe.skyTop, BLACK, 0.5), rock: mixHex(recipe.dominant, recipe.secondaryA, 0.3),
  };
  addLandmark(root, 'whaleRibs', params, recipe, [
    { name: 'bones', parts: () => [...ribParts(seededRand(SEED), colours), ...spineParts(colours), ...skullParts(colours)], mesh: { cast: true, flat: false, roughness: 0.75 } },
    ...(params.trench === false ? [] : [{ name: 'trench', parts: () => trenchParts(seededRand(SEED + 1), colours), mesh: { roughness: 1 } }]),
  ]);
}
