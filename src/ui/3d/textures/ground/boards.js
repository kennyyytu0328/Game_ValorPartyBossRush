// Boardwalk layout (chapter 7): a round deck of crooked planks over the mire, worn pale in the middle, mossy and wet
// toward its edge. Outside the deck only dark water is painted: an arena covers it with its terrain, a showcase shows
// it. Every colour comes from the scene recipe: the wood is dominant, the moss secondaryA, the spores the accent.
import { css, mixHex } from '../../palette.js';
import { seededRand } from '../core.js';
import { ARENA_DISC_RADIUS, BLACK, TAU, WHITE } from '../../constants.js';
import { CLEAR_FRACTION, REFERENCE_SIZE, outsidePoint, paintBlobs, paintGradientBase, softBlob } from './brushes.js';

export const DECK_RADIUS = 9.1; // world units: covers the longest plank ends of terrain/boardwalk.js
export const PLANK_WIDTH = 0.82;
export const PLANK_ROWS = 23; // odd: the middle plank lies across the centre of the deck
const DECK_SHARE = DECK_RADIUS / (ARENA_DISC_RADIUS * 2);
const GAP = 4.5;
const GRAINS = 5;
const JOINT = { min: 0.16, max: 0.34 };
const MOSS_COUNT = 40;
const SPORE_COUNT = 60;
const BUMP_TOP = '#a8a8a8';
const BUMP_GAP = '#303030';

// Shared by the painted deck and the posts round it (terrain/boardwalk.js).
export function boardColours({ dominant, secondaryA, secondaryB, accent, liquidColor }) {
  const wood = mixHex(dominant, WHITE, 0.2);
  return {
    wood,
    pale: mixHex(wood, WHITE, 0.2),
    dark: mixHex(wood, BLACK, 0.26),
    gap: mixHex(dominant, BLACK, 0.72),
    moss: mixHex(secondaryA, wood, 0.25),
    wet: mixHex(mixHex(dominant, secondaryB, 0.4), BLACK, 0.4),
    water: mixHex(liquidColor, BLACK, 0.2),
    spore: accent,
  };
}

// Planks as rows across the deck: [{ y, height, joints: [x ...], tilt }] in pixels. Same seed, same planks at any size.
function plankRows(size, seed) {
  const rand = seededRand(seed);
  const height = (PLANK_WIDTH / (ARENA_DISC_RADIUS * 2)) * size;
  const count = PLANK_ROWS;
  return Array.from({ length: count }, (_, i) => {
    const joints = [];
    for (let x = size * (0.5 - DECK_SHARE) + rand() * 0.15 * size; x < size * (0.5 + DECK_SHARE); x += size * (JOINT.min + rand() * (JOINT.max - JOINT.min))) joints.push(x);
    return { y: size * 0.5 + (i - (count - 1) / 2) * height, height, joints, tilt: (rand() - 0.5) * 0.008, shade: rand(), tones: joints.map(() => rand()) };
  });
}

function clipToDeck(ctx, size) {
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, DECK_SHARE * size, 0, TAU);
  ctx.clip();
}

function eachBoard(rows, size, draw) {
  rows.forEach((row) => {
    const edges = [0, ...row.joints, size];
    for (let i = 0; i < edges.length - 1; i += 1) draw(row, edges[i], edges[i + 1], row.tones[i] ?? row.shade);
  });
}

function paintBoards(ctx, size, rand, pal, rows) {
  const unit = size / REFERENCE_SIZE;
  ctx.fillStyle = css(pal.gap);
  ctx.fillRect(0, 0, size, size);
  eachBoard(rows, size, ({ y, height, tilt }, from, to, tone) => {
    ctx.save();
    ctx.translate((from + to) / 2, y);
    ctx.rotate(tilt + (tone - 0.5) * 0.012);
    const [w, h] = [to - from - GAP * unit, height - GAP * unit];
    ctx.fillStyle = css(tone < 0.5 ? mixHex(pal.dark, pal.wood, tone * 2) : mixHex(pal.wood, pal.pale, tone * 2 - 1));
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = css(pal.pale, 0.35);
    ctx.fillRect(-w / 2, -h / 2, w, 2.5 * unit);
    ctx.strokeStyle = css(pal.dark, 0.4);
    ctx.lineWidth = 1.3 * unit;
    for (let i = 0; i < GRAINS; i += 1) {
      const at = -h / 2 + ((i + 0.6) / GRAINS) * h;
      const bend = (rand() - 0.5) * 7 * unit;
      ctx.beginPath();
      ctx.moveTo(-w / 2, at);
      ctx.quadraticCurveTo(0, at + bend, w / 2, at);
      ctx.stroke();
    }
    ctx.fillStyle = css(pal.gap, 0.8);
    [-1, 1].forEach((side) => { ctx.beginPath(); ctx.arc(side * (w / 2 - 7 * unit), 0, 2.6 * unit, 0, TAU); ctx.fill(); });
    ctx.restore();
  });
}

function paintWear(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  softBlob(ctx, size / 2, size / 2, size * CLEAR_FRACTION, pal.pale, 0.28);
  for (let i = 0; i < MOSS_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION * 0.72, DECK_SHARE);
    softBlob(ctx, x, y, (10 + rand() * 24) * unit, i % 3 ? pal.moss : pal.wet, 0.42);
  }
  for (let i = 0; i < SPORE_COUNT; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION * 0.7, DECK_SHARE);
    ctx.fillStyle = css(pal.spore, 0.3 + rand() * 0.4);
    ctx.beginPath(); ctx.arc(x, y, (0.8 + rand() * 1.6) * unit, 0, TAU); ctx.fill();
  }
}

export function paintBoardwalk(ctx, size, scene) {
  const rand = seededRand(scene.seed);
  const pal = boardColours(scene.recipe);
  paintGradientBase(ctx, size, [[0, pal.water], [1, mixHex(pal.water, BLACK, 0.35)]]);
  paintBlobs(ctx, size, rand, [pal.wet, pal.moss, pal.water], 50, [40, 130], 0.2);
  ctx.save();
  clipToDeck(ctx, size);
  paintBoards(ctx, size, rand, pal, plankRows(size, scene.slabSeed));
  paintWear(ctx, size, rand, pal);
  ctx.restore();
}

export function paintBoardwalkBump(ctx, size, scene) {
  const unit = size / REFERENCE_SIZE;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  clipToDeck(ctx, size);
  ctx.fillStyle = BUMP_GAP;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = BUMP_TOP;
  eachBoard(plankRows(size, scene.slabSeed), size, ({ y, height }, from, to) => {
    ctx.fillRect(from + GAP * unit * 0.5, y - height / 2 + GAP * unit * 0.5, to - from - GAP * unit, height - GAP * unit);
  });
  ctx.restore();
}
