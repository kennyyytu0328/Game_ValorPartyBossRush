import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Color, Group } from '../../src/ui/3d/vendor/three-slim.js';
import { PROP_BUILDERS } from '../../src/ui/3d/props/index.js';
import { clearGeometryCache } from '../../src/ui/3d/props/geometry-cache.js';
import { buildLiquidShape } from '../../src/ui/3d/props/water.js';
import { liquidPalette, LIQUID_STYLES, recipeLiquidTexture } from '../../src/ui/3d/textures/liquid.js';
import { luminanceOf, mixHex, saturationOf, hueOf } from '../../src/ui/3d/palette.js';
import { countTree } from '../../src/ui/3d/budget.js';
import { sceneRecipe } from '../../src/ui/3d/scene-recipes.js';
import { veinColour } from '../../src/ui/3d/textures/ground/basalt.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const lava = sceneRecipe('lava-colossus');
const CREST_MAX_SATURATION = 0.6;
const COOL_MIN_HUE = 160;
const COOL_MAX_HUE = 280;
const freshAnim = () => ({ crystals: [], flames: [], floaters: [] });
const build = (kind, params, recipe) => {
  const root = new Group();
  PROP_BUILDERS[kind](root, params, freshAnim(), recipe);
  return root;
};
const meshesOf = (root) => {
  const list = [];
  root.traverse((n) => { if (n.isMesh) list.push(n); });
  return list;
};
const meanLuminance = (mesh) => {
  const colours = mesh.geometry.attributes.color;
  let total = 0;
  for (let i = 0; i < colours.count; i += 1) {
    total += luminanceOf(new Color().setRGB(colours.getX(i), colours.getY(i), colours.getZ(i)).getHex());
  }
  return total / colours.count;
};

beforeAll(stubCanvas);
afterAll(unstubCanvas);
beforeEach(clearGeometryCache);

const STALAGMITES = { spots: [[-8, -6, 1.2], [9, -5, 1.0], [2, -11, 1.4]], color: 'dominant' };

describe('stalagmites', () => {
  it('is one merged, shadow-casting mesh however many clusters stand', () => {
    const root = build('stalagmites', STALAGMITES, lava);
    const meshes = meshesOf(root);
    expect(meshes).toHaveLength(1);
    expect(meshes[0].castShadow).toBe(true);
    expect(countTree(root).triangles).toBeGreaterThanOrEqual(STALAGMITES.spots.length * 60);
  });

  it('rises from the ground up and stays over its spots', () => {
    const [mesh] = meshesOf(build('stalagmites', STALAGMITES, lava));
    mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox;
    // A leaning spike sinks a little into the ground, never further than that.
    expect(min.y).toBeGreaterThanOrEqual(-0.3);
    expect(max.y).toBeGreaterThan(1.5);
    expect(max.y).toBeLessThan(4);
  });

  it('takes its colour from the named role and nothing else', () => {
    const vertexColours = (recipe, params = STALAGMITES) => Array.from(meshesOf(build('stalagmites', params, recipe))[0].geometry.attributes.color.array);
    const original = vertexColours(lava);
    expect(vertexColours({ ...lava, dominant: 0x336644 })).not.toEqual(original);
    expect(vertexColours({ ...lava, secondaryA: 0x336644 })).toEqual(original);
    expect(vertexColours(lava, { ...STALAGMITES, color: 'secondaryA' })).not.toEqual(original);
  });

  it('is identical twice', () => {
    const positions = () => Array.from(meshesOf(build('stalagmites', STALAGMITES, lava))[0].geometry.attributes.position.array);
    const first = positions();
    clearGeometryCache();
    expect(positions()).toEqual(first);
  });

  it('refuses to build without a scene recipe', () => {
    expect(() => build('stalagmites', STALAGMITES, undefined)).toThrow('missing appearance: stalagmites need a scene recipe');
  });
});

describe('basalt rocks', () => {
  const ROCKS = { spots: [[-9, -5, 1.3], [8, -7, 1.2]], color: 'dominant', texture: 'stone' };
  const body = (params, recipe = lava) => meshesOf(build('rocks', params, recipe)).find((m) => m.castShadow);

  it('are darker than the default pastel rock of the same recipe', () => {
    expect(meanLuminance(body({ ...ROCKS, style: 'basalt' }))).toBeLessThan(meanLuminance(body(ROCKS)));
  });

  it('crown with a muted crest: a faint lava glow, not a saturated cap', () => {
    const crest = meshesOf(build('rocks', { ...ROCKS, style: 'basalt' }, lava)).find((m) => !m.castShadow);
    expect(crest.material.emissive.getHex()).not.toBe(new Color(lava.secondaryB).getHex());
    expect(saturationOf(crest.material.emissive.getHex())).toBeLessThan(CREST_MAX_SATURATION);
    const [r, g, b] = Array.from(crest.geometry.attributes.color.array.slice(0, 3));
    expect(saturationOf(new Color().setRGB(r, g, b).getHex())).toBeLessThan(CREST_MAX_SATURATION);
    expect(crest.material.emissiveIntensity).toBeGreaterThan(0);
    expect(crest.material.emissiveIntensity).toBeLessThanOrEqual(0.25);
  });

  it('keep the glow to a small crown: far fewer crest triangles than a default rock cap', () => {
    const capTriangles = (params) => {
      const cap = meshesOf(build('rocks', params, lava)).find((m) => !m.castShadow);
      return cap.geometry.attributes.position.count / 3;
    };
    expect(capTriangles({ ...ROCKS, style: 'basalt' })).toBeLessThan(capTriangles(ROCKS) / 2);
  });

  it('leave a rock row without a style exactly as before', () => {
    const plain = body(ROCKS);
    const withDefault = body({ ...ROCKS, style: undefined });
    expect(Array.from(withDefault.geometry.attributes.color.array)).toEqual(Array.from(plain.geometry.attributes.color.array));
    const caps = meshesOf(build('rocks', ROCKS, lava)).find((m) => !m.castShadow);
    expect(caps.material.emissive.getHex()).toBe(new Color(mixHex(lava.dominant, 0xffffff, 0.12)).getHex());
  });

  it('an unknown style throws', () => {
    expect(() => build('rocks', { ...ROCKS, style: 'nope' }, lava)).toThrow('missing appearance: rock style nope');
  });
});

