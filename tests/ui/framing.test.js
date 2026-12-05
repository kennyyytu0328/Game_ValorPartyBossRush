import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';
import { BoxGeometry, Group, Mesh, Vector3 } from '../../src/ui/3d/vendor/three-slim.js';
import { BOSS_FLOOR_REACH } from '../../src/ui/3d/showcase/turntable.js';
import { FILL_FRACTION, frameBoss, measureRig } from '../../src/ui/3d/showcase/framing.js';

const FOV = 34;
const FAR = 40;
const TURN_STEPS = 12;
const IDLE_TIMES = [0, 1.3, 2.9];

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
    const frame = frameBoss({ ...size, fov: FOV, far: FAR });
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
    const small = frameBoss({ top: 3, reach: 1.5, floorReach: 2.65, fov: FOV, far: FAR });
    const big = frameBoss({ top: 6, reach: 3, floorReach: 2.65, fov: FOV, far: FAR });
    expect(big.position[2]).toBeGreaterThan(small.position[2]);
  });
});

describe('frameBoss far plane', () => {
  it('never places the camera where the boss would fall beyond the far plane', () => {
    const reach = 30;
    const frame = frameBoss({ top: 60, reach, floorReach: 2.65, fov: FOV, far: FAR });
    expect(Math.hypot(frame.position[1] - frame.target[1], frame.position[2]) + reach).toBeLessThan(FAR);
  });
});

describe('frameBoss on the shrunk void mage', () => {
  let rig;
  let pedestal;
  let frame;
  let animateRigIdle;

  beforeAll(async () => {
    stubCanvas();
    const { createEnemyModel } = await import('../../src/ui/3d/models.js');
    ({ animateRigIdle } = await import('../../src/ui/3d/showcase/common.js'));
    rig = createEnemyModel({ id: 'void-mage', kind: 'boss' }, 'void-mage');
    pedestal = new Group();
    pedestal.add(rig.root);
    const { top, reach } = measureRig(rig.root);
    frame = frameBoss({ top: Math.max(top, rig.headHeight), reach, floorReach: BOSS_FLOOR_REACH, fov: FOV, far: FAR });
  });
  afterAll(() => { unstubCanvas(); });

  // Largest |x| or |y| of any visible vertex in the current pose.
  function worstExtent() {
    const point = new Vector3();
    let worst = 0;
    rig.root.traverse((node) => {
      if (!node.isMesh || !node.visible) return;
      const position = node.geometry.attributes.position;
      for (let i = 0; i < position.count; i += 1) {
        const p = project(frame, point.fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld).toArray());
        worst = Math.max(worst, Math.abs(p.x), Math.abs(p.y));
      }
    });
    return worst;
  }

  const poses = Array.from({ length: TURN_STEPS }, (_, turn) => IDLE_TIMES.map((t) => [turn, t])).flat();

  it.each(poses)('keeps every visible vertex in frame at turn %i, idle time %f', (turn, t) => {
    animateRigIdle(rig, t, 0);
    pedestal.rotation.y = (turn / TURN_STEPS) * Math.PI * 2;
    pedestal.updateMatrixWorld(true);
    expect(worstExtent()).toBeLessThanOrEqual(1);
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

describe('real rigs on the turntable', () => {
  let createEnemyModel;
  beforeAll(async () => {
    stubCanvas();
    ({ createEnemyModel } = await import('../../src/ui/3d/models.js'));
  });
  afterAll(() => { unstubCanvas(); });

  it.each(['stone-golem', 'void-mage'])('%s: every vertex stays in frame for a full turn and the boss fills the card', (id) => {
    const rig = createEnemyModel({ id, kind: 'boss' }, id);
    const { top, reach } = measureRig(rig.root);
    const frame = frameBoss({ top, reach, floorReach: 2.35, fov: FOV, far: FAR });
    rig.root.updateMatrixWorld(true);
    let widest = 0;
    for (let deg = 0; deg < 360; deg += 30) {
      const a = (deg * Math.PI) / 180;
      rig.root.traverse((n) => {
        if (!n.isMesh || !n.visible) return;
        const pos = n.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 1) {
          const v = { x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) };
          const e = n.matrixWorld.elements;
          const wx = e[0] * v.x + e[4] * v.y + e[8] * v.z + e[12];
          const wy = e[1] * v.x + e[5] * v.y + e[9] * v.z + e[13];
          const wz = e[2] * v.x + e[6] * v.y + e[10] * v.z + e[14];
          const p = project(frame, [wx * Math.cos(a) + wz * Math.sin(a), wy, -wx * Math.sin(a) + wz * Math.cos(a)]);
          widest = Math.max(widest, Math.abs(p.x), Math.abs(p.y));
        }
      });
    }
    expect(widest).toBeLessThanOrEqual(1);
    expect(widest).toBeGreaterThan(FILL_FRACTION - 0.1);
  });
});
