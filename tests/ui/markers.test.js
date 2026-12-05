import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { AdditiveBlending, Group, MeshBasicMaterial, Scene } from '../../src/ui/3d/vendor/three-slim.js';
import { makeGroundRing, makeGroundDisc } from '../../src/ui/3d/markers.js';
import { createSkyTexture, SKY_MOTIFS } from '../../src/ui/3d/textures/sky.js';
import { applySky } from '../../src/ui/3d/sky.js';
import { addSceneLights } from '../../src/ui/3d/lighting.js';
import { sceneRecipe } from '../../src/ui/3d/scene-recipes.js';
import { countTree } from '../../src/ui/3d/budget.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const RING = { inner: 1, outer: 1.2, color: 0xff0000, opacity: 0.9 };
const NORMAL_BLENDING = new MeshBasicMaterial().blending;

beforeAll(stubCanvas);
afterAll(unstubCanvas);

function meshesOf(group) {
  return group.children.filter((c) => c.isMesh);
}

function backingOf(group, mat) {
  return meshesOf(group).find((m) => m.material !== mat);
}

describe('makeGroundRing', () => {
  it('is a coloured additive ring over a dark normal-blended backing', () => {
    const { group, mat } = makeGroundRing(RING);
    expect(meshesOf(group)).toHaveLength(2);
    const back = backingOf(group, mat);
    const front = meshesOf(group).find((m) => m.material === mat);
    expect(back.material.blending).toBe(NORMAL_BLENDING);
    expect(back.material.color.getHex()).toBe(0x000000);
    expect(back.material.depthWrite).toBe(false);
    expect(back.position.y).toBeLessThan(front.position.y);
    expect(mat.color.getHex()).toBe(0xff0000);
    expect(mat.blending).toBe(AdditiveBlending);
  });

  it('keeps the coloured ring on the given radii and the backing 12% of the width wider', () => {
    const { group, mat } = makeGroundRing(RING);
    const front = meshesOf(group).find((m) => m.material === mat);
    const back = backingOf(group, mat);
    expect(front.geometry.parameters.innerRadius).toBeCloseTo(1);
    expect(front.geometry.parameters.outerRadius).toBeCloseTo(1.2);
    expect(back.geometry.parameters.innerRadius).toBeCloseTo(1 - 0.024);
    expect(back.geometry.parameters.outerRadius).toBeCloseTo(1.2 + 0.024);
  });

  it('hides both meshes with the group', () => {
    const { group } = makeGroundRing(RING);
    expect(countTree(group).meshes).toBe(2);
    group.visible = false;
    expect(countTree(group).meshes).toBe(0);
  });

  it('fades the backing with the coloured material', () => {
    const { group, mat } = makeGroundRing(RING);
    const back = backingOf(group, mat);
    mat.opacity = 0;
    expect(back.material.opacity).toBe(0);
    mat.opacity = 0.5;
    expect(mat.opacity).toBe(0.5);
    expect(back.material.opacity).toBeGreaterThan(0);
    expect(back.material.opacity).toBeLessThanOrEqual(0.5);
  });

  it('draws every backing before every coloured mark, single sided', () => {
    [makeGroundRing(RING), makeGroundDisc({ radius: 1, color: 0xff2d2d, opacity: 0.34 })].forEach(({ group, mat }) => {
      const back = backingOf(group, mat);
      const front = meshesOf(group).find((m) => m.material === mat);
      expect(back.renderOrder).toBeLessThan(front.renderOrder);
      expect(back.material.side).toBe(new MeshBasicMaterial().side);
    });
  });

  it('lies flat: children are rotated, the group is not', () => {
    const { group } = makeGroundRing(RING);
    expect(group.rotation.x).toBe(0);
    meshesOf(group).forEach((m) => expect(m.rotation.x).toBeCloseTo(-Math.PI / 2));
  });
});

describe('makeGroundDisc', () => {
  it('has a coloured disc over a backing', () => {
    const { group, mat } = makeGroundDisc({ radius: 1, color: 0xff2d2d, opacity: 0.34 });
    expect(meshesOf(group)).toHaveLength(2);
    expect(mat.blending).toBe(AdditiveBlending);
    expect(backingOf(group, mat).material.blending).toBe(NORMAL_BLENDING);
  });

  it('shares one geometry between the disc and its backing', () => {
    const { group } = makeGroundDisc({ radius: 1, color: 0xff2d2d, opacity: 0.34 });
    expect(meshesOf(group)[0].geometry).toBe(meshesOf(group)[1].geometry);
  });
});

describe('createSkyTexture', () => {
  it('throws on an unknown motif', () => {
    expect(() => createSkyTexture({ top: 0x112233, horizon: 0x445566, motif: 'nope', seed: 1 }))
      .toThrow('unknown sky motif: nope');
  });

  it('paints every motif at 512 square and caches by arguments', () => {
    expect(Object.isFrozen(SKY_MOTIFS)).toBe(true);
    SKY_MOTIFS.forEach((motif) => {
      const args = { top: 0x112233, horizon: 0x445566, motif, seed: 7 };
      const tex = createSkyTexture(args);
      expect(tex.image.width).toBe(512);
      expect(tex.image.height).toBe(512);
      expect(createSkyTexture(args)).toBe(tex);
    });
  });
});

describe('applySky and addSceneLights', () => {
  const recipe = sceneRecipe('stone-golem');

  it('applySky sets the background and a horizon-coloured fog', () => {
    const scene = new Scene();
    applySky(scene, recipe);
    expect(scene.background.isTexture).toBe(true);
    expect(scene.fog.color.getHex()).toBe(recipe.skyHorizon);
    expect(scene.fog.density).toBe(recipe.fogDensity);
  });

  it('addSceneLights uses the recipe colours and the arena sun shadow settings', () => {
    const root = new Group();
    const { sun, rim, hemi } = addSceneLights(root, recipe);
    expect(root.children).toHaveLength(3);
    expect(sun.color.getHex()).toBe(recipe.key.color);
    expect(sun.intensity).toBe(recipe.key.intensity);
    expect(hemi.color.getHex()).toBe(recipe.fill.sky);
    expect(hemi.groundColor.getHex()).toBe(recipe.fill.ground);
    expect(rim.color.getHex()).toBe(recipe.rim.color);
    expect(sun.castShadow).toBe(true);
    expect(sun.shadow.mapSize.width).toBe(1024);
    expect(sun.shadow.camera.right).toBe(12);
    expect(sun.shadow.camera.bottom).toBe(-12);
    expect(sun.shadow.bias).toBe(-0.001);
  });

  it('addSceneLights accepts shadow overrides', () => {
    const { sun } = addSceneLights(new Group(), recipe, { shadowMapSize: 512, shadowExtent: 8 });
    expect(sun.shadow.mapSize.height).toBe(512);
    expect(sun.shadow.camera.top).toBe(8);
  });
});
