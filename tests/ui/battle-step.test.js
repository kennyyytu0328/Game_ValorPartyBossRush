import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

// Count the death-look calls without changing what they do.
vi.mock('../../src/ui/3d/model-parts.js', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, applyDeathLook: vi.fn(actual.applyDeathLook), restoreDeathLook: vi.fn(actual.restoreDeathLook) };
});

const DT = 0.016;
const HIT_FRAMES = 3;
const DEAD_FRAMES = 5;
const SAMPLE_TIMES = [0, 0.4, 1.1, 2.7, 9.3];

let createEnemyModel;
let createHeroModel;
let HERO_BY_ID;
let Vector3;
let stepUnit;
let syncCasting;
let modelParts;

beforeAll(async () => {
  stubCanvas();
  ({ createEnemyModel, createHeroModel } = await import('../../src/ui/3d/models.js'));
  ({ HERO_BY_ID } = await import('../../src/data/heroes.js'));
  ({ Vector3 } = await import('../../src/ui/3d/vendor/three-slim.js'));
  ({ stepUnit, syncCasting } = await import('../../src/ui/3d/unit-step.js'));
  modelParts = await import('../../src/ui/3d/model-parts.js');
});

afterAll(() => { unstubCanvas(); });

function unitFor(rig, { side, kind }) {
  return {
    id: rig.id, side, kind, rig, basePos: new Vector3(1, 0, -2), alive: true, phase: 0.5,
    attackAnim: 0, hitAnim: 0, castAnim: 0, spawnAnim: 0, deathProgress: 0, casting: false,
  };
}

const bossUnit = (id = 'void-mage') => unitFor(createEnemyModel({ id, kind: 'boss' }, id), { side: 'enemy', kind: 'boss' });
// One hero for each staff whose head spins.
const FOCUS_HEROES = ['star-mage', 'dawn-priest', 'frost-queen'];
const heroUnit = (id) => unitFor(createHeroModel(HERO_BY_ID[id]), { side: 'hero', kind: 'hero' });

function emissives(rig) {
  const list = new Set();
  rig.root.traverse((n) => { if (n.material?.emissive) list.add(n.material); });
  return [...list];
}

function glowSprites(rig) {
  const list = [];
  rig.root.traverse((n) => { if (n.userData.isGlow) list.push(n); });
  return list;
}

function hideOnDeathNodes(rig) {
  const list = [];
  rig.root.traverse((n) => { if (n.userData.hideOnDeath) list.push(n); });
  return list;
}

function runFrames(unit, frames, t0 = 0) {
  for (let i = 0; i < frames; i += 1) stepUnit(unit, DT, t0 + i * DT);
}

