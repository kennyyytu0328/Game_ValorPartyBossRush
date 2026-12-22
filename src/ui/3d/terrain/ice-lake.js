// The frozen lake of chapter 3: a round sheet of solid ice in the middle of a lake between ice cliffs. Round it the ice has
// broken into floes that bob on dark water, snow banks rise out of the lake (high behind the boss, low in front), and
// faceted cliffs of blue ice with snow on top and frozen waterfalls close the view.
// `terrain` = { kind, seed, discRadius, cliffs: [[x, z, width, height] ...], falls: [cliff index ...] }.
import { CylinderGeometry, LatheGeometry, RingGeometry, Vector2 } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { mergedMesh, mergeParts, vary } from '../merge.js';
import { seededRand } from '../textures.js';
import { cachedBuild, keyOf } from '../props/geometry-cache.js';
import { BLACK, SEED_RANGE, TAU, WHITE } from '../constants.js';

const WATER = { y: -0.4, from: 8.4, to: 15 };
const FLOES = { rings: [[10.45, 15, 0.92], [12.7, 17, 1.05]], thick: 0.4, top: 0.02, snow: 0.05 };
const BOB = { speed: 0.6, reach: 0.04 };
const BANK = { from: 12.6, to: 46, rings: 11, sectors: 56, shore: -0.55, lip: 0.3, rise: 4.2, reach: 15 };
const RIM = [[8.4, -0.7], [8.98, -0.62], [9.0, -0.02]];
const BLOCKS = 6;

const clamp01 = (n) => Math.min(1, Math.max(0, n));

export function iceColours({ dominant, secondaryA, secondaryB, liquidColor }) {
  const ice = mixHex(liquidColor, secondaryA, 0.4);
  return {
    snow: mixHex(dominant, WHITE, 0.3), snowShade: mixHex(mixHex(dominant, secondaryA, 0.35), BLACK, 0.12), ice, pale: mixHex(ice, WHITE, 0.6), deep: mixHex(ice, BLACK, 0.36),
    water: mixHex(ice, BLACK, 0.58), rock: mixHex(secondaryB, BLACK, 0.3),
  };
}

// Height of the snow at (x, z): it comes out of the water at the shore, and climbs with the distance the more it lies
// behind the boss. Things on the banks take their height from here.
export function bankHeight(x, z) {
  const radius = Math.hypot(x, z);
  const behind = clamp01(0.5 - (z / Math.max(radius, 1)) * 0.6);
  const shore = clamp01((radius - BANK.from) / 1.1);
  const climb = clamp01((radius - BANK.from) / BANK.reach);
  return BANK.shore + (BANK.lip - BANK.shore) * shore + climb * BANK.rise * behind * behind + Math.sin(x * 0.7) * Math.cos(z * 0.6) * 0.22 * climb;
}

function addWater(root, recipe) {
  const colours = iceColours(recipe);
  const water = mergedMesh(cachedBuild(recipe, 'ice-lake-water', () => mergeParts([
    { geo: new RingGeometry(WATER.from, WATER.to, 40, 2).rotateX(-Math.PI / 2), y: WATER.y, paint: ({ x, z }) => mixHex(colours.water, colours.deep, clamp01((Math.hypot(x, z) - 10) / 5)) },
  ])), { flat: false, roughness: 0.12, metalness: 0.3 });
  water.userData.part = 'water';
  root.add(water);
}

// ---------------------------------------------------------------- floes

function floeParts(rand, colours) {
  return FLOES.rings.flatMap(([radius, count, size]) => Array.from({ length: count }, (_, i) => {
    const heading = ((i + rand() * 0.45) / count) * TAU;
    const reach = size * (0.82 + rand() * 0.38);
    const spot = { x: Math.cos(heading) * (radius + rand() * 0.25), z: Math.sin(heading) * (radius + rand() * 0.25), ry: -heading, sx: 0.98, sz: 1.35 };
    const seed = Math.floor(rand() * SEED_RANGE);
    const sides = 6 + (i % 3);
    const plate = { geo: jitter(new CylinderGeometry(reach, reach * 0.86, FLOES.thick, sides, 1), 0.05, seed), ...spot, y: FLOES.top - FLOES.thick / 2 - 0.05, gradient: [colours.deep, colours.pale] };
    const snow = { geo: jitter(new CylinderGeometry(reach * 0.62, reach * 0.74, FLOES.snow, sides + 2, 1), 0.02, seed + 1), ...spot, y: FLOES.top, color: colours.snow };
    return i % 3 === 0 ? [plate] : [plate, snow];
  }).flat());
}

function addFloes(root, terrain, recipe, anim) {
  const floes = mergedMesh(cachedBuild(recipe, keyOf('floes', terrain), () => mergeParts(floeParts(seededRand(terrain.seed), iceColours(recipe)))), { roughness: 0.35 });
  floes.userData.part = 'floes';
  root.add(floes);
  anim.tickers.push((t) => { floes.position.y = Math.sin(t * BOB.speed) * BOB.reach; });
}

// ---------------------------------------------------------------- snow banks and the edge of the ice sheet

