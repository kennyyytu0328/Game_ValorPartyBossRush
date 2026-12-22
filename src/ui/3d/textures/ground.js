import { cached, makeCanvas, finishTexture } from './core.js';
import { sceneRecipe } from '../scene-recipes.js';
import { BOSS_LOOK } from '../appearance.js';
import { ARENA_CLEAR_RADIUS, GROUND_PAINTERS, paintGround, paintGroundBump } from './ground/index.js';

export { ARENA_CLEAR_RADIUS, GROUND_PAINTERS };

const GROUND_SIZE = 1024;
const BUMP_SIZE = 512;

// Every row holds only { seed, slabSeed, layout }: every colour comes from the scene recipe. `seed` drives the
// painter's scatter, `slabSeed` the flagstone shapes; a scene sharing a layout with another gets its own pair.
export const GROUND_THEMES = {
  'stone-golem': { seed: 101, slabSeed: 4101, layout: 'meadow' },
  'spore-king': { seed: 202, slabSeed: 4202, layout: 'cave' },
  'goblin-chief': { seed: 303, slabSeed: 4303, layout: 'camp' },
  'lava-colossus': { seed: 404, slabSeed: 4404, layout: 'basalt' },
  'flame-shaman': { seed: 505, slabSeed: 4505, layout: 'basalt' },
  'magma-dragon': { seed: 606, slabSeed: 4606, layout: 'basalt' },
  'frost-yeti': { seed: 707, slabSeed: 4707, layout: 'snow' },
  'ice-lich': { seed: 808, slabSeed: 4808, layout: 'snow' },
  'frost-wyrm': { seed: 909, slabSeed: 4909, layout: 'snow' },
  'abyss-gargoyle': { seed: 1010, slabSeed: 4010, layout: 'void' },
  'abyss-assassin': { seed: 1111, slabSeed: 4111, layout: 'void' },
  'void-mage': { seed: 1212, slabSeed: 4212, layout: 'void' },
  'temple-warden': { seed: 1313, slabSeed: 4313, layout: 'temple' },
  'storm-hawk-knight': { seed: 1414, slabSeed: 4414, layout: 'temple' },
  'fallen-angel': { seed: 1515, slabSeed: 4515, layout: 'temple' },
  'coral-crab': { seed: 1616, slabSeed: 4616, layout: 'seabed' },
  'abyss-siren': { seed: 1717, slabSeed: 4717, layout: 'seabed' },
  'abyss-leviathan': { seed: 1818, slabSeed: 4818, layout: 'seabed' },
  'bog-crocodile': { seed: 1919, slabSeed: 4919, layout: 'boardwalk' },
  'sticky-slime': { seed: 2020, slabSeed: 5020, layout: 'boardwalk' },
  'plague-matron': { seed: 2121, slabSeed: 5121, layout: 'boardwalk' },
};

function groundTheme(id) {
  const theme = GROUND_THEMES[id];
  if (!theme) throw new Error(`missing appearance: ground theme ${id}`);
  return theme;
}

export const groundLayout = (id) => groundTheme(id).layout;

// What a painter receives for scene `id`: { recipe, seed, slabSeed, liquid, props }. The recipe resolves on first
// read, so the bump path never needs one.
function groundScene(id) {
  const row = groundTheme(id);
  return {
    seed: row.seed,
    slabSeed: row.slabSeed,
    liquid: BOSS_LOOK[id]?.liquid ?? null,
    props: BOSS_LOOK[id]?.props ?? [],
    get recipe() {
      return sceneRecipe(id);
    },
  };
}

// 1024x1024 Hand-painted stylized arena ground texture
export function createArenaGroundTexture(bossId) {
  return cached(`ground:${bossId}`, () => {
    const scene = groundScene(bossId);
    const { canvas, ctx } = makeCanvas(GROUND_SIZE);
    paintGround(groundTheme(bossId).layout, ctx, GROUND_SIZE, scene);
    return finishTexture(canvas);
  });
}

// Matching 512x512 greyscale bump map: slab tops raised, gaps lowered, following the scene's stones. Cached per
// scene id.
export function createArenaBumpTexture(bossId) {
  const layout = groundLayout(bossId);
  return cached(`ground-bump:${bossId}`, () => {
    const { canvas, ctx } = makeCanvas(BUMP_SIZE);
    paintGroundBump(layout, ctx, BUMP_SIZE, groundScene(bossId));
    return finishTexture(canvas, { color: false });
  });
}