describe('stepUnit death', () => {
  it('the first dead frame clears the flash and applies the enemy death look once', () => {
    const unit = bossUnit();
    unit.hitAnim = 1;
    runFrames(unit, HIT_FRAMES);
    expect(emissives(unit.rig).some((m) => m.emissive.getHex() === modelParts.FLASH_COLOR)).toBe(true);

    modelParts.applyDeathLook.mockClear();
    unit.alive = false;
    runFrames(unit, DEAD_FRAMES);

    expect(modelParts.applyDeathLook).toHaveBeenCalledTimes(1);
    expect(modelParts.applyDeathLook).toHaveBeenCalledWith(unit.rig, { glowOff: true });
    for (const m of emissives(unit.rig)) expect(m.emissiveIntensity).toBe(0);
    for (const n of glowSprites(unit.rig)) expect(n.visible).toBe(false);
    for (const n of hideOnDeathNodes(unit.rig)) expect(n.visible).toBe(false);
    // clearFlash ran before the death look: the value it recorded is the base, not the flash.
    for (const mesh of unit.rig.flashMeshes) {
      expect(mesh.material.emissive.getHex()).toBe(mesh.userData.baseEmissive.hex);
      expect(mesh.material.userData.deathLook.intensity).toBe(mesh.userData.baseEmissive.intensity);
    }
  });

  it('a hero that dies mid-flash is left on its base emissive, not white', () => {
    const unit = unitFor(createHeroModel(Object.values(HERO_BY_ID)[0]), { side: 'hero', kind: 'hero' });
    unit.hitAnim = 1;
    runFrames(unit, HIT_FRAMES);
    expect(unit.rig.flashMeshes.some((m) => m.material.emissive.getHex() === modelParts.FLASH_COLOR)).toBe(true);
    unit.alive = false;
    runFrames(unit, DEAD_FRAMES);
    for (const mesh of unit.rig.flashMeshes) {
      expect(mesh.material.emissive.getHex()).toBe(mesh.userData.baseEmissive.hex);
      expect(mesh.material.emissiveIntensity).toBe(mesh.userData.baseEmissive.intensity);
    }
  });

  it.each(FOCUS_HEROES)('%s keeps the glow of the staff when they fall', (id) => {
    const unit = heroUnit(id);
    const glow = unit.rig.orbitals.map((o) => [o.material, o.material.emissiveIntensity]);
    expect(glow).toHaveLength(1);
    expect(glow[0][1]).toBeGreaterThan(0);
    modelParts.applyDeathLook.mockClear();
    unit.alive = false;
    runFrames(unit, DEAD_FRAMES);
    expect(modelParts.applyDeathLook).toHaveBeenCalledWith(unit.rig, { glowOff: false });
    for (const [material, intensity] of glow) expect(material.emissiveIntensity).toBe(intensity);
    for (const o of unit.rig.orbitals) expect(o.visible).toBe(true);
  });

  it('idle is not called while the unit is dead', () => {
    const unit = bossUnit();
    const idle = vi.fn();
    unit.rig.idle = idle;
    runFrames(unit, 2);
    expect(idle).toHaveBeenCalledTimes(2);
    unit.alive = false;
    runFrames(unit, DEAD_FRAMES);
    expect(idle).toHaveBeenCalledTimes(2);
  });

  it('a dead unit takes no hit flash and does not move its root', () => {
    const unit = bossUnit();
    unit.alive = false;
    runFrames(unit, 2);
    const rootBefore = unit.rig.root.position.toArray();
    unit.hitAnim = 1;
    runFrames(unit, 2);
    for (const m of emissives(unit.rig)) expect(m.emissiveIntensity).toBe(0);
    expect(unit.rig.root.position.toArray()).toEqual(rootBefore);
  });
});

describe('stepUnit revive', () => {
  it('restores visibility, glow and pose', () => {
    const unit = bossUnit();
    const { rig } = unit;
    const glowBefore = emissives(rig).map((m) => [m, m.emissiveIntensity]);
    const visibleBefore = [];
    rig.root.traverse((n) => visibleBefore.push([n, n.visible]));

    runFrames(unit, 1);
    unit.alive = false;
    runFrames(unit, 40);
    expect(rig.body.rotation.x).toBeGreaterThan(1);
    unit.alive = true;
    runFrames(unit, 1);

    expect(unit.deathProgress).toBe(0);
    expect(rig.body.rotation.x).toBe(0);
    expect(rig.body.position.y).toBeGreaterThan(-0.2);
    for (const [m, v] of glowBefore) expect(m.emissiveIntensity).toBe(v);
    for (const [n, v] of visibleBefore) expect(n.visible).toBe(v);
  });

  it('applies the death look again on the next death', () => {
    const unit = bossUnit();
    modelParts.applyDeathLook.mockClear();
    unit.alive = false;
    runFrames(unit, 2);
    unit.alive = true;
    runFrames(unit, 1);
    unit.alive = false;
    runFrames(unit, 2);
    expect(modelParts.applyDeathLook).toHaveBeenCalledTimes(2);
  });
});

