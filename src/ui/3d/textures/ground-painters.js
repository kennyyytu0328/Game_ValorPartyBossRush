// Painted ground layouts for the sample scenes (spec 5.3): layered terrain, irregular flagstones,
// plant or star-dust clusters, painted light. Every colour is derived from the scene recipe.
// The slab geometry is built from its own seed in unit coordinates, so the colour painter and the
// bump painter reproduce exactly the same stones at any texture size.
import { mixHex } from '../palette.js';
import { seededRand } from './core.js';

const TAU = Math.PI * 2;
const BLACK = 0x000000;
const WHITE = 0xffffff;
const CENTRE = 0.5;
// Heroes, minions and the boss stand inside this radius: 7.5 of the 14.5 world units of the ground disc.
export const ARENA_CLEAR_RADIUS = 7.5;
const ARENA_DISC_RADIUS = 14.5;
export const CLEAR_FRACTION = ARENA_CLEAR_RADIUS / ARENA_DISC_RADIUS / 2;
const CLEAR_FADE_START = 0.95;
const CLEAR_FADE_END = 1.3;
const INSIDE_GAIN = 0.3;
const CORE_K = 0.32;
const REFERENCE_SIZE = 1024;
const EDGE_JITTER = 0.3;
const RADIAL_JITTER = 0.011;
const CORNER_ROUNDING = 0.22;
const STREAM_ARC = Object.freeze({ from: -1.45, to: -0.12, radius: 0.43 });

