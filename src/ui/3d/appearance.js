// Data-driven look of every boss, minion and chapter map. Adding content means adding rows here.
// A missing record throws: there is deliberately no fallback to another chapter's or boss's look.

const PROJ_DEFAULT = 0xff7043;
const PROJ_SPORE = 0x52ffc8;
const PROJ_FROST = 0x7dd3fc;
const PROJ_VOID = 0xd946ef;

const VOID_ROCK = 0x9a88b8;
const VOID_ROCK_GLOW = 0xa21caf;
const VOID_ORCHID = 0xd946ef;
// Fresh arrays per call so no two bosses share a mutable spot list.
const voidLanternSpots = () => [[-6.0, -3.8], [6.0, -3.8], [-6.8, 3.0], [6.8, 3.0], [-4.2, -7.2], [4.2, -7.2]];
const VOID_LANTERNS_SMALL = 4;
const VOID_LANTERNS_BIG = 6;

const LAVA_EMISSIVE = 1.1;
const LAVA_FLOW = 0.1;
const CALM_EMISSIVE = 0.35;
const CALM_FLOW = 0.18;
const VOID_EMISSIVE = 0.7;
const VOID_FLOW = 0.08;

const LIQUID_FEEL = {
  lava: { emissiveIntensity: LAVA_EMISSIVE, flowSpeed: LAVA_FLOW },
  void: { emissiveIntensity: VOID_EMISSIVE, flowSpeed: VOID_FLOW },
};
const CALM_FEEL = { emissiveIntensity: CALM_EMISSIVE, flowSpeed: CALM_FLOW };

const liquid = (kind) => ({ kind, ...(LIQUID_FEEL[kind] ?? CALM_FEEL) });

// Each factory returns fresh arrays so no two bosses share a mutable spot list.
const volcanicRockSpots = () => [
  [-9.0, -5.5, 1.7], [-5.2, -9.0, 1.9], [5.4, -8.8, 1.9], [9.2, -5.0, 1.65],
  [-9.8, 1.4, 1.45], [9.8, 1.6, 1.45], [0, -10.2, 2.1],
];

const forestProps = () => [
  {
    kind: 'rocks',
    spots: [
      [-8.5, -5.5, 1.35], [-6.8, -7.8, 1.1], [7.8, -4.2, 1.2], [9.2, 0.8, 1.15],
      [-9.5, 1.5, 1.25], [8.5, 4.8, 0.95], [-8.2, 5.2, 0.9],
    ],
    color: 0x6b7b85,
    accent: 0x3f8f4e,
  },
  {
    kind: 'trees',
    spots: [
      [-9.8, -7.2, 1.2], [-4.8, -9.2, 1.35], [4.5, -9.0, 1.25], [10.2, -5.8, 1.15],
      [-10.8, -1.5, 1.1], [10.5, 2.5, 1.0],
    ],
  },
  { kind: 'lanterns', spots: [[-6.5, -3.5], [6.5, -3.5], [-6.8, 3.6], [6.8, 3.6]], color: 0x4de6ff },
];

const caveProps = () => [
  {
    kind: 'mushrooms',
    spots: [
      [-8.2, -5.8, 1.5, 0x7b3fe4, 0x52ffc8], [-5.2, -8.5, 1.8, 0x5a2ec2, 0x8dff70],
      [5.5, -8.2, 1.7, 0x8f3fe4, 0x42e6ff], [8.5, -4.5, 1.4, 0x6b32c9, 0x52ffc8],
      [-9.2, 1.5, 1.3, 0x7b3fe4, 0x52ffc8], [9.2, 2.2, 1.25, 0x5a2ec2, 0x8dff70],
      [-7.2, 5.0, 1.0, 0x8f3fe4, 0x42e6ff], [7.5, 5.2, 1.0, 0x6b32c9, 0x52ffc8],
    ],
  },
  {
    kind: 'rocks',
    spots: [[-7.2, -2.5, 1.0], [7.5, -1.5, 1.1], [0, -9.5, 1.6]],
    color: 0x3b3161,
    accent: 0x2fd6a0,
  },
  { kind: 'lanterns', spots: [[-6.2, -4.0], [6.2, -4.0]], color: 0x52ffc8 },
];

