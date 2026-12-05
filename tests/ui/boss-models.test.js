import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

// Later boss tasks append their ids here.
const REBUILT = ['stone-golem', 'void-mage'];

const BUDGET = { triangles: 12000, meshes: 45, shadowCasters: 15 };
const TRIANGLE_FLOOR = 2500;
const MIN_FLASH_PARTS = 4;
const BOSSES_DIR = new URL('../../src/ui/3d/bosses/', import.meta.url);

let createEnemyModel;
let countTree;

beforeAll(async () => {
  stubCanvas();
  ({ createEnemyModel } = await import('../../src/ui/3d/models.js'));
  ({ countTree } = await import('../../src/ui/3d/budget.js'));
});

afterAll(() => { unstubCanvas(); });

const build = (id) => createEnemyModel({ id, kind: 'boss' }, id);

function meshes(rig) {
  const list = [];
  rig.root.traverse((n) => { if (n.isMesh) list.push(n); });
  return list;
}

function vertexTotal(rig) {
  return meshes(rig).reduce((sum, mesh) => sum + mesh.geometry.attributes.position.count, 0);
}

function materialSet(rig) {
  const set = new Set();
  rig.root.traverse((n) => { if (n.material) set.add(n.material); });
  return set;
}

describe('rebuilt boss models', () => {
  it.each(REBUILT)('%s: stays inside the budget and is more than a few primitives', (id) => {
    const counts = countTree(build(id).root);
    expect(counts.triangles).toBeLessThanOrEqual(BUDGET.triangles);
    expect(counts.meshes).toBeLessThanOrEqual(BUDGET.meshes);
    expect(counts.shadowCasters).toBeLessThanOrEqual(BUDGET.shadowCasters);
    expect(counts.triangles).toBeGreaterThanOrEqual(TRIANGLE_FLOOR);
  });

  it.each(REBUILT)('%s: honours the rig contract', (id) => {
    const rig = build(id);
    for (const arm of [rig.leftArm, rig.rightArm]) {
      expect(arm.isGroup).toBe(true);
      expect(arm.parent).toBe(rig.body);
    }
    expect(rig.headHeight).toBeGreaterThan(0);
    expect(rig.flashMeshes.length).toBeGreaterThanOrEqual(MIN_FLASH_PARTS);
  });

  it.each(REBUILT)('%s: two builds match and share no material', (id) => {
    const a = build(id);
    const b = build(id);
    // The first mesh's raw positions are compared in full; the rig-wide vertex total covers the rest.
    const [firstA] = meshes(a);
    const [firstB] = meshes(b);
    expect(meshes(a)).toHaveLength(meshes(b).length);
    expect(vertexTotal(a)).toBe(vertexTotal(b));
    expect(firstA.geometry.attributes.position.count).toBe(firstB.geometry.attributes.position.count);
    expect(Array.from(firstA.geometry.attributes.position.array)).toEqual(Array.from(firstB.geometry.attributes.position.array));
    const shared = [...materialSet(a)].filter((m) => materialSet(b).has(m));
    expect(shared).toHaveLength(0);
  });

  it.each(REBUILT)('%s: reports a positive radius and head height', async (id) => {
    const { ENEMY_BUILDERS } = await import('../../src/ui/3d/bosses/index.js');
    const { Group } = await import('../../src/ui/3d/vendor/three-slim.js');
    const built = ENEMY_BUILDERS[id](new Group(), [], []);
    expect(built.radius).toBeGreaterThan(0);
    expect(built.headHeight).toBeGreaterThan(0);
  });
});

// Snapshot of every descendant's position and rotation, to tell whether idle moved anything.
function poseOf(rig) {
  const pose = [];
  rig.root.traverse((n) => pose.push([n.position.x, n.position.y, n.position.z, n.rotation.x, n.rotation.y, n.rotation.z]));
  return pose;
}

describe('idle hook', () => {
  it('void-mage: exposes idle and idle moves something', () => {
    const rig = build('void-mage');
    expect(typeof rig.idle).toBe('function');
    rig.idle(0);
    const first = poseOf(rig);
    rig.idle(1.5);
    expect(poseOf(rig)).not.toEqual(first);
  });

  it('void-mage: idle leaves what the battle loop owns alone', () => {
    const rig = build('void-mage');
    const owned = () => [rig.body.position.y, rig.body.rotation.x, rig.leftArm.rotation.x, rig.rightArm.rotation.x, ...rig.orbitals.map((o) => o.position.y)];
    const before = owned();
    rig.idle(2.2);
    expect(owned()).toEqual(before);
  });

  it('a boss without an idle hook gets null', () => {
    expect(build('stone-golem').idle).toBeNull();
  });
});

describe('boss builder sources', () => {
  it('never call Math.random', () => {
    const files = readdirSync(BOSSES_DIR).filter((f) => f.endsWith('.js'));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      expect(readFileSync(new URL(f, BOSSES_DIR), 'utf8'), f).not.toContain('Math.random');
    }
  });
});
