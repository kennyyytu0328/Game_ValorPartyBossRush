import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Color, Group, Vector3 } from '../../src/ui/3d/vendor/three-slim.js';
import { applyDeathLook, restoreDeathLook } from '../../src/ui/3d/model-parts.js';
import { beadEye, cuteEye, humanEye, lidEye } from '../../src/ui/3d/eyes.js';
import { mixHex } from '../../src/ui/3d/palette.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const AT = { x: 0, y: 0, z: 0, radius: 0.3 };
const LID = { ...AT, iris: 0xffd040, lid: 0x204080 };
const HUMAN = { ...AT, iris: 0xa070ff, lash: 0x201030 };
const CUTE = { ...AT, iris: 0xffc020, lid: 0x204080, lidDrop: 0.2 };
const BEAD = { ...AT, color: 0x101018 };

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

describe('eyes', () => {
  it.each([['lidEye', lidEye, LID], ['humanEye', humanEye, HUMAN], ['beadEye', beadEye, BEAD], ['cuteEye', cuteEye, CUTE]])(
    '%s is at most 3 meshes, casts no shadow, has no glow sprite and is marked as an eye',
    (_name, build, params) => {
      const group = build(new Group(), params);
      const meshes = nodes(group, (n) => n.isMesh);
      expect(meshes.length).toBeGreaterThan(0);
      expect(meshes.length).toBeLessThanOrEqual(3);
      expect(meshes.some((m) => m.castShadow)).toBe(false);
      expect(nodes(group, (n) => n.userData.isGlow)).toHaveLength(0);
      expect(group.userData.eye).toBe(true);
    },
  );

  it('a cute eye is mostly iris, with a big pupil', () => {
    const group = cuteEye(new Group(), CUTE);
    const irisMesh = nodes(group, (n) => n.material === group.userData.irisMaterial)[0];
    expect(bounds(group, irisMesh).width).toBeGreaterThan(CUTE.radius * 2 * 0.7);
    expect(partOf(group, 'pupil')).toBeTruthy();
  });

  it('lids cover more of the eye as lidDrop grows', () => {
    const edge = (lidDrop) => {
      const group = lidEye(new Group(), { ...LID, lidDrop });
      return Math.min(...colouredPoints(group, LID.lid).map(({ y }) => y)); // the upper lid only: the lower one is darker
    };
    expect(edge(0.7)).toBeLessThan(edge(0.2) - 0.1);
  });

  it.each([-0.1, 0, 1, 1.1])('lidDrop %s still gives a lid that can be drawn', (lidDrop) => {
    const lid = partOf(lidEye(new Group(), { ...LID, lidDrop }), 'lid');
    expect(Array.from(lid.geometry.attributes.position.array).every(Number.isFinite)).toBe(true);
  });

  it('a human eye can have a skin-coloured lid that lowers its lash line', () => {
    const low = (lidDrop) => {
      const group = humanEye(new Group(), { ...HUMAN, lid: 0xc0e0d8, lidDrop });
      expect(colouredPoints(group, 0xc0e0d8).length).toBeGreaterThan(0);
      return Math.min(...colouredPoints(group, HUMAN.lash).map(({ y }) => y));
    };
    expect(low(0.45)).toBeLessThan(low(0.25) - 0.03);
    expect(low(0.12)).toBeLessThan(low(0.05) - 0.005); // a small drop is not raised to the width of the lash line
    expect(low(undefined)).toBeCloseTo(low(0.29), 5);
  });

  it('the dark ring round a human iris follows the gaze', () => {
    const middle = (yaw) => {
      const xs = colouredPoints(humanEye(new Group(), { ...HUMAN, yaw }), mixHex(HUMAN.iris, 0x000000, 0.7)).map(({ x }) => x);
      return (Math.min(...xs) + Math.max(...xs)) / 2;
    };
    expect(middle(0)).toBeCloseTo(0, 5);
    expect(middle(0.4)).toBeGreaterThan(0.05);
  });

  it('a slit pupil is taller than wide, a round one is not', () => {
    const ratio = (pupil) => {
      const group = lidEye(new Group(), { ...LID, pupil });
      const { width, height } = bounds(group, partOf(group, 'pupil'));
      return height / width;
    };
    expect(ratio('slit')).toBeGreaterThanOrEqual(2.5);
    expect(ratio('round')).toBeGreaterThanOrEqual(0.9);
    expect(ratio('round')).toBeLessThanOrEqual(1.1);
  });

  it.each([['lidEye', lidEye, LID], ['humanEye', humanEye, HUMAN]])('%s: yaw turns the gaze to +x and pitch turns it down', (_name, build, params) => {
    const centre = (turn) => {
      const group = build(new Group(), { ...params, ...turn });
      return bounds(group, partOf(group, 'pupil')).centre;
    };
    expect(centre({ yaw: 0.4 }).x).toBeGreaterThan(0.03);
    expect(centre({ pitch: 0.4 }).y).toBeLessThan(-0.03);
  });

  it('an unknown pupil throws', () => {
    expect(() => lidEye(new Group(), { ...LID, pupil: 'star' })).toThrow('unknown pupil: star');
  });

  it.each([['lidEye', lidEye, LID], ['humanEye', humanEye, HUMAN]])('%s: the iris goes dark in the death look and comes back', (_name, build, params) => {
    const root = new Group();
    const { irisMaterial } = build(root, { ...params, glow: 1.2 }).userData;
    const rig = { root, orbitals: [], flashMeshes: [] };
    applyDeathLook(rig);
    expect(irisMaterial.emissiveIntensity).toBe(0);
    restoreDeathLook(rig);
    expect(irisMaterial.emissiveIntensity).toBe(1.2);
  });
});
