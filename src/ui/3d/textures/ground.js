import { cached, makeCanvas, seededRand, finishTexture } from './core.js';
import { sceneRecipe } from '../scene-recipes.js';
import { paintMeadow, paintVoid, paintSlabBump } from './ground-painters.js';

const GROUND_SIZE = 1024;
const BUMP_SIZE = 512;
// Heroes, minions and the boss stand inside this radius (world units); the ground disc radius is 14.5.
export const ARENA_CLEAR_RADIUS = 7.5;

export const GROUND_THEMES = {
  'stone-golem': {
    seed: 101,
    layout: 'meadow',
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
    layout: 'classic',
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
    layout: 'classic',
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
    layout: 'classic',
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
    layout: 'classic',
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
    layout: 'classic',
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
    layout: 'classic',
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
    layout: 'classic',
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
    layout: 'classic',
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
    layout: 'classic',
    baseTop: '#6a4a9c',
    baseMid: '#4a2e78',
    baseOuter: '#24143f',
    pathColor: '#8463b8',
    pathEdge: '#523a82',
    slabLight: '#b39ae0',
    slabMid: '#7c5fb4',
    slabDark: '#3a2563',
    speckA: '#c084fc',
    speckB: '#28164a',
    flowerA: '#d946ef',
    flowerB: '#a78bfa',
    runeColor: '#c084fc',
    runeGlow: 'rgba(192, 132, 252, 0.68)',
  },
  'abyss-assassin': {
    seed: 1111,
    layout: 'classic',
    baseTop: '#5e3e8c',
    baseMid: '#40266a',
    baseOuter: '#1e1036',
    pathColor: '#7856aa',
    pathEdge: '#483174',
    slabLight: '#a68bd6',
    slabMid: '#7052a6',
    slabDark: '#321e58',
    speckA: '#e879f9',
    speckB: '#22123f',
    flowerA: '#d946ef',
    flowerB: '#c084fc',
    runeColor: '#e879f9',
    runeGlow: 'rgba(232, 121, 249, 0.7)',
  },
  'void-mage': {
    seed: 1212,
    layout: 'void',
    baseTop: '#523480',
    baseMid: '#361f5e',
    baseOuter: '#180b2e',
    pathColor: '#6c4c9e',
    pathEdge: '#3e2868',
    slabLight: '#9a7fcc',
    slabMid: '#65489a',
    slabDark: '#2a184c',
    speckA: '#f0abfc',
    speckB: '#1c0e36',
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

// Today's painter, moved behind the GROUND_PAINTERS table with its body unchanged.
function paintClassicGround(ctx, size, theme, rand) {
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
}

export const GROUND_PAINTERS = Object.freeze({
  classic: paintClassicGround,
  meadow: paintMeadow,
  void: paintVoid,
});

// 1024x1024 Hand-painted stylized arena ground texture
export function createArenaGroundTexture(bossId) {
  return cached(`ground:${bossId}`, () => {
    const base = GROUND_THEMES[bossId] ?? GROUND_THEMES['stone-golem'];
    const theme = base.layout === 'classic' ? base : { ...base, recipe: sceneRecipe(bossId) };
    const { canvas, ctx } = makeCanvas(GROUND_SIZE);
    GROUND_PAINTERS[theme.layout](ctx, GROUND_SIZE, theme, seededRand(theme.seed));
    return finishTexture(canvas);
  });
}

function paintClassicBump(ctx, size) {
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
}

// Matching 512x512 greyscale bump map: slab tops raised, gaps lowered, following the layout's stones.
export function createArenaBumpTexture(layout = 'classic') {
  return cached(`ground-bump:${layout}`, () => {
    const { canvas, ctx } = makeCanvas(BUMP_SIZE);
    if (layout === 'classic') paintClassicBump(ctx, BUMP_SIZE);
    else paintSlabBump(ctx, BUMP_SIZE, layout);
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
