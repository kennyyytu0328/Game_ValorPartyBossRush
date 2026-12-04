// Sophisticated procedural stylized PBR textures (albedo, bump, emissive, animated liquid)
// inspired by hand-painted 3/4 fantasy RPG arenas. Cached per key for instant reuse.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from './vendor/three-slim.js';

const CACHE = new Map();

function cached(key, build) {
  if (CACHE.has(key)) return CACHE.get(key);
  const tex = build();
  CACHE.set(key, tex);
  return tex;
}

function makeCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d') };
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finishTexture(canvas, { color = true, repeat = false, rx = 1, ry = 1 } = {}) {
  const tex = new CanvasTexture(canvas);
  if (color) tex.colorSpace = SRGBColorSpace;
  if (repeat) {
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
    tex.repeat.set(rx, ry);
  }
  tex.needsUpdate = true;
  return tex;
}

// Soft glowing radial sprite for particles, fireflies, spores, embers and spell trails.
export function createGlowTexture(inner = '#ffffff', mid = 'rgba(255,255,255,0.45)', outer = 'rgba(255,255,255,0)') {
  return cached(`glow:${inner}:${mid}`, () => {
    const { canvas, ctx } = makeCanvas(64);
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, inner);
    g.addColorStop(0.42, mid);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return finishTexture(canvas);
  });
}

