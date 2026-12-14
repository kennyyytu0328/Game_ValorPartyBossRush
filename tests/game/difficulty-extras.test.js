import { afterEach, describe, it, expect } from 'vitest';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { CHAPTER_LEVEL_CAPS } from '../../src/data/progression.js';
import { HARD_BOSSES, HARD_MIN_ATTACK_INTERVAL } from '../../src/data/hard.js';
import { buildHardDef, resolveBossDef } from '../../src/game/difficulty.js';
import { CATALOGS, setLang } from '../../src/i18n/index.js';
import { BOSS_ID } from '../../src/engine/constants.js';
import { heroDef, battle, run } from '../fixtures.js';

const KEYS_BEFORE = Object.keys(HARD_BOSSES);
const CHIEF = BOSS_BY_ID['goblin-chief'];
// a boss whose real Hard text is never authored here, so tests may add and remove catalog keys safely
const GOLEM = BOSS_BY_ID['stone-golem'];
const MAX_LEVEL = Math.max(...CHAPTER_LEVEL_CAPS);
const AMBUSH = {
  id: 'test-ambush', phase: 2, trigger: { type: 'interval', every: 14, first: 6 },
  castTime: 3, interruptible: false, target: 'lowestHpBack', responds: ['mitigate', 'heal'],
  effects: [{ type: 'damage', power: 2 }],
};
const ROW = { phases: [1, 0.4], phaseStats: { 2: { atkMult: 1.15, attackInterval: 1.8 } }, phaseHints: { 2: '' }, abilities: [AMBUSH] };

afterEach(() => setLang('en'));

describe('hard extras', () => {
  it('a boss that gains phases keeps its own abilities active in every phase', () => {
    const hard = buildHardDef(CHIEF, ROW, 4);
    expect(hard.phases).toEqual([1, 0.4]);
    expect(hard.abilities.find((a) => a.id === 'call-goblins').phase).toEqual([1, 2]);
    expect(hard.abilities.find((a) => a.id === 'war-cry').phase).toEqual([1, 2]);
    expect(hard.abilities.find((a) => a.id === 'test-ambush').phase).toBe(2);
    expect(CHIEF.abilities[0].phase).toBeUndefined();
  });
  it('the extra ability gets the hard cooldown multiplier too', () => {
    expect(buildHardDef(CHIEF, ROW, 4).abilities.find((a) => a.id === 'test-ambush').trigger)
      .toEqual({ type: 'interval', every: 11.9, first: 5.1 });
  });
  it('a boss that already has phases merges phaseStats and keeps its thresholds', () => {
    const angel = BOSS_BY_ID['fallen-angel'];
    const hard = buildHardDef(angel, { phaseStats: { 2: { thorns: 0.1 } } }, 24);
    expect(hard.phases).toEqual([1, 0.5]);
    expect(hard.phaseStats[2]).toMatchObject({ atkMult: 1, attackInterval: 1.9, thorns: 0.1 });
  });
  it('ignores a row phases list when the boss already has phases', () => {
    const angel = BOSS_BY_ID['fallen-angel'];
    expect(buildHardDef(angel, { phases: [1, 0.2] }, 24).phases).toEqual(angel.phases);
  });
  it('scales phaseStats attack intervals with the boss multiplier and floors them', () => {
    const angel = BOSS_BY_ID['fallen-angel'];
    expect(buildHardDef(angel, { attackIntervalMult: 0.5 }, 24).phaseStats[2].attackInterval).toBe(HARD_MIN_ATTACK_INTERVAL);
    expect(buildHardDef(angel, { attackIntervalMult: 0.9 }, 24).phaseStats[2].attackInterval).toBeCloseTo(1.71);
  });
  it('a row phaseStats attackInterval is used as given, but never below the floor', () => {
    const row = { attackIntervalMult: 0.5, phaseStats: { 2: { atkMult: 1, attackInterval: 1.9 } } };
    expect(buildHardDef(BOSS_BY_ID['fallen-angel'], row, 24).phaseStats[2].attackInterval).toBe(1.9);
    const low = { phaseStats: { 2: { atkMult: 1, attackInterval: 0.5 } } };
    expect(buildHardDef(BOSS_BY_ID['fallen-angel'], low, 24).phaseStats[2].attackInterval).toBe(HARD_MIN_ATTACK_INTERVAL);
  });
  it('a phaseStats ability cooldown is scaled; atkMult and thorns stay', () => {
    const lev = BOSS_BY_ID['abyss-leviathan'];
    expect(lev.phaseStats[2].abilities['tidal-wave'].every).toBe(22);
    const hard = buildHardDef(lev, {}, 29);
    expect(hard.phaseStats[2].abilities['tidal-wave'].every).toBeCloseTo(18.7);
    expect(hard.phaseStats[2].atkMult).toBe(lev.phaseStats[2].atkMult);
    expect(hard.phaseStats[2].thorns).toBe(lev.phaseStats[2].thorns);
    expect(lev.phaseStats[2].abilities['tidal-wave'].every).toBe(22);
  });
  it('the attack interval floor is unconditional', () => {
    expect(buildHardDef(CHIEF, { attackIntervalMult: 0.1 }, 4).base.attackInterval).toBe(HARD_MIN_ATTACK_INTERVAL);
  });
  it('the clamp gives exactly the cap for huge levels and 1 for every other bad value', () => {
    const level = (v) => resolveBossDef(CHIEF, { difficulty: 'hard', teamLevel: v }).scaledLevel;
    expect(level(1e9)).toBe(MAX_LEVEL);
    for (const bad of [-5, 0, NaN, '30', undefined]) expect(level(bad)).toBe(1);
  });
});

