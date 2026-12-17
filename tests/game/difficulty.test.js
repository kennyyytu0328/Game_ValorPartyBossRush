import { describe, it, expect } from 'vitest';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { buildHardDef, levelScale, resolveBossDef } from '../../src/game/difficulty.js';
import { HARD_BOSSES } from '../../src/data/hard.js';

describe('hard definition resolver', () => {
  const GOLEM = BOSS_BY_ID['stone-golem'];      // recommendedLevel 1, hp 26000, atk 150
  const CHIEF = BOSS_BY_ID['goblin-chief'];     // recommendedLevel 4, minion goblin hp 550 atk 55

  it('levelScale matches hero growth and never drops below 1', () => {
    expect(levelScale(1, 1)).toBe(1);
    expect(levelScale(30, 1)).toBeCloseTo(2.74);          // (1 + 0.06 * 29) / 1
    expect(levelScale(30, 4)).toBeCloseTo(2.74 / 1.18);
    expect(levelScale(2, 9)).toBe(1);
  });
  it('normal returns the very same object', () => {
    expect(resolveBossDef(GOLEM, { difficulty: 'normal', teamLevel: 30 })).toBe(GOLEM);
    expect(resolveBossDef(GOLEM)).toBe(GOLEM);
  });
  it('hard scales hp and atk by level, then by the hard multipliers, rounded', () => {
    // a row-less definition: stone-golem now has a tuned row of its own
    const hard = buildHardDef(GOLEM, {}, 30);
    expect(hard.base.hp).toBe(Math.round(26000 * 2.74 * 1.3));
    expect(hard.base.atk).toBe(Math.round(150 * 2.74 * 1.25));
    expect(hard).toMatchObject({ id: 'stone-golem', stage: '1-1', chapter: 1, difficulty: 'hard', scaledLevel: 30 });
    expect(hard.rewards).toEqual(GOLEM.rewards);
    expect(hard.base.mitigation).toEqual(GOLEM.base.mitigation);
  });
  it('resolveBossDef applies the real HARD_BOSSES row', () => {
    const row = HARD_BOSSES['stone-golem'];
    const hard = resolveBossDef(GOLEM, { difficulty: 'hard', teamLevel: 30 });
    expect(hard.base.hp).toBe(Math.round(26000 * 2.74 * row.hpMult));
    expect(hard.base.atk).toBe(Math.round(150 * 2.74 * row.atkMult));
  });
  it('interval abilities come sooner; cast time, power and targets do not change', () => {
    const smash = buildHardDef(GOLEM, {}, 1).abilities[0];
    expect(smash.trigger).toEqual({ type: 'interval', every: 12.75, first: 10.2 });  // 15 and 12 x 0.85, 2 decimals
    expect(smash).toMatchObject({ castTime: 3, interruptible: false, target: 'currentTarget' });
    expect(smash.effects).toEqual(GOLEM.abilities[0].effects);
  });
  it('a row may scale its minions apart from the boss; without those fields they follow hpMult and atkMult', () => {
    const split = buildHardDef(CHIEF, { hpMult: 2, atkMult: 3, minionHpMult: 1.5, minionAtkMult: 4 }, CHIEF.recommendedLevel);
    expect(split.minions.goblin.hp).toBe(Math.round(550 * 1.5));
    expect(split.minions.goblin.atk).toBe(Math.round(55 * 4));
    expect(split.base.hp).toBe(Math.round(CHIEF.base.hp * 2));
    const plain = buildHardDef(CHIEF, { hpMult: 2, atkMult: 3 }, CHIEF.recommendedLevel);
    expect(plain.minions.goblin.hp).toBe(Math.round(550 * 2));
  });
  it('minions are scaled copies, not the shared objects', () => {
    const hard = resolveBossDef(CHIEF, { difficulty: 'hard', teamLevel: 4 });
    expect(hard.minions.goblin).not.toBe(CHIEF.minions.goblin);
    const row = HARD_BOSSES['goblin-chief'];
    expect(hard.minions.goblin.hp).toBe(Math.round(550 * row.hpMult));
    expect(hard.minions.goblin.atk).toBe(Math.round(55 * row.atkMult));
  });
  it('never mutates the normal definition', () => {
    const before = structuredClone(CHIEF);
    resolveBossDef(CHIEF, { difficulty: 'hard', teamLevel: 70 });
    expect(structuredClone(CHIEF)).toEqual(before);
  });
  it('caches: the same boss, difficulty and level give the same object', () => {
    const a = resolveBossDef(GOLEM, { difficulty: 'hard', teamLevel: 30 });
    expect(resolveBossDef(GOLEM, { difficulty: 'hard', teamLevel: 30 })).toBe(a);
    expect(resolveBossDef(GOLEM, { difficulty: 'hard', teamLevel: 31 })).not.toBe(a);
  });
  it('clamps a bad team level', () => {
    for (const bad of [-5, 0, NaN, 1e9, '30', undefined]) {
      const hard = resolveBossDef(GOLEM, { difficulty: 'hard', teamLevel: bad });
      expect(Number.isInteger(hard.scaledLevel) && hard.scaledLevel >= 1 && hard.scaledLevel <= 70).toBe(true);
    }
  });
  it('per-boss config overrides the defaults and attack interval has a floor', () => {
    const hard = buildHardDef(GOLEM, { hpMult: 2, attackIntervalMult: 0.1 }, 1);
    expect(hard.base.hp).toBe(52000);
    expect(hard.base.attackInterval).toBe(1.5);
  });
});
