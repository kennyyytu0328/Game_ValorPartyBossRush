import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';
import { BOSSES } from '../../src/data/bosses.js';
import { HEROES } from '../../src/data/heroes.js';
import { DoubleSide, Raycaster, Vector3 } from '../../src/ui/3d/vendor/three-slim.js';
import { HERO_STYLE } from '../../src/ui/3d/hero-styles.js';

// Every boss and every minion a boss summons is rebuilt with the kit.
const REBUILT = BOSSES.map((boss) => boss.id);
// Each minion is built through its owning boss's minion table.
const REBUILT_MINIONS = [...new Set(BOSSES.flatMap((boss) => Object.keys(boss.minions)))];

const BUDGET = { triangles: 12000, meshes: 45, shadowCasters: 15 };
const TRIANGLE_FLOOR = 2500;
const MINION_BUDGET = { triangles: 1500, meshes: 8, shadowCasters: 2 };
// A third of the boss floor: the old goblin was 636 triangles of capsules and cones, a rebuilt one has ears, eyes, tusks and a collar.
const MINION_TRIANGLE_FLOOR = 800;
// Tops measured before the chapter 1 rebuild (what the top bar was cleared for); the new models stay at or under them.
const CH1_OLD_TOP = { 'spore-king': 3.275, 'goblin-chief': 3.566 };
// Tops measured before the chapter 2 rebuild (what the top bar was cleared for); the new models stay at or under them.
const CH2_OLD_TOP = { 'lava-colossus': 3.51, 'flame-shaman': 3.78, 'magma-dragon': 4.601 };
// Tops measured before the chapter 3 rebuild (what the top bar was cleared for); the new models stay at or under them.
const CH3_OLD_TOP = { 'frost-yeti': 3.56, 'ice-lich': 3.935, 'frost-wyrm': 4.642 };
// Tops measured before the chapter 4 rebuild (what the top bar was cleared for); the new models stay at or under them.
const CH4_OLD_TOP = { 'abyss-gargoyle': 4.324, 'abyss-assassin': 3.675 };
const MIN_FLASH_PARTS = 4;
const MIN_SOURCE_FILES = 50;
// Void Mage top (collar tips, staff star) measured before the 13B shrink, and the shrink the gate asked for.
const MAGE_OLD_TOP = 5.2914;
const SCALE_TOLERANCE = 0.01;
const HEAD_TOLERANCE = 0.15;
const MODEL_SCALE_FLOOR = 0.8;
const IDLE_TIMES = [0, 0.7, 1.5, 2.9];
const ORBIT_SWEEP_SECONDS = 6;
const ORBIT_SWEEP_STEP = 0.1;
const SRC_3D = new URL('../../src/ui/3d/', import.meta.url);
// Files under src/ui/3d allowed to call Math.random, each with the reason. Everything else must be deterministic.
const RANDOM_ALLOWED = Object.freeze({
  'battle-scene.js': 'the idle phase of each unit at runtime (addUnitRig) and screen shake, never part of a built model',
  'vfx.js': 'transient particles and bursts at runtime',
  'showcase/common.js': 'makeParticles places showcase particles at build time; showcase screens only, never a battle arena or model',
  'vendor/three-slim.js': 'vendored three.js (uuid generation)',
});
let createEnemyModel;
let createHeroModel;
let channelsOf;
let countTree;
let Vector3;
let modelParts;
let stepUnit;
let MODEL_SCALE;

beforeAll(async () => {
  stubCanvas();
  ({ createEnemyModel, createHeroModel } = await import('../../src/ui/3d/models.js'));
  ({ countTree } = await import('../../src/ui/3d/budget.js'));
  ({ channelsOf } = await import('../../src/ui/3d/palette.js'));
  ({ Vector3 } = await import('../../src/ui/3d/vendor/three-slim.js'));
  ({ MODEL_SCALE } = await import('../../src/ui/3d/bosses/void-mage-parts.js'));
  modelParts = await import('../../src/ui/3d/model-parts.js');
  ({ stepUnit } = await import('../../src/ui/3d/unit-step.js'));
});

afterAll(() => { unstubCanvas(); });

const build = (id) => createEnemyModel({ id, kind: 'boss' }, id);

function buildMinion(id) {
  const boss = BOSSES.find((b) => b.minions[id]);
  return createEnemyModel({ kind: 'minion', def: boss.minions[id] }, boss.id);
}

// World positions of every vertex under a node; call updateMatrixWorld on the root first.
function pointsUnder(node) {
  const points = [];
  node.traverse((n) => {
    const pos = n.isMesh ? n.geometry.attributes.position : null;
    for (let i = 0; i < (pos?.count ?? 0); i += 1) points.push(new Vector3().fromBufferAttribute(pos, i).applyMatrix4(n.matrixWorld));
  });
  return points;
}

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
    const counts = countTree(build(id).root, { excludeOverlays: true });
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

function glowSprites(rig) {
  const list = [];
  rig.root.traverse((n) => { if (n.userData.isGlow) list.push(n); });
  return list;
}

function emissiveMaterials(rig) {
  return [...materialSet(rig)].filter((m) => m.emissive);
}

