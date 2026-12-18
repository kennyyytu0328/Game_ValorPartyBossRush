// Far backdrop ring around the arena (spec 5.4): a tree-line, peaks, rock pillars or floating islands.
// Each shape bakes all its pieces into one or two meshes, sits beyond the ground disc and never casts shadows.
import { ConeGeometry, CylinderGeometry, IcosahedronGeometry } from '../vendor/three-slim.js';
import { glowSprite, jitter, lathe } from '../model-kit.js';
import { crystalHues, mixHex, stoneTint } from '../palette.js';
import { BLACK, FLOOR_Y, SEED_RANGE, TAU, WHITE } from '../constants.js';
import { cachedBuild, keyOf } from './geometry-cache.js';
import { mergedMesh, mergeParts, propRand, vary } from '../merge.js';

// Back half of the ring, as angles measured from +x through +z (z grows towards the camera).
const ARC_START = Math.PI + 0.05;
const ARC_END = TAU - 0.05;
const TREE_COUNT = 22;
const PEAK_COUNT = 14;
const PILLAR_COUNT = 14;
const ISLAND_COUNT = 7;
const SNAG_COUNT = 24;
const HUMMOCK_COUNT = 20;
const THORN_COUNT = 18;

function slots(rand, count, rMin, rMax) {
  return Array.from({ length: count }, (_, i) => {
    const angle = ARC_START + ((i + 0.5 + vary(rand, 0.4)) / count) * (ARC_END - ARC_START);
    const radius = rMin + rand() * (rMax - rMin);
    return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius, turn: rand() * TAU, size: 0.75 + rand() * 0.6 };
  });
}

const farGreen = (recipe) => [mixHex(recipe.dominant, BLACK, 0.5), mixHex(recipe.dominant, recipe.skyHorizon, 0.3)];

function treeLine(rand, recipe) {
  const [low, high] = farGreen(recipe);
  const bark = mixHex(recipe.secondaryA, BLACK, 0.7);
  const parts = slots(rand, TREE_COUNT, 17, 25).flatMap(({ x, z, size }) => {
    const height = 2.2 * size;
    return [
      { geo: new CylinderGeometry(0.2 * size, 0.34 * size, height, 6), x, y: FLOOR_Y + height / 2, z, color: bark },
      ...[[0, 1.2, 1.1], [0.55, 0.85, 0.8], [-0.5, 0.95, 0.85]].map(([dx, lift, radius]) => ({
        geo: jitter(new IcosahedronGeometry(1, 1), 0.13, Math.floor(rand() * SEED_RANGE)),
        x: x + dx * size, y: FLOOR_Y + height + lift * size, z, sx: radius * size, sy: radius * size * 0.9, sz: radius * size,
        gradient: [low, mixHex(high, recipe.secondaryA, rand() * 0.25)],
      })),
    ];
  });
  return { layers: [[mergeParts(parts), { roughness: 0.9 }]], halos: [] };
}

function peakRing(rand, recipe) {
  const [low, high] = farGreen(recipe);
  const parts = slots(rand, PEAK_COUNT, 22, 30).map(({ x, z, size, turn }) => ({
    geo: jitter(new ConeGeometry(4.2, 1, 7, 2), 0.35, Math.floor(rand() * SEED_RANGE)),
    x, y: FLOOR_Y + 2.6 * size, z, ry: turn, sx: size, sy: 5.2 * size, sz: size, gradient: [low, mixHex(high, WHITE, 0.2)],
  }));
  return { layers: [[mergeParts(parts), { roughness: 1 }]], halos: [] };
}

function pillarRing(rand, recipe) {
  const stone = stoneTint(recipe);
  const parts = slots(rand, PILLAR_COUNT, 19, 27).map(({ x, z, size, turn }) => ({
    geo: jitter(new CylinderGeometry(0.9, 1.3, 1, 7, 3), 0.18, Math.floor(rand() * SEED_RANGE)),
    x, y: FLOOR_Y + 3.2 * size, z, ry: turn, sx: size, sy: 6.4 * size * (0.6 + rand() * 0.6), sz: size,
    gradient: [mixHex(stone, BLACK, 0.45), mixHex(stone, WHITE, 0.1)],
  }));
  return { layers: [[mergeParts(parts), { roughness: 0.9 }]], halos: [] };
}

// Leafless trunks of a drowned forest, each with two bare limbs and a pale crooked tip, in mist-dimmed bark.
function snagLine(rand, recipe) {
  const [low, high] = farGreen(recipe);
  const bark = [mixHex(recipe.dominant, BLACK, 0.7), mixHex(high, recipe.dominant, 0.3)];
  const parts = slots(rand, SNAG_COUNT, 17, 26).flatMap(({ x, z, size, turn }) => {
    const height = (3.4 + rand() * 2.2) * size;
    const limb = (side) => ({
      geo: new ConeGeometry(0.1, 1, 4), x: x + side * 0.4 * size, y: FLOOR_Y + height * 0.7, z, ry: turn, rz: -side * (0.9 + rand() * 0.3),
      sx: size, sy: 1.6 * size, sz: size, gradient: [bark[0], low],
    });
    return [
      { geo: new CylinderGeometry(0.09 * size, 0.3 * size, height, 5), x, y: FLOOR_Y + height / 2, z, gradient: bark },
      limb(1), limb(-1),
    ];
  });
  return { layers: [[mergeParts(parts), { roughness: 1 }]], halos: [] };
}

