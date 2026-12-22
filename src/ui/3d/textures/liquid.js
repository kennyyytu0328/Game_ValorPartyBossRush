import { TAU, BLACK, WHITE } from '../constants.js';
import { css, mixHex } from '../palette.js';
import { cached, makeCanvas, seededRand, finishTexture } from './core.js';

const SPARKLE_COUNT = 46;

// Tiny bright points, like stars mirrored in a night pool.
function paintSparkles(ctx, rand, size, colour, count) {
  ctx.fillStyle = colour;
  for (let i = 0; i < count; i += 1) {
    ctx.globalAlpha = 0.45 + rand() * 0.5;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 0.8 + rand() * 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

const LIQUID_SIZE = 256;
const SEED_DEFAULT = 411;
// How far the recipe's liquid colour is pushed to black (base) and white (highlight) in each tone.
const TONE_SHADES = Object.freeze({
  bright: { shade: 0.35, light: 0.75 },
  mid: { shade: 0.5, light: 0.78 },
  dark: { shade: 0.7, light: 0.8 },
});
const MOLTEN_SHADE = 0.7;
const MOLTEN_LIGHT = 0.45;
const BOG_SHADE = 0.45;
const BOG_LIGHT = 0.22;
const BOG_SPARKLE_COUNT = 14;

// How a scene's liquid is painted (absent means 'default', running water). 'lava' is molten rock with a warm highlight
// instead of a white one; 'bogWater' is thick and dull, with a few pale bubbles breaking the surface.
// `shade` / `light` of null means the tone decides (TONE_SHADES); `sparkle` of null means dark scenes sparkle.
export const LIQUID_STYLES = Object.freeze({
  default: Object.freeze({ shade: null, light: null, sparkle: null, sparkleCount: SPARKLE_COUNT }),
  lava: Object.freeze({ shade: MOLTEN_SHADE, light: MOLTEN_LIGHT, sparkle: false, sparkleCount: 0 }),
  bogWater: Object.freeze({ shade: BOG_SHADE, light: BOG_LIGHT, sparkle: true, sparkleCount: BOG_SPARKLE_COUNT }),
});

function liquidStyle(name = 'default') {
  const style = LIQUID_STYLES[name];
  if (!style) throw new Error(`missing appearance: liquid style ${name}`);
  return style;
}

// The three liquid colours of a recipe scene: its liquidColor in the middle, a shade and a highlight of it
// around. Dark scenes also get the sparkles of a pool that mirrors the sky, unless the style says otherwise.
export function liquidPalette(recipe, styleName = 'default') {
  const style = liquidStyle(styleName);
  const tone = TONE_SHADES[recipe.tone];
  if (!tone) throw new Error(`missing appearance: liquid tone ${recipe.tone}`);
  return {
    base: css(mixHex(recipe.liquidColor, BLACK, style.shade ?? tone.shade)),
    mid: css(recipe.liquidColor),
    hi: css(mixHex(recipe.liquidColor, WHITE, style.light ?? tone.light)),
    sparkle: style.sparkle ?? recipe.tone === 'dark',
    sparkleCount: style.sparkleCount,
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
  if (palette.sparkle) paintSparkles(ctx, rand, size, palette.hi, palette.sparkleCount);
  return finishTexture(canvas, { repeat: true, rx: 3, ry: 1 });
}

// A seamless, repeatable texture of flowing liquid, coloured from a scene recipe and drawn in one of its liquid styles.
export function recipeLiquidTexture(recipe, style = 'default') {
  return cached(`liquid:recipe:${recipe.tone}:${recipe.liquidColor}:${style}`, () => paintLiquid(liquidPalette(recipe, style), SEED_DEFAULT));
}
