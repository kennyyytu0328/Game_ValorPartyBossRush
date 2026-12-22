import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Group } from '../../src/ui/3d/vendor/three-slim.js';
import { PROP_BUILDERS } from '../../src/ui/3d/props/index.js';
import { requireRecipe, sceneRecipe } from '../../src/ui/3d/scene-recipes.js';
import { CHAPTER_LOOK } from '../../src/ui/3d/appearance.js';
import {
  createArenaBumpTexture, createArenaGroundTexture, createTitleBumpTexture, createTitleFloorTexture,
} from '../../src/ui/3d/textures.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const SRC = join(__dirname, '..', '..', 'src');
const VENDOR_DIRS = ['vendor'];
const REMOVED_NAMES = ['classic', 'ENV_PRESETS', 'env-presets', 'addLegacyLights', 'legacyLiquid', 'buildLegacySetting', 'buildLiquidShape', 'addBackdrop', 'addRocks', 'riverArc', 'liquidRow'];

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return VENDOR_DIRS.includes(name) ? [] : sourceFiles(path);
    return path.endsWith('.js') ? [path] : [];
  });
}

describe('the legacy arena path leaves no trace in src/', () => {
  const files = sourceFiles(join(SRC, 'ui', '3d'));

  it.each(REMOVED_NAMES)('nothing in src/ui/3d mentions %s', (name) => {
    const hits = files.filter((file) => readFileSync(file, 'utf8').includes(name));
    expect(hits).toEqual([]);
  });
});

describe('requireRecipe', () => {
  it('returns the recipe and throws, naming the caller, when there is none', () => {
    const recipe = sceneRecipe('void-mage');
    expect(requireRecipe(recipe, 'rocks')).toBe(recipe);
    expect(() => requireRecipe(undefined, 'rocks')).toThrow('missing appearance: rocks need a scene recipe');
    expect(() => requireRecipe(null, 'lanterns')).toThrow('missing appearance: lanterns need a scene recipe');
  });

  it.each(Object.keys(PROP_BUILDERS))('the %s builder refuses to build without a recipe', (kind) => {
    const params = { spots: [[8, -8, 1, 0, 'pillar']], shape: 'trees', color: 'dominant' };
    expect(() => PROP_BUILDERS[kind](new Group(), params, { crystals: [], flames: [], floaters: [] }, undefined))
      .toThrow(`missing appearance: ${kind} need a scene recipe`);
  });
});

describe('the title floor and the chapter maps still get their textures', () => {
  beforeAll(stubCanvas);
  afterAll(unstubCanvas);

  it('builds the title floor and its own bump, cached under their own keys', () => {
    expect(createTitleFloorTexture()).toBe(createTitleFloorTexture());
    const bump = createTitleBumpTexture();
    expect(createTitleBumpTexture()).toBe(bump);
    expect(bump).not.toBe(createArenaBumpTexture('void-mage'));
  });

  it.each(Object.entries(CHAPTER_LOOK).map(([id, look]) => [id, look.map.recipe]))('chapter %s map ground (%s) builds', (_id, key) => {
    expect(createArenaGroundTexture(key)).toBeDefined();
    expect(createArenaBumpTexture(key)).toBeDefined();
  });

  it('an arena bump needs a scene id', () => {
    expect(() => createArenaBumpTexture()).toThrow('missing appearance: ground theme undefined');
  });
});
