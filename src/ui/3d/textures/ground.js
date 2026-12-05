import { cached, makeCanvas, seededRand, finishTexture } from './core.js';
import { sceneRecipe } from '../scene-recipes.js';
import { BOSS_LOOK } from '../appearance.js';
import { drawArcaneRunes, drawCarvedFlagstoneRing } from './ground/brushes.js';
import { ARENA_CLEAR_RADIUS, GROUND_PAINTERS, paintGround, paintGroundBump } from './ground/index.js';

export { ARENA_CLEAR_RADIUS, GROUND_PAINTERS };

const GROUND_SIZE = 1024;
const BUMP_SIZE = 512;
const CLASSIC_LAYOUT = 'classic';

// Rows of recipe scenes (layout other than 'classic') hold only { seed, slabSeed, layout }: every colour comes
// from the scene recipe. `seed` drives the painter's scatter, `slabSeed` the flagstone shapes; a scene sharing a
// layout with another gets its own pair. Legacy rows keep their own colours until their recipe exists.
export const GROUND_THEMES = {
  'stone-golem': { seed: 101, slabSeed: 4101, layout: 'meadow' },
  'spore-king': {
    seed: 202,
    layout: 'classic',
    baseTop: '#352c63',
    baseMid: '#231c47',
    baseOuter: '#120e29',
    pathColor: '#56478c',
    pathEdge: '#362a61',
    slabLight: '#6b5da8',
    slabMid: '#483b7a',
    slabDark: '#231a45',
    speckA: '#49e6b8',
    speckB: '#9e5cf6',
    flowerA: '#52ffc8',
    flowerB: '#c084fc',
    runeColor: '#5cf7c4',
    runeGlow: 'rgba(82, 255, 200, 0.58)',
  },
  'goblin-chief': {
    seed: 303,
    layout: 'classic',
    baseTop: '#875c3d',
    baseMid: '#613f29',
    baseOuter: '#331e14',
    pathColor: '#ab8059',
    pathEdge: '#735035',
    slabLight: '#bd9670',
    slabMid: '#8a6445',
    slabDark: '#472c1c',
    speckA: '#c49666',
    speckB: '#422618',
    flowerA: '#fb923c',
    flowerB: '#fde047',
    runeColor: '#ff9442',
    runeGlow: 'rgba(255, 132, 56, 0.58)',
  },
  'lava-colossus': {
    seed: 404,
    layout: 'classic',
    baseTop: '#4c343b',
    baseMid: '#301f26',
    baseOuter: '#170d12',
    pathColor: '#694740',
    pathEdge: '#422824',
    slabLight: '#735857',
    slabMid: '#4d373b',
    slabDark: '#211318',
    speckA: '#ff6b2b',
    speckB: '#211318',
    flowerA: '#ff7b29',
    flowerB: '#fde047',
    runeColor: '#ff7b29',
    runeGlow: 'rgba(255, 118, 46, 0.65)',
  },
  'flame-shaman': {
    seed: 505,
    layout: 'classic',
    baseTop: '#4c2536',
    baseMid: '#301524',
    baseOuter: '#170912',
    pathColor: '#6e2e3d',
    pathEdge: '#451a27',
    slabLight: '#7a3f4e',
    slabMid: '#522533',
    slabDark: '#240d16',
    speckA: '#ff922b',
    speckB: '#210d17',
    flowerA: '#fbbf24',
    flowerB: '#f97316',
    runeColor: '#ffc44d',
    runeGlow: 'rgba(255, 180, 56, 0.65)',
  },
  'magma-dragon': {
    seed: 606,
    layout: 'classic',
    baseTop: '#422024',
    baseMid: '#291215',
    baseOuter: '#120608',
    pathColor: '#5e2b24',
    pathEdge: '#381614',
    slabLight: '#6b3a36',
    slabMid: '#472122',
    slabDark: '#1c0b0d',
    speckA: '#ff5429',
    speckB: '#1c0c0e',
    flowerA: '#ff4500',
    flowerB: '#ffe066',
    runeColor: '#ffd452',
    runeGlow: 'rgba(255, 200, 62, 0.72)',
  },
  'frost-yeti': {
    seed: 707,
    layout: 'classic',
    baseTop: '#4a6b8a',
    baseMid: '#2a4361',
    baseOuter: '#102033',
    pathColor: '#6f92b5',
    pathEdge: '#3b5878',
    slabLight: '#9cc2e6',
    slabMid: '#5f86ad',
    slabDark: '#2a415c',
    speckA: '#e0f2fe',
    speckB: '#1c314a',
    flowerA: '#7dd3fc',
    flowerB: '#e0f2fe',
    runeColor: '#7dd3fc',
    runeGlow: 'rgba(125, 211, 252, 0.65)',
  },
  'ice-lich': {
    seed: 808,
    layout: 'classic',
    baseTop: '#334678',
    baseMid: '#1c284f',
    baseOuter: '#0b1229',
    pathColor: '#4c639c',
    pathEdge: '#273663',
    slabLight: '#7692cc',
    slabMid: '#435a8f',
    slabDark: '#1b264a',
    speckA: '#67e8f9',
    speckB: '#141e3b',
    flowerA: '#38bdf8',
    flowerB: '#a5f3fc',
    runeColor: '#67e8f9',
    runeGlow: 'rgba(103, 232, 249, 0.7)',
  },
  'frost-wyrm': {
    seed: 909,
    layout: 'classic',
    baseTop: '#3e5e85',
    baseMid: '#203859',
    baseOuter: '#0a172b',
    pathColor: '#5b82ad',
    pathEdge: '#2e4b70',
    slabLight: '#8cb8e0',
    slabMid: '#4e759e',
    slabDark: '#1e334f',
    speckA: '#bae6fd',
    speckB: '#122238',
    flowerA: '#38bdf8',
    flowerB: '#5eead4',
    runeColor: '#5eead4',
    runeGlow: 'rgba(94, 234, 212, 0.72)',
  },
  'abyss-gargoyle': {
    seed: 1010,
    layout: 'classic',
    baseTop: '#6a4a9c',
    baseMid: '#4a2e78',
    baseOuter: '#24143f',
    pathColor: '#8463b8',
    pathEdge: '#523a82',
    slabLight: '#b39ae0',
    slabMid: '#7c5fb4',
    slabDark: '#3a2563',
    speckA: '#c084fc',
    speckB: '#28164a',
    flowerA: '#d946ef',
    flowerB: '#a78bfa',
    runeColor: '#c084fc',
    runeGlow: 'rgba(192, 132, 252, 0.68)',
  },
  'abyss-assassin': {
    seed: 1111,
    layout: 'classic',
    baseTop: '#5e3e8c',
    baseMid: '#40266a',
    baseOuter: '#1e1036',
    pathColor: '#7856aa',
    pathEdge: '#483174',
    slabLight: '#a68bd6',
    slabMid: '#7052a6',
    slabDark: '#321e58',
    speckA: '#e879f9',
    speckB: '#22123f',
    flowerA: '#d946ef',
    flowerB: '#c084fc',
    runeColor: '#e879f9',
    runeGlow: 'rgba(232, 121, 249, 0.7)',
  },
  'void-mage': { seed: 1212, slabSeed: 4212, layout: 'void' },
};

