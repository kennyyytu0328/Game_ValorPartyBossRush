import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { AdditiveBlending, Group, MeshBasicMaterial, Scene } from '../../src/ui/3d/vendor/three-slim.js';
import { makeGroundRing, makeGroundDisc, markerStyleFor, styleMarker, MARKER_STYLES } from '../../src/ui/3d/markers.js';
import { createSkyTexture, SKY_MOTIFS } from '../../src/ui/3d/textures/sky.js';
import * as skyTextures from '../../src/ui/3d/textures/sky.js';
import { applySky, applyBattleBackground } from '../../src/ui/3d/sky.js';
import { buildArenaEnvironment } from '../../src/ui/3d/environments.js';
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
    const hub = sceneRecipe('hub');
    const scene = new Scene();
    applySky(scene, hub);
    expect(scene.background.isTexture).toBe(true);
    expect(scene.fog.color.getHex()).toBe(hub.skyHorizon);
    expect(scene.fog.density).toBe(hub.fogDensity);
  });

  it('applyBattleBackground paints a flat horizon colour and the same fog, with no texture', () => {
    const scene = new Scene();
    applyBattleBackground(scene, recipe);
    expect(scene.background.isColor).toBe(true);
    expect(scene.background.getHex()).toBe(recipe.skyHorizon);
    expect(scene.fog.color.getHex()).toBe(recipe.skyHorizon);
    expect(scene.fog.density).toBe(recipe.fogDensity);
  });

  it.each(['stone-golem', 'void-mage', 'spore-king', 'goblin-chief', 'lava-colossus', 'flame-shaman', 'magma-dragon', 'frost-yeti', 'ice-lich', 'frost-wyrm'])('building the %s arena paints no sky texture', (id) => {
    const skySpy = vi.spyOn(skyTextures, 'createSkyTexture');
    const scene = new Scene();
    buildArenaEnvironment(scene, id);
    const r = sceneRecipe(id);
    expect(skySpy).not.toHaveBeenCalled();
    expect(scene.background.isColor).toBe(true);
    expect(scene.background.getHex()).toBe(r.skyHorizon);
    expect(scene.fog.color.getHex()).toBe(r.skyHorizon);
    skySpy.mockRestore();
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

describe('marker styles per scene tone', () => {
  it('dark recipes and the default keep the additive 0.6 backing and unscaled opacity', () => {
    expect(() => markerStyleFor(undefined)).toThrow('missing appearance: marker styles need a scene recipe');
    expect(() => markerStyleFor({ tone: 'twilight' })).toThrow('missing appearance: marker style for tone twilight');
    expect(markerStyleFor(sceneRecipe('void-mage'))).toBe(MARKER_STYLES.dark);
    [MARKER_STYLES.default, MARKER_STYLES.dark].forEach((style) => {
      expect(style).toEqual({ additive: true, ring: 0.6, disc: 0.6, opacityScale: 1 });
    });
    const { group, mat } = makeGroundRing(RING);
    styleMarker(group, markerStyleFor(sceneRecipe('void-mage')));
    expect(mat.blending).toBe(AdditiveBlending);
    expect(mat.opacity).toBe(0.9);
    expect(backingOf(group, mat).material.opacity).toBeCloseTo(0.54);
  });

  it('bright recipes draw normally blended, scale opacity and thin or drop the backing', () => {
    const style = markerStyleFor(sceneRecipe('stone-golem'));
    expect(style).toBe(MARKER_STYLES.bright);
    expect(style).toEqual({ additive: false, ring: 0.4, disc: 0, opacityScale: 1.35 });
    expect(markerStyleFor({ tone: 'mid' })).toEqual(style);
    const ring = makeGroundRing({ ...RING, opacity: 0.5 });
    styleMarker(ring.group, style);
    expect(ring.mat.blending).toBe(NORMAL_BLENDING);
    expect(ring.mat.opacity).toBeCloseTo(0.5 * style.opacityScale);
    expect(backingOf(ring.group, ring.mat).material.opacity).toBeCloseTo(0.5 * style.opacityScale * style.ring);
    ring.mat.opacity = 0.2;
    expect(ring.mat.opacity).toBeCloseTo(0.2 * style.opacityScale);
    expect(backingOf(ring.group, ring.mat).material.opacity).toBeCloseTo(0.2 * style.opacityScale * style.ring);
    const disc = makeGroundDisc({ radius: 1, color: 0xff2d2d, opacity: 0.34 });
    styleMarker(disc.group, style);
    expect(backingOf(disc.group, disc.mat).visible).toBe(false);
    expect(countTree(disc.group).meshes).toBe(1);
  });

  it('draws backing, then a normally blended fill, then the rings', () => {
    const style = MARKER_STYLES.bright;
    const ring = makeGroundRing(RING);
    const disc = makeGroundDisc({ radius: 1, color: 0xff2d2d, opacity: 0.34 });
    [ring, disc].forEach(({ group }) => styleMarker(group, style));
    const fill = meshesOf(disc.group).find((m) => m.material === disc.mat);
    const ringFront = meshesOf(ring.group).find((m) => m.material === ring.mat);
    const back = backingOf(ring.group, ring.mat);
    expect(back.renderOrder).toBeLessThan(fill.renderOrder);
    expect(fill.renderOrder).toBeLessThan(ringFront.renderOrder);
  });

  it('leaves the fill at render order 0 for additive styles', () => {
    const disc = makeGroundDisc({ radius: 1, color: 0xff2d2d, opacity: 0.34 });
    styleMarker(disc.group, MARKER_STYLES.dark);
    expect(meshesOf(disc.group).find((m) => m.material === disc.mat).renderOrder).toBe(0);
  });

  it('never lets the scaled opacity pass 1', () => {
    const { group, mat } = makeGroundRing({ ...RING, opacity: 0.9 });
    styleMarker(group, MARKER_STYLES.bright);
    expect(mat.opacity).toBe(1);
  });
});

describe('dark scene hero fill', () => {
  it('adds a short-range fill light only when asked for and the recipe is dark', () => {
    const dark = new Group();
    addSceneLights(dark, sceneRecipe('void-mage'), { heroFill: true });
    expect(dark.children).toHaveLength(4);
    const bright = new Group();
    addSceneLights(bright, sceneRecipe('stone-golem'), { heroFill: true });
    expect(bright.children).toHaveLength(3);
  });

  it('adds no fill to a dark scene that does not ask for it (title, party stage, boss turntable)', () => {
    const hub = new Group();
    addSceneLights(hub, sceneRecipe('void-mage'));
    expect(hub.children).toHaveLength(3);
  });

  it('the arena environment asks for the fill on a dark boss', () => {
    const lights = (id) => {
      const scene = new Scene();
      buildArenaEnvironment(scene, id);
      return scene.children[0].children.filter((c) => c.isLight).length;
    };
    expect(lights('void-mage')).toBe(lights('stone-golem') + 1);
  });
});

describe('a recipe with its own key position', () => {
  it('the cave key light stands where the recipe puts it; other recipes keep the default angle', () => {
    const cave = sceneRecipe('spore-king');
    const { sun } = addSceneLights(new Group(), cave);
    expect(sun.position.toArray()).toEqual([...cave.key.position]);
    expect(addSceneLights(new Group(), sceneRecipe('stone-golem')).sun.position.toArray()).toEqual([9, 16, 10]);
  });

  it('a mid scene adds no hero fill light (only dark scenes do)', () => {
    const root = new Group();
    addSceneLights(root, sceneRecipe('spore-king'));
    expect(root.children).toHaveLength(3);
  });
});
