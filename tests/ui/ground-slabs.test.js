import { describe, it, expect } from 'vitest';
import { buildSlabs } from '../../src/ui/3d/textures/ground-painters.js';

const MIN_AREA = 2e-4;

const signedArea = (points) => points.reduce((sum, [x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length];
  return sum + (x * ny - nx * y) / 2;
}, 0);

describe.each(['meadow', 'void'])('buildSlabs(%s)', (layout) => {
  it('is deterministic', () => {
    expect(buildSlabs(layout)).toEqual(buildSlabs(layout));
  });

  it('has slabs', () => {
    expect(buildSlabs(layout).length).toBeGreaterThan(20);
  });

  it('has no inverted or degenerate slab', () => {
    const areas = buildSlabs(layout).map((slab) => signedArea(slab.points));
    const sign = Math.sign(areas[0]);
    for (const area of areas) {
      expect(Math.sign(area)).toBe(sign);
      expect(Math.abs(area)).toBeGreaterThan(MIN_AREA);
    }
  });
});