export const GROUND_THEMES = {
  'stone-golem': {
    seed: 101,
    baseTop: '#4e9150',
    baseMid: '#376e42',
    baseOuter: '#1c3d2c',
    pathColor: '#c2b494',
    pathEdge: '#8b8368',
    slabLight: '#d8ceb4',
    slabMid: '#aba187',
    slabDark: '#5b6150',
    speckA: '#78c96b',
    speckB: '#264d32',
    flowerA: '#7dd3fc',
    flowerB: '#c084fc',
    runeColor: '#7ceeff',
    runeGlow: 'rgba(92, 230, 255, 0.55)',
  },
  'spore-king': {
    seed: 202,
    baseTop: '#352c63',
    baseMid: '#231c47',
    baseOuter: '#120e29',
    pathColor: '#56478c',
    pathEdge: '#362a61',
    slabLight: '#6b5da8',
    slabMid: '#483b7a',
    slabDark: '#231a45',
    speckA: '#49e6b8',
    speckB: '#9e5cf6',
    flowerA: '#52ffc8',
    flowerB: '#c084fc',
    runeColor: '#5cf7c4',
    runeGlow: 'rgba(82, 255, 200, 0.58)',
  },
  'goblin-chief': {
    seed: 303,
    baseTop: '#875c3d',
    baseMid: '#613f29',
    baseOuter: '#331e14',
    pathColor: '#ab8059',
    pathEdge: '#735035',
    slabLight: '#bd9670',
    slabMid: '#8a6445',
    slabDark: '#472c1c',
    speckA: '#c49666',
    speckB: '#422618',
    flowerA: '#fb923c',
    flowerB: '#fde047',
    runeColor: '#ff9442',
    runeGlow: 'rgba(255, 132, 56, 0.58)',
  },
  'lava-colossus': {
    seed: 404,
    baseTop: '#4c343b',
    baseMid: '#301f26',
    baseOuter: '#170d12',
    pathColor: '#694740',
    pathEdge: '#422824',
    slabLight: '#735857',
    slabMid: '#4d373b',
    slabDark: '#211318',
    speckA: '#ff6b2b',
    speckB: '#211318',
    flowerA: '#ff7b29',
    flowerB: '#fde047',
    runeColor: '#ff7b29',
    runeGlow: 'rgba(255, 118, 46, 0.65)',
  },
  'flame-shaman': {
    seed: 505,
    baseTop: '#4c2536',
    baseMid: '#301524',
    baseOuter: '#170912',
    pathColor: '#6e2e3d',
    pathEdge: '#451a27',
    slabLight: '#7a3f4e',
    slabMid: '#522533',
    slabDark: '#240d16',
    speckA: '#ff922b',
    speckB: '#210d17',
    flowerA: '#fbbf24',
    flowerB: '#f97316',
    runeColor: '#ffc44d',
    runeGlow: 'rgba(255, 180, 56, 0.65)',
  },
  'magma-dragon': {
    seed: 606,
    baseTop: '#422024',
    baseMid: '#291215',
    baseOuter: '#120608',
    pathColor: '#5e2b24',
    pathEdge: '#381614',
    slabLight: '#6b3a36',
    slabMid: '#472122',
    slabDark: '#1c0b0d',
    speckA: '#ff5429',
    speckB: '#1c0c0e',
    flowerA: '#ff4500',
    flowerB: '#ffe066',
    runeColor: '#ffd452',
    runeGlow: 'rgba(255, 200, 62, 0.72)',
  },
  'frost-yeti': {
    seed: 707,
    baseTop: '#4a6b8a',
    baseMid: '#2a4361',
    baseOuter: '#102033',
    pathColor: '#6f92b5',
    pathEdge: '#3b5878',
    slabLight: '#9cc2e6',
    slabMid: '#5f86ad',
    slabDark: '#2a415c',
    speckA: '#e0f2fe',
    speckB: '#1c314a',
    flowerA: '#7dd3fc',
    flowerB: '#e0f2fe',
    runeColor: '#7dd3fc',
    runeGlow: 'rgba(125, 211, 252, 0.65)',
  },
  'ice-lich': {
    seed: 808,
    baseTop: '#334678',
    baseMid: '#1c284f',
    baseOuter: '#0b1229',
    pathColor: '#4c639c',
    pathEdge: '#273663',
    slabLight: '#7692cc',
    slabMid: '#435a8f',
    slabDark: '#1b264a',
    speckA: '#67e8f9',
    speckB: '#141e3b',
    flowerA: '#38bdf8',
    flowerB: '#a5f3fc',
    runeColor: '#67e8f9',
    runeGlow: 'rgba(103, 232, 249, 0.7)',
  },
  'frost-wyrm': {
    seed: 909,
    baseTop: '#3e5e85',
    baseMid: '#203859',
    baseOuter: '#0a172b',
    pathColor: '#5b82ad',
    pathEdge: '#2e4b70',
    slabLight: '#8cb8e0',
    slabMid: '#4e759e',
    slabDark: '#1e334f',
    speckA: '#bae6fd',
    speckB: '#122238',
    flowerA: '#38bdf8',
    flowerB: '#5eead4',
    runeColor: '#5eead4',
    runeGlow: 'rgba(94, 234, 212, 0.72)',
  },
  'abyss-gargoyle': {
    seed: 1010,
    baseTop: '#4a2c78',
    baseMid: '#2e1850',
    baseOuter: '#150a2b',
    pathColor: '#5e3f94',
    pathEdge: '#35205c',
    slabLight: '#8a68c4',
    slabMid: '#573c8c',
    slabDark: '#241442',
    speckA: '#c084fc',
    speckB: '#180c30',
    flowerA: '#d946ef',
    flowerB: '#a78bfa',
    runeColor: '#c084fc',
    runeGlow: 'rgba(192, 132, 252, 0.68)',
  },
  'abyss-assassin': {
    seed: 1111,
    baseTop: '#3c2064',
    baseMid: '#25103f',
    baseOuter: '#110722',
    pathColor: '#53307f',
    pathEdge: '#2d174d',
    slabLight: '#7a52b0',
    slabMid: '#4a2f78',
    slabDark: '#1d0f38',
    speckA: '#e879f9',
    speckB: '#12081f',
    flowerA: '#d946ef',
    flowerB: '#c084fc',
    runeColor: '#e879f9',
    runeGlow: 'rgba(232, 121, 249, 0.7)',
  },
  'void-mage': {
    seed: 1212,
    baseTop: '#2c1450',
    baseMid: '#1a0b32',
    baseOuter: '#09031a',
    pathColor: '#43246c',
    pathEdge: '#220f3f',
    slabLight: '#64409a',
    slabMid: '#3a2262',
    slabDark: '#150a2a',
    speckA: '#f0abfc',
    speckB: '#0b0418',
    flowerA: '#d946ef',
    flowerB: '#a21caf',
    runeColor: '#f0abfc',
    runeGlow: 'rgba(217, 70, 239, 0.75)',
  },
};

