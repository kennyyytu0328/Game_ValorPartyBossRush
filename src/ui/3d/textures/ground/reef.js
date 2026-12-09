// Reef layout (chapter 6): the floor of a sunken ruin. Dark teal silt over old flagstones that are half buried, long
// sand ripples, a web of caustic light that wanders over the whole floor and a scatter of coral-pink shell chips and
// bubbles. Every colour comes from the scene recipe: dominant is the silt, secondaryA the pale stone, secondaryB the
// caustic light, accent the coral chips.
import { css, mixHex } from '../../palette.js';
import { seededRand } from '../core.js';
import { BLACK, TAU, WHITE } from '../../constants.js';
import {
  CLEAR_FRACTION, REFERENCE_SIZE, outsidePoint, paintBlobs, paintGradientBase, paintPondBank, paintVignette,
  paintWanderingLines, softBlob,
} from './brushes.js';
import { slabsFor, paintCracks, paintSlabs } from './slabs.js';

const REEF_MIX = Object.freeze({
  centre: 0.02,
  mid: 0.2,
  rim: 0.6,
  haze: 0.12,
  stoneTint: 0.35,
  stoneDark: 0.32,
  stoneLight: 0.08,
  gap: 0.7,
  ripple: 0.45,
  caustic: 0.5,
  chip: 0.15,
});
const GAP_WIDTH = 4;
const RIPPLES = Object.freeze({ count: 18, steps: 4, reach: 52, halo: 7, core: 1.8, haloAlpha: 0.06, coreAlpha: 0.22 });
const CAUSTICS = Object.freeze({ count: 34, steps: 5, reach: 34, halo: 5, core: 1.4, haloAlpha: 0.1, coreAlpha: 0.5 });
const CHIP_COUNT = 110;
const BUBBLE_COUNT = 36;

function reefPalette(recipe) {
  const { dominant, secondaryA, secondaryB, accent } = recipe;
  const stoneBase = mixHex(dominant, secondaryA, REEF_MIX.stoneTint);
  return {
    centre: mixHex(dominant, WHITE, REEF_MIX.centre),
    mid: mixHex(dominant, BLACK, REEF_MIX.mid),
    rim: mixHex(dominant, BLACK, REEF_MIX.rim),
    haze: mixHex(dominant, secondaryB, REEF_MIX.haze),
    ripple: mixHex(dominant, WHITE, REEF_MIX.ripple),
    caustic: mixHex(secondaryB, WHITE, REEF_MIX.caustic),
    chip: mixHex(accent, dominant, REEF_MIX.chip),
    crack: mixHex(dominant, BLACK, REEF_MIX.stoneDark),
    stone: {
      field: mixHex(dominant, BLACK, REEF_MIX.mid),
      light: mixHex(stoneBase, WHITE, REEF_MIX.stoneLight),
      mid: stoneBase,
      dark: mixHex(stoneBase, BLACK, REEF_MIX.stoneDark),
      hi: mixHex(secondaryA, dominant, REEF_MIX.stoneTint),
      gap: mixHex(dominant, BLACK, REEF_MIX.gap),
      gapWidth: GAP_WIDTH,
    },
  };
}

function paintSilt(ctx, size, rand, pal) {
  paintGradientBase(ctx, size, [[0, pal.centre], [0.55, pal.mid], [1, pal.rim]]);
  paintBlobs(ctx, size, rand, [pal.haze, pal.mid, pal.centre, pal.rim], 80, [60, 170], 0.18);
}

// Tiny coral-pink chips of shell and broken coral lying on the outer floor.
function paintChips(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < CHIP_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION, 0.48);
    ctx.fillStyle = css(pal.chip, 0.35 + rand() * 0.4);
    ctx.beginPath();
    ctx.ellipse(x, y, (1 + rand() * 2.2) * unit, (0.8 + rand() * 1.4) * unit, rand() * TAU, 0, TAU);
    ctx.fill();
  }
}

// Rings of pale bubbles frozen mid-rise: a soft blob with a bright edge.
function paintBubbles(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < BUBBLE_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.02, 0.47);
    const radius = (2.5 + rand() * 4.5) * unit;
    softBlob(ctx, x, y, radius * 2, pal.caustic, 0.1);
    ctx.strokeStyle = css(pal.caustic, 0.45);
    ctx.lineWidth = 1.1 * unit;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.stroke();
  }
}

// A soft pool of light from the surface over the middle of the floor.
function paintSurfaceLight(ctx, size, pal) {
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * 0.32);
  g.addColorStop(0, css(pal.caustic, 0.1));
  g.addColorStop(1, css(pal.caustic, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
}

export function paintReef(ctx, size, scene) {
  const rand = seededRand(scene.seed);
  const pal = reefPalette(scene.recipe);
  const slabs = slabsFor('reef', scene);
  paintSilt(ctx, size, rand, pal);
  paintPondBank(ctx, size, pal.haze, scene.liquid);
  paintWanderingLines(ctx, size, rand, pal.ripple, RIPPLES);
  paintSlabs(ctx, slabs, size, pal.stone, rand);
  paintCracks(ctx, slabs, size, rand, pal.crack, false);
  paintWanderingLines(ctx, size, rand, pal.caustic, CAUSTICS);
  paintChips(ctx, size, rand, pal);
  paintBubbles(ctx, size, rand, pal);
  paintSurfaceLight(ctx, size, pal);
  paintVignette(ctx, size, pal.rim, 0.45);
}
