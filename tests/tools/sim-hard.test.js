import { describe, it, expect, vi } from 'vitest';
import { simulateHard, bestSwitch, bestStatic, HARD_PARTIES, VETERAN } from '../../tools/sim/hard.mjs';
import { simulateMany, simulateBattle, DEFAULT_PARTIES } from '../../tools/sim/runner.mjs';
import { POLICIES } from '../../tools/sim/policies.mjs';
import { BOSSES } from '../../src/data/bosses.js';
import { COMBOS } from '../../src/data/combos.js';
import { FORMATIONS } from '../../src/data/formations.js';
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
  it('the veteran profile unlocks the four defense combos by name', () => {
    expect([...VETERAN.unlockedCombos].sort()).toEqual(['aurora-veil', 'holy-bulwark', 'seraph-guard', 'song-of-life']);
  });
  it('an unknown profile throws', () => {
    expect(() => simulateHard({ bossId: 'stone-golem', profile: 'expert', runs: 1 })).toThrow();
  });
  it('bestSwitch returns a real switch and bestStatic one of the formations', () => {
    const ids = FORMATIONS.map((f) => f.id);
    const sw = bestSwitch('goblin-chief', 2);
    expect(ids).toContain(sw.formation.start);
    expect(ids).toContain(sw.formation.afterTransform);
    expect(sw.formation.start).not.toBe(sw.formation.afterTransform);
    expect(ids).toContain(bestStatic('goblin-chief', 2).formation.start);
  });
});

describe('reaction jitter', () => {
  const base = {
    bossId: 'goblin-chief', partyIds: DEFAULT_PARTIES['goblin-chief'], level: 4, policy: POLICIES.average,
  };
  it('jitter 0 changes nothing (sim.test.js pins also cover the default)', () => {
    const plain = simulateBattle({ ...base, seed: 4 });
    expect(simulateBattle({ ...base, policy: { ...POLICIES.average, reactionJitter: 0 }, seed: 4 })).toEqual(plain);
  });
  it('jitter above 0 is deterministic per seed but varies across seeds', () => {
    const policy = { ...POLICIES.skilled, reactionJitter: 1 };
    const run = (seed) => simulateBattle({ ...base, policy, seed });
    expect(run(1)).toEqual(run(1));
    const durations = new Set([1, 2, 3, 4, 5, 6].map((seed) => run(seed).duration));
    expect(durations.size).toBeGreaterThan(1);
  });
  it('the veteran profile carries jitter and a missed-response chance', () => {
    expect(VETERAN.policy.reactionJitter).toBeGreaterThan(0);
    expect(VETERAN.policy.respondChance).toBeLessThan(1);
    expect(VETERAN.policy.nukeFirst).toBe(1);
  });
});
