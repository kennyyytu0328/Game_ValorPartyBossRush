import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Color, Group } from '../../src/ui/3d/vendor/three-slim.js';
import { PROP_BUILDERS } from '../../src/ui/3d/props/index.js';
import { clearGeometryCache } from '../../src/ui/3d/props/geometry-cache.js';
import { luminanceOf } from '../../src/ui/3d/palette.js';
import { countTree } from '../../src/ui/3d/budget.js';
import { sceneRecipe } from '../../src/ui/3d/scene-recipes.js';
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

