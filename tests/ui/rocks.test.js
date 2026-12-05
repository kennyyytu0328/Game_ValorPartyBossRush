import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Group } from '../../src/ui/3d/vendor/three-slim.js';
import { PROP_BUILDERS } from '../../src/ui/3d/props/index.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const LEGACY_REACH_LIMIT = 1.4;
const SCALE = 1.5;

beforeAll(stubCanvas);
afterAll(unstubCanvas);

describe('legacy rocks (no recipe)', () => {
  it('a cluster stays within 1.4 x its scale of the spot', () => {
    const root = new Group();
    PROP_BUILDERS.rocks(root, { spots: [[0, 0, SCALE]], color: 0x6e4a35, accent: 0xff5500, texture: 'magma-rock' }, {});
    let reach = 0;
    root.traverse((node) => {
      if (!node.geometry) return;
      node.geometry.computeBoundingBox();
      const { min, max } = node.geometry.boundingBox;
      reach = Math.max(reach, Math.abs(min.x), Math.abs(max.x), Math.abs(min.z), Math.abs(max.z));
    });
    expect(reach).toBeLessThanOrEqual(LEGACY_REACH_LIMIT * SCALE);
  });
});
