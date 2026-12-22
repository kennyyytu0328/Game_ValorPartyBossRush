// The poison mire of chapter 7: a round deck of planks standing in dark green water. Ragged plank ends stick out past
// the deck, crooked posts with sagging rope hold it up, duckweed and lily pads float on the water, bubbles rise, and
// huge dead trees with flaring roots and hanging vines close the scene behind the boss.
// `terrain` = { kind, seed, scene (whose painted planks to carry on), discRadius, trees: [[x, z, size] ...] }.
import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, Mesh,
  MeshStandardMaterial, Points, PointsMaterial, RingGeometry,
} from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { mergedMesh, mergeParts, vary } from '../merge.js';
import { createArenaBumpTexture, createArenaGroundTexture, createGlowTexture, recipeLiquidTexture, seededRand } from '../textures.js';
import { cachedBuild, keyOf } from '../props/geometry-cache.js';
import { DECK_RADIUS, PLANK_ROWS, PLANK_WIDTH, boardColours } from '../textures/ground/boards.js';
import { GROUND_BUMP_SCALE, GROUND_METALNESS, GROUND_ROUGHNESS } from '../scenery-parts.js';
import { ARENA_DISC_RADIUS, BLACK, SEED_RANGE, TAU, WHITE } from '../constants.js';

export const WATER_Y = -0.42;
const WATER = { from: 6.8, to: 44, rings: 10, sectors: 60, tile: 9, glow: 0.22, roughness: 0.35, flow: [0.006, 0.004] };
const DECK = { inner: 7.0, rim: 7.95, jut: 0.75, thick: 0.16, stub: 0.6, reach: (z) => Math.sqrt(Math.max(0.3, (DECK_RADIUS - 0.05) ** 2 - (Math.abs(z) + PLANK_WIDTH / 2) ** 2)) };
const POSTS = 15;
const POST = { from: 8.55, spread: 0.35, tall: 1.55, low: 0.55, frontZ: 4.5 };
const WEED = { patches: 18, pads: 12, from: 9.6, to: 19 };
const BUBBLES = { spots: [[-9.6, -4.4], [9.8, -3.2], [-10.2, 3.6], [9.4, 4.8]], count: 9, spread: 0.8, range: 1.5, speed: 0.4, size: 0.34 };
const TREE = { height: 9.5, roots: 5, vines: 3, branches: 3 };

const onRing = (radius, heading) => [Math.cos(heading) * radius, Math.sin(heading) * radius];

function addWater(root, recipe, anim) {
  const pal = boardColours(recipe);
  const geometry = cachedBuild(recipe, 'boardwalk-water', () => {
    const ring = new RingGeometry(WATER.from, WATER.to, WATER.sectors, WATER.rings).rotateX(-Math.PI / 2).translate(0, WATER_Y, 0);
    const pos = ring.attributes.position;
    const [near, far] = [mixHex(pal.water, WHITE, 0.55), mixHex(recipe.skyHorizon, pal.water, 0.4)].map((hex) => new Color(hex));
    const colours = [];
    const uvs = [];
    for (let i = 0; i < pos.count; i += 1) {
      const [x, z] = [pos.getX(i), pos.getZ(i)];
      colours.push(...near.clone().lerp(far, Math.min(1, Math.max(0, (Math.hypot(x, z) - 12) / 16))).toArray());
      // bent, so the streaks of the texture curl like slow water instead of running in straight bars
      uvs.push((x + Math.sin(z * 0.35) * 2.2) / (WATER.tile * 2.4), (z + Math.sin(x * 0.3) * 2.4) / WATER.tile);
    }
    ring.setAttribute('color', new Float32BufferAttribute(colours, 3));
    ring.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    return ring;
  });
  const map = recipeLiquidTexture(recipe, 'bogWater');
  const water = new Mesh(geometry, new MeshStandardMaterial({
    vertexColors: true, map, roughness: WATER.roughness, metalness: 0, emissive: recipe.liquidColor, emissiveIntensity: WATER.glow,
  }));
  water.receiveShadow = true;
  water.userData.part = 'water';
  root.add(water);
  anim.tickers.push((t) => map.offset.set((t * WATER.flow[0]) % 1, (t * WATER.flow[1]) % 1));
}

