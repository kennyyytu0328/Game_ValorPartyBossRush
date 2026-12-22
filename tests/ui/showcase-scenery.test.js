import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';
import { Scene } from '../../src/ui/3d/vendor/three-slim.js';
import { BOSSES } from '../../src/data/bosses.js';
import { HEROES } from '../../src/data/heroes.js';
import { CHAPTER_LOOK, bossLook } from '../../src/ui/3d/appearance.js';
import { sceneRecipe } from '../../src/ui/3d/scene-recipes.js';
import { applySky } from '../../src/ui/3d/sky.js';
import { addScenery, propsOutside } from '../../src/ui/3d/showcase/scenery.js';
import { luminanceOf } from '../../src/ui/3d/palette.js';
import { addHubFloor, hubStageRecipe, roleRecipe, turntableRecipe } from '../../src/ui/3d/showcase/hub.js';
import { withSkyMotif } from '../../src/ui/3d/showcase/common.js';
import { makePedestal, pedestalDepth } from '../../src/ui/3d/showcase/pedestal.js';
import { measureRig } from '../../src/ui/3d/showcase/framing.js';
import { LANDMARK_KINDS } from '../../src/ui/3d/props/index.js';
import { countTree } from '../../src/ui/3d/budget.js';

const STAGE_CLEAR = 5.8;
const SCENERY_MESH_CAP = 90;
const FRAME = 0.016;

describe('showcase scenery helpers', () => {
  beforeAll(stubCanvas);
  afterAll(unstubCanvas);

  it('propsOutside drops landmarks and every spot inside the radius, without touching its input', () => {
    const input = [
      { kind: 'shipwreck', spots: [[9, 0, 1]] },
      { kind: 'trees', spots: [[1, 1, 1], [8, 0, 1]] },
      { kind: 'lanterns', spots: [[2, 2]] },
    ];
    const kept = propsOutside(input, 5);
    expect(kept).toEqual([{ kind: 'trees', spots: [[8, 0, 1]] }]);
    expect(input[1].spots).toHaveLength(2);
  });

  it.each(['coral-crab', 'abyss-siren', 'abyss-leviathan'])('%s: a stage or turntable leaves its landmark out', (id) => {
    const kinds = propsOutside(bossLook(id).props, STAGE_CLEAR).map((prop) => prop.kind);
    expect(LANDMARK_KINDS.length).toBeGreaterThan(0);
    expect(kinds.filter((kind) => LANDMARK_KINDS.includes(kind))).toEqual([]);
    expect(kinds).toContain('coral');
  });

  it.each(BOSSES.map((b) => b.id))('%s: a stage and a turntable can be set on its own ground', (id) => {
    const scene = new Scene();
    const scenery = addScenery(scene, { sceneId: id, props: propsOutside(bossLook(id).props, STAGE_CLEAR), drop: 0.3 });
    scenery.update(FRAME, 1);
    expect(scenery.root.position.y).toBe(-0.3);
    expect(countTree(scene).meshes).toBeLessThanOrEqual(SCENERY_MESH_CAP);
  });

  it.each(Object.entries(CHAPTER_LOOK))('chapter %s map scenery builds on its recipe ground', (_chapter, { map }) => {
    const scene = new Scene();
    applySky(scene, withSkyMotif(sceneRecipe(map.recipe), map.skyMotif));
    expect(scene.background).toBeDefined();
    const scenery = addScenery(scene, { sceneId: map.recipe, props: map.props });
    scenery.update(FRAME, 1);
    expect(countTree(scene).meshes).toBeLessThanOrEqual(SCENERY_MESH_CAP);
  });


  it.each(HEROES.map((h) => [h.id, h.role]))('hero %s gets a role-tinted hub sky', (_id, role) => {
    const recipe = roleRecipe(role);
    expect(recipe.skyMotif).toBe('nebula');
    expect(recipe.skyTop).not.toBe(sceneRecipe('hub').skyTop);
    expect(() => applySky(new Scene(), recipe)).not.toThrow();
  });

  it('an unknown role keeps the untinted hub stage recipe', () => {
    expect(roleRecipe('nope')).toEqual(hubStageRecipe());
  });

  it('a hero turntable is lit like the boss turntable, not the dimmer title hub', () => {
    const stage = hubStageRecipe();
    const recipe = roleRecipe(HEROES[0].role);
    expect(recipe.key.intensity).toBe(stage.key.intensity);
    expect(recipe.fill.intensity).toBe(stage.fill.intensity);
  });

  it.each([['a boss', hubStageRecipe()], ['a hero', roleRecipe(HEROES[0].role)]])('the turntable of %s is brighter than the stage: sky, light and light colour', (_who, base) => {
    const bright = turntableRecipe(base);
    for (const name of ['skyTop', 'skyHorizon']) expect(luminanceOf(bright[name])).toBeGreaterThan(luminanceOf(base[name]) * 2);
    expect(bright.key.intensity).toBeGreaterThan(base.key.intensity);
    expect(bright.fill.intensity).toBeGreaterThan(base.fill.intensity);
    expect(luminanceOf(bright.key.color)).toBeGreaterThan(luminanceOf(base.key.color));
    expect(luminanceOf(bright.fill.sky)).toBeGreaterThan(luminanceOf(base.fill.sky));
    expect(bright.rim).toEqual(base.rim);
  });

  it('the hub sky shows a nebula as well as stars', () => {
    expect(sceneRecipe('hub').skyMotif).toBe('nebula');
  });

  it('the party stage is a dark hub screen, lit stronger than the title', () => {
    const hub = sceneRecipe('hub');
    const stage = hubStageRecipe();
    expect(stage.tone).toBe('dark');
    expect(stage.skyTop).toBe(hub.skyTop);
    expect(stage.skyMotif).toBe('nebula');
    expect(stage.key.intensity).toBeGreaterThan(hub.key.intensity);
    expect(stage.fill.intensity).toBeGreaterThan(hub.fill.intensity);
  });

  it('a pedestal is a few detailed meshes with its top at ground level, coloured from the recipe', () => {
    const recipe = sceneRecipe('hub');
    const group = makePedestal({ radius: 4.8, height: 0.35, bodyColor: 0x2c2a63, recipe });
    const scene = new Scene();
    scene.add(group);
    const { meshes, triangles } = countTree(scene);
    expect(meshes).toBeGreaterThanOrEqual(4);
    expect(meshes).toBeLessThanOrEqual(6);
    expect(triangles).toBeLessThan(2000);
    const { top } = measureRig(group);
    expect(top).toBeGreaterThan(0);
    expect(top).toBeLessThan(0.2);
    const plinth = group.children[1];
    const foot = plinth.position.y - plinth.geometry.parameters.height / 2;
    expect(foot).toBeCloseTo(-pedestalDepth(0.35), 5);
    const trim = group.children.find((c) => c.material.metalness > 0);
    expect(trim.material.color.getHex()).toBe(recipe.secondaryB);
  });

  it('a pedestal is built the same way twice', () => {
    const recipe = sceneRecipe('hub');
    const make = () => makePedestal({ radius: 2.3, height: 0.28, bodyColor: 0x2c2a63, recipe }).children.map((c) => c.geometry.attributes.position.count);
    expect(make()).toEqual(make());
  });
});
