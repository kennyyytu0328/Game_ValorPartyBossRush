// Void layout (4-3): dark star-dust floor with seamed flagstones, drifting stars, rune fragments and glints.
// Every colour comes from the scene recipe.
import { css, mixHex } from '../../palette.js';
import { seededRand } from '../core.js';
import { BLACK, TAU, WHITE } from '../../constants.js';
import {
  CLEAR_FRACTION, REFERENCE_SIZE, outsidePoint, paintBlobs, paintGradientBase, paintVignette, polar, scatter, softBlob,
} from './brushes.js';
import { slabsFor, paintCracks, paintSlabs } from './slabs.js';

// How far each void colour is pulled towards black or white, or towards a neighbour, from the recipe colours.
const VOID_MIX = Object.freeze({
  night: 0.55,
  centreLift: 0.08,
  hazeLift: 0.12,
  glintTowardsDominant: 0.4,
  seamLift: 0.3,
  dustLift: 0.55,
  fieldDarken: 0.06,
  lightLift: 0.12,
  midDarken: 0.04,
  darkDarken: 0.3,
  hiLift: 0.2,
  gapDarken: 0.5,
});

function voidPalette(recipe) {
  const { dominant, secondaryA, secondaryB, accent, particleColor } = recipe;
  const night = mixHex(dominant, BLACK, VOID_MIX.night);
  return {
    centre: mixHex(dominant, WHITE, VOID_MIX.centreLift),
    mid: dominant,
    rim: night,
    haze: mixHex(dominant, WHITE, VOID_MIX.hazeLift),
    nebula: secondaryA,
    glintTint: mixHex(accent, dominant, VOID_MIX.glintTowardsDominant),
    seam: mixHex(secondaryA, WHITE, VOID_MIX.seamLift),
    gold: secondaryB,
    coral: accent,
    dust: mixHex(particleColor, WHITE, VOID_MIX.dustLift),
    dustBlue: particleColor,
    stone: {
      field: mixHex(dominant, BLACK, VOID_MIX.fieldDarken),
      light: mixHex(dominant, WHITE, VOID_MIX.lightLift),
      mid: mixHex(dominant, BLACK, VOID_MIX.midDarken),
      dark: mixHex(dominant, BLACK, VOID_MIX.darkDarken),
      hi: mixHex(dominant, WHITE, VOID_MIX.hiLift),
      gap: mixHex(night, BLACK, VOID_MIX.gapDarken),
      gapWidth: 5,
      seam: mixHex(secondaryA, WHITE, VOID_MIX.seamLift),
    },
  };
}

function paintVoidTerrain(ctx, size, rand, pal) {
  paintGradientBase(ctx, size, [[0, pal.centre], [0.6, pal.mid], [1, pal.rim]]);
  paintBlobs(ctx, size, rand, [pal.haze, pal.nebula, pal.glintTint, pal.haze], 60, [70, 190], 0.16);
}

function paintStarDrift(ctx, size, rand, pal) {
  const start = rand() * TAU;
  const radius = 0.3 + rand() * 0.16;
  const sweep = 0.5 + rand() * 0.7;
  for (let i = 0; i < 120; i += 1) {
    const t = i / 119;
    const [x, y] = polar(size, radius + 0.02 * Math.sin(t * 6 + start) + scatter(rand) * 0.018, start + t * sweep);
    const bright = rand() > 0.75;
    ctx.fillStyle = css(bright ? pal.dust : pal.dustBlue, bright ? 0.9 : 0.5);
    ctx.beginPath();
    ctx.arc(x, y, (bright ? 1.5 : 0.9) * (size / REFERENCE_SIZE) * (0.6 + rand() * 0.8), 0, TAU);
    ctx.fill();
    if (i % 24 === 0) softBlob(ctx, x, y, 38 * (size / REFERENCE_SIZE), pal.dustBlue, 0.08);
  }
}