// Low mossy mounds of a sodden meadow, each with a tuft of pale grass on top, in mist-dimmed green.
function hummockRing(rand, recipe) {
  const [low, high] = farGreen(recipe);
  const moss = mixHex(recipe.secondaryA, BLACK, 0.55);
  const parts = slots(rand, HUMMOCK_COUNT, 17, 27).flatMap(({ x, z, size, turn }) => {
    const mound = {
      geo: jitter(new IcosahedronGeometry(1, 1), 0.14, Math.floor(rand() * SEED_RANGE)),
      x, y: FLOOR_Y + 0.5 * size, z, ry: turn, sx: 2.6 * size, sy: 1.5 * size, sz: 2.2 * size, gradient: [low, mixHex(moss, high, 0.4)],
    };
    const tuft = { geo: new ConeGeometry(0.2, 1, 4), x, y: FLOOR_Y + 1.9 * size, z, sx: size, sy: 1.5 * size, sz: size, gradient: [moss, mixHex(high, WHITE, 0.15)] };
    return [mound, tuft];
  });
  return { layers: [[mergeParts(parts), { roughness: 1 }]], halos: [] };
}

// A bramble wall of the plague matron's mire: a bent bough and two curving thorns on each root, in mist-dimmed bark.
function thornWall(rand, recipe) {
  const [low, high] = farGreen(recipe);
  const bark = [mixHex(recipe.dominant, BLACK, 0.65), mixHex(recipe.secondaryA, high, 0.35)];
  const parts = slots(rand, THORN_COUNT, 17, 26).flatMap(({ x, z, size, turn }) => {
    const height = (2.6 + rand() * 1.8) * size;
    const thorn = (side) => ({
      geo: new ConeGeometry(0.12, 1, 4), x: x + side * 0.55 * size, y: FLOOR_Y + height * 0.55, z, ry: turn, rz: -side * (0.5 + rand() * 0.3),
      sx: size, sy: 2.1 * size, sz: size, gradient: [bark[0], low],
    });
    return [
      { geo: new CylinderGeometry(0.14 * size, 0.36 * size, height, 5), x, y: FLOOR_Y + height / 2, z, rz: vary(rand, 0.25), gradient: bark },
      thorn(1), thorn(-1),
    ];
  });
  return { layers: [[mergeParts(parts), { roughness: 1 }]], halos: [] };
}

const ISLAND_PROFILE = [[0.001, -2.4], [0.5, -1.8], [1.5, -0.9], [2.1, -0.3], [2.2, 0], [1.9, 0.14], [0.001, 0.16]];
const ISLAND_SPIKES = 3;
const ISLAND_GLOW = 5.5;
const GLOW_OPACITY = 0.35;

function islandSet(rand, recipe) {
  const stone = mixHex(recipe.dominant, BLACK, 0.45);
  const hues = crystalHues(recipe);
  const ground = [];
  const spikes = [];
  const halos = [];
  slots(rand, ISLAND_COUNT, 17, 24).forEach(({ x, z, size, turn }, i) => {
    const y = 0.8 + rand() * 2.4;
    ground.push({
      geo: jitter(lathe(ISLAND_PROFILE, 9), 0.16, Math.floor(rand() * SEED_RANGE)),
      x, y, z, ry: turn, sx: size, sy: size, sz: size, gradient: [mixHex(stone, BLACK, 0.4), mixHex(stone, WHITE, 0.2)],
    });
    for (let s = 0; s < ISLAND_SPIKES; s += 1) {
      const heading = rand() * TAU;
      spikes.push({
        geo: new ConeGeometry(0.22, 1, 5), x: x + Math.cos(heading) * size, y: y + 0.45 * size, z: z + Math.sin(heading) * size,
        sx: size, sy: (0.9 + rand() * 0.9) * size, sz: size, color: mixHex(hues[(i + s) % hues.length], WHITE, 0.2),
      });
    }
    halos.push({ hue: hues[i % hues.length], size: ISLAND_GLOW * size, at: [x, y - 0.6 * size, z] });
  });
  return {
    layers: [
      [mergeParts(ground), { roughness: 0.95 }],
      [mergeParts(spikes), { roughness: 0.3, emissive: hues[0], emissiveIntensity: 0.5 }],
    ],
    halos,
  };
}

const SHAPES = { trees: treeLine, peaks: peakRing, pillars: pillarRing, islands: islandSet, snags: snagLine, hummocks: hummockRing, thorns: thornWall };

export function addBackdrop(root, params, _anim, recipe) {
  const build = SHAPES[params.shape];
  if (!build) throw new Error(`unknown backdrop shape: ${params.shape}`);
  const { layers, halos } = cachedBuild(recipe, keyOf('backdrop', params), () => build(propRand('backdrop', params), recipe));
  layers.forEach(([geometry, opts]) => root.add(mergedMesh(geometry, opts)));
  halos.forEach(({ hue, size, at }) => {
    const halo = glowSprite(hue, size);
    halo.material.opacity = GLOW_OPACITY;
    halo.position.set(...at);
    root.add(halo);
  });
}
