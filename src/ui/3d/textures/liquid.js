import { TAU, BLACK, WHITE } from '../constants.js';
import { mixHex } from '../palette.js';
import { cached, makeCanvas, seededRand, finishTexture } from './core.js';

const LIQUID_PALETTES = {
  water: { base: '#2178a8', mid: '#3bb2db', hi: '#c2f3ff' },
  spore: { base: '#146b5e', mid: '#2dd4bf', hi: '#b8ffea' },
  lava: { base: '#9e1c0e', mid: '#ff5500', hi: '#ffe46b' },
  ice: { base: '#0c4a6e', mid: '#38bdf8', hi: '#e0f2fe' },
  void: { base: '#2e1065', mid: '#a21caf', hi: '#f0abfc' },
};

// Every legacy liquid kind createLiquidTexture draws; any other name throws. Recipe scenes use recipeLiquidTexture.
export const LIQUID_KINDS = Object.freeze(Object.keys(LIQUID_PALETTES));

const SPARKLE_COUNT = 46;

// Tiny bright points, like stars mirrored in a night pool.
function paintSparkles(ctx, rand, size, colour) {
  ctx.fillStyle = colour;
  for (let i = 0; i < SPARKLE_COUNT; i += 1) {
    ctx.globalAlpha = 0.45 + rand() * 0.5;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 0.8 + rand() * 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

const LIQUID_SIZE = 256;
const SEED_DEFAULT = 411;
const LIQUID_SEEDS = Object.freeze({ lava: 611, spore: 511 });
// How far the recipe's liquid colour is pushed to black (base) and white (highlight) in each tone.
const TONE_SHADES = Object.freeze({
  bright: { shade: 0.35, light: 0.75 },
  mid: { shade: 0.5, light: 0.78 },
  dark: { shade: 0.7, light: 0.8 },
});

const hexCss = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

// The three liquid colours of a recipe scene: its liquidColor in the middle, a shade and a highlight of it
// around. Dark scenes also get the sparkles of a pool that mirrors the sky.
export function liquidPalette(recipe) {
  const tone = TONE_SHADES[recipe.tone];
  if (!tone) throw new Error(`missing appearance: liquid tone ${recipe.tone}`);
  return {
    base: hexCss(mixHex(recipe.liquidColor, BLACK, tone.shade)),
    mid: hexCss(recipe.liquidColor),
    hi: hexCss(mixHex(recipe.liquidColor, WHITE, tone.light)),
    sparkle: recipe.tone === 'dark',
  };
}

function paintLiquid(palette, seed) {
  const size = LIQUID_SIZE;
  const { canvas, ctx } = makeCanvas(size);
  const rand = seededRand(seed);
  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, size, size);

  // Seamless horizontal flowing ribbons & ripples
  for (let i = 0; i < 48; i += 1) {
    const y = rand() * size;
    const h = 4 + rand() * 14;
    const grad = ctx.createLinearGradient(0, y, size, y);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.35, palette.mid);
    grad.addColorStop(0.5, palette.hi);
    grad.addColorStop(0.65, palette.mid);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.45 + rand() * 0.4;
    ctx.beginPath();
    ctx.ellipse((rand() * size), y, 40 + rand() * 75, h, 0, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (palette.sparkle) paintSparkles(ctx, rand, size, palette.hi);
  return finishTexture(canvas, { repeat: true, rx: 3, ry: 1 });
}

// Seamless repeatable animated liquid texture of a legacy scene (see LIQUID_KINDS).
export function createLiquidTexture(kind = 'water') {
  return cached(`liquid:${kind}`, () => {
    const palette = LIQUID_PALETTES[kind];
    if (!palette) throw new Error(`missing appearance: liquid kind ${kind}`);
    return paintLiquid(palette, LIQUID_SEEDS[kind] ?? SEED_DEFAULT);
  });
}

// The same painter, coloured from a scene recipe.
export function recipeLiquidTexture(recipe) {
  return cached(`liquid:recipe:${recipe.tone}:${recipe.liquidColor}`, () => paintLiquid(liquidPalette(recipe), SEED_DEFAULT));
}
