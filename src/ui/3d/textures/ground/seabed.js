// Seabed layout (chapter 6): pale sand combed into long curving ripples by the tide, with shell chips, pebbles and a few
// sunken plank ends near the rim. No flagstones. Every colour comes from the scene recipe: the sand sits between
// secondaryA (warm stone) and dominant (teal water), the chips are the accent.
import { css, mixHex } from '../../palette.js';
import { seededRand } from '../core.js';
import { BLACK, TAU, WHITE } from '../../constants.js';
import { CLEAR_FRACTION, REFERENCE_SIZE, outsidePoint, paintBlobs, paintGradientBase, paintVignette } from './brushes.js';

const RIPPLE = { gap: 17, step: 12, bend: 26, wobble: 5, breakChance: 0.16 };
const CHIP_COUNT = 120;
const PEBBLE_COUNT = 90;
const PLANK_COUNT = 9;
const BUMP_FIELD = '#808080';

// Shared by the painted floor and the dunes round it, so the seam between them does not show.
export function sandColours({ dominant, secondaryA, accent }) {
  const sand = mixHex(dominant, secondaryA, 0.68);
  return {
    light: mixHex(sand, WHITE, 0.2),
    mid: sand,
    slope: mixHex(sand, WHITE, 0.16), // the dunes' own colours: a little lighter, because their ripple map darkens them
    crest: mixHex(sand, WHITE, 0.42),
    dark: mixHex(sand, BLACK, 0.3),
    deep: mixHex(mixHex(dominant, sand, 0.35), BLACK, 0.35),
    chip: mixHex(accent, WHITE, 0.35),
    wood: mixHex(secondaryA, BLACK, 0.68),
  };
}

// Broken wavy lines across the whole floor: [{ x, y } ...] per stroke, in pixels. Same seed, same ripples at any size.
function rippleStrokes(size, seed) {
  const rand = seededRand(seed);
  const unit = size / REFERENCE_SIZE;
  const strokes = [];
  for (let base = -RIPPLE.bend; base < REFERENCE_SIZE + RIPPLE.bend; base += RIPPLE.gap) {
    const phase = rand() * 0.8;
    let stroke = [];
    for (let x = 0; x <= REFERENCE_SIZE; x += RIPPLE.step) {
      const y = base + Math.sin(x * 0.006 + base * 0.004 + seed) * RIPPLE.bend + Math.sin(x * 0.027 + phase + base * 0.05) * RIPPLE.wobble;
      stroke.push([x * unit, y * unit]);
      if (rand() < RIPPLE.breakChance) { strokes.push(stroke); stroke = []; x += RIPPLE.step; }
    }
    strokes.push(stroke);
  }
  return strokes.filter((stroke) => stroke.length > 1);
}

function drawStrokes(ctx, strokes, shift, width, style) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  strokes.forEach((stroke) => {
    ctx.beginPath();
    stroke.forEach(([x, y]) => ctx.lineTo(x, y + shift));
    ctx.stroke();
  });
}

function scatterDots(ctx, size, rand, { count, min, max, colour, alpha }) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < count; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION * 0.8, 0.48);
    const radius = (min + rand() * (max - min)) * unit;
    const turn = rand() * TAU;
    ctx.fillStyle = css(BLACK, 0.2);
    ctx.beginPath(); ctx.ellipse(x + unit * 1.5, y + unit * 2, radius, radius * 0.7, turn, 0, TAU); ctx.fill();
    ctx.fillStyle = css(colour, alpha);
    ctx.beginPath(); ctx.ellipse(x, y, radius, radius * 0.7, turn, 0, TAU); ctx.fill();
  }
}

function paintPlankEnds(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < PLANK_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.03, 0.42);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * TAU);
    const [w, h] = [(50 + rand() * 60) * unit, 13 * unit];
    ctx.fillStyle = css(pal.dark, 0.6);
    ctx.fillRect(-w / 2 - 2 * unit, -h / 2 + 3 * unit, w + 4 * unit, h);
    ctx.fillStyle = css(pal.wood, 0.85);
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

export function paintSeabed(ctx, size, scene) {
  const rand = seededRand(scene.seed);
  const pal = sandColours(scene.recipe);
  const unit = size / REFERENCE_SIZE;
  paintGradientBase(ctx, size, [[0, mixHex(pal.light, pal.mid, 0.4)], [0.42, pal.mid], [1, pal.mid]]);
  paintBlobs(ctx, size, rand, [pal.light, pal.dark, pal.mid, pal.deep], 70, [50, 160], 0.16);
  const strokes = rippleStrokes(size, scene.seed);
  drawStrokes(ctx, strokes, 0, 5 * unit, css(pal.dark, 0.22));
  drawStrokes(ctx, strokes, -4 * unit, 3 * unit, css(pal.light, 0.26));
  paintPlankEnds(ctx, size, rand, pal);
  scatterDots(ctx, size, rand, { count: PEBBLE_COUNT, min: 2, max: 6, colour: pal.dark, alpha: 0.8 });
  scatterDots(ctx, size, rand, { count: CHIP_COUNT, min: 1.4, max: 4, colour: pal.chip, alpha: 0.75 });
  paintVignette(ctx, size, pal.mid, 0.5);
}

export function paintSeabedBump(ctx, size, scene) {
  const unit = size / REFERENCE_SIZE;
  ctx.fillStyle = BUMP_FIELD;
  ctx.fillRect(0, 0, size, size);
  const strokes = rippleStrokes(size, scene.seed);
  drawStrokes(ctx, strokes, 0, 7 * unit, 'rgba(60,60,60,0.55)');
  drawStrokes(ctx, strokes, -6 * unit, 6 * unit, 'rgba(190,190,190,0.55)');
}
