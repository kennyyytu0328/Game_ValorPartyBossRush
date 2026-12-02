// Procedural stylized canvas textures for 3D arenas and particles (no external image files needed).
import { CanvasTexture, SRGBColorSpace } from './vendor/three-slim.js';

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

// Soft glowing radial sprite for particles, fireflies, spores, embers and spell trails.
export function createGlowTexture(inner = '#ffffff', mid = 'rgba(255,255,255,0.45)', outer = 'rgba(255,255,255,0)') {
  const { canvas, ctx } = makeCanvas(64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, inner);
  g.addColorStop(0.4, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

const GROUND_THEMES = {
  'stone-golem': {
    seed: 101,
    baseTop: '#4e8a52',
    baseMid: '#3a6f44',
    baseOuter: '#224732',
    pathColor: '#b7a98a',
    pathEdge: '#8a8267',
    speckA: '#6ab064',
    speckB: '#2d5738',
    runeColor: 'rgba(126, 232, 255, 0.42)',
    tileColor: 'rgba(218, 212, 188, 0.28)',
  },
  'spore-king': {
    seed: 202,
    baseTop: '#2f2957',
    baseMid: '#211c42',
    baseOuter: '#131029',
    pathColor: '#483b75',
    pathEdge: '#322659',
    speckA: '#49e6b8',
    speckB: '#9e5cf6',
    runeColor: 'rgba(94, 242, 180, 0.45)',
    tileColor: 'rgba(155, 118, 255, 0.2)',
  },
  'goblin-chief': {
    seed: 303,
    baseTop: '#7d563c',
    baseMid: '#5c3c29',
    baseOuter: '#382217',
    pathColor: '#9c7450',
    pathEdge: '#6e4d33',
    speckA: '#b3875b',
    speckB: '#472a1c',
    runeColor: 'rgba(255, 132, 56, 0.46)',
    tileColor: 'rgba(255, 198, 138, 0.18)',
  },
  'lava-colossus': {
    seed: 404,
    baseTop: '#4a353b',
    baseMid: '#332229',
    baseOuter: '#1c1016',
    pathColor: '#694a42',
    pathEdge: '#472d28',
    speckA: '#ff6b2b',
    speckB: '#26181e',
    runeColor: 'rgba(255, 118, 46, 0.58)',
    tileColor: 'rgba(255, 168, 92, 0.24)',
  },
  'flame-shaman': {
    seed: 505,
    baseTop: '#472434',
    baseMid: '#301624',
    baseOuter: '#190a14',
    pathColor: '#6e2e3d',
    pathEdge: '#451a27',
    speckA: '#ff922b',
    speckB: '#210d17',
    runeColor: 'rgba(255, 180, 56, 0.6)',
    tileColor: 'rgba(255, 120, 80, 0.24)',
  },
  'magma-dragon': {
    seed: 606,
    baseTop: '#3d2124',
    baseMid: '#291316',
    baseOuter: '#14080a',
    pathColor: '#5e2c26',
    pathEdge: '#3b1815',
    speckA: '#ff5429',
    speckB: '#1c0c0e',
    runeColor: 'rgba(255, 210, 68, 0.65)',
    tileColor: 'rgba(255, 92, 42, 0.3)',
  },
};

export function createArenaGroundTexture(bossId) {
  const theme = GROUND_THEMES[bossId] ?? GROUND_THEMES['stone-golem'];
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rand = seededRand(theme.seed);
  const cx = size / 2;
  const cy = size / 2;

  // Radial stylized grass / stone / dirt base
  const bg = ctx.createRadialGradient(cx, cy, 30, cx, cy, size * 0.52);
  bg.addColorStop(0, theme.baseTop);
  bg.addColorStop(0.62, theme.baseMid);
  bg.addColorStop(1, theme.baseOuter);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Soft painterly patches
  for (let i = 0; i < 160; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 32;
    ctx.fillStyle = i % 2 === 0 ? theme.speckA : theme.speckB;
    ctx.globalAlpha = 0.12 + rand() * 0.14;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.55 + rand() * 0.45), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Stylized sandy/carved central clearing
  const clearing = ctx.createRadialGradient(cx, cy, 18, cx, cy, 165);
  clearing.addColorStop(0, theme.pathColor);
  clearing.addColorStop(0.7, theme.pathEdge);
  clearing.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = clearing;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 185, 145, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Carved stone slabs around the battle ring
  ctx.strokeStyle = theme.tileColor;
  ctx.lineWidth = 3;
  for (let ring = 1; ring <= 3; ring += 1) {
    const r = 52 * ring;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52);
    ctx.lineTo(cx + Math.cos(a) * 156, cy + Math.sin(a) * 156);
    ctx.stroke();
  }

  // Glowing arcane/battle circle in the middle
  ctx.strokeStyle = theme.runeColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 96, 0, Math.PI * 2);
  ctx.stroke();

  // Grass tufts / pebble details
  for (let i = 0; i < 90; i += 1) {
    const angle = rand() * Math.PI * 2;
    const dist = 115 + rand() * 130;
    const x = cx + Math.cos(angle) * dist;
    const y = cy + Math.sin(angle) * dist;
    ctx.fillStyle = rand() > 0.5 ? theme.speckA : theme.tileColor;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(x, y, 2 + rand() * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}
