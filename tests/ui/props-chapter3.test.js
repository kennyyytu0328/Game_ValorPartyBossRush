import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Color, Group } from '../../src/ui/3d/vendor/three-slim.js';
import { PROP_BUILDERS } from '../../src/ui/3d/props/index.js';
import { clearGeometryCache } from '../../src/ui/3d/props/geometry-cache.js';
import { buildLiquidShape } from '../../src/ui/3d/props/water.js';
import { liquidPalette, LIQUID_STYLES, recipeLiquidTexture } from '../../src/ui/3d/textures/liquid.js';
import { luminanceOf, mixHex } from '../../src/ui/3d/palette.js';
import { countTree } from '../../src/ui/3d/budget.js';
import { sceneRecipe } from '../../src/ui/3d/scene-recipes.js';
import { floorPalette } from '../../src/ui/3d/textures/outer-floor.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const snow = sceneRecipe('frost-yeti');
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
const colourArray = (mesh) => Array.from(mesh.geometry.attributes.color.array);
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

const ICICLES = { spots: [[-8, -6, 1.2], [9, -5, 1.0], [2, -11, 1.4]], color: 'secondaryA' };
const PINES = { spots: [[-8, -6, 1.2], [9, -5, 1.0], [2, -11, 1.4]], color: 'accent' };

describe.each([['icicles', ICICLES], ['pines', PINES]])('%s', (kind, params) => {
  it('is one merged, shadow-casting mesh however many stand', () => {
    const meshes = meshesOf(build(kind, params, snow));
    expect(meshes).toHaveLength(1);
    expect(meshes[0].castShadow).toBe(true);
    expect(countTree(build(kind, params, snow)).triangles).toBeGreaterThanOrEqual(params.spots.length * 40);
  });

  it('rises from the ground and stays over its spots', () => {
    const [mesh] = meshesOf(build(kind, params, snow));
    mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox;
    expect(min.y).toBeGreaterThanOrEqual(-0.3);
    expect(max.y).toBeGreaterThan(1.5);
    expect(max.y).toBeLessThan(5);
  });

  it('is identical twice and throws without a scene recipe', () => {
    const first = colourArray(meshesOf(build(kind, params, snow))[0]);
    clearGeometryCache();
    expect(colourArray(meshesOf(build(kind, params, snow))[0])).toEqual(first);
    expect(() => build(kind, params, undefined)).toThrow(`missing appearance: ${kind} need a scene recipe`);
  });

  it('keeps its meshes lit by vertex colour only: no emissive glow on a bright scene', () => {
    meshesOf(build(kind, params, snow)).forEach((mesh) => expect(mesh.material.emissiveIntensity).toBe(0));
  });
});

describe('colours come from the named role', () => {
  const colours = (kind, params, recipe) => colourArray(meshesOf(build(kind, params, recipe))[0]);
  const recoloured = (key) => ({ ...snow, [key]: 0x336644 });

  it('pines change with the role they name and with the snow (dominant), not with the ice', () => {
    const original = colours('pines', PINES, snow);
    expect(colours('pines', PINES, recoloured('accent'))).not.toEqual(original);
    expect(colours('pines', PINES, recoloured('dominant'))).not.toEqual(original);
    expect(colours('pines', { ...PINES, color: 'secondaryB' }, snow)).not.toEqual(original);
    expect(colours('pines', PINES, recoloured('secondaryA'))).toEqual(original);
  });

  it('icicles change with the role they name', () => {
    const original = colours('icicles', ICICLES, snow);
    expect(colours('icicles', ICICLES, recoloured('secondaryA'))).not.toEqual(original);
    expect(colours('icicles', ICICLES, recoloured('accent'))).toEqual(original);
    expect(colours('icicles', { ...ICICLES, color: 'accent' }, snow)).not.toEqual(original);
  });

  it('pines read as dark trees on snow: darker than the icicles', () => {
    const pine = meanLuminance(meshesOf(build('pines', PINES, snow))[0]);
    const ice = meanLuminance(meshesOf(build('icicles', ICICLES, snow))[0]);
    expect(pine).toBeLessThan(ice);
  });
});

