import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Scene } from '../../src/ui/3d/vendor/three-slim.js';
import { buildArenaEnvironment } from '../../src/ui/3d/environments.js';
import { countTree } from '../../src/ui/3d/budget.js';
import { clearGeometryCache } from '../../src/ui/3d/props/geometry-cache.js';
import { createTelegraph, markerStyleFor } from '../../src/ui/3d/markers.js';
import { SCENE_RECIPES } from '../../src/ui/3d/scene-recipes.js';
import { createEnemyModel, createHeroModel } from '../../src/ui/3d/models.js';
import { BOSSES, BOSS_BY_ID } from '../../src/data/bosses.js';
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
const BOSS_IDS = BOSSES.map((boss) => boss.id);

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

// The three caps a battle is held to, each as a function of a count.
const CAPS = {
  triangles: { limit: BATTLE_TRIANGLES, of: (c) => c.triangles },
  meshes: { limit: BATTLE_MESHES, of: (c) => c.meshes },
  drawCalls: { limit: BATTLE_DRAW_CALLS, of: (c) => c.meshes + c.shadowCasters },
};

// Every hero is built once. A hero that targets the boss also shows its focus ring.
let heroes;
const focusedCount = (rig) => {
  rig.focusRing.visible = true;
  const counts = countTree(rig.root);
  rig.focusRing.visible = false;
  return counts;
};

beforeAll(() => {
  heroes = HEROES.map((hero) => {
    const rig = createHeroModel(hero);
    return { model: modelOnly(rig), full: withOverlays(rig), focused: focusedCount(rig) };
  });
});

// The five heroes that cost the most on one cap, plus the focus ring of the most expensive focused hero:
// the worst battle for that cap, which is not always the same five heroes.
function worstHeroes(cap, pick) {
  const five = [...heroes].sort((a, b) => cap.of(pick(b)) - cap.of(pick(a))).slice(0, BATTLE_HEROES);
  const focusExtra = Math.max(...heroes.map((h) => cap.of(h.focused) - cap.of(h.full)));
  return { five, focusExtra, total: five.reduce((sum, h) => sum + cap.of(pick(h)), 0) + focusExtra };
}

// Six minions of the boss's first minion kind, or none when the boss has no minions.
function minionsOf(id) {
  const [kind] = Object.values(BOSS_BY_ID[id].minions);
  if (!kind) return [];
  return Array.from({ length: BATTLE_MINIONS }, () => createEnemyModel({ kind: 'minion', def: kind }, id));
}

// The battle at its busiest start: boss and one hero show their focus ring, and the danger circle is on the ground.
// The scene holds the arena, boss, minions and danger circle; the heroes are added by their counts.
function battleOf(id) {
  const scene = buildArena(id);
  const arena = countTree(scene);
  const rigs = [createEnemyModel({ id, kind: 'boss' }, id), ...minionsOf(id)];
  rigs.forEach((rig) => scene.add(rig.root));
  rigs[0].focusRing.visible = true;
  const telegraph = createTelegraph(SCENE_RECIPES[id]);
  telegraph.group.visible = true;
  scene.add(telegraph.group);
  const sum = (pick) => rigs.reduce((total, rig) => total + pick(rig), 0);
  const base = countTree(scene);
  return {
    rigs,
    base,
    arena,
    markers: countTree(telegraph.group),
    modelMeshes: sum((rig) => modelOnly(rig).meshes),
    modelTriangles: sum((rig) => modelOnly(rig).triangles),
    overlayMeshes: sum((rig) => withOverlays(rig).meshes) - sum((rig) => modelOnly(rig).meshes),
  };
}

// Whole-battle count on one cap: the scene plus the worst five heroes.
function totalOn(name, battle) {
  const cap = CAPS[name];
  const full = worstHeroes(cap, (h) => h.full);
  const scene = name === 'drawCalls' ? battle.base.meshes + battle.base.shadowCasters : cap.of(battle.base);
  return scene + full.total;
}