function groundTheme(id) {
  const theme = GROUND_THEMES[id];
  if (!theme) throw new Error(`missing appearance: ground theme ${id}`);
  return theme;
}

export const groundLayout = (id) => groundTheme(id).layout;

// What a painter receives for scene `id`: { recipe, seed, slabSeed, liquid } plus `colors` for a classic row.
// The recipe resolves on first read, so the bump path never needs one.
function groundScene(id) {
  const row = groundTheme(id);
  const legacy = row.layout === CLASSIC_LAYOUT;
  return {
    seed: row.seed,
    slabSeed: row.slabSeed,
    liquid: BOSS_LOOK[id]?.liquid ?? null,
    colors: legacy ? row : null,
    get recipe() {
      return legacy ? null : sceneRecipe(id);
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

// Matching 512x512 greyscale bump map: slab tops raised, gaps lowered, following the scene's stones. Recipe scenes
// cache per scene id; every classic scene shares one bump, keyed as before.
export function createArenaBumpTexture(bossId) {
  const layout = bossId === undefined ? CLASSIC_LAYOUT : groundLayout(bossId);
  const key = layout === CLASSIC_LAYOUT ? CLASSIC_LAYOUT : bossId;
  return cached(`ground-bump:${key}`, () => {
    const { canvas, ctx } = makeCanvas(BUMP_SIZE);
    paintGroundBump(layout, ctx, BUMP_SIZE, bossId === undefined ? null : groundScene(bossId));
    return finishTexture(canvas, { color: false });
  });
}

// 1024x1024 Grand Obsidian & Gold Arcane Sanctuary floor for the App Home / Title Screen
export function createTitleFloorTexture() {
  return cached('title-floor', () => {
    const size = 1024;
    const { canvas, ctx } = makeCanvas(size);
    const rand = seededRand(777);
    const cx = size / 2;
    const cy = size / 2;

    const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.52);
    bg.addColorStop(0, '#34306e');
    bg.addColorStop(0.55, '#1d1b47');
    bg.addColorStop(1, '#0d0c24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    const theme = { slabLight: '#5a57a6', slabMid: '#35336e', slabDark: '#13122e' };
    drawCarvedFlagstoneRing(ctx, cx, cy, 120, 210, 16, theme, rand);
    drawCarvedFlagstoneRing(ctx, cx, cy, 220, 320, 24, theme, rand);
    drawCarvedFlagstoneRing(ctx, cx, cy, 330, 430, 32, theme, rand);

    // Radiating gold inlays
    ctx.strokeStyle = 'rgba(255, 198, 92, 0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 120, cy + Math.sin(a) * 120);
      ctx.lineTo(cx + Math.cos(a) * 430, cy + Math.sin(a) * 430);
      ctx.stroke();
    }

    // Glowing arcane gold & ember rings
    drawArcaneRunes(ctx, cx, cy, 265, 20, '#ffd15c', 'rgba(255, 180, 50, 0.7)');

    // Subtle magma fissures under the dragon side (top half)
    ctx.strokeStyle = 'rgba(255, 102, 36, 0.42)';
    ctx.shadowColor = 'rgba(255, 80, 0, 0.8)';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 4;
    for (let i = 0; i < 7; i += 1) {
      const sx = cx + (rand() - 0.5) * 340;
      const sy = cy - 120 - rand() * 220;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rand() - 0.5) * 90, sy + (rand() - 0.5) * 70);
      ctx.lineTo(sx + (rand() - 0.5) * 140, sy + (rand() - 0.5) * 110);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    return finishTexture(canvas);
  });
}
