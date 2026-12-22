// The seabed of chapter 6: dunes that rise behind the boss, planks and stones half buried in them, the far outline of a
// wreck and of great ribs fading into the fog, light from the surface playing over the sand, and columns of bubbles.
// `terrain` = { kind, seed, dune (crest height behind the boss), gap ([from, to] heading left low) }. Headings run from
// +x through +z, so -PI / 2 is straight behind the boss.
import {
  AdditiveBlending, BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Points, PointsMaterial,
} from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { mergedMesh, mergeParts, vary } from '../merge.js';
import { createCausticTexture, createDetailTexture, createGlowTexture, seededRand } from '../textures.js';
import { cachedBuild, keyOf } from '../props/geometry-cache.js';
import { ARENA_CLEAR_RADIUS } from '../textures/ground/brushes.js';
import { sandColours } from '../textures/ground/seabed.js';
import { BLACK, SEED_RANGE, TAU } from '../constants.js';

const RINGS = 26;
const SECTORS = 84;
const REACH = 42;
const RING_POWER = 1.7; // rings crowd near the fighting circle, where the slope is seen
const CREST_AT = 15;
const FRONT_HEIGHT = 0.42;
const GAP_SHARE = 0.18;
const GAP_SOFT = 0.35;
const WAVE_SHARE = 0.3;
const SAND_TILE = 5;
const CAUSTIC = { reach: 21, rings: 14, sectors: 48, lift: 0.025, slopeLift: 0.24, opacity: 0.15, tile: 8.5, drift: [0.012, 0.008], sway: 0.05 };
const BUBBLES = { spots: [[-9.4, -7.2], [8.8, -8.6], [10.4, 1.6]], count: 14, spread: 0.45, range: 7, speed: 0.55, size: 0.3 };
const PLANKS = 13;
const STONES = 16;

const smooth = (from, to, x) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// Share of its full height a dune keeps at this heading: low inside the gap, with soft shoulders.
function gapShare(gap, heading) {
  if (!gap) return 1;
  const [from, to] = gap;
  const middle = (from + to) / 2;
  const away = Math.abs(Math.atan2(Math.sin(heading - middle), Math.cos(heading - middle)));
  const half = (to - from) / 2;
  return GAP_SHARE + (1 - GAP_SHARE) * smooth(half, half + GAP_SOFT, away);
}

// Height of the sand at (x, z): exactly 0 inside the fighting circle, a crest behind the boss, low in front.
export function duneHeight({ seed, dune, gap }, x, z) {
  const radius = Math.hypot(x, z);
  if (radius <= ARENA_CLEAR_RADIUS) return 0;
  const heading = Math.atan2(z, x);
  const back = smooth(-0.35, 0.9, -Math.sin(heading));
  const crest = FRONT_HEIGHT + (dune - FRONT_HEIGHT) * back * gapShare(gap, heading);
  const wave = 1 + WAVE_SHARE * (Math.sin(heading * 5 + seed) * 0.6 + Math.sin(radius * 0.7 + heading * 3 + seed * 2) * 0.4);
  const settle = 1 - 0.35 * smooth(CREST_AT, CREST_AT + 7, radius);
  return crest * wave * settle * smooth(ARENA_CLEAR_RADIUS, CREST_AT, radius);
}

// Polar sheet draped over the dunes between two radii.
function drape(terrain, { from, to, rings, sectors, lift, tile, power = 1, colourAt = null }) {
  const [positions, uvs, colours, index] = [[], [], [], []];
  for (let r = 0; r <= rings; r += 1) {
    const radius = from + (to - from) * (r / rings) ** power;
    for (let s = 0; s <= sectors; s += 1) {
      const heading = ((s % sectors) / sectors) * TAU;
      const [x, z] = [Math.cos(heading) * radius, Math.sin(heading) * radius];
      const y = duneHeight(terrain, x, z);
      positions.push(x, y + lift(radius), z);
      uvs.push(x / tile, z / tile);
      if (colourAt) colours.push(...colourAt(y, radius));
    }
  }
  const row = sectors + 1;
  for (let r = 0; r < rings; r += 1) {
    for (let s = 0; s < sectors; s += 1) {
      const a = r * row + s;
      index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  if (colourAt) geo.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function addDunes(root, terrain, recipe) {
  const sand = sandColours(recipe);
  const [hollow, crest, far] = [sand.slope, sand.crest, sand.deep].map((hex) => new Color(hex));
  const colourAt = (y, radius) => hollow.clone().lerp(crest, Math.min(1, y / terrain.dune)).lerp(far, smooth(14, 34, radius)).toArray();
  const geometry = cachedBuild(recipe, keyOf('dunes', terrain), () => drape(terrain, {
    from: ARENA_CLEAR_RADIUS, to: REACH, rings: RINGS, sectors: SECTORS, lift: () => 0, tile: SAND_TILE, power: RING_POWER, colourAt,
  }));
  const map = createDetailTexture('sand');
  const dunes = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, map, bumpMap: map, bumpScale: 0.5 }));
  dunes.receiveShadow = true;
  dunes.userData.part = 'dunes';
  root.add(dunes);
}

