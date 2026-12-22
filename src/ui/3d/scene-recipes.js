// Per-scene colour recipes (spec 5.1): four role colours plus everything that derives from them.
// Pure data, no WebGL. Sky, lights, ground and props all read their colours from here.
// skyMotif is optional (battle-only recipes omit it); when present it names a key of SKY_MOTIFS (textures/sky.js).
// key.position is optional too: [x, y, z] of the key light, for a scene that wants another angle than the default.

const freezeKey = (key) => Object.freeze({ ...key, ...(key.position ? { position: Object.freeze([...key.position]) } : {}) });

// Optional `phase<N>` lighting overrides (see phaseLightingOverrides in lighting.js): each part is frozen too.
const PHASE_KEY = /^phase\d+$/;
const freezeLightOverrides = (overrides) => Object.freeze(Object.fromEntries(
  Object.entries(overrides).map(([part, value]) => [part, Object.freeze({ ...value })]),
));

const freezePhases = (recipe) => Object.fromEntries(
  Object.keys(recipe).filter((key) => PHASE_KEY.test(key)).map((key) => [key, freezeLightOverrides(recipe[key])]),
);

const freezeRecipe = (recipe) => Object.freeze({
  ...recipe,
  key: freezeKey(recipe.key),
  fill: Object.freeze(recipe.fill),
  rim: Object.freeze(recipe.rim),
  ...freezePhases(recipe),
});

