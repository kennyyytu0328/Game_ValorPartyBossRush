import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Group, Vector3 } from '../../src/ui/3d/vendor/three-slim.js';
import { BOSS_LOOK, CHAPTER_LOOK } from '../../src/ui/3d/appearance.js';
import { LANDMARK_KINDS, PROP_BUILDERS } from '../../src/ui/3d/props/index.js';
import { SCENE_RECIPES } from '../../src/ui/3d/scene-recipes.js';
import { duneHeight } from '../../src/ui/3d/terrain/seabed.js';
import { countTree } from '../../src/ui/3d/budget.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const CHAPTER_6 = ['coral-crab', 'abyss-siren', 'abyss-leviathan'];
const CHAPTER_7 = ['bog-crocodile', 'sticky-slime', 'plague-matron'];
const CHAPTER_5 = ['temple-warden', 'storm-hawk-knight', 'fallen-angel'];
const CHAPTER_3 = ['frost-yeti', 'ice-lich', 'frost-wyrm'];
const CHAPTER_1 = ['stone-golem', 'spore-king', 'goblin-chief'];
const CHAPTER_2 = ['lava-colossus', 'flame-shaman', 'magma-dragon'];
const CHAPTER_4 = ['abyss-gargoyle', 'abyss-assassin', 'void-mage'];
const CONVERTED = [...CHAPTER_1, ...CHAPTER_2, ...CHAPTER_3, ...CHAPTER_4, ...CHAPTER_5, ...CHAPTER_6, ...CHAPTER_7];
const [MAX_MESHES, MAX_TRIANGLES, MAX_CASTERS] = [4, 4500, 2];
const MIN_HEIGHT = 2.5;
const BEHIND_BOSS = -7;
const PEDESTALS_X = [-6.2, 0, 6.2];
const PEDESTAL_CLEAR = 3.6;
const FRAME_TOP = 5.3; // top edge of a 16:9 battle picture at the throne's depth
const landmarksOf = (props) => props.filter((prop) => LANDMARK_KINDS.includes(prop.kind));

beforeAll(stubCanvas);
afterAll(unstubCanvas);

function build(kind, params, recipe = SCENE_RECIPES['coral-crab']) {
  const root = new Group();
  PROP_BUILDERS[kind](root, params, { crystals: [], flames: [], floaters: [], tickers: [] }, recipe);
  root.updateMatrixWorld(true);
  return root;
}