describe('lava liquid style', () => {
  const POND = { kind: 'lava', shape: 'pond', at: [-9, -7], emissiveIntensity: 1.1, flowSpeed: 0.1 };

  it('knows the default, ice, lava and star pool styles', () => {
    expect(Object.keys(LIQUID_STYLES).sort()).toEqual(['bogWater', 'cloudSea', 'default', 'ice', 'lava', 'seaWater', 'starPool']);
  });

  it('paints glowing molten rock: no sparkles on a dark scene and a warm highlight, not a white one', () => {
    const plain = liquidPalette(lava);
    const molten = liquidPalette(lava, 'lava');
    expect(plain.sparkle).toBe(true);
    expect(molten.sparkle).toBe(false);
    expect(molten.mid).toBe(plain.mid);
    const hi = parseInt(molten.hi.slice(1), 16);
    expect(luminanceOf(hi)).toBeLessThan(luminanceOf(parseInt(plain.hi.slice(1), 16)));
  });

  it('gives lava its own texture and keeps the default texture for the other styles', () => {
    expect(recipeLiquidTexture(lava, 'lava')).not.toBe(recipeLiquidTexture(lava));
    expect(recipeLiquidTexture(lava)).toBe(recipeLiquidTexture(lava, 'default'));
  });

  it('an unknown style throws', () => {
    expect(() => liquidPalette(lava, 'nope')).toThrow('missing appearance: liquid style nope');
    expect(() => buildLiquidShape({ ...POND, style: 'nope' }, lava)).toThrow('missing appearance: liquid style nope');
  });

  it('builds an opaque, glowing surface with a scorched shore, unlike the default pool', () => {
    const surface = (liquid) => {
      const { group } = buildLiquidShape(liquid, lava);
      return { shore: group.children[0].material, water: group.children[1].material };
    };
    const molten = surface({ ...POND, style: 'lava' });
    const calm = surface(POND);
    expect(molten.water.opacity).toBe(1);
    expect(calm.water.opacity).toBeLessThan(1);
    expect(molten.water.metalness).toBeLessThan(calm.water.metalness);
    expect(molten.water.emissive.getHex()).toBe(new Color(lava.liquidColor).getHex());
    expect(molten.shore.emissiveIntensity).toBeGreaterThan(calm.shore.emissiveIntensity);
  });
});

describe('basalt mineral veins', () => {
  it.each(['lava-colossus', 'flame-shaman', 'magma-dragon'])('%s paints its veins in a cool colour', (id) => {
    const hue = hueOf(veinColour(sceneRecipe(id)));
    expect(hue).toBeGreaterThanOrEqual(COOL_MIN_HUE);
    expect(hue).toBeLessThanOrEqual(COOL_MAX_HUE);
  });

  it('uses secondaryA when it is cool and the accent when only that is', () => {
    expect(veinColour(lava)).toBe(lava.secondaryA);
    expect(veinColour(sceneRecipe('magma-dragon'))).toBe(sceneRecipe('magma-dragon').accent);
  });
});

describe('obsidian shards', () => {
  const void4 = sceneRecipe('void-mage');
  const SHARDS = { spots: [[-6, -3, 0.9, 3.2], [7, -2, 0.8, 2.8], [-10, 1, 1.0, 3.6]] };
  const shardMesh = (params) => meshesOf(build('shards', params, void4))[0];
  const glow = (mesh) => luminanceOf(mesh.material.emissive.getHex()) * mesh.material.emissiveIntensity;

  it('are darker than crystal shards: lower vertex luminance and less glow', () => {
    const crystal = shardMesh(SHARDS);
    const obsidian = shardMesh({ ...SHARDS, style: 'obsidian' });
    expect(meanLuminance(obsidian)).toBeLessThan(meanLuminance(crystal));
    expect(glow(obsidian)).toBeLessThan(glow(crystal));
    expect(obsidian.material.roughness).toBeLessThan(crystal.material.roughness);
  });

  it('still float and bob', () => {
    const anim = freshAnim();
    PROP_BUILDERS.shards(new Group(), { ...SHARDS, style: 'obsidian' }, anim, void4);
    expect(anim.floaters).toHaveLength(1);
  });

  it('an unknown shard style throws', () => {
    expect(() => build('shards', { ...SHARDS, style: 'nope' }, void4)).toThrow('missing appearance: shard style nope');
  });
});
