// Sky textures (spec 5.2): a vertical gradient, dark at the top and bright at the horizon,
// with one painted motif per chapter mood. Seeded, so the same arguments always give the same sky.
import { css } from '../palette.js';
import { TAU } from '../constants.js';
import { cached, makeCanvas, seededRand, finishTexture } from './core.js';

const SKY_SIZE = 512;
const HORIZON_STOP = 0.82;

function paintGradient(ctx, top, horizon) {
  const g = ctx.createLinearGradient(0, 0, 0, SKY_SIZE);
  g.addColorStop(0, css(top));
  g.addColorStop(HORIZON_STOP, css(horizon));
  g.addColorStop(1, css(horizon));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SKY_SIZE, SKY_SIZE);
}

function blob(ctx, x, y, r, rgba) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function stars(ctx, rand, count, maxY, alpha) {
  for (let i = 0; i < count; i += 1) {
    const r = 0.4 + rand() * 1.1;
    ctx.fillStyle = `rgba(255,255,255,${alpha * (0.4 + rand() * 0.6)})`;
    ctx.beginPath();
    ctx.arc(rand() * SKY_SIZE, rand() * maxY, r, 0, TAU);
    ctx.fill();
  }
}

// Sunlight breaking through leaves: soft light shafts plus dark leaf clusters at the top edge.
function canopy(ctx, rand) {
  for (let i = 0; i < 5; i += 1) {
    blob(ctx, rand() * SKY_SIZE, SKY_SIZE * (0.3 + rand() * 0.3), 90 + rand() * 60, 'rgba(255,248,200,0.22)');
  }
  ctx.fillStyle = 'rgba(20,60,30,0.34)';
  for (let i = 0; i < 46; i += 1) {
    ctx.beginPath();
    ctx.ellipse(rand() * SKY_SIZE, rand() * SKY_SIZE * 0.2, 14 + rand() * 26, 8 + rand() * 12, rand() * TAU, 0, TAU);
    ctx.fill();
  }
}

// Daylight pouring through a cave mouth: one bright shaft and a few floating dust specks.
function caveLight(ctx, rand) {
  blob(ctx, SKY_SIZE * 0.62, SKY_SIZE * 0.55, 190, 'rgba(210,235,255,0.36)');
  blob(ctx, SKY_SIZE * 0.62, SKY_SIZE * 0.35, 90, 'rgba(255,255,255,0.3)');
  stars(ctx, rand, 40, SKY_SIZE * 0.8, 0.5);
}

// Low glowing sun with layered cloud bands.
function dusk(ctx, rand) {
  blob(ctx, SKY_SIZE * 0.35, SKY_SIZE * HORIZON_STOP, 150, 'rgba(255,200,120,0.5)');
  for (let i = 0; i < 9; i += 1) {
    ctx.fillStyle = `rgba(255,170,120,${0.08 + rand() * 0.1})`;
    ctx.beginPath();
    ctx.ellipse(rand() * SKY_SIZE, SKY_SIZE * (0.45 + rand() * 0.35), 90 + rand() * 120, 6 + rand() * 9, 0, 0, TAU);
    ctx.fill();
  }
}

// Volcanic ash: heavy dark clouds with a hot glow below.
function ash(ctx, rand) {
  blob(ctx, SKY_SIZE * 0.5, SKY_SIZE * 0.9, 260, 'rgba(255,110,40,0.3)');
  for (let i = 0; i < 26; i += 1) {
    blob(ctx, rand() * SKY_SIZE, rand() * SKY_SIZE * 0.7, 50 + rand() * 70, 'rgba(30,24,24,0.22)');
  }
}

// Curtains of light hanging from the upper sky. A showcase camera looks down, so only the top third of the dome is in
// frame: the bands sit there, tall and strong enough to read as an aurora at a glance, and fade to their own colour
// (not white) so the sky behind them is tinted rather than washed out.
const AURORA_BANDS = [
  { rgb: '110,255,200', top: 0.03 },
  { rgb: '190,120,255', top: 0.11 },
  { rgb: '90,235,255', top: 0.19 },
];
const AURORA_ALPHA = 0.5;
const AURORA_HEIGHT = 120;
const AURORA_STRIP = 8;
const AURORA_WAVE = 22;