function drawCarvedFlagstoneRing(ctx, cx, cy, innerR, outerR, segments, theme, rand) {
  const step = (Math.PI * 2) / segments;
  for (let i = 0; i < segments; i += 1) {
    const a0 = i * step + 0.018;
    const a1 = (i + 1) * step - 0.018;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, a0, a1);
    ctx.arc(cx, cy, innerR, a1, a0, true);
    ctx.closePath();

    // Subtle per-slab tonal variation + bevel highlight
    const tone = rand();
    ctx.fillStyle = tone > 0.65 ? theme.slabLight : tone > 0.25 ? theme.slabMid : theme.slabDark;
    ctx.globalAlpha = 0.72;
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = theme.slabDark;
    ctx.globalAlpha = 0.8;
    ctx.stroke();

    // Inner bright bevel arc
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - 4, a0 + 0.02, a1 - 0.02);
    ctx.lineWidth = 2;
    ctx.strokeStyle = theme.slabLight;
    ctx.globalAlpha = 0.45;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawArcaneRunes(ctx, cx, cy, radius, count, color, glow) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.shadowColor = glow;
  ctx.shadowBlur = 14;
  ctx.lineWidth = 3;

  // Double luminous ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 14, 0, Math.PI * 2);
  ctx.stroke();

  // Geometric runic glyphs etched between rings
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    if (i % 3 === 0) {
      ctx.moveTo(0, -9); ctx.lineTo(7, 0); ctx.lineTo(0, 9); ctx.lineTo(-7, 0); ctx.closePath();
    } else if (i % 3 === 1) {
      ctx.moveTo(-6, -8); ctx.lineTo(6, -8); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.moveTo(-5, 2); ctx.lineTo(5, 2);
    } else {
      ctx.moveTo(-6, 8); ctx.lineTo(0, -8); ctx.lineTo(6, 8); ctx.moveTo(-4, 2); ctx.lineTo(4, 2);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// 1024x1024 Hand-painted stylized arena ground texture
export function createArenaGroundTexture(bossId) {
  return cached(`ground:${bossId}`, () => {
    const theme = GROUND_THEMES[bossId] ?? GROUND_THEMES['stone-golem'];
    const size = 1024;
    const { canvas, ctx } = makeCanvas(size);
    const rand = seededRand(theme.seed);
    const cx = size / 2;
    const cy = size / 2;

    // 1. Rich painterly radial terrain base
    const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.54);
    bg.addColorStop(0, theme.baseTop);
    bg.addColorStop(0.58, theme.baseMid);
    bg.addColorStop(1, theme.baseOuter);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // 2. Layered painterly brush dabs & grass/soil mottling
    for (let i = 0; i < 420; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 14 + rand() * 52;
      const ry = rx * (0.45 + rand() * 0.45);
      ctx.fillStyle = i % 2 === 0 ? theme.speckA : theme.speckB;
      ctx.globalAlpha = 0.08 + rand() * 0.14;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 3. Organic sunlit clearing in the center
    const clearing = ctx.createRadialGradient(cx, cy, 24, cx, cy, 340);
    clearing.addColorStop(0, theme.pathColor);
    clearing.addColorStop(0.68, theme.pathEdge);
    clearing.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.68;
    ctx.fillStyle = clearing;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 370, 320, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // 4. Concentric carved flagstone masonry rings
    drawCarvedFlagstoneRing(ctx, cx, cy, 110, 185, 14, theme, rand);
    drawCarvedFlagstoneRing(ctx, cx, cy, 192, 265, 20, theme, rand);
    drawCarvedFlagstoneRing(ctx, cx, cy, 272, 336, 26, theme, rand);

    // Central carved medallion
    ctx.beginPath();
    ctx.arc(cx, cy, 102, 0, Math.PI * 2);
    ctx.fillStyle = theme.slabMid;
    ctx.globalAlpha = 0.7;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = theme.slabDark;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 5. Glowing arcane rune glyphs etched around the battle arena
    drawArcaneRunes(ctx, cx, cy, 228, 16, theme.runeColor, theme.runeGlow);

    // 6. Stylized grass blades / glowing volcanic fissures / wildflower clusters around outer edge
    for (let i = 0; i < 260; i += 1) {
      const a = rand() * Math.PI * 2;
      const dist = 290 + rand() * 210;
      const x = cx + Math.cos(a) * dist;
      const y = cy + Math.sin(a) * dist;
      ctx.strokeStyle = rand() > 0.35 ? theme.speckA : theme.slabLight;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 14, y - 6 - rand() * 12);
      ctx.stroke();
    }

    // Accent wildflowers / glowing ember pebbles
    for (let i = 0; i < 85; i += 1) {
      const a = rand() * Math.PI * 2;
      const dist = 310 + rand() * 185;
      const x = cx + Math.cos(a) * dist;
      const y = cy + Math.sin(a) * dist;
      ctx.fillStyle = i % 2 === 0 ? theme.flowerA : theme.flowerB;
      ctx.globalAlpha = 0.62;
      ctx.beginPath();
      ctx.arc(x, y, 2.5 + rand() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    return finishTexture(canvas);
  });
}

// Matching 512x512 greyscale bump map for carved flagstones & ground relief
export function createArenaBumpTexture() {
  return cached('ground-bump', () => {
    const size = 512;
    const { canvas, ctx } = makeCanvas(size);
    const rand = seededRand(999);
    const cx = size / 2;
    const cy = size / 2;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    // Fine surface grain
    for (let i = 0; i < 600; i += 1) {
      const v = Math.floor(105 + rand() * 46);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * size, rand() * size, 3 + rand() * 6, 3 + rand() * 6);
    }

    // Raised stone slab rings with recessed dark mortar lines
    const rings = [[55, 92, 14], [96, 132, 20], [136, 168, 26]];
    for (const [r0, r1, segs] of rings) {
      const step = (Math.PI * 2) / segs;
      for (let i = 0; i < segs; i += 1) {
        const a0 = i * step + 0.02;
        const a1 = (i + 1) * step - 0.02;
        ctx.beginPath();
        ctx.arc(cx, cy, r1, a0, a1);
        ctx.arc(cx, cy, r0, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = '#c8c8c8';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#2a2a2a';
        ctx.stroke();
      }
    }
    return finishTexture(canvas, { color: false });
  });
}

// 1024x1024 Grand Obsidian & Gold Arcane Sanctuary floor for the App Home / Title Screen
export function createTitleFloorTexture() {
  return cached('title-floor', () => {
    const size = 1024;
    const { canvas, ctx } = makeCanvas(size);
    const rand = seededRand(777);
    const cx = size / 2;
    const cy = size / 2;

    const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.52);
    bg.addColorStop(0, '#34306e');
    bg.addColorStop(0.55, '#1d1b47');
    bg.addColorStop(1, '#0d0c24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    const theme = { slabLight: '#5a57a6', slabMid: '#35336e', slabDark: '#13122e' };
    drawCarvedFlagstoneRing(ctx, cx, cy, 120, 210, 16, theme, rand);
    drawCarvedFlagstoneRing(ctx, cx, cy, 220, 320, 24, theme, rand);
    drawCarvedFlagstoneRing(ctx, cx, cy, 330, 430, 32, theme, rand);

    // Radiating gold inlays
    ctx.strokeStyle = 'rgba(255, 198, 92, 0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 120, cy + Math.sin(a) * 120);
      ctx.lineTo(cx + Math.cos(a) * 430, cy + Math.sin(a) * 430);
      ctx.stroke();
    }

    // Glowing arcane gold & ember rings
    drawArcaneRunes(ctx, cx, cy, 265, 20, '#ffd15c', 'rgba(255, 180, 50, 0.7)');

    // Subtle magma fissures under the dragon side (top half)
    ctx.strokeStyle = 'rgba(255, 102, 36, 0.42)';
    ctx.shadowColor = 'rgba(255, 80, 0, 0.8)';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 4;
    for (let i = 0; i < 7; i += 1) {
      const sx = cx + (rand() - 0.5) * 340;
      const sy = cy - 120 - rand() * 220;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rand() - 0.5) * 90, sy + (rand() - 0.5) * 70);
      ctx.lineTo(sx + (rand() - 0.5) * 140, sy + (rand() - 0.5) * 110);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    return finishTexture(canvas);
  });
}

