import { describe, it, expect, vi } from 'vitest';
import { applyKnobs, splitKnobs, SIM_KNOBS, applyVariantKnobs } from '../../tools/sim/knobs.mjs';
import { tune, PROFILE_RUNNERS, parseArgs } from '../../tools/sim/tune.mjs';
import { VARIANT_SHOWCASES } from '../../tools/sim/ch7.mjs';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { bestStatic } from '../../tools/sim/hard.mjs';
import { HARD_MIN_ATTACK_INTERVAL } from '../../src/data/hard.js';
import { resolveBossDef } from '../../src/game/difficulty.js';

const CRAB = BOSS_BY_ID['coral-crab'];
const HP_UP = 1.1;
const CONFIRM_RUNS = 200;
const GOOD_RATE = 0.7;
const BAD_RATE = 0.3;
const MAX_CANDIDATES = 4;
const SLOW_TEST_MS = 30000;

describe('applyKnobs', () => {
  it('scales base hp into a new object and leaves shared data alone', () => {
    const snapshot = JSON.parse(JSON.stringify(CRAB));
    const out = applyKnobs(CRAB, { hpMult: HP_UP });
    expect(out).not.toBe(CRAB);
    expect(out.base.hp).toBe(Math.round(CRAB.base.hp * HP_UP));
    expect(JSON.parse(JSON.stringify(BOSS_BY_ID['coral-crab']))).toEqual(snapshot);
  });

  it('scales atk and attack interval', () => {
    const out = applyKnobs(CRAB, { atkMult: 2, attackIntervalMult: 0.5 });
    expect(out.base.atk).toBe(CRAB.base.atk * 2);
    expect(out.base.attackInterval).toBeCloseTo(CRAB.base.attackInterval * 0.5);
  });

  it('cooldownMult scales every interval timer and leaves other triggers and the shared data alone', () => {
    const croc = BOSS_BY_ID['bog-crocodile'];
    const out = applyKnobs(croc, { cooldownMult: 0.5 });
    croc.abilities.forEach((a, i) => {
      const t = out.abilities[i].trigger;
      if (a.trigger.type === 'interval') {
        expect(t.every).toBeCloseTo(a.trigger.every * 0.5);
        if (a.trigger.first !== undefined) expect(t.first).toBeCloseTo(a.trigger.first * 0.5);
      } else {
        expect(t).toEqual(a.trigger);
      }
    });
    expect(applyKnobs(croc, { cooldownMult: 1 }).abilities.map((a) => a.trigger)).toEqual(croc.abilities.map((a) => a.trigger));
    expect(croc.abilities[0].trigger.every).toBe(15);
  });

  it('power knob scales only damage effects of that ability', () => {
    const out = applyKnobs(CRAB, { 'power:claw-crush': 2 });
    const claw = out.abilities.find((a) => a.id === 'claw-crush');
    const ambush = out.abilities.find((a) => a.id === 'coral-ambush');
    expect(claw.effects[0].power).toBeCloseTo(13.2);
    expect(ambush.effects[0].power).toBe(1.9);
  });

  it('every, first and star3Threshold set their fields', () => {
    const out = applyKnobs(CRAB, { 'every:claw-crush': 20, 'first:claw-crush': 5 });
    const claw = out.abilities.find((a) => a.id === 'claw-crush');
    expect(claw.trigger).toMatchObject({ every: 20, first: 5 });
    expect(CRAB.abilities[0].trigger.every).toBe(15);
    expect(applyKnobs(BOSS_BY_ID['coral-crab'], { star3Threshold: 0.5 }).star3.threshold).toBe(0.5);
  });

  it('scales minions', () => {
    const withMinions = Object.values(BOSS_BY_ID).find((b) => Object.keys(b.minions).length > 0);
    const id = Object.keys(withMinions.minions)[0];
    const out = applyKnobs(withMinions, { minionHpMult: 2, minionAtkMult: 3 });
    expect(out.minions[id].hp).toBe(Math.round(withMinions.minions[id].hp * 2));
    expect(out.minions[id].atk).toBe(Math.round(withMinions.minions[id].atk * 3));
  });

  it('throws on an unknown knob', () => {
    expect(() => applyKnobs(CRAB, { bogus: 1 })).toThrow('Unknown knob: bogus');
  });

  it('keeps getters such as the boss name', () => {
    expect(applyKnobs(CRAB, { hpMult: 1 }).name).toBe(CRAB.name);
  });
});

