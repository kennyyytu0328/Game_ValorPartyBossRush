import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Group, Vector3 } from '../../src/ui/3d/vendor/three-slim.js';
import { BOSS_LOOK, CHAPTER_LOOK } from '../../src/ui/3d/appearance.js';
import { LANDMARK_KINDS, PROP_BUILDERS } from '../../src/ui/3d/props/index.js';
import { SCENE_RECIPES } from '../../src/ui/3d/scene-recipes.js';
import { countTree } from '../../src/ui/3d/budget.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const CHAPTER_6 = ['coral-crab', 'abyss-siren', 'abyss-leviathan'];
const [MAX_MESHES, MAX_TRIANGLES, MAX_CASTERS] = [4, 4500, 2];
const MIN_HEIGHT = 2.5;
const BEHIND_BOSS = -7;
const landmarksOf = (props) => props.filter((prop) => LANDMARK_KINDS.includes(prop.kind));

beforeAll(stubCanvas);
afterAll(unstubCanvas);

function build(kind, params, recipe = SCENE_RECIPES['coral-crab']) {
  const root = new Group();
  PROP_BUILDERS[kind](root, params, { crystals: [], flames: [], floaters: [], tickers: [] }, recipe);
  root.updateMatrixWorld(true);
  return root;
}

function boundsOf(root) {
  const [min, max] = [new Vector3(Infinity, Infinity, Infinity), new Vector3(-Infinity, -Infinity, -Infinity)];
  root.traverse((node) => {
    const pos = node.geometry?.attributes.position;
    for (let i = 0; i < (pos?.count ?? 0); i += 1) {
      const p = new Vector3().fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
      min.min(p);
      max.max(p);
    }
  });
  return { min, max };
}

describe('landmarks', () => {
  it('lists the three of chapter 6', () => {
    expect(LANDMARK_KINDS).toEqual(expect.arrayContaining(['shipwreck', 'shellThrone', 'whaleRibs']));
  });

  it.each(LANDMARK_KINDS)('%s stays inside its budget', (kind) => {
    const { meshes, triangles, shadowCasters } = countTree(build(kind, { spots: [[0, -10, 1, 0]] }));
    expect(meshes).toBeGreaterThan(0);
    expect(meshes).toBeLessThanOrEqual(MAX_MESHES);
    expect(triangles).toBeLessThanOrEqual(MAX_TRIANGLES);
    expect(shadowCasters).toBeLessThanOrEqual(MAX_CASTERS);
  });

  it.each(LANDMARK_KINDS)('%s refuses to build without a recipe', (kind) => {
    expect(() => PROP_BUILDERS[kind](new Group(), { spots: [[0, -10, 1, 0]] }, {}, undefined)).toThrow();
  });

  it.each(LANDMARK_KINDS)('%s follows its spot, scale and lift', (kind) => {
    const small = boundsOf(build(kind, { spots: [[0, 0, 1, 0]] }));
    const big = boundsOf(build(kind, { spots: [[5, -20, 2, 0, 1]] }));
    expect(big.max.y).toBeCloseTo(small.max.y * 2 + 1, 4);
    expect(big.min.x).toBeCloseTo(small.min.x * 2 + 5, 4);
    expect(big.min.z).toBeCloseTo(small.min.z * 2 - 20, 4);
  });

  it('each chapter 6 boss has exactly one, and no two share a kind', () => {
    const kinds = CHAPTER_6.map((id) => landmarksOf(BOSS_LOOK[id].props).map((prop) => prop.kind));
    kinds.forEach((list) => expect(list).toHaveLength(1));
    expect(new Set(kinds.flat()).size).toBe(CHAPTER_6.length);
  });

  it.each(CHAPTER_6)('%s: it stands behind the boss and is tall enough to show', (id) => {
    const [landmark] = landmarksOf(BOSS_LOOK[id].props);
    expect(landmark.spots[0][1]).toBeLessThan(BEHIND_BOSS);
    expect(boundsOf(build(landmark.kind, landmark, SCENE_RECIPES[id])).max.y).toBeGreaterThan(MIN_HEIGHT);
  });

  it('the chapter 6 map shows landmarks instead of ruins and rocks', () => {
    const { props } = CHAPTER_LOOK[6].map;
    expect(landmarksOf(props).length).toBeGreaterThan(0);
    expect(props.filter(({ kind }) => kind === 'ruins' || kind === 'rocks')).toEqual([]);
  });
});
