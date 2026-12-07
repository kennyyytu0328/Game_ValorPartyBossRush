import { cached, makeCanvas, seededRand, finishTexture } from './core.js';
import { mixHex } from '../palette.js';

// Every kind createSurfaceTexture draws on purpose. 'stone' is the plain sculpted-stone default; any other
// name would silently fall back to it, so callers (and tests) check their kind against this list.
export const SURFACE_KINDS = Object.freeze(['stone', 'moss-stone', 'magma-rock', 'ice-rock', 'foliage', 'dragon-scale', 'armor']);

// Procedural surface detail maps for 3D rocks, trees, magma, dragon scales, and armor
function paintSurfaceTexture(kind) {
  return cached(`surface:${kind}`, () => {
    const size = 256;
    const { canvas, ctx } = makeCanvas(size);
    const rand = seededRand(kind.split('').reduce((a, c) => a + c.charCodeAt(0) * 31, 17));

    if (kind === 'dragon-scale') {
      ctx.fillStyle = '#1b2436';
      ctx.fillRect(0, 0, size, size);
      const r = 18;
      for (let row = -1; row < size / r + 2; row += 1) {
        for (let col = -1; col < size / (r * 1.4) + 2; col += 1) {
          const x = col * r * 1.5 + (row % 2 ? r * 0.75 : 0);
          const y = row * r;
          const g = ctx.createRadialGradient(x, y - 4, 2, x, y, r);
          g.addColorStop(0, '#475569');
          g.addColorStop(0.65, '#1e293b');
          g.addColorStop(1, '#0b0f1a');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, r * 0.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 110, 48, 0.35)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
      return finishTexture(canvas, { repeat: true, rx: 2, ry: 2 });
    }

    if (kind === 'magma-rock') {
      ctx.fillStyle = '#241e26';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 80; i += 1) {
        ctx.fillStyle = i % 2 ? '#362d38' : '#18131a';
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.ellipse(rand() * size, rand() * size, 10 + rand() * 26, 8 + rand() * 20, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Glowing molten cracks
      ctx.strokeStyle = '#ff6b2b';
      ctx.shadowColor = '#ff3b00';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 3;
      for (let i = 0; i < 16; i += 1) {
        let x = rand() * size;
        let y = rand() * size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let s = 0; s < 4; s += 1) {
          x += (rand() - 0.5) * 60;
          y += (rand() - 0.5) * 60;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      return finishTexture(canvas, { repeat: true, rx: 1, ry: 1 });
    }

    if (kind === 'ice-rock') {
      ctx.fillStyle = '#3b648c';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 80; i += 1) {
        ctx.fillStyle = i % 2 ? '#7ab2de' : '#254466';
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.ellipse(rand() * size, rand() * size, 10 + rand() * 26, 8 + rand() * 20, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#bae6fd';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 8;
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 16; i += 1) {
        let x = rand() * size;
        let y = rand() * size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let s = 0; s < 4; s += 1) {
          x += (rand() - 0.5) * 56;
          y += (rand() - 0.5) * 56;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      return finishTexture(canvas, { repeat: true, rx: 1, ry: 1 });
    }

    if (kind === 'foliage') {
      ctx.fillStyle = '#257046';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 220; i += 1) {
        ctx.fillStyle = i % 3 === 0 ? '#68d37e' : i % 3 === 1 ? '#369959' : '#1a5235';
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.ellipse(rand() * size, rand() * size, 8 + rand() * 16, 6 + rand() * 12, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return finishTexture(canvas, { repeat: true, rx: 1, ry: 1 });
    }

    if (kind === 'armor') {
      const g = ctx.createLinearGradient(0, 0, size, size);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, '#d6deed');
      g.addColorStop(0.55, '#f8fafc');
      g.addColorStop(1, '#aeb9cf');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 40; i += 1) {
        const y = rand() * size;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
      }
      return finishTexture(canvas, { repeat: true, rx: 1, ry: 1 });
    }

    // Default: sculpted stone / moss-stone
    ctx.fillStyle = '#7b8794';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 140; i += 1) {
      ctx.fillStyle = i % 3 === 0 ? '#9aa6b2' : i % 3 === 1 ? '#5d6875' : '#434d59';
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(rand() * size, rand() * size, 10 + rand() * 28, 8 + rand() * 20, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    if (kind === 'moss-stone') {
      for (let i = 0; i < 45; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? '#57a852' : '#3b7d3b';
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.ellipse(rand() * size, rand() * size * 0.55, 10 + rand() * 22, 7 + rand() * 14, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // Crisp dark stone fracture lines
    ctx.strokeStyle = 'rgba(22, 28, 36, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 18; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - 0.5) * 55, y + (rand() - 0.5) * 55); ctx.stroke();
    }
    return finishTexture(canvas, { repeat: true, rx: 1, ry: 1 });
  });
}

// ---- Painted skins for sculpted bodies -------------------------------------------------------

export const SKIN_PATTERNS = Object.freeze(['none', 'scales', 'fur', 'cloth', 'stone', 'spots']);

const SKIN_SIZE = 256;
const BELLY_BAND = [0.55, 0.85];
const SCALE_RADIUS = 14;
const FUR_STROKES = 900;
const CLOTH_STEP = 8;
const STONE_PATCHES = 90;
const STONE_CRACKS = 14;
const SPOT_COUNT = 40;
const DEFAULT_PATTERN_COLOR = '#000000';
const PATTERN_ALPHA = 0.28;

function paintScales(ctx, size, _rand, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  for (let row = 0; row * SCALE_RADIUS < size + SCALE_RADIUS; row += 1) {
    for (let col = 0; col * SCALE_RADIUS * 2 < size + SCALE_RADIUS * 2; col += 1) {
      const x = col * SCALE_RADIUS * 2 + (row % 2 ? SCALE_RADIUS : 0);
      ctx.beginPath();
      ctx.arc(x, row * SCALE_RADIUS, SCALE_RADIUS * 0.9, 0, Math.PI);
      ctx.stroke();
    }
  }
}

function paintFur(ctx, size, rand, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  for (let i = 0; i < FUR_STROKES; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 4, y + 6 + rand() * 8);
    ctx.stroke();
  }
}

function paintCloth(ctx, size, _rand, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  for (let p = 0; p < size; p += CLOTH_STEP) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
  }
}

function paintStone(ctx, size, rand, color) {
  ctx.fillStyle = color;
  for (let i = 0; i < STONE_PATCHES; i += 1) {
    ctx.beginPath();
    ctx.ellipse(rand() * size, rand() * size, 8 + rand() * 20, 6 + rand() * 14, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let i = 0; i < STONE_CRACKS; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 50, y + (rand() - 0.5) * 50);
    ctx.stroke();
  }
}

function paintSpots(ctx, size, rand, color) {
  ctx.fillStyle = color;
  for (let i = 0; i < SPOT_COUNT; i += 1) {
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 4 + rand() * 12, 0, Math.PI * 2);
    ctx.fill();
  }
}

const SKIN_PAINTERS = Object.freeze({
  none: () => {},
  scales: paintScales,
  fur: paintFur,
  cloth: paintCloth,
  stone: paintStone,
  spots: paintSpots,
});

// Representative colour of the surface kinds that flash meshes use as a colour map (see bodyLuminance).
const SURFACE_BASE_COLORS = Object.freeze({ stone: 0x7b8794, armor: 0xd6deed });

export function createSurfaceTexture(kind) {
  const texture = paintSurfaceTexture(kind);
  if (SURFACE_BASE_COLORS[kind] !== undefined) texture.userData.baseColor = SURFACE_BASE_COLORS[kind];
  return texture;
}

const SKIN_HEX = /^#[0-9a-f]{6}$/i;
const SKIN_MIX = 0.5;

// 50/50 mix of top and bottom; the belly band and patterns are ignored.
function skinBaseColor(top, bottom) {
  if (!SKIN_HEX.test(top) || !SKIN_HEX.test(bottom)) return undefined;
  return mixHex(parseInt(top.slice(1), 16), parseInt(bottom.slice(1), 16), SKIN_MIX);
}

function paintGradient(ctx, size, top, bottom, belly) {
  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  if (!belly) return;
  const [from, to] = BELLY_BAND;
  const band = ctx.createLinearGradient(0, size * from, 0, size * to);
  band.addColorStop(0, 'rgba(0,0,0,0)');
  band.addColorStop(0.5, belly);
  band.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, size * from, size, size * (to - from));
}

// Vertical top-to-bottom gradient with an optional belly band and one of SKIN_PATTERNS overlaid.
export function createSkinTexture({ top, bottom, belly = null, pattern = 'none', patternColor = null, seed = 1 }) {
  const paint = SKIN_PAINTERS[pattern];
  if (!paint) throw new Error(`unknown skin pattern: ${pattern}`);
  return cached(`skin:${top}:${bottom}:${belly}:${pattern}:${patternColor}:${seed}`, () => {
    const { canvas, ctx } = makeCanvas(SKIN_SIZE);
    paintGradient(ctx, SKIN_SIZE, top, bottom, belly);
    ctx.globalAlpha = PATTERN_ALPHA * (pattern === 'scales' || pattern === 'cloth' ? 2 : 1);
    paint(ctx, SKIN_SIZE, seededRand(seed), patternColor ?? DEFAULT_PATTERN_COLOR);
    ctx.globalAlpha = 1;
    const texture = finishTexture(canvas, { repeat: true });
    const baseColor = skinBaseColor(top, bottom);
    if (baseColor !== undefined) texture.userData.baseColor = baseColor;
    return texture;
  });
}