// Sun through moving water: one additive sheet of bright webs over the floor and the slopes.
function addCaustics(root, terrain, recipe, anim) {
  const { reach, rings, sectors, tile, opacity, drift, sway } = CAUSTIC;
  // The sheet is coarser than the dunes, so it floats higher over the slopes than over the flat floor.
  const lift = (radius) => CAUSTIC.lift + CAUSTIC.slopeLift * smooth(ARENA_CLEAR_RADIUS - 0.5, ARENA_CLEAR_RADIUS + 1.5, radius);
  const web = new Color(recipe.secondaryB).lerp(new Color(recipe.key.color), 0.5);
  const colourAt = (_y, radius) => web.clone().multiplyScalar(1 - smooth(reach * 0.55, reach, radius)).toArray();
  const geometry = cachedBuild(recipe, keyOf('caustics', terrain), () => drape(terrain, { from: 0, to: reach, rings, sectors, lift, tile, colourAt }));
  const map = createCausticTexture();
  const sheet = new Mesh(geometry, new MeshBasicMaterial({
    vertexColors: true, map, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, fog: false,
  }));
  sheet.userData.part = 'caustics';
  root.add(sheet);
  anim.tickers.push((t) => {
    map.offset.set((t * drift[0] + Math.sin(t * 0.4) * sway) % 1, (t * drift[1] + Math.cos(t * 0.33) * sway) % 1);
  });
}

function addBubbles(root, terrain, recipe, anim) {
  const rand = seededRand(terrain.seed);
  const seeds = BUBBLES.spots.flatMap(([x, z]) => Array.from({ length: BUBBLES.count }, () => (
    { x: x + vary(rand, BUBBLES.spread), z: z + vary(rand, BUBBLES.spread), at: rand() }))).map((seed) => ({ ...seed, floor: duneHeight(terrain, seed.x, seed.z) }));
  const geo = new BufferGeometry();
  const position = new Float32BufferAttribute(new Float32Array(seeds.length * 3), 3);
  const place = (t) => seeds.forEach(({ x, z, at, floor }, i) => {
    const rise = (at + (t * BUBBLES.speed) / BUBBLES.range) % 1;
    position.setXYZ(i, x + Math.sin(t * 1.7 + i) * 0.12, floor + rise * BUBBLES.range, z);
  });
  place(0);
  geo.setAttribute('position', position);
  const bubbles = new Points(geo, new PointsMaterial({
    size: BUBBLES.size, map: createGlowTexture('rgba(255,255,255,0.25)', 'rgba(255,255,255,0.8)', 'rgba(255,255,255,0)'),
    color: recipe.particleColor, transparent: true, opacity: 0.7, depthWrite: false,
  }));
  bubbles.userData.part = 'bubbles';
  root.add(bubbles);
  anim.tickers.push((t) => {
    place(t);
    position.needsUpdate = true;
  });
}

// ---------------------------------------------------------------- half-buried litter

const woodOf = (recipe) => mixHex(recipe.secondaryA, BLACK, 0.62);

