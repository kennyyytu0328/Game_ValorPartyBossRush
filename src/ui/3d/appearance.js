// Data-driven look of every boss, minion and chapter map. Adding content means adding rows here.
// A missing record throws: there is deliberately no fallback to another chapter's or boss's look.

const PROJ_DEFAULT = 0xff7043;
const PROJ_SPORE = 0x52ffc8;
const PROJ_FROST = 0x7dd3fc;

const LAVA_EMISSIVE = 1.1;
const LAVA_FLOW = 0.1;
const CALM_EMISSIVE = 0.35;
const CALM_FLOW = 0.18;

const liquid = (kind) => (kind === 'lava'
  ? { kind, emissiveIntensity: LAVA_EMISSIVE, flowSpeed: LAVA_FLOW }
  : { kind, emissiveIntensity: CALM_EMISSIVE, flowSpeed: CALM_FLOW });

const bossRecord = (model, ranged, projColor, liquidKind) => ({
  model, ranged, projColor, liquid: liquid(liquidKind), props: [],
});

export const BOSS_LOOK = {
  'stone-golem': bossRecord('stone-golem', false, PROJ_DEFAULT, 'water'),
  'spore-king': bossRecord('spore-king', true, PROJ_SPORE, 'spore'),
  'goblin-chief': bossRecord('goblin-chief', false, PROJ_DEFAULT, 'lava'),
  'lava-colossus': bossRecord('lava-colossus', false, PROJ_DEFAULT, 'lava'),
  'flame-shaman': bossRecord('flame-shaman', true, PROJ_DEFAULT, 'lava'),
  'magma-dragon': bossRecord('magma-dragon', true, PROJ_DEFAULT, 'lava'),
  'frost-yeti': bossRecord('frost-yeti', false, PROJ_FROST, 'ice'),
  'ice-lich': bossRecord('ice-lich', true, PROJ_FROST, 'ice'),
  'frost-wyrm': bossRecord('frost-wyrm', true, PROJ_FROST, 'ice'),
};

export const MINION_LOOK = {
  goblin: { model: 'goblin', ranged: false, projColor: PROJ_DEFAULT },
  'ember-imp': { model: 'ember-imp', ranged: true, projColor: PROJ_DEFAULT },
  'frost-wisp': { model: 'frost-wisp', ranged: true, projColor: PROJ_FROST },
};

export const CHAPTER_LOOK = {
  1: {
    map: {
      rimColor: 0x5ce6ff,
      groundKey: 'stone-golem',
      rockTexture: 'moss-stone',
      rockColor: 0x9aa8b4,
      crownColor: 0xb8f0c8,
      crownTexture: 'foliage',
      crownEmissive: 0x000000,
      crownEmissiveIntensity: 0,
      particleColor: 0xb8ff94,
    },
  },
  2: {
    map: {
      rimColor: 0xff6b2b,
      groundKey: 'magma-dragon',
      rockTexture: 'magma-rock',
      rockColor: 0xd8c8d0,
      crownColor: 0xff6b2b,
      crownTexture: 'rock',
      crownEmissive: 0xff3b00,
      crownEmissiveIntensity: 0.65,
      particleColor: 0xffa63d,
    },
  },
  3: {
    map: {
      rimColor: 0x7dd3fc,
      groundKey: 'frost-wyrm',
      rockTexture: 'ice-rock',
      rockColor: 0xdbf4ff,
      crownColor: 0x7dd3fc,
      crownTexture: 'rock',
      crownEmissive: 0x38bdf8,
      crownEmissiveIntensity: 0.45,
      particleColor: 0xb8ff94,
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
