// Irregular flagstones: slab geometry built in unit coordinates from a per-scene seed, so the colour painter and
// the bump painter reproduce exactly the same stones at any texture size, and two scenes on one layout get
// different stones. Also the shared slab, crack and bump painting.
import { css, mixHex } from '../../palette.js';
import { seededRand } from '../core.js';
import { TAU } from '../../constants.js';
import { riverArc } from '../../stream-arc.js';
import { CENTRE, REFERENCE_SIZE, lerp, scatter, softBlob } from './brushes.js';

const CORE_K = 0.32;
const EDGE_JITTER = 0.3;
const RADIAL_JITTER = 0.011;
const CORNER_ROUNDING = 0.22;
const BUMP_FIELD = '#808080';
const BUMP_GAP = '#202020';
const BUMP_TOP_LOW = 140;
const BUMP_TOP_HIGH = 205;
const BUMP_TONE_RANGE = 24;
const BUMP_GAP_WIDTH = 7;

const SLAB_LAYOUTS = Object.freeze({
  meadow: {
    rings: [
      { r0: 0.07, r1: 0.145, n: 9, core: true },
      { r0: 0.155, r1: 0.235, n: 14, core: true },
      { r0: 0.285, r1: 0.35, n: 24, wobble: 0.014 },
      { r0: 0.36, r1: 0.41, n: 32, wobble: 0.02, skip: 0.45, stream: true },
    ],
  },
  // Mossy cave floor: two small cores, then rough rings with many gaps where moss shows through.
  cave: {
    rings: [
      { r0: 0.06, r1: 0.13, n: 8, core: true },
      { r0: 0.14, r1: 0.22, n: 13, core: true },
      { r0: 0.275, r1: 0.34, n: 22, wobble: 0.018, skip: 0.22 },
      { r0: 0.35, r1: 0.415, n: 30, wobble: 0.024, skip: 0.45 },
    ],
  },
  // Trodden goblin yard: bare earth in the middle, a rough ring of set stones round it.
  camp: {
    rings: [
      { r0: 0.285, r1: 0.335, n: 20, wobble: 0.02, skip: 0.25 },
      { r0: 0.345, r1: 0.395, n: 28, wobble: 0.026, skip: 0.5 },
    ],
  },
  // Basalt columns: small cores, then rings of rough columns with gaps where the lava glows through.
  basalt: {
    rings: [
      { r0: 0.05, r1: 0.12, n: 8, core: true },
      { r0: 0.13, r1: 0.21, n: 12, core: true },
      { r0: 0.275, r1: 0.335, n: 20, wobble: 0.012, skip: 0.16 },
      { r0: 0.345, r1: 0.405, n: 28, wobble: 0.016, skip: 0.32 },
      { r0: 0.415, r1: 0.475, n: 34, wobble: 0.018, skip: 0.5 },
    ],
  },
  // Snow: a small core of flat rock, then a loose ring of stones half buried in the drifts and a sparse outer ring.
  snow: {
    rings: [
      { r0: 0.06, r1: 0.14, n: 7, core: true },
      { r0: 0.15, r1: 0.22, n: 11, core: true, skip: 0.2 },
      { r0: 0.285, r1: 0.345, n: 18, wobble: 0.014, skip: 0.3 },
      { r0: 0.36, r1: 0.43, n: 26, wobble: 0.02, skip: 0.55 },
    ],
  },
  // Temple marble: wide flagstones in tidy rings, a few missing where the floor has broken away.
  temple: {
    rings: [
      { r0: 0.05, r1: 0.13, n: 8, core: true },
      { r0: 0.14, r1: 0.22, n: 12, core: true },
      { r0: 0.275, r1: 0.35, n: 18, wobble: 0.004, skip: 0.1 },
      { r0: 0.36, r1: 0.43, n: 24, wobble: 0.006, skip: 0.28 },
    ],
  },
  // Sunken flagstones: broken rings half buried in silt, so many are missing and the edges wander.
  reef: {
    rings: [
      { r0: 0.05, r1: 0.125, n: 8, core: true },
      { r0: 0.135, r1: 0.21, n: 12, core: true, skip: 0.15 },
      { r0: 0.275, r1: 0.345, n: 18, wobble: 0.012, skip: 0.3 },
      { r0: 0.355, r1: 0.425, n: 26, wobble: 0.016, skip: 0.5 },
    ],
  },
  // Sunken stepping stones: a few small flat stones in the mud, most of the rings missing.
  bog: {
    rings: [
      { r0: 0.05, r1: 0.12, n: 7, core: true, skip: 0.2 },
      { r0: 0.2, r1: 0.26, n: 10, wobble: 0.014, skip: 0.45 },
      { r0: 0.3, r1: 0.37, n: 16, wobble: 0.02, skip: 0.6 },
      { r0: 0.39, r1: 0.44, n: 22, wobble: 0.02, skip: 0.7 },
    ],
  },
  void: {
    rings: [
      { r0: 0.04, r1: 0.115, n: 8, core: true },
      { r0: 0.125, r1: 0.19, n: 12, core: true },
      { r0: 0.2, r1: 0.255, n: 16, core: true },
      { r0: 0.27, r1: 0.335, n: 22, wobble: 0.006 },
      { r0: 0.345, r1: 0.405, n: 28, wobble: 0.008 },
      { r0: 0.415, r1: 0.485, n: 34, wobble: 0.01 },
    ],
  },
});

