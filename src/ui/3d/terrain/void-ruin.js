// The void of chapter 4: a round platform of rune stones, broken off all round, that hangs over a star abyss. Pieces of it
// drift away below the rim, broken bridges lead out into nothing, and ruined towers float on islands of rock behind it.
// `terrain` = { kind, seed, discRadius, towers: [[x, z, height, broken] ...], bridges: [[heading, length] ...] }.
import { BoxGeometry, CylinderGeometry, OctahedronGeometry, RingGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { mixHex } from '../palette.js';
import { mergedMesh, mergeParts, vary } from '../merge.js';
import { seededRand } from '../textures.js';
import { cachedBuild, keyOf } from '../props/geometry-cache.js';
import { BLACK, SEED_RANGE, TAU, WHITE } from '../constants.js';

const ABYSS = { y: -9, swell: 1.6, from: 7, to: 60, rings: 7, sectors: 44 };
const STARS = { count: 150, from: 10.6, to: 34, low: -7, high: -3.4, size: 0.1 };
const TWINKLE = { base: 1.5, amp: 0.45, speed: 1.3 };
const EDGE = { count: 24, inner: 8.7, outer: 9.5, thick: 1.1, top: -0.03 };
const DRIFT = { count: 30, from: 10.9, reach: 5.2, top: -0.35, fall: 0.42, speed: 0.55, bob: 0.16 };
const BRIDGE = { start: 9.3, width: 2.3, slab: 0.95, rail: 0.62 };
const ISLAND_DROP = 1.15;

const clamp01 = (n) => Math.min(1, Math.max(0, n));
const newSeed = (rand) => Math.floor(rand() * SEED_RANGE);

export function voidColours({ dominant, secondaryA, secondaryB, accent, liquidColor, skyTop }) {
  return {
    stone: mixHex(dominant, WHITE, 0.2), light: mixHex(dominant, WHITE, 0.42), dark: mixHex(dominant, BLACK, 0.4), deep: mixHex(dominant, BLACK, 0.68), night: skyTop, glow: liquidColor, nebula: mixHex(secondaryA, skyTop, 0.2),
    haze: mixHex(accent, skyTop, 0.5), gold: secondaryB, cloth: accent, star: mixHex(liquidColor, WHITE, 0.6),
  };
}

// An island of rock: a broken flat top and a ragged root that hangs down into the dark. [x, y, z] is the middle of the top.
export function islandParts(rand, [x, y, z], radius, colours) {
  const root = radius * ISLAND_DROP;
  return [
    { geo: jitter(new CylinderGeometry(radius, radius * 0.94, 0.5, 10, 1), radius * 0.05, newSeed(rand)), x, y: y - 0.25, z, ry: rand() * TAU, gradient: [colours.dark, colours.stone] },
    { geo: jitter(new CylinderGeometry(radius * 0.88, radius * 0.12, root, 8, 3), radius * 0.13, newSeed(rand)), x, y: y - 0.4 - root / 2, z, ry: rand() * TAU, gradient: [colours.deep, colours.dark] },
  ];
}

// ---------------------------------------------------------------- the abyss and its stars

function addAbyss(root, terrain, recipe, anim) {
  const colours = voidColours(recipe);
  const abyss = mergedMesh(cachedBuild(recipe, keyOf('abyss', terrain), () => {
    const sheet = new RingGeometry(ABYSS.from, ABYSS.to, ABYSS.sectors, ABYSS.rings).rotateX(-Math.PI / 2);
    const turn = (terrain.seed % 7) * 0.9;
    const arm = (x, z) => 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 3 + Math.hypot(x, z) * 0.22 + turn);
    const pos = sheet.attributes.position;
    for (let i = 0; i < pos.count; i += 1) pos.setY(i, ABYSS.y + ABYSS.swell * arm(pos.getX(i), pos.getZ(i)));
    sheet.computeVertexNormals();
    return mergeParts([{ geo: sheet, paint: ({ x, z }) => mixHex(mixHex(colours.night, colours.nebula, arm(x, z) ** 2), colours.haze, 0.6 * arm(z, x) ** 3) }]);
  }), { flat: false, roughness: 1, emissive: colours.nebula, emissiveIntensity: 0.42 });
  abyss.userData.part = 'abyss';
  const stars = mergedMesh(cachedBuild(recipe, keyOf('abyss-stars', terrain), () => {
    const rand = seededRand(terrain.seed + 3);
    return mergeParts(Array.from({ length: STARS.count }, () => {
      const [a, r] = [rand() * TAU, STARS.from + rand() * (STARS.to - STARS.from)];
      const size = STARS.size * (0.6 + rand() ** 3 * 2.6);
      return { geo: new OctahedronGeometry(size, 0), x: Math.cos(a) * r, y: STARS.low + rand() * (STARS.high - STARS.low), z: Math.sin(a) * r, sy: 1.5, color: rand() < 0.2 ? colours.gold : colours.star };
    }));
  }), { roughness: 0.4, emissive: colours.star, emissiveIntensity: TWINKLE.base });
  stars.userData.part = 'stars';
  root.add(abyss, stars);
  anim.tickers.push((t) => { stars.material.emissiveIntensity = TWINKLE.base + Math.sin(t * TWINKLE.speed) * TWINKLE.amp; });
}

