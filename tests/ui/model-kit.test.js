import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

let kit;
let three;
let textures;

beforeAll(async () => {
  stubCanvas();
  three = await import('../../src/ui/3d/vendor/three-slim.js');
  kit = await import('../../src/ui/3d/model-kit.js');
  textures = await import('../../src/ui/3d/textures.js');
});

afterAll(() => { unstubCanvas(); });

function box(geo) {
  geo.computeBoundingBox();
  return geo.boundingBox;
}

describe('lathe', () => {
  it('builds a surface of revolution with the profile height', () => {
    const geo = kit.lathe([[0, 0], [1, 0.5], [0.6, 1]], 12);
    expect(geo.attributes.position.count).toBeGreaterThan(0);
    const b = box(geo);
    expect(b.max.y - b.min.y).toBeCloseTo(1, 6);
  });
});

describe('tube', () => {
  function ringRadius(geo, y) {
    const pos = geo.attributes.position;
    const radii = [];
    for (let i = 0; i < pos.count; i += 1) {
      if (Math.abs(pos.getY(i) - y) < 0.05) radii.push(Math.hypot(pos.getX(i), pos.getZ(i)));
    }
    return radii.reduce((a, b) => a + b, 0) / radii.length;
  }

  it('shrinks the ring radius linearly to radius * endScale', () => {
    const geo = kit.tube([[0, 0, 0], [0, 1, 0], [0, 2, 0]], 0.4, { endScale: 0.25 });
    expect(Math.abs(ringRadius(geo, 2) - 0.1)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(ringRadius(geo, 0) - 0.4)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(ringRadius(geo, 1) - 0.25)).toBeLessThanOrEqual(0.02);
  });
});

describe('tube normals', () => {
  const lengths = (geo) => {
    const n = geo.attributes.normal;
    return Array.from({ length: n.count }, (_, i) => Math.hypot(n.getX(i), n.getY(i), n.getZ(i)));
  };

  it('matches the normals of the duplicated seam column', () => {
    const geo = kit.tube([[0, 0, 0], [0.5, 1, 0], [0, 2, 0.5]], 0.4, { radial: 8 });
    const n = geo.attributes.normal;
    for (let ring = 0; ring <= 16; ring += 1) {
      const a = ring * 9;
      const b = a + 8;
      expect(n.getX(a)).toBeCloseTo(n.getX(b), 6);
      expect(n.getY(a)).toBeCloseTo(n.getY(b), 6);
      expect(n.getZ(a)).toBeCloseTo(n.getZ(b), 6);
    }
  });

  it.each([1, 0.25, 0])('has unit-length normals everywhere at endScale %s', (endScale) => {
    const geo = kit.tube([[0, 0, 0], [0, 1, 0], [0, 2, 0]], 0.4, { endScale });
    lengths(geo).forEach((len) => expect(Math.abs(len - 1)).toBeLessThan(1e-4));
  });
});

describe('membrane', () => {
  it('extrudes a flat outline with no bevel', () => {
    const geo = kit.membrane([[0, 0], [2, 0], [2, 1], [0, 1]], 0.1);
    const b = box(geo);
    expect(b.max.x - b.min.x).toBeCloseTo(2, 6);
    expect(b.max.y - b.min.y).toBeCloseTo(1, 6);
    expect(b.max.z - b.min.z).toBeCloseTo(0.1, 6);
  });
});