const LIQUID_PALETTES = {
  water: { base: '#2178a8', mid: '#3bb2db', hi: '#c2f3ff' },
  spore: { base: '#146b5e', mid: '#2dd4bf', hi: '#b8ffea' },
  lava: { base: '#9e1c0e', mid: '#ff5500', hi: '#ffe46b' },
  ice: { base: '#0c4a6e', mid: '#38bdf8', hi: '#e0f2fe' },
  void: { base: '#2e1065', mid: '#a21caf', hi: '#f0abfc' },
};

// Every liquid kind createLiquidTexture draws on purpose; any other name falls back to water.
export const LIQUID_KINDS = Object.freeze(Object.keys(LIQUID_PALETTES));

// Seamless repeatable animated liquid texture (see LIQUID_KINDS)
export function createLiquidTexture(kind = 'water') {
  return cached(`liquid:${kind}`, () => {
    const size = 256;
    const { canvas, ctx } = makeCanvas(size);
    const rand = seededRand(kind === 'lava' ? 611 : kind === 'spore' ? 511 : 411);

    const p = LIQUID_PALETTES[kind] ?? LIQUID_PALETTES.water;
    ctx.fillStyle = p.base;
    ctx.fillRect(0, 0, size, size);

    // Seamless horizontal flowing ribbons & ripples
    for (let i = 0; i < 48; i += 1) {
      const y = rand() * size;
      const h = 4 + rand() * 14;
      const grad = ctx.createLinearGradient(0, y, size, y);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.35, p.mid);
      grad.addColorStop(0.5, p.hi);
      grad.addColorStop(0.65, p.mid);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.45 + rand() * 0.4;
      ctx.beginPath();
      ctx.ellipse((rand() * size), y, 40 + rand() * 75, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return finishTexture(canvas, { repeat: true, rx: 3, ry: 1 });
  });
}

// Every kind createSurfaceTexture draws on purpose. 'stone' is the plain sculpted-stone default; any other
// name would silently fall back to it, so callers (and tests) check their kind against this list.
export const SURFACE_KINDS = Object.freeze(['stone', 'moss-stone', 'magma-rock', 'ice-rock', 'foliage', 'dragon-scale', 'armor']);

// Procedural surface detail maps for 3D rocks, trees, magma, dragon scales, and armor
export function createSurfaceTexture(kind) {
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
