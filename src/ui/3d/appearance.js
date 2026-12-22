// Data-driven look of every boss, minion and chapter map. Adding content means adding rows here.
// A missing record throws: there is deliberately no fallback to another chapter's or boss's look.
import { LICH_LAKE, WYRM_LAKE, YETI_LAKE, iceMapProps, lichProps, wyrmProps, yetiProps } from './appearance-ch3.js';
import { CAMP_CLEARING, GOLEM_CLEARING, SPORE_CLEARING, forestMapProps, goblinProps, golemProps, sporeProps } from './appearance-ch1.js';
import { COLOSSUS_LAKE, DRAGON_LAKE, SHAMAN_LAKE, colossusProps, dragonProps, lavaMapProps, shamanProps } from './appearance-ch2.js';
import {
  ASSASSIN_RUIN, GARGOYLE_RUIN, MAGE_RUIN, assassinProps, gargoyleProps, voidMageProps, voidMapProps,
} from './appearance-ch4.js';
import { ANGEL_TERRACE, HAWK_TERRACE, WARDEN_TERRACE, angelProps, hawkProps, templeMapProps, wardenProps } from './appearance-ch5.js';
import {
  CRAB_SEABED, LEVIATHAN_SEABED, SIREN_SEABED, crabProps, leviathanProps, seaMapProps, sirenProps,
} from './appearance-ch6.js';
import {
  CROCODILE_DECK, MATRON_DECK, SLIME_DECK, crocodileProps, matronProps, mireMapProps, slimeProps,
} from './appearance-ch7.js';

const PROJ_DEFAULT = 0xff7043;
const PROJ_SPORE = 0x52ffc8;
const PROJ_FROST = 0x7dd3fc;
const PROJ_VOID = 0xd946ef;
const PROJ_SKY = 0xffe28a;
const PROJ_SEA = 0x7ee8fa;

// Placement rules every prop spot obeys: nothing closer to the arena centre than PROP_KEEP_OUT, and nothing
// in front of the party (z > FRONT_LINE) unless it stands at least FRONT_SIDE_MIN to the side. The camera
// looks from the hero side towards the boss, so a tall prop in that strip would hide a stand position.
export const PROP_KEEP_OUT = 6.0;

// `terrain` is the place round the painted ground: its shape, its water and its far scenery (terrain/).
const bossRecord = (model, ranged, projColor, props, terrain) => ({ model, ranged, projColor, props, terrain });

export const BOSS_LOOK = {
  'stone-golem': bossRecord('stone-golem', false, PROJ_DEFAULT, golemProps(), GOLEM_CLEARING),
  'spore-king': bossRecord('spore-king', true, PROJ_SPORE, sporeProps(), SPORE_CLEARING),
  'goblin-chief': bossRecord('goblin-chief', false, PROJ_DEFAULT, goblinProps(), CAMP_CLEARING),
  'lava-colossus': bossRecord('lava-colossus', false, PROJ_DEFAULT, colossusProps(), COLOSSUS_LAKE),
  'flame-shaman': bossRecord('flame-shaman', true, PROJ_DEFAULT, shamanProps(), SHAMAN_LAKE),
  'magma-dragon': bossRecord('magma-dragon', true, PROJ_DEFAULT, dragonProps(), DRAGON_LAKE),
  'frost-yeti': bossRecord('frost-yeti', false, PROJ_FROST, yetiProps(), YETI_LAKE),
  'ice-lich': bossRecord('ice-lich', true, PROJ_FROST, lichProps(), LICH_LAKE),
  'frost-wyrm': bossRecord('frost-wyrm', true, PROJ_FROST, wyrmProps(), WYRM_LAKE),
  'abyss-gargoyle': bossRecord('abyss-gargoyle', false, PROJ_VOID, gargoyleProps(), GARGOYLE_RUIN),
  'abyss-assassin': bossRecord('abyss-assassin', false, PROJ_VOID, assassinProps(), ASSASSIN_RUIN),
  'void-mage': bossRecord('void-mage', true, PROJ_VOID, voidMageProps(), MAGE_RUIN),
  'temple-warden': bossRecord('temple-warden', false, PROJ_DEFAULT, wardenProps(), WARDEN_TERRACE),
  'storm-hawk-knight': bossRecord('storm-hawk-knight', false, PROJ_DEFAULT, hawkProps(), HAWK_TERRACE),
  'fallen-angel': bossRecord('fallen-angel', true, PROJ_SKY, angelProps(), ANGEL_TERRACE),
  'coral-crab': bossRecord('coral-crab', false, PROJ_DEFAULT, crabProps(), CRAB_SEABED),
  'abyss-siren': bossRecord('abyss-siren', true, PROJ_SEA, sirenProps(), SIREN_SEABED),
  'abyss-leviathan': bossRecord('abyss-leviathan', false, PROJ_DEFAULT, leviathanProps(), LEVIATHAN_SEABED),
  'bog-crocodile': bossRecord('bog-crocodile', false, PROJ_DEFAULT, crocodileProps(), CROCODILE_DECK),
  'sticky-slime': bossRecord('sticky-slime', false, PROJ_DEFAULT, slimeProps(), SLIME_DECK),
  'plague-matron': bossRecord('plague-matron', false, PROJ_DEFAULT, matronProps(), MATRON_DECK),
};

