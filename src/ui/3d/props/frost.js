// Props of the frost fields (chapter 3): clusters of blue ice spires and snow-laden pines. The colour comes from
// the scene recipe role the row names (the snow is always the recipe's dominant); the shapes come from the spots,
// so no two scenes grow the same trees.
import { ConeGeometry, IcosahedronGeometry } from '../vendor/three-slim.js';
import { jitter, lathe } from '../model-kit.js';
import { mixHex } from '../palette.js';
import { roleColour } from '../scene-recipes.js';
import { BLACK, SEED_RANGE, TAU, WHITE } from '../constants.js';
import { cachedBuild, keyOf } from './geometry-cache.js';
import { mergedMesh, mergeParts, propRand, vary } from '../merge.js';

// ---------------------------------------------------------------- icicles

const SPIRES_PER_CLUSTER = 6;
const SPIRE_RADIUS = 0.24;
const SPIRE_SIDES = 6;
const SPIRE_SEGMENTS = 2;
const SPIRE_JITTER = 0.06;
const TALL_SPIRE = 2.4;
const SHORT_SPIRE = 0.8;
const SPIRE_SPREAD = 0.5;
const SPIRE_LEAN = 0.22;
const ICE_ROOT_MIX = 0.25;
const ICE_TIP_MIX = 0.7;
const SHADE_RANGE = 0.12;
const DRIFT_RADIUS = 0.9;
const DRIFT_HEIGHT = 0.2;
const DRIFT_DARKEN = 0.15;

// One cluster: a snow drift at the foot, a tall central spire and shorter ones round it, leaning outwards.
function clusterParts(rand, [x, z, scale], ice, snow) {
  const spires = Array.from({ length: SPIRES_PER_CLUSTER }, (_, i) => {
    const centre = i === 0;
    const heading = (i / SPIRES_PER_CLUSTER) * TAU + vary(rand, 0.5);
    const reach = centre ? 0 : (0.3 + rand() * SPIRE_SPREAD) * scale;
    const height = (centre ? TALL_SPIRE : SHORT_SPIRE + rand() * (TALL_SPIRE - SHORT_SPIRE) * 0.6) * scale;
    const radius = SPIRE_RADIUS * scale * (centre ? 1.2 : 0.7 + rand() * 0.3);
    const root = mixHex(ice, rand() < 0.5 ? WHITE : BLACK, rand() * SHADE_RANGE);
    return {
      geo: jitter(new ConeGeometry(1, 1, SPIRE_SIDES, SPIRE_SEGMENTS), SPIRE_JITTER, Math.floor(rand() * SEED_RANGE)),
      x: x + Math.cos(heading) * reach, y: height / 2, z: z + Math.sin(heading) * reach,
      sx: radius, sy: height, sz: radius,
      rx: centre ? 0 : Math.sin(heading) * SPIRE_LEAN, rz: centre ? 0 : -Math.cos(heading) * SPIRE_LEAN,
      ry: rand() * TAU,
      gradient: [mixHex(root, WHITE, ICE_ROOT_MIX), mixHex(root, WHITE, ICE_TIP_MIX)],
    };
  });
  const drift = {
    geo: new IcosahedronGeometry(1, 1), x, y: 0, z, sx: DRIFT_RADIUS * scale, sy: DRIFT_HEIGHT * scale, sz: DRIFT_RADIUS * scale, ry: rand() * TAU, color: snow,
  };
  return [drift, ...spires];
}

export function addIcicles(root, params, _anim, recipe) {
  if (!recipe) throw new Error('missing appearance: icicles need a scene recipe');
  const ice = roleColour(recipe, params.color);
  const snow = mixHex(recipe.dominant, BLACK, DRIFT_DARKEN);
  const geometry = cachedBuild(recipe, keyOf('icicles', params), () => {
    const rand = propRand('icicles', params);
    return mergeParts(params.spots.flatMap((spot) => clusterParts(rand, spot, ice, snow)));
  });
  root.add(mergedMesh(geometry, { cast: true, roughness: 0.3, metalness: 0.1 }));
}

// ---------------------------------------------------------------- pines

const TRUNK_PROFILE = [[0.2, 0], [0.14, 0.3], [0.12, 1.1]];
const TRUNK_SIDES = 6;
const TRUNK_DARKEN = 0.6;
const TIERS = 4;
const TIER_BASE = 0.7;
const TIER_STEP = 0.62;
const TIER_RADIUS = 1.15;
const TIER_SHRINK = 0.2;
const TIER_HEIGHT = 1.25;
const TIER_HEIGHT_SHRINK = 0.1;
const CONE_SIDES = 7;
const CONE_JITTER = 0.05;
const SNOW_START = 0.5;
const SNOW_BULGE = 1.1;
const NEEDLE_SHADE = 0.2;
const SNOW_DARKEN = 0.08;

function tierParts(rand, [x, z, scale], tier, needles, snow) {
  const radius = (TIER_RADIUS - TIER_SHRINK * tier) * scale;
  const height = (TIER_HEIGHT - TIER_HEIGHT_SHRINK * tier) * scale;
  const base = (TIER_BASE + TIER_STEP * tier) * scale;
  const turn = rand() * TAU;
  const snowHeight = height * (1 - SNOW_START);
  return [
    {
      geo: jitter(new ConeGeometry(1, 1, CONE_SIDES, 1, true), CONE_JITTER, Math.floor(rand() * SEED_RANGE)),
      x, y: base + height / 2, z, ry: turn, sx: radius, sy: height, sz: radius,
      gradient: [mixHex(needles, BLACK, NEEDLE_SHADE), needles],
    },
    {
      geo: new ConeGeometry(1, 1, CONE_SIDES, 1, true),
      x, y: base + height - snowHeight / 2, z, ry: turn,
      sx: radius * (1 - SNOW_START) * SNOW_BULGE, sy: snowHeight, sz: radius * (1 - SNOW_START) * SNOW_BULGE, color: snow,
    },
  ];
}

function pineParts(rand, spot, colours) {
  const [x, z, scale] = spot;
  const trunk = {
    geo: lathe(TRUNK_PROFILE.map(([r, y]) => [r * scale, y * scale]), TRUNK_SIDES), x, z, color: colours.bark,
  };
  return [trunk, ...Array.from({ length: TIERS }, (_, tier) => tierParts(rand, spot, tier, colours.needles, colours.snow)).flat()];
}

export function addPines(root, params, _anim, recipe) {
  if (!recipe) throw new Error('missing appearance: pines need a scene recipe');
  const colours = {
    needles: roleColour(recipe, params.color),
    snow: mixHex(recipe.dominant, BLACK, SNOW_DARKEN),
    bark: mixHex(recipe.secondaryB, BLACK, TRUNK_DARKEN),
  };
  const geometry = cachedBuild(recipe, keyOf('pines', params), () => {
    const rand = propRand('pines', params);
    return mergeParts(params.spots.flatMap((spot) => pineParts(rand, spot, colours)));
  });
  root.add(mergedMesh(geometry, { cast: true, roughness: 0.9 }));
}
