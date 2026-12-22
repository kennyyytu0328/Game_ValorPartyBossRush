// A radial alpha map that feathers the edge of the ground disc, so the painted ground melts into the terrain round it.
import { cached, makeCanvas, finishTexture } from './core.js';

const FADE_SIZE = 256;
// The disc stays opaque to this fraction of its radius, then fades to nothing at its rim.
export const FADE_START = 0.82;

// Greyscale alpha map for the ground disc: opaque in the middle, feathered to transparent at the rim.
export function createEdgeFadeTexture() {
  return cached('edge-fade', () => {
    const { canvas, ctx } = makeCanvas(FADE_SIZE);
    const half = FADE_SIZE / 2;
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(FADE_START, '#ffffff');
    g.addColorStop(1, '#000000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FADE_SIZE, FADE_SIZE);
    return finishTexture(canvas, { color: false });
  });
}
