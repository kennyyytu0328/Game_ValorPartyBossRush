import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DoubleSide, Group } from '../../src/ui/3d/vendor/three-slim.js';
import { lathe, vertexMesh } from '../../src/ui/3d/model-kit.js';
import { mergeParts } from '../../src/ui/3d/merge.js';
import { fan, limb, loft, sculpt } from '../../src/ui/3d/sculpt.js';
import { createDetailTexture } from '../../src/ui/3d/textures.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

beforeAll(stubCanvas);
afterAll(unstubCanvas);

const TOLERANCE = 0.02;
const COLUMN = [{ y: 0, rx: 1, rz: 0.5 }, { y: 2, rx: 1, rz: 0.5 }];
const point = (attribute, i) => [attribute.getX(i), attribute.getY(i), attribute.getZ(i)];
const keyOf = (p) => p.map((n) => Math.round(n * 1e4) + 0).join();

// Edges keyed by position, each with how many real (non-zero-area) triangles use it.
function edgeCounts(geo) {
  const pos = geo.attributes.position;
  const counts = new Map();
  for (let i = 0; i < geo.index.count; i += 3) {
    const keys = [0, 1, 2].map((k) => keyOf(point(pos, geo.index.getX(i + k))));
    if (new Set(keys).size < 3) continue;
    keys.forEach((a, k) => {
      const edge = [a, keys[(k + 1) % 3]].sort().join('|');
      counts.set(edge, (counts.get(edge) ?? 0) + 1);
    });
  }
  return [...counts.values()];
}