function aurora(ctx, rand) {
  stars(ctx, rand, 90, SKY_SIZE * 0.6, 0.8);
  AURORA_BANDS.forEach(({ rgb, top }, band) => {
    const baseY = SKY_SIZE * top;
    for (let x = 0; x < SKY_SIZE; x += AURORA_STRIP) {
      const y = baseY + Math.sin(x * 0.02 + band * 2 + rand() * 0.2) * AURORA_WAVE;
      const g = ctx.createLinearGradient(0, y, 0, y + AURORA_HEIGHT);
      g.addColorStop(0, `rgba(${rgb},${AURORA_ALPHA})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x, y, AURORA_STRIP, AURORA_HEIGHT);
    }
  });
}

// A bright sky over a sea of cloud: broad white banks low down, a few high wisps and a warm sun glow at the horizon.
const CLOUD_BANKS = 16;
const CLOUD_WISPS = 7;

function cloudSea(ctx, rand) {
  blob(ctx, SKY_SIZE * 0.5, SKY_SIZE * HORIZON_STOP, 240, 'rgba(255,226,150,0.4)');
  for (let i = 0; i < CLOUD_WISPS; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.1 + rand() * 0.1})`;
    ctx.beginPath();
    ctx.ellipse(rand() * SKY_SIZE, SKY_SIZE * (0.12 + rand() * 0.3), 80 + rand() * 120, 5 + rand() * 8, 0, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < CLOUD_BANKS; i += 1) {
    blob(ctx, rand() * SKY_SIZE, SKY_SIZE * (0.6 + rand() * 0.3), 60 + rand() * 90, 'rgba(255,255,255,0.3)');
  }
}

// Deep water seen from below: slanting shafts of pale light from the surface and a scatter of rising bubbles.
const SHAFT_COUNT = 7;
const BUBBLE_COUNT = 70;

function deepWater(ctx, rand) {
  for (let i = 0; i < SHAFT_COUNT; i += 1) {
    const x = SKY_SIZE * (0.05 + (i / SHAFT_COUNT) * 0.9) + rand() * 30;
    const g = ctx.createLinearGradient(x, 0, x + 80, SKY_SIZE * 0.8);
    g.addColorStop(0, 'rgba(160,240,235,0.26)');
    g.addColorStop(1, 'rgba(160,240,235,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 26 + rand() * 30, 0);
    ctx.lineTo(x + 130 + rand() * 40, SKY_SIZE * 0.8);
    ctx.lineTo(x + 60, SKY_SIZE * 0.8);
    ctx.closePath();
    ctx.fill();
  }
  stars(ctx, rand, BUBBLE_COUNT, SKY_SIZE * 0.85, 0.5);
}

// Poison haze: layered bands of green-grey mist lying low, a few pale spore lights and dim drifting motes.
const MIST_BANDS = 9;
const SPORE_COUNT = 34;

function miasma(ctx, rand) {
  for (let i = 0; i < MIST_BANDS; i += 1) {
    const y = SKY_SIZE * (0.35 + (i / MIST_BANDS) * 0.5);
    blob(ctx, rand() * SKY_SIZE, y, 110 + rand() * 90, 'rgba(150,175,90,0.16)');
  }
  for (let i = 0; i < SPORE_COUNT; i += 1) {
    blob(ctx, rand() * SKY_SIZE, SKY_SIZE * (0.2 + rand() * 0.65), 4 + rand() * 6, 'rgba(190,255,110,0.55)');
  }
  stars(ctx, rand, BUBBLE_COUNT, SKY_SIZE * 0.85, 0.2);
}

function nebula(ctx, rand) {
  const tints = ['rgba(120,90,255,0.22)', 'rgba(60,190,255,0.18)', 'rgba(255,100,170,0.14)'];
  for (let i = 0; i < 14; i += 1) {
    blob(ctx, rand() * SKY_SIZE, rand() * SKY_SIZE * 0.75, 70 + rand() * 110, tints[i % tints.length]);
  }
  stars(ctx, rand, 140, SKY_SIZE * 0.85, 0.9);
}

function starfield(ctx, rand) {
  stars(ctx, rand, 220, SKY_SIZE * 0.85, 0.95);
}

const MOTIF_PAINTERS = {
  canopy,
  'cave-light': caveLight,
  dusk,
  ash,
  aurora,
  nebula,
  'cloud-sea': cloudSea,
  'deep-water': deepWater,
  miasma,
  stars: starfield,
};

export const SKY_MOTIFS = Object.freeze(Object.keys(MOTIF_PAINTERS));

export function createSkyTexture({ top, horizon, motif, seed }) {
  const paint = MOTIF_PAINTERS[motif];
  if (!paint) throw new Error(`unknown sky motif: ${motif}`);
  return cached(`sky:${top}:${horizon}:${motif}:${seed}`, () => {
    const { canvas, ctx } = makeCanvas(SKY_SIZE);
    paintGradient(ctx, top, horizon);
    paint(ctx, seededRand(seed));
    return finishTexture(canvas);
  });
}
