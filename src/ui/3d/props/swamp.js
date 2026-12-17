// Props of the poison mire (chapter 7): dead trees, reeds and low drifting poison fog. Colours come from the scene recipe
// (bark from the mud and moss roles, reeds from the moss, fog from the moss and water), the shapes from the spots, so
// no two scenes grow the same mire. The trees and reeds are merged and cached like every other prop; the fog is a few
// soft glow sprites that breathe and drift a little in stepProps.
import { ConeGeometry, CylinderGeometry, Group, SphereGeometry } from '../vendor/three-slim.js';
import { glowSprite, jitter, tube } from '../model-kit.js';
import { mixHex } from '../palette.js';
import { BLACK, SEED_RANGE, TAU, WHITE } from '../constants.js';
import { cachedBuild, keyOf } from './geometry-cache.js';
import { mergedMesh, mergeParts, propRand, vary } from '../merge.js';

// ---------------------------------------------------------------- dead trees

const TRUNK_HEIGHT = 3.6;
const TRUNK_RADIUS = 0.3;
const TRUNK_POINTS = 4;
const TRUNK_LEAN = 0.5;
const BRANCHES = 4;
const BRANCH_LENGTH = 1.5;
const BRANCH_RADIUS = 0.1;
const TREE_TUBULAR = 8;
const TREE_RADIAL = 5;
const BARK_DARKEN = 0.45;
const BARK_PALE = 0.22;
const ROOT_FLARE = 0.5;

// A crooked trunk: points climb with a sideways wobble, and branches fork off its upper half at a steep outward angle.
function deadTreeParts(rand, [x, z, scale], colours) {
  const heading = rand() * TAU;
  const lean = vary(rand, TRUNK_LEAN) * scale;
  const height = TRUNK_HEIGHT * scale * (0.75 + rand() * 0.5);
  const points = Array.from({ length: TRUNK_POINTS }, (_, i) => {
    const t = i / (TRUNK_POINTS - 1);
    const sway = Math.sin(t * Math.PI * 1.3) * lean;
    return [Math.cos(heading) * sway, t * height, Math.sin(heading) * sway];
  });
  const gradient = [colours.root, colours.tip];
  const trunk = { geo: tube(points, TRUNK_RADIUS * scale, { tubular: TREE_TUBULAR, radial: TREE_RADIAL, endScale: 0.3 }), x, z, gradient };
  const flare = { geo: new ConeGeometry(TRUNK_RADIUS * scale * (1 + ROOT_FLARE), height * 0.14, TREE_RADIAL), x, y: height * 0.07, z, color: colours.root };
  const branches = Array.from({ length: BRANCHES }, (_, i) => {
    const t = 0.45 + (i / BRANCHES) * 0.5;
    const turn = heading + (i * TAU) / BRANCHES + vary(rand, 0.5);
    const [bx, by, bz] = points[Math.min(TRUNK_POINTS - 1, Math.floor(t * (TRUNK_POINTS - 1)))];
    const length = BRANCH_LENGTH * scale * (0.6 + rand() * 0.6);
    const tip = [bx + Math.cos(turn) * length, by + length * (0.5 + rand() * 0.4), bz + Math.sin(turn) * length];
    return { geo: tube([[bx, by, bz], [(bx + tip[0]) / 2, (by + tip[1]) / 2 + 0.15 * scale, (bz + tip[2]) / 2], tip], BRANCH_RADIUS * scale, { tubular: 6, radial: 4, endScale: 0.2 }), x, z, gradient };
  });
  return [trunk, flare, ...branches];
}

export function addDeadTrees(root, params, _anim, recipe) {
  const bark = mixHex(recipe.dominant, BLACK, BARK_DARKEN);
  const colours = { root: bark, tip: mixHex(mixHex(recipe.secondaryA, recipe.dominant, 0.5), WHITE, BARK_PALE) };
  const geometry = cachedBuild(recipe, keyOf('deadTrees', params), () => {
    const rand = propRand('deadTrees', params);
    return mergeParts(params.spots.flatMap((spot) => deadTreeParts(rand, spot, colours)));
  });
  root.add(mergedMesh(geometry, { cast: true, roughness: 0.95 }));
}

// ---------------------------------------------------------------- reeds

const STALKS = 9;
const STALK_HEIGHT = 2.2;
const STALK_RADIUS = 0.045;
const STALK_SPREAD = 0.55;
const STALK_LEAN = 0.22;
const STALK_SIDES = 4;
const HEAD_EVERY = 3;
const HEAD_LENGTH = 0.4;
const HEAD_RADIUS = 0.085;
const REED_ROOT_DARKEN = 0.4;
const REED_TIP_MIX = 0.3;