describe('death look darkens every glow', () => {
  it.each(REBUILT)('%s: glow sprites hidden, emissive 0, stays dark through clearFlash, restore is exact', (id) => {
    const rig = build(id);
    const before = emissiveMaterials(rig).map((m) => [m, m.emissiveIntensity]);
    const visibleBefore = glowSprites(rig).map((n) => [n, n.visible]);
    expect(glowSprites(rig).length).toBeGreaterThan(0);
    expect(before.some(([, v]) => v > 0)).toBe(true);

    modelParts.applyDeathLook(rig);
    for (const n of glowSprites(rig)) expect(n.visible).toBe(false);
    for (const m of emissiveMaterials(rig)) expect(m.emissiveIntensity).toBe(0);

    modelParts.clearFlash(rig.flashMeshes);
    modelParts.flashRig(rig.flashMeshes, 0.85);
    for (const m of emissiveMaterials(rig)) expect(m.emissiveIntensity).toBe(0);

    modelParts.restoreDeathLook(rig);
    for (const [m, v] of before) expect(m.emissiveIntensity).toBe(v);
    for (const [n, v] of visibleBefore) expect(n.visible).toBe(v);
  });

  it('applying twice before restore still restores a hideOnDeath glow sprite to visible', () => {
    const rig = build('void-mage');
    const sprite = glowSprites(rig).find((n) => n.userData.hideOnDeath);
    expect(sprite).toBeDefined();
    modelParts.applyDeathLook(rig);
    modelParts.applyDeathLook(rig);
    modelParts.restoreDeathLook(rig);
    expect(sprite.visible).toBe(true);
  });

  it.each(REBUILT)('%s: glowOff false leaves the glow alone (heroes keep theirs)', (id) => {
    const rig = build(id);
    const before = emissiveMaterials(rig).map((m) => [m, m.emissiveIntensity]);
    modelParts.applyDeathLook(rig, { glowOff: false });
    for (const [m, v] of before) expect(m.emissiveIntensity).toBe(v);
    for (const n of glowSprites(rig).filter((s) => !s.userData.hideOnDeath)) expect(n.visible).toBe(true);
    modelParts.restoreDeathLook(rig);
    for (const [m, v] of before) expect(m.emissiveIntensity).toBe(v);
  });
});

function meshTop(rig) {
  rig.root.updateMatrixWorld(true);
  const v = new Vector3();
  let top = -Infinity;
  rig.body.traverse((n) => {
    if (!n.isMesh || rig.orbitals.includes(n)) return;
    const p = n.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 1) top = Math.max(top, v.fromBufferAttribute(p, i).applyMatrix4(n.matrixWorld).y);
  });
  return top;
}

describe('void mage size', () => {
  it('keeps a visible hit flash on its painted robe', () => {
    const rig = build('void-mage');
    const robe = rig.flashMeshes.find((m) => m.material.map?.userData.baseColor !== undefined);
    expect(robe).toBeDefined();
    modelParts.flashRig([robe], 0.85, { damped: true });
    expect(robe.material.emissiveIntensity).toBeGreaterThanOrEqual(0.7);
  });

  it('is shrunk by the gate factor and headHeight follows the measured top', () => {
    const rig = build('void-mage');
    const top = meshTop(rig);
    expect(MODEL_SCALE).toBeLessThan(1);
    expect(MODEL_SCALE).toBeGreaterThanOrEqual(MODEL_SCALE_FLOOR);
    expect(top).toBeLessThanOrEqual(MAGE_OLD_TOP * MODEL_SCALE + SCALE_TOLERANCE);
    expect(top).toBeGreaterThanOrEqual(MAGE_OLD_TOP * MODEL_SCALE - SCALE_TOLERANCE);
    expect(Math.abs(rig.headHeight - top)).toBeLessThanOrEqual(HEAD_TOLERANCE);
  });
});

describe('chapter 1 boss size', () => {
  it.each(Object.entries(CH1_OLD_TOP))('%s: is no taller than before the rebuild', (id, oldTop) => {
    expect(meshTop(build(id))).toBeLessThanOrEqual(oldTop + SCALE_TOLERANCE);
  });
});

describe('chapter 2 boss size', () => {
  it.each(Object.entries(CH2_OLD_TOP))('%s: is no taller than before the rebuild', (id, oldTop) => {
    expect(meshTop(build(id))).toBeLessThanOrEqual(oldTop + SCALE_TOLERANCE);
  });
});

