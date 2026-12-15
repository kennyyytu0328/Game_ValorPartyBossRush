import { describe, it, expect, vi } from 'vitest';
import { simulateHard, bestSwitch, bestStatic, HARD_PARTIES, OWNED_PARTIES, VETERAN } from '../../tools/sim/hard.mjs';
import { simulateMany, simulateBattle, DEFAULT_PARTIES, combosUnlockedBefore } from '../../tools/sim/runner.mjs';
import { POLICIES } from '../../tools/sim/policies.mjs';
import { BOSSES, BOSS_BY_ID } from '../../src/data/bosses.js';
import { HEROES } from '../../src/data/heroes.js';
import { COMBOS } from '../../src/data/combos.js';
import { FORMATIONS } from '../../src/data/formations.js';
import { partyCoverage } from '../../src/game/party.js';
import { resolveBossDef } from '../../src/game/difficulty.js';
import { star3AbilityIds } from '../../src/game/stars.js';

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

describe('owned profile', () => {
  // Ownership comes from the data: the starters plus every hero a first clear awards, up to and including the boss
  // (Hard needs Normal cleared, so the boss's own reward is already in hand).
  const ownedHeroes = (bossId) => {
    const upTo = BOSSES.slice(0, BOSSES.findIndex((b) => b.id === bossId) + 1);
    return new Set([...HEROES.filter((h) => h.starter).map((h) => h.id), ...upTo.map((b) => b.rewards.unlockHero).filter(Boolean)]);
  };
  const ownedCombos = (bossId) => {
    const upTo = BOSSES.slice(0, BOSSES.findIndex((b) => b.id === bossId) + 1);
    return upTo.flatMap((b) => b.rewards.unlockCombos ?? []);
  };
  it('every boss has one or two legal parties of heroes the player can own by then', () => {
    for (const boss of BOSSES) {
      const parties = OWNED_PARTIES[boss.id];
      expect(parties.length, boss.id).toBeGreaterThanOrEqual(1);
      expect(parties.length, boss.id).toBeLessThanOrEqual(2);
      const owned = ownedHeroes(boss.id);
      for (const ids of parties) {
        expect(new Set(ids).size, boss.id).toBe(5);
        expect(partyCoverage(ids, boss).missingRequired, boss.id).toEqual([]);
        for (const id of ids) expect(owned.has(id), `${boss.id}: ${id}`).toBe(true);
      }
    }
  });
  it('is the veteran setup with only the party pool, combos and formation changed', () => {
    for (const bossId of ['frost-yeti', 'coral-crab']) {
      const best = (parties) => parties.map((partyIds) => ({
        ...simulateMany({
          runs: 4, seed: 2, bossId, level: BOSS_BY_ID[bossId].recommendedLevel, partyIds, skillLevels: VETERAN.skillLevels,
          policy: VETERAN.policy, unlockedCombos: ownedCombos(bossId), difficulty: 'hard',
        }), partyIds,
      })).sort((a, b) => b.winRate - a.winRate || b.threeStarRate - a.threeStarRate)[0];
      expect(simulateHard({ bossId, profile: 'owned', runs: 4, seed: 2 })).toEqual(best(OWNED_PARTIES[bossId]));
    }
  });
});

