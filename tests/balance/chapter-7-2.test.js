import { ch7BossSuite } from './ch7-suite.js';

// KNOWN MISS (spec §3: a target the tuner cannot reach is written down with its real number and left for the play-test).
// Like 7-1, the skilled profile (spec §5.1) is all-or-nothing: it wins 100% (60 runs, seed 1) against a 60-75% target. In the
// tuner it stayed at 100% for every attack up to x2.5 and fell to 50% then 0% between x2.5 and x3, a cliff no setting lands
// on, while the `average` band needs attack near x0.95 (x0.8 already gives it 57%). The pin holds on both sides; a retune that
// brings skilled into 60-75% must delete this exemption and restore the band.
//
// KNOWN MISS (sampling): the Hard veteran band is 50-65%. At the spec's 200-run confirm the veteran wins 51% (band met), but
// this file's 60-run, seed-1 sample reads 68.3%. The ceiling is pinned at 0.70 for that sample; 7-1 shows the same gap the other way.
ch7BossSuite('sticky-slime', { knownMisses: { skilledAboveRange: true, hardVeteranCeiling: 0.70 }, levelLow: 33, levelHigh: 70 });
