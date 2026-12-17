import { buildStoneGolem, buildSporeKing, buildGoblinChief } from './ch1.js';
import { buildLavaColossus, buildFlameShaman, buildMagmaDragon } from './ch2.js';
import { buildFrostYeti, buildIceLich, buildFrostWyrm } from './ch3.js';
import { CH4_BUILDERS } from './ch4.js';
import { CH5_BUILDERS } from './ch5.js';
import { CH6_BUILDERS } from './ch6.js';
import { CH7_BUILDERS } from './ch7.js';
import { buildGoblinMinion, buildEmberImp, buildFrostWisp, buildStormHawk } from './minions.js';
import { buildLeechSwarm, buildPiranhaSwarm } from './swarm.js';

export const ENEMY_BUILDERS = {
  'stone-golem': buildStoneGolem,
  'spore-king': buildSporeKing,
  'goblin-chief': buildGoblinChief,
  'lava-colossus': buildLavaColossus,
  'flame-shaman': buildFlameShaman,
  'magma-dragon': buildMagmaDragon,
  'frost-yeti': buildFrostYeti,
  'ice-lich': buildIceLich,
  'frost-wyrm': buildFrostWyrm,
  ...CH4_BUILDERS,
  ...CH5_BUILDERS,
  ...CH6_BUILDERS,
  ...CH7_BUILDERS,
  goblin: buildGoblinMinion,
  'ember-imp': buildEmberImp,
  'frost-wisp': buildFrostWisp,
  'storm-hawk': buildStormHawk,
  'piranha-swarm': buildPiranhaSwarm,
  'leech-swarm': buildLeechSwarm,
};
