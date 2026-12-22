import { addFlowers, addGrass, addStumps, addTrees } from './nature.js';
import { addCrystals, addRuins, addShards } from './stone.js';
import { addMushrooms, addShafts } from './cave.js';
import { addBanners, addBones } from './camp.js';
import { addStalagmites } from './lava.js';
import { addIcicles, addPines } from './frost.js';
import { addCoral, addKelp } from './sea.js';
import { addBogFog, addDeadTrees, addReeds, addSlimePuddles } from './swamp.js';
import { addTrappedJaguar } from './trapped-jaguar.js';
import { addLanterns, addBraziers } from './lights.js';
import { addShipwreck } from './shipwreck.js';
import { addShellThrone } from './shell-throne.js';
import { addWhaleRibs } from './whale-ribs.js';
import { addSunkenBoat } from './sunken-boat.js';
import { addSlimeCauldron } from './slime-cauldron.js';
import { addCocoonTree } from './cocoon-tree.js';
import { addSnowCave } from './snow-cave.js';
import { addFrozenThrone } from './frozen-throne.js';
import { addIceNest } from './ice-nest.js';
import { addStoneCircle } from './stone-circle.js';
import { addHollowLog } from './hollow-log.js';
import { addGoblinThrone } from './goblin-throne.js';
import { addForge } from './forge.js';
import { addTotemAltar } from './totem-altar.js';
import { addDragonNest } from './dragon-nest.js';
import { addGothicTower } from './gothic-tower.js';
import { addBladeField } from './blade-field.js';
import { addVoidPortal } from './void-portal.js';
import { addTempleGate } from './temple-gate.js';
import { addHawkNest } from './hawk-nest.js';
import { addRoseWindow } from './rose-window.js';
import { Group } from '../vendor/three-slim.js';
import { requireRecipe } from '../scene-recipes.js';

// The one big thing behind a boss. A showcase leaves these out: they are built for the battle camera.
const LANDMARKS = {
  shipwreck: addShipwreck,
  shellThrone: addShellThrone,
  whaleRibs: addWhaleRibs,
  sunkenBoat: addSunkenBoat,
  slimeCauldron: addSlimeCauldron,
  cocoonTree: addCocoonTree,
  snowCave: addSnowCave,
  frozenThrone: addFrozenThrone,
  iceNest: addIceNest,
  stoneCircle: addStoneCircle,
  hollowLog: addHollowLog,
  goblinThrone: addGoblinThrone,
  forge: addForge,
  totemAltar: addTotemAltar,
  dragonNest: addDragonNest,
  gothicTower: addGothicTower,
  bladeField: addBladeField,
  voidPortal: addVoidPortal,
  templeGate: addTempleGate,
  hawkNest: addHawkNest,
  roseWindow: addRoseWindow,
};

export const LANDMARK_KINDS = Object.freeze(Object.keys(LANDMARKS));

const BUILDERS = {
  ...LANDMARKS,
  trees: addTrees,
  grass: addGrass,
  flowers: addFlowers,
  stumps: addStumps,
  ruins: addRuins,
  crystals: addCrystals,
  shards: addShards,
  mushrooms: addMushrooms,
  shafts: addShafts,
  banners: addBanners,
  bones: addBones,
  lanterns: addLanterns,
  braziers: addBraziers,
  stalagmites: addStalagmites,
  icicles: addIcicles,
  pines: addPines,
  coral: addCoral,
  kelp: addKelp,
  deadTrees: addDeadTrees,
  reeds: addReeds,
  bogFog: addBogFog,
  slimePuddles: addSlimePuddles,
  trappedJaguar: addTrappedJaguar,
};

function liftedInto(root, lift) {
  const group = new Group();
  group.position.y = lift;
  root.add(group);
  return group;
}

// Prop kinds usable in BOSS_LOOK[*].props; each takes (root, params, anim, recipe). anim is
// { crystals, flames, floaters, tickers }. A row's `lift` raises or sinks the whole prop. Every colour comes from the scene recipe, so each builder refuses to run without one.
export const PROP_BUILDERS = Object.fromEntries(
  Object.entries(BUILDERS).map(([kind, build]) => [
    kind,
    (root, params, anim, recipe) => build(params.lift ? liftedInto(root, params.lift) : root, params, anim, requireRecipe(recipe, kind)),
  ]),
);
