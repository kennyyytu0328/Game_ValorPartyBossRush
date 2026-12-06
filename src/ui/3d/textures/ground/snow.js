// Snow layout (chapter 3): wind-swept snow that is darkened and blue-shaded so it keeps its shape under bright
// light, drifts, patches and veins of blue ice, warm flat rocks half buried with snow on their edges, a frozen
// glaze round the pond, fallen pine needles and a scatter of ice glints. Every colour comes from the scene
// recipe: dominant is the snow, secondaryA the ice, secondaryB the rock, accent the pine.
import { css, mixHex } from '../../palette.js';
import { seededRand } from '../core.js';
import { BLACK, TAU, WHITE } from '../../constants.js';
import {
  CLEAR_FRACTION, REFERENCE_SIZE, outsidePoint, paintBlobs, paintBrushStrokes, paintGradientBase, paintPondBank,
  paintVignette, paintWanderingLines, softBlob,
} from './brushes.js';
import { slabsFor, paintCracks, paintSlabs } from './slabs.js';

// How far each colour is pulled towards black or white, or towards the ice, from the recipe colours. Snow is near
// white, so the ground is darkened: lit by a bright key it would otherwise clip to a flat white sheet.
const SNOW_MIX = Object.freeze({
  centre: 0.3,
  mid: 0.38,
  rim: 0.55,
  iceTint: 0.12,
  rimTint: 0.3,
  drift: 0.12,
  shade: 0.42,
  shadeTint: 0.35,
  glaze: 0.3,
  rockLight: 0.3,
  rockDark: 0.45,
  gap: 0.55,
  crack: 0.3,
  glint: 0.55,
  needle: 0.15,
});
const GAP_WIDTH = 5;
const ICE_VEINS = Object.freeze({ count: 18, steps: 4, reach: 40, halo: 8, core: 2.2, haloAlpha: 0.14, coreAlpha: 0.7 });
const ICE_PATCH_COUNT = 22;
const ICE_PATCH_ALPHA = 0.16;
const DRIFT_COUNT = 42;
const DRIFT_LENGTH = [34, 90];
const DRIFT_THICKNESS = 0.22;
const NEEDLE_COUNT = 420;
const NEEDLE_LENGTH = 7;
const GLINT_COUNT = 300;

function snowPalette(recipe) {
  const { dominant, secondaryA, secondaryB, accent } = recipe;
  const tinted = mixHex(dominant, secondaryA, SNOW_MIX.iceTint);
  return {
    centre: mixHex(dominant, BLACK, SNOW_MIX.centre),
    mid: mixHex(tinted, BLACK, SNOW_MIX.mid),
    rim: mixHex(mixHex(dominant, secondaryA, SNOW_MIX.rimTint), BLACK, SNOW_MIX.rim),
    drift: mixHex(dominant, BLACK, SNOW_MIX.drift),
    shade: mixHex(mixHex(dominant, secondaryA, SNOW_MIX.shadeTint), BLACK, SNOW_MIX.shade),
    ice: secondaryA,
    glaze: mixHex(secondaryA, dominant, SNOW_MIX.glaze),
    crack: mixHex(secondaryA, BLACK, SNOW_MIX.crack),
    glint: mixHex(secondaryA, WHITE, SNOW_MIX.glint),
    needle: mixHex(accent, BLACK, SNOW_MIX.needle),
    stone: {
      field: mixHex(dominant, BLACK, SNOW_MIX.mid),
      light: mixHex(secondaryB, WHITE, SNOW_MIX.rockLight),
      mid: secondaryB,
      dark: mixHex(secondaryB, BLACK, SNOW_MIX.rockDark),
      hi: dominant,
      gap: mixHex(secondaryA, BLACK, SNOW_MIX.gap),
      gapWidth: GAP_WIDTH,
    },
  };
}

function paintSnowTerrain(ctx, size, rand, pal) {
  paintGradientBase(ctx, size, [[0, pal.centre], [0.6, pal.mid], [1, pal.rim]]);
  paintBlobs(ctx, size, rand, [pal.drift, pal.shade, pal.mid, pal.centre], 110, [60, 170], 0.24);
  paintBrushStrokes(ctx, size, rand, [pal.drift, pal.shade, pal.rim], 1300, 0.28);
}

// Wind-swept drifts: a long pale ridge with a blue shadow on its lee side.
function paintDrifts(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  const wind = rand() * TAU;
  for (let i = 0; i < DRIFT_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.02, 0.47);
    const length = (DRIFT_LENGTH[0] + rand() * (DRIFT_LENGTH[1] - DRIFT_LENGTH[0])) * unit;
    const turn = wind + (rand() - 0.5) * 0.5;
    const lee = length * DRIFT_THICKNESS;
    ctx.fillStyle = css(pal.shade, 0.3);
    ctx.beginPath();
    ctx.ellipse(x + Math.sin(turn) * lee, y - Math.cos(turn) * lee, length, length * DRIFT_THICKNESS, turn, 0, TAU);
    ctx.fill();
    ctx.fillStyle = css(pal.drift, 0.5);
    ctx.beginPath();
    ctx.ellipse(x, y, length, length * DRIFT_THICKNESS, turn, 0, TAU);
    ctx.fill();
  }
}

function paintIcePatches(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < ICE_PATCH_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.03, 0.46);
    softBlob(ctx, x, y, (40 + rand() * 70) * unit, pal.ice, ICE_PATCH_ALPHA);
  }
}

// Fallen pine needles: short dark strokes over the outer ground.
function paintNeedles(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.4 * unit;
  for (let i = 0; i < NEEDLE_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.02, 0.48);
    const heading = rand() * TAU;
    ctx.strokeStyle = css(pal.needle, 0.35 + rand() * 0.4);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(heading) * NEEDLE_LENGTH * unit, y + Math.sin(heading) * NEEDLE_LENGTH * unit);
    ctx.stroke();
  }
}

function paintGlints(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < GLINT_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION, 0.49);
    ctx.fillStyle = css(pal.glint, 0.3 + rand() * 0.5);
    ctx.beginPath();
    ctx.arc(x, y, (0.7 + rand() * 1.3) * unit, 0, TAU);
    ctx.fill();
  }
}

export function paintSnow(ctx, size, scene) {
  const rand = seededRand(scene.seed);
  const pal = snowPalette(scene.recipe);
  const slabs = slabsFor('snow', scene);
  paintSnowTerrain(ctx, size, rand, pal);
  paintDrifts(ctx, size, rand, pal);
  paintIcePatches(ctx, size, rand, pal);
  paintPondBank(ctx, size, pal.glaze, scene.liquid);
  paintSlabs(ctx, slabs, size, pal.stone, rand);
  paintCracks(ctx, slabs, size, rand, pal.crack, false);
  paintWanderingLines(ctx, size, rand, pal.glint, ICE_VEINS);
  paintNeedles(ctx, size, rand, pal);
  paintGlints(ctx, size, rand, pal);
  paintVignette(ctx, size, pal.rim, 0.4);
}
