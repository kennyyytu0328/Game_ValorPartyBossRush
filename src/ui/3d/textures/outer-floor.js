// Textures that let the arena ground melt into the world around it (spec 5.2): a painted outer floor in
// the recipe's colours, and a radial alpha map that feathers the edge of the ground disc over that floor.
import { css, luminanceOf, mixHex } from '../palette.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { cached, makeCanvas, seededRand, finishTexture } from './core.js';

const FLOOR_SIZE = 512;
const FADE_SIZE = 256;
const NEAR_HOLD = 0.5;
const BLOB_COUNT = 150;
const STROKE_COUNT = 2600;
const DOT_COUNT = 140;
// The disc stays opaque to this fraction of its radius, then fades to nothing at its rim.
export const FADE_START = 0.82;
// A bright scene's floor is its dominant colour darkened a little; a near-white one (snow) is darkened more, or the
// lit floor clips to a flat white sheet round a darker arena.
const BRIGHT_DARKEN = 0.2;
const SNOW_LUMINANCE = 0.7;
const SNOW_DARKEN = 0.38;
const DARK_DARKEN = 0.8;

const darkenFor = (recipe) => {
  if (recipe.tone === 'dark') return DARK_DARKEN;
  return luminanceOf(recipe.dominant) > SNOW_LUMINANCE ? SNOW_DARKEN : BRIGHT_DARKEN;
};

export function floorPalette(recipe) {
  const dark = recipe.tone === 'dark';
  const near = mixHex(recipe.dominant, BLACK, darkenFor(recipe));
  return {
    near,
    far: mixHex(near, recipe.skyHorizon, dark ? 0.25 : 0.32),
    light: dark ? mixHex(recipe.dominant, recipe.secondaryA, 0.35) : mixHex(recipe.dominant, recipe.key.color, 0.3),
    shade: mixHex(near, BLACK, 0.4),
    tint: recipe.secondaryA,
  };
}

function paintBlobs(ctx, rand, pal, dark) {
  const colours = [pal.light, pal.shade, pal.near, dark ? pal.tint : pal.light];
  for (let i = 0; i < BLOB_COUNT; i += 1) {
    const x = rand() * FLOOR_SIZE;
    const y = rand() * FLOOR_SIZE;
    const r = 18 + rand() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, css(colours[i % colours.length], dark ? 0.22 : 0.3));
    g.addColorStop(1, css(colours[i % colours.length], 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function paintGrassStrokes(ctx, rand, pal) {
  for (let i = 0; i < STROKE_COUNT; i += 1) {
    const x = rand() * FLOOR_SIZE;
    const y = rand() * FLOOR_SIZE;
    ctx.strokeStyle = css(rand() < 0.5 ? pal.light : pal.shade, 0.3);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 6, y - 4 - rand() * 7);
    ctx.stroke();
  }
}

function paintStars(ctx, rand, pal) {
  for (let i = 0; i < DOT_COUNT; i += 1) {
    ctx.fillStyle = css(mixHex(pal.tint, WHITE, 0.6), 0.2 + rand() * 0.4);
    ctx.beginPath();
    ctx.arc(rand() * FLOOR_SIZE, rand() * FLOOR_SIZE, 0.6 + rand() * 1.1, 0, TAU);
    ctx.fill();
  }
}

// 512 px floor for the 80 x 80 plane around the arena. `id` keys the cache (one floor per scene).
export function createOuterFloorTexture(id, recipe) {
  return cached(`outer-floor:${id}`, () => {
    const { canvas, ctx } = makeCanvas(FLOOR_SIZE);
    const pal = floorPalette(recipe);
    const dark = recipe.tone === 'dark';
    const half = FLOOR_SIZE / 2;
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0, css(pal.near));
    g.addColorStop(NEAR_HOLD, css(pal.near));
    g.addColorStop(1, css(pal.far));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FLOOR_SIZE, FLOOR_SIZE);
    const rand = seededRand(recipe.dominant ^ recipe.skyHorizon);
    paintBlobs(ctx, rand, pal, dark);
    if (dark) paintStars(ctx, rand, pal);
    else paintGrassStrokes(ctx, rand, pal);
    return finishTexture(canvas);
  });
}

// Greyscale alpha map for the ground disc: opaque in the middle, feathered to transparent at the rim.
export function createEdgeFadeTexture() {
  return cached('edge-fade', () => {
    const { canvas, ctx } = makeCanvas(FADE_SIZE);
    const half = FADE_SIZE / 2;
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(FADE_START, '#ffffff');
    g.addColorStop(1, '#000000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FADE_SIZE, FADE_SIZE);
    return finishTexture(canvas, { color: false });
  });
}
