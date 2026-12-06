// Camp layout (1-3): a goblin yard of trodden earth that frays into dry grass, a ring of set stones, cart ruts,
// footprints, scorch marks under the braziers and scraps of cloth. Every colour comes from the scene recipe.
import { css, mixHex } from '../../palette.js';
import { seededRand } from '../core.js';
import { BLACK, TAU, WHITE } from '../../constants.js';
import { worldLengthToCanvas } from '../../stream-arc.js';
import {
  CLEAR_FRACTION, REFERENCE_SIZE, lerp, outsidePoint, paintBlobs, paintBrushStrokes, paintGradientBase, paintPondBank,
  paintVignette, polar, propSpotsOnCanvas, scatter, softBlob,
} from './brushes.js';
import { slabsFor, paintCracks, paintSlabs } from './slabs.js';

// How far each camp colour is pulled towards black, white or a neighbour, from the recipe colours.
const CAMP_MIX = Object.freeze({
  dirtKey: 0.3,
  dirtDark: 0.35,
  dirtDeep: 0.6,
  fringe: 0.55,
  grassDark: 0.4,
  grassKey: 0.2,
  mudLiquid: 0.3,
  stoneLight: 0.4,
  stoneDark: 0.45,
  stoneHi: 0.62,
  stoneGap: 0.6,
  scorch: 0.8,
});
const SCORCH_RADIUS = 1.5; // world units
const RUT_HEADINGS = [0.9, 2.5, 4.4];
const FOOTPRINTS = 150;
const TUFTS = 52;
const PEBBLES = 90;
const SCRAPS = 16;

function campPalette(recipe) {
  const { dominant, secondaryA, secondaryB, accent, liquidColor, key } = recipe;
  const dirt = secondaryA;
  const dirtLight = mixHex(dirt, key.color, CAMP_MIX.dirtKey);
  const dirtDark = mixHex(dirt, BLACK, CAMP_MIX.dirtDark);
  const grassDark = mixHex(dominant, BLACK, CAMP_MIX.grassDark);
  return {
    dirt,
    dirtLight,
    dirtDark,
    dirtDeep: mixHex(dirt, BLACK, CAMP_MIX.dirtDeep),
    fringe: mixHex(dirt, dominant, CAMP_MIX.fringe),
    grass: dominant,
    grassDark,
    grassLight: mixHex(dominant, key.color, CAMP_MIX.grassKey),
    mud: mixHex(dirtDark, liquidColor, CAMP_MIX.mudLiquid),
    ember: secondaryB,
    cloth: accent,
    ash: mixHex(dirtDark, BLACK, CAMP_MIX.scorch),
    sun: key.color,
    stone: {
      field: dirt,
      light: mixHex(dirt, WHITE, CAMP_MIX.stoneLight),
      mid: mixHex(dirt, WHITE, CAMP_MIX.stoneLight / 2),
      dark: mixHex(dirt, BLACK, CAMP_MIX.stoneDark),
      hi: mixHex(dirt, WHITE, CAMP_MIX.stoneHi),
      gap: mixHex(dirtDark, BLACK, CAMP_MIX.stoneGap),
      gapWidth: 6,
    },
  };
}

// Earth at the middle, fraying into grass towards the rim; patches of both break the circle up.
function paintCampTerrain(ctx, size, rand, pal) {
  paintGradientBase(ctx, size, [[0, pal.dirtLight], [0.5, pal.dirt], [0.7, pal.fringe], [0.88, pal.grass], [1, pal.grassDark]]);
  paintBlobs(ctx, size, rand, [pal.grass, pal.grassLight, pal.dirtDark, pal.fringe, pal.grassDark], 110, [50, 150], 0.34);
  paintBrushStrokes(ctx, size, rand, [pal.grassLight, pal.grassDark, pal.dirtDark], 1400, 0.3);
}

// Wheel ruts: dark double lines running out from the yard along three headings.
function paintRuts(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  ctx.lineCap = 'round';
  RUT_HEADINGS.forEach((heading) => {
    [-1, 1].forEach((side) => {
      ctx.beginPath();
      for (let i = 0; i <= 20; i += 1) {
        const t = i / 20;
        const [x, y] = polar(size, lerp(0.2, 0.49, t), heading + side * 0.025 + 0.1 * Math.sin(t * 4) + scatter(rand) * 0.004);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.lineWidth = 7 * unit;
      ctx.strokeStyle = css(pal.dirtDark, 0.4);
      ctx.stroke();
    });
  });
}

function paintFootprints(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < FOOTPRINTS; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION - 0.02, 0.4);
    ctx.fillStyle = css(pal.dirtDark, 0.35);
    ctx.beginPath();
    ctx.ellipse(x, y, (3 + rand() * 2) * unit, (5 + rand() * 2) * unit, rand() * Math.PI, 0, TAU);
    ctx.fill();
  }
}

