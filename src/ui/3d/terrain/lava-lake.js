// The lava lake of chapter 2: a round platform made of the tops of basalt columns that stands in a crater full of lava.
// Round it the columns have crumbled into steps, plates of black crust drift on the glow, and behind it rise crater walls
// of tall columns from which lava falls into the lake.
// `terrain` = { kind, seed, discRadius, cliffs: [[x, z, width, height] ...], falls: [cliff index ...] }.
import { CylinderGeometry, Mesh, MeshBasicMaterial, RingGeometry, SphereGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { mergedMesh, mergeParts, vary } from '../merge.js';
import { recipeLiquidTexture, seededRand } from '../textures.js';
import { cachedBuild, keyOf } from '../props/geometry-cache.js';
import { BLACK, SEED_RANGE, TAU, WHITE } from '../constants.js';

const LAVA = { y: -1.25, from: 7.6, to: 60, rings: 13, sectors: 72, turn: 0.012 };
const CRUST = { count: 46, from: 12.2, reach: 20, top: -1.12, thick: 0.22, sway: 0.09, speed: 0.07, bob: 0.03 };
// Rings of columns round the platform: [radius, how many, top, how much lower a top may be, share left standing].
const STEPS = [[9.3, 38, -0.05, 0.28, 1], [10.6, 40, -0.35, 0.5, 0.86], [11.9, 40, -0.7, 0.45, 0.55]];
const STEP = { radius: 0.88, depth: 2.4, tall: 4, rise: 0.7, behind: -6.5 };
const CLIFF = { radius: 0.95, pack: 1.5, foot: -2 };
const FALL = { width: 0.72, out: 1.75, flow: 0.32, height: 0.86 };

const clamp01 = (n) => Math.min(1, Math.max(0, n));

export function lavaColours({ dominant, secondaryA, secondaryB, accent, liquidColor, particleColor }) {
  return {
    stone: mixHex(dominant, WHITE, 0.08), light: mixHex(dominant, WHITE, 0.3), dark: mixHex(dominant, BLACK, 0.45), deep: mixHex(dominant, BLACK, 0.7), lava: liquidColor, hot: mixHex(liquidColor, particleColor, 0.75), dim: mixHex(mixHex(liquidColor, secondaryB, 0.4), BLACK, 0.68),
    crust: mixHex(dominant, BLACK, 0.74), cloth: accent, metal: secondaryA, warm: secondaryB,
  };
}

// One six-sided column whose foot glows from the lava. [x, y, z] is the middle of its top.
const column = (rand, [x, y, z], radius, depth, colours) => ({
  geo: new CylinderGeometry(radius, radius, depth, 6, depth > STEP.tall ? 2 : 1), x, y: y - depth / 2, z, ry: Math.PI / 6, rx: vary(rand, 0.02), rz: vary(rand, 0.02),
  paint: ({ y: h }) => (h > y - 0.05 ? mixHex(colours.stone, colours.light, 0.3 + rand() * 0.02) : mixHex(mixHex(colours.lava, colours.deep, clamp01((h + 1.35) * 1.4)), colours.stone, clamp01((h - y + depth) / depth - 0.35))),
});

// A stand of columns, highest in the middle, for something to stand on. [x, y, z] is the middle of its flat top.
export function columnParts(rand, [x, y, z], radius, colours) {
  const size = 0.95;
  const [wide, deep] = [size * Math.sqrt(3), size * 1.5];
  const rows = Math.ceil(radius / deep);
  return Array.from({ length: rows * 2 + 1 }, (_, r) => r - rows).flatMap((r) => {
    const reach = Math.ceil(radius / wide);
    return Array.from({ length: reach * 2 + 1 }, (_, c) => [(c - reach + (r % 2 ? 0.5 : 0)) * wide, r * deep]);
  }).filter(([dx, dz]) => Math.hypot(dx, dz) < radius).map(([dx, dz]) => {
    const edge = clamp01((Math.hypot(dx, dz) / radius - 0.62) * 2.6);
    return column(rand, [x + dx, y - edge * (0.25 + rand() * 0.75), z + dz], size * 0.985, 2.2, colours);
  });
}

// ---------------------------------------------------------------- lava and crust

function addLava(root, terrain, recipe, anim) {
  const colours = lavaColours(recipe);
  const geometry = cachedBuild(recipe, keyOf('lava-lake', terrain), () => {
    const span = LAVA.to - LAVA.from;
    const sheet = sculpt(new RingGeometry(LAVA.from, LAVA.to, LAVA.sectors, LAVA.rings).rotateX(-Math.PI / 2), (v) => {
      const r = Math.hypot(v.x, v.z);
      const out = LAVA.from + span * clamp01((r - LAVA.from) / span) ** 2.2; // small cells near the platform, large ones far away
      v.set((v.x / r) * out, LAVA.y, (v.z / r) * out);
    });
    const vein = (x, z) => Math.abs(Math.sin(x * 0.62 + Math.sin(z * 0.45 + terrain.seed) * 1.7) + Math.sin(z * 0.7 + Math.sin(x * 0.5) * 1.5)) / 2;
    return mergeParts([{ geo: sheet, paint: ({ x, z }) => { const heat = 1 - vein(x, z); return heat > 0.8 ? mixHex(colours.lava, colours.hot, (heat - 0.8) * 4.5) : mixHex(colours.dim, colours.lava, (heat / 0.8) ** 1.6); } }]);
  });
  const lava = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true })); // it gives light, so no lamp shades it
  lava.userData.part = 'lava';
  root.add(lava);
  anim.tickers.push((t) => { lava.rotation.y = t * LAVA.turn; });
}

