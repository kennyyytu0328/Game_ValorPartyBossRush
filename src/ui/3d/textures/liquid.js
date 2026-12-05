import { cached, makeCanvas, seededRand, finishTexture } from './core.js';

const LIQUID_PALETTES = {
  water: { base: '#2178a8', mid: '#3bb2db', hi: '#c2f3ff' },
  spore: { base: '#146b5e', mid: '#2dd4bf', hi: '#b8ffea' },
  lava: { base: '#9e1c0e', mid: '#ff5500', hi: '#ffe46b' },
  ice: { base: '#0c4a6e', mid: '#38bdf8', hi: '#e0f2fe' },
  void: { base: '#2e1065', mid: '#a21caf', hi: '#f0abfc' },
  star: { base: '#0b1646', mid: '#2f6fd0', hi: '#cfeaff', sparkle: true },
};

// Every liquid kind createLiquidTexture draws on purpose; any other name falls back to water.
export const LIQUID_KINDS = Object.freeze(Object.keys(LIQUID_PALETTES));

const SPARKLE_COUNT = 46;

// Tiny bright points, like stars mirrored in a night pool.
function paintSparkles(ctx, rand, size, colour) {
  ctx.fillStyle = colour;
  for (let i = 0; i < SPARKLE_COUNT; i += 1) {
    ctx.globalAlpha = 0.45 + rand() * 0.5;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 0.8 + rand() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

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
    if (p.sparkle) paintSparkles(ctx, rand, size, p.hi);
    return finishTexture(canvas, { repeat: true, rx: 3, ry: 1 });
  });
}
