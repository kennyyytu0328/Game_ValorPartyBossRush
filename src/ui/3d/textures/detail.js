// Greyscale surface detail laid over a model's vertex colours (map) and raised by the same picture (bumpMap). Every
// kind stays light on average, so the colour underneath keeps its hue. Tiles repeat, and strokes wrap at the edges.
import { cached, finishTexture, makeCanvas, seededRand } from './core.js';
import { TAU } from '../constants.js';

const SIZE = 256;
const BASE = '#ececec';
const SEED = 77;

const grey = (value, alpha) => `rgba(${value},${value},${value},${alpha})`;

// Draws a shape at (x, y) and at every wrapped copy that reaches into the tile, so the texture repeats cleanly.
function wrapped(x, y, reach, draw) {
  for (const dx of [-SIZE, 0, SIZE]) {
    for (const dy of [-SIZE, 0, SIZE]) {
      const [cx, cy] = [x + dx, y + dy];
      if (cx > -reach && cx < SIZE + reach && cy > -reach && cy < SIZE + reach) draw(cx, cy);
    }
  }
}

function blots(ctx, rand, { count, size: [min, max], value, alpha }) {
  for (let i = 0; i < count; i += 1) {
    const radius = min + rand() * (max - min);
    const squash = 0.6 + rand() * 0.4;
    const turn = rand() * Math.PI;
    ctx.fillStyle = grey(value, alpha * (0.5 + rand() * 0.5));
    wrapped(rand() * SIZE, rand() * SIZE, radius, (x, y) => {
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius * squash, turn, 0, TAU);
      ctx.fill();
    });
  }
}

// Carapace: growth bands across the plate, mottling and pits.
function paintShell(ctx, rand) {
  blots(ctx, rand, { count: 40, size: [10, 34], value: 120, alpha: 0.16 });
  blots(ctx, rand, { count: 40, size: [6, 20], value: 255, alpha: 0.3 });
  for (let band = 0; band < 8; band += 1) {
    ctx.strokeStyle = grey(90, 0.28);
    ctx.lineWidth = 1.5 + rand() * 2;
    ctx.beginPath();
    for (let x = 0; x <= SIZE; x += 8) ctx.lineTo(x, (band + 0.5) * 32 + Math.sin((x / SIZE) * TAU * 2 + band) * 5);
    ctx.stroke();
  }
  blots(ctx, rand, { count: 150, size: [1, 2.6], value: 70, alpha: 0.4 });
}

// Skin: soft uneven tone with fine pores.
function paintSkin(ctx, rand) {
  blots(ctx, rand, { count: 50, size: [14, 40], value: 140, alpha: 0.1 });
  blots(ctx, rand, { count: 40, size: [8, 26], value: 255, alpha: 0.25 });
  blots(ctx, rand, { count: 200, size: [0.8, 1.8], value: 110, alpha: 0.22 });
}

const SCALE_COLUMNS = 10;
const SCALE_ROWS = 16;

// Overlapping scales: each has a dark lower rim and a light crown.
function paintScales(ctx, rand) {
  const width = SIZE / SCALE_COLUMNS;
  const height = SIZE / SCALE_ROWS;
  for (let row = SCALE_ROWS; row >= -1; row -= 1) {
    for (let col = -1; col <= SCALE_COLUMNS; col += 1) {
      const x = (col + (row % 2 ? 0.5 : 0)) * width;
      const y = row * height;
      const g = ctx.createRadialGradient(x, y, 1, x, y, width * 0.72);
      g.addColorStop(0, grey(255, 1));
      g.addColorStop(0.7, grey(222, 1));
      g.addColorStop(1, grey(128, 1));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, width * 0.68, 0, Math.PI);
      ctx.fill();
    }
  }
  blots(ctx, rand, { count: 30, size: [14, 34], value: 90, alpha: 0.1 });
}

// Barnacle and coral crust: crowded rimmed pits.
function paintBarnacle(ctx, rand) {
  blots(ctx, rand, { count: 40, size: [8, 22], value: 130, alpha: 0.2 });
  for (let i = 0; i < 70; i += 1) {
    const radius = 4 + rand() * 8;
    wrapped(rand() * SIZE, rand() * SIZE, radius * 1.4, (x, y) => {
      ctx.fillStyle = grey(255, 0.8);
      ctx.beginPath(); ctx.arc(x, y, radius * 1.3, 0, TAU); ctx.fill();
      ctx.fillStyle = grey(95, 0.75);
      ctx.beginPath(); ctx.arc(x, y, radius * 0.6, 0, TAU); ctx.fill();
    });
  }
}

