import { buildGiantMushroom, addFlowers, addGrass, addStumps, addTrees } from './nature.js';
import { addCrystals, addRocks, addRuins, addShards, buildWarBanner } from './stone.js';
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
  mushrooms: (root, { spots }) => {
    for (const [x, z, s, cap, glow] of spots) root.add(buildGiantMushroom(x, z, s, cap, glow));
  },
  banners: (root, { spots }) => {
    for (const [x, z, rot] of spots) root.add(buildWarBanner(x, z, rot));
  },
  lanterns: addLanterns,
  braziers: addBraziers,
};