describe('jitter', () => {
  const make = () => new three.BoxGeometry(1, 1, 1, 2, 2, 2);
  const positions = (g) => Array.from(g.attributes.position.array);

  it('is deterministic per seed and differs between seeds', () => {
    const a = kit.jitter(make(), 0.1, 7);
    const b = kit.jitter(make(), 0.1, 7);
    const c = kit.jitter(make(), 0.1, 8);
    expect(positions(a)).toEqual(positions(b));
    expect(positions(a)).not.toEqual(positions(c));
  });

  it('keeps the vertex count and moves each vertex by at most the amount', () => {
    const original = make();
    const moved = kit.jitter(original.clone(), 0.1, 7);
    expect(moved.attributes.position.count).toBe(original.attributes.position.count);
    const p0 = original.attributes.position;
    const p1 = moved.attributes.position;
    for (let i = 0; i < p0.count; i += 1) {
      const d = Math.hypot(p1.getX(i) - p0.getX(i), p1.getY(i) - p0.getY(i), p1.getZ(i) - p0.getZ(i));
      expect(d).toBeLessThanOrEqual(0.1 + 1e-6);
    }
  });

  it('moves vertices that share a position together, so no cracks open', () => {
    const moved = kit.jitter(make(), 0.1, 7);
    const p = moved.attributes.position;
    const seen = new Map();
    const orig = make().attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const key = [orig.getX(i), orig.getY(i), orig.getZ(i)].map((v) => v.toFixed(4)).join(',');
      const now = [p.getX(i), p.getY(i), p.getZ(i)];
      if (seen.has(key)) seen.get(key).forEach((v, k) => expect(now[k]).toBeCloseTo(v, 6));
      else seen.set(key, now);
    }
  });

  function expectNoCracks(source) {
    const moved = kit.jitter(source, 0.1, 7);
    const orig = source.attributes.position;
    const now = moved.attributes.position;
    const byPos = new Map();
    let worst = 0;
    for (let i = 0; i < orig.count; i += 1) {
      const key = [orig.getX(i), orig.getY(i), orig.getZ(i)].map((n) => Math.round(n * 1e4) + 0).join(',');
      const p = [now.getX(i), now.getY(i), now.getZ(i)];
      const first = byPos.get(key);
      if (!first) byPos.set(key, p);
      else worst = Math.max(worst, Math.hypot(p[0] - first[0], p[1] - first[1], p[2] - first[2]));
    }
    expect(worst).toBeLessThan(1e-6);
  }

  it('opens no cracks on a sphere', () => {
    expectNoCracks(new three.SphereGeometry(1, 12, 8));
  });

  it('opens no cracks on a closed lathe', () => {
    expectNoCracks(kit.lathe([[0, 0], [1, 0.5], [0.6, 1], [0, 1.4]], 12));
  });

  it('does not depend on Math.random', () => {
    const baseline = positions(kit.jitter(make(), 0.1, 3));
    const real = Math.random;
    Math.random = () => 0.999;
    try { expect(positions(kit.jitter(make(), 0.1, 3))).toEqual(baseline); } finally { Math.random = real; }
  });
});

describe('eye', () => {
  it('adds white, iris and pupil without shadows, emissive only with glow', () => {
    const parent = new three.Group();
    const plain = kit.eye(parent, { x: 0, y: 1, z: 0, radius: 0.1, iris: 0x00ff00 });
    const lit = kit.eye(parent, { x: 1, y: 1, z: 0, radius: 0.1, iris: 0x00ff00, glow: 0.8 });
    expect(plain.parent).toBe(parent);
    const meshes = (g) => { const out = []; g.traverse((n) => { if (n.isMesh) out.push(n); }); return out; };
    expect(meshes(plain)).toHaveLength(3);
    expect(meshes(plain).every((m) => m.castShadow === false)).toBe(true);
    expect(meshes(plain).every((m) => m.material.emissiveIntensity === 0)).toBe(true);
    expect(meshes(lit).some((m) => m.material.emissiveIntensity > 0)).toBe(true);
  });
});

describe('eye geometry', () => {
  it('pushes the iris out of the white and the pupil out of the iris', () => {
    const radius = 0.2;
    const group = kit.eye(new three.Group(), { x: 0, y: 0, z: 0, radius, iris: 0x00ff00 });
    const front = group.children.map((m) => {
      m.geometry.computeBoundingBox();
      return m.position.z + m.geometry.boundingBox.max.z;
    });
    expect(front[1]).toBeGreaterThan(front[0]);
    expect(front[2]).toBeGreaterThan(front[1]);
    expect(front[0]).toBeCloseTo(radius, 6);
  });
});

describe('glowSprite', () => {
  it('is an additive, depth-write-free, fog-free glow sprite', () => {
    const s = kit.glowSprite(0xff0000, 1);
    expect(s.userData.isGlow).toBe(true);
    expect(s.material.blending).toBe(three.AdditiveBlending);
    expect(s.material.depthWrite).toBe(false);
    expect(s.material.fog).toBe(false);
  });
});

describe('createSkinTexture', () => {
  it('lists six patterns', () => {
    expect(textures.SKIN_PATTERNS).toEqual(['none', 'scales', 'fur', 'cloth', 'stone', 'spots']);
    expect(Object.isFrozen(textures.SKIN_PATTERNS)).toBe(true);
  });

  it('returns the same object for equal arguments', () => {
    const args = { top: '#336699', bottom: '#112233', pattern: 'scales', patternColor: '#ffffff', seed: 4 };
    expect(textures.createSkinTexture(args)).toBe(textures.createSkinTexture({ ...args }));
    expect(textures.createSkinTexture(args)).not.toBe(textures.createSkinTexture({ ...args, seed: 5 }));
  });

  it.each(['none', 'scales', 'fur', 'cloth', 'stone', 'spots'])('paints the %s pattern', (pattern) => {
    expect(textures.createSkinTexture({ top: '#aa5533', bottom: '#331100', belly: '#eecc99', pattern })).toBeTruthy();
  });

  it('throws on an unknown pattern', () => {
    expect(() => textures.createSkinTexture({ top: '#fff', bottom: '#000', pattern: 'plaid' }))
      .toThrow('unknown skin pattern: plaid');
  });
});