export const SCENE_RECIPES = Object.freeze({
  // Sunlit meadow: grass green, sandstone flagstones, blue stream, cyan crystal light, purple and coral flowers.
  'stone-golem': freezeRecipe({
    tone: 'bright',
    dominant: 0x5fa83a,
    secondaryA: 0xd9b27a,
    secondaryB: 0x3fd6e0,
    accent: 0xff6b57,
    skyTop: 0x4a9be0,
    skyHorizon: 0xcfe9f5,
    key: { color: 0xfff0c8, intensity: 1.8 },
    fill: { sky: 0x9cc8ff, ground: 0x6b8a3a, intensity: 1.05 },
    rim: { color: 0x3fd6e0, intensity: 0.9 },
    fogDensity: 0.012,
    particleColor: 0xb36ae0,
    liquidColor: 0x3a8fd9,
    ringColor: 0xffe9a8,
  }),
  // Spore cave: a mossy floor lit from a hole in the roof (a steep cool key and light shafts), violet stone, teal
  // glow, pink caps. Mid brightness: daylight comes in, but the cave stays dim at the edges.
  'spore-king': freezeRecipe({
    tone: 'mid',
    dominant: 0x569646,
    secondaryA: 0x8a64d8,
    secondaryB: 0x2fe0b0,
    accent: 0xff5a8a,
    skyTop: 0x1f3a44,
    skyHorizon: 0x4a7a68,
    key: { color: 0xcfe6ff, intensity: 2.4, position: [2, 22, 3] },
    fill: { sky: 0xb890f0, ground: 0x3f6a3a, intensity: 1.4 },
    rim: { color: 0x2fe0b0, intensity: 1.2 },
    fogDensity: 0.02,
    particleColor: 0xd6f26a,
    liquidColor: 0x2bbf9a,
    ringColor: 0xffe6a0,
  }),
  // Goblin camp: dry grass trodden to earth, tan rocks and wood, amber fire, a blue war-paint accent.
  'goblin-chief': freezeRecipe({
    tone: 'bright',
    dominant: 0x75a93a,
    secondaryA: 0xb46f45,
    secondaryB: 0xff9a2e,
    accent: 0x3f7be8,
    skyTop: 0x5aa0e0,
    skyHorizon: 0xe6dcc0,
    key: { color: 0xffe2b0, intensity: 1.9 },
    fill: { sky: 0x9cc8ff, ground: 0x7a6a3a, intensity: 1.05 },
    rim: { color: 0xff9a2e, intensity: 0.8 },
    fogDensity: 0.014,
    particleColor: 0xffd27a,
    liquidColor: 0x5a9a7a,
    ringColor: 0xfff0c0,
  }),
  // Chapter 2: three lava fields on cool blue-grey basalt. The dominant is basalt (a neutral: chroma under 0.03, hue
  // on the blue side, told apart by luminance), secondaryA a mineral (veins,
  // crystals, braziers' iron), secondaryB the lava itself, the accent a spark of contrast. Each scene leans on a
  // different secondary: basalt with dull teal veins, bright teal crystal, and gold.
  'lava-colossus': freezeRecipe({
    tone: 'dark',
    dominant: 0x474e58,
    secondaryA: 0x2e9a94,
    secondaryB: 0xff4010,
    accent: 0xffc43d,
    skyTop: 0x0c0f18,
    skyHorizon: 0x2c3342,
    key: { color: 0xffb070, intensity: 2.2 },
    fill: { sky: 0x7a8cff, ground: 0x3a2a4a, intensity: 2.8 },
    rim: { color: 0xff6a1a, intensity: 1.3 },
    fogDensity: 0.022,
    particleColor: 0xffa040,
    liquidColor: 0xff5a14,
    ringColor: 0xffb347,
  }),
  'flame-shaman': freezeRecipe({
    tone: 'dark',
    dominant: 0x4b535e,
    secondaryA: 0x2fe0b0,
    secondaryB: 0xffb020,
    accent: 0xff4a6a,
    skyTop: 0x0c101c,
    skyHorizon: 0x2c323e,
    key: { color: 0xffc890, intensity: 2.2 },
    fill: { sky: 0x7a9cff, ground: 0x2a3050, intensity: 2.8 },
    rim: { color: 0x2fe0b0, intensity: 1.3 },
    fogDensity: 0.022,
    particleColor: 0xffc060,
    liquidColor: 0xff7a14,
    ringColor: 0xffd070,
  }),
  'magma-dragon': freezeRecipe({
    tone: 'dark',
    dominant: 0x49515c,
    secondaryA: 0xe0a830,
    secondaryB: 0xff3a14,
    accent: 0x38c8e8,
    skyTop: 0x0e0f18,
    skyHorizon: 0x2e3242,
    key: { color: 0xffa86a, intensity: 2.4 },
    fill: { sky: 0x8a80ff, ground: 0x3a2a4a, intensity: 2.8 },
    rim: { color: 0xffc030, intensity: 1.3 },
    fogDensity: 0.022,
    particleColor: 0xffb040,
    liquidColor: 0xff4010,
    ringColor: 0xffd452,
  }),
  // Chapter 3: three snow fields (tone bright). The dominant is snow, a neutral near-white; secondaryA blue ice
  // (cool), secondaryB warm rock, the accent dark pine. Each scene leans on another ice hue and another rock: sky
  // blue over ochre, cyan over rust, indigo over tawny. The ring is a deep colour so it reads on snow.
  'frost-yeti': freezeRecipe({
    tone: 'bright',
    dominant: 0xeef4f8,
    secondaryA: 0x7fb8e0,
    secondaryB: 0x9a6a48,
    accent: 0x1f6b4f,
    skyTop: 0x5f9fd8,
    skyHorizon: 0xd6e8f4,
    key: { color: 0xfff4e0, intensity: 1.3 },
    fill: { sky: 0x9cc8ff, ground: 0x6f86a0, intensity: 0.95 },
    rim: { color: 0x7fd0ff, intensity: 0.7 },
    fogDensity: 0.012,
    particleColor: 0xffffff,
    liquidColor: 0x7fc8f0,
    ringColor: 0x2f7fc8,
  }),
  'ice-lich': freezeRecipe({
    tone: 'bright',
    dominant: 0xe8f0f8,
    secondaryA: 0x5fd8d0,
    secondaryB: 0x9a5a48,
    accent: 0x1c6a52,
    skyTop: 0x5a8ccc,
    skyHorizon: 0xcfe4f4,
    key: { color: 0xffe8d0, intensity: 1.3 },
    fill: { sky: 0xa8c0ff, ground: 0x6a8098, intensity: 0.95 },
    rim: { color: 0x5fe0e0, intensity: 0.7 },
    fogDensity: 0.014,
    particleColor: 0xe0f8ff,
    liquidColor: 0x5fd0d8,
    ringColor: 0x1f9aa8,
  }),
  'frost-wyrm': freezeRecipe({
    tone: 'bright',
    dominant: 0xf0f4fa,
    secondaryA: 0x8890f4,
    secondaryB: 0xb08850,
    accent: 0x1e6a38,
    skyTop: 0x6a88d8,
    skyHorizon: 0xdae6f6,
    key: { color: 0xfff0d0, intensity: 1.35 },
    fill: { sky: 0xa0b4ff, ground: 0x7488a8, intensity: 0.95 },
    rim: { color: 0x9ab0ff, intensity: 0.7 },
    fogDensity: 0.012,
    particleColor: 0xf0f4ff,
    liquidColor: 0x88a0f0,
    ringColor: 0x4a5fd0,
  }),
  // Chapter 4: three dark purple voids sharing a violet dominant. Each leans on other secondaries: the gargoyle's
  // bastion burns ember orange over teal stone-light, the assassin's alley cuts crimson against cold cyan with a
  // poison-green accent, the mage's nebula (below) pairs blue with gold. Fog stays dark and near the dominant.
  'abyss-gargoyle': freezeRecipe({
    tone: 'dark',
    dominant: 0x42335c,
    secondaryA: 0x2fc8b0,
    secondaryB: 0xff7a30,
    accent: 0xe03a7a,
    skyTop: 0x0e0a24,
    skyHorizon: 0x241c3a,
    key: { color: 0xffc08a, intensity: 2.4 },
    fill: { sky: 0x8a7cff, ground: 0x241c3c, intensity: 2.4 },
    rim: { color: 0xff7a30, intensity: 1.0 },
    fogDensity: 0.028,
    particleColor: 0xffa860,
    liquidColor: 0x2fc8b0,
    ringColor: 0xff9a50,
  }),
  'abyss-assassin': freezeRecipe({
    tone: 'dark',
    dominant: 0x4a3566,
    secondaryA: 0xc8284a,
    secondaryB: 0x3ad0f0,
    accent: 0x9aee4a,
    skyTop: 0x0a0820,
    skyHorizon: 0x20183a,
    key: { color: 0xffc8b4, intensity: 2.2 },
    fill: { sky: 0x7a86ff, ground: 0x221a3a, intensity: 2.4 },
    rim: { color: 0x3ad0f0, intensity: 1.1 },
    fogDensity: 0.03,
    particleColor: 0xb0f070,
    liquidColor: 0x3ad0f0,
    ringColor: 0x5ae0ff,
  }),
  // Dark purple void: cyan-blue nebula and starlight, gold runes, coral-pink accent.
  'void-mage': freezeRecipe({
    tone: 'dark',
    dominant: 0x6a2fb0,
    secondaryA: 0x2f8fd0,
    secondaryB: 0xf2b640,
    accent: 0xff6f8e,
    skyTop: 0x120a2e,
    skyHorizon: 0x3a1f66,
    key: { color: 0xffd58a, intensity: 3.0 },
    fill: { sky: 0x8a7cff, ground: 0x3a1f66, intensity: 2.8 },
    rim: { color: 0xf2b640, intensity: 1.0 },
    fogDensity: 0.03,
    particleColor: 0x7fd4ff,
    liquidColor: 0x2f8fd0,
    ringColor: 0xf2b640,
  }),
  // Chapter 5: three sky temples (tone bright) on one warm-white marble dominant, gold light and open sky. Each scene
  // leans on other secondaries: the warden's court pairs sand stone and gold with a sky-blue accent, the hawk's gallery
  // umber stone and amber with storm blue, the angel's choir rose clay and bright gold with violet. The ring is a deep gold so it reads on pale marble. The angel's scene
  // darkens towards violet when she falls (phase2).
  'temple-warden': freezeRecipe({
    tone: 'bright',
    dominant: 0xe9e2d2,
    secondaryA: 0xcfae6c,
    secondaryB: 0xe3b341,
    accent: 0x2f7fd0,
    skyTop: 0x6ab0ee,
    skyHorizon: 0xf6e8c8,
    key: { color: 0xfff0cf, intensity: 1.5 },
    fill: { sky: 0xbcd8ff, ground: 0x9a8a68, intensity: 0.95 },
    rim: { color: 0xffd870, intensity: 0.8 },
    fogDensity: 0.01,
    particleColor: 0xfff2c0,
    liquidColor: 0xdbe6f4,
    ringColor: 0xa8741a,
  }),
  'storm-hawk-knight': freezeRecipe({
    tone: 'bright',
    dominant: 0xdcd8cc,
    secondaryA: 0xb89560,
    secondaryB: 0xd98a2b,
    accent: 0x3358b8,
    skyTop: 0x5a8ed0,
    skyHorizon: 0xe0e6ee,
    key: { color: 0xfff2d8, intensity: 1.4 },
    fill: { sky: 0xa8c4f0, ground: 0x8a8070, intensity: 0.95 },
    rim: { color: 0xffc060, intensity: 0.75 },
    fogDensity: 0.012,
    particleColor: 0xeaf4ff,
    liquidColor: 0xc2d2e8,
    ringColor: 0x8a5a14,
  }),
  'fallen-angel': freezeRecipe({
    tone: 'bright',
    dominant: 0xf0e6d8,
    secondaryA: 0xd0a8a0,
    secondaryB: 0xffcf50,
    accent: 0x7a5ad8,
    skyTop: 0x7a9ee0,
    skyHorizon: 0xfaecd0,
    key: { color: 0xfff4d6, intensity: 1.6 },
    fill: { sky: 0xc4d0ff, ground: 0xa09078, intensity: 1.0 },
    rim: { color: 0xffe28a, intensity: 0.9 },
    fogDensity: 0.01,
    particleColor: 0xffefb0,
    liquidColor: 0xe6e0f6,
    ringColor: 0x9a6c10,
    phase2: {
      key: { color: 0xb59cff, intensity: 0.85 },
      fill: { sky: 0x7058b8, ground: 0x2c1c4c, intensity: 0.55 },
      rim: { color: 0xc060ff, intensity: 1.5 },
    },
  }),
  // Chapter 6: three sunken ruins (tone dark) on one deep teal dominant, lit by pale light from the surface. Coral pink is
  // the warm colour in every scene and the glowing jellyfish blue only an accent. Each scene leans on other secondaries:
  // the crab's reef pairs rose coral stone with jelly blue, the siren's grotto pink stone with aqua and a violet accent,
  // the leviathan's trench old gold stone with a cold blue and a coral-red accent. The ring is a bright coral so it
  // reads on dark silt.
  'coral-crab': freezeRecipe({
    tone: 'dark',
    dominant: 0x1f6f78,
    secondaryA: 0xe29a8c,
    secondaryB: 0x4fd8ff,
    accent: 0xff6b86,
    skyTop: 0x041c22,
    skyHorizon: 0x0e4a54,
    key: { color: 0xe2f8ee, intensity: 2.2 },
    fill: { sky: 0x6aa0ff, ground: 0x12383e, intensity: 2.2 },
    rim: { color: 0xff7f96, intensity: 1.0 },
    fogDensity: 0.024,
    particleColor: 0xbff6ff,
    liquidColor: 0x1f9fb4,
    ringColor: 0xff8fa0,
  }),
  'abyss-siren': freezeRecipe({
    tone: 'dark',
    dominant: 0x1c6670,
    secondaryA: 0xf29aaa,
    secondaryB: 0x38e0c8,
    accent: 0xa070ff,
    skyTop: 0x05181f,
    skyHorizon: 0x0d4450,
    key: { color: 0xd8f6ec, intensity: 2.2 },
    fill: { sky: 0x8a78ff, ground: 0x143a40, intensity: 2.2 },
    rim: { color: 0xff8aa8, intensity: 1.0 },
    fogDensity: 0.026,
    particleColor: 0xd8ffff,
    liquidColor: 0x2aa0a8,
    ringColor: 0xffa0b4,
  }),
  'abyss-leviathan': freezeRecipe({
    tone: 'dark',
    dominant: 0x15535f,
    secondaryA: 0xd4a373,
    secondaryB: 0x6ab8ff,
    accent: 0xff6a5a,
    skyTop: 0x020e16,
    skyHorizon: 0x0a3646,
    key: { color: 0xcdeaff, intensity: 2.3 },
    fill: { sky: 0xa890ff, ground: 0x0e2c3a, intensity: 2.2 },
    rim: { color: 0x6ab8ff, intensity: 1.1 },
    fogDensity: 0.03,
    particleColor: 0xa8e8ff,
    liquidColor: 0x1a6aa0,
    ringColor: 0xff8a7a,
    // Rage (phase 2): the trench turns red — a coral-red key, darker fill and a hot rim.
    phase2: {
      key: { color: 0xff7a5a, intensity: 1.7 },
      fill: { sky: 0x8a3050, ground: 0x2a0e18, intensity: 1.6 },
      rim: { color: 0xff4a3a, intensity: 1.6 },
    },
  }),
  // Chapter 7: the poison mire (tone dark) on one murky olive-brown mud dominant under a low green-black sky. Moss green
  // is the stone and bark colour, the cold teal of standing water the cool secondary, and toxic lime is only an accent
  // (spores, venom, glints). The ring is a pale lime so it reads on dark mud. Slices 2 and 3 add their scenes below.
  'bog-crocodile': freezeRecipe({
    tone: 'dark',
    dominant: 0x7a6838,
    secondaryA: 0x5c8a56,
    secondaryB: 0x3a8c84,
    accent: 0x86f02e,
    skyTop: 0x0e1408,
    skyHorizon: 0x46602e,
    key: { color: 0xf2e2a4, intensity: 2.3 },
    fill: { sky: 0x6a9a96, ground: 0x2e3a20, intensity: 2.0 },
    rim: { color: 0x9be82a, intensity: 0.9 },
    fogDensity: 0.024,
    particleColor: 0xc8ff6a,
    liquidColor: 0x5c8426,
    ringColor: 0xc8e65a,
  }),
  // 7-2, another spot in the same mire: the same palette family, but greener and wetter. Slime and moss on a cooler
  // olive mud under a teal-green sky, with a mint key so the glassy slime catches the light.
  'sticky-slime': freezeRecipe({
    tone: 'dark',
    dominant: 0x726a3a,
    secondaryA: 0x4e8a5c,
    secondaryB: 0x3aa6a0,
    accent: 0x7aee3a,
    skyTop: 0x0a1812,
    skyHorizon: 0x356a4c,
    key: { color: 0xeeeab4, intensity: 2.3 },
    fill: { sky: 0x6aa8a0, ground: 0x2a3e28, intensity: 2.0 },
    rim: { color: 0x7fe8b0, intensity: 1.0 },
    fogDensity: 0.024,
    particleColor: 0xb8ffa8,
    liquidColor: 0x3f8a4c,
    ringColor: 0x9ef0c0,
  }),
  // 7-3, the rotten heart of the mire: the sickest scene of the chapter. A fouler, yellower olive mud under a bruised
  // green-black sky, with a pale bile-yellow key and a poisonous lime rim; moss turns grey-green and the water cold.
  'plague-matron': freezeRecipe({
    tone: 'dark',
    dominant: 0x76602f,
    secondaryA: 0x588c5a,
    secondaryB: 0x3c7c6c,
    accent: 0x92f02a,
    skyTop: 0x0c1208,
    skyHorizon: 0x5c6428,
    key: { color: 0xf6e69a, intensity: 2.3 },
    fill: { sky: 0x7a9a78, ground: 0x34381e, intensity: 1.9 },
    rim: { color: 0xb4f03a, intensity: 1.1 },
    fogDensity: 0.025,
    particleColor: 0xd8ff7a,
    liquidColor: 0x788a22,
    ringColor: 0xd8e84a,
  }),
  // Title, roster, party stage and turntable backdrop: arcane indigo with teal and amber glints, a nebula and stars.
  hub: freezeRecipe({
    tone: 'dark',
    dominant: 0x4a44b0,
    secondaryA: 0x30c0a0,
    secondaryB: 0xf0a830,
    accent: 0xff5fa0,
    skyTop: 0x0d0a24,
    skyHorizon: 0x2a2060,
    skyMotif: 'nebula',
    key: { color: 0xffc880, intensity: 0.9 },
    fill: { sky: 0x6070ff, ground: 0x1c1844, intensity: 0.6 },
    rim: { color: 0xf0a830, intensity: 0.8 },
    fogDensity: 0.02,
    particleColor: 0xc9d4ff,
    liquidColor: 0x30c0a0,
    ringColor: 0xf0a830,
  }),
});

// The four role colours a prop or liquid row may name instead of a hex value.
export const ROLE_NAMES = Object.freeze(['dominant', 'secondaryA', 'secondaryB', 'accent']);

export function roleColour(recipe, role) {
  if (!ROLE_NAMES.includes(role)) throw new Error(`missing appearance: colour role ${role}`);
  return recipe[role];
}

// The one guard for code that needs a recipe: every arena prop and cached build takes its colours from it.
export function requireRecipe(recipe, what) {
  if (!recipe) throw new Error(`missing appearance: ${what} need a scene recipe`);
  return recipe;
}

export function sceneRecipe(id) {
  const recipe = SCENE_RECIPES[id];
  if (!recipe) throw new Error(`missing appearance: scene ${id}`);
  return recipe;
}
