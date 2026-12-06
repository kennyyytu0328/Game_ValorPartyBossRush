// Cave layout (1-2): a mossy floor with violet flagstones, daylight pooling under the roof holes, glowing
// mycelium veins in the cracks, spore specks and tiny pink caps. Every colour comes from the scene recipe.
import { css, mixHex } from '../../palette.js';
import { seededRand } from '../core.js';
import { BLACK, TAU, WHITE } from '../../constants.js';
import { worldLengthToCanvas } from '../../stream-arc.js';
import {
  CLEAR_FRACTION, REFERENCE_SIZE, outsidePoint, paintBlobs, paintBrushStrokes, paintGradientBase, paintPondBank,
  paintVignette, propSpotsOnCanvas, scatter, softBlob,
} from './brushes.js';
import { slabsFor, paintCracks, paintSlabs } from './slabs.js';

// How far each cave colour is pulled towards black, white or a neighbour, from the recipe colours.
const CAVE_MIX = Object.freeze({
  shadeDarken: 0.55,
  shadeViolet: 0.15,
  deepDarken: 0.35,
  litKey: 0.3,
  mossLightKey: 0.25,
  mossDarkShade: 0.65,
  dampLiquid: 0.3,
  dampDeep: 0.4,
  stoneField: 0.3,
  stoneLight: 0.3,
  stoneDark: 0.45,
  stoneHi: 0.55,
  stoneGap: 0.5,
});
const SHAFT_POOL_RADIUS = 2.6; // world units
const SHAFT_POOL_ALPHA = 0.5;
const CENTRE_LIGHT_ALPHA = 0.14;
const VEIN_COUNT = 26;
const SPORE_COUNT = 420;
const CAP_COUNT = 26;

function cavePalette(recipe) {
  const { dominant, secondaryA, secondaryB, accent, particleColor, liquidColor, key } = recipe;
  const shade = mixHex(mixHex(dominant, BLACK, CAVE_MIX.shadeDarken), secondaryA, CAVE_MIX.shadeViolet);
  const deep = mixHex(shade, BLACK, CAVE_MIX.deepDarken);
  return {
    lit: mixHex(dominant, key.color, CAVE_MIX.litKey),
    mossLight: mixHex(dominant, key.color, CAVE_MIX.mossLightKey),
    moss: dominant,
    mossDark: mixHex(dominant, shade, CAVE_MIX.mossDarkShade),
    deep,
    shade,
    damp: mixHex(mixHex(dominant, liquidColor, CAVE_MIX.dampLiquid), deep, CAVE_MIX.dampDeep),
    violet: secondaryA,
    glow: secondaryB,
    bloom: accent,
    spore: particleColor,
    sun: key.color,
    stone: {
      field: mixHex(dominant, secondaryA, CAVE_MIX.stoneField),
      light: mixHex(secondaryA, WHITE, CAVE_MIX.stoneLight),
      mid: secondaryA,
      dark: mixHex(secondaryA, deep, CAVE_MIX.stoneDark),
      hi: mixHex(secondaryA, WHITE, CAVE_MIX.stoneHi),
      gap: mixHex(deep, BLACK, CAVE_MIX.stoneGap),
      gapWidth: 6,
    },
  };
}

function paintCaveTerrain(ctx, size, rand, pal) {
  paintGradientBase(ctx, size, [[0, pal.lit], [0.6, pal.moss], [1, pal.mossDark]]);
  paintBlobs(ctx, size, rand, [pal.mossLight, pal.mossDark, pal.violet, pal.moss, pal.shade], 120, [60, 170], 0.26);
  paintBrushStrokes(ctx, size, rand, [pal.mossLight, pal.mossDark, pal.deep], 1500, 0.32);
}

// Daylight falling through the roof: a pale pool under each light shaft and a faint wash over the middle.
function paintDaylight(ctx, size, pal, scene) {
  const radius = worldLengthToCanvas(SHAFT_POOL_RADIUS) * size;
  propSpotsOnCanvas(scene, 'shafts', size).forEach(([x, y]) => {
    softBlob(ctx, x, y, radius, pal.sun, SHAFT_POOL_ALPHA);
    softBlob(ctx, x, y, radius * 0.55, WHITE, SHAFT_POOL_ALPHA * 0.5);
  });
  softBlob(ctx, size / 2, size / 2, size * 0.3, pal.sun, CENTRE_LIGHT_ALPHA);
}

// Thin glowing veins that wander across the outer ground.
function paintVeins(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < VEIN_COUNT; i += 1) {
    let [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.04, 0.47);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let step = 0; step < 5; step += 1) {
      x += scatter(rand) * 46 * unit;
      y += scatter(rand) * 46 * unit;
      ctx.lineTo(x, y);
    }
    ctx.lineWidth = 5 * unit;
    ctx.strokeStyle = css(pal.glow, 0.12);
    ctx.stroke();
    ctx.lineWidth = 1.6 * unit;
    ctx.strokeStyle = css(pal.glow, 0.7);
    ctx.stroke();
  }
}

function paintSpores(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < SPORE_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION, 0.49);
    ctx.fillStyle = css(i % 5 === 0 ? pal.glow : pal.spore, 0.35 + rand() * 0.5);
    ctx.beginPath();
    ctx.arc(x, y, (0.9 + rand() * 1.7) * unit, 0, TAU);
    ctx.fill();
  }
}

// Tiny mushroom caps seen from the side: a stalk and a half-round cap.
function paintTinyCap(ctx, x, y, unit, pal, tint) {
  ctx.fillStyle = css(pal.stone.light, 0.9);
  ctx.fillRect(x - 1.2 * unit, y - 3 * unit, 2.4 * unit, 5 * unit);
  ctx.fillStyle = css(tint, 0.95);
  ctx.beginPath();
  ctx.arc(x, y - 3 * unit, 5 * unit, Math.PI, TAU);
  ctx.fill();
  softBlob(ctx, x, y - 3 * unit, 11 * unit, tint, 0.16);
}

function paintTinyCaps(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < CAP_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.03, 0.46);
    paintTinyCap(ctx, x, y, unit, pal, i % 3 === 0 ? pal.violet : pal.bloom);
  }
}

export function paintCave(ctx, size, scene) {
  const rand = seededRand(scene.seed);
  const pal = cavePalette(scene.recipe);
  const slabs = slabsFor('cave', scene);
  paintCaveTerrain(ctx, size, rand, pal);
  paintPondBank(ctx, size, pal.damp, scene.liquid);
  paintSlabs(ctx, slabs, size, pal.stone, rand);
  paintCracks(ctx, slabs, size, rand, pal.glow, true);
  paintVeins(ctx, size, rand, pal);
  paintSpores(ctx, size, rand, pal);
  paintTinyCaps(ctx, size, rand, pal);
  paintDaylight(ctx, size, pal, scene);
  paintVignette(ctx, size, pal.shade, 0.55);
}
