import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Scene } from '../../src/ui/3d/vendor/three-slim.js';
import { buildArenaEnvironment } from '../../src/ui/3d/environments.js';
import { MAX_CACHED_SCENES, cachedBuild, cachedSceneCount, clearGeometryCache } from '../../src/ui/3d/props/geometry-cache.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

beforeAll(stubCanvas);
afterAll(unstubCanvas);

const geometriesOf = (scene) => {
  const list = [];
  scene.traverse((n) => { if (n.isMesh) list.push(n.geometry); });
  return list;
};

describe('arena geometry cache', () => {
  it.each(['stone-golem', 'void-mage', 'spore-king', 'goblin-chief', 'lava-colossus', 'flame-shaman', 'magma-dragon', 'frost-yeti', 'ice-lich', 'frost-wyrm'])('%s builds identical geometry twice and reuses the cached objects', (id) => {
    clearGeometryCache();
    const first = new Scene();
    const second = new Scene();
    buildArenaEnvironment(first, id);
    buildArenaEnvironment(second, id);
    const a = geometriesOf(first);
    const b = geometriesOf(second);
    expect(b.length).toBe(a.length);
    const shared = a.filter((g, i) => b[i] === g).length;
    expect(shared).toBeGreaterThan(5);
    a.forEach((g, i) => {
      expect(b[i].attributes.position.count).toBe(g.attributes.position.count);
      expect(Array.from(b[i].attributes.position.array)).toEqual(Array.from(g.attributes.position.array));
    });
  });

  it('keeps at most MAX_CACHED_SCENES scenes, dropping the oldest', () => {
    clearGeometryCache();
    const scenes = Array.from({ length: MAX_CACHED_SCENES + 2 }, () => ({}));
    scenes.forEach((recipe) => cachedBuild(recipe, 'k', () => ({})));
    expect(cachedSceneCount()).toBe(MAX_CACHED_SCENES);
    let rebuilt = 0;
    cachedBuild(scenes[0], 'k', () => { rebuilt += 1; return {}; });
    expect(rebuilt).toBe(1);
  });

  it('does not cache legacy builds (no recipe)', () => {
    clearGeometryCache();
    cachedBuild(undefined, 'k', () => ({}));
    expect(cachedSceneCount()).toBe(0);
  });
});