describe('shared profile helpers', () => {
  const profile = [[1, 0], [2, 1], [1, 3]];

  it('lerp interpolates between two numbers', () => {
    expect(kit.lerp(2, 6, 0.25)).toBe(3);
  });

  it('radiusAt reads the radius at a height and clamps above the top', () => {
    expect(kit.radiusAt(profile, 0.5)).toBeCloseTo(1.5, 9);
    expect(kit.radiusAt(profile, 2)).toBeCloseTo(1.5, 9);
    expect(kit.radiusAt(profile, 9)).toBe(1);
  });

  it('sampleProfile finds the point where an axis reaches a value', () => {
    expect(kit.sampleProfile(profile, 1, 2)).toEqual([1.5, 2]);
    expect(kit.sampleProfile(profile, 0, 1.5)).toEqual([1.5, 0.5]);
    expect(kit.sampleProfile(profile, 1, 99)).toEqual([1, 3]);
  });

  it('blobProfile runs bottom to top and spans the requested radii', () => {
    const points = kit.blobProfile(2, 3, 6);
    expect(points).toHaveLength(7);
    expect(points[0][1]).toBeCloseTo(-3, 9);
    expect(points[6][1]).toBeCloseTo(3, 9);
    expect(Math.max(...points.map(([r]) => r))).toBeCloseTo(2, 9);
  });

  it('blob is a seeded lathe of that profile', () => {
    const a = kit.blob(1, 1.5, { seed: 4 });
    const b = kit.blob(1, 1.5, { seed: 4 });
    expect(Array.from(a.attributes.position.array)).toEqual(Array.from(b.attributes.position.array));
    expect(box(a).max.y).toBeGreaterThan(1.4);
  });
});

describe('aim', () => {
  // A part's rotation (merge order YXZ, rz = 0) must turn +Y onto the requested direction.
  const turned = ({ rx, ry }) => {
    // Rx then Ry on +Y, written out because the slim build does not export Euler.
    return new three.Vector3(Math.sin(rx) * Math.sin(ry), Math.cos(rx), Math.sin(rx) * Math.cos(ry));
  };

  it.each([[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 2, 3], [0.3, -0.7, -0.2]])('turns +Y onto (%s, %s, %s)', (x, y, z) => {
    const want = new three.Vector3(x, y, z).normalize();
    expect(turned(kit.aim(x, y, z)).distanceTo(want)).toBeLessThan(1e-9);
  });
});

describe('coneAlong', () => {
  it('seats the base at the given point and points the tip along the direction', async () => {
    const { mergeParts } = await import('../../src/ui/3d/merge.js');
    const base = [1, 2, 3];
    const dir = [1, 2, -2];
    const part = kit.coneAlong(base, dir, 0.9, 0.1, 5, 0xffffff);
    const geo = mergeParts([part]);
    const pos = geo.attributes.position;
    let tip = null;
    let low = null;
    for (let i = 0; i < pos.count; i += 1) {
      const p = new three.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
      if (!tip || p.distanceTo(new three.Vector3(...base)) > tip.distanceTo(new three.Vector3(...base))) tip = p;
      if (!low || p.distanceTo(new three.Vector3(...base)) < low.distanceTo(new three.Vector3(...base))) low = p;
    }
    const want = new three.Vector3(...dir).normalize().multiplyScalar(0.9).add(new three.Vector3(...base));
    expect(tip.distanceTo(want)).toBeLessThan(1e-4);
    expect(low.distanceTo(new three.Vector3(...base))).toBeLessThan(0.11);
  });
});

describe('orbitRing', () => {
  it('adds count orbitals on a circle at a fixed height, each with an angle, a radius and a glow sprite', () => {
    const parent = new three.Group();
    const orbitals = [];
    const material = new three.MeshStandardMaterial();
    kit.orbitRing(parent, orbitals, { count: 3, orbit: 2.5, y: 1.4, size: 0.3, material, halo: [0xffffff, 0.5], offset: 0.5 });
    expect(orbitals).toHaveLength(3);
    expect(parent.children).toHaveLength(3);
    orbitals.forEach((o, i) => {
      const angle = ((i + 0.5) / 3) * Math.PI * 2;
      expect(o.userData.orbitAngle).toBeCloseTo(angle, 9);
      expect(o.userData.orbitRadius).toBe(2.5);
      expect(Math.hypot(o.position.x, o.position.z)).toBeCloseTo(2.5, 9);
      expect(o.position.y).toBe(1.4);
      expect(o.children.some((c) => c.userData.isGlow)).toBe(true);
      expect(o.castShadow).toBe(false);
    });
  });
});

