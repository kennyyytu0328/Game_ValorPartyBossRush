// Sophisticated procedural stylized PBR textures (albedo, bump, emissive, animated liquid)
// inspired by hand-painted 3/4 fantasy RPG arenas. Cached per key for instant reuse.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../vendor/three-slim.js';

const CACHE = new Map();

export function cached(key, build) {
  if (CACHE.has(key)) return CACHE.get(key);
  const tex = build();
  CACHE.set(key, tex);
  return tex;
}

export function makeCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d') };
}

export function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function finishTexture(canvas, { color = true, repeat = false, rx = 1, ry = 1 } = {}) {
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