const stubSim = (rates = {}) => vi.fn((profile, options) => ({
  winRate: options.values.hpMult === 1 ? GOOD_RATE : BAD_RATE,
  medianWinDuration: 60,
  threeStarRate: 0.1,
  ...rates,
}));

describe('tune', () => {
  const base = {
    bossId: 'coral-crab', difficulty: 'normal', profile: 'average',
    knobs: { hpMult: [0.9, 1, 1.1] }, targets: { winRate: [0.6, 0.75] },
  };

  it('picks the candidate inside the band and confirms it once at confirmRuns', () => {
    const runSim = stubSim();
    const report = tune({ ...base, runSim });
    expect(report.candidates).toHaveLength(3);
    expect(report.best.values).toEqual({ hpMult: 1 });
    expect(report.best.misses).toEqual([]);
    const confirmCalls = runSim.mock.calls.filter(([, o]) => o.runs === CONFIRM_RUNS);
    expect(confirmCalls).toHaveLength(1);
  });

  it('reports a missed target with its actual number', () => {
    const report = tune({ ...base, targets: { winRate: [0.8, 0.9] }, runSim: stubSim() });
    expect(report.best.misses).toEqual([{ metric: 'winRate', actual: GOOD_RATE, band: [0.8, 0.9] }]);
  });

  it('rejects a target metric the runner does not return', () => {
    expect(() => tune({ ...base, targets: { winrate: [0.6, 0.75] }, runSim: stubSim() })).toThrow('Unknown target metric: winrate');
  });

  it('rejects a malformed band before running anything', () => {
    const runSim = stubSim();
    expect(() => tune({ ...base, targets: { winRate: [NaN] }, runSim })).toThrow('Malformed target band');
    expect(() => tune({ ...base, targets: { winRate: [0.8, 0.6] }, runSim })).toThrow('Malformed target band');
    expect(runSim).not.toHaveBeenCalled();
  });

  it('throws before running anything above maxCandidates', () => {
    const runSim = stubSim();
    expect(() => tune({ ...base, knobs: { hpMult: [1, 2, 3], atkMult: [1, 2] }, maxCandidates: MAX_CANDIDATES, runSim })).toThrow();
    expect(runSim).not.toHaveBeenCalled();
  });
});

describe('tune profile and difficulty', () => {
  it.each(['veteran', 'owned', 'ch7Hard'])('%s on Normal is a clear error, not a silent mismatch', (profile) => {
    const runSim = vi.fn(() => ({ winRate: 0.5 }));
    expect(() => tune({
      bossId: 'bog-crocodile', profile, knobs: { hpMult: [1] }, targets: { winRate: [0.4, 0.6] }, runSim,
    })).toThrow(/needs --difficulty hard/);
    expect(runSim).not.toHaveBeenCalled();
  });
  it('a Normal profile still runs on Normal', () => {
    const runSim = vi.fn(() => ({ winRate: 0.5 }));
    tune({ bossId: 'coral-crab', profile: 'average', knobs: { hpMult: [1] }, targets: { winRate: [0.4, 0.6] }, runSim });
    expect(runSim).toHaveBeenCalled();
  });
});

describe('splitKnobs', () => {
  it('separates sim options from boss knobs', () => {
    expect(SIM_KNOBS).toEqual(['valorMax']);
    expect(splitKnobs({ hpMult: 1.1, valorMax: 80 })).toEqual({ bossValues: { hpMult: 1.1 }, simOptions: { valorMax: 80 } });
    expect(splitKnobs({ hpMult: 1 })).toEqual({ bossValues: { hpMult: 1 }, simOptions: {} });
  });

  it('tune passes sim knobs through runSim and keeps them out of applyKnobs', () => {
    const runSim = vi.fn(() => ({ valorEarlyRate: 0.9 }));
    const report = tune({
      bossId: 'coral-crab', difficulty: 'hard', profile: 'veteran', knobs: { valorMax: [60, 80] }, targets: { valorEarlyRate: [0.8, 1] }, runSim,
    });
    expect(report.candidates.map((c) => c.values)).toEqual([{ valorMax: 60 }, { valorMax: 80 }]);
    expect(runSim.mock.calls[0][1].valorMax).toBe(60);
    expect(runSim.mock.calls[1][1].valorMax).toBe(80);
  });
});

