// Lake ice layout (chapter 3): a sheet of thick blue ice, darker where the water below is deep, with white cracks that run
// out from a few hard knocks, trapped bubbles, and snow blown across it that gathers at the rim. Every colour comes
// from the scene recipe: liquidColor and secondaryA the ice, dominant the snow.
import { css, mixHex } from '../../palette.js';
import { seededRand } from '../core.js';
import { ARENA_DISC_RADIUS, BLACK, TAU, WHITE } from '../../constants.js';
import { REFERENCE_SIZE, outsidePoint, paintBlobs, paintGradientBase, paintVignette, softBlob } from './brushes.js';

// Where the ice was struck, in world units, and how many cracks run from each.
const KNOCKS = { count: 5, from: 2.6, to: 7.4, rays: 6 };
const CRACK = { steps: 7, step: 0.62, wander: 0.55, branch: 0.35, width: 0.075 };
const RINGS = [[2.7, 0.06], [6.1, 0.07]]; // two pale rings, as if skated, that carry the fighting circle
const BUBBLES = 150;
const DRIFTS = 46;
const BUMP = { field: '#808080', crack: '#2c2c2c' };

const inPixels = (size) => (units) => (units / (ARENA_DISC_RADIUS * 2)) * size;

function icePalette({ dominant, secondaryA, liquidColor }) {
  const ice = mixHex(liquidColor, secondaryA, 0.4);
  return {
    light: mixHex(ice, WHITE, 0.12), mid: mixHex(ice, BLACK, 0.12), deep: mixHex(ice, BLACK, 0.34), crack: mixHex(ice, WHITE, 0.72), under: mixHex(ice, BLACK, 0.68), snow: mixHex(dominant, BLACK, 0.12), rim: mixHex(ice, BLACK, 0.28),
  };
}

// Broken lines in world units: [[x, z] ...] each. Same seed, same cracks at any size, so colour and bump agree.
function crackLines(seed) {
  const rand = seededRand(seed);
  const walk = (x, z, heading, steps) => {
    const points = [[x, z]];
    let turn = heading;
    for (let s = 0; s < steps; s += 1) {
      turn += (rand() - 0.5) * CRACK.wander;
      const [px, pz] = points[points.length - 1];
      points.push([px + Math.cos(turn) * CRACK.step, pz + Math.sin(turn) * CRACK.step]);
    }
    return { points, turn };
  };
  return Array.from({ length: KNOCKS.count }, (_, k) => {
    const at = ((k + rand() * 0.6) / KNOCKS.count) * TAU;
    const radius = KNOCKS.from + rand() * (KNOCKS.to - KNOCKS.from);
    return Array.from({ length: KNOCKS.rays }, (_unused, r) => {
      const main = walk(Math.cos(at) * radius, Math.sin(at) * radius, ((r + rand() * 0.5) / KNOCKS.rays) * TAU, CRACK.steps);
      const from = main.points[3];
      return rand() < CRACK.branch ? [main.points, walk(...from, main.turn + 0.9, 3).points] : [main.points];
    }).flat();
  }).flat();
}

function strokeCracks(ctx, px, lines, width, style, shift = 0) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = style;
  lines.forEach((points) => points.slice(1).forEach(([x, z], i) => {
    ctx.lineWidth = Math.max(1, px(width * (1 - i / points.length)));
    ctx.beginPath();
    ctx.moveTo(px(points[i][0]) + shift, px(points[i][1]) + shift);
    ctx.lineTo(px(x) + shift, px(z) + shift);
    ctx.stroke();
  }));
}

function paintBubbles(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < BUBBLES; i += 1) {
    const [x, y] = outsidePoint(rand, size, 0.02, 0.4);
    ctx.fillStyle = css(pal.crack, 0.12 + rand() * 0.25);
    ctx.beginPath();
    ctx.arc(x, y, (1 + rand() * 3.4) * unit, 0, TAU);
    ctx.fill();
  }
}

// Snow lies thin across the ice in streaks, and thick along the rim.
function paintSnowDrifts(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  const wind = rand() * TAU;
  for (let i = 0; i < DRIFTS; i += 1) {
    const [x, y] = outsidePoint(rand, size, 0.2, 0.42);
    ctx.fillStyle = css(pal.snow, 0.16 + rand() * 0.2);
    ctx.beginPath();
    ctx.ellipse(x, y, (30 + rand() * 60) * unit, (5 + rand() * 9) * unit, wind + (rand() - 0.5) * 0.4, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < DRIFTS; i += 1) {
    const [x, y] = outsidePoint(rand, size, 0.36, 0.42);
    softBlob(ctx, x, y, (34 + rand() * 44) * unit, pal.snow, 0.6);
  }
}

export function paintSnow(ctx, size, scene) {
  const rand = seededRand(scene.seed);
  const pal = icePalette(scene.recipe);
  const px = inPixels(size);
  const lines = crackLines(scene.slabSeed);
  paintGradientBase(ctx, size, [[0, pal.light], [0.55, pal.mid], [1, pal.rim]]);
  paintBlobs(ctx, size, rand, [pal.deep, pal.mid, pal.light], 70, [50, 150], 0.3);
  paintBubbles(ctx, size, rand, pal);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  RINGS.forEach(([radius, width]) => {
    ctx.strokeStyle = css(pal.crack, 0.55);
    ctx.lineWidth = px(width);
    ctx.beginPath(); ctx.arc(0, 0, px(radius), 0, TAU); ctx.stroke();
  });
  strokeCracks(ctx, px, lines, CRACK.width * 2.2, css(pal.under, 0.4), px(0.05));
  strokeCracks(ctx, px, lines, CRACK.width, css(pal.crack, 0.85));
  ctx.restore();
  paintSnowDrifts(ctx, size, rand, pal);
  paintVignette(ctx, size, pal.rim, 0.3);
}

export function paintSnowBump(ctx, size, scene) {
  const px = inPixels(size);
  ctx.fillStyle = BUMP.field;
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  strokeCracks(ctx, px, crackLines(scene.slabSeed), CRACK.width, BUMP.crack);
  ctx.restore();
}
