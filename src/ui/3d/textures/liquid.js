import { TAU, BLACK, WHITE } from '../constants.js';
import { css, mixHex } from '../palette.js';
import { cached, makeCanvas, seededRand, finishTexture } from './core.js';

const LIQUID_PALETTES = {
  lava: { base: '#9e1c0e', mid: '#ff5500', hi: '#ffe46b' },
  ice: { base: '#0c4a6e', mid: '#38bdf8', hi: '#e0f2fe' },
};

// The fixed-colour liquids createLiquidTexture draws (the boss models' lava and ice); any other name throws.
// Arena liquids are coloured from their scene recipe by recipeLiquidTexture.
export const LIQUID_KINDS = Object.freeze(Object.keys(LIQUID_PALETTES));

const SPARKLE_COUNT = 46;
const STAR_POOL_SPARKLE_COUNT = 150; // a night pool thick with mirrored stars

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
const LIQUID_SEEDS = Object.freeze({ lava: 611 });
// How far the recipe's liquid colour is pushed to black (base) and white (highlight) in each tone.
const TONE_SHADES = Object.freeze({
  bright: { shade: 0.35, light: 0.75 },
  mid: { shade: 0.5, light: 0.78 },
  dark: { shade: 0.7, light: 0.8 },
});
const MOLTEN_SHADE = 0.7;
const MOLTEN_LIGHT = 0.45;
const FROZEN_SHADE = 0.3;
const FROZEN_LIGHT = 0.7;
const STAR_SHADE = 0.8;
const STAR_LIGHT = 0.85;
const CLOUD_SHADE = 0.14;
const CLOUD_LIGHT = 0.45;
const CLOUD_SPARKLE_COUNT = 8;
const BILLOW_COUNT = 22;
const BILLOW_RADIUS = { min: 44, spread: 60 };
const BILLOW_ALPHA = { min: 0.35, spread: 0.4 };
const BILLOW_REPEAT = 1.5;
const SEA_SHADE = 0.55;
const SEA_LIGHT = 0.5;
const SEA_SPARKLE_COUNT = 60;
const BOG_SHADE = 0.45;
const BOG_LIGHT = 0.22;
const BOG_SPARKLE_COUNT = 14;

// How a recipe scene's liquid is drawn and lit, named by a liquid row's `style` (absent means 'default'). 'lava' is
// glowing molten rock: opaque, matte, a warm highlight instead of a white one, no sparkles, and a hotter shore.
// 'ice' is a frozen pool: glossy and nearly opaque, glinting even in daylight, with a pale frosted rim.
// 'starPool' is the void's pool: deep and dark, dense with bright specks that glow through the emissive map.
// 'cloudSea' is the sky temple's sea of cloud: soft round billows (not flowing ribbons, which read as streaks from
// battle distance), almost opaque and matte, with a few glints of light. `pattern` absent means 'ribbons'.
// `shade` / `light` of null means the tone decides (TONE_SHADES); `sparkle` of null means dark scenes sparkle.
export const LIQUID_STYLES = Object.freeze({
  default: Object.freeze({
    shade: null, light: null, sparkle: null, sparkleCount: SPARKLE_COUNT, roughness: 0.18, metalness: 0.25, opacity: 0.92, shoreGlow: 0.25, scorched: false, frosted: false,
  }),
  lava: Object.freeze({
    shade: MOLTEN_SHADE, light: MOLTEN_LIGHT, sparkle: false, sparkleCount: 0, roughness: 0.55, metalness: 0, opacity: 1, shoreGlow: 0.6, scorched: true, frosted: false,
  }),
  ice: Object.freeze({
    shade: FROZEN_SHADE, light: FROZEN_LIGHT, sparkle: true, sparkleCount: SPARKLE_COUNT, roughness: 0.1, metalness: 0.2, opacity: 0.97, shoreGlow: 0, scorched: false, frosted: true,
  }),
  starPool: Object.freeze({
    shade: STAR_SHADE, light: STAR_LIGHT, sparkle: true, sparkleCount: STAR_POOL_SPARKLE_COUNT, roughness: 0.15, metalness: 0.25, opacity: 0.94, shoreGlow: 0.25, scorched: false, frosted: false,
  }),
  cloudSea: Object.freeze({
    shade: CLOUD_SHADE, light: CLOUD_LIGHT, sparkle: true, sparkleCount: CLOUD_SPARKLE_COUNT, roughness: 0.7, metalness: 0, opacity: 0.96, shoreGlow: 0.1, scorched: false, frosted: false, pattern: 'billows',
  }),
  // 'seaWater' is the sunken ruins' sea: deep and dim, drifting ribbons, a scatter of caustic glints and a soft aqua
  // rim; glossy and nearly opaque so it reads as a pool of water over the sandy floor.
  seaWater: Object.freeze({
    shade: SEA_SHADE, light: SEA_LIGHT, sparkle: true, sparkleCount: SEA_SPARKLE_COUNT, roughness: 0.12, metalness: 0.15, opacity: 0.95, shoreGlow: 0.2, scorched: false, frosted: false,
  }),
  // 'bogWater' is the poison mire's standing pool: thick, dull and fully opaque, a few pale bubbles breaking the surface
  // and a faint sickly rim. Barely lit, so it reads as sludge rather than water.
  bogWater: Object.freeze({
    shade: BOG_SHADE, light: BOG_LIGHT, sparkle: true, sparkleCount: BOG_SPARKLE_COUNT, roughness: 0.9, metalness: 0, opacity: 1, shoreGlow: 0.12, scorched: false, frosted: false,
  }),
});

export function liquidStyle(name = 'default') {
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
    pattern: style.pattern ?? 'ribbons',
  };
}

// Soft round puffs of highlight over the mid colour, each drawn on all wrap offsets so the tile repeats seamlessly.
function paintBillows(palette, seed) {
  const size = LIQUID_SIZE;
  const { canvas, ctx } = makeCanvas(size);
  const rand = seededRand(seed);
  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < BILLOW_COUNT; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = BILLOW_RADIUS.min + rand() * BILLOW_RADIUS.spread;
    const colour = i % 3 === 0 ? palette.hi : palette.mid;
    ctx.globalAlpha = BILLOW_ALPHA.min + rand() * BILLOW_ALPHA.spread;
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        const grad = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        grad.addColorStop(0, colour);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
  }
  ctx.globalAlpha = 1;
  if (palette.sparkle) paintSparkles(ctx, rand, size, palette.hi, palette.sparkleCount);
  return finishTexture(canvas, { repeat: true, rx: BILLOW_REPEAT, ry: BILLOW_REPEAT });
}

function paintLiquid(palette, seed) {
  if (palette.pattern === 'billows') return paintBillows(palette, seed);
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

// Seamless repeatable animated liquid texture of a boss model's fixed-colour liquid (see LIQUID_KINDS).
export function createLiquidTexture(kind) {
  return cached(`liquid:${kind}`, () => {
    const palette = LIQUID_PALETTES[kind];
    if (!palette) throw new Error(`missing appearance: liquid kind ${kind}`);
    return paintLiquid(palette, LIQUID_SEEDS[kind] ?? SEED_DEFAULT);
  });
}

// The same painter, coloured from a scene recipe and drawn in one of its liquid styles.
export function recipeLiquidTexture(recipe, style = 'default') {
  return cached(`liquid:recipe:${recipe.tone}:${recipe.liquidColor}:${style}`, () => paintLiquid(liquidPalette(recipe, style), SEED_DEFAULT));
}