describe('PROFILE_RUNNERS', () => {
  it('has the profiles of this slice', () => {
    expect(Object.keys(PROFILE_RUNNERS).sort()).toEqual(['average', 'ch7Hard', 'ch7Plague', 'ch7Skilled', 'coached', 'owned', 'variantShowcase', 'veteran']);
  });

  it('the veteran runner measures what the balance tests measure: the best of the four formations', () => {
    const bossId = 'bog-crocodile';
    const runs = 2;
    const viaTuner = PROFILE_RUNNERS.veteran({ bossId, difficulty: 'hard', values: {}, runs, seed: 1 });
    const viaTests = bestStatic(bossId, runs, 1);
    expect(viaTuner.winRate).toBe(viaTests.winRate);
    expect(viaTuner.maxThreeStarRate).toBe(viaTests.maxThreeStarRate);
    expect(viaTuner.medianWinDuration).toBe(viaTests.medianWinDuration);
  }, SLOW_TEST_MS);

  it('a boss definition passed to the veteran runner reaches the sim', () => {
    const bossId = 'bog-crocodile';
    const weak = { ...BOSS_BY_ID[bossId], base: { ...BOSS_BY_ID[bossId].base, hp: 1000, atk: 1 } };
    const out = PROFILE_RUNNERS.veteran({ bossId, difficulty: 'hard', runs: 2, seed: 1, bossDef: weak });
    expect(out.winRate).toBe(1);
  }, SLOW_TEST_MS);
});

describe('applyVariantKnobs', () => {
  const GUNNER = 'ember-gunner';

  it('vpower scales the variant effects into a new skill and leaves HERO_BY_ID alone', () => {
    const snapshot = JSON.parse(JSON.stringify(HERO_BY_ID[GUNNER].variant));
    const out = applyVariantKnobs({ [`vpower:${GUNNER}`]: 1.2 });
    expect(out[GUNNER].effects[0].power).toBeCloseTo(3.6);
    expect(out[GUNNER]).not.toBe(HERO_BY_ID[GUNNER].variant);
    expect(JSON.parse(JSON.stringify(HERO_BY_ID[GUNNER].variant))).toEqual(snapshot);
  });

  it('vpower also scales shield percentMaxHp and status values, and only on status effects', () => {
    const out = applyVariantKnobs({ 'vpower:winter-berserker': 2, 'vpower:tide-warden': 2 });
    const slow = out['winter-berserker'].effects.find((e) => e.type === 'status');
    expect(slow.value).toBeCloseTo(0.4);
    const base = HERO_BY_ID['tide-warden'].variant.effects;
    out['tide-warden'].effects.forEach((e, i) => {
      if (base[i].percentMaxHp !== undefined) expect(e.percentMaxHp).toBeCloseTo(base[i].percentMaxHp * 2);
    });
  });

  it('vcd sets the cooldown and rebuilds the upgrades', () => {
    const out = applyVariantKnobs({ [`vcd:${GUNNER}`]: 8 });
    expect(out[GUNNER].cooldown).toBe(8);
    expect(out[GUNNER].upgrades[1]).toEqual({ powerScale: 1.3, cooldownDelta: -1 });
    const floor = applyVariantKnobs({ [`vcd:${GUNNER}`]: 7 });
    expect(floor[GUNNER].upgrades[1]).toEqual({ powerScale: 1.3 });
  });

  it.each([13, 6])('vcd=%i is rejected', (cd) => {
    expect(() => applyVariantKnobs({ [`vcd:${GUNNER}`]: cd })).toThrow(/cooldown/);
  });

  it('rejects a hero without a variant', () => {
    expect(() => applyVariantKnobs({ 'vpower:star-mage': 1.1 })).toThrow(/variant/);
  });

  it('splitKnobs routes vpower and vcd to variantDefs', () => {
    const split = splitKnobs({ hpMult: 1, [`vpower:${GUNNER}`]: 1.2, [`vcd:${GUNNER}`]: 9 });
    expect(split.bossValues).toEqual({ hpMult: 1 });
    expect(split.simOptions.variantDefs[GUNNER].cooldown).toBe(9);
    expect(split.simOptions.variantDefs[GUNNER].effects[0].power).toBeCloseTo(3.6);
    expect(splitKnobs({ hpMult: 1 }).simOptions.variantDefs).toBeUndefined();
  });
});

