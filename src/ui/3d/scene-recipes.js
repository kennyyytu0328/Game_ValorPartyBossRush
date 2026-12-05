// Per-scene colour recipes (spec 5.1): four role colours plus everything that derives from them.
// Pure data, no WebGL. Sky, lights, ground and props all read their colours from here.
// skyMotif is optional (battle-only recipes omit it); when present it names a key of SKY_MOTIFS (textures/sky.js).

const freezeRecipe = (recipe) => Object.freeze({
  ...recipe,
  key: Object.freeze(recipe.key),
  fill: Object.freeze(recipe.fill),
  rim: Object.freeze(recipe.rim),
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
  // Title and roster backdrop: arcane indigo with teal and amber glints.
  hub: freezeRecipe({
    tone: 'dark',
    dominant: 0x4a44b0,
    secondaryA: 0x30c0a0,
    secondaryB: 0xf0a830,
    accent: 0xff5fa0,
    skyTop: 0x0d0a24,
    skyHorizon: 0x2a2060,
    skyMotif: 'stars',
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

export function sceneRecipe(id) {
  const recipe = SCENE_RECIPES[id];
  if (!recipe) throw new Error(`missing appearance: scene ${id}`);
  return recipe;
}