function addBanks(root, terrain, recipe) {
  const colours = iceColours(recipe);
  const far = mixHex(colours.snow, recipe.skyHorizon, 0.55);
  const banks = mergedMesh(cachedBuild(recipe, keyOf('banks', terrain), () => {
    const sheet = new RingGeometry(BANK.from, BANK.to, BANK.sectors, BANK.rings).rotateX(-Math.PI / 2);
    const pos = sheet.attributes.position;
    for (let i = 0; i < pos.count; i += 1) pos.setY(i, bankHeight(pos.getX(i), pos.getZ(i)));
    sheet.computeVertexNormals();
    const paint = ({ x, y, z }) => {
      const wave = 0.5 + 0.5 * Math.sin(x * 0.9 + z * 0.4 + Math.sin(z * 0.8) * 1.4);
      return y < 0 ? colours.pale : mixHex(mixHex(colours.snowShade, colours.snow, wave), far, clamp01((Math.hypot(x, z) - 22) / 18));
    };
    return mergeParts([{ geo: sheet, paint }, { geo: new LatheGeometry(RIM.map(([r, y]) => new Vector2(r, y)), 48), gradient: [colours.deep, colours.pale] }]);
  }), { flat: false, roughness: 0.95 });
  banks.userData.part = 'banks';
  root.add(banks);
}

// ---------------------------------------------------------------- cliffs

// One cliff: a row of leaning blocks of ice, tallest in the middle, dark at the foot, each with a thick cap of snow.
function cliffParts(rand, [x, z, width, height], colours) {
  const facing = Math.atan2(-x, -z);
  const along = [Math.cos(facing), -Math.sin(facing)];
  return Array.from({ length: BLOCKS }, (_, i) => {
    const u = ((i + 0.5) / BLOCKS) * 2 - 1;
    const tall = height * (1 - 0.42 * Math.abs(u) ** 1.4) * (0.86 + rand() * 0.24);
    const radius = (width / BLOCKS) * (0.95 + rand() * 0.35);
    const back = Math.abs(u) * -0.9 + vary(rand, 0.7);
    const place = { x: x + along[0] * u * width * 0.5 + Math.sin(facing) * back, z: z + along[1] * u * width * 0.5 + Math.cos(facing) * back };
    const foot = bankHeight(place.x, place.z) - 0.6;
    const seed = Math.floor(rand() * SEED_RANGE);
    const turn = { ry: rand() * TAU, rz: vary(rand, 0.07) };
    const tint = mixHex(colours.ice, colours.pale, rand() * 0.5);
    const block = { geo: jitter(new CylinderGeometry(radius * 0.74, radius * 1.12, tall, 6, 4), 0.13, seed), ...place, ...turn, y: foot + tall / 2, gradient: [colours.deep, tint] };
    const cap = { geo: jitter(new CylinderGeometry(radius * 0.62, radius * 0.92, 0.42, 7, 1), 0.07, seed + 1), ...place, ...turn, x: place.x - turn.rz * tall * 0.5, y: foot + tall + 0.12, color: colours.snow };
    return [block, cap];
  }).flat();
}

// A frozen waterfall hanging down the front of a cliff: a curtain of pale tongues of ice, wider at the foot.
function fallParts(rand, [x, z, width, height], colours) {
  const facing = Math.atan2(-x, -z);
  const out = [Math.sin(facing), Math.cos(facing)];
  const along = [out[1], -out[0]];
  const at = (u, forward, y) => [x + along[0] * u + out[0] * forward, y, z + along[1] * u + out[1] * forward];
  const reach = width / BLOCKS;
  const foot = bankHeight(...at(0, reach * 1.7, 0).filter((_, i) => i !== 1));
  return Array.from({ length: 5 }, (_, i) => {
    const u = (i - 2) * 0.42;
    const top = height * (0.86 - Math.abs(i - 2) * 0.06);
    return {
      geo: limb([at(u * 0.7, reach * 0.5, top), at(u * 0.8, reach * 1.35, top * 0.82), at(u, reach * 1.45, height * 0.4), at(u * 1.25, reach * 1.7, foot - 0.2 + rand() * 0.2)], [0.16, 0.3, 0.26, 0.42], { segs: 6, steps: 2, side: [along[0], 0, along[1]] }),
      gradient: [colours.ice, mixHex(colours.pale, WHITE, 0.5)],
    };
  });
}

function addCliffs(root, terrain, recipe) {
  const cliffs = mergedMesh(cachedBuild(recipe, keyOf('cliffs', terrain), () => {
    const [rand, colours] = [seededRand(terrain.seed + 2), iceColours(recipe)];
    return mergeParts([...terrain.cliffs.flatMap((cliff) => cliffParts(rand, cliff, colours)), ...terrain.falls.flatMap((i) => fallParts(rand, terrain.cliffs[i], colours))]);
  }), { cast: true, roughness: 0.3, emissive: recipe.liquidColor, emissiveIntensity: 0.1 });
  cliffs.userData.part = 'cliffs';
  root.add(cliffs);
}

export function buildIceLake(root, terrain, recipe, anim) {
  addWater(root, recipe);
  addFloes(root, terrain, recipe, anim);
  addBanks(root, terrain, recipe);
  addCliffs(root, terrain, recipe);
}
