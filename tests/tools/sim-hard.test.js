import { describe, it, expect, vi } from 'vitest';
import { simulateHard, HARD_PARTIES, VETERAN } from '../../tools/sim/hard.mjs';
import { simulateMany, DEFAULT_PARTIES } from '../../tools/sim/runner.mjs';
import { POLICIES } from '../../tools/sim/policies.mjs';
import { BOSSES } from '../../src/data/bosses.js';
import { COMBOS } from '../../src/data/combos.js';
import { partyCoverage } from '../../src/game/party.js';

vi.setConfig({ testTimeout: 60000 });

const defensePairs = COMBOS.filter((c) => c.requiresUnlock).map((c) => c.heroes);

describe('hard simulator', () => {
  it('the same seed gives the same hard result', () => {
    const opts = { bossId: 'stone-golem', profile: 'veteran', runs: 5, seed: 3 };
    expect(simulateHard(opts)).toEqual(simulateHard(opts));
  });
  it('hard is harder than normal for the same party and policy', () => {
    const base = { runs: 40, seed: 1, bossId: 'stone-golem', partyIds: DEFAULT_PARTIES['stone-golem'], level: 1, policy: POLICIES.average };
    expect(simulateMany({ ...base, difficulty: 'hard' }).winRate).toBeLessThan(simulateMany(base).winRate);
  });
  it('team level does not change hard', () => {
    const at = (level) => simulateHard({ bossId: 'frost-yeti', profile: 'veteran', runs: 60, level }).winRate;
    const rates = [11, 30, 70].map(at);
    expect(Math.max(...rates) - Math.min(...rates)).toBeLessThanOrEqual(0.08);
  });
  it('veteran parties are legal, cover what the boss requires, and one holds a defense pair', () => {
    for (const boss of BOSSES) {
      const parties = HARD_PARTIES[boss.id];
      expect(parties.length).toBeGreaterThanOrEqual(1);
      expect(parties.length).toBeLessThanOrEqual(2);
      for (const ids of parties) {
        expect(new Set(ids).size, boss.id).toBe(5);
        expect(partyCoverage(ids, boss).missingRequired, boss.id).toEqual([]);
      }
      const hasPair = parties.some((ids) => defensePairs.some((pair) => pair.every((h) => ids.includes(h))));
      expect(hasPair, boss.id).toBe(true);
    }
  });
  it('the veteran profile unlocks every defense combo', () => {
    expect(VETERAN.unlockedCombos).toHaveLength(defensePairs.length);
  });
});
