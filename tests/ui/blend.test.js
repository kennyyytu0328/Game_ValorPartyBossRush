import { describe, it, expect } from 'vitest';
import { blend, carve, decal, ellipsoid, meshField, oval, seam, taper } from '../../src/ui/3d/blend.js';

const RADIUS = 0.5;
const ball = ellipsoid([0, 0, 0], [RADIUS, RADIUS, RADIUS]);
const BOX = { min: [-0.8, -0.8, -0.8], max: [0.8, 0.8, 0.8], step: 0.12 };
const vertices = (geo, name = 'position') => {
  const list = geo.attributes[name];
  return Array.from({ length: list.count }, (_, i) => [list.getX(i), list.getY(i), list.getZ(i)]);
};
const dotOf = (a, b) => a.reduce((sum, n, i) => sum + n * b[i], 0);
const minus = (a, b) => a.map((n, i) => n - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function triangles(geo) {
  const points = vertices(geo);
  const index = Array.from(geo.index.array);
  return Array.from({ length: index.length / 3 }, (_, i) => index.slice(i * 3, i * 3 + 3).map((n) => points[n]));
}

describe('meshField', () => {
  it('puts every vertex on the surface, with outward normals and faces', () => {
    const geo = meshField(ball, BOX);
    const normals = vertices(geo, 'normal');
    vertices(geo).forEach((p, i) => {
      expect(Math.hypot(...p)).toBeCloseTo(RADIUS, 3);
      expect(dotOf(p, normals[i])).toBeCloseTo(RADIUS, 2);
    });
    triangles(geo).forEach(([a, b, c]) => expect(dotOf(cross(minus(b, a), minus(c, a)), a)).toBeGreaterThan(0));
  });

  it('closes the skin: every edge belongs to two faces', () => {
    const { array } = meshField(blend([ball, taper([0, 0, 0], [0.4, 0.3, 0], 0.3, 0.2)], 0.1), BOX).index;
    const edges = new Map();
    for (let i = 0; i < array.length; i += 3) {
      [[0, 1], [1, 2], [2, 0]].forEach(([a, b]) => {
        const key = [array[i + a], array[i + b]].sort((x, y) => x - y).join('-');
        edges.set(key, (edges.get(key) ?? 0) + 1);
      });
    }
    expect([...edges.values()].every((n) => n === 2)).toBe(true);
  });
});

describe('blend', () => {
  it('fills the crease between two shapes and leaves them alone further away', () => {
    const pair = [ellipsoid([-0.4, 0, 0], [0.5, 0.5, 0.5]), ellipsoid([0.4, 0, 0], [0.5, 0.5, 0.5])];
    const joined = blend(pair, 0.2);
    const crease = Math.sqrt(0.5 ** 2 - 0.4 ** 2);
    expect(joined(0, crease, 0)).toBeLessThan(-0.01);
    expect(joined(-0.9, 0, 0)).toBeCloseTo(0, 6);
  });
});

describe('decal', () => {
  it('lies just above the surface and faces outwards wherever it is placed', () => {
    for (const at of [[0, 0, 1], [1, 0.2, 0], [-1, 0.4, -0.3], [0.1, 1, 0.1]]) {
      const geo = decal(ball, { at, up: [0, 0.3, 1.1], outline: oval(0.1, 0.08), lift: 0.01, rings: 2 });
      vertices(geo).forEach((p) => expect(Math.hypot(...p)).toBeCloseTo(RADIUS + 0.01, 3));
      triangles(geo).forEach(([a, b, c]) => expect(dotOf(cross(minus(b, a), minus(c, a)), a)).toBeGreaterThan(0));
    }
  });
});

describe('carve and seam', () => {
  const bite = ellipsoid([0, 0, RADIUS], [0.3, 0.3, 0.3]);

  it('carve takes the bite out and leaves the far side alone', () => {
    const cut = carve(ball, bite, 0.02);
    expect(ball(0, 0, 0.4)).toBeLessThan(0);
    expect(cut(0, 0, 0.4)).toBeGreaterThan(0);
    expect(cut(0, 0, -0.4)).toBeCloseTo(ball(0, 0, -0.4), 5);
  });

  it('seam finds a point that lies on both surfaces', () => {
    const point = seam(ball, bite, [0.3, 0.05, 0.4]);
    expect(ball(...point)).toBeCloseTo(0, 3);
    expect(bite(...point)).toBeCloseTo(0, 3);
  });
});