describe('tune: variantShowcase', () => {
  it('uses the showcase boss, passes the hero and variant knobs to the runner', () => {
    const runSim = vi.fn(() => ({ variantGain: 0.1 }));
    const report = tune({
      heroId: 'winter-berserker', profile: 'variantShowcase', knobs: { 'vpower:winter-berserker': [1, 1.2] },
      targets: { variantGain: [0.05, 1] }, runSim,
    });
    expect(report.candidates).toHaveLength(2);
    const options = runSim.mock.calls[0][1];
    expect(options.heroId).toBe('winter-berserker');
    expect(options.bossId).toBe(VARIANT_SHOWCASES['winter-berserker'].bossId);
    expect(options.variantDefs['winter-berserker']).toBeDefined();
  });

  it('requires a hero', () => {
    expect(() => tune({ profile: 'variantShowcase', knobs: {}, targets: { variantGain: [0, 1] }, runSim: vi.fn() })).toThrow(/--hero/);
  });

  it('rejects --boss, --difficulty hard and a knob for another hero', () => {
    const base = { heroId: 'ember-gunner', profile: 'variantShowcase', knobs: {}, targets: { variantGain: [0, 1] }, runSim: vi.fn() };
    expect(() => tune({ ...base, bossId: 'coral-crab' })).toThrow(/--boss/);
    expect(() => tune({ ...base, difficulty: 'hard' })).toThrow(/Normal only/);
    expect(() => tune({ ...base, knobs: { 'vpower:star-mage': [1] } })).toThrow(/--hero/);
    expect(() => tune({ ...base, knobs: { 'vcd:winter-berserker': [9] } })).toThrow(/not --hero/);
    expect(base.runSim).not.toHaveBeenCalled();
  });

  it('parseArgs reads --hero and --confirm-runs', () => {
    const opts = parseArgs(['--profile', 'variantShowcase', '--hero', 'ember-gunner', '--confirm-runs', '20']);
    expect(opts).toMatchObject({ heroId: 'ember-gunner', confirmRuns: 20 });
  });
});

const PHASE_TWO = 2;
const MIN_INTERVAL = HARD_MIN_ATTACK_INTERVAL;
const plagueFixture = () => ({
  id: 'fixture',
  base: { hp: 1000, atk: 10, attackInterval: 3 },
  phases: [1, 0.5],
  phaseStats: { 2: { atkMult: 1.5, attackInterval: 2.5, abilities: { slam: { every: 20 } } } },
  abilities: [
    { id: 'slam', trigger: { type: 'interval', every: 15 }, effects: [{ type: 'damage', power: 2 }] },
    {
      id: 'rot',
      trigger: { type: 'interval', every: 18 },
      effects: [{ type: 'status', kind: 'plague', value: 4, cleansable: true, spread: { every: 5, growth: 1.2 } }],
    },
    {
      id: 'surge',
      trigger: { type: 'interval', every: 25 },
      effects: [{ type: 'damage', power: 3, bonusIfStatus: { kind: 'plague', mult: 2 } }],
    },
    { id: 'late', phase: 2, trigger: { type: 'interval', every: 12 }, effects: [{ type: 'damage', power: 5 }] },
  ],
});