describe('orbitals clear the body under the battle motion', () => {
  // Swept volume of one floating orbital (stepOrbitals circles it at orbitRadius and bobs its height): the extent of its own
  // meshes around its centre. A body vertex scoring under 1 on |r - orbit| / halfWidth + |y - height| / halfHeight
  // lies inside what the orbital sweeps at that moment, so the orbital would pass through it.
  function sweptExtent(orbital) {
    const centre = new Vector3().setFromMatrixPosition(orbital.matrixWorld);
    const v = new Vector3();
    let halfWidth = 0;
    let halfHeight = 0;
    orbital.traverse((n) => {
      if (!n.isMesh) return;
      const p = n.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 1) {
        v.fromBufferAttribute(p, i).applyMatrix4(n.matrixWorld).sub(centre);
        halfWidth = Math.max(halfWidth, Math.hypot(v.x, v.z));
        halfHeight = Math.max(halfHeight, Math.abs(v.y));
      }
    });
    return { halfWidth, halfHeight, orbit: orbital.userData.orbitRadius, y: centre.y };
  }

  function clearance(rig) {
    rig.root.updateMatrixWorld(true);
    const floating = rig.orbitals.filter((o) => o.userData.orbitRadius);
    const swept = floating.map(sweptExtent);
    const v = new Vector3();
    let lowest = Infinity;
    rig.body.traverse((n) => {
      if (!n.isMesh || floating.some((o) => o === n || o.getObjectById(n.id))) return;
      const p = n.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 1) {
        v.fromBufferAttribute(p, i).applyMatrix4(n.matrixWorld);
        for (const e of swept) lowest = Math.min(lowest, Math.abs(Math.hypot(v.x, v.z) - e.orbit) / e.halfWidth + Math.abs(v.y - e.y) / e.halfHeight);
      }
    });
    return lowest;
  }

  // The battle and the showcases run stepOrbitals (which sets the orbital's height) and then idle every frame;
  // the sweep covers well over one bob cycle and one lap.
  it.each(REBUILT)('%s: no orbital passes through the body while it circles, bobs and idles', async (id) => {
    const { stepOrbitals } = await import('../../src/ui/3d/unit-step.js');
    const rig = build(id);
    for (let t = 0; t <= ORBIT_SWEEP_SECONDS; t += ORBIT_SWEEP_STEP) {
      stepOrbitals(rig, t);
      rig.idle?.(t);
      expect(clearance(rig), `${id} at t=${t.toFixed(2)}`).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('chapter 3 boss size', () => {
  it.each(Object.entries(CH3_OLD_TOP))('%s: is no taller than before the rebuild', (id, oldTop) => {
    expect(meshTop(build(id))).toBeLessThanOrEqual(oldTop + SCALE_TOLERANCE);
  });
});

describe('chapter 4 boss size', () => {
  it.each(Object.entries(CH4_OLD_TOP))('%s: is no taller than before the rebuild', (id, oldTop) => {
    expect(meshTop(build(id))).toBeLessThanOrEqual(oldTop + SCALE_TOLERANCE);
  });
});

// Bosses of the 2026-12 remodel: shaped eyes, real materials and more form, at the size they had.
const REMODELLED = ['coral-crab', 'abyss-siren', 'abyss-leviathan'];
const REMODEL_FLOOR = 6500;
const JAW_TEETH_TOP = 2.35; // the underside of the leviathan's upper lip
const MIN_MATERIALS = 3;
const EYE_GLOW_CLEAR = 0.4;
const REMODEL_OLD_TOP = { 'coral-crab': 4.0, 'abyss-siren': 4.5, 'abyss-leviathan': 4.8 };

// The owner asked for cute bosses: big shiny eyes, measured against the whole figure.
const CUTE_EYE_SHARE = 0.09;

describe('remodelled bosses', () => {
  const ownMeshes = (rig) => meshes(rig).filter((mesh) => {
    for (let n = mesh; n; n = n.parent) if (n.userData.sharedOverlay) return false;
    return true;
  });

  it.each(REMODELLED)('%s: has the detail of a rebuilt body', (id) => {
    expect(countTree(build(id).root, { excludeOverlays: true }).triangles).toBeGreaterThanOrEqual(REMODEL_FLOOR);
  });

  it.each(REMODELLED)('%s: shows at least three materials, one of them with surface detail', (id) => {
    const materials = ownMeshes(build(id)).map((mesh) => mesh.material);
    const looks = new Set(materials.filter((m) => m.roughness !== undefined).map((m) => `${m.roughness}|${m.metalness}|${m.flatShading}`));
    expect(looks.size).toBeGreaterThanOrEqual(MIN_MATERIALS);
    expect(materials.some((m) => m.map && m.bumpMap)).toBe(true);
  });

  it.each(REMODELLED)('%s: has shaped eyes and no glow sprite over them', (id) => {
    const rig = build(id);
    rig.root.updateMatrixWorld(true);
    const at = (node) => new Vector3().setFromMatrixPosition(node.matrixWorld);
    const eyes = [];
    rig.root.traverse((n) => { if (n.userData.eye) eyes.push(at(n)); });
    expect(eyes.length).toBeGreaterThanOrEqual(2);
    glowSprites(rig).forEach((sprite) => eyes.forEach((eye) => expect(at(sprite).distanceTo(eye)).toBeGreaterThan(EYE_GLOW_CLEAR)));
    const sources = [`bosses/${id}.js`, `bosses/${id}-parts.js`].map((file) => readFileSync(new URL(file, SRC_3D), 'utf8'));
    sources.forEach((source) => expect(source).not.toMatch(/import \{[^}]*\beye\b[^}]*\} from '\.\.\/model-kit\.js'/));
  });

  it.each(REMODELLED)('%s: has two big cute eyes', (id) => {
    const rig = build(id);
    rig.root.updateMatrixWorld(true);
    const eyes = [];
    rig.root.traverse((n) => { if (n.userData.cute) eyes.push(n); });
    expect(eyes).toHaveLength(2);
    eyes.forEach((eye) => {
      const heights = pointsUnder(eye).map((p) => p.y);
      expect((Math.max(...heights) - Math.min(...heights)) / rig.headHeight).toBeGreaterThan(CUTE_EYE_SHARE);
    });
  });

  // World-space vertices of the part marked userData.part, children included.
  function pointsOf(rig, part) {
    rig.root.updateMatrixWorld(true);
    let found = null;
    rig.root.traverse((n) => { if (n.userData.part === part) found = n; });
    const points = [];
    found.traverse((n) => {
      const pos = n.geometry?.attributes.position;
      for (let i = 0; i < (pos?.count ?? 0); i += 1) points.push(new Vector3().fromBufferAttribute(pos, i).applyMatrix4(n.matrixWorld));
    });
    return points;
  }

  it('the siren is one connected figure: tail to body, and fin to tail', () => {
    const rig = build('abyss-siren');
    const gap = (a, b) => {
      const [from, to] = [pointsOf(rig, a), pointsOf(rig, b)];
      return Math.min(...from.map((p) => Math.min(...to.map((q) => p.distanceTo(q)))));
    };
    expect(gap('fin', 'tail')).toBeLessThan(0.1);
    expect(gap('armour', 'tail')).toBeLessThan(0.1);
  });

  it('the siren wears her mail over the skin, and her guards stay on the shoulders', () => {
    const rig = build('abyss-siren');
    rig.root.updateMatrixWorld(true);
    const ray = new Raycaster();
    const figure = rig.body.children.find((n) => n.userData.part === 'figure');
    const torso = figure.children.filter((n) => n.isMesh);
    const size = figure.scale.y;
    torso.forEach((n) => { n.material.side = DoubleSide; });
    for (let k = 0; k < 24; k += 1) {
      const angle = (k / 24) * Math.PI * 2;
      for (let y = 1.8; y <= 3.05; y += 0.1) {
        ray.set(new Vector3(Math.sin(angle) * 4, y * size, Math.cos(angle) * 4), new Vector3(-Math.sin(angle), 0, -Math.cos(angle)));
        const [hit] = ray.intersectObjects(torso, false);
        if (hit) expect(hit.object.userData.part, `skin shows at height ${y.toFixed(1)}`).not.toBe('skin');
      }
    }
    expect(figure.children.some((n) => n.userData.part === 'guards')).toBe(true);
  });

  it('the siren holds her bubble in the right hand and keeps it before her face while she casts and strikes', () => {
    const rig = build('abyss-siren');
    const orbs = [];
    rig.rightArm.traverse((n) => { if (n.userData.part === 'orb') orbs.push(n); });
    expect(orbs).toHaveLength(1);
    const frontOf = (casting, attackAnim) => {
      const unit = { id: 'abyss-siren', side: 'enemy', kind: 'boss', rig, basePos: new Vector3(), alive: true, phase: 0, attackAnim, hitAnim: 0, castAnim: 0, spawnAnim: 0, deathProgress: 0, casting };
      return Math.min(...Array.from({ length: 30 }, (_, i) => {
        stepUnit(unit, 0.02, i * 0.02);
        rig.root.updateMatrixWorld(true);
        return rig.body.worldToLocal(new Vector3().setFromMatrixPosition(orbs[0].matrixWorld)).z;
      }));
    };
    expect(frontOf(true, 0)).toBeGreaterThan(0.2);
    expect(frontOf(false, 1)).toBeGreaterThan(0.2);
  });

  it('the leviathan looks down at the party', () => {
    const rig = build('abyss-leviathan');
    rig.root.updateMatrixWorld(true);
    const eyes = [];
    rig.root.traverse((n) => { if (n.userData.eye) eyes.push(n); });
    expect(eyes).toHaveLength(2);
    eyes.forEach((eye) => {
      let pupil = null;
      eye.traverse((n) => { if (n.userData.part === 'pupil') pupil = n; });
      pupil.geometry.computeBoundingSphere();
      const from = new Vector3().setFromMatrixPosition(eye.matrixWorld);
      const to = pupil.geometry.boundingSphere.center.clone().applyMatrix4(pupil.matrixWorld);
      expect(to.y).toBeLessThan(from.y - 0.05);
      expect(to.z).toBeGreaterThan(from.z + 0.1);
    });
  });

  it('the leviathan jaw only swings open from rest, so its teeth never push up through the snout', () => {
    const rig = build('abyss-leviathan');
    const top = () => Math.max(...pointsOf(rig, 'jaw').map((p) => p.y));
    const rest = top();
    expect(rest).toBeLessThan(JAW_TEETH_TOP);
    const tops = Array.from({ length: 16 }, (_, i) => { rig.idle(i * 0.5); return top(); });
    expect(Math.max(...tops)).toBeLessThanOrEqual(rest + 0.02);
    expect(Math.min(...tops)).toBeLessThan(rest - 0.03);
  });

  it.each(REMODELLED)('%s: the arms stay above the floor while it attacks', (id) => {
    const rig = build(id);
    const unit = {
      id, side: 'enemy', kind: 'boss', rig, basePos: new Vector3(), alive: true, phase: 0, attackAnim: 1, hitAnim: 0, castAnim: 0, spawnAnim: 0, deathProgress: 0, casting: false,
    };
    let worst = 0;
    for (let t = 0; unit.attackAnim > 0; t += 0.02) {
      stepUnit(unit, 0.02, t);
      rig.root.updateMatrixWorld(true);
      [rig.leftArm, rig.rightArm].forEach((arm) => {
        const points = pointsUnder(arm);
        worst = Math.max(worst, points.filter((p) => p.y < -0.1).length / points.length);
      });
    }
    expect(worst).toBeLessThan(0.08);
  });

  it.each(REMODELLED)('%s: the arms stay above the floor while they sway at rest', (id) => {
    const rig = build(id);
    const unit = {
      id, side: 'enemy', kind: 'boss', rig, basePos: new Vector3(), alive: true, phase: 0, attackAnim: 0, hitAnim: 0, castAnim: 0, spawnAnim: 0, deathProgress: 0, casting: false,
    };
    let lowest = Infinity;
    for (let t = 0; t < 8; t += 0.2) {
      stepUnit(unit, 0.02, t);
      rig.body.position.y = 0; // the bob is shared by every boss
      rig.root.updateMatrixWorld(true);
      [rig.leftArm, rig.rightArm].forEach((arm) => { lowest = Math.min(lowest, ...pointsUnder(arm).map((p) => p.y)); });
    }
    expect(lowest).toBeGreaterThan(-0.05);
  });

  it('the crab closes its pincers without crossing them', () => {
    const rig = build('coral-crab');
    const gaps = Array.from({ length: 40 }, (_, i) => {
      rig.idle(i * 0.25);
      rig.root.updateMatrixWorld(true);
      return [rig.leftArm, rig.rightArm].map((arm) => {
        const hand = arm.children.find((n) => n.isGroup);
        const finger = hand.children.find((n) => n.isGroup);
        const tipOf = (node) => pointsUnder(node).map((p) => hand.worldToLocal(p)).reduce((a, b) => (b.z > a.z ? b : a));
        const [upper, lower] = [tipOf(finger), tipOf(hand.children.find((n) => n.isMesh))];
        return upper.y - lower.y;
      });
    }).flat();
    expect(Math.min(...gaps)).toBeGreaterThan(-0.02);
    expect(Math.min(...gaps)).toBeLessThan(0.25); // measured between the middles of two blunt tips
    expect(Math.max(...gaps)).toBeGreaterThan(0.4);
  });

  it.each(REMODELLED)('%s: is no taller than before', (id) => {
    expect(meshTop(build(id))).toBeLessThanOrEqual(REMODEL_OLD_TOP[id] + HEAD_TOLERANCE);
  });
});

describe('rebuilt minions', () => {
  it('a goblin keeps one shadow caster, its largest part, so six goblins stay inside the draw-call peak', () => {
    const volume = (mesh) => {
      mesh.geometry.computeBoundingBox();
      const { x, y, z } = mesh.geometry.boundingBox.getSize(new Vector3());
      return x * y * z;
    };
    const parts = meshes({ root: buildMinion('goblin').body });
    const casters = parts.filter((p) => p.castShadow);
    expect(casters).toHaveLength(1);
    for (const part of parts) expect(volume(casters[0])).toBeGreaterThanOrEqual(volume(part));
  });

  it.each(REBUILT_MINIONS)('%s: stays inside the minion budget and is more than a few primitives', (id) => {
    const counts = countTree(buildMinion(id).root, { excludeOverlays: true });
    expect(counts.triangles).toBeLessThanOrEqual(MINION_BUDGET.triangles);
    expect(counts.meshes).toBeLessThanOrEqual(MINION_BUDGET.meshes);
    expect(counts.shadowCasters).toBeLessThanOrEqual(MINION_BUDGET.shadowCasters);
    expect(counts.triangles).toBeGreaterThanOrEqual(MINION_TRIANGLE_FLOOR);
  });

  it.each(REBUILT_MINIONS)('%s: honours the rig contract', async (id) => {
    const rig = buildMinion(id);
    for (const arm of [rig.leftArm, rig.rightArm]) {
      expect(arm.isGroup).toBe(true);
      expect(arm.parent).toBe(rig.body);
    }
    expect(rig.headHeight).toBeGreaterThan(0);
    expect(rig.flashMeshes.length).toBeGreaterThan(0);
    const { ENEMY_BUILDERS } = await import('../../src/ui/3d/bosses/index.js');
    const { Group } = await import('../../src/ui/3d/vendor/three-slim.js');
    const built = ENEMY_BUILDERS[id](new Group(), [], []);
    expect(built.radius).toBeGreaterThan(0);
    expect(built.headHeight).toBeGreaterThan(0);
  });

  it.each(REBUILT_MINIONS)('%s: two builds match on every vertex and share no material', (id) => {
    const [a, b] = [buildMinion(id), buildMinion(id)];
    const [ma, mb] = [meshes(a), meshes(b)];
    expect(ma).toHaveLength(mb.length);
    ma.forEach((mesh, i) => {
      expect(Array.from(mesh.geometry.attributes.position.array)).toEqual(Array.from(mb[i].geometry.attributes.position.array));
    });
    expect([...materialSet(a)].filter((m) => materialSet(b).has(m))).toHaveLength(0);
  });

  it.each(REBUILT_MINIONS)('%s: the damped hit flash stays above the floor fraction', (id) => {
    const rig = buildMinion(id);
    const amount = 0.85;
    modelParts.flashRig(rig.flashMeshes, amount, { damped: true });
    for (const m of rig.flashMeshes) {
      expect(m.material.emissiveIntensity).toBeGreaterThan(amount * modelParts.FLASH_FLOOR_FRACTION);
    }
  });

  it.each(REBUILT_MINIONS)('%s: every glow goes dark on death and restore is exact', (id) => {
    const rig = buildMinion(id);
    const before = emissiveMaterials(rig).map((m) => [m, m.emissiveIntensity]);
    modelParts.applyDeathLook(rig);
    for (const n of glowSprites(rig)) expect(n.visible).toBe(false);
    for (const m of emissiveMaterials(rig)) expect(m.emissiveIntensity).toBe(0);
    modelParts.flashRig(rig.flashMeshes, 0.85);
    for (const m of emissiveMaterials(rig)) expect(m.emissiveIntensity).toBe(0);
    modelParts.restoreDeathLook(rig);
    for (const [m, v] of before) expect(m.emissiveIntensity).toBe(v);
  });
});

// Snapshot of every descendant's position and rotation, to tell whether idle moved anything.
function poseOf(rig) {
  const pose = [];
  rig.root.traverse((n) => pose.push([n.position.x, n.position.y, n.position.z, n.rotation.x, n.rotation.y, n.rotation.z]));
  return pose;
}

function nodes(rig) {
  const list = [];
  rig.root.traverse((n) => list.push(n));
  return list;
}

function transformOf(n) {
  return [n.position.x, n.position.y, n.position.z, n.rotation.x, n.rotation.y, n.rotation.z, n.scale.x, n.scale.y, n.scale.z];
}

// Everything idle must leave alone: visibility, material state, and the transforms the loop owns.
function guardedState(rig) {
  const owned = [rig.root, rig.body, rig.leftArm, rig.rightArm, ...rig.orbitals];
  return {
    visible: nodes(rig).map((n) => n.visible),
    materials: [...materialSet(rig)].map((m) => ({
      color: m.color?.getHex(),
      emissive: m.emissive?.getHex(),
      emissiveIntensity: m.emissiveIntensity,
      opacity: m.opacity,
      transparent: m.transparent,
      map: m.map,
    })),
    owned: owned.map(transformOf),
  };
}

function runIdle(rig) {
  const before = guardedState(rig);
  for (const t of IDLE_TIMES) rig.idle(t);
  expect(guardedState(rig)).toEqual(before);
}

describe('rig contract', () => {
  it.each(REBUILT)('%s: every flash mesh has an emissive material and baseEmissive', (id) => {
    const rig = build(id);
    for (const m of rig.flashMeshes) {
      expect(m.material.emissive).toBeDefined();
      expect(m.userData.baseEmissive).toEqual({ hex: expect.any(Number), intensity: expect.any(Number) });
    }
  });

  it.each(REBUILT)('%s: every floating orbital has a finite orbitAngle', (id) => {
    const rig = build(id);
    for (const o of rig.orbitals.filter((n) => n.userData.orbitRadius)) {
      expect(o.userData.orbitRadius).toBeGreaterThan(0);
      expect(Number.isFinite(o.userData.orbitAngle)).toBe(true);
    }
  });

  it.each(REBUILT)('%s: headHeight is within tolerance of the measured top at rest', (id) => {
    const rig = build(id);
    expect(Math.abs(rig.headHeight - meshTop(rig))).toBeLessThanOrEqual(HEAD_TOLERANCE);
  });

  it.each(REBUILT)('%s: hideOnDeath is exported by model-parts and marks nodes', (id) => {
    expect(typeof modelParts.hideOnDeath).toBe('function');
    const marked = nodes(build(id)).filter((n) => n.userData.hideOnDeath);
    for (const n of marked) expect(n.userData.hideOnDeath).toBe(true);
  });

  it.each(REBUILT)('%s: idle (when present) changes no visibility, material, body, arm or root', (id) => {
    const rig = build(id);
    if (!rig.idle) return;
    runIdle(rig);
  });

  it.each(REBUILT)('%s: idle stays hands-off after dimLockedRig', async (id) => {
    const rig = build(id);
    if (!rig.idle) return;
    const { dimLockedRig } = await import('../../src/ui/3d/rig-dim.js');
    dimLockedRig(rig);
    runIdle(rig);
  });

  it.each(REBUILT)('%s: idle stays hands-off after applyDeathLook', (id) => {
    const rig = build(id);
    if (!rig.idle) return;
    modelParts.applyDeathLook(rig);
    runIdle(rig);
  });

  it.each(REBUILT)('%s: idle moves something', (id) => {
    const rig = build(id);
    if (!rig.idle) return;
    rig.idle(0);
    const first = poseOf(rig);
    rig.idle(1.5);
    expect(poseOf(rig)).not.toEqual(first);
  });

  it.each(REBUILT)('%s: two builds match on every vertex', (id) => {
    const a = meshes(build(id));
    const b = meshes(build(id));
    expect(a).toHaveLength(b.length);
    a.forEach((mesh, i) => {
      expect(Array.from(mesh.geometry.attributes.position.array)).toEqual(Array.from(b[i].geometry.attributes.position.array));
    });
  });
});

// Sculpted hero models: body archetypes, multi-strand hair, headgear and sculpted weapons, merged for low draw calls.
const HERO_BUDGET = { triangles: 4000, meshes: 18, shadowCasters: 4 };
const HERO_TRIANGLE_FLOOR = 1800;
const HERO_HEAD_HEIGHT = 2.15;
const HERO_FLASH = 0.85;
const MEAN_TOLERANCE = 1;

const buildHero = (hero) => createHeroModel(hero);

function drawnModelMeshes(rig) {
  const list = [];
  rig.root.traverse((n) => {
    if (!n.isMesh) return;
    for (let p = n; p; p = p.parent) if (p.visible === false || p.userData.sharedOverlay) return;
    list.push(n);
  });
  return list;
}

describe('hero models', () => {
  it('covers every hero', () => {
    expect(HEROES).toHaveLength(Object.keys(HERO_STYLE).length);
  });

  it.each(HEROES)('$id: stays inside the hero budget, is sculpted, and keeps its head height', (hero) => {
    const rig = buildHero(hero);
    const counts = countTree(rig.root, { excludeOverlays: true });
    expect(counts.triangles).toBeLessThanOrEqual(HERO_BUDGET.triangles);
    expect(counts.triangles).toBeGreaterThanOrEqual(HERO_TRIANGLE_FLOOR);
    expect(counts.meshes).toBeLessThanOrEqual(HERO_BUDGET.meshes);
    expect(counts.shadowCasters).toBeLessThanOrEqual(HERO_BUDGET.shadowCasters);
    expect(rig.headHeight).toBe(HERO_HEAD_HEIGHT);
    expect(typeof rig.attackStyle).toBe('string');
    expect(typeof rig.idle).toBe('function');
  });

  it.each(HEROES)('$id: two builds match and share no material', (hero) => {
    const [a, b] = [buildHero(hero), buildHero(hero)];
    const [ma, mb] = [meshes(a), meshes(b)];
    expect(ma).toHaveLength(mb.length);
    ma.forEach((mesh, i) => {
      expect(Array.from(mesh.geometry.attributes.position.array)).toEqual(Array.from(mb[i].geometry.attributes.position.array));
    });
    expect([...materialSet(a)].filter((m) => materialSet(b).has(m))).toHaveLength(0);
  });

  // The painted parts are the white-coloured materials with a gradient map; its baseColor is the top/bottom midpoint.
  const paintedMeans = (rig) => drawnModelMeshes(rig)
    .filter((m) => m.material.color.getHex() === 0xffffff && m.material.map?.userData.baseColor !== undefined)
    .map((m) => ({ mesh: m, mean: m.material.map.userData.baseColor }));

  it.each(HEROES)('$id: skin, hair and cape are smooth, painted, and average to the style colour', (hero) => {
    const painted = paintedMeans(buildHero(hero));
    const style = HERO_STYLE[hero.id];
    for (const key of ['skin', 'hair', 'cape']) {
      const found = painted.filter(({ mean }) => channelsOf(mean).every((c, i) => Math.abs(c - channelsOf(style[key])[i]) <= MEAN_TOLERANCE));
      expect(found.length, `${hero.id} ${key}`).toBeGreaterThan(0);
      for (const { mesh } of found) expect(mesh.material.flatShading).toBe(false);
    }
  });

  it.each(HEROES)('$id: eyes carry a highlight', (hero) => {
    const rig = buildHero(hero);
    const eyes = drawnModelMeshes(rig).filter((m) => m.userData.eyeHighlight);
    expect(eyes).toHaveLength(2);
  });

  it.each(HEROES)('$id: hit flash and the locked dim still work', async (hero) => {
    const rig = buildHero(hero);
    modelParts.flashRig(rig.flashMeshes, HERO_FLASH);
    for (const m of rig.flashMeshes) expect(m.material.emissiveIntensity).toBe(HERO_FLASH);
    modelParts.clearFlash(rig.flashMeshes);
    for (const m of rig.flashMeshes) expect(m.material.emissiveIntensity).toBe(m.userData.baseEmissive.intensity);
    const { dimLockedRig } = await import('../../src/ui/3d/rig-dim.js');
    const before = rig.flashMeshes.map((m) => m.material.color.r);
    dimLockedRig(rig);
    rig.flashMeshes.forEach((m, i) => expect(m.material.color.r).toBeLessThan(before[i]));
  });
});

describe('fallen angel phases', () => {
  const WHITE_WING = 0xffffff;
  const BLACK_WING = 0x241c34;
  const wingMeshes = (rig) => rig.flashMeshes.filter((m) => [WHITE_WING, BLACK_WING].includes(m.material.color.getHex()) && m.material.vertexColors);
  const glowColours = (rig) => glowSprites(rig).map((n) => n.material.color.getHex());

  it('starts white and gold, and setPhase(2) turns the wings black and every glow violet', () => {
    const rig = build('fallen-angel');
    const before = glowColours(rig);
    expect(wingMeshes(rig).filter((m) => m.material.color.getHex() === WHITE_WING).length).toBeGreaterThanOrEqual(2);
    rig.root.userData.setPhase(2);
    expect(wingMeshes(rig).filter((m) => m.material.color.getHex() === BLACK_WING)).toHaveLength(2);
    const after = glowColours(rig);
    expect(after).toHaveLength(before.length);
    after.forEach((hex) => expect(hex).toBe(0xb070ff));
    expect(before.every((hex) => hex !== 0xb070ff)).toBe(true);
  });

  it('the eyes turn violet with the rest of the glow, keeping their brightness', () => {
    const rig = build('fallen-angel');
    const irises = [];
    rig.root.traverse((n) => { if (n.userData.irisMaterial) irises.push(n.userData.irisMaterial); });
    expect(irises).toHaveLength(2);
    const brightness = irises.map((m) => m.emissiveIntensity);
    irises.forEach((m) => expect(m.color.getHex()).not.toBe(0xb070ff));
    rig.root.userData.setPhase(2);
    irises.forEach((m, i) => {
      expect(m.color.getHex()).toBe(0xb070ff);
      expect(m.emissive.getHex()).toBe(0xb070ff);
      expect(m.emissiveIntensity).toBe(brightness[i]);
    });
  });

  it('the hit flash restores to the new look, and an unknown phase changes nothing', () => {
    const rig = build('fallen-angel');
    rig.root.userData.setPhase(2);
    const wing = wingMeshes(rig).find((m) => m.material.color.getHex() === BLACK_WING);
    modelParts.flashRig([wing], HERO_FLASH);
    modelParts.clearFlash([wing]);
    expect(wing.material.emissive.getHex()).toBe(0x6a24c8);
    rig.root.userData.setPhase(9);
    expect(wing.material.color.getHex()).toBe(BLACK_WING);
  });
});

describe('plague matron phases', () => {
  const sacs = (rig) => {
    const found = [];
    rig.root.traverse((n) => { if (n.userData.plagueSacs) found.push(n); });
    return found;
  };
  const mistSize = (rig) => {
    let size = 0;
    rig.root.traverse((n) => { if (n.userData.plagueMist) size = n.scale.x; });
    return size;
  };

  it('has closed sacs at first; setPhase(2) cracks them open and glowing and thickens the mist, setPhase(1) restores both', () => {
    const rig = build('plague-matron');
    const [sac] = sacs(rig);
    expect(sac).toBeDefined();
    const closed = { intensity: sac.material.emissiveIntensity, colour: sac.material.color.getHex(), mist: mistSize(rig) };
    rig.root.userData.setPhase(2);
    expect(sac.material.emissiveIntensity).toBeGreaterThan(closed.intensity);
    expect(sac.material.color.getHex()).not.toBe(closed.colour);
    expect(mistSize(rig)).toBeGreaterThan(closed.mist);
    rig.root.userData.setPhase(1);
    expect(sac.material.emissiveIntensity).toBe(closed.intensity);
    expect(sac.material.color.getHex()).toBe(closed.colour);
    expect(mistSize(rig)).toBe(closed.mist);
  });

  it('keeps the sacs inside the flash, and an unknown phase changes nothing', () => {
    const rig = build('plague-matron');
    const [sac] = sacs(rig);
    expect(rig.flashMeshes).toContain(sac);
    rig.root.userData.setPhase(2);
    const open = sac.material.emissiveIntensity;
    rig.root.userData.setPhase(9);
    expect(sac.material.emissiveIntensity).toBe(open);
  });

  it('carries one censer as an orbital that leaks mist', () => {
    const rig = build('plague-matron');
    expect(rig.orbitals).toHaveLength(1);
    expect(rig.orbitals[0].userData.orbitRadius).toBeGreaterThan(0);
    expect(Number.isFinite(rig.orbitals[0].userData.orbitAngle)).toBe(true);
  });
});

describe('coverage', () => {
  it('every enemy builder belongs to a rebuilt boss or minion', async () => {
    const { ENEMY_BUILDERS } = await import('../../src/ui/3d/bosses/index.js');
    expect(Object.keys(ENEMY_BUILDERS).sort()).toEqual([...REBUILT, ...REBUILT_MINIONS].sort());
  });
});

describe('idle hook', () => {
  it('a boss without an idle hook gets null', () => {
    expect(build('stone-golem').idle).toBeNull();
  });
});

function sourcesIn(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const rel = prefix + entry.name;
    if (entry.isDirectory()) return sourcesIn(new URL(`${entry.name}/`, dir), `${rel}/`);
    return entry.name.endsWith('.js') ? [rel] : [];
  });
}