describe('hard extras in the engine', () => {
  it('fires a phase-1 threshold ability after the hard transformation', () => {
    const hard = buildHardDef(CHIEF, ROW, 4);
    const sturdy = heroDef({ base: { hp: 9999999, attackInterval: 999 } });
    const state = battle({ heroes: [sturdy], boss: hard });
    const boss = state.enemies.find((u) => u.id === BOSS_ID);
    boss.hp = Math.floor(boss.maxHp * 0.5);
    const first = run(state, 1);
    expect(first.events.filter((e) => e.type === 'summon')).toHaveLength(1);
    const next = first.state;
    const nextBoss = next.enemies.find((u) => u.id === BOSS_ID);
    nextBoss.hp = Math.floor(nextBoss.maxHp * 0.3);
    const { events } = run(next, 1);
    const types = events.map((e) => e.type);
    expect(events.some((e) => e.type === 'phase' && e.phase === 2)).toBe(true);
    expect(events.filter((e) => e.type === 'abilityUsed').map((e) => e.abilityId)).toContain('call-goblins');
    expect(types.indexOf('phase')).toBeLessThan(types.lastIndexOf('summon'));
  });
});

describe('hard text', () => {
  const sample = (hard) => [hard.name, hard.abilities[0].name, hard.star3.label, hard.info.traits[0]];
  it('follows the language even from the cache', () => {
    const hard = resolveBossDef(CHIEF, { difficulty: 'hard', teamLevel: 4 });
    setLang('en');
    const en = sample(hard);
    setLang('zh-Hant');
    const zh = sample(hard);
    expect(en).not.toEqual(zh);
    expect(zh).toEqual([CHIEF.name, CHIEF.abilities[0].name, CHIEF.star3.label, CHIEF.info.traits[0]]);
  });
  it('keeps the Normal traits when there is no hard traits key', () => {
    const hard = buildHardDef(GOLEM, {}, 1);
    expect(hard.info.traits).toEqual(GOLEM.info.traits);
  });
  it('appends hard traits, extra ability text and phase hints from the catalog, per language', () => {
    const id = 'stone-golem';
    const keys = {
      [`boss.${id}.hard.traits`]: ['hard trait'],
      [`boss.${id}.hard.ability.test-ambush.name`]: 'Ambush',
      [`boss.${id}.hard.ability.test-ambush.hint`]: 'ambush hint',
      [`boss.${id}.hard.phaseHint.2`]: 'phase hint',
    };
    const zhKeys = { [`boss.${id}.hard.traits`]: ['困難特性'], [`boss.${id}.hard.ability.test-ambush.name`]: '伏擊',
      [`boss.${id}.hard.ability.test-ambush.hint`]: '伏擊提示', [`boss.${id}.hard.phaseHint.2`]: '階段提示' };
    Object.assign(CATALOGS.en, keys);
    Object.assign(CATALOGS['zh-Hant'], zhKeys);
    try {
      const hard = buildHardDef(GOLEM, ROW, 1);
      const ambush = hard.abilities.find((a) => a.id === 'test-ambush');
      setLang('en');
      expect(hard.info.traits).toEqual([...GOLEM.info.traits, 'hard trait']);
      expect([ambush.name, ambush.hint, hard.phaseHints[2]]).toEqual(['Ambush', 'ambush hint', 'phase hint']);
      setLang('zh-Hant');
      expect([ambush.name, hard.phaseHints[2]]).toEqual(['伏擊', '階段提示']);
      expect(AMBUSH.name).toBeUndefined();
    } finally {
      for (const k of Object.keys(keys)) { delete CATALOGS.en[k]; delete CATALOGS['zh-Hant'][k]; }
    }
  });
  it('HARD_BOSSES stays untouched by these tests', () => { expect(Object.keys(HARD_BOSSES)).toEqual(KEYS_BEFORE); });
});