describe('whole-battle budget', () => {
  it.each(BOSS_IDS)('%s: arena + boss + the heaviest five heroes + minions stays inside every battle cap', (id) => {
    const battle = battleOf(id);
    Object.entries(CAPS).forEach(([name, cap]) => {
      expect(totalOn(name, battle), `${id} ${name}`).toBeLessThanOrEqual(cap.limit);
    });
  });

  it('every boss with minions fills the battle with six of them, so the minion branch is counted', () => {
    const withMinions = BOSS_IDS.filter((id) => Object.keys(BOSS_BY_ID[id].minions).length > 0);
    expect(withMinions.length).toBeGreaterThan(0);
    withMinions.forEach((id) => expect(minionsOf(id)).toHaveLength(BATTLE_MINIONS));
    BOSS_IDS.filter((id) => !withMinions.includes(id)).forEach((id) => expect(minionsOf(id)).toHaveLength(0));
  });

  it('the heaviest five heroes are picked on each cap separately', () => {
    expect(heroes.length).toBeGreaterThan(BATTLE_HEROES);
    Object.values(CAPS).forEach((cap) => {
      const { five } = worstHeroes(cap, (h) => h.full);
      const rest = heroes.filter((h) => !five.includes(h));
      const lightest = Math.min(...five.map((h) => cap.of(h.full)));
      rest.forEach((h) => expect(cap.of(h.full)).toBeLessThanOrEqual(lightest));
    });
  });

  it.each(BOSS_IDS)('%s: the whole battle counts the unit rings and the danger circle that a unit count leaves out', (id) => {
    const battle = battleOf(id);
    const meshes = worstHeroes(CAPS.meshes, (h) => h.full);
    const heroOverlays = meshes.five.reduce((sum, h) => sum + h.full.meshes - h.model.meshes, 0) + meshes.focusExtra;
    const overlaysIn = battle.overlayMeshes + heroOverlays;
    expect(overlaysIn).toBe((battle.rigs.length + BATTLE_HEROES + FOCUSED_UNITS) * OVERLAY_MESHES_PER_RING);
    // Ring and fill, plus a backing each; a style with no disc backing (bright scenes) draws one mesh fewer.
    const { disc } = markerStyleFor(SCENE_RECIPES[id]);
    expect(battle.markers.meshes).toBe(disc > 0 ? 2 * OVERLAY_MESHES_PER_RING : 2 * OVERLAY_MESHES_PER_RING - 1);
    const heroModels = meshes.five.reduce((sum, h) => sum + h.model.meshes, 0);
    expect(totalOn('meshes', battle)).toBe(battle.arena.meshes + battle.modelMeshes + heroModels + overlaysIn + battle.markers.meshes);
    const heroTriangles = worstHeroes(CAPS.triangles, (h) => h.model).five.reduce((sum, h) => sum + h.model.triangles, 0);
    expect(totalOn('triangles', battle)).toBeGreaterThan(battle.arena.triangles + battle.modelTriangles + heroTriangles + battle.markers.triangles);
  });
});

describe('sample arena budget', () => {
  it.each(BOSS_IDS)('%s stays inside the arena budget', (id) => {
    const scene = new Scene();
    buildArenaEnvironment(scene, id);
    const { triangles, meshes, shadowCasters } = countTree(scene);
    expect(triangles).toBeLessThanOrEqual(MAX_TRIANGLES);
    expect(meshes).toBeLessThanOrEqual(MAX_MESHES);
    expect(shadowCasters).toBeLessThanOrEqual(MAX_CASTERS);
  });

  it.each(BOSS_IDS)('%s is built identically twice (no Math.random in props)', (id) => {
    const first = new Scene();
    const second = new Scene();
    buildArenaEnvironment(first, id);
    buildArenaEnvironment(second, id);
    expect(countTree(second)).toEqual(countTree(first));
  });

  it.each(BOSS_IDS)('%s is built identically twice, position and colour arrays included', (id) => {
    const first = contentOf(buildArena(id));
    clearGeometryCache();
    const second = contentOf(buildArena(id));
    expect(first.length).toBeGreaterThan(0);
    expect(second).toEqual(first);
  });

  it.each(BOSS_IDS)('%s returns every field the battle scene uses', (id) => {
    const env = buildArenaEnvironment(new Scene(), id);
    expect(env.root).toBeDefined();
    for (const name of ['pulseSpellLight', 'setThreat', 'update']) expect(typeof env[name]).toBe('function');
  });
});
