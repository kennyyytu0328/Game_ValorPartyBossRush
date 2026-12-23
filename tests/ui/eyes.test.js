import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Color, Group, Vector3 } from '../../src/ui/3d/vendor/three-slim.js';
import { applyDeathLook, restoreDeathLook } from '../../src/ui/3d/model-parts.js';
import { calmEye, cuteEye } from '../../src/ui/3d/eyes.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const AT = { x: 0, y: 0, z: 0, radius: 0.3 };
const CUTE = { ...AT, iris: 0xffc020, lid: 0x204080, lidDrop: 0.2, socket: 0x40a040 };

beforeAll(stubCanvas);
afterAll(unstubCanvas);

const nodes = (root, test) => {
  const list = [];
  root.traverse((n) => { if (test(n)) list.push(n); });
  return list;
};
const partOf = (root, part) => nodes(root, (n) => n.userData.part === part)[0];

// World-space bounds and centre of a mesh's vertices.
function bounds(root, mesh) {
  root.updateMatrixWorld(true);
  const pos = mesh.geometry.attributes.position;
  const points = Array.from({ length: pos.count }, (_, i) => new Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld));
  const range = (axis) => [Math.min(...points.map((p) => p[axis])), Math.max(...points.map((p) => p[axis]))];
  const [x, y] = [range('x'), range('y')];
  return { x, y, width: x[1] - x[0], height: y[1] - y[0], centre: { x: (x[0] + x[1]) / 2, y: (y[0] + y[1]) / 2 } };
}

// World-space points of every vertex painted in one colour.
function colouredPoints(root, hex) {
  root.updateMatrixWorld(true);
  const want = new Color(hex).toArray();
  return nodes(root, (n) => n.isMesh && n.geometry.attributes.color).flatMap((mesh) => {
    const { position, color } = mesh.geometry.attributes;
    return Array.from({ length: position.count }, (_, i) => i)
      .filter((i) => want.every((n, k) => Math.abs(color.array[i * 3 + k] - n) < 1e-5))
      .map((i) => new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
  });
}

describe.each([['cuteEye', cuteEye], ['calmEye', calmEye]])('%s', (_name, makeEye) => {
  it('is at most 3 meshes, casts no shadow, has no glow sprite and is marked as an eye', () => {
    const group = makeEye(new Group(), CUTE);
    const meshes = nodes(group, (n) => n.isMesh);
    expect(meshes.length).toBeGreaterThan(0);
    expect(meshes.length).toBeLessThanOrEqual(3);
    expect(meshes.some((m) => m.castShadow)).toBe(false);
    expect(nodes(group, (n) => n.userData.isGlow)).toHaveLength(0);
    expect(group.userData.eye).toBe(true);
  });

  it('is mostly iris, with a big pupil', () => {
    const group = makeEye(new Group(), CUTE);
    const irisMesh = nodes(group, (n) => n.material === group.userData.irisMaterial)[0];
    expect(bounds(group, irisMesh).width).toBeGreaterThan(CUTE.radius * 2 * 0.7);
    expect(partOf(group, 'pupil')).toBeTruthy();
  });

  it('lids cover more of the eye as lidDrop grows', () => {
    const edge = (lidDrop) => {
      const group = makeEye(new Group(), { ...CUTE, lidDrop });
      return Math.min(...colouredPoints(group, CUTE.lid).map(({ y }) => y));
    };
    expect(edge(0.7)).toBeLessThan(edge(0.2) - 0.1);
  });

  it.each([-0.1, 0, 1, 1.1])('lidDrop %s still gives a lid that can be drawn', (lidDrop) => {
    const lid = partOf(makeEye(new Group(), { ...CUTE, lidDrop }), 'lid');
    expect(Array.from(lid.geometry.attributes.position.array).every(Number.isFinite)).toBe(true);
  });

  it('yaw turns the gaze to +x and pitch turns it down', () => {
    const centre = (turn) => {
      const group = makeEye(new Group(), { ...CUTE, ...turn });
      return bounds(group, partOf(group, 'pupil')).centre;
    };
    expect(centre({ yaw: 0.4 }).x).toBeGreaterThan(0.03);
    expect(centre({ pitch: 0.4 }).y).toBeLessThan(-0.03);
  });

  it('the iris goes dark in the death look and comes back', () => {
    const root = new Group();
    const { irisMaterial } = makeEye(root, { ...CUTE, glow: 1.2 }).userData;
    const rig = { root, orbitals: [], flashMeshes: [] };
    applyDeathLook(rig);
    expect(irisMaterial.emissiveIntensity).toBe(0);
    restoreDeathLook(rig);
    expect(irisMaterial.emissiveIntensity).toBe(1.2);
  });
});

describe('calmEye only', () => {
  const PUPIL = 0x06060a;

  it.each([-0.2, 0.2])('with yaw %s the pupil sits towards the nose', (yaw) => {
    const { geometry } = partOf(calmEye(new Group(), { ...CUTE, yaw }), 'pupil');
    const { position, color } = geometry.attributes;
    const want = new Color(PUPIL).toArray();
    const xs = Array.from({ length: position.count }, (_, i) => i)
      .filter((i) => want.every((n, k) => Math.abs(color.array[i * 3 + k] - n) < 1e-5))
      .map((i) => position.getX(i));
    const centre = (Math.min(...xs) + Math.max(...xs)) / 2;
    expect(centre * Math.sign(yaw)).toBeLessThan(-0.01);
  });

  it('the ball behind the eye has the colour of the skin', () => {
    expect(colouredPoints(calmEye(new Group(), CUTE), CUTE.socket).length).toBeGreaterThan(0);
  });

  it('the iris is dark above and light below', () => {
    const group = calmEye(new Group(), CUTE);
    const { irisMaterial } = group.userData;
    const { position, color } = nodes(group, (n) => n.material === irisMaterial)[0].geometry.attributes;
    const byHeight = Array.from({ length: position.count }, (_, i) => i).sort((a, b) => position.getY(a) - position.getY(b));
    expect(irisMaterial.vertexColors).toBe(true);
    expect(color.getX(byHeight.at(-1))).toBeLessThan(color.getX(byHeight[0]));
  });
});
