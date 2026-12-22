// Temple layout (chapter 5): a round marble floor laid in rings of polished tiles in two tones, with gold inlay bands and
// a gold sun in the middle. Marble is near white, so it is darkened: under a bright key it would clip to a flat sheet.
// Past the terrace only cloud is painted (a showcase shows it). Colours come from the scene recipe: dominant is the
// marble, secondaryA the second tile and the veins, secondaryB the gold, liquidColor the cloud.
import { css, mixHex } from '../../palette.js';
import { seededRand } from '../core.js';
import { ARENA_DISC_RADIUS, BLACK, TAU, WHITE } from '../../constants.js';
import { paintBlobs, paintGradientBase } from './brushes.js';

const FLOOR_RADIUS = 9.2; // world units
const RINGS = [[1.7, 3.2, 14], [3.2, 5.3, 20], [5.3, 7.1, 28], [7.5, 9.2, 36]]; // [inner, outer, tiles]
const BANDS = [[1.55, 0.16], [5.3, 0.1], [7.3, 0.3], [9.05, 0.12]]; // [radius, width]
const SUN = { rays: 16, inner: 0.62, outer: 1.42 };
const GAP = 0.045;
const VEINS = 3;
const BUMP = { tile: '#a0a0a0', gap: '#3c3c3c', gold: '#b8b8b8' };

const inPixels = (size) => (units) => (units / (ARENA_DISC_RADIUS * 2)) * size;

function floorPalette({ dominant, secondaryA, secondaryB, liquidColor }) {
  const marble = mixHex(dominant, BLACK, 0.1);
  return {
    light: marble, warm: mixHex(marble, WHITE, 0.25), dark: mixHex(mixHex(marble, secondaryA, 0.45), BLACK, 0.08), vein: mixHex(secondaryA, BLACK, 0.3),
    gap: mixHex(secondaryA, BLACK, 0.5), gold: mixHex(secondaryB, BLACK, 0.12), goldLight: mixHex(secondaryB, WHITE, 0.35), cloud: liquidColor, cloudShade: mixHex(liquidColor, BLACK, 0.18),
  };
}

// Calls draw(path, ring, tile, middle) for every tile; path() traces its outline round the origin.
function eachTile(ctx, px, draw) {
  RINGS.forEach(([inner, outer, count], ring) => {
    for (let i = 0; i < count; i += 1) {
      const [from, to] = [(i / count) * TAU, ((i + 1) / count) * TAU];
      const path = () => {
        ctx.beginPath();
        ctx.arc(0, 0, px(outer - GAP), from + GAP / outer, to - GAP / outer);
        ctx.arc(0, 0, px(inner + GAP), to - GAP / inner, from + GAP / inner, true);
        ctx.closePath();
      };
      draw(path, ring, i, { heading: (from + to) / 2, radius: (inner + outer) / 2 });
    }
  });
}

function paintVeins(ctx, px, rand, pal, { heading, radius }) {
  ctx.strokeStyle = css(pal.vein, 0.22);
  for (let v = 0; v < VEINS; v += 1) {
    let [x, y] = [Math.cos(heading) * px(radius) + (rand() - 0.5) * px(1.6), Math.sin(heading) * px(radius) + (rand() - 0.5) * px(1.6)];
    ctx.lineWidth = px(0.02 + rand() * 0.03);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s += 1) { x += (rand() - 0.4) * px(0.6); y += (rand() - 0.5) * px(0.6); ctx.lineTo(x, y); }
    ctx.stroke();
  }
}

function paintTiles(ctx, px, rand, pal) {
  eachTile(ctx, px, (path, ring, i, middle) => {
    ctx.save();
    path();
    const tone = (i + ring) % 2 ? pal.dark : pal.light;
    ctx.fillStyle = css(mixHex(tone, pal.warm, rand() * 0.35));
    ctx.fill();
    ctx.clip();
    paintVeins(ctx, px, rand, pal, middle);
    ctx.restore();
  });
}

function strokeBands(ctx, px, colour) {
  ctx.strokeStyle = colour;
  BANDS.forEach(([radius, width]) => {
    ctx.lineWidth = px(width);
    ctx.beginPath(); ctx.arc(0, 0, px(radius), 0, TAU); ctx.stroke();
  });
}

function sunPath(ctx, px) {
  ctx.beginPath();
  for (let i = 0; i < SUN.rays * 2; i += 1) {
    const [angle, r] = [(i / (SUN.rays * 2)) * TAU, px(i % 2 ? SUN.inner : SUN.outer)];
    ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  ctx.closePath();
}

function paintSun(ctx, px, pal) {
  ctx.fillStyle = css(pal.light);
  ctx.beginPath(); ctx.arc(0, 0, px(1.55), 0, TAU); ctx.fill();
  sunPath(ctx, px);
  ctx.fillStyle = css(pal.gold);
  ctx.fill();
  ctx.fillStyle = css(pal.goldLight);
  ctx.beginPath(); ctx.arc(0, 0, px(0.45), 0, TAU); ctx.fill();
}

export function paintTemple(ctx, size, scene) {
  const rand = seededRand(scene.seed);
  const pal = floorPalette(scene.recipe);
  const px = inPixels(size);
  paintGradientBase(ctx, size, [[0, pal.cloud], [1, pal.cloudShade]]);
  paintBlobs(ctx, size, rand, [pal.cloud, pal.cloudShade, WHITE], 60, [50, 150], 0.25);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.fillStyle = css(pal.gap);
  ctx.beginPath(); ctx.arc(0, 0, px(FLOOR_RADIUS), 0, TAU); ctx.fill();
  paintTiles(ctx, px, seededRand(scene.slabSeed), pal);
  strokeBands(ctx, px, css(pal.gold));
  paintSun(ctx, px, pal);
  ctx.restore();
}

export function paintTempleBump(ctx, size) {
  const px = inPixels(size);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.fillStyle = BUMP.gap;
  ctx.beginPath(); ctx.arc(0, 0, px(FLOOR_RADIUS), 0, TAU); ctx.fill();
  ctx.fillStyle = BUMP.tile;
  eachTile(ctx, px, (path) => { path(); ctx.fill(); });
  strokeBands(ctx, px, BUMP.gold);
  ctx.restore();
}
