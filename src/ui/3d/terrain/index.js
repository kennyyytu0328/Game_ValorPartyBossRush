// Terrain registry. A boss whose look names a terrain stands in a place with its own shape: the terrain replaces the
// flat outer floor, the liquid and the backdrop ring. The fighting circle (ARENA_CLEAR_RADIUS) always stays flat.
import { requireRecipe } from '../scene-recipes.js';
import { buildBoardwalk } from './boardwalk.js';
import { buildIceLake } from './ice-lake.js';
import { buildLavaLake } from './lava-lake.js';
import { buildSeabed } from './seabed.js';
import { buildTerrace } from './terrace.js';
import { buildVoidRuin } from './void-ruin.js';

const BUILDERS = Object.freeze({ seabed: buildSeabed, boardwalk: buildBoardwalk, terrace: buildTerrace, iceLake: buildIceLake, voidRuin: buildVoidRuin, lavaLake: buildLavaLake });

export const TERRAIN_KINDS = Object.freeze(Object.keys(BUILDERS));

// Builds the terrain into `root`; anything that moves pushes a (t) => void onto anim.tickers.
export function buildTerrain(root, terrain, recipe, anim) {
  const build = BUILDERS[terrain.kind];
  if (!build) throw new Error(`missing appearance: terrain ${terrain.kind}`);
  build(root, terrain, requireRecipe(recipe, terrain.kind), anim);
}