// ---------------------------------------------------------------- slab geometry

const wobbleAt = (angle, phase) => 0.6 * Math.sin(3 * angle + phase[0]) + 0.4 * Math.sin(5 * angle + phase[1]);

function inStream(angle, arc) {
  const wrapped = Math.atan2(Math.sin(angle), Math.cos(angle));
  return wrapped > arc.from && wrapped < arc.to;
}

function slabPoints(ring, a0, a1, rand, phase) {
  const inset = 0.005 / ((ring.r0 + ring.r1) / 2);
  const along = [0, 0.38, 0.7, 1].map((t) => lerp(a0 + inset, a1 - inset, t));
  const radiusAt = (base, a) => base + (ring.wobble ?? 0) * wobbleAt(a, phase) + scatter(rand) * RADIAL_JITTER;
  const inner = along.map((a) => [a, radiusAt(ring.r0, a)]);
  const outer = along.map((a) => [a, radiusAt(ring.r1, a)]).reverse();
  return [...inner, ...outer].map(([a, r]) => [CENTRE + Math.cos(a) * r, CENTRE + Math.sin(a) * r]);
}

function makeSlab(ring, a0, a1, rand, phase, streamArc) {
  const mid = (a0 + a1) / 2;
  const skipRoll = rand();
  const tone = rand();
  const points = slabPoints(ring, a0, a1, rand, phase);
  const skipped = skipRoll < (ring.skip ?? 0) || (ring.stream && inStream(mid, streamArc));
  if (skipped) return null;
  return { points, tone, k: ring.core ? CORE_K : 1, mid, radius: (ring.r0 + ring.r1) / 2 };
}

function ringSlabs(ring, rand, phase, streamArc) {
  const step = TAU / ring.n;
  const start = rand() * TAU;
  const edges = Array.from({ length: ring.n }, (_, i) => start + (i + scatter(rand) * EDGE_JITTER) * step);
  const slabs = edges.map((a0, i) => makeSlab(ring, a0, i + 1 < ring.n ? edges[i + 1] : edges[0] + TAU, rand, phase, streamArc));
  return slabs.filter(Boolean);
}

// `liquid` is the scene's liquid record: a ring marked `stream` leaves the flagstones off the river's arc, so a
// layout with such a ring needs a river liquid (a record without one throws).
export function buildSlabs(layout, seed, liquid = null) {
  const spec = SLAB_LAYOUTS[layout];
  if (!spec) throw new Error(`unknown ground layout: ${layout}`);
  const streamArc = spec.rings.some((ring) => ring.stream) ? riverArc(liquid) : null;
  const rand = seededRand(seed);
  const phase = [rand() * TAU, rand() * TAU];
  return spec.rings.flatMap((ring) => ringSlabs(ring, rand, phase, streamArc));
}

// The one place a scene's stones are made: the colour painter and the bump painter both call it, so they always
// draw the same stones, and the seed and river come from the scene.
export const slabsFor = (layout, scene) => buildSlabs(layout, scene.slabSeed, scene.liquid);

export function traceSlab(ctx, slab, size) {
  const p = slab.points.map(([x, y]) => [x * size, y * size]);
  const n = p.length;
  const toward = (from, to) => [lerp(from[0], to[0], CORNER_ROUNDING), lerp(from[1], to[1], CORNER_ROUNDING)];
  ctx.beginPath();
  ctx.moveTo(...toward(p[0], p[n - 1]));
  for (let i = 0; i < n; i += 1) {
    ctx.lineTo(...toward(p[i], p[(i + n - 1) % n]));
    ctx.quadraticCurveTo(p[i][0], p[i][1], ...toward(p[i], p[(i + 1) % n]));
  }
  ctx.closePath();
}

