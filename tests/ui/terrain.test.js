import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Group, Scene, Vector3 } from '../../src/ui/3d/vendor/three-slim.js';
import { BOSSES } from '../../src/data/bosses.js';
import { BOSS_LOOK } from '../../src/ui/3d/appearance.js';
import { buildArenaEnvironment } from '../../src/ui/3d/environments.js';
import { isSlimLight } from '../../src/ui/3d/props/lights.js';
import { SCENE_RECIPES } from '../../src/ui/3d/scene-recipes.js';
import { TERRAIN_KINDS, buildTerrain } from '../../src/ui/3d/terrain/index.js';
import { countTree } from '../../src/ui/3d/budget.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const CLEAR = 7.5;
const LIGHT_CLEAR = 6.0;
const FLAT = 0.15;
const FRONT_Z = 6;
const FRONT_TOP = 1.2;
const CONVERTED = BOSSES.map((b) => b.id).filter((id) => BOSS_LOOK[id].terrain);
const chapterOf = (id) => BOSSES.find((b) => b.id === id).chapter;
const newAnim = () => ({ crystals: [], flames: [], floaters: [], tickers: [] });

beforeAll(stubCanvas);
afterAll(unstubCanvas);

// World-space points of every solid mesh vertex that rises above the floor. Light layers (no depth write) are not solid.
function solidPoints(root, keep) {
  root.updateMatrixWorld(true);
  const points = [];
  root.traverse((node) => {
    if (!node.isMesh || node.material.depthWrite === false || !keep(node)) return;
    const pos = node.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const p = new Vector3().fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
      if (p.y > FLAT) points.push(p);
    }
  });
  return points;
}

const arenaPoints = (id, keep) => {
  const scene = new Scene();
  buildArenaEnvironment(scene, id);
  return solidPoints(scene, keep);
};
const nearest = (points) => points.reduce((low, p) => Math.min(low, Math.hypot(p.x, p.z)), Infinity);

describe('arenas with a terrain of their own', () => {
  it('covers chapter 6', () => {
    expect(CONVERTED).toEqual(expect.arrayContaining(['coral-crab', 'abyss-siren', 'abyss-leviathan']));
  });

  it.each(CONVERTED)('%s keeps the fighting circle clear of everything but slim lights', (id) => {
    const points = arenaPoints(id, (n) => !isSlimLight(n));
    expect(points.length).toBeGreaterThan(0);
    expect(nearest(points)).toBeGreaterThanOrEqual(CLEAR);
  });

  it.each(CONVERTED)('%s keeps slim lights at 6.0 or more', (id) => {
    expect(nearest(arenaPoints(id, isSlimLight))).toBeGreaterThanOrEqual(LIGHT_CLEAR);
  });

  it.each(CONVERTED)('%s keeps the front low, so nothing hides the party', (id) => {
    const tall = arenaPoints(id, () => true).filter((p) => p.z > FRONT_Z).reduce((top, p) => Math.max(top, p.y), 0);
    expect(tall).toBeLessThanOrEqual(FRONT_TOP);
  });

  it.each(CONVERTED)('%s: the terrain itself rises behind the boss', (id) => {
    const root = new Group();
    buildTerrain(root, BOSS_LOOK[id].terrain, SCENE_RECIPES[id], newAnim());
    const near = solidPoints(root, () => true).filter((p) => p.z < -9 && p.z > -17);
    expect(near.reduce((top, p) => Math.max(top, p.y), 0)).toBeGreaterThanOrEqual(1.5);
    const { meshes, triangles } = countTree(root);
    expect(meshes).toBeLessThanOrEqual(8);
    expect(triangles).toBeLessThanOrEqual(9000);
  });

  it('two bosses of one chapter never share a terrain row, and two chapters never share a kind', () => {
    const rows = CONVERTED.map((id) => JSON.stringify(BOSS_LOOK[id].terrain));
    expect(new Set(rows).size).toBe(rows.length);
    const kinds = new Map();
    CONVERTED.forEach((id) => kinds.set(BOSS_LOOK[id].terrain.kind, (kinds.get(BOSS_LOOK[id].terrain.kind) ?? new Set()).add(chapterOf(id))));
    kinds.forEach((chapters) => expect(chapters.size).toBe(1));
    expect(TERRAIN_KINDS).toEqual(expect.arrayContaining([...kinds.keys()]));
  });

  it('a boss has either a terrain or a liquid', () => {
    BOSSES.forEach(({ id }) => {
      const { terrain, liquid } = BOSS_LOOK[id];
      expect(Boolean(terrain), id).toBe(liquid === null);
    });
  });

  it('an unknown terrain kind throws', () => {
    expect(() => buildTerrain(new Group(), { kind: 'nope' }, SCENE_RECIPES['coral-crab'], newAnim())).toThrow('missing appearance: terrain nope');
  });

  it('the leviathan arena animates and turns red in phase 2 without a liquid', () => {
    const scene = new Scene();
    const env = buildArenaEnvironment(scene, 'abyss-leviathan');
    env.update(0.016, 1);
    env.setPhase(2);
    env.update(0.016, 1.016);
    let sun;
    scene.traverse((n) => { if (n.isDirectionalLight) sun = n; });
    expect(sun.color.getHex()).toBe(SCENE_RECIPES['abyss-leviathan'].phase2.key.color);
  });
});
