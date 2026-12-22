import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Group, Raycaster, Scene, Vector3 } from '../../src/ui/3d/vendor/three-slim.js';
import { BOSSES } from '../../src/data/bosses.js';
import { BOSS_LOOK } from '../../src/ui/3d/appearance.js';
import { buildArenaEnvironment } from '../../src/ui/3d/environments.js';
import { isSlimLight } from '../../src/ui/3d/props/lights.js';
import { PROP_BUILDERS } from '../../src/ui/3d/props/index.js';
import { WATER_Y } from '../../src/ui/3d/terrain/boardwalk.js';
import { createArenaGroundTexture } from '../../src/ui/3d/textures/ground.js';
import { SCENE_RECIPES } from '../../src/ui/3d/scene-recipes.js';
import { TERRAIN_KINDS, buildTerrain } from '../../src/ui/3d/terrain/index.js';
import { forestHeight } from '../../src/ui/3d/terrain/forest.js';
import { duneHeight } from '../../src/ui/3d/terrain/seabed.js';
import { countTree } from '../../src/ui/3d/budget.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const CLEAR = 7.5;
const LIGHT_CLEAR = 6.0;
const FLAT = 0.15;
const FRONT_Z = 6;
const FRONT_TOP = 1.2;
const CONVERTED = BOSSES.map((b) => b.id).filter((id) => BOSS_LOOK[id].terrain);
const SEABEDS = CONVERTED.filter((id) => BOSS_LOOK[id].terrain.kind === 'seabed');
const DECKS = CONVERTED.filter((id) => BOSS_LOOK[id].terrain.kind === 'boardwalk');
const LAKES = CONVERTED.filter((id) => BOSS_LOOK[id].terrain.kind === 'iceLake');
const VOIDS = CONVERTED.filter((id) => BOSS_LOOK[id].terrain.kind === 'voidRuin');
const LAVAS = CONVERTED.filter((id) => BOSS_LOOK[id].terrain.kind === 'lavaLake');
const FORESTS = CONVERTED.filter((id) => BOSS_LOOK[id].terrain.kind === 'forest');
const TERRACES = CONVERTED.filter((id) => BOSS_LOOK[id].terrain.kind === 'terrace');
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
  it('covers all seven chapters', () => {
    expect(CONVERTED).toHaveLength(BOSSES.length);
    expect(FORESTS).toEqual(['stone-golem', 'spore-king', 'goblin-chief']);
    expect(LAVAS).toEqual(['lava-colossus', 'flame-shaman', 'magma-dragon']);
    expect(VOIDS).toEqual(['abyss-gargoyle', 'abyss-assassin', 'void-mage']);
    expect(LAKES).toEqual(['frost-yeti', 'ice-lich', 'frost-wyrm']);
    expect(TERRACES).toEqual(['temple-warden', 'storm-hawk-knight', 'fallen-angel']);
    expect(DECKS).toEqual(['bog-crocodile', 'sticky-slime', 'plague-matron']);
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

  const partsOf = (id) => {
    const [root, anim] = [new Group(), newAnim()];
    buildTerrain(root, BOSS_LOOK[id].terrain, SCENE_RECIPES[id], anim);
    const part = (name) => root.children.find((node) => node.userData.part === name);
    return { root, anim, part };
  };

  it.each(SEABEDS)('%s: the ground sheet itself rises, faces up and is flat at its inner edge', (id) => {
    const { position, normal } = partsOf(id).part('dunes').geometry.attributes;
    const all = Array.from({ length: position.count }, (_, i) => i);
    const behind = all.filter((i) => position.getZ(i) < -9 && position.getZ(i) > -17);
    expect(Math.max(...behind.map((i) => position.getY(i)))).toBeGreaterThanOrEqual(1.5);
    expect(all.every((i) => normal.getY(i) > 0)).toBe(true);
    all.filter((i) => Math.hypot(position.getX(i), position.getZ(i)) < CLEAR + 0.01).forEach((i) => expect(position.getY(i)).toBeCloseTo(0, 6));
  });

  it.each(SEABEDS)('%s: the light web is faint, stays above the sand and drifts', (id) => {
    const { anim, part } = partsOf(id);
    const web = part('caustics');
    expect(web.material.opacity).toBeLessThanOrEqual(0.18);
    const { position } = web.geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      expect(position.getY(i)).toBeGreaterThan(duneHeight(BOSS_LOOK[id].terrain, position.getX(i), position.getZ(i)));
    }
    for (let i = 0; i < web.geometry.index.count; i += 3) {
      const [x, y, z] = ['getX', 'getY', 'getZ'].map((get) => [0, 1, 2].reduce((sum, k) => sum + position[get](web.geometry.index.getX(i + k)), 0) / 3);
      expect(y).toBeGreaterThan(duneHeight(BOSS_LOOK[id].terrain, x, z));
    }
    const at = (t) => { anim.tickers.forEach((tick) => tick(t)); return web.material.map.offset.x; };
    expect(at(1)).not.toBe(at(3));
  });

  it.each(LAKES)('%s: dark water lies in the cracks, and the floes stay low, outside the circle, and bob', (id) => {
    const { root, anim, part } = partsOf(id);
    const yOf = (node) => { const { position } = node.geometry.attributes; return Array.from({ length: position.count }, (_, i) => position.getY(i)); };
    expect(Math.max(...yOf(part('water')))).toBeLessThan(-0.15);
    expect(solidPoints(root, (n) => n === part('floes')).length).toBe(0);
    const { position } = part('floes').geometry.attributes;
    for (let i = 0; i < position.count; i += 1) expect(Math.hypot(position.getX(i), position.getZ(i))).toBeGreaterThan(CLEAR);
    const heights = [0, 0.8, 1.6, 2.4].map((t) => { anim.tickers.forEach((tick) => tick(t)); return part('floes').position.y; });
    expect(new Set(heights).size).toBeGreaterThan(2);
    heights.forEach((y) => expect(Math.abs(y)).toBeLessThanOrEqual(0.05));
  });

  it.each(LAKES)('%s: the snow banks rise behind the boss, stay low in front, and each boss has its own cliffs', (id) => {
    const { position } = partsOf(id).part('banks').geometry.attributes;
    const top = (keep) => Array.from({ length: position.count }, (_, i) => i).filter((i) => keep(position.getZ(i))).reduce((high, i) => Math.max(high, position.getY(i)), -1);
    expect(top((z) => z < -14)).toBeGreaterThan(1);
    expect(top((z) => z > FRONT_Z)).toBeLessThanOrEqual(FRONT_TOP);
    expect(new Set(LAKES.map((other) => JSON.stringify(BOSS_LOOK[other].terrain.cliffs))).size).toBe(3);
  });

  it.each(FORESTS)('%s: the forest floor is flat inside, climbs behind the boss and stays low in front', (id) => {
    const { terrain } = BOSS_LOOK[id];
    expect(forestHeight(terrain, 0, -8.5)).toBeCloseTo(0, 5);
    expect(forestHeight(terrain, -3, -18)).toBeGreaterThan(1);
    expect(Math.abs(forestHeight(terrain, -3, 14))).toBeLessThan(0.6);
    const { position, normal } = partsOf(id).part('ground').geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      expect(normal.getY(i)).toBeGreaterThan(0);
      if (Math.hypot(position.getX(i), position.getZ(i)) < CLEAR + 1) expect(position.getY(i)).toBeLessThan(0.01);
    }
  });

  it.each(FORESTS)('%s: the stream lies in its bed, flows, and the waterfall drops into it', (id) => {
    const { terrain } = BOSS_LOOK[id];
    const { anim, part } = partsOf(id);
    const { position } = part('water').geometry.attributes;
    const points = Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i));
    expect(Math.max(...points.map((p) => p.y))).toBeGreaterThan(2);
    const bank = (from, to) => Math.max(...[from, to].map((r) => forestHeight(terrain, Math.cos(terrain.stream[1] - 0.3) * r, Math.sin(terrain.stream[1] - 0.3) * r)));
    const near = points.filter((p) => Math.abs(Math.atan2(p.z, p.x) - (terrain.stream[1] - 0.3)) < 0.1);
    expect(near.length).toBeGreaterThan(0);
    near.forEach((p) => expect(p.y).toBeLessThan(bank(10.2, 13.6)));
    const at = (t) => { anim.tickers.forEach((tick) => tick(t)); return part('water').material.map.offset.y; };
    expect(at(1)).not.toBe(at(1.7));
  });

  // How a liquid's pattern moves along a value measured at its corners: over 0 when it runs towards higher values. A
  // texture offset that grows by d shifts the pattern towards lower v by d.
  function drift({ geometry, material }, tickers, pick, value) {
    const { position, uv } = geometry.attributes;
    const at = (i) => new Vector3().fromBufferAttribute(position, i);
    const chosen = Array.from({ length: position.count }, (_, i) => i).filter((i) => pick(at(i)));
    const mean = (list) => list.reduce((sum, n) => sum + n, 0) / list.length;
    const [vs, values] = [chosen.map((i) => uv.getY(i)), chosen.map((i) => value(at(i)))];
    const slope = mean(vs.map((v, k) => (v - mean(vs)) * (values[k] - mean(values))));
    const offset = (t) => { tickers.forEach((tick) => tick(t)); return material.map.offset.y; };
    const step = offset(1.01) - offset(1);
    return -Math.sign(step) * slope;
  }

  it.each(LAVAS)('%s: the lava runs down its falls, not up', (id) => {
    const { anim, part } = partsOf(id);
    expect(drift(part('falls'), anim.tickers, (p) => p.y > 0 && p.y < 2, (p) => p.y)).toBeLessThan(0);
  });

  it.each(FORESTS)('%s: the water runs down its fall and away from it along the stream', (id) => {
    const { terrain } = BOSS_LOOK[id];
    const { anim, part } = partsOf(id);
    const [ax, az] = [Math.cos(terrain.fall[0]), Math.sin(terrain.fall[0])];
    expect(drift(part('water'), anim.tickers, (p) => p.y > 0.2, (p) => p.y)).toBeLessThan(0);
    const away = (p) => Math.acos(Math.min(1, (p.x * ax + p.z * az) / Math.hypot(p.x, p.z)));
    expect(drift(part('water'), anim.tickers, (p) => Math.abs(p.y + 0.3) < 0.01, away)).toBeGreaterThan(0);
  });

  // Measured on the ground as it is built, not on forestHeight: the mesh is coarser than the function.
  const DOWN = new Vector3(0, -1, 0);
  const WATER = -0.3;
  function builtHeight(ground, r, heading) {
    ground.updateMatrixWorld(true);
    return new Raycaster(new Vector3(Math.cos(heading) * r, 20, Math.sin(heading) * r), DOWN).intersectObject(ground)[0].point.y;
  }

  it.each(FORESTS)('%s: open water fills the bed from its middle to both banks, right up to the foot of the fall', (id) => {
    const { terrain } = BOSS_LOOK[id];
    const ground = partsOf(id).part('ground');
    const [from, to] = terrain.stream;
    const heading = terrain.fall[0];
    const headings = [heading, ...Array.from({ length: 13 }, (_, i) => from + ((i + 1) / 14) * (to - from))];
    headings.forEach((a) => [11.4, 11.9, 12.35].forEach((r) => expect(builtHeight(ground, r, a), `r ${r} at ${a}`).toBeLessThan(WATER - 0.1)));
  });

  it.each(FORESTS)('%s: the edges of the stream are buried in its banks', (id) => {
    const { part } = partsOf(id);
    const [ground, { position }] = [part('ground'), part('water').geometry.attributes];
    const flat = Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i)).filter((p) => Math.abs(p.y - WATER) < 0.001);
    const rims = flat.filter((p) => Math.abs(Math.hypot(p.x, p.z) - 11.9) > 1.15);
    expect(rims.length).toBeGreaterThan(30);
    rims.forEach((p) => expect(builtHeight(ground, Math.hypot(p.x, p.z), Math.atan2(p.z, p.x)), `at ${p.x}, ${p.z}`).toBeGreaterThan(WATER - 0.12));
  });

  it.each(FORESTS)('%s: the stream is as wide as its waterfall where the water lands, and thins out at its far end', (id) => {
    const { terrain } = BOSS_LOOK[id];
    const { position } = partsOf(id).part('water').geometry.attributes;
    const flat = Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i)).filter((p) => Math.abs(p.y - WATER) < 0.001);
    const width = (heading) => {
      const across = flat.filter((p) => Math.abs(Math.sin((Math.atan2(p.z, p.x) - heading) / 2)) < 0.02).map((p) => Math.hypot(p.x, p.z));
      return Math.max(...across) - Math.min(...across);
    };
    const [from, to] = terrain.stream;
    expect(width(terrain.fall[0])).toBeGreaterThan(1.8);
    expect(width(terrain.fall[0] === from ? to : from)).toBeLessThan(0.6);
  });

  it.each(FORESTS)('%s: no mushroom, stump or crystal stands in the stream', (id) => {
    const { terrain, props } = BOSS_LOOK[id];
    const [middle, reach] = [(terrain.stream[0] + terrain.stream[1]) / 2, Math.abs(terrain.stream[1] - terrain.stream[0]) / 2];
    (typeof props === 'function' ? props() : props).flatMap(({ spots }) => spots).forEach(([x, z]) => {
      const turn = Math.atan2(z, x) - middle;
      if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < reach) expect(Math.abs(Math.hypot(x, z) - 11.9), `${x}, ${z}`).toBeGreaterThan(1.3);
    });
  });

  it('each clearing has its own trees', () => {
    expect(new Set(FORESTS.map((id) => JSON.stringify(BOSS_LOOK[id].terrain.trunks))).size).toBe(3);
  });

  it.each(LAVAS)('%s: the lava lies all round, below the floor, and creeps', (id) => {
    const { anim, part } = partsOf(id);
    const { position } = part('lava').geometry.attributes;
    const radii = Array.from({ length: position.count }, (_, i) => Math.hypot(position.getX(i), position.getZ(i)));
    for (let i = 0; i < position.count; i += 1) expect(position.getY(i)).toBeLessThan(-0.6);
    expect(Math.min(...radii)).toBeLessThan(9);
    expect(Math.max(...radii)).toBeGreaterThan(40);
    const at = (t) => { anim.tickers.forEach((tick) => tick(t)); return part('lava').rotation.y; };
    expect(at(1)).not.toBe(at(9));
  });

  it.each(LAVAS)('%s: the crust drifts below the floor, outside the circle', (id) => {
    const { root, anim, part } = partsOf(id);
    const turns = Array.from({ length: 10 }, (_, i) => {
      anim.tickers.forEach((tick) => tick(i * 3));
      expect(solidPoints(root, (n) => n === part('crust'))).toHaveLength(0);
      return part('crust').rotation.y;
    });
    expect(new Set(turns).size).toBeGreaterThan(5);
    const { position } = part('crust').geometry.attributes;
    for (let i = 0; i < position.count; i += 1) expect(Math.hypot(position.getX(i), position.getZ(i))).toBeGreaterThan(CLEAR);
  });

  it.each(LAVAS)('%s: lava falls pour from the cliffs into the lake', (id) => {
    const { root, anim, part } = partsOf(id);
    const heights = solidPoints(root, (n) => n === part('falls')).map((p) => p.y);
    expect(Math.max(...heights)).toBeGreaterThan(2);
    const { position } = part('falls').geometry.attributes;
    expect(Math.min(...Array.from({ length: position.count }, (_, i) => position.getY(i)))).toBeLessThan(-0.9);
    const at = (t) => { anim.tickers.forEach((tick) => tick(t)); return part('falls').material.map.offset.y; };
    expect(at(1)).not.toBe(at(1.7));
  });

  it('each lava lake has its own cliffs', () => {
    expect(new Set(LAVAS.map((id) => JSON.stringify(BOSS_LOOK[id].terrain.cliffs))).size).toBe(3);
  });

  it.each(VOIDS)('%s: the abyss lies far below the platform, and its stars twinkle', (id) => {
    const { anim, part } = partsOf(id);
    const { position } = part('abyss').geometry.attributes;
    for (let i = 0; i < position.count; i += 1) expect(position.getY(i)).toBeLessThan(-3);
    const glow = [0, 1, 2].map((t) => { anim.tickers.forEach((tick) => tick(t)); return part('stars').material.emissiveIntensity; });
    expect(new Set(glow).size).toBe(3);
  });

  it.each(VOIDS)('%s: pieces of the platform drift outside the circle and never rise above the floor', (id) => {
    const { root, anim, part } = partsOf(id);
    const heights = Array.from({ length: 12 }, (_, i) => {
      anim.tickers.forEach((tick) => tick(i * 0.9));
      expect(solidPoints(root, (n) => n === part('drift'))).toHaveLength(0);
      return part('drift').position.y;
    });
    expect(new Set(heights).size).toBeGreaterThan(6);
    const { position } = part('drift').geometry.attributes;
    for (let i = 0; i < position.count; i += 1) expect(Math.hypot(position.getX(i), position.getZ(i))).toBeGreaterThan(CLEAR);
  });

  it('each void platform has its own towers and bridges', () => {
    ['towers', 'bridges'].forEach((key) => expect(new Set(VOIDS.map((id) => JSON.stringify(BOSS_LOOK[id].terrain[key]))).size).toBe(3));
  });

  it.each(TERRACES)('%s: the clouds lie below the floor and drift', (id) => {
    const { anim, part } = partsOf(id);
    const { position } = part('clouds').geometry.attributes;
    for (let i = 0; i < position.count; i += 1) if (Math.hypot(position.getX(i), position.getZ(i)) < 12) expect(position.getY(i)).toBeLessThan(-0.4);
    const at = (t) => { anim.tickers.forEach((tick) => tick(t)); return part('clouds').rotation.y; };
    expect(at(1)).not.toBe(at(9));
  });

  it.each(TERRACES)('%s: the steps go down from the rim, and the railing leaves the front open', (id) => {
    const { part } = partsOf(id);
    const { position } = part('steps').geometry.attributes;
    const treads = [[8.5, 9.07], [9.08, 9.82], [9.83, 10.57], [10.58, 11.35]].map(([from, to]) => {
      const heights = Array.from({ length: position.count }, (_, i) => i).filter((i) => { const r = Math.hypot(position.getX(i), position.getZ(i)); return r > from && r < to && position.getY(i) < FLAT && position.getY(i) > -1.2; }).map((i) => position.getY(i));
      return Math.max(...heights);
    });
    treads.slice(1).forEach((y, i) => expect(y).toBeLessThan(treads[i] - 0.2));
    let railFront = 0;
    for (let i = 0; i < position.count; i += 1) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      if (z > 5 && y > 0.15) railFront += 1;
    }
    expect(railFront).toBe(0);
  });

  it('each terrace has its own columns', () => {
    expect(new Set(TERRACES.map((id) => JSON.stringify(BOSS_LOOK[id].terrain.columns))).size).toBe(3);
  });

  it.each(TERRACES)('%s: what stands past the steps reaches down into the cloud', (id) => {
    const scene = new Scene();
    buildArenaEnvironment(scene, id);
    for (const { kind, spots, lift = 0 } of BOSS_LOOK[id].props) {
      if (kind !== 'crystals' && kind !== 'banners' && kind !== 'lanterns') continue;
      for (const [x, z] of spots) if (Math.hypot(x, z) > 8.8) expect(lift, `${kind} at ${x},${z}`).toBeLessThanOrEqual(-1);
    }
  });

  it.each(DECKS)('%s: the water lies under the deck, reaches past it and flows', (id) => {
    const { anim, part } = partsOf(id);
    const { position, normal } = part('water').geometry.attributes;
    const all = Array.from({ length: position.count }, (_, i) => i);
    expect(all.every((i) => position.getY(i) < -0.2 && normal.getY(i) > 0.9)).toBe(true);
    const radii = all.map((i) => Math.hypot(position.getX(i), position.getZ(i)));
    expect(Math.min(...radii)).toBeLessThan(BOSS_LOOK[id].terrain.discRadius);
    expect(Math.max(...radii)).toBeGreaterThan(35);
    const at = (t) => { anim.tickers.forEach((tick) => tick(t)); return part('water').material.map.offset.x; };
    expect(at(1)).not.toBe(at(9));
  });

  it.each(DECKS)('%s: every solid prop stands in the water, none hovers over it', (id) => {
    for (const prop of BOSS_LOOK[id].props.filter(({ kind }) => kind !== 'bogFog')) {
      const root = new Group();
      PROP_BUILDERS[prop.kind](root, prop, newAnim(), SCENE_RECIPES[id]);
      root.updateMatrixWorld(true);
      let low = Infinity;
      const v = new Vector3();
      root.traverse((n) => {
        if (!n.isMesh) return;
        const pos = n.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 1) low = Math.min(low, v.fromBufferAttribute(pos, i).applyMatrix4(n.matrixWorld).y);
      });
      expect(low, prop.kind).toBeLessThan(WATER_Y + 0.05);
    }
  });

  it('the trapped jaguar lies clear of the posts and the great trees', () => {
    const { props, terrain } = BOSS_LOOK['plague-matron'];
    const [x, z] = props.find(({ kind }) => kind === 'trappedJaguar').spots[0];
    const root = new Group();
    PROP_BUILDERS.trappedJaguar(root, props.find(({ kind }) => kind === 'trappedJaguar'), newAnim(), SCENE_RECIPES['plague-matron']);
    root.updateMatrixWorld(true);
    const v = new Vector3();
    let nearest = Infinity;
    root.traverse((n) => {
      if (!n.isMesh) return;
      const pos = n.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 1) { v.fromBufferAttribute(pos, i).applyMatrix4(n.matrixWorld); nearest = Math.min(nearest, Math.hypot(v.x, v.z)); }
    });
    expect(nearest).toBeGreaterThan(9.2);
    terrain.trees.forEach(([tx, tz]) => expect(Math.hypot(tx - x, tz - z)).toBeGreaterThan(5));
  });

  it.each(DECKS)('%s: the plank ends carry on the painted planks and stay out of the fighting circle', (id) => {
    const { part } = partsOf(id);
    const { map, bumpMap } = part('planks').material;
    expect(map).toBe(createArenaGroundTexture(id));
    expect(bumpMap).toBeTruthy();
    const { position, uv } = part('planks').geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      expect(position.getY(i)).toBeLessThan(0); // under the disc, so no marker on it is covered
      expect(uv.getX(i)).toBeCloseTo(0.5 + position.getX(i) / 29, 4);
      expect(uv.getY(i)).toBeCloseTo(0.5 - position.getZ(i) / 29, 4);
    }
  });

  it('each deck has its own great trees', () => {
    expect(new Set(DECKS.map((id) => JSON.stringify(BOSS_LOOK[id].terrain.trees))).size).toBe(DECKS.length);
  });

  it.each(DECKS)('%s: only the deck is painted, so the water shows round it', (id) => {
    const scene = new Scene();
    buildArenaEnvironment(scene, id);
    let disc = null;
    scene.traverse((n) => { if (n.geometry?.type === 'CircleGeometry' && n.material.alphaMap) disc = n; });
    const { position, uv } = disc.geometry.attributes;
    const reach = Math.max(...Array.from({ length: position.count }, (_, i) => Math.hypot(position.getX(i), position.getY(i))));
    expect(reach).toBeCloseTo(BOSS_LOOK[id].terrain.discRadius, 4);
    expect(uv.getX(1) - 0.5).toBeCloseTo(position.getX(1) / 29, 4); // the painting keeps its scale
  });

  it.each([...SEABEDS, ...DECKS])('%s: bubbles rise outside the fighting circle', (id) => {
    const { anim, part } = partsOf(id);
    const { position } = part('bubbles').geometry.attributes;
    for (let i = 0; i < position.count; i += 1) expect(Math.hypot(position.getX(i), position.getZ(i))).toBeGreaterThan(CLEAR);
    const heights = (t) => { anim.tickers.forEach((tick) => tick(t)); return Array.from(position.array); };
    expect(heights(1)).not.toEqual(heights(1.5));
  });

  it('two bosses of one chapter never share a terrain row, and two chapters never share a kind', () => {
    const rows = CONVERTED.map((id) => JSON.stringify(BOSS_LOOK[id].terrain));
    expect(new Set(rows).size).toBe(rows.length);
    const kinds = new Map();
    CONVERTED.forEach((id) => kinds.set(BOSS_LOOK[id].terrain.kind, (kinds.get(BOSS_LOOK[id].terrain.kind) ?? new Set()).add(chapterOf(id))));
    kinds.forEach((chapters) => expect(chapters.size).toBe(1));
    expect(TERRAIN_KINDS).toEqual(expect.arrayContaining([...kinds.keys()]));
  });

  it('every boss has a terrain', () => {
    BOSSES.forEach(({ id }) => expect(BOSS_LOOK[id].terrain, id).toBeTruthy());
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
