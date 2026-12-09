// Temple layout (chapter 5): a floor of warm white marble in tidy flagstones, veined and worn, with thin gold inlay
// rings, drifting wisps of cloud near the edge and a few glints of light. Marble is near white, so the ground is
// darkened: lit by a bright key it would otherwise clip to a flat sheet. Every colour comes from the scene recipe:
// dominant is the marble, secondaryA the cool shade in its veins, secondaryB the gold inlay.
import { css, mixHex } from '../../palette.js';
import { seededRand } from '../core.js';
import { BLACK, TAU, WHITE } from '../../constants.js';
import {
  CLEAR_FRACTION, REFERENCE_SIZE, outsidePoint, paintBlobs, paintGradientBase, paintPondBank, paintVignette,
  paintWanderingLines, softBlob,
} from './brushes.js';
import { slabsFor, paintCracks, paintSlabs } from './slabs.js';

const TEMPLE_MIX = Object.freeze({
  centre: 0.05,
  mid: 0.12,
  rim: 0.32,
  haze: 0.08,
  shade: 0.32,
  shadeTint: 0.3,
  rockLight: 0.04,
  rockDark: 0.3,
  gap: 0.6,
  crack: 0.25,
  glint: 0.6,
  cloud: 0.5,
});
const GAP_WIDTH = 4;
const MARBLE_VEINS = Object.freeze({ count: 16, steps: 4, reach: 46, halo: 6, core: 1.6, haloAlpha: 0.1, coreAlpha: 0.5 });
const INLAY_RINGS = [0.255, 0.44];
const INLAY_WIDTH = 2.6;
const INLAY_ALPHA = 0.75;
const CLOUD_COUNT = 30;
const CLOUD_ALPHA = 0.2;
const GLINT_COUNT = 140;

function templePalette(recipe) {
  const { dominant, secondaryA, secondaryB } = recipe;
  return {
    centre: mixHex(dominant, BLACK, TEMPLE_MIX.centre),
    mid: mixHex(dominant, BLACK, TEMPLE_MIX.mid),
    rim: mixHex(mixHex(dominant, secondaryA, TEMPLE_MIX.shadeTint), BLACK, TEMPLE_MIX.rim),
    haze: mixHex(dominant, WHITE, TEMPLE_MIX.haze),
    shade: mixHex(mixHex(dominant, secondaryA, TEMPLE_MIX.shadeTint), BLACK, TEMPLE_MIX.shade),
    vein: mixHex(secondaryA, BLACK, TEMPLE_MIX.crack),
    gold: secondaryB,
    cloud: mixHex(dominant, secondaryA, TEMPLE_MIX.cloud),
    glint: mixHex(secondaryB, WHITE, TEMPLE_MIX.glint),
    stone: {
      field: mixHex(dominant, BLACK, TEMPLE_MIX.mid),
      light: mixHex(dominant, WHITE, TEMPLE_MIX.rockLight),
      mid: mixHex(dominant, BLACK, TEMPLE_MIX.centre),
      dark: mixHex(dominant, BLACK, TEMPLE_MIX.rockDark),
      hi: dominant,
      gap: mixHex(secondaryA, BLACK, TEMPLE_MIX.gap),
      gapWidth: GAP_WIDTH,
    },
  };
}

function paintMarbleTerrain(ctx, size, rand, pal) {
  paintGradientBase(ctx, size, [[0, pal.centre], [0.6, pal.mid], [1, pal.rim]]);
  paintBlobs(ctx, size, rand, [pal.haze, pal.shade, pal.mid, pal.centre], 90, [60, 160], 0.2);
}

function paintInlayRings(ctx, size, pal) {
  const unit = size / REFERENCE_SIZE;
  ctx.save();
  ctx.strokeStyle = css(pal.gold, INLAY_ALPHA);
  ctx.lineWidth = INLAY_WIDTH * unit;
  INLAY_RINGS.forEach((radius) => {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * radius, 0, TAU);
    ctx.stroke();
  });
  ctx.restore();
}

// Soft wisps of cloud that have drifted over the outer floor.
function paintCloudWisps(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < CLOUD_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.03, 0.48);
    softBlob(ctx, x, y, (50 + rand() * 80) * unit, pal.cloud, CLOUD_ALPHA);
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

export function paintTemple(ctx, size, scene) {
  const rand = seededRand(scene.seed);
  const pal = templePalette(scene.recipe);
  const slabs = slabsFor('temple', scene);
  paintMarbleTerrain(ctx, size, rand, pal);
  paintCloudWisps(ctx, size, rand, pal);
  paintPondBank(ctx, size, pal.cloud, scene.liquid);
  paintSlabs(ctx, slabs, size, pal.stone, rand);
  paintCracks(ctx, slabs, size, rand, pal.vein, false);
  paintWanderingLines(ctx, size, rand, pal.vein, MARBLE_VEINS);
  paintInlayRings(ctx, size, pal);
  paintGlints(ctx, size, rand, pal);
  paintVignette(ctx, size, pal.rim, 0.35);
}