describe('stepUnit orbitals', () => {
  const orbitCases = [
    ['void-mage', () => bossUnit('void-mage')],
    ...FOCUS_HEROES.map((id) => [id, () => heroUnit(id)]),
  ];

  it.each(orbitCases)('%s: no orbital ever receives NaN', (_name, make) => {
    const unit = make();
    for (const t of SAMPLE_TIMES) {
      stepUnit(unit, DT, t);
      for (const o of unit.rig.orbitals) {
        expect(Number.isFinite(o.position.x + o.position.y + o.position.z + o.rotation.y)).toBe(true);
      }
    }
  });

  it.each(FOCUS_HEROES)('%s: the focus is held in the staff hand and spins in place', (id) => {
    const { rig } = heroUnit(id);
    expect(rig.orbitals).toHaveLength(1);
    expect(rig.orbitals[0].parent).toBe(rig.rightArm);
    expect(rig.orbitals[0].userData.orbitRadius).toBeUndefined();
  });

  it('floating orbitals circle at their radius; the others spin in place', () => {
    const unit = bossUnit();
    stepUnit(unit, DT, 1.3);
    for (const o of unit.rig.orbitals) {
      const { orbitRadius } = o.userData;
      if (orbitRadius) expect(Math.hypot(o.position.x, o.position.z)).toBeCloseTo(orbitRadius, 6);
    }
  });
});

describe('stepUnit timers', () => {
  it('runs the spawn pop-in, attack and hit timers down to zero', () => {
    const unit = unitFor(createEnemyModel({ id: 'm', kind: 'boss' }, 'stone-golem'), { side: 'enemy', kind: 'minion' });
    Object.assign(unit, { spawnAnim: 1, attackAnim: 1, hitAnim: 1, castAnim: 0 });
    runFrames(unit, 80);
    expect(unit.spawnAnim).toBe(0);
    expect(unit.attackAnim).toBe(0);
    expect(unit.hitAnim).toBe(0);
    expect(unit.rig.root.scale.x).toBe(1);
  });

  it('only a casting boss raises its arms for the windup', () => {
    const boss = bossUnit();
    stepUnit(boss, DT, 0);
    expect(boss.rig.rightArm.rotation.x).toBeGreaterThan(-0.2);
    boss.casting = true;
    stepUnit(boss, DT, 0);
    expect(boss.rig.rightArm.rotation.x).toBeLessThan(-1.5 * boss.rig.armRaise);
  });
});

describe('boss windup pose', () => {
  const WINDUP_ARM = -2.1;
  const WINDUP_PULSE = 0.12;
  const IDLE_SWAY = 0.14;

  it('raises both arms while the boss casts and releases them when the cast ends', () => {
    const boss = bossUnit();
    const minion = unitFor(createEnemyModel({ id: 'm', kind: 'boss' }, 'stone-golem'), { side: 'enemy', kind: 'minion' });
    const units = [boss, minion];

    syncCasting(units, { abilityId: 'x' });
    expect(boss.casting).toBe(true);
    expect(minion.casting).toBe(false);
    stepUnit(boss, DT, 0.3);
    const raised = WINDUP_ARM * boss.rig.armRaise; // a rig may limit how far its arms swing up
    expect(Math.abs(boss.rig.rightArm.rotation.x - raised)).toBeLessThanOrEqual(WINDUP_PULSE);
    expect(Math.abs(boss.rig.leftArm.rotation.x - raised)).toBeLessThanOrEqual(WINDUP_PULSE);

    syncCasting(units, null);
    expect(boss.casting).toBe(false);
    stepUnit(boss, DT, 0.3);
    expect(Math.abs(boss.rig.rightArm.rotation.x)).toBeLessThanOrEqual(IDLE_SWAY);
    expect(Math.abs(boss.rig.leftArm.rotation.x)).toBeLessThanOrEqual(IDLE_SWAY);
  });
});
