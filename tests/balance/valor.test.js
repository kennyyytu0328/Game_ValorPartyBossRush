// Valor Strike gauge targets (spec §6.2) and "Valor helps Hard 1-6" (spec §12).
import { describe, it, expect, vi } from 'vitest';
import { simulateHard, OWNED_PARTIES, combosOwnedAt } from '../../tools/sim/hard.mjs';
import { simulateMany } from '../../tools/sim/runner.mjs';
import { POLICIES } from '../../tools/sim/policies.mjs';
import { BOSS_BY_ID } from '../../src/data/bosses.js';

vi.setConfig({ testTimeout: 600000 });

const RUNS = 200;
const BOG = 'bog-crocodile';
const EARLY_TARGET = 0.8;
const FILL_TARGET = 0.5;
const AVERAGE_SKILL_LEVEL = 3;
const HELP_BOSSES = ['goblin-chief', 'frost-wyrm', 'fallen-angel'];
const MIN_STRICT_GAINS = 2;

describe('valor gauge', () => {
  it('a veteran fills it before half the fight in most wins on Hard 7-1', () => {
    const { valorEarlyRate } = simulateHard({ bossId: BOG, profile: 'veteran', runs: RUNS, valorStrike: true });
    expect(valorEarlyRate).toBeGreaterThanOrEqual(EARLY_TARGET);
  });

  it('an average player with owned parties fills it in over half the runs', () => {
    const rates = OWNED_PARTIES[BOG].map((partyIds) => simulateMany({
      runs: RUNS, seed: 1, bossId: BOG, partyIds, level: BOSS_BY_ID[BOG].recommendedLevel, policy: POLICIES.average,
      skillLevels: [AVERAGE_SKILL_LEVEL, AVERAGE_SKILL_LEVEL], unlockedCombos: combosOwnedAt(BOG),
      difficulty: 'hard', valorStrike: true,
    }).valorFillRate);
    expect(Math.max(...rates)).toBeGreaterThanOrEqual(FILL_TARGET);
  });
});

describe('valor helps Hard 1-6', () => {
  it('veteran win rate with the strike is never lower, and higher on at least two of the three', () => {
    const gains = HELP_BOSSES.map((bossId) => {
      const off = simulateHard({ bossId, profile: 'veteran', runs: RUNS, valorStrike: false }).winRate;
      const on = simulateHard({ bossId, profile: 'veteran', runs: RUNS, valorStrike: true }).winRate;
      expect(on, bossId).toBeGreaterThanOrEqual(off);
      return on - off;
    });
    expect(gains.filter((g) => g > 0).length).toBeGreaterThanOrEqual(MIN_STRICT_GAINS);
  });
});