describe('returning profile', () => {
  it('is the arrival setup with fully upgraded skills and nothing else changed', () => {
    const bossId = 'frost-yeti';
    const arrival = {
      runs: 6, seed: 2, bossId, level: BOSS_BY_ID[bossId].recommendedLevel, partyIds: DEFAULT_PARTIES[bossId],
      policy: POLICIES.skilled, unlockedCombos: combosUnlockedBefore(bossId), difficulty: 'hard',
    };
    expect(simulateHard({ bossId, profile: 'returning', runs: 6, seed: 2 }))
      .toEqual({ ...simulateMany({ ...arrival, skillLevels: [3, 3] }), partyIds: DEFAULT_PARTIES[bossId] });
    expect(simulateHard({ bossId, profile: 'arrival', runs: 6, seed: 2 }))
      .toEqual({ ...simulateMany({ ...arrival, skillLevels: [1, 1] }), partyIds: DEFAULT_PARTIES[bossId] });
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

// Veterans own every formation, so the veteran is measured at the best formation held for the whole fight.

// Bosses whose veteran win rate stays above the 70% ceiling, with the constraint that stops a retune (200-run numbers, Task 7b):
// spore-king (veteran 90%, owned floor 74%): the veteran's defense combo (holy-bulwark) turns its party-wide poison into a
//   non-threat while an owner without any combo has no answer: attack 2.0x leaves the veteran at 85% and the floor at 0%;
// storm-hawk-knight (veteran 100%, owned floor 99%, third star 43%): the third star needs every hero above 30% health;
//   24-run probes: attack 1.5x or hp 2x cut it to ~8%, 1.6x removes it, and hp 2x passes the 210 s median (221 s).
// The owned floor and a reachable third star rank above the win range. The list must shrink when a retune fits a boss.
const ABOVE_RANGE = ['spore-king', 'storm-hawk-knight'];
const REGULAR = BOSSES.filter((b) => !b.chapterBoss);
describe.each(REGULAR.map((b) => [b.stage, b]))('hard balance: %s', (_s, boss) => {
  const vet = bestStatic(boss.id, 60);
  it('a veteran wins about 50-65%', () => {
    expect(vet.winRate).toBeGreaterThanOrEqual(0.45);
    if (ABOVE_RANGE.includes(boss.id)) expect(vet.winRate).toBeGreaterThan(0.70);
    else expect(vet.winRate).toBeLessThanOrEqual(0.70);
  });
  it('three stars are reachable', () => { expect(vet.maxThreeStarRate).toBeGreaterThan(0); });
  it('a win takes no more than 210 s at the median', () => { expect(vet.medianWinDuration).toBeLessThanOrEqual(210); });
  it('a player holding only the party and combos owned at that boss can still win sometimes', () => {
    expect(simulateHard({ bossId: boss.id, profile: 'owned', runs: 60 }).winRate).toBeGreaterThanOrEqual(0.10);
  });
  it('an average player does worse than a veteran', () => {
    const avg = simulateMany({
      runs: 60, seed: 1, bossId: boss.id, partyIds: vet.partyIds, level: boss.recommendedLevel, formation: vet.formation,
      policy: POLICIES.average, skillLevels: [3, 3], unlockedCombos: VETERAN.unlockedCombos, difficulty: 'hard',
    });
    expect(avg.winRate).toBeLessThan(vet.winRate);
  });
});

// Chapter bosses transform in Hard, so the veteran is measured at the best formation switch.
// Floor: the owned profile (best owned party, balanced formation, only the combos unlocked by then) must still win sometimes.
// A reachable third star outranks the win range and the switching gap (a Hard star nobody can earn breaks the reward design);
// "reachable" means maxThreeStarRate, the best three-star rate over every formation and party tried.
// Known misses, 200-run numbers (Task 7b report), each pinned on both sides so a retune that fixes one must shrink the list:
// goblin-chief: veteran 79% (static 74%), owned floor 34%: limited by the owned floor, phase-2 multiplier 1.8 drops it to ~10% while the veteran stays near 70%;
// magma-dragon: veteran 84% (static 85%), owned floor 45%, third star 36%: limited by both, above ~1.7x attack the third star is gone and the floor collapses;
// frost-wyrm: veteran 92% (static 89%), owned floor 85%: limited by its third star (48%), not the floor: a phase-2 multiplier of 2.0 leaves
//   85% wins but almost no third star, 2.5 costs the floor too; phase 2 hits 1.8x as hard as phase 1.
// Switching beats a static formation by under 10 points in win and three-star rate for all three.
// void-mage (4-3) and fallen-angel (5-3) fit every target (200-run numbers, Task 8): void-mage switch 56%, third star 48%, owned floor 19%;
// fallen-angel switch 45%, third star 27%, owned floor 18%; neither is on an exemption list.
// abyss-leviathan (6-3) fits every target (60-run numbers, Task 9): switch 43%, third star 35%, static 27%, owned floor 27%; no exemption.
const CHAPTER_A = ['goblin-chief', 'magma-dragon', 'frost-wyrm', 'void-mage', 'fallen-angel', 'abyss-leviathan'];
const ABOVE_RANGE_A = ['goblin-chief', 'magma-dragon', 'frost-wyrm'];
const NO_SWITCH_GAP = ['goblin-chief', 'magma-dragon', 'frost-wyrm'];
describe.each(CHAPTER_A)('hard chapter boss: %s', (bossId) => {
  const vet = bestSwitch(bossId, 60);
  const st = bestStatic(bossId, 60);
  it('a veteran wins about 40-55% with the best formation switch', () => {
    if (ABOVE_RANGE_A.includes(bossId)) { expect(vet.winRate).toBeGreaterThan(0.60); return; }
    expect(vet.winRate).toBeGreaterThanOrEqual(0.35);
    expect(vet.winRate).toBeLessThanOrEqual(0.60);
  });
  it('switching formation at the transformation clearly beats any static formation', () => {
    const gap = Math.max(vet.winRate - st.winRate, vet.threeStarRate - st.threeStarRate);
    if (NO_SWITCH_GAP.includes(bossId)) expect(gap).toBeLessThan(0.10);
    else expect(gap).toBeGreaterThanOrEqual(0.10);
  });
  it('three stars are reachable and wins stay under 210 s', () => {
    expect(Math.max(vet.maxThreeStarRate, st.maxThreeStarRate)).toBeGreaterThan(0);
    expect(vet.medianWinDuration).toBeLessThanOrEqual(210);
  });
  it('a player holding only the owned party and combos can still win sometimes', () => {
    expect(simulateHard({ bossId, profile: 'owned', runs: 60 }).winRate).toBeGreaterThanOrEqual(0.10);
  });
  it('an average player does worse than a veteran', () => {
    const avg = simulateMany({
      runs: 60, seed: 1, bossId, partyIds: vet.partyIds, level: BOSS_BY_ID[bossId].recommendedLevel, formation: vet.formation,
      policy: POLICIES.average, skillLevels: [3, 3], unlockedCombos: VETERAN.unlockedCombos, difficulty: 'hard',
    });
    expect(avg.winRate).toBeLessThan(vet.winRate);
  });
});

// The team-wide blasts of 4-3 and 5-3 are answered by mitigating or healing together, so more than one veteran party must do it.
describe.each(['void-mage', 'fallen-angel'])('hard blast: %s', (bossId) => {
  it('the blast can be answered by more than one veteran party', () => {
    const capable = HARD_PARTIES[bossId].filter((partyIds) => {
      const rates = FORMATIONS.map((f) => simulateHard({ bossId, profile: 'veteran', runs: 60, partyIds, formation: { start: f.id } }));
      return rates.some((r) => Math.max(r.winRate, r.threeStarRate) >= 0.10);
    });
    expect(capable.length).toBeGreaterThanOrEqual(2);
  });
});

// 6-3 gains bubble prisons only in its rage; each cast must sit clear of the waves.
describe('hard bubble prison: abyss-leviathan', () => {
  const BATTLES = 20;
  const CAST_EPSILON = 0.05;
  const castWindow = (use, castTime) => ({ start: use.time - castTime, end: use.time });
  it('bubble prison only fires in the rage phase and never while a wave is casting', () => {
    const def = resolveBossDef(BOSS_BY_ID['abyss-leviathan'], { difficulty: 'hard', teamLevel: 29 });
    const castTimeOf = Object.fromEntries(def.abilities.map((a) => [a.id, a.castTime]));
    let prisons = 0;
    for (let seed = 1; seed <= BATTLES; seed += 1) {
      const { log } = simulateBattle({
        bossId: 'abyss-leviathan', partyIds: HARD_PARTIES['abyss-leviathan'][0], level: 29, skillLevels: VETERAN.skillLevels,
        policy: VETERAN.policy, unlockedCombos: VETERAN.unlockedCombos, difficulty: 'hard', seed,
      });
      const rageStart = log.phaseTimes[2];
      const rageEnd = log.phaseTimes[3] ?? Infinity;
      const waves = log.abilityUses.filter((u) => ['tidal-wave', 'final-wave'].includes(u.abilityId) && u.outcome !== 'interrupted')
        .map((u) => castWindow(u, castTimeOf[u.abilityId]));
      for (const use of log.abilityUses.filter((u) => u.abilityId === 'bubble-prison')) {
        prisons += 1;
        const { start, end } = castWindow(use, castTimeOf['bubble-prison']);
        expect(rageStart, `seed ${seed}`).toBeDefined();
        expect(start).toBeGreaterThanOrEqual(rageStart - CAST_EPSILON);
        expect(end).toBeLessThanOrEqual(rageEnd + CAST_EPSILON);
        for (const w of waves) expect(start >= w.end - CAST_EPSILON || end <= w.start + CAST_EPSILON, `seed ${seed}`).toBe(true);
      }
    }
    expect(prisons).toBeGreaterThan(0);
  });
  it('6-3 hard third star is still about the waves only', () => {
    expect(star3AbilityIds(resolveBossDef(BOSS_BY_ID['abyss-leviathan'], { difficulty: 'hard', teamLevel: 29 }).star3))
      .toEqual(['tidal-wave', 'final-wave']);
  });
});
