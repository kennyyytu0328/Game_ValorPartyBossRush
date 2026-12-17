// Fast simulator checks that stay in `npm test`. The heavy balance assertions
// (win-rate bands, formations, Hard targets) live in tests/balance/ and run with `npm run test:balance`.
import { describe, it, expect, vi } from 'vitest';
import { simulateBattle, simulateMany, DEFAULT_PARTIES, expectedLevelOnArrival } from '../../tools/sim/runner.mjs';
import { simulateHard, HARD_PARTIES, VETERAN } from '../../tools/sim/hard.mjs';
import { POLICIES } from '../../tools/sim/policies.mjs';
import { BOSSES, BOSS_BY_ID } from '../../src/data/bosses.js';
import { COMBOS } from '../../src/data/combos.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { createNewSave } from '../../src/save/schema.js';
import { validateParty, partyCoverage } from '../../src/game/party.js';

// Simulations are CPU-bound; under coverage or a busy machine the 5 s default is not enough.
vi.setConfig({ testTimeout: 30000 });

const ARRIVAL_CLEARS = 3;
const MIN_HARD_PARTIES = 1;
const MAX_HARD_PARTIES = 2;

describe('simulator: normal', () => {
  it('the same seed gives the same result', () => {
    const opts = { bossId: 'stone-golem', partyIds: DEFAULT_PARTIES['stone-golem'], level: 1, policy: POLICIES.average, seed: 5 };
    expect(simulateBattle(opts)).toEqual(simulateBattle(opts));
  });

  it('default parties are legal, use only heroes owned by then, and cover what the boss requires', () => {
    const unlocked = new Set(Object.values(HERO_BY_ID).filter((h) => h.starter).map((h) => h.id));
    for (const boss of BOSSES) {
      const ids = DEFAULT_PARTIES[boss.id];
      expect(new Set(ids).size).toBe(5);
      for (const id of ids) expect(unlocked.has(id), `${boss.id}:${id}`).toBe(true);
      expect(partyCoverage(ids, boss).missingRequired).toEqual([]);
      if (boss.rewards.unlockHero) unlocked.add(boss.rewards.unlockHero);
    }
    expect(validateParty(createNewSave(0), DEFAULT_PARTIES['stone-golem'])).toEqual({ ok: true });
  });

  it('every recommended level is reachable by playing through', () => {
    BOSSES.forEach((boss, index) => {
      expect(boss.recommendedLevel, boss.id).toBeLessThanOrEqual(expectedLevelOnArrival(index, ARRIVAL_CLEARS));
    });
  });

  // Pinned results: any engine or data change that shifts battles shows up here without running the balance suite.
  it('pinned seeds keep their results', () => {
    const pin = (policy, extra) => simulateMany({
      runs: 10, seed: 7, bossId: 'fallen-angel', partyIds: DEFAULT_PARTIES['fallen-angel'], level: 24, policy, ...extra,
    });
    expect(pin(POLICIES.average, { formation: { start: 'assault', afterTransform: 'iron-wall' } }))
      .toMatchObject({ winRate: 0.9, medianWinDuration: 104.3, threeStarRate: 0.5 });
    expect(pin({ ...POLICIES.skilled, useCombos: true })).toMatchObject({ winRate: 1, medianWinDuration: 94.9, threeStarRate: 1 });
    expect(simulateMany({
      runs: 10, seed: 3, bossId: 'goblin-chief', partyIds: DEFAULT_PARTIES['goblin-chief'], level: 4, policy: POLICIES.average,
    })).toMatchObject({ winRate: 1, medianWinDuration: 134, threeStarRate: 0 });
  });

  it('a bossDef override affects only that simulation, not the shared boss data', () => {
    const boss = BOSS_BY_ID['goblin-chief'];
    const before = structuredClone(boss);
    const bossDef = { ...structuredClone(boss), base: { ...boss.base, atk: boss.base.atk * 20 } };
    const r = simulateMany({ runs: 5, seed: 3, bossId: boss.id, bossDef, partyIds: DEFAULT_PARTIES[boss.id], level: 4, policy: POLICIES.average });
    expect(r.winRate).toBe(0);
    expect(BOSS_BY_ID['goblin-chief']).toEqual(before);
  });
});

describe('simulator: hard', () => {
  const defensePairs = COMBOS.filter((c) => c.requiresUnlock).map((c) => c.heroes);

  it('the same seed gives the same hard result', () => {
    const opts = { bossId: 'stone-golem', profile: 'veteran', runs: 5, seed: 3 };
    expect(simulateHard(opts)).toEqual(simulateHard(opts));
  });

  it('veteran parties are legal, cover what the boss requires, and one holds a defense pair', () => {
    for (const boss of BOSSES) {
      const parties = HARD_PARTIES[boss.id];
      expect(parties.length).toBeGreaterThanOrEqual(MIN_HARD_PARTIES);
      expect(parties.length).toBeLessThanOrEqual(MAX_HARD_PARTIES);
      for (const ids of parties) {
        expect(new Set(ids).size, boss.id).toBe(5);
        expect(partyCoverage(ids, boss).missingRequired, boss.id).toEqual([]);
      }
      const hasPair = parties.some((ids) => defensePairs.some((pair) => pair.every((h) => ids.includes(h))));
      expect(hasPair, boss.id).toBe(true);
    }
  });

  it('the veteran profile unlocks the four defense combos by name', () => {
    expect([...VETERAN.unlockedCombos].sort()).toEqual(['aurora-veil', 'holy-bulwark', 'seraph-guard', 'song-of-life']);
  });

  it('an unknown profile throws', () => {
    expect(() => simulateHard({ bossId: 'stone-golem', profile: 'expert', runs: 1 })).toThrow();
  });
});

describe('simulator: valor strike', () => {
  const BOG = 'bog-crocodile';
  const PIN_RUNS = 10;
  const PIN_SEED = 7;
  const PINNED_VALOR_OFF = { winRate: 0.4, medianWinDuration: 145.1, threeStarRate: 0 };

  it('a pinned Hard 7-1 veteran run with valor on fires exactly one strike', () => {
    const { skillLevels, policy, unlockedCombos } = VETERAN;
    const result = simulateBattle({
      bossId: BOG, partyIds: HARD_PARTIES[BOG][0], level: BOSS_BY_ID[BOG].recommendedLevel, skillLevels, policy,
      unlockedCombos, seed: PIN_SEED, difficulty: 'hard', valorStrike: true,
    });
    expect(result.log.valorFullAt).toBeGreaterThan(0);
    expect(result.log.valorStrike).toBeDefined();
  });

  it('valor off keeps the pinned numbers and reports no fills', () => {
    const result = simulateHard({ bossId: BOG, profile: 'veteran', runs: PIN_RUNS, seed: PIN_SEED, valorStrike: false });
    expect(result).toMatchObject({ ...PINNED_VALOR_OFF, valorFillRate: 0, valorEarlyRate: 0 });
  });

  it('chapter 7 defaults to valor on, earlier chapters to off', () => {
    expect(simulateHard({ bossId: BOG, profile: 'veteran', runs: 3, seed: PIN_SEED }).valorFillRate).toBeGreaterThan(0);
    expect(simulateHard({ bossId: 'goblin-chief', profile: 'veteran', runs: 3, seed: PIN_SEED }).valorFillRate).toBe(0);
  });

  it('only the skilled policy holds a strike back', () => {
    expect(POLICIES.skilled.valorHold).toBe(10);
    expect(POLICIES.average.valorHold).toBe(0);
    expect(POLICIES.beginner.valorHold).toBe(0);
  });
});
