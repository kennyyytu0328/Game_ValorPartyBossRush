// Bog layout (chapter 7): the floor of a poison mire. Churned olive-brown mud with darker wet hollows, tracks of sludge
// dragged through it, a few flat stones sunk half out of sight, patches of moss and a scatter of toxic-lime spores.
// Every colour comes from the scene recipe: dominant is the mud, secondaryA the moss and stones, secondaryB the wet
// sheen in the hollows, accent the spores.
import { css, mixHex } from '../../palette.js';
import { seededRand } from '../core.js';
import { BLACK, TAU, WHITE } from '../../constants.js';
import {
  CLEAR_FRACTION, REFERENCE_SIZE, outsidePoint, paintBlobs, paintBrushStrokes, paintGradientBase, paintPondBank,
  paintVignette, paintWanderingLines, softBlob,
} from './brushes.js';
import { slabsFor, paintCracks, paintSlabs } from './slabs.js';

const BOG_MIX = Object.freeze({
  centre: 0.06,
  mid: 0.22,
  rim: 0.62,
  hollow: 0.5,
  sheen: 0.3,
  moss: 0.3,
  mossDark: 0.45,
  stoneTint: 0.4,
  stoneDark: 0.3,
  stoneLight: 0.04,
  gap: 0.7,
  drag: 0.25,
  spore: 0.12,
});
const GAP_WIDTH = 5;
const DRAGS = Object.freeze({ count: 14, steps: 4, reach: 60, halo: 8, core: 2.4, haloAlpha: 0.08, coreAlpha: 0.22 });
const HOLLOW_COUNT = 46;
const MOSS_COUNT = 54;
const SPORE_COUNT = 90;

function bogPalette(recipe) {
  const { dominant, secondaryA, secondaryB, accent } = recipe;
  const stoneBase = mixHex(dominant, secondaryA, BOG_MIX.stoneTint);
  return {
    centre: mixHex(dominant, WHITE, BOG_MIX.centre),
    mid: mixHex(dominant, BLACK, BOG_MIX.mid),
    rim: mixHex(dominant, BLACK, BOG_MIX.rim),
    hollow: mixHex(dominant, BLACK, BOG_MIX.hollow),
    sheen: mixHex(secondaryB, dominant, BOG_MIX.sheen),
    moss: mixHex(secondaryA, dominant, BOG_MIX.moss),
    mossDark: mixHex(secondaryA, BLACK, BOG_MIX.mossDark),
    drag: mixHex(dominant, BLACK, BOG_MIX.drag),
    spore: mixHex(accent, dominant, BOG_MIX.spore),
    crack: mixHex(dominant, BLACK, BOG_MIX.stoneDark),
    stone: {
      field: mixHex(dominant, BLACK, BOG_MIX.mid),
      light: mixHex(stoneBase, WHITE, BOG_MIX.stoneLight),
      mid: stoneBase,
      dark: mixHex(stoneBase, BLACK, BOG_MIX.stoneDark),
      hi: mixHex(secondaryA, dominant, BOG_MIX.stoneTint),
      gap: mixHex(dominant, BLACK, BOG_MIX.gap),
      gapWidth: GAP_WIDTH,
    },
  };
}

function paintMud(ctx, size, rand, pal) {
  paintGradientBase(ctx, size, [[0, pal.centre], [0.55, pal.mid], [1, pal.rim]]);
  paintBlobs(ctx, size, rand, [pal.mid, pal.centre, pal.rim, pal.drag], 90, [40, 150], 0.2);
  paintBrushStrokes(ctx, size, rand, [pal.mid, pal.rim], 120, 0.14);
}

// Dark wet hollows with a dull sheen on the top edge: puddles of standing sludge between the stones.
function paintHollows(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < HOLLOW_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION, 0.47);
    const radius = (10 + rand() * 24) * unit;
    softBlob(ctx, x, y, radius, pal.hollow, 0.55);
    softBlob(ctx, x - radius * 0.2, y - radius * 0.25, radius * 0.45, pal.sheen, 0.22);
  }
}

// Clumps of moss: soft dark-green patches with lighter flecks on them.
function paintMoss(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < MOSS_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION, 0.48);
    const radius = (6 + rand() * 14) * unit;
    softBlob(ctx, x, y, radius, pal.mossDark, 0.5);
    softBlob(ctx, x + radius * 0.2, y - radius * 0.1, radius * 0.5, pal.moss, 0.45);
  }
}

// Specks of toxic light settled on the mud: tiny bright spots, a few with a soft halo.
function paintSpores(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < SPORE_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.02, 0.48);
    if (i % 6 === 0) softBlob(ctx, x, y, 7 * unit, pal.spore, 0.14);
    ctx.fillStyle = css(pal.spore, 0.35 + rand() * 0.45);
    ctx.beginPath();
    ctx.arc(x, y, (0.8 + rand() * 1.6) * unit, 0, TAU);
    ctx.fill();
  }
}

export function paintBog(ctx, size, scene) {
  const rand = seededRand(scene.seed);
  const pal = bogPalette(scene.recipe);
  const slabs = slabsFor('bog', scene);
  paintMud(ctx, size, rand, pal);
  paintPondBank(ctx, size, pal.mossDark, scene.liquid);
  paintWanderingLines(ctx, size, rand, pal.drag, DRAGS);
  paintHollows(ctx, size, rand, pal);
  paintSlabs(ctx, slabs, size, pal.stone, rand);
  paintCracks(ctx, slabs, size, rand, pal.crack, false);
  paintMoss(ctx, size, rand, pal);
  paintSpores(ctx, size, rand, pal);
  paintVignette(ctx, size, pal.rim, 0.5);
}