describe('bat wing', () => {
  // Outline order: root, tip, notch, tip, notch, tip, notch, tip, wrist, elbow, shoulder.
  const shape = {
    outline: [[0.15, -0.2], [1.75, -0.5], [1.85, 0.2], [2.55, 0.25], [2.25, 0.85], [3, 1.2], [2.45, 1.55], [2.75, 2.15], [1.45, 1.7], [0.55, 0.95], [0, 0]],
    armBones: [[0, 0, 0], [0.55, 0.95, -0.1], [1.45, 1.7, -0.2]],
    fingerTips: [[2.75, 2.15], [3, 1.2], [2.55, 0.25], [1.75, -0.5]],
  };
  const web = { edgeSteps: 3, curveSteps: 6, rings: 4, boneSpan: 0.45, billow: 0.14, edgeDarken: 0.4 };
  const colours = { near: 0x400000, far: 0xa00000, edge: 0x600000 };
  const xs = (geo) => Array.from({ length: geo.attributes.position.count }, (_, i) => geo.attributes.position.getX(i));

  it('builds a vertex-coloured web that spans the outline on the chosen side', () => {
    const right = kit.batWingWeb(1, shape, web, colours);
    const left = kit.batWingWeb(-1, shape, web, colours);
    expect(right.attributes.color.count).toBe(right.attributes.position.count);
    expect(right.index.count % 3).toBe(0);
    expect(Math.max(...xs(right))).toBeCloseTo(3, 6);
    expect(Math.min(...xs(left))).toBeCloseTo(-3, 6);
    expect(Math.min(...xs(right))).toBeGreaterThanOrEqual(0);
  });

  it('billows backward only where the web is away from a bone, and never forward', () => {
    const geo = kit.batWingWeb(1, shape, web, colours);
    const z = Array.from({ length: geo.attributes.position.count }, (_, i) => geo.attributes.position.getZ(i));
    expect(Math.max(...z)).toBeLessThanOrEqual(0);
    expect(Math.min(...z)).toBeLessThan(-web.billow * 0.5);
    expect(Math.min(...z)).toBeGreaterThanOrEqual(-web.billow - 1e-6);
  });

  it('cups the outer wing backward by the cup, leaving the shoulder and a cup of 0 unchanged', () => {
    const flat = kit.batWingWeb(1, shape, web, colours);
    const cupped = kit.batWingWeb(1, shape, { ...web, cup: 0.5 }, colours);
    const zAtTip = (geo) => {
      const pos = geo.attributes.position;
      let best = 0;
      for (let i = 0; i < pos.count; i += 1) if (pos.getX(i) > pos.getX(best)) best = i;
      return pos.getZ(best);
    };
    expect(zAtTip(cupped) - zAtTip(flat)).toBeCloseTo(-0.5, 5);
    expect(cupped.attributes.position.getZ(0)).toBeGreaterThan(flat.attributes.position.getZ(0) - 0.2);
    const same = kit.batWingWeb(1, shape, { ...web, cup: 0 }, colours);
    expect(Array.from(same.attributes.position.array)).toEqual(Array.from(flat.attributes.position.array));
  });

  it('moves the bones back with the same cup so they stay on the web', () => {
    const flat = kit.batWingBones(1, shape, { bone: 1, claw: 2 });
    const cupped = kit.batWingBones(1, shape, { bone: 1, claw: 2, cup: 0.5 });
    const outer = (parts) => parts.filter((p) => p.color === 2 && Math.abs(p.x - 3) < 1e-9)[0];
    expect(outer(cupped).z - outer(flat).z).toBeCloseTo(-0.5, 9);
  });

  it('is deterministic and does not mutate its inputs', () => {
    const before = JSON.stringify([shape, web, colours]);
    const [a, b] = [kit.batWingWeb(1, shape, web, colours), kit.batWingWeb(1, shape, web, colours)];
    expect(Array.from(a.attributes.position.array)).toEqual(Array.from(b.attributes.position.array));
    expect(JSON.stringify([shape, web, colours])).toBe(before);
  });

  it('makes one arm bone, two parts per finger and a wrist claw, mirrored with the side', () => {
    const parts = kit.batWingBones(-1, shape, { bone: 0x333333, claw: 0xffd15c });
    expect(parts).toHaveLength(1 + shape.fingerTips.length * 2 + 1);
    expect(parts.filter((p) => p.color === 0xffd15c)).toHaveLength(shape.fingerTips.length + 1);
    expect(Math.max(...parts.filter((p) => p.x !== 0).map((p) => p.x))).toBeLessThan(0);
  });
});
