import { addFlowers, addGrass, addStumps, addTrees } from './nature.js';
import { addCrystals, addRocks, addRuins, addShards } from './stone.js';
import { addMushrooms, addShafts } from './cave.js';
import { addBanners, addBones } from './camp.js';
import { addStalagmites } from './lava.js';
import { addIcicles, addPines } from './frost.js';
import { addBackdrop } from './backdrop.js';
import { addLanterns, addBraziers } from './lights.js';

// Prop kinds usable in BOSS_LOOK[*].props; each takes (root, params, anim, recipe).
// anim is { crystals, flames, floaters }; recipe is the scene recipe, or undefined for a legacy arena.
export const PROP_BUILDERS = {
  rocks: addRocks,
  trees: addTrees,
  grass: addGrass,
  flowers: addFlowers,
  stumps: addStumps,
  ruins: addRuins,
  crystals: addCrystals,
  shards: addShards,
  backdrop: addBackdrop,
  mushrooms: addMushrooms,
  shafts: addShafts,
  banners: addBanners,
  bones: addBones,
  lanterns: addLanterns,
  braziers: addBraziers,
  stalagmites: addStalagmites,
  icicles: addIcicles,
  pines: addPines,
};
