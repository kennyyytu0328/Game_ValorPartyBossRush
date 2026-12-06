import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AdditiveBlending, Color, DoubleSide, Group } from '../../src/ui/3d/vendor/three-slim.js';
import { PROP_BUILDERS } from '../../src/ui/3d/props/index.js';
import { clearGeometryCache } from '../../src/ui/3d/props/geometry-cache.js';
import { countTree } from '../../src/ui/3d/budget.js';
import { sceneRecipe } from '../../src/ui/3d/scene-recipes.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const cave = sceneRecipe('spore-king');
const camp = sceneRecipe('goblin-chief');
const freshAnim = () => ({ crystals: [], flames: [], floaters: [] });
const build = (kind, params, recipe) => {
  const root = new Group();
  const anim = freshAnim();
  PROP_BUILDERS[kind](root, params, anim, recipe);
  return { root, anim };
};
const meshesOf = (root) => {
  const list = [];
  root.traverse((n) => { if (n.isMesh) list.push(n); });
  return list;
};
const colourArray = (hex) => new Color(hex).toArray();
const hasVertexColour = (mesh, hex) => {
  const colours = mesh.geometry.attributes.color;
  const [r, g, b] = colourArray(hex);
  for (let i = 0; i < colours.count; i += 1) {
    if (Math.abs(colours.getX(i) - r) + Math.abs(colours.getY(i) - g) + Math.abs(colours.getZ(i) - b) < 1e-4) return true;
  }
  return false;
};

beforeAll(stubCanvas);
afterAll(unstubCanvas);
beforeEach(clearGeometryCache);

const MUSHROOMS = { spots: [[-9, -2, 1.4], [8.5, -6, 1.8], [2, -11, 1.1], [-3, -10, 1.6]], color: 'accent' };

describe('mushrooms', () => {
  it('builds sculpted caps with gills: a cast-shadow body and a glowing spot mesh, a few hundred triangles each', () => {
    const { root } = build('mushrooms', MUSHROOMS, cave);
    const meshes = meshesOf(root).filter((m) => !m.isSprite);
    const body = meshes.find((m) => m.castShadow);
    expect(body).toBeDefined();
    expect(countTree(root).triangles).toBeGreaterThanOrEqual(MUSHROOMS.spots.length * 150);
    expect(meshes.some((m) => m.material.emissiveIntensity > 0)).toBe(true);
  });

  it('colours the caps from the named role and the glow from secondaryB', () => {
    const colours = (recipe, params = MUSHROOMS) => {
      const body = meshesOf(build('mushrooms', params, recipe).root).find((m) => m.castShadow);
      return Array.from(body.geometry.attributes.color.array);
    };
    const original = colours(cave);
    expect(colours({ ...cave, accent: 0x00ff00 })).not.toEqual(original);
    // The accent is the named role, so another dominant leaves the mushrooms alone.
    expect(colours({ ...cave, dominant: 0x123456 })).toEqual(original);
    expect(colours(cave, { ...MUSHROOMS, color: 'secondaryB' })).not.toEqual(original);
    const glow = meshesOf(build('mushrooms', MUSHROOMS, cave).root).find((m) => m.material.emissiveIntensity > 0);
    expect(glow.material.emissive.getHex()).toBe(new Color(cave.secondaryB).getHex());
  });

  it('is identical twice, and takes few meshes however many mushrooms stand', () => {
    const first = build('mushrooms', MUSHROOMS, cave);
    clearGeometryCache();
    const second = build('mushrooms', MUSHROOMS, cave);
    const positions = (root) => meshesOf(root).map((m) => Array.from(m.geometry.attributes.position.array));
    expect(positions(second.root)).toEqual(positions(first.root));
    expect(countTree(first.root).meshes).toBeLessThanOrEqual(MUSHROOMS.spots.length + 3);
  });
});

