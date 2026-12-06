// Basalt layout (chapter 2): cool blue-grey columns of rock with lava glowing in the gaps and cracks, thin veins
// of mineral, wider fissures of lava, a scorched bank round the pool and drifting embers. Every colour comes from
// the scene recipe: dominant is the basalt, secondaryA the mineral, secondaryB the lava, accent the embers.
import { css, mixHex } from '../../palette.js';
import { seededRand } from '../core.js';
import { BLACK, TAU, WHITE } from '../../constants.js';
import {
  CLEAR_FRACTION, REFERENCE_SIZE, outsidePoint, paintBlobs, paintBrushStrokes, paintGradientBase, paintPondBank,
  paintVignette, scatter, softBlob,
} from './brushes.js';
import { slabsFor, paintCracks, paintSlabs } from './slabs.js';

// How far each basalt colour is pulled towards black or white, or towards a neighbour, from the recipe colours.
const BASALT_MIX = Object.freeze({
  centre: 0.3,
  mid: 0.5,
  rim: 0.7,
  ash: 0.12,
  char: 0.75,
  scorch: 0.55,
  field: 0.45,
  light: 0.04,
  stoneMid: 0.28,
  stoneDark: 0.6,
  hi: 0.16,
  gap: 0.6,
  glow: 0.35,
});
const GAP_WIDTH = 5;
const VEINS = Object.freeze({ count: 20, steps: 5, reach: 44, halo: 5, core: 1.6, haloAlpha: 0.12, coreAlpha: 0.7 });
const FISSURES = Object.freeze({ count: 7, steps: 6, reach: 62, halo: 11, core: 3.2, haloAlpha: 0.18, coreAlpha: 0.9 });
const EMBER_COUNT = 360;
const GLOW_BLOB_COUNT = 26;
const GLOW_BLOB_ALPHA = 0.1;

function basaltPalette(recipe) {
  const { dominant, secondaryA, secondaryB, accent, liquidColor } = recipe;
  const deep = mixHex(dominant, BLACK, BASALT_MIX.rim);
  return {
    centre: mixHex(dominant, BLACK, BASALT_MIX.centre),
    mid: mixHex(dominant, BLACK, BASALT_MIX.mid),
    rim: deep,
    ash: mixHex(dominant, WHITE, BASALT_MIX.ash),
    char: mixHex(dominant, BLACK, BASALT_MIX.char),
    scorch: mixHex(liquidColor, BLACK, BASALT_MIX.scorch),
    lava: secondaryB,
    mineral: secondaryA,
    ember: accent,
    stone: {
      field: mixHex(dominant, BLACK, BASALT_MIX.field),
      light: mixHex(dominant, WHITE, BASALT_MIX.light),
      mid: mixHex(dominant, BLACK, BASALT_MIX.stoneMid),
      dark: mixHex(dominant, BLACK, BASALT_MIX.stoneDark),
      hi: mixHex(dominant, WHITE, BASALT_MIX.hi),
      gap: mixHex(secondaryB, BLACK, BASALT_MIX.gap),
      gapWidth: GAP_WIDTH,
    },
  };
}

function paintBasaltTerrain(ctx, size, rand, pal) {
  paintGradientBase(ctx, size, [[0, pal.centre], [0.6, pal.mid], [1, pal.rim]]);
  paintBlobs(ctx, size, rand, [pal.ash, pal.char, pal.mid, pal.centre], 110, [60, 170], 0.24);
  paintBrushStrokes(ctx, size, rand, [pal.ash, pal.char, pal.rim], 1300, 0.3);
}

// Heat rising from the ground: broad, faint lava glows over the outer area.
function paintHeatGlow(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < GLOW_BLOB_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.03, 0.46);
    softBlob(ctx, x, y, (70 + rand() * 90) * unit, pal.lava, GLOW_BLOB_ALPHA);
  }
}

// Wandering lines over the outer ground: a wide soft halo under a thin bright core, in one colour.
function paintWanderingLines(ctx, size, rand, colour, spec) {
  const unit = size / REFERENCE_SIZE;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < spec.count; i += 1) {
    let [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.04, 0.47);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let step = 0; step < spec.steps; step += 1) {
      x += scatter(rand) * spec.reach * unit;
      y += scatter(rand) * spec.reach * unit;
      ctx.lineTo(x, y);
    }
    ctx.lineWidth = spec.halo * unit;
    ctx.strokeStyle = css(colour, spec.haloAlpha);
    ctx.stroke();
    ctx.lineWidth = spec.core * unit;
    ctx.strokeStyle = css(colour, spec.coreAlpha);
    ctx.stroke();
  }
}

function paintEmbers(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < EMBER_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION, 0.49);
    ctx.fillStyle = css(i % 6 === 0 ? pal.ember : pal.lava, 0.3 + rand() * 0.5);
    ctx.beginPath();
    ctx.arc(x, y, (0.8 + rand() * 1.6) * unit, 0, TAU);
    ctx.fill();
  }
}

export function paintBasalt(ctx, size, scene) {
  const rand = seededRand(scene.seed);
  const pal = basaltPalette(scene.recipe);
  const slabs = slabsFor('basalt', scene);
  paintBasaltTerrain(ctx, size, rand, pal);
  paintHeatGlow(ctx, size, rand, pal);
  paintPondBank(ctx, size, pal.scorch, scene.liquid);
  paintSlabs(ctx, slabs, size, pal.stone, rand);
  paintCracks(ctx, slabs, size, rand, pal.lava, true);
  paintWanderingLines(ctx, size, rand, pal.mineral, VEINS);
  paintWanderingLines(ctx, size, rand, pal.lava, FISSURES);
  paintEmbers(ctx, size, rand, pal);
  paintVignette(ctx, size, pal.rim, 0.5);
}
