// The title screen's own floor and bump map: an obsidian and gold arcane sanctuary of carved flagstone rings. Neither
// belongs to a scene recipe or a ground layout; each has its own cache key.
import { cached, makeCanvas, seededRand, finishTexture } from './core.js';
import { css, mixHex } from '../palette.js';
import { sceneRecipe } from '../scene-recipes.js';
import { BLACK, WHITE } from '../constants.js';

const BUMP_SIZE = 512;
const BUMP_SEED = 999;
// Slabs and background are the hub recipe's indigo, light to dark; the inlays and runes are its amber.
const SLAB_LIGHT_WHITE = 0.18;
const SLAB_MID_BLACK = 0.3;
const SLAB_DARK_BLACK = 0.78;
const CENTRE_LIFT = 0.12;
const BG_MID_BLACK = 0.45;
const BG_EDGE_BLACK = 0.85;
const INLAY_ALPHA = 0.35;
const RUNE_GLOW_ALPHA = 0.7;
// The magma fissures belong to the dragon on the title, not to the hub palette.
const FISSURE_COLOR = 'rgba(255, 102, 36, 0.42)';
const FISSURE_GLOW = 'rgba(255, 80, 0, 0.8)';

// 1024x1024 Grand Obsidian & Gold Arcane Sanctuary floor for the App Home / Title Screen
export function createTitleFloorTexture() {
  return cached('title-floor', () => {
    const size = 1024;
    const { canvas, ctx } = makeCanvas(size);
    const rand = seededRand(777);
    const cx = size / 2;
    const cy = size / 2;

    const recipe = sceneRecipe('hub');
    const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.52);
    bg.addColorStop(0, css(mixHex(recipe.dominant, WHITE, CENTRE_LIFT)));
    bg.addColorStop(0.55, css(mixHex(recipe.dominant, BLACK, BG_MID_BLACK)));
    bg.addColorStop(1, css(mixHex(recipe.dominant, BLACK, BG_EDGE_BLACK)));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    const theme = {
      slabLight: css(mixHex(recipe.dominant, WHITE, SLAB_LIGHT_WHITE)),
      slabMid: css(mixHex(recipe.dominant, BLACK, SLAB_MID_BLACK)),
      slabDark: css(mixHex(recipe.dominant, BLACK, SLAB_DARK_BLACK)),
    };
    drawCarvedFlagstoneRing(ctx, cx, cy, 120, 210, 16, theme, rand);
    drawCarvedFlagstoneRing(ctx, cx, cy, 220, 320, 24, theme, rand);
    drawCarvedFlagstoneRing(ctx, cx, cy, 330, 430, 32, theme, rand);

    // Radiating gold inlays
    ctx.strokeStyle = css(recipe.secondaryB, INLAY_ALPHA);
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 120, cy + Math.sin(a) * 120);
      ctx.lineTo(cx + Math.cos(a) * 430, cy + Math.sin(a) * 430);
      ctx.stroke();
    }

    // Glowing arcane gold & ember rings
    drawArcaneRunes(ctx, cx, cy, 265, 20, css(recipe.secondaryB), css(recipe.secondaryB, RUNE_GLOW_ALPHA));

    // Subtle magma fissures under the dragon side (top half)
    ctx.strokeStyle = FISSURE_COLOR;
    ctx.shadowColor = FISSURE_GLOW;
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

// Matching greyscale bump: fine grain with the three flagstone rings raised and their mortar lines recessed.
export function createTitleBumpTexture() {
  return cached('title-bump', () => {
    const { canvas, ctx } = makeCanvas(BUMP_SIZE);
    const rand = seededRand(BUMP_SEED);
    const centre = BUMP_SIZE / 2;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, BUMP_SIZE, BUMP_SIZE);
    for (let i = 0; i < 600; i += 1) {
      const v = Math.floor(105 + rand() * 46);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * BUMP_SIZE, rand() * BUMP_SIZE, 3 + rand() * 6, 3 + rand() * 6);
    }
    const rings = [[55, 92, 14], [96, 132, 20], [136, 168, 26]];
    for (const [inner, outer, segments] of rings) {
      const step = (Math.PI * 2) / segments;
      for (let i = 0; i < segments; i += 1) {
        ctx.beginPath();
        ctx.arc(centre, centre, outer, i * step + 0.02, (i + 1) * step - 0.02);
        ctx.arc(centre, centre, inner, (i + 1) * step - 0.02, i * step + 0.02, true);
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

// ---------------------------------------------------------------- ring masonry

export function drawCarvedFlagstoneRing(ctx, cx, cy, innerR, outerR, segments, theme, rand) {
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

export function drawArcaneRunes(ctx, cx, cy, radius, count, color, glow) {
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
