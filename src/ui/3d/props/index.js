import { buildStylizedTree, buildGiantMushroom } from './nature.js';
import { buildRockCluster, buildWarBanner } from './stone.js';
import { addLanterns, addBraziers } from './lights.js';

// Prop kinds usable in BOSS_LOOK[*].props; each takes (root, params, anim).
export const PROP_BUILDERS = {
  rocks: (root, { spots, color, accent, texture }) => {
    for (const [x, z, s] of spots) root.add(buildRockCluster(x, z, s, color, accent, texture));
  },
  trees: (root, { spots }) => {
    for (const [x, z, s] of spots) root.add(buildStylizedTree(x, z, s));
  },
  mushrooms: (root, { spots }) => {
    for (const [x, z, s, cap, glow] of spots) root.add(buildGiantMushroom(x, z, s, cap, glow));
  },
  banners: (root, { spots }) => {
    for (const [x, z, rot] of spots) root.add(buildWarBanner(x, z, rot));
  },
  lanterns: addLanterns,
  braziers: addBraziers,
};
