import { describe, it, expect, vi } from 'vitest';
import { simulateMany, DEFAULT_PARTIES, combosUnlockedBefore } from '../../tools/sim/runner.mjs';
import { simulateHard, bestStatic } from '../../tools/sim/hard.mjs';
import { simulateCh7Skilled, CH7_SKILLED_PARTIES, CH7_SKILLED_PROFILE } from '../../tools/sim/ch7.mjs';
import { POLICIES } from '../../tools/sim/policies.mjs';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { FORMATIONS } from '../../src/data/formations.js';
import { partyCoverage } from '../../src/game/party.js';

vi.setConfig({ testTimeout: 120000 });

const BOSS_ID = 'bog-crocodile';
const boss = BOSS_BY_ID[BOSS_ID];
const RUNS = 60;
const LEVEL_RUNS = 200;
const LEVEL_LOW = 31;
const LEVEL_HIGH = 70;
const LEVEL_SPREAD = 0.08;
const HARD_MEDIAN_CEILING = 210;
const COACHED_REACTION_DELAY = 1.5;
const COACHED_INSPIRE_STACKS = 3;

const normal = (policy, extra = {}) => simulateMany({
  runs: RUNS, seed: 1, bossId: BOSS_ID, partyIds: DEFAULT_PARTIES[BOSS_ID], level: boss.recommendedLevel, policy, ...extra,
});

// One Hard veteran measurement for the whole file (it is the slowest call here)
const vet = bestStatic(BOSS_ID, RUNS);

describe('7-1 anti-goals (spec §5.4, first)', () => {
  it('a player holding only the owned party and combos can still win Hard sometimes', () => {
    expect(simulateHard({ bossId: BOSS_ID, profile: 'owned', runs: RUNS }).winRate).toBeGreaterThanOrEqual(0.10);
  });
  it('a Hard third star is reachable', () => { expect(vet.maxThreeStarRate).toBeGreaterThan(0); });
  it('a Hard win takes no more than 210 s at the median', () => { expect(vet.medianWinDuration).toBeLessThanOrEqual(HARD_MEDIAN_CEILING); });
  it('the skilled parties are legal and cover what the boss requires', () => {
    for (const ids of CH7_SKILLED_PARTIES[BOSS_ID]) {
      expect(new Set(ids).size).toBe(5);
      expect(partyCoverage(ids, boss).missingRequired).toEqual([]);
    }
  });
});

describe('7-1 party and formation limits (spec §5.4, second)', () => {
  it('a coached beginner with inspire 3 wins at least 60%', () => {
    const coached = { ...POLICIES.beginner, respondChance: 1, reactionDelay: COACHED_REACTION_DELAY };
    expect(normal(coached, { inspireStacks: COACHED_INSPIRE_STACKS }).winRate).toBeGreaterThanOrEqual(0.60);
  });
  it.each(FORMATIONS.map((f) => [f.id]))('the skilled profile wins at least 50% in the %s formation', (id) => {
    expect(simulateCh7Skilled({ bossId: BOSS_ID, runs: RUNS, formation: { start: id } }).winRate).toBeGreaterThanOrEqual(0.50);
  });
  it('Hard does not depend on team level', () => {
    const at = (level) => simulateHard({ bossId: BOSS_ID, profile: 'veteran', runs: LEVEL_RUNS, level }).winRate;
    expect(Math.abs(at(LEVEL_LOW) - at(LEVEL_HIGH))).toBeLessThanOrEqual(LEVEL_SPREAD);
  });
});

// KNOWN MISS (spec §3: a target the tuner cannot reach is written down with its real number and left for the play-test).
// The skilled profile (spec §5.1: the deterministic skilled policy with combos, skills at 3, owned party) is all-or-nothing:
// every seed plays the same fight, so it wins 100% (60 runs, seed 1) against a 60-75% target. No attack multiplier fixes it:
// raising attack enough to bring skilled to ~73% drops `average` to 0%. The pin holds on both sides, so a retune that does
// bring it into 60-75% must delete this exemption and restore the band.
const SKILLED_ABOVE_RANGE = true;
const SKILLED_MEASURED_FLOOR = 0.95;

describe('7-1 Normal mechanic targets (spec §5.4, third)', () => {
  const skilled = simulateCh7Skilled({ bossId: BOSS_ID, runs: RUNS });
  it('the skilled party wins about 60-75% (known miss: it wins every run)', () => {
    if (SKILLED_ABOVE_RANGE) {
      expect(skilled.winRate).toBeGreaterThan(0.75);
      expect(skilled.winRate).toBeGreaterThanOrEqual(SKILLED_MEASURED_FLOOR);
      return;
    }
    expect(skilled.winRate).toBeGreaterThanOrEqual(0.60);
    expect(skilled.winRate).toBeLessThanOrEqual(0.75);
  });
  it('Normal wins take 90-160 s at the median', () => {
    expect(skilled.medianWinDuration).toBeGreaterThanOrEqual(90);
    expect(skilled.medianWinDuration).toBeLessThanOrEqual(160);
  });
  it('the skilled profile is the spec 5.1 one: skilled policy with combos, skills at 3, an owned party', () => {
    expect(CH7_SKILLED_PROFILE.policy).toEqual({ ...POLICIES.skilled, useCombos: true });
    expect(CH7_SKILLED_PROFILE.skillLevel).toBe(3);
    expect(CH7_SKILLED_PARTIES[BOSS_ID]).toContainEqual(skilled.partyIds);
    expect(combosUnlockedBefore(BOSS_ID).length).toBeGreaterThan(0);
  });
});

describe('7-1 win-rate bands (spec §5.4, last)', () => {
  it('an average player wins about 25-40% on Normal', () => {
    const { winRate } = normal(POLICIES.average);
    expect(winRate).toBeGreaterThanOrEqual(0.25);
    expect(winRate).toBeLessThanOrEqual(0.40);
  });
  it('a Hard veteran with Valor on wins about 50-65%', () => {
    const { winRate } = vet;
    expect(winRate).toBeGreaterThanOrEqual(0.50);
    expect(winRate).toBeLessThanOrEqual(0.65);
  });
});
