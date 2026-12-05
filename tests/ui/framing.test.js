import { describe, it, expect } from 'vitest';
import { BoxGeometry, Group, Mesh } from '../../src/ui/3d/vendor/three-slim.js';
import { frameBoss, measureRig } from '../../src/ui/3d/showcase/framing.js';

const FOV = 34;

function project(frame, [x, y, z]) {
  const [ex, ey, ez] = frame.position;
  const [, ty] = frame.target;
  const len = Math.hypot(ey - ty, ez);
  const forward = [-(ey - ty) / len, -ez / len];
  const up = [ez / len, -(ey - ty) / len];
  const dy = y - ey;
  const dz = z - ez;
  const depth = dy * forward[0] + dz * forward[1];
  const tan = Math.tan((FOV * Math.PI) / 360);
  return { x: (x - ex) / (depth * tan), y: (dy * up[0] + dz * up[1]) / (depth * tan) };
}

describe('frameBoss', () => {
  it.each([
    [{ top: 5.2, reach: 2.3, floorReach: 2.65 }],
    [{ top: 4.35, reach: 2.6, floorReach: 2.65 }],
    [{ top: 3.0, reach: 1.5, floorReach: 2.65 }],
  ])('keeps the whole extent and the pedestal inside the view for %o', (size) => {
    const frame = frameBoss({ ...size, fov: FOV });
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      const corners = [
        [Math.cos(a) * size.reach, size.top, Math.sin(a) * size.reach],
        [Math.cos(a) * size.floorReach, -0.3, Math.sin(a) * size.floorReach],
      ];
      for (const corner of corners) {
        const p = project(frame, corner);
        expect(Math.abs(p.x)).toBeLessThanOrEqual(1);
        expect(Math.abs(p.y)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('backs the camera off for a bigger boss', () => {
    const small = frameBoss({ top: 3, reach: 1.5, floorReach: 2.65, fov: FOV });
    const big = frameBoss({ top: 6, reach: 3, floorReach: 2.65, fov: FOV });
    expect(big.position[2]).toBeGreaterThan(small.position[2]);
  });
});

describe('measureRig', () => {
  it('reports top and radial reach of visible meshes only', () => {
    const root = new Group();
    const box = new Mesh(new BoxGeometry(2, 2, 2));
    box.position.set(3, 1, 0);
    const hidden = new Mesh(new BoxGeometry(2, 20, 2));
    hidden.visible = false;
    root.add(box, hidden);
    const { top, reach } = measureRig(root);
    expect(top).toBeCloseTo(2);
    expect(reach).toBeCloseTo(Math.hypot(4, 1));
  });
});