// Sand: fine ripples with grain.
function paintSand(ctx, rand) {
  for (let row = 0; row < 16; row += 1) {
    for (const [shift, value, alpha, width] of [[0, 110, 0.3, 4], [-4, 255, 0.45, 3]]) {
      ctx.strokeStyle = grey(value, alpha);
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let x = 0; x <= SIZE; x += 8) ctx.lineTo(x, (row + 0.5) * 16 + shift + Math.sin((x / SIZE) * TAU * 2 + row * 0.8) * 4);
      ctx.stroke();
    }
  }
  blots(ctx, rand, { count: 30, size: [14, 40], value: 120, alpha: 0.12 });
  blots(ctx, rand, { count: 260, size: [0.7, 1.6], value: 90, alpha: 0.35 });
}

const DETAIL = Object.freeze({
  sand: { paint: paintSand, repeat: [1, 1] },
  shell: { paint: paintShell, repeat: [2, 1] },
  skin: { paint: paintSkin, repeat: [2, 2] },
  scales: { paint: paintScales, repeat: [2, 2] },
  barnacle: { paint: paintBarnacle, repeat: [2, 2] },
});

export function createDetailTexture(kind) {
  const spec = DETAIL[kind];
  if (!spec) throw new Error(`missing appearance: detail texture ${kind}`);
  return cached(`detail:${kind}`, () => {
    const { canvas, ctx } = makeCanvas(SIZE);
    ctx.fillStyle = BASE;
    ctx.fillRect(0, 0, SIZE, SIZE);
    spec.paint(ctx, seededRand(SEED));
    const [rx, ry] = spec.repeat;
    return finishTexture(canvas, { repeat: true, rx, ry });
  });
}

const WEB_CELLS = 34;
const WEB_TEXELS = 128; // soft light needs no more, and this runs while a battle loads
const WEB_STEP = SIZE / WEB_TEXELS;
const WEB_WIDTH = 9;
const WEB_BEND = 7;

// How much further the second nearest cell centre is than the nearest, measured round the edges of the tile. Plain
// numbers only: it runs for every texel.
function webGap(cells, px, py) {
  let near = Infinity;
  let next = Infinity;
  for (let i = 0; i < cells.length; i += 2) {
    let dx = Math.abs(px - cells[i]);
    let dy = Math.abs(py - cells[i + 1]);
    if (dx > SIZE / 2) dx = SIZE - dx;
    if (dy > SIZE / 2) dy = SIZE - dy;
    const d = dx * dx + dy * dy;
    if (d < near) {
      next = near;
      near = d;
    } else if (d < next) next = d;
  }
  return Math.sqrt(next) - Math.sqrt(near);
}

// Light through moving water: bright webs where the nearest two cell centres are equally far, on black, for an additive
// sheet. Repeats at the edges.
export function createCausticTexture() {
  return cached('caustics', () => {
    const { canvas, ctx } = makeCanvas(WEB_TEXELS);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, WEB_TEXELS, WEB_TEXELS);
    const rand = seededRand(SEED);
    const cells = Float32Array.from({ length: WEB_CELLS * 2 }, () => rand() * SIZE);
    const wave = (n, turns, shift = 0) => Math.sin(((n * WEB_STEP) / SIZE) * TAU * turns + shift);
    for (let y = 0; y < WEB_TEXELS; y += 1) {
      const [bendX, patchY] = [wave(y, 3) * WEB_BEND, wave(y, 1)];
      for (let x = 0; x < WEB_TEXELS; x += 1) {
        const edge = 1 - webGap(cells, x * WEB_STEP + bendX, y * WEB_STEP + wave(x, 2, 1) * WEB_BEND) / WEB_WIDTH;
        const light = edge > 0 ? Math.round(255 * (0.55 + 0.45 * wave(x, 1, 2) * patchY) * edge ** 2.4) : 0;
        if (light === 0) continue;
        ctx.fillStyle = `rgb(${light},${light},${light})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return finishTexture(canvas, { repeat: true });
  });
}