function litterParts(terrain, recipe) {
  const rand = seededRand(terrain.seed + 1);
  const wood = woodOf(recipe);
  const stone = mixHex(recipe.dominant, recipe.secondaryA, 0.35);
  const spot = (min, max) => {
    const heading = rand() * TAU;
    const radius = min + rand() * (max - min);
    const [x, z] = [Math.cos(heading) * radius, Math.sin(heading) * radius];
    return { x, z, y: duneHeight(terrain, x, z) };
  };
  const planks = Array.from({ length: PLANKS }, () => {
    const { x, y, z } = spot(9.8, 16);
    const [length, tilt] = [1.4 + rand() * 1.5, 0.08 + rand() * 0.2];
    return {
      geo: jitter(new BoxGeometry(0.34, 0.09, 1, 1, 1, 4), 0.03, Math.floor(rand() * SEED_RANGE)),
      x, y: y + 0.08, z, ry: rand() * TAU, rx: tilt, sx: 1, sy: 1, sz: length, gradient: [mixHex(wood, BLACK, 0.3), mixHex(wood, recipe.secondaryA, 0.25)],
    };
  });
  const stones = Array.from({ length: STONES }, () => {
    const { x, y, z } = spot(8.6, 17);
    const size = 0.16 + rand() * 0.34;
    return {
      geo: jitter(new IcosahedronGeometry(1, 1), 0.14, Math.floor(rand() * SEED_RANGE)),
      x, y: y + size * 0.15, z, ry: rand() * TAU, sx: size * 1.3, sy: size * 0.7, sz: size, gradient: [mixHex(stone, BLACK, 0.45), mixHex(stone, recipe.key.color, 0.2)],
    };
  });
  return mergeParts([...planks, ...stones]);
}

// ---------------------------------------------------------------- far outlines

// A sunken ship leaning in the distance: a sheer hull, a broken mast with a yard and a bowsprit.
function wreckOutline([x, z], turn, colours) {
  const [low, high] = colours;
  const at = (lx, ly, lz) => [x + lx * Math.cos(turn) + lz * Math.sin(turn), ly, z - lx * Math.sin(turn) + lz * Math.cos(turn)];
  const hull = [[-5, 2.4, 0], [-3, 1.2, 0], [0, 0.9, 0], [3, 1.3, 0], [5.2, 3, 0]].map((p) => at(...p));
  const spar = (from, to, radius) => ({ geo: limb([at(...from), at(...to)], [radius, radius * 0.6], { segs: 5, steps: 1, side: [0.2, 0.1, 1] }), gradient: [low, high] });
  return [
    { geo: limb(hull, [[0.9, 0.9], [1.5, 1.5], [1.7, 1.7], [1.5, 1.5], [0.3, 0.6]], { segs: 8, steps: 2, side: [0, 0, 1] }), gradient: [low, high] },
    spar([-0.6, 1, 0], [-2.4, 7.4, 0.4], 0.24), spar([1.8, 1, 0], [1.2, 4.4, 0], 0.22), spar([-3.6, 5.4, 0.3], [0.2, 6.2, 0.4], 0.12), spar([4.8, 3, 0], [7.6, 5, 0], 0.16),
  ];
}

// A row of great ribs, each a pair of bones curving up and in.
function ribOutline([x, z], colours) {
  return Array.from({ length: 5 }, (_, i) => i).flatMap((i) => [-1, 1].map((side) => {
    const size = 1 - Math.abs(i - 1.6) * 0.14;
    const path = [[side * 1.1, 0, 0], [side * 2.5, 2.2, 0], [side * 2.2, 4.4, 0], [side * 0.7, 5.7, 0]].map(([px, py, pz]) => [x + i * 1.9 + pz, py * size, z + px * size]);
    return { geo: limb(path, [0.3, 0.28, 0.2, 0.07], { segs: 5, steps: 3 }), gradient: colours };
  }));
}

function addFarOutlines(root, terrain, recipe) {
  const geometry = cachedBuild(recipe, keyOf('far-outlines', terrain), () => {
    const haze = (share) => mixHex(recipe.skyHorizon, recipe.dominant, share);
    const flip = terrain.seed % 2 ? 1 : -1;
    return mergeParts([
      ...wreckOutline([flip * 13, -21], flip * 0.35, [haze(0.2), haze(0.6)]),
      ...ribOutline([-flip * 13 - 3.5, -19], [haze(0.3), haze(0.75)]),
    ]);
  });
  root.add(mergedMesh(geometry, { flat: false, roughness: 1 }));
}

export function buildSeabed(root, terrain, recipe, anim) {
  addDunes(root, terrain, recipe);
  root.add(mergedMesh(cachedBuild(recipe, keyOf('litter', terrain), () => litterParts(terrain, recipe)), { roughness: 0.95 }));
  addFarOutlines(root, terrain, recipe);
  addCaustics(root, terrain, recipe, anim);
  addBubbles(root, terrain, recipe, anim);
}
