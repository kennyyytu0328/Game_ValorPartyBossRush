import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Scene } from '../../src/ui/3d/vendor/three-slim.js';
import { buildArenaEnvironment } from '../../src/ui/3d/environments.js';
import { countTree } from '../../src/ui/3d/budget.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const MAX_TRIANGLES = 30000;
const MAX_MESHES = 90;
const MAX_CASTERS = 30;
const SAMPLES = ['stone-golem', 'void-mage'];

beforeAll(stubCanvas);
afterAll(unstubCanvas);

describe('sample arena budget', () => {
  it.each(SAMPLES)('%s stays inside the arena budget', (id) => {
    const scene = new Scene();
    buildArenaEnvironment(scene, id);
    const { triangles, meshes, shadowCasters } = countTree(scene);
    expect(triangles).toBeLessThanOrEqual(MAX_TRIANGLES);
    expect(meshes).toBeLessThanOrEqual(MAX_MESHES);
    expect(shadowCasters).toBeLessThanOrEqual(MAX_CASTERS);
  });

  it.each(SAMPLES)('%s is built identically twice (no Math.random in props)', (id) => {
    const first = new Scene();
    const second = new Scene();
    buildArenaEnvironment(first, id);
    buildArenaEnvironment(second, id);
    expect(countTree(second)).toEqual(countTree(first));
  });

  it.each(SAMPLES)('%s returns every field the battle scene uses', (id) => {
    const env = buildArenaEnvironment(new Scene(), id);
    expect(env.root).toBeDefined();
    for (const name of ['pulseSpellLight', 'setThreat', 'update']) expect(typeof env[name]).toBe('function');
  });

  it('a legacy arena still builds without a recipe', () => {
    const scene = new Scene();
    expect(() => buildArenaEnvironment(scene, 'frost-wyrm')).not.toThrow();
    expect(countTree(scene).meshes).toBeGreaterThan(0);
  });
});