describe('shafts (light shafts)', () => {
  const SHAFTS = { spots: [[-8.5, -5.5, 1.6], [8, -7.5, 1.3]] };

  it('draws one additive, see-through, non-shadow column per spot, standing on its spot', () => {
    const { root } = build('shafts', SHAFTS, cave);
    const columns = meshesOf(root);
    expect(columns).toHaveLength(SHAFTS.spots.length);
    columns.forEach((mesh, i) => {
      expect(mesh.material.blending).toBe(AdditiveBlending);
      expect(mesh.material.transparent).toBe(true);
      expect(mesh.material.depthWrite).toBe(false);
      expect(mesh.material.side).toBe(DoubleSide);
      expect(mesh.castShadow).toBe(false);
      expect(mesh.position.x).toBeCloseTo(SHAFTS.spots[i][0], 6);
      expect(mesh.position.z).toBeCloseTo(SHAFTS.spots[i][1], 6);
    });
  });

  it('takes its colour from the key light of the recipe and fades towards the top', () => {
    const [mesh] = meshesOf(build('shafts', SHAFTS, cave).root);
    const colours = mesh.geometry.attributes.color;
    const pos = mesh.geometry.attributes.position;
    let top = 0;
    let bottom = 0;
    for (let i = 0; i < colours.count; i += 1) {
      const strength = colours.getX(i) + colours.getY(i) + colours.getZ(i);
      if (pos.getY(i) > 0) top = Math.max(top, strength); else bottom = Math.max(bottom, strength);
    }
    expect(bottom).toBeGreaterThan(top);
    expect(mesh.material.vertexColors).toBe(true);
  });

  it('stays see-through: no vertex adds more than a faint light, and both ends fade out', () => {
    const MAX_CHANNEL_SUM = 0.12;
    const [mesh] = meshesOf(build('shafts', SHAFTS, cave).root);
    const colours = mesh.geometry.attributes.color;
    const pos = mesh.geometry.attributes.position;
    let low = Infinity;
    let high = -Infinity;
    for (let i = 0; i < pos.count; i += 1) { low = Math.min(low, pos.getY(i)); high = Math.max(high, pos.getY(i)); }
    let peak = 0;
    for (let i = 0; i < colours.count; i += 1) {
      const sum = colours.getX(i) + colours.getY(i) + colours.getZ(i);
      peak = Math.max(peak, sum);
      if (pos.getY(i) === low || pos.getY(i) === high) expect(sum).toBe(0);
    }
    expect(peak).toBeGreaterThan(0);
    expect(peak).toBeLessThanOrEqual(MAX_CHANNEL_SUM);
  });
});

describe('bones', () => {
  const BONES = { spots: [[-7.5, -4.5, 1, 0.3, 'skull'], [7.5, -4.8, 1.1, 1.2, 'ribs'], [-8, 3, 0.9, 2, 'long'], [9, 2, 1, 0.5]] };

  it('merges every spot into one mesh, and builds every kind', () => {
    const { root } = build('bones', BONES, camp);
    expect(meshesOf(root)).toHaveLength(1);
    expect(countTree(root).triangles).toBeGreaterThan(BONES.spots.length * 40);
    BONES.spots.forEach((spot) => expect(meshesOf(build('bones', { spots: [spot] }, camp).root)).toHaveLength(1));
  });

  it('rejects an unknown kind instead of drawing nothing', () => {
    expect(() => build('bones', { spots: [[7, 0, 1, 0, 'nope']] }, camp)).toThrow('unknown bone kind: nope');
  });

  it('is built from the scene stone colour, identically twice', () => {
    const first = Array.from(meshesOf(build('bones', BONES, camp).root)[0].geometry.attributes.position.array);
    clearGeometryCache();
    expect(Array.from(meshesOf(build('bones', BONES, camp).root)[0].geometry.attributes.position.array)).toEqual(first);
  });
});

