import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Scene } from '../../src/ui/3d/vendor/three-slim.js';
import { buildArenaEnvironment } from '../../src/ui/3d/environments.js';
import { countTree } from '../../src/ui/3d/budget.js';
import { clearGeometryCache } from '../../src/ui/3d/props/geometry-cache.js';
import { createEnemyModel, createHeroModel } from '../../src/ui/3d/models.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { HEROES } from '../../src/data/heroes.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const MAX_TRIANGLES = 30000;
const MAX_MESHES = 90;
const MAX_CASTERS = 30;
const BATTLE_TRIANGLES = 80000;
const BATTLE_MESHES = 300;
const BATTLE_DRAW_CALLS = 380;
const BATTLE_HEROES = 5;
const BATTLE_MINIONS = 6;
const SAMPLES = ['stone-golem', 'void-mage'];

beforeAll(stubCanvas);
afterAll(unstubCanvas);

const buildArena = (id) => {
  const scene = new Scene();
  buildArenaEnvironment(scene, id);
  return scene;
};

// Every mesh's position and colour arrays plus its material colour: the build's full geometric content.
function contentOf(root) {
  const list = [];
  root.traverse((node) => {
    if (!node.geometry) return;
    const { position, color } = node.geometry.attributes;
    list.push({
      position: position ? Array.from(position.array) : [],
      color: color ? Array.from(color.array) : [],
      material: node.material?.color?.getHex?.(),
    });
  });
  return list;
}

const withOverlays = (rig) => countTree(rig.root);
const modelOnly = (rig) => countTree(rig.root, { excludeOverlays: true });

function heaviestHeroes() {
  return HEROES.map((hero) => createHeroModel(hero))
    .sort((a, b) => modelOnly(b).triangles - modelOnly(a).triangles)
    .slice(0, BATTLE_HEROES);
}

// Six minions of the boss's first minion kind, or none when the boss has no minions.
function minionsOf(id) {
  const [kind] = Object.values(BOSS_BY_ID[id].minions);
  if (!kind) return [];
  return Array.from({ length: BATTLE_MINIONS }, () => createEnemyModel({ kind: 'minion', def: kind }, id));
}

function battleOf(id) {
  const scene = buildArena(id);
  const arena = countTree(scene);
  const rigs = [createEnemyModel({ id, kind: 'boss' }, id), ...heaviestHeroes(), ...minionsOf(id)];
  rigs.forEach((rig) => scene.add(rig.root));
  const sum = (pick) => rigs.reduce((total, rig) => total + pick(rig), 0);
  return {
    arena,
    battle: countTree(scene),
    overlaysOut: {
      triangles: arena.triangles + sum((rig) => modelOnly(rig).triangles),
      meshes: arena.meshes + sum((rig) => modelOnly(rig).meshes),
    },
    overlaysIn: sum((rig) => withOverlays(rig).meshes) - sum((rig) => modelOnly(rig).meshes),
  };
}

describe('whole-battle budget', () => {
  it.each(SAMPLES)('%s: arena + boss + five heaviest heroes + minions stays inside the battle budget', (id) => {
    const { battle } = battleOf(id);
    expect(battle.triangles).toBeLessThanOrEqual(BATTLE_TRIANGLES);
    expect(battle.meshes).toBeLessThanOrEqual(BATTLE_MESHES);
    expect(battle.meshes + battle.shadowCasters).toBeLessThanOrEqual(BATTLE_DRAW_CALLS);
  });

  it.each(SAMPLES)('%s: the whole battle counts the shared overlays that a unit count leaves out', (id) => {
    const { battle, overlaysOut, overlaysIn } = battleOf(id);
    expect(overlaysIn).toBeGreaterThan(0);
    expect(battle.meshes).toBe(overlaysOut.meshes + overlaysIn);
    expect(battle.triangles).toBeGreaterThan(overlaysOut.triangles);
  });
});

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

  it.each(SAMPLES)('%s is built identically twice, position and colour arrays included', (id) => {
    const first = contentOf(buildArena(id));
    clearGeometryCache();
    const second = contentOf(buildArena(id));
    expect(first.length).toBeGreaterThan(0);
    expect(second).toEqual(first);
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
