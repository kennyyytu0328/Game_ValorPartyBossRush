import { describe, it, expect, vi } from 'vitest';
import { ch7BossSuite } from './ch7-suite.js';
import { simulateCh7Plague } from '../../tools/sim/ch7.mjs';

vi.setConfig({ testTimeout: 120000 });

const RUNS = 60;
const VARIANT_CLEANSE_FLOOR = 0.50;
const CLEANSE_GAP_FLOOR = 0.20;

// KNOWN MISS (spec §3: a target the tuner cannot reach is written down with its real number and left for the play-test).
// Normal row: health x1.2 and the Task-3 attack, plague 0.25 every 6 s. The skilled profile wins every run (100% at 60 and 200 runs,
// median about 100 s): it is a cliff, 100% up to about attack x2 and 0-75% from x2.5 on, where the default party and the coached party
// win 0% (average 25-40% and coached >= 60% only hold below about attack x1.2), so no row puts skilled in 60-75% and the others in band.
// The skilled party cleanses within ~2 s of the plague landing, so it never sees a spread (mean plaguePeak 1.0, statusSpreads 0.0);
// the other profiles do. Hard was retuned after cleansing a plague began to count toward Valor (veteran fills the gauge in every run). A retune that
// reaches the skilled band must delete the exemption.
ch7BossSuite('plague-matron', {
  hardBand: [0.40, 0.55], levels: [35, 70, 80], valorFillFloor: 0.50,
  knownMisses: { skilledAboveRange: true },
});

describe('7-3 plague cleanse checks (spec §5.2)', () => {
  const plague = simulateCh7Plague({ runs: RUNS });
  it('a party with no native quick cleanse but a cleanse variant wins at least 50%', () => {
    expect(plague.variantCleanseWinRate).toBeGreaterThanOrEqual(VARIANT_CLEANSE_FLOOR);
  });
  it('a cleanse in the party raises the win rate by at least 20 points', () => {
    expect(plague.cleanseGap).toBeGreaterThanOrEqual(CLEANSE_GAP_FLOOR);
  });
});