describe('applyKnobs: phase and plague knobs', () => {
  const ability = (def, id) => def.abilities.find((a) => a.id === id);
  const unchanged = (knobs) => {
    const def = plagueFixture();
    applyKnobs(def, knobs);
    expect(def).toEqual(plagueFixture());
  };

  it('phaseAtk and phaseInterval set their phase fields', () => {
    const out = applyKnobs(plagueFixture(), { 'phaseAtk:2': 2.2, 'phaseInterval:2': 1.8 });
    expect(out.phaseStats[PHASE_TWO]).toMatchObject({ atkMult: 2.2, attackInterval: 1.8 });
    expect(out.phaseStats[PHASE_TWO].abilities.slam.every).toBe(20);
    unchanged({ 'phaseAtk:2': 2.2, 'phaseInterval:2': 1.8 });
  });

  it('phase knobs error on a missing phase entry and a too-fast interval', () => {
    expect(() => applyKnobs(plagueFixture(), { 'phaseAtk:3': 1 })).toThrow('phase 3');
    expect(() => applyKnobs(plagueFixture(), { 'phaseInterval:1': 2 })).toThrow('phase 1');
    expect(() => applyKnobs(plagueFixture(), { 'phaseInterval:2': MIN_INTERVAL - 0.1 })).toThrow('at least');
    expect(applyKnobs(plagueFixture(), { 'phaseInterval:2': MIN_INTERVAL }).phaseStats[PHASE_TWO].attackInterval).toBe(MIN_INTERVAL);
  });

  it('phaseEvery sets or creates the per-phase ability entry', () => {
    const out = applyKnobs(plagueFixture(), { 'phaseEvery:2:slam': 9, 'phaseEvery:2:rot': 11 });
    expect(out.phaseStats[PHASE_TWO].abilities).toEqual({ slam: { every: 9 }, rot: { every: 11 } });
    unchanged({ 'phaseEvery:2:slam': 9, 'phaseEvery:2:rot': 11 });
  });

  it('phaseEvery errors on an unknown ability or phase', () => {
    expect(() => applyKnobs(plagueFixture(), { 'phaseEvery:2:nope': 9 })).toThrow('nope');
    expect(() => applyKnobs(plagueFixture(), { 'phaseEvery:3:slam': 9 })).toThrow('phase 3');
  });

  it('plague knobs change only the plague effect fields', () => {
    const out = applyKnobs(plagueFixture(), { 'plaguePower:rot': 2, 'plagueEvery:rot': 3, 'plagueGrowth:rot': 1.5 });
    expect(ability(out, 'rot').effects[0]).toEqual({
      type: 'status', kind: 'plague', value: 8, cleansable: true, spread: { every: 3, growth: 1.5 },
    });
    expect(ability(out, 'slam')).toEqual(ability(plagueFixture(), 'slam'));
    unchanged({ 'plaguePower:rot': 2, 'plagueEvery:rot': 3, 'plagueGrowth:rot': 1.5 });
  });

  it('plague knobs error without a plague effect, and growth below 1', () => {
    for (const name of ['plaguePower', 'plagueEvery', 'plagueGrowth']) {
      expect(() => applyKnobs(plagueFixture(), { [`${name}:slam`]: 2 })).toThrow('plague');
    }
    expect(() => applyKnobs(plagueFixture(), { 'plagueGrowth:rot': 0.9 })).toThrow('at least 1');
  });

  it('surgeBonus sets bonusIfStatus.mult and errors without one or at 1 or less', () => {
    const out = applyKnobs(plagueFixture(), { 'surgeBonus:surge': 3 });
    expect(ability(out, 'surge').effects[0].bonusIfStatus).toEqual({ kind: 'plague', mult: 3 });
    unchanged({ 'surgeBonus:surge': 3 });
    expect(() => applyKnobs(plagueFixture(), { 'surgeBonus:slam': 3 })).toThrow('surge');
    expect(() => applyKnobs(plagueFixture(), { 'surgeBonus:surge': 1 })).toThrow('above 1');
  });

  it('power reaches an ability that only a later phase or Hard row adds', () => {
    const out = applyKnobs(plagueFixture(), { 'power:late': 2 });
    expect(ability(out, 'late').effects[0].power).toBe(10);
  });

  it('power reaches an ability a Hard row adds once the def is resolved', () => {
    const chief = BOSS_BY_ID['goblin-chief'];
    const hard = resolveBossDef(chief, { difficulty: 'hard', teamLevel: chief.recommendedLevel });
    const damage = (def) => def.abilities.find((a) => a.id === 'berserk-ambush').effects.find((e) => e.type === 'damage').power;
    expect(chief.abilities.some((a) => a.id === 'berserk-ambush')).toBe(false);
    expect(damage(applyKnobs(hard, { 'power:berserk-ambush': 2 }))).toBeCloseTo(damage(hard) * 2);
  });

  it('splitKnobs routes the new knobs to bossValues', () => {
    const values = {
      'phaseAtk:2': 1, 'phaseInterval:2': 2, 'phaseEvery:2:slam': 9, 'plaguePower:rot': 1,
      'plagueEvery:rot': 4, 'plagueGrowth:rot': 1.1, 'surgeBonus:surge': 2,
    };
    const { bossValues, simOptions } = splitKnobs(values);
    expect(bossValues).toEqual(values);
    expect(simOptions).toEqual({});
  });
});