// ---------------------------------------------------------------- the broken rim and what fell off it

function edgeParts(rand, colours) {
  const blocks = Array.from({ length: EDGE.count }, (_, i) => {
    const a = ((i + 0.5) / EDGE.count) * TAU;
    const out = EDGE.outer + vary(rand, 0.55);
    const depth = out - EDGE.inner;
    const width = (EDGE.outer * TAU) / EDGE.count + 0.06;
    const thick = EDGE.thick * (0.7 + rand() * 0.7);
    const r = EDGE.inner + depth / 2;
    return { geo: jitter(new BoxGeometry(depth, thick, width, 2, 2, 2), 0.09, newSeed(rand)), x: Math.cos(a) * r, y: EDGE.top - 0.12 - thick / 2, z: Math.sin(a) * r, ry: -a, gradient: [colours.deep, i % 3 ? colours.stone : colours.light] };
  });
  const hull = { geo: jitter(new CylinderGeometry(8.9, 3.2, 5, 18, 3, true), 0.3, 11), y: -3.3, gradient: [colours.deep, colours.dark] };
  return [...blocks, hull];
}

// Pieces fall further below the floor the further they have drifted.
function driftParts(rand, colours) {
  return Array.from({ length: DRIFT.count }, (_, i) => {
    const a = ((i + rand() * 0.6) / DRIFT.count) * TAU;
    const away = rand() ** 1.4 * DRIFT.reach;
    const size = 0.3 + rand() * 0.62;
    const thick = 0.35 + rand() * 0.4;
    return {
      geo: jitter(new CylinderGeometry(size, size * 0.62, thick, 5 + (i % 3), 1), size * 0.12, newSeed(rand)), x: Math.cos(a) * (DRIFT.from + away), y: DRIFT.top - thick / 2 - away * DRIFT.fall - rand() * 0.3, z: Math.sin(a) * (DRIFT.from + away),
      rx: vary(rand, 0.35), ry: rand() * TAU, rz: vary(rand, 0.35), gradient: [colours.deep, i % 4 ? colours.stone : colours.light],
    };
  });
}

// ---------------------------------------------------------------- bridges and towers

// A bridge that breaks off in the void: slabs on a half arch, low walls, and the last slabs already tipping over.
function bridgeParts(rand, [heading, length], colours) {
  const count = Math.round(length / BRIDGE.slab);
  const at = (d, side, y) => ({ x: Math.cos(heading) * (BRIDGE.start + d) - Math.sin(heading) * side, y, z: Math.sin(heading) * (BRIDGE.start + d) + Math.cos(heading) * side, ry: -heading });
  return Array.from({ length: count }, (_, i) => {
    const d = (i + 0.5) * BRIDGE.slab;
    const loose = Math.max(0, i - count + 3) * 0.16;
    const top = -0.06 - loose * 1.6;
    const under = 0.4 + 1.5 * (1 - i / count) ** 2;
    const block = (w, h, side, y) => ({ geo: jitter(new BoxGeometry(BRIDGE.slab * 0.96, h, w, 1, 1, 2), 0.05, newSeed(rand)), ...at(d, side, y), rz: -loose, rx: loose * vary(rand, 0.8) });
    const walls = [-1, 1].filter(() => rand() > 0.12 + loose).map((side) => ({ ...block(0.3, BRIDGE.rail, side * BRIDGE.width * 0.46, top + BRIDGE.rail / 2), gradient: [colours.stone, colours.light] }));
    return [{ ...block(BRIDGE.width, under, 0, top - under / 2), gradient: [colours.deep, colours.stone] }, ...walls];
  }).flat();
}