export function slabBounds(slab, size) {
  const xs = slab.points.map(([x]) => x * size);
  const ys = slab.points.map(([, y]) => y * size);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

// ---------------------------------------------------------------- flagstones

function slabFill(slab, stone) {
  const base = slab.tone > 0.66 ? stone.light : slab.tone > 0.28 ? stone.mid : stone.dark;
  return mixHex(stone.field, base, lerp(0.3, 1, (slab.k - CORE_K) / (1 - CORE_K)));
}

function paintSlab(ctx, slab, size, stone, rand) {
  const { x0, y0, x1, y1 } = slabBounds(slab, size);
  const k = slab.k;
  const unit = size / REFERENCE_SIZE;
  ctx.save();
  ctx.translate(2.5 * unit, 3.5 * unit);
  traceSlab(ctx, slab, size);
  ctx.fillStyle = css(stone.gap, 0.4 * k);
  ctx.fill();
  ctx.restore();
  traceSlab(ctx, slab, size);
  ctx.lineJoin = 'round';
  ctx.lineWidth = stone.gapWidth * unit;
  ctx.strokeStyle = css(stone.gap, lerp(0.35, 0.95, k));
  ctx.stroke();
  ctx.fillStyle = css(slabFill(slab, stone));
  ctx.fill();
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, css(stone.hi, 0.32 * k));
  g.addColorStop(0.55, css(stone.hi, 0));
  g.addColorStop(1, css(stone.gap, 0.3 * k));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  paintSlabMottle(ctx, { x0, y0, x1, y1 }, stone, rand, k);
  ctx.lineWidth = 4 * (size / REFERENCE_SIZE);
  ctx.strokeStyle = css(stone.hi, 0.5 * k);
  ctx.stroke();
  ctx.restore();
  if (stone.seam) paintSeam(ctx, slab, size, stone, k);
}

function paintSlabMottle(ctx, box, stone, rand, k) {
  for (let i = 0; i < 5; i += 1) {
    const x = lerp(box.x0, box.x1, rand());
    const y = lerp(box.y0, box.y1, rand());
    const radius = (box.x1 - box.x0) * (0.18 + rand() * 0.25);
    softBlob(ctx, x, y, radius, i % 2 ? stone.dark : stone.hi, 0.2 * k);
  }
}

function paintSeam(ctx, slab, size, stone, k) {
  const unit = size / REFERENCE_SIZE;
  traceSlab(ctx, slab, size);
  ctx.lineWidth = 8 * unit;
  ctx.strokeStyle = css(stone.seam, 0.16 * k);
  ctx.stroke();
  ctx.lineWidth = 2.2 * unit;
  ctx.strokeStyle = css(stone.seam, 0.9 * k);
  ctx.stroke();
}

export function paintSlabs(ctx, slabs, size, stone, rand) {
  slabs.forEach((slab) => paintSlab(ctx, slab, size, stone, rand));
}

export function paintCracks(ctx, slabs, size, rand, color, glow) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  slabs.filter((slab) => slab.k === 1 && rand() < 0.42).forEach((slab) => {
    const { x0, y0, x1, y1 } = slabBounds(slab, size);
    ctx.save();
    traceSlab(ctx, slab, size);
    ctx.clip();
    let x = lerp(x0, x1, 0.2 + rand() * 0.6);
    let y = lerp(y0, y1, 0.2 + rand() * 0.6);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 0; i < 4; i += 1) {
      x += (rand() - 0.5) * (x1 - x0) * 0.7;
      y += (rand() - 0.5) * (y1 - y0) * 0.7;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = css(color, glow ? 0.85 : 0.6);
    ctx.lineWidth = glow ? 1.8 : 1.6;
    ctx.stroke();
    ctx.restore();
  });
}

// Matching greyscale bump map: slab tops raised, gaps lowered, following the scene's stones.
export function paintSlabBump(ctx, size, layout, scene) {
  const unit = size / REFERENCE_SIZE;
  ctx.fillStyle = BUMP_FIELD;
  ctx.fillRect(0, 0, size, size);
  ctx.lineJoin = 'round';
  slabsFor(layout, scene).forEach((slab) => {
    const top = Math.round(lerp(BUMP_TOP_LOW, BUMP_TOP_HIGH, slab.k) + (slab.tone - 0.5) * BUMP_TONE_RANGE);
    traceSlab(ctx, slab, size);
    ctx.lineWidth = BUMP_GAP_WIDTH * unit;
    ctx.strokeStyle = BUMP_GAP;
    ctx.stroke();
    ctx.fillStyle = `rgb(${top},${top},${top})`;
    ctx.fill();
  });
}