function stalkParts(rand, [x, z, scale], colours, index) {
  const heading = rand() * TAU;
  const reach = rand() * STALK_SPREAD * scale;
  const height = STALK_HEIGHT * scale * (0.6 + rand() * 0.6);
  const lean = vary(rand, STALK_LEAN);
  const [sx, sz] = [x + Math.cos(heading) * reach, z + Math.sin(heading) * reach];
  const stalk = {
    geo: jitter(new ConeGeometry(STALK_RADIUS * scale, height, STALK_SIDES, 1), 0.01, Math.floor(rand() * SEED_RANGE)),
    x: sx, y: height / 2, z: sz, rx: lean, rz: vary(rand, STALK_LEAN), gradient: [colours.root, colours.tip],
  };
  if (index % HEAD_EVERY !== 0) return [stalk];
  const head = {
    geo: new ConeGeometry(HEAD_RADIUS * scale, HEAD_LENGTH * scale, STALK_SIDES + 2, 1),
    x: sx - Math.sin(stalk.rz) * (height / 2), y: height * 0.97, z: sz + Math.sin(lean) * (height / 2), color: colours.head,
  };
  return [stalk, head];
}

export function addReeds(root, params, _anim, recipe) {
  const green = mixHex(recipe.secondaryA, recipe.dominant, 0.35);
  const colours = { root: mixHex(green, BLACK, REED_ROOT_DARKEN), tip: mixHex(green, WHITE, REED_TIP_MIX), head: mixHex(recipe.dominant, BLACK, 0.3) };
  const geometry = cachedBuild(recipe, keyOf('reeds', params), () => {
    const rand = propRand('reeds', params);
    return mergeParts(params.spots.flatMap((spot) => Array.from({ length: STALKS }, (_, i) => stalkParts(rand, spot, colours, i)).flat()));
  });
  root.add(mergedMesh(geometry, { roughness: 0.8 }));
}

// ---------------------------------------------------------------- poison fog

const FOG_SIZE = { width: 6.5, height: 2.1 };
const FOG_HEIGHT = 0.55;
const FOG_OPACITY = 0.2;
const FOG_BOB = 0.08;
const FOG_DRIFT = 0.9;
const FOG_TINT = 0.35;

// Wisps of low mist at the spots, each a flat glow sprite tinted sickly green; one group bobs and sways as a whole.
export function addBogFog(root, params, anim, recipe) {
  const tint = mixHex(mixHex(recipe.secondaryA, recipe.secondaryB, FOG_TINT), WHITE, 0.15);
  const mist = new Group();
  params.spots.forEach(([x, z, scale = 1]) => {
    const wisp = glowSprite(tint, FOG_SIZE.width * scale);
    wisp.scale.set(FOG_SIZE.width * scale, FOG_SIZE.height * scale, 1);
    wisp.material.opacity = FOG_OPACITY;
    wisp.position.set(x, FOG_HEIGHT * scale, z);
    mist.add(wisp);
  });
  root.add(mist);
  anim.floaters.push({ object: mist, baseY: 0, phase: params.spots.length, bob: FOG_BOB, drift: FOG_DRIFT });
}

// ---------------------------------------------------------------- slime puddles

const PUDDLE_DISCS = 3;
const PUDDLE_RADIUS = 1.1;
const PUDDLE_HEIGHT = 0.07;
const PUDDLE_SIDES = 12;
const PUDDLE_SPREAD = 0.9;
const PUDDLE_BUBBLE = 0.13;
const PUDDLE_TINT = 0.45;
const PUDDLE_GLOW = 0.3;

// Overlapping flat discs of glassy goo with a bubble on top, lying on the mud; they glow a little so they read in the dark.
function puddleParts([x, z, scale], rand, colours) {
  const discs = Array.from({ length: PUDDLE_DISCS }, (_, i) => {
    const reach = i === 0 ? 0 : PUDDLE_SPREAD * scale;
    const heading = rand() * TAU;
    const radius = PUDDLE_RADIUS * scale * (i === 0 ? 1 : 0.55 + rand() * 0.3);
    return {
      geo: jitter(new CylinderGeometry(radius, radius, PUDDLE_HEIGHT, PUDDLE_SIDES), 0.05, Math.floor(rand() * SEED_RANGE)),
      x: x + Math.cos(heading) * reach, y: PUDDLE_HEIGHT / 2 + i * 0.01, z: z + Math.sin(heading) * reach, sz: 0.8 + rand() * 0.3,
      gradient: [colours.edge, colours.top],
    };
  });
  const bubble = { geo: new SphereGeometry(PUDDLE_BUBBLE * scale, 7, 5), x: x + vary(rand, 0.4), y: PUDDLE_BUBBLE * scale * 0.4, z: z + vary(rand, 0.4), sy: 0.6, color: colours.top };
  return [...discs, bubble];
}

export function addSlimePuddles(root, params, _anim, recipe) {
  const goo = mixHex(mixHex(recipe.secondaryA, recipe.accent, PUDDLE_TINT), BLACK, 0.1);
  const colours = { edge: mixHex(goo, BLACK, 0.35), top: mixHex(goo, WHITE, 0.25) };
  const geometry = cachedBuild(recipe, keyOf('slimePuddles', params), () => {
    const rand = propRand('slimePuddles', params);
    return mergeParts(params.spots.flatMap((spot) => puddleParts(spot, rand, colours)));
  });
  root.add(mergedMesh(geometry, { roughness: 0.15, emissive: goo, emissiveIntensity: PUDDLE_GLOW }));
}
