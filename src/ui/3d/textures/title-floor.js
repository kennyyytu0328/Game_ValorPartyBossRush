// The title screen's own floor and bump map: an obsidian and gold arcane sanctuary of carved flagstone rings. Neither
// belongs to a scene recipe or a ground layout; each has its own cache key.
import { cached, makeCanvas, seededRand, finishTexture } from './core.js';
import { drawArcaneRunes, drawCarvedFlagstoneRing } from './ground/brushes.js';

const BUMP_SIZE = 512;
const BUMP_SEED = 999;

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