describe('builder sources', () => {
  it('only the listed runtime files call Math.random', () => {
    const files = sourcesIn(SRC_3D);
    expect(files.length).toBeGreaterThan(MIN_SOURCE_FILES);
    Object.keys(RANDOM_ALLOWED).forEach((f) => expect(files, f).toContain(f));
    const users = files.filter((f) => readFileSync(new URL(f, SRC_3D), 'utf8').includes('Math.random'));
    expect(users.sort()).toEqual(Object.keys(RANDOM_ALLOWED).sort());
  });
});

describe('shared chapter 5 feather wing', () => {
  beforeAll(stubCanvas);
  afterAll(unstubCanvas);
  it('featherWing places one feather mesh at the root with the pose, mirrored by side', async () => {
    const { Group } = await import('../../src/ui/3d/vendor/three-slim.js');
    const { featherWing } = await import('../../src/ui/3d/bosses/sky-temple-parts.js');
    const parent = new Group();
    const flash = [];
    const rows = [{ count: 3, length: 1, width: 0.2, from: 40, to: 90, color: 0xffffff }];
    const { wing, mesh } = featherWing(parent, flash, -1, {
      root: { x: 0.5, y: 3, z: -0.2 }, pose: { sweep: 0.4, lean: 0.1 }, rows, material: { baseColor: 0xffffff, flat: true, roughness: 0.7, metalness: 0 },
    });
    expect(wing.parent).toBe(parent);
    expect([wing.position.x, wing.position.y, wing.position.z]).toEqual([-0.5, 3, -0.2]);
    expect([wing.rotation.x, wing.rotation.y]).toEqual([0.1, -0.4]);
    expect(wing.children).toContain(mesh);
  });
  it('the three chapter 5 bosses build wings through featherWing, not their own copy', () => {
    for (const file of ['temple-warden-parts.js', 'storm-hawk-knight-parts.js', 'fallen-angel-parts.js']) {
      const src = readFileSync(`src/ui/3d/bosses/${file}`, 'utf8');
      expect(src, file).toContain('featherWing(');
      expect(src, file).not.toContain('wing.rotation.set(');
    }
  });
});

// The fallen angel's halo and the void mage's hood reached into the top HUD band; both now stay under the top the
// chapter 4 gargoyle clears it with (4.27), plus a small margin.
const HUD_CLEAR_TOP = 4.35;
describe('tall casters clear the top HUD', () => {
  beforeAll(stubCanvas);
  afterAll(unstubCanvas);
  it.each(['fallen-angel', 'void-mage'])('%s: top stays under the HUD clearance', (id) => {
    const rig = build(id);
    expect(meshTop(rig)).toBeLessThanOrEqual(HUD_CLEAR_TOP);
  });
});
