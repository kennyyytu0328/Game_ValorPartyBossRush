// Props of the sunken ruins (chapter 6): branching coral and swaying kelp. Colours come from the scene recipe (coral
// from the role the row names, kelp from the dominant teal warmed towards the light colour), the shapes from the spots,
// so no two scenes grow the same reef. Merged and cached like every other prop.
import { ConeGeometry, IcosahedronGeometry } from '../vendor/three-slim.js';
import { jitter, tube } from '../model-kit.js';
import { mixHex } from '../palette.js';
import { roleColour } from '../scene-recipes.js';
import { BLACK, SEED_RANGE, TAU, WHITE } from '../constants.js';
import { cachedBuild, keyOf } from './geometry-cache.js';
import { mergedMesh, mergeParts, propRand, vary } from '../merge.js';

// ---------------------------------------------------------------- coral

const BRANCHES = 6;
const BRANCH_HEIGHT = 1.7;
const BRANCH_RADIUS = 0.17;
const BRANCH_SIDES = 6;
const BRANCH_LEAN = 0.5;
const BRANCH_JITTER = 0.05;
const TIP_RADIUS = 0.17;
const FORKS = 2;
const FORK_SCALE = 0.55;
const LUMP_RADIUS = 0.62;
const LUMP_HEIGHT = 0.34;
const ROOT_DARKEN = 0.3;
const TIP_LIGHTEN = 0.28;

// One branch: a tapered cone leaning outwards with a rounded tip, plus short forks off its upper half.
function branchParts(rand, centre, scale, colours) {
  const [x, z] = centre;
  const heading = rand() * TAU;
  const lean = (0.15 + rand() * BRANCH_LEAN) * (rand() < 0.5 ? 1 : -1);
  const height = BRANCH_HEIGHT * scale * (0.55 + rand() * 0.6);
  const radius = BRANCH_RADIUS * scale;
  const gradient = [colours.root, colours.tip];
  const [rx, rz] = [Math.sin(heading) * lean, -Math.cos(heading) * lean];
  const half = (height / 2) * Math.cos(rx) * Math.cos(rz);
  const main = {
    geo: jitter(new ConeGeometry(1, 1, BRANCH_SIDES, 2), BRANCH_JITTER, Math.floor(rand() * SEED_RANGE)),
    x, y: half, z, sx: radius, sy: height, sz: radius, rx, rz, gradient,
  };
  // The cone's apex: its centre plus half its length along the tilted axis.
  const tip = {
    geo: new IcosahedronGeometry(1, 0), x: x - Math.sin(rz) * (height / 2), y: half * 2, z: z + Math.sin(rx) * Math.cos(rz) * (height / 2),
    sx: TIP_RADIUS * scale, sy: TIP_RADIUS * scale, sz: TIP_RADIUS * scale, color: colours.tip,
  };
  const forks = Array.from({ length: FORKS }, (_, i) => {
    const turn = heading + (i === 0 ? 1 : -1) * (0.8 + rand() * 0.6);
    const forkHeight = height * FORK_SCALE;
    return {
      geo: new ConeGeometry(1, 1, BRANCH_SIDES, 1),
      x: x + Math.cos(turn) * radius * 3, y: height * 0.55 + forkHeight / 2 * 0.8, z: z + Math.sin(turn) * radius * 3,
      sx: radius * 0.6, sy: forkHeight, sz: radius * 0.6, rx: Math.sin(turn) * 0.5, rz: -Math.cos(turn) * 0.5, gradient,
    };
  });
  return [main, tip, ...forks];
}

function coralParts(rand, spot, colours) {
  const [x, z, scale] = spot;
  const lump = {
    geo: jitter(new IcosahedronGeometry(1, 1), 0.08, Math.floor(rand() * SEED_RANGE)),
    x, y: 0, z, sx: LUMP_RADIUS * scale, sy: LUMP_HEIGHT * scale, sz: LUMP_RADIUS * scale, color: colours.root,
  };
  const branches = Array.from({ length: BRANCHES }, (_, i) => {
    const heading = (i / BRANCHES) * TAU + vary(rand, 0.4);
    const reach = (0.12 + rand() * 0.3) * scale;
    return branchParts(rand, [x + Math.cos(heading) * reach, z + Math.sin(heading) * reach], scale, colours);
  });
  return [lump, ...branches.flat()];
}

export function addCoral(root, params, _anim, recipe) {
  const base = roleColour(recipe, params.color);
  const colours = { root: mixHex(base, BLACK, ROOT_DARKEN), tip: mixHex(base, WHITE, TIP_LIGHTEN) };
  const geometry = cachedBuild(recipe, keyOf('coral', params), () => {
    const rand = propRand('coral', params);
    return mergeParts(params.spots.flatMap((spot) => coralParts(rand, spot, colours)));
  });
  root.add(mergedMesh(geometry, { cast: true, roughness: 0.6 }));
}

// ---------------------------------------------------------------- kelp

const STRANDS = 5;
const STRAND_HEIGHT = 3.2;
const STRAND_RADIUS = 0.07;
const STRAND_SPREAD = 0.5;
const STRAND_SWAY = 0.45;
const STRAND_POINTS = 5;
const STRAND_TUBULAR = 10;
const STRAND_RADIAL = 4;
const KELP_ROOT_DARKEN = 0.35;
const KELP_LIGHT_MIX = 0.3;
const KELP_TIP_MIX = 0.25;

// A strand rises in a lazy S: each point sways sideways a little more than the one below.
function strandParts(rand, [x, z, scale], colours) {
  const heading = rand() * TAU;
  const height = STRAND_HEIGHT * scale * (0.6 + rand() * 0.6);
  const sway = (rand() < 0.5 ? -1 : 1) * STRAND_SWAY * scale;
  const points = Array.from({ length: STRAND_POINTS }, (_, i) => {
    const t = i / (STRAND_POINTS - 1);
    const offset = Math.sin(t * Math.PI * 1.4) * sway;
    return [Math.cos(heading) * offset, t * height, Math.sin(heading) * offset];
  });
  return {
    geo: tube(points, STRAND_RADIUS * scale, { tubular: STRAND_TUBULAR, radial: STRAND_RADIAL, endScale: 0.3 }),
    x, z, gradient: [colours.root, colours.tip],
  };
}

export function addKelp(root, params, _anim, recipe) {
  const green = mixHex(recipe.dominant, recipe.secondaryB, KELP_LIGHT_MIX);
  const colours = { root: mixHex(green, BLACK, KELP_ROOT_DARKEN), tip: mixHex(green, WHITE, KELP_TIP_MIX) };
  const geometry = cachedBuild(recipe, keyOf('kelp', params), () => {
    const rand = propRand('kelp', params);
    const parts = params.spots.flatMap(([x, z, scale]) => Array.from({ length: STRANDS }, (_, i) => {
      const heading = (i / STRANDS) * TAU + vary(rand, 0.5);
      const reach = rand() * STRAND_SPREAD * scale;
      return strandParts(rand, [x + Math.cos(heading) * reach, z + Math.sin(heading) * reach, scale], colours);
    }));
    return mergeParts(parts);
  });
  root.add(mergedMesh(geometry, { roughness: 0.7 }));
}
