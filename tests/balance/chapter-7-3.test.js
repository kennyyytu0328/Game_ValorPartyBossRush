import { describe, it, expect, vi } from 'vitest';
import { ch7BossSuite } from './ch7-suite.js';
import { simulateCh7Plague } from '../../tools/sim/ch7.mjs';

vi.setConfig({ testTimeout: 120000 });

const RUNS = 60;
const VARIANT_CLEANSE_FLOOR = 0.50;
const CLEANSE_GAP_FLOOR = 0.20;

// KNOWN MISSES (spec §3: a target the tuner cannot reach is written down with its real number and left for the play-test).
// At the shipped Normal row the skilled profile reads 78.3% at this file's 60-run, seed-1 sample (73% at the spec's 200-run confirm,
// inside 60-75%); the ceiling is pinned at 0.80 for the sample. The skilled profile is a cliff here too: it flips between ~55% and
// 100% on small steps of attack or plague power. The `average` and `coached` parties (the default party) win 0% at this row and
// still win under 5% at half the attack and 0.7x health; they only reach the band at about 0.5x attack and 0.5x health, where the
// skilled profile wins every run. The variantCleanse party also wins 0% and only wins at attack x1 with health x0.7 or less
// (the same all-or-nothing). The cleanse gap is met. A retune that reaches any of these must delete its exemption.
ch7BossSuite('plague-matron', {
  hardBand: [0.40, 0.55], levels: [35, 70, 80],
  knownMisses: { skilledCeiling: 0.80, averageBelowRange: true, coachedBelowFloor: true },
});

describe('7-3 plague cleanse checks (spec §5.2)', () => {
  const plague = simulateCh7Plague({ runs: RUNS });
  it('KNOWN MISS: a party whose only quick cleanse is a cleanse variant wins under 50% (pinned: it wins 0%)', () => {
    expect(plague.variantCleanseWinRate).toBeLessThan(VARIANT_CLEANSE_FLOOR);
  });
  it('a cleanse in the party raises the win rate by at least 20 points', () => {
    expect(plague.cleanseGap).toBeGreaterThanOrEqual(CLEANSE_GAP_FLOOR);
  });
});
