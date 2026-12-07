import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';
import { HEROES } from '../../src/data/heroes.js';
import { createHeroModel } from '../../src/ui/3d/hero-model.js';
import { chapterScene, roleBackdrop } from '../../src/ui/3d/palette.js';
import { veinColour } from '../../src/ui/3d/textures/ground/basalt.js';
import { sceneRecipe } from '../../src/ui/3d/scene-recipes.js';

describe('missing appearance data throws instead of falling back', () => {
  beforeAll(stubCanvas);
  afterAll(unstubCanvas);

  it('a hero without a style row', () => {
    expect(() => createHeroModel({ ...HEROES[0], id: 'no-such-hero' })).toThrow('missing appearance: hero style no-such-hero');
  });

  it('a hero with a role that has no ring colour', () => {
    expect(() => createHeroModel({ ...HEROES[0], role: 'no-such-role' })).toThrow('missing appearance: role ring no-such-role');
  });

  it('a chapter without a scene colour', () => {
    expect(() => chapterScene(99)).toThrow('missing appearance: chapter scene 99');
  });

  it('a role without a backdrop', () => {
    expect(() => roleBackdrop('nope')).toThrow('missing appearance: role backdrop nope');
  });

  it('a recipe with no cool vein colour', () => {
    const warm = { ...sceneRecipe('lava-colossus'), secondaryA: 0xff0000, accent: 0xff8800 };
    expect(() => veinColour(warm)).toThrow('missing appearance: vein colour');
  });
});