describe('loft', () => {
  it('spans its sections', () => {
    const geo = loft(COLUMN);
    geo.computeBoundingBox();
    const { min, max } = geo.boundingBox;
    [[min.y, 0], [max.y, 2], [min.x, -1], [max.x, 1], [min.z, -0.5], [max.z, 0.5]].forEach(([got, want]) => {
      expect(Math.abs(got - want)).toBeLessThanOrEqual(TOLERANCE);
    });
  });

  it('has unit normals that point outward on its side', () => {
    const geo = loft(COLUMN);
    const { position, normal } = geo.attributes;
    let checked = 0;
    for (let i = 0; i < position.count; i += 1) {
      const [x, y, z] = point(position, i);
      const [nx, ny, nz] = point(normal, i);
      expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 3);
      if (y > 0.2 && y < 1.8) { checked += 1; expect(nx * x + nz * z).toBeGreaterThan(0); }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('is closed and carries uv', () => {
    const geo = loft(COLUMN);
    expect(edgeCounts(geo).every((n) => n === 2)).toBe(true);
    expect(geo.attributes.uv.count).toBe(geo.attributes.position.count);
  });
});

describe('limb', () => {
  const PATH = [[0, 0, 0], [0, -1, 0.2], [0, -2, 0]];

  it('is closed and as wide as its radii say', () => {
    const geo = limb(PATH, [0.3, [0.6, 0.2], 0.1]);
    expect(edgeCounts(geo).every((n) => n === 2)).toBe(true);
    geo.computeBoundingBox();
    expect(Math.abs(geo.boundingBox.max.x - 0.6)).toBeLessThanOrEqual(0.03);
  });

  it('points its normals away from the path', () => {
    const { position, normal } = limb(PATH, [0.3, 0.3, 0.3]).attributes;
    for (let i = 0; i < position.count; i += 1) {
      const [x, y] = point(position, i);
      if (y < -0.3 && y > -1.7 && Math.abs(x) > 0.1) expect(normal.getX(i) * x).toBeGreaterThan(0);
    }
  });

  it('throws when radii and points do not match', () => {
    expect(() => limb(PATH, [0.3, 0.3])).toThrow('limb needs one radius per point');
  });
});

describe('sculpt', () => {
  it('keeps seams together and leaves the source alone', () => {
    const source = lathe([[0.001, 0], [1, 0.5], [0.001, 1]], 8);
    const before = Array.from(source.attributes.position.array);
    const out = sculpt(source, (v) => { v.x += v.y; });
    expect(Array.from(source.attributes.position.array)).toEqual(before);
    const moved = new Map();
    for (let i = 0; i < source.attributes.position.count; i += 1) {
      const from = keyOf(point(source.attributes.position, i));
      const to = keyOf(point(out.attributes.position, i));
      if (moved.has(from)) expect(to).toBe(moved.get(from));
      moved.set(from, to);
      expect(out.attributes.position.getX(i)).toBeCloseTo(source.attributes.position.getX(i) + source.attributes.position.getY(i), 5);
    }
  });

  it('does not keep the bounds of a source that was already measured', () => {
    const source = lathe([[0.001, 0], [1, 0.5], [0.001, 1]], 8);
    source.computeBoundingBox();
    source.computeBoundingSphere();
    const out = sculpt(source, (v) => { v.y += 5; });
    expect([out.boundingBox, out.boundingSphere]).toEqual([null, null]);
  });
});

describe('surface detail', () => {
  const build = (opts) => vertexMesh(new Group(), [{ geo: loft(COLUMN), color: 0xff0000 }], { baseColor: 0xff0000, ...opts }).material;

  it('vertexMesh passes on opacity and side', () => {
    const film = build({ opacity: 0.6, side: DoubleSide });
    expect([film.opacity, film.transparent, film.side]).toEqual([0.6, true, DoubleSide]);
    expect(build({}).transparent).toBe(false);
  });

  it('vertexMesh with detail sets map and bumpMap, without it neither', () => {
    const plain = build({});
    expect([plain.map, plain.bumpMap]).toEqual([null, null]);
    const detailed = build({ detail: 'scales', bump: 0.2 });
    expect(detailed.map).toBe(createDetailTexture('scales'));
    expect(detailed.bumpMap).toBe(detailed.map);
    expect(detailed.bumpScale).toBe(0.2);
  });

  it('an unknown detail kind throws', () => {
    expect(() => createDetailTexture('nope')).toThrow('missing appearance: detail texture nope');
  });
});

describe('painted merge parts', () => {
  it('paint colours each vertex by its placed position', () => {
    const { position, color } = mergeParts([{ geo: loft(COLUMN), y: 5, paint: ({ y }) => (y > 5.5 ? 0xffffff : 0x000000) }]).attributes;
    const seen = new Set();
    for (let i = 0; i < position.count; i += 1) {
      const white = position.getY(i) > 5.5;
      expect(color.getX(i)).toBe(white ? 1 : 0);
      seen.add(white);
    }
    expect(seen.size).toBe(2);
  });
});

describe('fan', () => {
  it('opens upwards from its hinge, faces +z and follows radiusAt', () => {
    const geo = fan({ sweep: Math.PI, radiusAt: (u) => 2 + Math.abs(u), segs: 8, rows: 2 });
    const { position, normal } = geo.attributes;
    const reach = (i) => Math.hypot(position.getX(i), position.getY(i));
    const all = Array.from({ length: position.count }, (_, i) => i);
    expect(Math.min(...all.map(reach))).toBeCloseTo(0, 5);
    expect(Math.max(...all.map(reach))).toBeCloseTo(3, 5);
    expect(Math.min(...all.map((i) => position.getY(i)))).toBeGreaterThan(-1e-5);
    all.filter((i) => reach(i) > 0.1).forEach((i) => expect(normal.getZ(i)).toBeGreaterThan(0.99));
  });

  it('liftAt moves the rim along z and leaves the hinge', () => {
    const { position } = fan({ sweep: 1, radiusAt: () => 1, liftAt: (_u, out) => out * 0.5, segs: 4, rows: 2 }).attributes;
    const depths = Array.from({ length: position.count }, (_, i) => position.getZ(i));
    expect(Math.min(...depths)).toBeCloseTo(0, 5);
    expect(Math.max(...depths)).toBeCloseTo(0.5, 5);
  });
});