const goblinProps = () => [
  {
    kind: 'rocks',
    spots: [
      [-8.8, -5.2, 1.5], [-5.5, -8.8, 1.7], [5.8, -8.6, 1.6], [8.8, -4.6, 1.4],
      [-9.5, 1.5, 1.3], [9.5, 1.8, 1.3],
    ],
    color: 0x6e4a35,
    accent: 0x4a2f22,
  },
  { kind: 'banners', spots: [[-6.8, -5.8, 0.5], [6.8, -5.8, -0.5], [-7.8, 0.2, 1.1], [7.8, 0.2, -1.1]] },
  { kind: 'braziers', spots: [[-5.8, -3.4], [5.8, -3.4], [-6.6, 3.2], [6.6, 3.2]] },
];

const volcanicProps = (accent, withLanterns) => [
  { kind: 'rocks', spots: volcanicRockSpots(), color: 0xd8d0d8, accent, texture: 'magma-rock' },
  { kind: 'braziers', spots: [[-6.0, -3.8], [6.0, -3.8], [-6.8, 3.0], [6.8, 3.0]] },
  ...(withLanterns
    ? [{ kind: 'lanterns', spots: [[-7.6, -1.0], [7.6, -1.0], [-4.2, -7.2], [4.2, -7.2]], color: accent }]
    : []),
];

const frostProps = (accent) => [
  { kind: 'rocks', spots: volcanicRockSpots(), color: 0xdbf4ff, accent, texture: 'ice-rock' },
  {
    kind: 'lanterns',
    spots: [[-6.0, -3.8], [6.0, -3.8], [-6.8, 3.0], [6.8, 3.0], [-4.2, -7.2], [4.2, -7.2]],
    color: accent,
  },
];

const voidProps = (lanternCount) => [
  { kind: 'rocks', spots: volcanicRockSpots(), color: VOID_ROCK, accent: VOID_ROCK_GLOW, texture: 'stone' },
  { kind: 'lanterns', spots: voidLanternSpots().slice(0, lanternCount), color: VOID_ORCHID },
];

const bossRecord = (model, ranged, projColor, liquidKind, props) => ({
  model, ranged, projColor, liquid: liquid(liquidKind), props,
});

const GLOW_EMBER = 0xff5a1f;
const GLOW_AMBER = 0xffb733;
const ICE_AURORA = 0x5eead4;
const ICE_SKY = 0x38bdf8;

export const BOSS_LOOK = {
  'stone-golem': bossRecord('stone-golem', false, PROJ_DEFAULT, 'water', forestProps()),
  'spore-king': bossRecord('spore-king', true, PROJ_SPORE, 'spore', caveProps()),
  'goblin-chief': bossRecord('goblin-chief', false, PROJ_DEFAULT, 'lava', goblinProps()),
  'lava-colossus': bossRecord('lava-colossus', false, PROJ_DEFAULT, 'lava', volcanicProps(GLOW_EMBER, false)),
  'flame-shaman': bossRecord('flame-shaman', true, PROJ_DEFAULT, 'lava', volcanicProps(GLOW_AMBER, true)),
  'magma-dragon': bossRecord('magma-dragon', true, PROJ_DEFAULT, 'lava', volcanicProps(GLOW_EMBER, true)),
  'frost-yeti': bossRecord('frost-yeti', false, PROJ_FROST, 'ice', frostProps(ICE_SKY)),
  'ice-lich': bossRecord('ice-lich', true, PROJ_FROST, 'ice', frostProps(ICE_SKY)),
  'frost-wyrm': bossRecord('frost-wyrm', true, PROJ_FROST, 'ice', frostProps(ICE_AURORA)),
  'abyss-gargoyle': bossRecord('abyss-gargoyle', false, PROJ_VOID, 'void', voidProps(VOID_LANTERNS_SMALL)),
  'abyss-assassin': bossRecord('abyss-assassin', false, PROJ_VOID, 'void', voidProps(VOID_LANTERNS_SMALL)),
  'void-mage': bossRecord('void-mage', true, PROJ_VOID, 'void', voidProps(VOID_LANTERNS_BIG)),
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
  4: {
    map: {
      rimColor: 0xd946ef,
      groundKey: 'void-mage',
      rockTexture: 'stone',
      rockColor: 0x2a2038,
      crownColor: 0xc026d3,
      crownTexture: 'rock',
      crownEmissive: 0xa21caf,
      crownEmissiveIntensity: 0.55,
      particleColor: 0xe879f9,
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