describe('hard goblin chief row', () => {
  it('still calls goblins at 35% after going berserk at 40%', () => {
    const hard = resolveBossDef(CHIEF, { difficulty: 'hard', teamLevel: 4 });
    expect(hard.phases).toEqual([1, 0.4]);
    const sturdy = heroDef({ base: { hp: 9999999, attackInterval: 999 } });
    const boss0 = battle({ heroes: [sturdy], boss: hard }).enemies.find((u) => u.id === BOSS_ID);
    const state = battle({ heroes: [sturdy], boss: hard });
    const boss = state.enemies.find((u) => u.id === BOSS_ID);
    boss.hp = Math.floor(boss0.maxHp * 0.5);
    const first = run(state, 1);
    expect(first.events.filter((e) => e.type === 'summon')).toHaveLength(1);
    const next = first.state;
    const nextBoss = next.enemies.find((u) => u.id === BOSS_ID);
    nextBoss.hp = Math.floor(nextBoss.maxHp * 0.3);
    const { events } = run(next, 1);
    expect(events.some((e) => e.type === 'phase' && e.phase === 2)).toBe(true);
    expect(events.filter((e) => e.type === 'abilityUsed').map((e) => e.abilityId)).toContain('call-goblins');
    expect(hard.abilities.map((a) => a.id)).toContain('berserk-ambush');
  });
  it('the chapter bosses carry their new moves only in phase 2', () => {
    const wyrm = resolveBossDef(BOSS_BY_ID['frost-wyrm'], { difficulty: 'hard', teamLevel: 14 });
    expect(wyrm.abilities.find((a) => a.id === 'ice-prison')).toMatchObject({ phase: 2, target: 'topAtkNonCleanser', responds: ['cleanse'] });
    const dragon = resolveBossDef(BOSS_BY_ID['magma-dragon'], { difficulty: 'hard', teamLevel: 9 });
    expect(dragon.phaseStats[2].thorns).toBe(0.2);
    expect(dragon.abilities.map((a) => a.id)).toEqual(BOSS_BY_ID['magma-dragon'].abilities.map((a) => a.id));
  });
});
