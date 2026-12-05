// Classic layout: the ten legacy scenes' ring-masonry ground and its bump map. Colours come from the scene's own
// GROUND_THEMES row (`scene.colors`) until each scene gets a recipe. Behaviour is unchanged.
import { seededRand } from '../core.js';
import { drawArcaneRunes, drawCarvedFlagstoneRing } from './brushes.js';

// Today's painter, moved here with its body unchanged.
export function paintClassicGround(ctx, size, scene) {
  const theme = scene.colors;
  const rand = seededRand(scene.seed);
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

export function paintClassicBump(ctx, size) {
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