// ---------------------------------------------------------------- deck rim, posts and rope

// Plank ends run on from the painted planks past the disc, each a little longer or shorter than its neighbour. They wear
// the painting itself (same planar uv), and lie a hair below the disc so they never cover a marker on it.
function plankEnds(rand) {
  return Array.from({ length: PLANK_ROWS - 2 }, (_, i) => (i - (PLANK_ROWS - 3) / 2) * PLANK_WIDTH).flatMap((z) => [-1, 1].map((side) => {
    const inner = Math.sqrt(Math.max(0, DECK.inner ** 2 - z * z));
    const outer = Math.min(DECK.reach(z), Math.sqrt(Math.max(DECK.stub, DECK.rim ** 2 - z * z)) + 0.1 + rand() * DECK.jut);
    return { geo: new BoxGeometry(outer - inner, DECK.thick, PLANK_WIDTH * 0.96), x: side * (inner + outer) / 2, y: -DECK.thick / 2 - 0.01 - rand() * 0.02, z, color: WHITE };
  }));
}

function addPlanks(root, terrain, recipe) {
  const geometry = cachedBuild(recipe, keyOf('planks', terrain), () => {
    const merged = mergeParts(plankEnds(seededRand(terrain.seed)));
    const pos = merged.attributes.position;
    const uvs = Array.from({ length: pos.count }, (_, i) => [0.5 + pos.getX(i) / (ARENA_DISC_RADIUS * 2), 0.5 - pos.getZ(i) / (ARENA_DISC_RADIUS * 2)]).flat();
    merged.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    return merged;
  });
  const planks = new Mesh(geometry, new MeshStandardMaterial({
    map: createArenaGroundTexture(terrain.scene), bumpMap: createArenaBumpTexture(terrain.scene), bumpScale: GROUND_BUMP_SCALE, roughness: GROUND_ROUGHNESS, metalness: GROUND_METALNESS,
  }));
  planks.receiveShadow = true;
  planks.userData.part = 'planks';
  root.add(planks);
}

function postTops(rand) {
  return Array.from({ length: POSTS }, (_, i) => {
    const heading = ((i + 0.5) / POSTS) * TAU + vary(rand, 0.06);
    const [x, z] = onRing(POST.from + rand() * POST.spread, heading);
    const top = z > POST.frontZ ? POST.low + rand() * 0.15 : POST.tall * (0.72 + rand() * 0.28);
    return { heading, x, z, top, lean: [Math.cos(heading) * rand() * 0.22, Math.sin(heading) * rand() * 0.22] };
  });
}

function postParts(rand, pal) {
  const posts = postTops(rand);
  const headOf = ({ x, z, top, lean }) => [x + lean[0], top, z + lean[1]];
  const poles = posts.map((post) => ({
    geo: limb([[post.x, -1.2, post.z], [post.x, 0, post.z], headOf(post)], [0.2, 0.18, 0.15], { segs: 7, steps: 1 }), gradient: [mixHex(pal.wet, BLACK, 0.3), pal.wood],
  }));
  const caps = posts.map((post) => {
    const [x, y, z] = headOf(post);
    return { geo: new IcosahedronGeometry(0.19, 0), x, y: y + 0.02, z, sy: 0.55, sx: 1, sz: 1, color: pal.moss };
  });
  const ropes = posts.flatMap((post, i) => {
    const next = posts[(i + 1) % posts.length];
    if (i % 5 === 3) return []; // a rope has rotted through here and there
    const [a, b] = [headOf(post), headOf(next)];
    const outward = 1.03;
    const middle = [((a[0] + b[0]) / 2) * outward, Math.min(a[1], b[1]) * 0.55, ((a[2] + b[2]) / 2) * outward];
    return [{ geo: limb([[a[0], a[1] - 0.18, a[2]], middle, [b[0], b[1] - 0.18, b[2]]], [0.045, 0.045, 0.045], { segs: 4, steps: 3, side: [0, 1, 0] }), color: pal.pale }];
  });
  return [...poles, ...caps, ...ropes];
}

