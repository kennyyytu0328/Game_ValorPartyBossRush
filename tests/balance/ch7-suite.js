import { describe, it, expect, vi } from 'vitest';
import { simulateMany, DEFAULT_PARTIES, combosUnlockedBefore } from '../../tools/sim/runner.mjs';
import { simulateHard, bestStatic } from '../../tools/sim/hard.mjs';
import { simulateCh7Skilled, CH7_SKILLED_PARTIES, CH7_SKILLED_PROFILE } from '../../tools/sim/ch7.mjs';
import { POLICIES } from '../../tools/sim/policies.mjs';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { FORMATIONS } from '../../src/data/formations.js';
import { partyCoverage } from '../../src/game/party.js';

vi.setConfig({ testTimeout: 120000 });

const RUNS = 60;
const LEVEL_RUNS = 200;
const LEVEL_SPREAD = 0.08;
const HARD_MEDIAN_CEILING = 210;
const COACHED_REACTION_DELAY = 1.5;
const COACHED_INSPIRE_STACKS = 3;
const SKILLED_MEASURED_FLOOR = 0.95;
const DEFAULT_HARD_BAND = [0.50, 0.65];

// The shared chapter 7 balance suite (spec §5.4 priority order). `knownMisses.skilledAboveRange` pins a skilled profile that
// wins every run (spec §3: a target the tuner cannot reach is written down with its real number and left for the play-test).
export function ch7BossSuite(bossId, { knownMisses = {}, levelLow, levelHigh, levels, hardBand = DEFAULT_HARD_BAND, valorFillFloor } = {}) {
  const boss = BOSS_BY_ID[bossId];
  const label = boss.stage;
  const normal = (policy, extra = {}) => simulateMany({
    runs: RUNS, seed: 1, bossId, partyIds: DEFAULT_PARTIES[bossId], level: boss.recommendedLevel, policy, ...extra,
  });
  // One Hard veteran measurement for the whole file (it is the slowest call here)
  const vet = bestStatic(bossId, RUNS);

  describe(`${label} anti-goals (spec §5.4, first)`, () => {
    it('a player holding only the owned party and combos can still win Hard sometimes', () => {
      expect(simulateHard({ bossId, profile: 'owned', runs: RUNS }).winRate).toBeGreaterThanOrEqual(0.10);
    });
    it('a Hard third star is reachable', () => { expect(vet.maxThreeStarRate).toBeGreaterThan(0); });
    it('a Hard win takes no more than 210 s at the median', () => { expect(vet.medianWinDuration).toBeLessThanOrEqual(HARD_MEDIAN_CEILING); });
    it('the skilled parties are legal and cover what the boss requires', () => {
      for (const ids of CH7_SKILLED_PARTIES[bossId]) {
        expect(new Set(ids).size).toBe(5);
        expect(partyCoverage(ids, boss).missingRequired).toEqual([]);
      }
    });
  });

  describe(`${label} party and formation limits (spec §5.4, second)`, () => {
    it('a coached beginner with inspire 3 wins at least 60%', () => {
      const coached = { ...POLICIES.beginner, respondChance: 1, reactionDelay: COACHED_REACTION_DELAY };
      const { winRate } = normal(coached, { inspireStacks: COACHED_INSPIRE_STACKS });
      if (knownMisses.coachedBelowFloor) { // known miss: pinned below the floor, delete the exemption once a retune reaches 60%
        expect(winRate).toBeLessThan(0.60);
        return;
      }
      expect(winRate).toBeGreaterThanOrEqual(0.60);
    });
    it.each(FORMATIONS.map((f) => [f.id]))('the skilled profile wins at least 50% in the %s formation', (id) => {
      expect(simulateCh7Skilled({ bossId, runs: RUNS, formation: { start: id } }).winRate).toBeGreaterThanOrEqual(0.50);
    });
    it('Hard does not depend on team level', () => {
      const at = (level) => simulateHard({ bossId, profile: 'veteran', runs: LEVEL_RUNS, level }).winRate;
      const tested = levels ?? [levelLow ?? boss.recommendedLevel, levelHigh ?? 70];
      const rates = tested.map(at);
      expect(Math.max(...rates) - Math.min(...rates)).toBeLessThanOrEqual(LEVEL_SPREAD);
    });
  });

  describe(`${label} Normal mechanic targets (spec §5.4, third)`, () => {
    const skilled = simulateCh7Skilled({ bossId, runs: RUNS });
    it(`the skilled party wins about 60-75%${knownMisses.skilledAboveRange ? ' (known miss: it wins every run)' : ''}`, () => {
      if (knownMisses.skilledAboveRange) {
        expect(skilled.winRate).toBeGreaterThan(0.75);
        expect(skilled.winRate).toBeGreaterThanOrEqual(SKILLED_MEASURED_FLOOR);
        return;
      }
      expect(skilled.winRate).toBeGreaterThanOrEqual(0.60);
      expect(skilled.winRate).toBeLessThanOrEqual(knownMisses.skilledCeiling ?? 0.75);
    });
    it('Normal wins take 90-160 s at the median', () => {
      expect(skilled.medianWinDuration).toBeGreaterThanOrEqual(90);
      expect(skilled.medianWinDuration).toBeLessThanOrEqual(160);
    });
    it('the skilled profile is the spec 5.1 one: skilled policy with combos, skills at 3, an owned party', () => {
      expect(CH7_SKILLED_PROFILE.policy).toEqual({ ...POLICIES.skilled, useCombos: true });
      expect(CH7_SKILLED_PROFILE.skillLevel).toBe(3);
      expect(CH7_SKILLED_PARTIES[bossId]).toContainEqual(skilled.partyIds);
      expect(combosUnlockedBefore(bossId).length).toBeGreaterThan(0);
    });
  });

  describe(`${label} win-rate bands (spec §5.4, last)`, () => {
    it('an average player wins about 25-40% on Normal', () => {
      const { winRate } = normal(POLICIES.average);
      if (knownMisses.averageBelowRange) { // known miss: pinned below the band, delete the exemption once a retune reaches 25%
        expect(winRate).toBeLessThan(0.25);
        return;
      }
      expect(winRate).toBeGreaterThanOrEqual(0.25);
      expect(winRate).toBeLessThanOrEqual(0.40);
    });
    it(`a Hard veteran with Valor on wins about ${Math.round(hardBand[0] * 100)}-${Math.round(hardBand[1] * 100)}%`, () => {
      const { winRate } = vet;
      expect(winRate).toBeGreaterThanOrEqual(hardBand[0]);
      expect(winRate).toBeLessThanOrEqual(knownMisses.hardVeteranCeiling ?? hardBand[1]);
    });
    if (valorFillFloor !== undefined) {
      it(`a Hard veteran fills the Valor gauge in at least ${Math.round(valorFillFloor * 100)}% of the runs`, () => {
        expect(vet.valorFillRate).toBeGreaterThanOrEqual(valorFillFloor);
      });
    }
  });
}