const windowParts = (x, y, z, facing, colours) => [
  { geo: new BoxGeometry(0.34, 0.8, 0.12), x: x + Math.sin(facing) * 0.02, y, z: z + Math.cos(facing) * 0.02, ry: facing, color: colours.glow },
  { geo: new CylinderGeometry(0.01, 0.24, 0.42, 4), x, y: y + 0.6, z, ry: facing + Math.PI / 4, sz: 0.5, color: colours.glow },
];

function towerParts(rand, [x, z, height, broken = false], colours) {
  const radius = 0.75 + height * 0.07;
  const facing = Math.atan2(-x, -z);
  const lift = -0.9 + rand() * 0.5;
  const place = { x, z, ry: facing };
  const shaft = new CylinderGeometry(radius * 0.86, radius, height, 8, 4);
  const front = (y, out = 0.9) => [x + Math.sin(facing) * radius * out, lift + y, z + Math.cos(facing) * radius * out];
  const ribs = Array.from({ length: 4 }, (_, i) => {
    const a = facing + Math.PI / 4 + (i * Math.PI) / 2;
    return { geo: new BoxGeometry(0.34, height * 0.8, 0.5), x: x + Math.sin(a) * radius * 0.98, y: lift + height * 0.4, z: z + Math.cos(a) * radius * 0.98, ry: a, gradient: [colours.deep, colours.stone] };
  });
  const top = broken
    ? [0, 1, 2].map((i) => ({ geo: jitter(new BoxGeometry(radius * 0.7, 0.5 + rand() * 1.1, 0.4), 0.12, newSeed(rand)), x: x + Math.cos(i * 2.1) * radius * 0.6, y: lift + height + 0.2, z: z + Math.sin(i * 2.1) * radius * 0.6, ry: i * 2.1, gradient: [colours.stone, colours.light] }))
    : [{ geo: new CylinderGeometry(radius * 1.12, radius * 0.9, 0.4, 8), ...place, y: lift + height + 0.1, color: colours.light }, { geo: new CylinderGeometry(0.02, radius * 1.02, height * 0.55, 8), ...place, y: lift + height * 1.275 + 0.3, gradient: [colours.dark, colours.nebula] }];
  return [
    ...islandParts(rand, [x, lift, z], radius * 1.75, colours), { geo: jitter(shaft, 0.06, newSeed(rand)), ...place, y: lift + height / 2, gradient: [colours.dark, colours.stone] }, ...ribs, ...top,
    ...windowParts(...front(height * 0.62), facing, colours), ...windowParts(...front(height * 0.3, 0.95), facing, colours),
  ];
}

export function buildVoidRuin(root, terrain, recipe, anim) {
  const colours = voidColours(recipe);
  addAbyss(root, terrain, recipe, anim);
  const add = (part, seed, parts, options) => {
    const mesh = mergedMesh(cachedBuild(recipe, keyOf(`void-${part}`, terrain), () => mergeParts(parts(seededRand(terrain.seed + seed)))), options);
    mesh.userData.part = part;
    root.add(mesh);
    return mesh;
  };
  add('edge', 0, (rand) => edgeParts(rand, colours), { roughness: 0.85 });
  const drift = add('drift', 1, (rand) => driftParts(rand, colours), { roughness: 0.85 });
  add('ruins', 2, (rand) => [...terrain.towers.flatMap((tower) => towerParts(rand, tower, colours)), ...terrain.bridges.flatMap((bridge) => bridgeParts(rand, bridge, colours))], { cast: true, roughness: 0.8, emissive: recipe.dominant, emissiveIntensity: 0.18 });
  anim.tickers.push((t) => { drift.position.y = Math.sin(t * DRIFT.speed) * DRIFT.bob; });
}