// ---------------------------------------------------------------- floating weed

function weedParts(rand, recipe) {
  const weed = mixHex(recipe.secondaryA, recipe.accent, 0.4);
  const spot = () => {
    const [x, z] = onRing(WEED.from + Math.sqrt(rand()) * (WEED.to - WEED.from), rand() * TAU);
    return { x, z, y: WATER_Y + 0.03 };
  };
  const patches = Array.from({ length: WEED.patches }, () => {
    const radius = 0.4 + rand() * 0.9;
    return { geo: jitter(new CylinderGeometry(radius, radius * 0.95, 0.03, 9), 0.07, Math.floor(rand() * SEED_RANGE)), ...spot(), sx: 1.4, sy: 1, sz: 0.8, ry: rand() * TAU, color: mixHex(weed, BLACK, rand() * 0.35) };
  });
  const pads = Array.from({ length: WEED.pads }, () => {
    const radius = 0.35 + rand() * 0.35;
    return { geo: new CylinderGeometry(radius, radius * 0.9, 0.05, 12, 1, false, 0, TAU * 0.9), ...spot(), y: WATER_Y + 0.07, ry: rand() * TAU, gradient: [mixHex(weed, BLACK, 0.4), mixHex(weed, WHITE, 0.2)] };
  });
  return [...patches, ...pads];
}

// ---------------------------------------------------------------- trees

function treeParts(rand, [x, z, size], colours) {
  const height = TREE.height * size;
  const lean = [vary(rand, 0.9), vary(rand, 0.5)];
  const at = (u, spread = 0, heading = 0) => [x + lean[0] * u + Math.cos(heading) * spread, WATER_Y + u * height, z + lean[1] * u + Math.sin(heading) * spread];
  const turn = rand() * TAU;
  const trunk = { geo: limb([at(-0.03), at(0.12), at(0.45), at(0.8), at(1)], [1.15, 0.72, 0.5, 0.42, 0.24].map((r) => r * size), { segs: 8, steps: 1 }), gradient: [colours.low, colours.high] };
  const roots = Array.from({ length: TREE.roots }, (_, i) => {
    const heading = turn + (i / TREE.roots) * TAU + vary(rand, 0.25);
    return { geo: limb([at(0.3, 0.25 * size, heading), at(0.12, 1.0 * size, heading), at(-0.04, 2.4 * size, heading)], [[0.16, 0.5], [0.2, 0.42], [0.1, 0.12]].map(([a, b]) => [a * size, b * size]), { segs: 5, steps: 2, side: [-Math.sin(heading), 0.05, Math.cos(heading)] }), gradient: [colours.low, colours.high] };
  });
  const branches = Array.from({ length: TREE.branches }, (_, i) => {
    const heading = turn + i * 2.2;
    const [from, reach] = [0.6 + i * 0.09, (2.6 + rand() * 1.4) * size];
    return { tip: at(from + 0.1, reach, heading), geo: limb([at(from), at(from + 0.1, reach * 0.5, heading), at(from + 0.1, reach, heading)], [0.24, 0.16, 0.07].map((r) => r * size), { segs: 5, steps: 1, side: [0, 1, 0.1] }), gradient: [colours.low, colours.high] };
  });
  const moss = branches.map(({ tip }) => ({ geo: jitter(new IcosahedronGeometry(1.05 * size, 1), 0.2, Math.floor(rand() * SEED_RANGE)), x: tip[0], y: tip[1] + 0.2, z: tip[2], sx: 1.5, sy: 0.55, sz: 1.2, gradient: [colours.leafLow, colours.leaf] }));
  const vines = Array.from({ length: TREE.vines }, (_, i) => {
    const [vx, vy, vz] = branches[i % branches.length].tip;
    const [dx, length] = [vary(rand, 0.9), (2 + rand() * 2.2) * size];
    return { geo: limb([[vx + dx, vy, vz + 0.4], [vx + dx + 0.15, vy - length * 0.5, vz + 0.4], [vx + dx, vy - length, vz + 0.4]], [0.07, 0.06, 0.1], { segs: 4, steps: 1 }), gradient: [colours.leaf, colours.leafLow] };
  });
  return [trunk, ...roots, ...branches.map(({ geo, gradient }) => ({ geo, gradient })), ...moss, ...vines];
}