// Burnt ground under every brazier: a soft dark patch with a few embers left in it.
function paintScorch(ctx, size, rand, pal, scene) {
  const unit = size / REFERENCE_SIZE;
  const radius = worldLengthToCanvas(SCORCH_RADIUS) * size;
  propSpotsOnCanvas(scene, 'braziers', size).forEach(([x, y]) => {
    softBlob(ctx, x, y, radius * 1.4, pal.ash, 0.5);
    softBlob(ctx, x, y, radius * 0.8, pal.ash, 0.55);
    for (let i = 0; i < 7; i += 1) {
      ctx.fillStyle = css(pal.ember, 0.5 + rand() * 0.4);
      ctx.beginPath();
      ctx.arc(x + scatter(rand) * radius, y + scatter(rand) * radius, (1 + rand() * 1.4) * unit, 0, TAU);
      ctx.fill();
    }
  });
}

function paintTuft(ctx, x, y, rand, pal, unit) {
  const blades = 7 + Math.floor(rand() * 5);
  ctx.lineCap = 'round';
  for (let i = 0; i < blades; i += 1) {
    const lean = (i / (blades - 1) - 0.5) * 2;
    const height = (13 + rand() * 11) * unit;
    ctx.strokeStyle = css(i % 2 ? pal.grassDark : pal.grassLight);
    ctx.lineWidth = (2 + rand()) * unit;
    ctx.beginPath();
    ctx.moveTo(x + lean * 3 * unit, y);
    ctx.quadraticCurveTo(x + lean * 4 * unit, y - height * 0.6, x + lean * 11 * unit, y - height);
    ctx.stroke();
  }
}

function paintTufts(ctx, size, rand, pal) {
  for (let i = 0; i < TUFTS; i += 1) {
    const [x, y] = outsidePoint(rand, size, 0.3, 0.47);
    paintTuft(ctx, x, y, rand, pal, size / REFERENCE_SIZE);
  }
}

function paintPebbles(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < PEBBLES; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION, 0.47);
    ctx.fillStyle = css(i % 3 ? pal.stone.light : pal.stone.dark, 0.9);
    ctx.beginPath();
    ctx.ellipse(x, y, (2.4 + rand() * 3) * unit, (1.8 + rand() * 2) * unit, rand() * Math.PI, 0, TAU);
    ctx.fill();
  }
}

// Scraps of cloth the goblins dropped: small tilted rags in the accent colour and the fire colour.
function paintScraps(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < SCRAPS; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.02, 0.45);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * TAU);
    ctx.fillStyle = css(i % 3 ? pal.cloth : pal.ember, 0.9);
    ctx.fillRect(-4 * unit, -2 * unit, (6 + rand() * 4) * unit, (3 + rand() * 2) * unit);
    ctx.restore();
  }
}

function paintCampLight(ctx, size, pal) {
  softBlob(ctx, size * 0.38, size * 0.3, size * 0.7, pal.sun, 0.18);
  paintVignette(ctx, size, pal.grassDark, 0.5);
}

export function paintCamp(ctx, size, scene) {
  const rand = seededRand(scene.seed);
  const pal = campPalette(scene.recipe);
  const slabs = slabsFor('camp', scene);
  paintCampTerrain(ctx, size, rand, pal);
  paintPondBank(ctx, size, pal.mud, scene.liquid);
  paintRuts(ctx, size, rand, pal);
  paintFootprints(ctx, size, rand, pal);
  paintSlabs(ctx, slabs, size, pal.stone, rand);
  paintCracks(ctx, slabs, size, rand, pal.stone.gap, false);
  paintScorch(ctx, size, rand, pal, scene);
  paintTufts(ctx, size, rand, pal);
  paintPebbles(ctx, size, rand, pal);
  paintScraps(ctx, size, rand, pal);
  paintCampLight(ctx, size, pal);
}
