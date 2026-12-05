// Meadow layout (1-1): grass terrain, a damp band along the stream, a sand ring, trails, mossy flagstones,
// tufts, flowers and painted sunlight. Every colour comes from the scene recipe.
import { css, mixHex } from '../../palette.js';
import { seededRand } from '../core.js';
import { BLACK, TAU, WHITE } from '../../constants.js';
import { riverArc } from '../../stream-arc.js';
import {
  CLEAR_FRACTION, REFERENCE_SIZE, lerp, outsidePoint, paintBlobs, paintBrushStrokes, paintGradientBase, paintVignette,
  polar, scatter, softBlob, pick,
} from './brushes.js';
import { slabsFor, paintCracks, paintSlabs, slabBounds, traceSlab } from './slabs.js';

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

// The bank follows the stream arc of the scene's liquid record.
export function dampBandPoints(size, rand, arc) {
  return Array.from({ length: 16 }, (_, i) => {
    const a = lerp(arc.from - 0.12, arc.to + 0.12, i / 15);
    return polar(size, arc.radius + 0.025 * Math.sin(i * 1.3 + rand()), a);
  });
}

function paintDampBand(ctx, size, rand, pal, arc) {
  const points = dampBandPoints(size, rand, arc);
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

export function paintMeadow(ctx, size, scene) {
  const rand = seededRand(scene.seed);
  const pal = meadowPalette(scene.recipe);
  const slabs = slabsFor('meadow', scene);
  paintMeadowTerrain(ctx, size, rand, pal);
  paintDampBand(ctx, size, rand, pal, riverArc(scene.liquid));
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
