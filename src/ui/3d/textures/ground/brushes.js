// Painting helpers shared by every ground layout.
import { css } from '../../palette.js';
import { ARENA_DISC_RADIUS, TAU } from '../../constants.js';
import { worldLengthToCanvas, worldToCanvas } from '../../stream-arc.js';

export const CENTRE = 0.5;
export const REFERENCE_SIZE = 1024;
// Heroes, minions and the boss stand inside this radius: 7.5 of the 14.5 world units of the ground disc.
export const ARENA_CLEAR_RADIUS = 7.5;
export const CLEAR_FRACTION = ARENA_CLEAR_RADIUS / ARENA_DISC_RADIUS / 2;
const CLEAR_FADE_START = 0.95;
const CLEAR_FADE_END = 1.3;
const INSIDE_GAIN = 0.3;

export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const pick = (rand, list) => list[Math.floor(rand() * list.length)];
export const scatter = (rand) => rand() + rand() - 1;

// Strength of a decoration at (x, y): weak inside the clear zone, full outside it.
export function gainAt(x, y, size) {
  const d = Math.hypot(x - size / 2, y - size / 2) / size;
  return lerp(INSIDE_GAIN, 1, smoothstep(CLEAR_FRACTION * CLEAR_FADE_START, CLEAR_FRACTION * CLEAR_FADE_END, d));
}

export function polar(size, radius, angle) {
  return [size * (CENTRE + Math.cos(angle) * radius), size * (CENTRE + Math.sin(angle) * radius)];
}

export function outsidePoint(rand, size, rMin, rMax) {
  return polar(size, lerp(rMin, rMax, Math.sqrt(rand())), rand() * TAU);
}

export function softBlob(ctx, x, y, radius, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, css(color, alpha));
  g.addColorStop(1, css(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

export function paintBlobs(ctx, size, rand, colors, count, [rMin, rMax], alpha) {
  for (let i = 0; i < count; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    softBlob(ctx, x, y, lerp(rMin, rMax, rand()), colors[i % colors.length], alpha * gainAt(x, y, size) * (0.6 + rand() * 0.6));
  }
}

export function paintBrushStrokes(ctx, size, rand, colors, count, alpha) {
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

// Wandering lines over the outer ground: a wide soft halo under a thin bright core, in one colour.
export function paintWanderingLines(ctx, size, rand, colour, spec) {
  const unit = size / REFERENCE_SIZE;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < spec.count; i += 1) {
    let [x, y] = outsidePoint(rand, size, CLEAR_FRACTION + 0.04, 0.47);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let step = 0; step < spec.steps; step += 1) {
      x += scatter(rand) * spec.reach * unit;
      y += scatter(rand) * spec.reach * unit;
      ctx.lineTo(x, y);
    }
    ctx.lineWidth = spec.halo * unit;
    ctx.strokeStyle = css(colour, spec.haloAlpha);
    ctx.stroke();
    ctx.lineWidth = spec.core * unit;
    ctx.strokeStyle = css(colour, spec.coreAlpha);
    ctx.stroke();
  }
}

// Wet ground round a pond liquid (`liquid.at`, world units): two soft rings of `color`. Any other liquid shape
// has no pond to dampen, so nothing is painted.
const POND_BANK_REACH = 4.8;
const POND_BANK_RINGS = [[1, 0.5], [0.7, 0.4]];

export function paintPondBank(ctx, size, color, liquid) {
  if (liquid?.shape !== 'pond') return;
  const [x, y] = worldToCanvas(...liquid.at).map((fraction) => fraction * size);
  const reach = worldLengthToCanvas(POND_BANK_REACH) * size;
  POND_BANK_RINGS.forEach(([share, alpha]) => softBlob(ctx, x, y, reach * share, color, alpha));
}

// The spots of one prop kind in a scene's props (`scene.props`, absent in a bare test scene), as canvas pixels.
export function propSpotsOnCanvas(scene, kind, size) {
  return (scene.props ?? []).filter((prop) => prop.kind === kind)
    .flatMap((prop) => prop.spots.map(([x, z]) => worldToCanvas(x, z).map((fraction) => fraction * size)));
}

export function paintGradientBase(ctx, size, stops) {
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.04, size / 2, size / 2, size * 0.54);
  stops.forEach(([at, color]) => g.addColorStop(at, css(color)));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
}

export function paintVignette(ctx, size, color, alpha) {
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.3, size / 2, size / 2, size * 0.52);
  g.addColorStop(0, css(color, 0));
  g.addColorStop(0.55, css(color, alpha * 0.45));
  g.addColorStop(1, css(color, alpha));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
}