describe('frosted rocks', () => {
  const ROCKS = { spots: [[-9, -5, 1.3], [8, -7, 1.2]], color: 'secondaryB', texture: 'stone' };
  const parts = (params, recipe = snow) => {
    const meshes = meshesOf(build('rocks', params, recipe));
    return { body: meshes.find((m) => m.castShadow), cap: meshes.find((m) => !m.castShadow) };
  };

  it('keep the warm rock colour where the default lightens it towards white', () => {
    expect(meanLuminance(parts({ ...ROCKS, style: 'frosted' }).body)).toBeLessThan(meanLuminance(parts(ROCKS).body));
  });

  it('wear snow on top (the dominant) and never glow', () => {
    const { cap } = parts({ ...ROCKS, style: 'frosted' });
    expect(cap.material.emissiveIntensity).toBe(0);
    expect(meanLuminance(cap)).toBeGreaterThan(meanLuminance(parts({ ...ROCKS, style: 'frosted' }).body));
    expect(colourArray(parts({ ...ROCKS, style: 'frosted' }, { ...snow, dominant: 0x336644 }).cap)).not.toEqual(colourArray(cap));
  });

  it('leave the basalt style as it was', () => {
    const lava = sceneRecipe('lava-colossus');
    const { cap } = parts({ ...ROCKS, color: 'dominant', style: 'basalt' }, lava);
    // The basalt crest is muted since Task 15 fix 2: a faint lava glow, not the full secondaryB.
    expect(cap.material.emissive.getHex()).not.toBe(new Color(lava.secondaryB).getHex());
    expect(cap.material.emissiveIntensity).toBeGreaterThan(0);
  });
});

describe('ice liquid style', () => {
  const POND = { kind: 'ice', shape: 'pond', at: [-9, -7], emissiveIntensity: 0.15, flowSpeed: 0.02 };
  const surface = (liquid) => {
    const { group } = buildLiquidShape(liquid, snow);
    return { shore: group.children[0].material, water: group.children[1].material };
  };

  it('is a named style', () => {
    expect(Object.keys(LIQUID_STYLES)).toContain('ice');
  });

  it('is glossy and almost opaque, with ice glints on a bright scene', () => {
    expect(liquidPalette(snow, 'ice').sparkle).toBe(true);
    expect(liquidPalette(snow).sparkle).toBe(false);
    const ice = surface({ ...POND, style: 'ice' });
    const calm = surface(POND);
    expect(ice.water.roughness).toBeLessThan(calm.water.roughness);
    expect(ice.water.opacity).toBeGreaterThan(calm.water.opacity);
    expect(ice.water.opacity).toBeLessThan(1);
  });

  it('has its own texture and keeps the default one for the other styles', () => {
    expect(recipeLiquidTexture(snow, 'ice')).not.toBe(recipeLiquidTexture(snow));
  });

  it('frosts its shore: a pale rim fading into snow, lighter than the default dark wet edge', () => {
    const shoreEdge = (style) => {
      const { group } = buildLiquidShape({ ...POND, style }, snow);
      const colours = group.children[0].geometry.attributes.color;
      const hex = new Color().setRGB(colours.getX(0), colours.getY(0), colours.getZ(0)).getHex();
      return luminanceOf(hex);
    };
    expect(shoreEdge('ice')).toBeGreaterThan(shoreEdge('default'));
    const { shore } = surface({ ...POND, style: 'ice' });
    expect(shore.emissiveIntensity).toBe(0);
  });

  it('uses the recipe liquid colour for the surface', () => {
    expect(surface({ ...POND, style: 'ice' }).water.emissive.getHex()).toBe(new Color(snow.liquidColor).getHex());
    expect(liquidPalette(snow, 'ice').mid).toBe(`#${snow.liquidColor.toString(16).padStart(6, '0')}`);
    expect(mixHex(snow.liquidColor, 0xffffff, 0.5)).not.toBe(snow.liquidColor);
  });
});

describe('outer floor of a snow scene', () => {
  const CHAPTER_3 = ['frost-yeti', 'ice-lich', 'frost-wyrm'];
  const MAX_NEAR_LUMINANCE = 0.55;

  it.each(CHAPTER_3)('%s is darkened so lit snow does not clip to a flat white sheet', (id) => {
    expect(luminanceOf(floorPalette(sceneRecipe(id)).near)).toBeLessThanOrEqual(MAX_NEAR_LUMINANCE);
  });

  it('leaves the other bright and dark scenes as they were', () => {
    ['stone-golem', 'goblin-chief'].forEach((id) => {
      const recipe = sceneRecipe(id);
      expect(floorPalette(recipe).near).toBe(mixHex(recipe.dominant, 0x000000, 0.2));
    });
    const dark = sceneRecipe('void-mage');
    expect(floorPalette(dark).near).toBe(mixHex(dark.dominant, 0x000000, 0.8));
  });
});