function pointsOf(mesh) {
  const points = [];
  mesh.traverse((node) => {
    const pos = node.geometry?.attributes.position;
    for (let i = 0; i < (pos?.count ?? 0); i += 1) points.push(new Vector3().fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld));
  });
  return points;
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

  it('each boss has exactly one, and no two share a kind', () => {
    const kinds = CONVERTED.map((id) => landmarksOf(BOSS_LOOK[id].props).map((prop) => prop.kind));
    kinds.forEach((list) => expect(list).toHaveLength(1));
    expect(new Set(kinds.flat()).size).toBe(CONVERTED.length);
  });

  it.each(CONVERTED)('%s: it stands behind the boss and is tall enough to show', (id) => {
    const [landmark] = landmarksOf(BOSS_LOOK[id].props);
    expect(landmark.spots[0][1]).toBeLessThan(BEHIND_BOSS);
    expect(boundsOf(build(landmark.kind, landmark, SCENE_RECIPES[id])).max.y).toBeGreaterThan(MIN_HEIGHT);
  });

  it('the leviathan skull and trench show above the dunes', () => {
    const id = 'abyss-leviathan';
    const [landmark] = landmarksOf(BOSS_LOOK[id].props);
    const root = build(landmark.kind, landmark, SCENE_RECIPES[id]);
    const share = (points) => points.filter((p) => p.y > duneHeight(BOSS_LOOK[id].terrain, p.x, p.z)).length / points.length;
    expect(share(pointsOf(root.children[1]))).toBeGreaterThan(0.5);
    // The dark itself, not only its rocks: the disc is the last-merged flat fan, found by its even radius round the middle.
    const [x, z, , turn] = landmark.spots[0];
    const middle = new Vector3(0, 0, -6 * 1.35 - 1.6).applyAxisAngle(new Vector3(0, 1, 0), turn).add(new Vector3(x, 0, z));
    const centre = pointsOf(root.children[1]).filter((p) => Math.hypot(p.x - middle.x, p.z - middle.z) < 0.05);
    expect(centre.length).toBeGreaterThan(0);
    expect(share(centre)).toBe(1);
    const skull = pointsOf(root.children[0]).filter((p) => p.x < -4.8 && p.z > -10);
    expect(share(skull)).toBeGreaterThan(0.4); // half in the sand on purpose
  });

  it('the flat map shows the skeleton half in the ground and no trench hanging over it', () => {
    const { props, recipe } = CHAPTER_LOOK[6].map;
    const ribs = props.find((prop) => prop.kind === 'whaleRibs');
    const root = build(ribs.kind, ribs, SCENE_RECIPES[recipe]);
    expect(root.children).toHaveLength(1);
    const skull = pointsOf(root.children[0]).filter((p) => p.x < -2.6 && p.z > -10.5);
    expect(skull.length).toBeGreaterThan(50);
    expect(skull.filter((p) => p.y < 0).length / skull.length).toBeGreaterThan(0.2);
  });

  it.each([1, 2, 3, 4, 5, 6, 7])('chapter %i: no map landmark reaches into a pedestal', (chapter) => {
    const { props, recipe } = CHAPTER_LOOK[chapter].map;
    const points = landmarksOf(props).flatMap((prop) => pointsOf(build(prop.kind, prop, SCENE_RECIPES[recipe])));
    PEDESTALS_X.forEach((x) => expect(Math.min(...points.map((p) => Math.hypot(p.x - x, p.z)))).toBeGreaterThanOrEqual(PEDESTAL_CLEAR));
  });

  // Share of a landmark's points above the floor that the battle camera sees: under the HP bar's band and not behind the
  // boss (a box as wide and tall as a boss).
  const CAMERA = { from: new Vector3(0, 12.2, 16.8), at: new Vector3(0, 0.65, 0.25), fov: 42, aspect: 16 / 9 };
  const HUD_BAND = 0.72; // in half pictures from the middle
  const BOSS_BOX = { z: -4.2, half: 1.7, top: 4.3 };
  const MIN_SEEN = 0.2; // the least of the landmarks the user has approved

  function seenShare(points) {
    const forward = CAMERA.at.clone().sub(CAMERA.from).normalize();
    const right = new Vector3().crossVectors(forward, new Vector3(0, 1, 0)).normalize();
    const up = new Vector3().crossVectors(right, forward);
    const half = Math.tan((CAMERA.fov * Math.PI) / 360);
    const seen = points.filter((p) => {
      const ray = p.clone().sub(CAMERA.from);
      const depth = ray.dot(forward) * half;
      const [x, y] = [ray.dot(right) / depth / CAMERA.aspect, ray.dot(up) / depth];
      const atBoss = CAMERA.from.clone().addScaledVector(ray, (BOSS_BOX.z - CAMERA.from.z) / ray.z);
      return Math.abs(x) < 1 && y > -1 && y < HUD_BAND && !(Math.abs(atBoss.x) < BOSS_BOX.half && atBoss.y < BOSS_BOX.top);
    });
    return seen.length / points.length;
  }

  it.each(CONVERTED)('%s: the landmark shows beside the boss and under the HP bar', (id) => {
    const [row] = landmarksOf(BOSS_LOOK[id].props);
    const share = seenShare(pointsOf(build(row.kind, row, SCENE_RECIPES[id])).filter((p) => p.y > 0));
    expect(share).toBeGreaterThanOrEqual(MIN_SEEN);
  });

  it('the top of the shell throne stays inside the battle picture', () => {
    const [throne] = landmarksOf(BOSS_LOOK['abyss-siren'].props);
    expect(boundsOf(build(throne.kind, throne, SCENE_RECIPES['abyss-siren'])).max.y).toBeLessThanOrEqual(FRAME_TOP);
  });

  it.each(CHAPTER_4)('%s: the landmark stands on an island that hangs over the abyss', (id) => {
    const [row] = landmarksOf(BOSS_LOOK[id].props);
    expect(boundsOf(build(row.kind, row, SCENE_RECIPES[id])).min.y).toBeLessThan(-1.5);
  });

  it('the light of the void portal pulses', () => {
    const anim = { crystals: [], flames: [], floaters: [], tickers: [] };
    const root = new Group();
    PROP_BUILDERS.voidPortal(root, { spots: [[0, -10, 1, 0]] }, anim, SCENE_RECIPES['void-mage']);
    const glow = (t) => { anim.tickers.forEach((tick) => tick(t)); return root.children.map((mesh) => mesh.material.emissiveIntensity); };
    expect(glow(0)).not.toEqual(glow(1));
  });

  it('the harp strings shimmer', () => {
    const [root, anim] = [new Group(), { crystals: [], flames: [], floaters: [], tickers: [] }];
    PROP_BUILDERS.shellThrone(root, { spots: [[0, -10, 1, 0]] }, anim, SCENE_RECIPES['abyss-siren']);
    const glow = (t) => { anim.tickers.forEach((tick) => tick(t)); return root.children.map((mesh) => mesh.material.emissiveIntensity); };
    expect(glow(0)).not.toEqual(glow(1));
  });

  it('the chapter 6 map shows landmarks instead of ruins and rocks', () => {
    const { props } = CHAPTER_LOOK[6].map;
    expect(landmarksOf(props).length).toBeGreaterThan(0);
    expect(props.filter(({ kind }) => kind === 'ruins' || kind === 'rocks')).toEqual([]);
  });
});