const SLAB_LAYOUTS = Object.freeze({
  meadow: {
    seed: 4101,
    rings: [
      { r0: 0.07, r1: 0.145, n: 9, core: true },
      { r0: 0.155, r1: 0.235, n: 14, core: true },
      { r0: 0.285, r1: 0.35, n: 24, wobble: 0.014 },
      { r0: 0.36, r1: 0.41, n: 32, wobble: 0.02, skip: 0.45, stream: true },
    ],
  },
  void: {
    seed: 4212,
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

const css = (hex, alpha = 1) => {
  if (alpha >= 1) return `#${hex.toString(16).padStart(6, '0')}`;
  return `rgba(${(hex >> 16) & 255},${(hex >> 8) & 255},${hex & 255},${alpha})`;
};
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const scatter = (rand) => rand() + rand() - 1;

// ---------------------------------------------------------------- slab geometry

const wobbleAt = (angle, phase) => 0.6 * Math.sin(3 * angle + phase[0]) + 0.4 * Math.sin(5 * angle + phase[1]);

function inStream(angle) {
  const wrapped = Math.atan2(Math.sin(angle), Math.cos(angle));
  return wrapped > STREAM_ARC.from && wrapped < STREAM_ARC.to;
}

function slabPoints(ring, a0, a1, rand, phase) {
  const inset = 0.005 / ((ring.r0 + ring.r1) / 2);
  const along = [0, 0.38, 0.7, 1].map((t) => lerp(a0 + inset, a1 - inset, t));
  const radiusAt = (base, a) => base + (ring.wobble ?? 0) * wobbleAt(a, phase) + scatter(rand) * RADIAL_JITTER;
  const inner = along.map((a) => [a, radiusAt(ring.r0, a)]);
  const outer = along.map((a) => [a, radiusAt(ring.r1, a)]).reverse();
  return [...inner, ...outer].map(([a, r]) => [CENTRE + Math.cos(a) * r, CENTRE + Math.sin(a) * r]);
}

function makeSlab(ring, a0, a1, rand, phase) {
  const mid = (a0 + a1) / 2;
  const skipRoll = rand();
  const tone = rand();
  const points = slabPoints(ring, a0, a1, rand, phase);
  const skipped = skipRoll < (ring.skip ?? 0) || (ring.stream && inStream(mid));
  if (skipped) return null;
  return { points, tone, k: ring.core ? CORE_K : 1, mid, radius: (ring.r0 + ring.r1) / 2 };
}

function ringSlabs(ring, rand, phase) {
  const step = TAU / ring.n;
  const start = rand() * TAU;
  const edges = Array.from({ length: ring.n }, (_, i) => start + (i + scatter(rand) * EDGE_JITTER) * step);
  const slabs = edges.map((a0, i) => makeSlab(ring, a0, i + 1 < ring.n ? edges[i + 1] : edges[0] + TAU, rand, phase));
  return slabs.filter(Boolean);
}

export function buildSlabs(layout) {
  const spec = SLAB_LAYOUTS[layout];
  if (!spec) return [];
  const rand = seededRand(spec.seed);
  const phase = [rand() * TAU, rand() * TAU];
  return spec.rings.flatMap((ring) => ringSlabs(ring, rand, phase));
}

function traceSlab(ctx, slab, size) {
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

function slabBounds(slab, size) {
  const xs = slab.points.map(([x]) => x * size);
  const ys = slab.points.map(([, y]) => y * size);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

// ---------------------------------------------------------------- shared painting helpers

function gainAt(x, y, size) {
  const d = Math.hypot(x - size / 2, y - size / 2) / size;
  return lerp(INSIDE_GAIN, 1, smoothstep(CLEAR_FRACTION * CLEAR_FADE_START, CLEAR_FRACTION * CLEAR_FADE_END, d));
}

function polar(size, radius, angle) {
  return [size * (CENTRE + Math.cos(angle) * radius), size * (CENTRE + Math.sin(angle) * radius)];
}

function outsidePoint(rand, size, rMin, rMax) {
  return polar(size, lerp(rMin, rMax, Math.sqrt(rand())), rand() * TAU);
}

function softBlob(ctx, x, y, radius, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, css(color, alpha));
  g.addColorStop(1, css(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function paintBlobs(ctx, size, rand, colors, count, [rMin, rMax], alpha) {
  for (let i = 0; i < count; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    softBlob(ctx, x, y, lerp(rMin, rMax, rand()), colors[i % colors.length], alpha * gainAt(x, y, size) * (0.6 + rand() * 0.6));
  }
}

function paintBrushStrokes(ctx, size, rand, colors, count, alpha) {
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 4 + rand() * 9;
    ctx.strokeStyle = css(pick(rand, colors), alpha * gainAt(x, y, size) * (0.5 + rand() * 0.5));
    ctx.lineWidth = 1.3 + rand() * 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * len, y - len);
    ctx.stroke();
  }
}

function paintGradientBase(ctx, size, stops) {
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.04, size / 2, size / 2, size * 0.54);
  stops.forEach(([at, color]) => g.addColorStop(at, css(color)));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
}

function paintVignette(ctx, size, color, alpha) {
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.3, size / 2, size / 2, size * 0.52);
  g.addColorStop(0, css(color, 0));
  g.addColorStop(0.55, css(color, alpha * 0.45));
  g.addColorStop(1, css(color, alpha));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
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

function paintSlabs(ctx, slabs, size, stone, rand) {
  slabs.forEach((slab) => paintSlab(ctx, slab, size, stone, rand));
}

function paintCracks(ctx, slabs, size, rand, color, glow) {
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

// ---------------------------------------------------------------- meadow

function meadowPalette(recipe) {
  const { dominant, secondaryA, accent, particleColor, liquidColor } = recipe;
  const shadow = mixHex(mixHex(dominant, BLACK, 0.45), recipe.skyTop, 0.12);
  const deep = mixHex(shadow, BLACK, 0.4);
  return {
    grassLight: mixHex(mixHex(dominant, recipe.key.color, 0.3), WHITE, 0.1),
    grass: dominant,
    grassDark: mixHex(dominant, shadow, 0.7),
    grassDeep: deep,
    sunGrass: mixHex(dominant, secondaryA, 0.4),
    damp: mixHex(mixHex(dominant, liquidColor, 0.28), deep, 0.45),
    bloomA: particleColor,
    bloomB: accent,
    bloomCore: mixHex(secondaryA, WHITE, 0.55),
    leaf: mixHex(secondaryA, accent, 0.45),
    sun: recipe.key.color,
    shade: shadow,
    stone: {
      field: mixHex(dominant, secondaryA, 0.25),
      light: mixHex(secondaryA, WHITE, 0.28),
      mid: secondaryA,
      dark: mixHex(secondaryA, deep, 0.4),
      hi: mixHex(secondaryA, WHITE, 0.6),
      gap: mixHex(deep, BLACK, 0.4),
      gapWidth: 6,
    },
  };
}

function paintMeadowTerrain(ctx, size, rand, pal) {
  paintGradientBase(ctx, size, [[0, pal.grassLight], [0.6, pal.grass], [1, pal.grassDark]]);
  paintBlobs(ctx, size, rand, [pal.grassLight, pal.grassDark, pal.sunGrass, pal.grass, pal.grassDeep], 110, [60, 170], 0.3);
  paintBrushStrokes(ctx, size, rand, [pal.grassLight, pal.grassDark, pal.sunGrass, pal.grassDeep], 1800, 0.34);
}

function paintDampBand(ctx, size, rand, pal) {
  const points = Array.from({ length: 16 }, (_, i) => {
    const a = lerp(STREAM_ARC.from - 0.12, STREAM_ARC.to + 0.12, i / 15);
    return polar(size, STREAM_ARC.radius + 0.025 * Math.sin(i * 1.3 + rand()), a);
  });
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  [[110, 0.3], [76, 0.34], [44, 0.4]].forEach(([width, alpha]) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineWidth = width * (size / REFERENCE_SIZE);
    ctx.strokeStyle = css(pal.damp, alpha);
    ctx.stroke();
  });
}

function paintSandBand(ctx, size, rand, pal) {
  ctx.lineWidth = 60 * (size / REFERENCE_SIZE);
  ctx.strokeStyle = css(pal.stone.field, 0.3);
  ctx.beginPath();
  for (let i = 0; i <= 90; i += 1) {
    const a = (i / 90) * TAU;
    const [px, py] = polar(size, 0.322 + 0.014 * Math.sin(3 * a + rand() * 0.1) + 0.01 * Math.sin(5 * a), a);
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.stroke();
}

function paintTrail(ctx, size, rand, pal, heading) {
  const unit = size / REFERENCE_SIZE;
  for (let i = 0; i < 26; i += 1) {
    const t = i / 25;
    const [x, y] = polar(size, lerp(0.33, 0.5, t) + scatter(rand) * 0.004, heading + 0.12 * Math.sin(t * 5) + scatter(rand) * 0.03);
    softBlob(ctx, x, y, (30 + rand() * 24) * unit, mixHex(pal.stone.field, pal.stone.light, 0.6), 0.75);
    if (i % 3 === 0) {
      ctx.fillStyle = css(pal.stone.mid, 0.85);
      ctx.beginPath();
      ctx.ellipse(x + scatter(rand) * 18 * unit, y + scatter(rand) * 14 * unit, (3 + rand() * 3) * unit, (2 + rand() * 2) * unit, rand() * Math.PI, 0, TAU);
      ctx.fill();
    }
  }
}

function paintMoss(ctx, slabs, size, rand, pal) {
  slabs.filter((slab) => slab.k === 1).forEach((slab) => {
    const { x0, y0, x1, y1 } = slabBounds(slab, size);
    ctx.save();
    traceSlab(ctx, slab, size);
    ctx.clip();
    for (let i = 0; i < 3; i += 1) {
      const x = rand() < 0.5 ? x0 : x1;
      const y = lerp(y0, y1, rand());
      softBlob(ctx, x, y, (x1 - x0) * (0.25 + rand() * 0.2), pal.grassDark, 0.5);
    }
    ctx.restore();
  });
}

function paintTuft(ctx, x, y, rand, pal, scale) {
  ctx.fillStyle = css(pal.grassDeep, 0.28);
  ctx.beginPath();
  ctx.ellipse(x + 3 * scale, y + 2 * scale, 15 * scale, 5 * scale, 0, 0, TAU);
  ctx.fill();
  const blades = 9 + Math.floor(rand() * 6);
  ctx.lineCap = 'round';
  for (let i = 0; i < blades; i += 1) {
    const lean = (i / (blades - 1) - 0.5) * 2;
    const height = (16 + rand() * 12) * scale;
    const tipX = x + lean * 13 * scale + (rand() - 0.5) * 4;
    ctx.strokeStyle = css(i % 3 === 0 ? pal.grassDeep : i % 3 === 1 ? pal.grassDark : pal.grassLight, 0.95);
    ctx.lineWidth = (2.2 + rand() * 1.4) * scale;
    ctx.beginPath();
    ctx.moveTo(x + lean * 3 * scale, y);
    ctx.quadraticCurveTo(x + lean * 4 * scale, y - height * 0.6, tipX, y - height);
    ctx.stroke();
  }
}

function paintTufts(ctx, size, rand, pal, count) {
  for (let i = 0; i < count; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.03, 0.46);
    paintTuft(ctx, x, y, rand, pal, (size / REFERENCE_SIZE) * (0.8 + rand() * 0.7));
  }
}

function paintFlower(ctx, x, y, color, core, scale) {
  ctx.fillStyle = css(color);
  for (let p = 0; p < 5; p += 1) {
    const a = (p / 5) * TAU;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 3.2 * scale, y + Math.sin(a) * 3.2 * scale, 2.6 * scale, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = css(core);
  ctx.beginPath();
  ctx.arc(x, y, 1.8 * scale, 0, TAU);
  ctx.fill();
}

function paintFlowerCluster(ctx, centre, rand, pal, scale) {
  const colors = [pal.bloomA, pal.bloomA, pal.bloomB];
  const flowers = 6 + Math.floor(rand() * 6);
  for (let i = 0; i < flowers; i += 1) {
    const x = centre[0] + scatter(rand) * 26 * scale;
    const y = centre[1] + scatter(rand) * 20 * scale;
    ctx.strokeStyle = css(pal.grassDeep, 0.7);
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath();
    ctx.moveTo(x, y + 8 * scale);
    ctx.lineTo(x, y);
    ctx.stroke();
    paintFlower(ctx, x, y, pick(rand, colors), pal.bloomCore, scale);
  }
}

function paintFlowers(ctx, size, rand, pal, count) {
  for (let i = 0; i < count; i += 1) {
    paintFlowerCluster(ctx, outsidePoint(rand, size, CLEAR_FRACTION + 0.04, 0.45), rand, pal, size / REFERENCE_SIZE);
  }
}

function paintLitter(ctx, size, rand, pal, count) {
  for (let i = 0; i < count; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.02, 0.47);
    const leaf = i % 3 !== 0;
    ctx.fillStyle = css(leaf ? pal.leaf : pal.stone.dark, 0.9);
    ctx.beginPath();
    ctx.ellipse(x, y, (leaf ? 5 : 3) * (size / REFERENCE_SIZE), (leaf ? 2.4 : 2.2) * (size / REFERENCE_SIZE), rand() * Math.PI, 0, TAU);
    ctx.fill();
  }
}

function paintMeadowLight(ctx, size, pal) {
  const g = ctx.createRadialGradient(size * 0.36, size * 0.3, 0, size * 0.36, size * 0.3, size * 0.75);
  g.addColorStop(0, css(pal.sun, 0.2));
  g.addColorStop(0.6, css(pal.sun, 0.05));
  g.addColorStop(1, css(pal.sun, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  paintVignette(ctx, size, pal.shade, 0.5);
}

export function paintMeadow(ctx, size, theme, rand) {
  const pal = meadowPalette(theme.recipe);
  const slabs = buildSlabs('meadow');
  paintMeadowTerrain(ctx, size, rand, pal);
  paintDampBand(ctx, size, rand, pal);
  paintSandBand(ctx, size, rand, pal);
  paintTrail(ctx, size, rand, pal, 1.75);
  paintTrail(ctx, size, rand, pal, 3.5);
  paintSlabs(ctx, slabs, size, pal.stone, rand);
  paintMoss(ctx, slabs, size, rand, pal);
  paintCracks(ctx, slabs, size, rand, pal.stone.gap, false);
  paintTufts(ctx, size, rand, pal, 46);
  paintLitter(ctx, size, rand, pal, 70);
  paintFlowers(ctx, size, rand, pal, 22);
  paintMeadowLight(ctx, size, pal);
}

// ---------------------------------------------------------------- void

function voidPalette(recipe) {
  const { dominant, secondaryA, secondaryB, accent, particleColor } = recipe;
  const night = mixHex(dominant, BLACK, 0.8);
  return {
    centre: mixHex(dominant, BLACK, 0.5),
    mid: mixHex(dominant, BLACK, 0.68),
    rim: night,
    haze: mixHex(dominant, WHITE, 0.12),
    nebula: secondaryA,
    glintTint: mixHex(accent, dominant, 0.4),
    seam: mixHex(secondaryA, WHITE, 0.3),
    gold: secondaryB,
    coral: accent,
    dust: mixHex(particleColor, WHITE, 0.55),
    dustBlue: particleColor,
    stone: {
      field: mixHex(dominant, BLACK, 0.62),
      light: mixHex(dominant, BLACK, 0.42),
      mid: mixHex(dominant, BLACK, 0.58),
      dark: mixHex(dominant, BLACK, 0.74),
      hi: mixHex(dominant, WHITE, 0.2),
      gap: mixHex(night, BLACK, 0.5),
      gapWidth: 5,
      seam: mixHex(secondaryA, WHITE, 0.3),
    },
  };
}

function paintVoidTerrain(ctx, size, rand, pal) {
  paintGradientBase(ctx, size, [[0, pal.centre], [0.6, pal.mid], [1, pal.rim]]);
  paintBlobs(ctx, size, rand, [pal.haze, pal.nebula, pal.glintTint, pal.haze], 60, [70, 190], 0.16);
}

function paintStarDrift(ctx, size, rand, pal) {
  const start = rand() * TAU;
  const radius = 0.3 + rand() * 0.16;
  const sweep = 0.5 + rand() * 0.7;
  for (let i = 0; i < 120; i += 1) {
    const t = i / 119;
    const [x, y] = polar(size, radius + 0.02 * Math.sin(t * 6 + start) + scatter(rand) * 0.018, start + t * sweep);
    const bright = rand() > 0.75;
    ctx.fillStyle = css(bright ? pal.dust : pal.dustBlue, bright ? 0.9 : 0.5);
    ctx.beginPath();
    ctx.arc(x, y, (bright ? 1.5 : 0.9) * (size / REFERENCE_SIZE) * (0.6 + rand() * 0.8), 0, TAU);
    ctx.fill();
    if (i % 24 === 0) softBlob(ctx, x, y, 38 * (size / REFERENCE_SIZE), pal.dustBlue, 0.08);
  }
}

function paintRuneGlyph(ctx, x, y, rand, unit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rand() * TAU);
  ctx.beginPath();
  const kind = Math.floor(rand() * 3);
  if (kind === 0) {
    ctx.moveTo(0, -7 * unit); ctx.lineTo(5 * unit, 0); ctx.lineTo(0, 7 * unit); ctx.lineTo(-5 * unit, 0); ctx.closePath();
  } else if (kind === 1) {
    ctx.moveTo(-5 * unit, -6 * unit); ctx.lineTo(5 * unit, -6 * unit); ctx.moveTo(0, -6 * unit); ctx.lineTo(0, 6 * unit);
  } else {
    ctx.moveTo(-5 * unit, 6 * unit); ctx.lineTo(0, -6 * unit); ctx.lineTo(5 * unit, 6 * unit);
  }
  ctx.stroke();
  ctx.restore();
}

function paintRuneFragments(ctx, size, rand, pal) {
  const unit = size / REFERENCE_SIZE;
  ctx.save();
  ctx.strokeStyle = css(pal.gold, 0.85);
  ctx.shadowColor = css(pal.gold, 0.8);
  ctx.shadowBlur = 8 * unit;
  ctx.lineWidth = 2 * unit;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i += 1) {
    const start = rand() * TAU;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * (0.34 + (i % 2) * 0.07), start, start + 0.12 + rand() * 0.3);
    ctx.stroke();
  }
  for (let i = 0; i < 28; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.04, 0.46);
    paintRuneGlyph(ctx, x, y, rand, unit);
  }
  ctx.restore();
}

function paintGlint(ctx, x, y, radius, pal) {
  softBlob(ctx, x, y, radius * 3, pal.coral, 0.22);
  ctx.fillStyle = css(mixHex(pal.coral, WHITE, 0.4), 0.95);
  ctx.beginPath();
  ctx.moveTo(x, y - radius); ctx.lineTo(x + radius * 0.22, y); ctx.lineTo(x, y + radius); ctx.lineTo(x - radius * 0.22, y);
  ctx.moveTo(x - radius, y); ctx.lineTo(x, y + radius * 0.22); ctx.lineTo(x + radius, y); ctx.lineTo(x, y - radius * 0.22);
  ctx.fill();
}

function paintGlints(ctx, size, rand, pal, count) {
  for (let i = 0; i < count; i += 1) {
    const [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.03, 0.45);
    paintGlint(ctx, x, y, (4 + rand() * 5) * (size / REFERENCE_SIZE), pal);
  }
}

function paintVoidLight(ctx, size, pal) {
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * 0.3);
  g.addColorStop(0, css(pal.haze, 0.1));
  g.addColorStop(1, css(pal.haze, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  paintVignette(ctx, size, pal.rim, 0.78);
}

export function paintVoid(ctx, size, theme, rand) {
  const pal = voidPalette(theme.recipe);
  const slabs = buildSlabs('void');
  paintVoidTerrain(ctx, size, rand, pal);
  paintSlabs(ctx, slabs, size, pal.stone, rand);
  paintCracks(ctx, slabs, size, rand, pal.seam, true);
  for (let i = 0; i < 12; i += 1) paintStarDrift(ctx, size, rand, pal);
  paintRuneFragments(ctx, size, rand, pal);
  paintGlints(ctx, size, rand, pal, 22);
  paintVoidLight(ctx, size, pal);
}

// ---------------------------------------------------------------- bump

const BUMP_FIELD = '#808080';
const BUMP_GAP = '#202020';

export function paintSlabBump(ctx, size, layout) {
  const unit = size / REFERENCE_SIZE;
  ctx.fillStyle = BUMP_FIELD;
  ctx.fillRect(0, 0, size, size);
  ctx.lineJoin = 'round';
  buildSlabs(layout).forEach((slab) => {
    const top = Math.round(lerp(140, 205, slab.k) + (slab.tone - 0.5) * 24);
    traceSlab(ctx, slab, size);
    ctx.lineWidth = 7 * unit;
    ctx.strokeStyle = BUMP_GAP;
    ctx.stroke();
    ctx.fillStyle = `rgb(${top},${top},${top})`;
    ctx.fill();
  });
}