function crustParts(rand, colours) {
  return Array.from({ length: CRUST.count }, (_, i) => {
    const a = ((i + rand() * 0.7) / CRUST.count) * TAU;
    const away = CRUST.from + rand() ** 1.5 * CRUST.reach;
    const size = 0.5 + rand() * 0.9 + (away - CRUST.from) * 0.05;
    return {
      geo: jitter(new CylinderGeometry(size * 0.92, size, CRUST.thick, 6 + (i % 4), 1), size * 0.12, Math.floor(rand() * SEED_RANGE)), x: Math.cos(a) * away, y: CRUST.top - CRUST.thick / 2, z: Math.sin(a) * away, ry: rand() * TAU, sz: 0.65 + rand() * 0.35,
      gradient: [colours.dim, i % 3 ? colours.crust : colours.deep],
    };
  });
}

// ---------------------------------------------------------------- columns, cliffs and lava falls

// Steps of broken columns; those behind the boss climb instead of sinking.
function stepParts(rand, colours) {
  return STEPS.flatMap(([radius, count, top, drop, share], ring) => Array.from({ length: count }, (_, i) => {
    const a = ((i + (ring % 2) / 2) / count) * TAU;
    const [stays, low, reach] = [rand() < share, rand(), radius + vary(rand, 0.1)];
    const [x, z] = [Math.cos(a) * reach, Math.sin(a) * reach];
    const climb = ring > 0 && z < STEP.behind ? (0.3 + rand() * STEP.rise) * (ring / 2) : 0;
    return stays ? column(rand, [x, top - low * drop + climb, z], STEP.radius, STEP.depth + climb, colours) : null;
  })).filter(Boolean);
}

function cliffParts(rand, [x, z, width, height], falls, colours) {
  const turn = Math.atan2(-x, -z); // the wall faces the platform
  const perRow = Math.max(3, Math.round(width / CLIFF.pack));
  return [0, 1].flatMap((row) => Array.from({ length: perRow + row }, (_, i) => {
    const across = (i - (perRow + row - 1) / 2) * CLIFF.pack;
    const back = row * CLIFF.pack * 0.85;
    const middle = 1 - Math.abs(across) / (width * 0.75);
    const tall = falls && Math.abs(across) < 1 ? height * FALL.height : height * (0.45 + 0.55 * middle) * (0.8 + rand() * 0.25) + row * 0.5;
    return column(rand, [x + Math.cos(turn) * across - Math.sin(turn) * back, tall, z - Math.sin(turn) * across - Math.cos(turn) * back], CLIFF.radius, tall - CLIFF.foot, colours);
  }));
}

// A sheet of lava over the lip of a cliff and down into the lake, with a bright pool where it lands.
function fallParts([x, z, , height], colours) {
  const far = Math.hypot(x, z);
  const [fx, fz] = [-x / far, -z / far];
  const top = height * FALL.height;
  const at = (out, y) => [x + fx * out, y, z + fz * out];
  const sheet = limb([at(-0.7, top + 0.1), at(0.6, top + 0.12), at(FALL.out * 0.68, top * 0.72), at(FALL.out * 0.8, top * 0.3), at(FALL.out, LAVA.y - 0.1)], [[0.5, 0.1], [0.6, 0.14], [FALL.width, 0.16], [FALL.width, 0.18], [FALL.width * 1.4, 0.24]], { segs: 8, steps: 4, side: [fz, 0, -fx] });
  const [px, , pz] = at(FALL.out, 0);
  return [{ geo: sheet, color: WHITE }, { geo: new SphereGeometry(1, 12, 6), x: px, y: LAVA.y, z: pz, sx: 1.5, sy: 0.2, sz: 1.1, color: colours.hot }];
}

function addFalls(root, terrain, recipe, anim) {
  const colours = lavaColours(recipe);
  const map = recipeLiquidTexture(recipe, 'lava');
  const falls = new Mesh(cachedBuild(recipe, keyOf('lava-falls', terrain), () => mergeParts(terrain.falls.flatMap((i) => fallParts(terrain.cliffs[i], colours)))), new MeshBasicMaterial({ vertexColors: true, map }));
  falls.userData.part = 'falls';
  root.add(falls);
  anim.tickers.push((t) => { map.offset.y = -((t * FALL.flow) % 1); });
}

export function buildLavaLake(root, terrain, recipe, anim) {
  const colours = lavaColours(recipe);
  addLava(root, terrain, recipe, anim);
  const add = (part, seed, parts, options) => {
    const mesh = mergedMesh(cachedBuild(recipe, keyOf(`lava-${part}`, terrain), () => mergeParts(parts(seededRand(terrain.seed + seed)))), options);
    mesh.userData.part = part;
    root.add(mesh);
    return mesh;
  };
  const crust = add('crust', 0, (rand) => crustParts(rand, colours), { roughness: 1 });
  add('columns', 1, (rand) => stepParts(rand, colours), { roughness: 0.85 });
  add('cliffs', 2, (rand) => terrain.cliffs.flatMap((cliff, i) => cliffParts(rand, cliff, terrain.falls.includes(i), colours)), { cast: true, roughness: 0.9, emissive: recipe.dominant, emissiveIntensity: 0.12 });
  addFalls(root, terrain, recipe, anim);
  anim.tickers.push((t) => {
    crust.rotation.y = Math.sin(t * CRUST.speed) * CRUST.sway;
    crust.position.y = Math.sin(t * CRUST.speed * 9) * CRUST.bob;
  });
}
