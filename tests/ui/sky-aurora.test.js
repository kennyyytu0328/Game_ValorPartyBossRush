import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createSkyTexture } from '../../src/ui/3d/textures/sky.js';

const SKY_SIZE = 512;
const VISIBLE_THIRD = SKY_SIZE / 3;
const MIN_ALPHA = 0.4;
const alphaOf = (colour) => Number(/,([\d.]+)\)$/.exec(colour)[1]);

// A recording 2D context: remembers every fillRect with the gradient that was the fill style at the time.
function recordingContext(rects) {
  const state = { fillStyle: null };
  return new Proxy({}, {
    get: (_t, key) => {
      if (key === 'canvas') return {};
      if (key === 'createLinearGradient') {
        return () => {
          const stops = [];
          return { stops, addColorStop: (offset, colour) => stops.push([offset, colour]) };
        };
      }
      if (key === 'fillRect') return (x, y, w, h) => rects.push({ y, h, style: state.fillStyle });
      if (key === 'fillStyle') return state.fillStyle;
      return () => ({ addColorStop() {} });
    },
    set: (_t, key, value) => {
      if (key === 'fillStyle') state.fillStyle = value;
      return true;
    },
  });
}

describe('the aurora sky', () => {
  const rects = [];
  beforeAll(() => {
    vi.stubGlobal('document', {
      createElement: () => ({ width: 0, height: 0, getContext: () => recordingContext(rects) }),
    });
    createSkyTexture({ top: 0x8fb4e4, horizon: 0xdae6f6, motif: 'aurora', seed: 5 });
  });
  afterAll(() => vi.unstubAllGlobals());

  it('hangs its curtains in the top third of the dome, where a showcase camera looks', () => {
    const curtains = rects.filter((r) => r.style?.stops && r.h < SKY_SIZE);
    expect(curtains.length).toBeGreaterThan(0);
    for (const { y } of curtains) expect(y).toBeLessThan(VISIBLE_THIRD);
  });

  it('paints them strongly and fades each to its own colour, not to white', () => {
    const curtains = rects.filter((r) => r.style?.stops && r.h < SKY_SIZE);
    for (const { style } of curtains) {
      const [[, head], [, tail]] = style.stops;
      expect(alphaOf(head)).toBeGreaterThanOrEqual(MIN_ALPHA);
      expect(tail.startsWith(head.slice(0, head.lastIndexOf(',')))).toBe(true);
    }
  });
});