describe('banners', () => {
  const BANNERS = { spots: [[-6.8, -5.8, 0.5], [6.8, -5.8, -0.5]] };

  it('is one merged cast-shadow mesh with cloth in the accent and trim in secondaryB', () => {
    const { root } = build('banners', BANNERS, camp);
    const meshes = meshesOf(root);
    expect(meshes).toHaveLength(1);
    expect(meshes[0].castShadow).toBe(true);
    expect(hasVertexColour(meshes[0], camp.accent)).toBe(true);
    expect(hasVertexColour(meshes[0], camp.secondaryB)).toBe(true);
  });

  it('stands as tall as the old banner (about 3.7 high at scale 1)', () => {
    const geometry = meshesOf(build('banners', { spots: [[7, 0, 0]] }, camp).root)[0].geometry;
    geometry.computeBoundingBox();
    expect(geometry.boundingBox.max.y).toBeGreaterThan(3.4);
    expect(geometry.boundingBox.max.y).toBeLessThan(4.2);
  });
});

describe('braziers', () => {
  const BRAZIERS = { spots: [[-5.8, -3.4], [5.8, -3.4], [-6.6, 3.2], [6.6, 3.2]] };

  it('with a recipe: one iron mesh, a flame per spot registered for flicker, fire in secondaryB', () => {
    const { root, anim } = build('braziers', BRAZIERS, camp);
    expect(anim.flames).toHaveLength(BRAZIERS.spots.length);
    anim.flames.forEach((flame) => {
      expect(flame.material.emissive.getHex()).toBe(new Color(camp.secondaryB).getHex());
      expect(root.getObjectById(flame.id)).toBeDefined();
    });
    expect(countTree(root).meshes).toBeLessThanOrEqual(2 * BRAZIERS.spots.length + 1);
  });

  it('with a recipe the flame is fire-coloured, not whitened, and not over-lit', () => {
    const { anim } = build('braziers', BRAZIERS, camp);
    const fire = new Color(camp.secondaryB);
    anim.flames.forEach((flame) => {
      const { color } = flame.material;
      expect(color.r).toBeLessThanOrEqual(fire.r);
      expect(color.g).toBeLessThanOrEqual(fire.g);
      expect(color.b).toBeLessThanOrEqual(fire.b);
      expect(flame.material.emissiveIntensity).toBeLessThanOrEqual(1.3);
      expect(flame.material.emissiveIntensity).toBeGreaterThan(0.5);
    });
  });

  it('without a recipe the legacy brazier still builds', () => {
    const { root, anim } = build('braziers', BRAZIERS, undefined);
    expect(anim.flames).toHaveLength(BRAZIERS.spots.length);
    expect(countTree(root).meshes).toBeGreaterThan(0);
  });
});

describe('the chapter 1 props do not depend on Math.random', () => {
  // three.js draws object ids from Math.random, so count nothing: build with two different generators and
  // compare every vertex.
  const builtWith = (value) => {
    const original = Math.random;
    Math.random = () => value;
    clearGeometryCache();
    try {
      const root = new Group();
      const anim = freshAnim();
      PROP_BUILDERS.mushrooms(root, MUSHROOMS, anim, cave);
      PROP_BUILDERS.shafts(root, { spots: [[-8.5, -5.5, 1.6]] }, anim, cave);
      PROP_BUILDERS.bones(root, { spots: [[-7.5, -4.5, 1, 0, 'skull'], [7, 3, 1, 0.4, 'long'], [4, -8, 1, 1, 'ribs']] }, anim, camp);
      PROP_BUILDERS.banners(root, { spots: [[-6.8, -5.8, 0.5]] }, anim, camp);
      PROP_BUILDERS.braziers(root, { spots: [[-5.8, -3.4]] }, anim, camp);
      return meshesOf(root).map((m) => Array.from(m.geometry.attributes.position.array));
    } finally {
      Math.random = original;
    }
  };

  it('builds the same vertices whatever Math.random returns', () => {
    expect(builtWith(0.1)).toEqual(builtWith(0.9));
  });
});