function addTrees(root, terrain, recipe) {
  const geometry = cachedBuild(recipe, keyOf('mire-trees', terrain), () => {
    const rand = seededRand(terrain.seed + 2);
    const bark = mixHex(mixHex(recipe.dominant, recipe.skyHorizon, 0.45), BLACK, 0.15);
    const colours = { low: mixHex(bark, BLACK, 0.4), high: mixHex(bark, WHITE, 0.12), leaf: mixHex(recipe.secondaryA, recipe.skyHorizon, 0.35), leafLow: mixHex(recipe.secondaryA, BLACK, 0.5) };
    return mergeParts(terrain.trees.flatMap(([x, z, size]) => treeParts(rand, [x + vary(rand, 1.2), z + vary(rand, 0.8), size], colours)));
  });
  const trees = mergedMesh(geometry, { flat: false, roughness: 1 });
  trees.userData.part = 'trees';
  root.add(trees);
}

// ---------------------------------------------------------------- bubbles

function addBubbles(root, terrain, recipe, anim) {
  const rand = seededRand(terrain.seed + 3);
  const seeds = BUBBLES.spots.flatMap(([x, z]) => Array.from({ length: BUBBLES.count }, () => ({ x: x + vary(rand, BUBBLES.spread), z: z + vary(rand, BUBBLES.spread), at: rand() })));
  const position = new Float32BufferAttribute(new Float32Array(seeds.length * 3), 3);
  const place = (t) => seeds.forEach(({ x, z, at }, i) => {
    position.setXYZ(i, x + Math.sin(t + i) * 0.06, WATER_Y + ((at + (t * BUBBLES.speed) / BUBBLES.range) % 1) * BUBBLES.range, z);
  });
  place(0);
  const geo = new BufferGeometry();
  geo.setAttribute('position', position);
  const bubbles = new Points(geo, new PointsMaterial({
    size: BUBBLES.size, map: createGlowTexture('rgba(255,255,255,0.25)', 'rgba(255,255,255,0.8)', 'rgba(255,255,255,0)'), color: recipe.particleColor, transparent: true, opacity: 0.75, depthWrite: false,
  }));
  bubbles.userData.part = 'bubbles';
  root.add(bubbles);
  anim.tickers.push((t) => { place(t); position.needsUpdate = true; });
}

export function buildBoardwalk(root, terrain, recipe, anim) {
  addWater(root, recipe, anim);
  addPlanks(root, terrain, recipe);
  const deck = mergedMesh(cachedBuild(recipe, keyOf('deck', terrain), () => {
    const rand = seededRand(terrain.seed);
    const pal = boardColours(recipe);
    return mergeParts(postParts(rand, pal));
  }), { cast: true, roughness: 0.95 });
  deck.userData.part = 'deck';
  root.add(deck);
  root.add(mergedMesh(cachedBuild(recipe, keyOf('weed', terrain), () => mergeParts(weedParts(seededRand(terrain.seed + 1), recipe))), { roughness: 0.7 }));
  addTrees(root, terrain, recipe);
  addBubbles(root, terrain, recipe, anim);
}
