// The clearing of chapter 1: a flat round of grass or trodden earth between giant trees. The ground climbs behind the boss,
// roots as thick as a hero coil round the rim, a waterfall drops from a mossy cliff into a stream that curls past the
// clearing in its own bed, and bushes grow at the feet of the trunks.
// `terrain` = { kind, seed, discRadius, trunks: [[x, z, size] ...], fall: [heading, height], stream: [from, to], earth }.
// Headings run from +x through +z, so -PI / 2 is straight behind the boss. `earth` (0 to 1) is how bare the soil is.
import { CylinderGeometry, IcosahedronGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, RingGeometry, SphereGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { mergedMesh, mergeParts, vary } from '../merge.js';
import { recipeLiquidTexture, seededRand } from '../textures.js';
import { cachedBuild, keyOf } from '../props/geometry-cache.js';
import { BLACK, SEED_RANGE, TAU, WHITE } from '../constants.js';

// The ground's rings lie close together where the bed of the stream needs a shape, and wide apart far out.
const RINGS = [8.6, 9.4, 10.3, 10.85, 11.37, 12.43, 12.95, 13.5, 15.2, 18, 22, 28, 36, 46];
const GROUND = { sectors: 64, flat: 9.4, reach: 13, rise: 3.6, sink: 0.05 };
const STREAM = { radius: 11.9, half: 1.05, sheet: 1.32, depth: 0.75, water: -0.3, steps: 26, flow: 0.12, ends: 0.18 };
const FALL = { width: 1.25, back: 1.5, lip: 0.92 };
const TREE = { height: 9, roots: 4 };
const RIM_ROOTS = 9;

const clamp01 = (n) => Math.min(1, Math.max(0, n));
const smooth = (n) => { const u = clamp01(n); return u * u * (3 - 2 * u); };
const newSeed = (rand) => Math.floor(rand() * SEED_RANGE);

export function forestColours({ dominant, secondaryA, secondaryB, accent, liquidColor, skyHorizon }) {
  return {
    grass: mixHex(dominant, BLACK, 0.2), grassLight: mixHex(dominant, WHITE, 0.16), grassDark: mixHex(dominant, BLACK, 0.46), earth: mixHex(secondaryA, BLACK, 0.34), sand: mixHex(secondaryA, WHITE, 0.2), bark: mixHex(mixHex(secondaryA, dominant, 0.22), BLACK, 0.42), barkDark: mixHex(mixHex(secondaryA, dominant, 0.3), BLACK, 0.7),
    stone: mixHex(mixHex(secondaryA, skyHorizon, 0.5), BLACK, 0.3), stoneDark: mixHex(mixHex(secondaryA, dominant, 0.35), BLACK, 0.6), moss: mixHex(dominant, WHITE, 0.08), foam: mixHex(liquidColor, WHITE, 0.8), glow: secondaryB, bloom: accent,
  };
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// How deep (0 to 1) the bed of the stream is at (x, z): full in its middle, fading at both ends.
function bedAt({ stream: [from, to] }, x, z) {
  const heading = wrap(Math.atan2(z, x) - (from + to) / 2);
  const along = smooth(((to - from) / 2 + STREAM.ends - Math.abs(heading)) / STREAM.ends);
  return along * smooth(1.5 - Math.abs(Math.hypot(x, z) - STREAM.radius) / STREAM.half);
}

// Height of the ground at (x, z): flat inside the clearing; outside it climbs, the more the further it lies behind the boss.
export function forestHeight(terrain, x, z) {
  const radius = Math.hypot(x, z);
  const behind = clamp01(0.5 - (z / Math.max(radius, 1)) * 0.65);
  const climb = smooth((radius - GROUND.flat) / GROUND.reach);
  const lumps = Math.sin(x * 0.8 + terrain.seed) * Math.cos(z * 0.7) * 0.24 * clamp01((radius - GROUND.flat) / 3);
  return (climb * GROUND.rise * behind * behind + lumps) * (1 - bedAt(terrain, x, z)) - bedAt(terrain, x, z) * STREAM.depth;
}

function addGround(root, terrain, recipe) {
  const c = forestColours(recipe);
  const geometry = cachedBuild(recipe, keyOf('forest-ground', terrain), () => {
    const last = RINGS.length - 1;
    const sheet = sculpt(new RingGeometry(1, 1 + last, GROUND.sectors, last).rotateX(-Math.PI / 2), (v) => {
      const r = Math.hypot(v.x, v.z);
      const out = RINGS[Math.round(r) - 1];
      const [x, z] = [(v.x / r) * out, (v.z / r) * out];
      v.set(x, forestHeight(terrain, x, z) - GROUND.sink, z);
    });
    const paint = ({ x, z }) => {
      const wave = 0.5 + 0.5 * Math.sin(x * 0.7 + Math.sin(z * 0.9) * 1.6) * Math.cos(z * 0.6);
      const r = Math.hypot(x, z);
      const soil = terrain.earth * clamp01((14 - r) / 4) * (0.55 + wave * 0.45);
      const turf = mixHex(mixHex(c.grassDark, c.grass, clamp01(wave * 1.6)), c.grassLight, clamp01(wave - 0.6) * 1.2);
      return mixHex(mixHex(mixHex(turf, c.earth, soil), c.sand, bedAt(terrain, x, z) * 0.75), mixHex(c.grassDark, recipe.skyHorizon, 0.4), clamp01((r - 22) / 18));
    };
    return mergeParts([{ geo: sheet, paint }]);
  });
  const ground = mergedMesh(geometry, { flat: false, roughness: 0.95 });
  ground.userData.part = 'ground';
  root.add(ground);
}

// ---------------------------------------------------------------- the stream and its waterfall

// Where the water falls: the middle of the cliff's foot, and the way out of the clearing.
function fallPlace({ fall: [heading, height] }) {
  const [ox, oz] = [Math.cos(heading), Math.sin(heading)];
  return { ox, oz, height, heading, x: ox * (STREAM.radius + 0.5), z: oz * (STREAM.radius + 0.5) };
}

function waterParts(terrain, c) {
  const [from, to] = terrain.stream;
  const upstream = terrain.fall[0] === from ? 1 : -1;
  const strip = sculpt(new PlaneGeometry(1, 1, 3, STREAM.steps), (v) => {
    const u = 0.5 - v.y;
    const heading = from + (to - from) * u;
    const left = upstream > 0 ? 1 - u : u; // how much of the stream is still to come: it thins out at its far end
    const half = STREAM.sheet * (0.97 + 0.03 * Math.sin(u * 17 + terrain.seed)) * smooth(left * 7);
    const r = STREAM.radius + v.x * 2 * half;
    v.set(Math.cos(heading) * r, STREAM.water, Math.sin(heading) * r);
  });
  const { uv } = strip.attributes;
  // The pattern moves towards lower v: away from the fall, and down it.
  for (let i = 0; i < uv.count; i += 1) uv.setY(i, uv.getY(i) * 7 * upstream);
  const { ox, oz, height, x, z } = fallPlace(terrain);
  const at = (out, y) => [x + ox * out, y, z + oz * out];
  const sheet = limb([at(FALL.back + 0.5, height * FALL.lip), at(FALL.back * 0.55, height * FALL.lip + 0.04), at(0.32, height * 0.66), at(0.12, height * 0.3), at(0, STREAM.water - 0.15)], [[0.8, 0.08], [0.95, 0.12], [FALL.width * 0.9, 0.14], [FALL.width, 0.14], [FALL.width * 1.15, 0.2]], { segs: 8, steps: 4, side: [-oz, 0, ox] });
  for (let i = 0; i < sheet.attributes.uv.count; i += 1) sheet.attributes.uv.setY(i, 1 - sheet.attributes.uv.getY(i));
  return [{ geo: strip, color: WHITE }, { geo: sheet, color: mixHex(c.foam, WHITE, 0.5) }];
}

function addWater(root, terrain, recipe, anim) {
  const c = forestColours(recipe);
  const map = recipeLiquidTexture(recipe);
  const water = new Mesh(cachedBuild(recipe, keyOf('forest-water', terrain), () => mergeParts(waterParts(terrain, c))), new MeshStandardMaterial({ vertexColors: true, map, roughness: 0.25, metalness: 0, emissive: recipe.liquidColor, emissiveIntensity: 0.28 }));
  water.userData.part = 'water';
  const { x, z, ox, oz } = fallPlace(terrain);
  const foam = mergedMesh(cachedBuild(recipe, keyOf('forest-foam', terrain), () => {
    const rand = seededRand(terrain.seed + 9);
    return mergeParts(Array.from({ length: 13 }, () => {
      const [side, out, size] = [vary(rand, 1.5), vary(rand, 0.6), 0.16 + rand() * 0.26];
      return { geo: new SphereGeometry(size, 6, 4), x: x - oz * side - ox * (0.35 + out), y: STREAM.water + 0.04, z: z + ox * side - oz * (0.35 + out), sy: 0.6, color: c.foam };
    }));
  }), { flat: false, roughness: 0.6, emissive: c.foam, emissiveIntensity: 0.2 });
  foam.userData.part = 'foam';
  root.add(water, foam);
  anim.tickers.push((t) => {
    map.offset.y = (t * STREAM.flow) % 1;
    foam.position.y = Math.sin(t * 5) * 0.04;
  });
}

function rockParts(rand, terrain, c) {
  const { ox, oz, height, x, z } = fallPlace(terrain);
  const boulder = (side, out, wide, tall, deep) => {
    const place = { x: x - oz * side + ox * out, z: z + ox * side + oz * out, ry: rand() * 0.6 - Math.atan2(oz, ox) };
    const cap = { geo: jitter(new CylinderGeometry(wide * 0.42, wide * 0.52, 0.34, 8), 0.07, newSeed(rand)), ...place, y: tall + 0.05, sz: deep / wide, color: c.moss };
    return [{ geo: jitter(new CylinderGeometry(wide * 0.46, wide * 0.62, tall + 1, 7, 3), 0.16, newSeed(rand)), ...place, y: tall / 2 - 0.5, sz: deep / wide, gradient: [c.stoneDark, c.stone] }, cap];
  };
  const cliff = [boulder(0, FALL.back + 0.6, 2.9, height * FALL.lip - 0.18, 2.6), boulder(-2.3, 1.5, 2.6, height * 1.12, 2.4), boulder(2.3, 1.6, 2.6, height * 0.98, 2.4), boulder(-4.1, 1.7, 2.3, height * 0.72, 2.2), boulder(4.0, 1.9, 2.2, height * 0.6, 2.2)];
  // Stones along the stream, on its outer bank and here and there on the inner one.
  const [from, to] = terrain.stream;
  const stones = Array.from({ length: 15 }, (_, i) => {
    const a = from + ((i + 0.7) / 15) * (to - from);
    const r = STREAM.radius + (i % 3 ? 1 : -1) * (STREAM.half + 0.35 + rand() * 0.3);
    const size = 0.24 + rand() * 0.3;
    const [sx, sz] = [Math.cos(a) * r, Math.sin(a) * r];
    return { geo: jitter(new IcosahedronGeometry(size, 0), 0.06, newSeed(rand)), x: sx, y: forestHeight(terrain, sx, sz) + size * 0.15, z: sz, sy: 0.75, color: i % 2 ? c.stone : mixHex(c.stone, WHITE, 0.2) };
  });
  return [...cliff.flat(), ...stones];
}

// ---------------------------------------------------------------- trees and roots

function trunkParts(rand, terrain, [x, z, size], c) {
  const foot = forestHeight(terrain, x, z);
  const lean = [vary(rand, 0.5), vary(rand, 0.4)];
  const trunk = { geo: limb([[x, foot - 0.4, z], [x, foot + 1.3, z], [x + lean[0] * 0.5, foot + TREE.height * 0.5, z + lean[1] * 0.5], [x + lean[0], foot + TREE.height, z + lean[1]]], [size * 1.35, size * 0.95, size * 0.8, size * 0.72], { segs: 10, steps: 2 }), paint: ({ x: px, y, z: pz }) => mixHex(mixHex(c.barkDark, c.bark, clamp01((y - foot) * 0.4 + 0.25)), c.moss, 0.55 * clamp01(1.4 - (y - foot) * 0.8) * clamp01(Math.sin(Math.atan2(pz - z, px - x) * 3 + size * 9))) };
  const turn = rand() * TAU;
  const roots = Array.from({ length: TREE.roots }, (_, i) => {
    const a = turn + (i / TREE.roots) * TAU + vary(rand, 0.3);
    const at = (d, lift) => { const [px, pz] = [x + Math.cos(a) * d, z + Math.sin(a) * d]; return [px, forestHeight(terrain, px, pz) + lift, pz]; };
    return { geo: limb([at(size * 0.5, size * 1.3), at(size * 1.3, size * 0.35), at(size * 2.1, 0.02), at(size * 2.7, -0.25)], [size * 0.42, size * 0.36, size * 0.22, size * 0.08], { segs: 6, steps: 2, side: [-Math.sin(a), 0, Math.cos(a)] }), gradient: [c.barkDark, c.bark] };
  });
  return [trunk, ...roots];
}

// Roots that come out of the ground outside the ring, arch over, and dive back in.
function rimRootParts(rand, terrain, c) {
  return Array.from({ length: RIM_ROOTS }, (_, i) => {
    const start = -Math.PI * 1.12 + (i / (RIM_ROOTS - 1)) * Math.PI * 1.24;
    const sweep = 0.34 + rand() * 0.2;
    const thick = 0.2 + rand() * 0.2;
    const high = 0.35 + rand() * 0.45;
    const at = (u, r, y) => [Math.cos(start + sweep * u) * r, y, Math.sin(start + sweep * u) * r];
    return { geo: limb([at(-0.6, 10.4, -0.4), at(-0.3, 9.7, high * 0.7), at(0, 9.3, high), at(0.35, 9.2, 0.1), at(0.6, 9.5, -0.35)], [thick, thick * 1.05, thick, thick * 0.8, thick * 0.5], { segs: 6, steps: 3, side: [0, 1, 0.2] }), paint: ({ y }) => mixHex(c.barkDark, y > high * 0.75 ? c.moss : c.bark, clamp01(0.35 + y)) };
  });
}

function leafParts(rand, terrain, c) {
  return terrain.trunks.flatMap(([x, z, size]) => Array.from({ length: 3 }, (_, i) => {
    const a = Math.atan2(-z, -x) + (i - 1) * 1.0 + vary(rand, 0.25);
    const d = size * (1.7 + rand() * 0.9);
    const [px, pz, r] = [x + Math.cos(a) * d, z + Math.sin(a) * d, 0.4 + rand() * 0.42];
    return { geo: jitter(new IcosahedronGeometry(r, 1), 0.08, newSeed(rand)), x: px, y: forestHeight(terrain, px, pz) + r * 0.4, z: pz, sy: 0.8, gradient: [c.grassDark, i % 2 ? c.grassLight : c.moss] };
  })).filter((leaf) => Math.hypot(leaf.x, leaf.z) > 9.4 && bedAt(terrain, leaf.x, leaf.z) < 0.1);
}

export function buildForest(root, terrain, recipe, anim) {
  const c = forestColours(recipe);
  addGround(root, terrain, recipe);
  addWater(root, terrain, recipe, anim);
  const add = (part, seed, parts, options) => {
    const mesh = mergedMesh(cachedBuild(recipe, keyOf(`forest-${part}`, terrain), () => mergeParts(parts(seededRand(terrain.seed + seed)))), options);
    mesh.userData.part = part;
    root.add(mesh);
  };
  add('rocks', 0, (rand) => rockParts(rand, terrain, c), { roughness: 0.9 });
  add('trunks', 1, (rand) => terrain.trunks.flatMap((trunk) => trunkParts(rand, terrain, trunk, c)), { cast: true, flat: false, roughness: 0.95 });
  add('roots', 2, (rand) => rimRootParts(rand, terrain, c), { flat: false, roughness: 0.95 });
  add('leaves', 3, (rand) => leafParts(rand, terrain, c), { roughness: 0.9 });
}
