import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Scene } from '../../src/ui/3d/vendor/three-slim.js';
import { buildArenaEnvironment } from '../../src/ui/3d/environments.js';
import { countTree } from '../../src/ui/3d/budget.js';
import { clearGeometryCache } from '../../src/ui/3d/props/geometry-cache.js';
import { createTelegraph, markerStyleFor } from '../../src/ui/3d/markers.js';
import { SCENE_RECIPES } from '../../src/ui/3d/scene-recipes.js';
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
const OVERLAY_MESHES_PER_RING = 2; // the ring and its dark backing
const FOCUSED_UNITS = 2; // the boss, and one hero it targets
const SAMPLES = ['stone-golem', 'void-mage', 'spore-king', 'goblin-chief', 'lava-colossus', 'flame-shaman', 'magma-dragon', 'frost-yeti', 'ice-lich', 'frost-wyrm'];

beforeAll(stubCanvas);
afterAll(unstubCanvas);

const buildArena = (id) => {
  const scene = new Scene();
  buildArenaEnvironment(scene, id);
  return scene;
};

// Every mesh's world transform, index, position and colour arrays plus its material colour: the build's full geometric content.
function contentOf(root) {
  const list = [];
  root.updateMatrixWorld(true);
  root.traverse((node) => {
    if (!node.geometry) return;
    const { position, color } = node.geometry.attributes;
    list.push({
      matrix: Array.from(node.matrixWorld.elements),
      index: node.geometry.index ? Array.from(node.geometry.index.array) : [],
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

// The battle at its busiest start: boss and one hero show their focus ring, and the danger circle is on the ground.
function battleOf(id) {
  const scene = buildArena(id);
  const arena = countTree(scene);
  const rigs = [createEnemyModel({ id, kind: 'boss' }, id), ...heaviestHeroes(), ...minionsOf(id)];
  rigs.forEach((rig) => scene.add(rig.root));
  const boss = rigs[0];
  const hero = rigs.find((rig) => rig.kind === 'hero');
  [boss, hero].forEach((rig) => { rig.focusRing.visible = true; });
  const telegraph = createTelegraph(SCENE_RECIPES[id]);
  telegraph.group.visible = true;
  scene.add(telegraph.group);
  const sum = (pick) => rigs.reduce((total, rig) => total + pick(rig), 0);
  return {
    rigs,
    battle: countTree(scene),
    unitsOut: {
      triangles: arena.triangles + sum((rig) => modelOnly(rig).triangles),
      meshes: arena.meshes + sum((rig) => modelOnly(rig).meshes),
    },
    markers: countTree(telegraph.group),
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

  it.each(SAMPLES)('%s: the whole battle counts the unit rings and the danger circle that a unit count leaves out', (id) => {
    const {
      battle, rigs, unitsOut, markers, overlaysIn,
    } = battleOf(id);
    expect(overlaysIn).toBe((rigs.length + FOCUSED_UNITS) * OVERLAY_MESHES_PER_RING);
    // Ring and fill, plus a backing each; a style with no disc backing (bright scenes) draws one mesh fewer.
    const { disc } = markerStyleFor(SCENE_RECIPES[id]);
    expect(markers.meshes).toBe(disc > 0 ? 2 * OVERLAY_MESHES_PER_RING : 2 * OVERLAY_MESHES_PER_RING - 1);
    expect(battle.meshes).toBe(unitsOut.meshes + overlaysIn + markers.meshes);
    expect(battle.triangles).toBeGreaterThan(unitsOut.triangles + markers.triangles);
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
    expect(() => buildArenaEnvironment(scene, 'abyss-gargoyle')).not.toThrow();
    expect(countTree(scene).meshes).toBeGreaterThan(0);
  });
});