function paintRuneGlyph(ctx, x, y, rand, unit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rand() * TAU);
  ctx.beginPath();
  const kind = Math.floor(rand() * 3);
  if (kind === 0) {
    ctx.moveTo(0, -7 * unit); ctx.lineTo(5 * unit, 0); ctx.lineTo(0, 7 * unit); ctx.lineTo(-5 * unit, 0); ctx.closePath();
  } else if (kind === 1) {
    ctx.moveTo(-5 * unit, -6 * unit); ctx.lineTo(5 * unit, -6 * unit); ctx.moveTo(0, -6 * unit); ctx.lineTo(0, 6 * unit);
  } else {
    ctx.moveTo(-5 * unit, 6 * unit); ctx.lineTo(0, -6 * unit); ctx.lineTo(5 * unit, 6 * unit);
  }
  ctx.stroke();
  ctx.restore();
}

function paintRuneFragments(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  ctx.save();
  ctx.strokeStyle = css(pal.gold, 0.85);
  ctx.shadowColor = css(pal.gold, 0.8);
  ctx.shadowBlur = 8 * unit;
  ctx.lineWidth = 2 * unit;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i += 1) {
    const start = rand() * TAU;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * (0.34 + (i % 2) * 0.07), start, start + 0.12 + rand() * 0.3);
    ctx.stroke();
  }
  for (let i = 0; i < 28; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.04, 0.46);
    paintRuneGlyph(ctx, x, y, rand, unit);
  }
  ctx.restore();
}

// A band of runes between two lines, engraved in the outer flagstones of the platform.
const RUNE_BAND = Object.freeze({ count: 28, inner: 0.268, middle: 0.284, outer: 0.3 });

function paintRuneBand(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  ctx.save();
  ctx.strokeStyle = css(pal.gold, 0.8);
  ctx.lineWidth = 2 * unit;
  [RUNE_BAND.inner, RUNE_BAND.outer].forEach((radius) => { ctx.beginPath(); ctx.arc(size / 2, size / 2, size * radius, 0, TAU); ctx.stroke(); });
  for (let i = 0; i < RUNE_BAND.count; i += 1) paintRuneGlyph(ctx, ...polar(size, RUNE_BAND.middle, (i / RUNE_BAND.count) * TAU), rand, unit);
  ctx.restore();
}

function paintGlint(ctx, x, y, radius, pal) {
  softBlob(ctx, x, y, radius * 3, pal.coral, 0.22);
  ctx.fillStyle = css(mixHex(pal.coral, WHITE, 0.4), 0.95);
  ctx.beginPath();
  ctx.moveTo(x, y - radius); ctx.lineTo(x + radius * 0.22, y); ctx.lineTo(x, y + radius); ctx.lineTo(x - radius * 0.22, y);
  ctx.moveTo(x - radius, y); ctx.lineTo(x, y + radius * 0.22); ctx.lineTo(x + radius, y); ctx.lineTo(x, y - radius * 0.22);
  ctx.fill();
}

function paintGlints(ctx, size, rand, pal, count) {
  for (let i = 0; i < count; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.03, 0.45);
    paintGlint(ctx, x, y, (4 + rand() * 5) * (size / REFERENCE_SIZE), pal);
  }
}

function paintVoidLight(ctx, size, pal) {
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * 0.3);
  g.addColorStop(0, css(pal.haze, 0.1));
  g.addColorStop(1, css(pal.haze, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  paintVignette(ctx, size, pal.rim, 0.5);
}

export function paintVoid(ctx, size, scene) {
  const rand = seededRand(scene.seed);
  const pal = voidPalette(scene.recipe);
  const slabs = slabsFor('void', scene);
  paintVoidTerrain(ctx, size, rand, pal);
  paintSlabs(ctx, slabs, size, pal.stone, rand);
  paintCracks(ctx, slabs, size, rand, pal.seam, true);
  for (let i = 0; i < 12; i += 1) paintStarDrift(ctx, size, rand, pal);
  paintRuneFragments(ctx, size, rand, pal);
  paintGlints(ctx, size, rand, pal, 22);
  paintRuneBand(ctx, size, rand, pal);
  paintVoidLight(ctx, size, pal);
}