export const MINION_LOOK = {
  goblin: { model: 'goblin', ranged: false, projColor: PROJ_DEFAULT },
  'ember-imp': { model: 'ember-imp', ranged: true, projColor: PROJ_DEFAULT },
  'frost-wisp': { model: 'frost-wisp', ranged: true, projColor: PROJ_FROST },
  'storm-hawk': { model: 'storm-hawk', ranged: false, projColor: PROJ_DEFAULT },
  'piranha-swarm': { model: 'piranha-swarm', ranged: false, projColor: PROJ_DEFAULT },
  'leech-swarm': { model: 'leech-swarm', ranged: false, projColor: PROJ_DEFAULT },
};

// Chapter maps: three pedestals at x -6.2, 0 and 6.2 on the ground of one scene (`recipe` names it: its recipe, painted
// ground, liquid and lights), with scenery behind and beside them. `props` has the BOSS_LOOK format; spots stay at least
// 3.6 from every pedestal and out of the front strip. Each map names
// the motif of its painted sky; battles paint no sky.
export const CHAPTER_LOOK = {
  1: {
    map: {
      recipe: 'stone-golem',
      skyMotif: 'canopy',
      particleColor: 0xb8ff94,
      props: forestMapProps(),
    },
  },
  2: {
    map: {
      recipe: 'lava-colossus',
      skyMotif: 'ash',
      particleColor: 0xffa63d,
      props: lavaMapProps(),
    },
  },
  3: {
    map: {
      recipe: 'ice-lich',
      skyMotif: 'aurora',
      particleColor: 0xb8ff94,
      props: iceMapProps(),
    },
  },
  4: {
    map: {
      recipe: 'void-mage',
      skyMotif: 'nebula',
      particleColor: 0xe879f9,
      props: voidMapProps(),
    },
  },
  5: {
    map: {
      recipe: 'fallen-angel',
      skyMotif: 'cloud-sea',
      particleColor: 0xfff2c0,
      props: templeMapProps(),
    },
  },
  6: {
    map: {
      recipe: 'abyss-leviathan',
      skyMotif: 'deep-water',
      particleColor: 0xbff6ff,
      props: seaMapProps(),
    },
  },
  7: {
    map: {
      recipe: 'bog-crocodile',
      skyMotif: 'miasma',
      particleColor: 0xc8ff6a,
      props: mireMapProps(),
    },
  },
};

function lookup(table, kind, id) {
  const record = table[id];
  if (!record) throw new Error(`missing appearance: ${kind} ${id}`);
  return record;
}

export const bossLook = (bossId) => lookup(BOSS_LOOK, 'boss', bossId);
export const minionLook = (minionId) => lookup(MINION_LOOK, 'minion', minionId);
export const chapterLook = (chapterId) => lookup(CHAPTER_LOOK, 'chapter', chapterId);
