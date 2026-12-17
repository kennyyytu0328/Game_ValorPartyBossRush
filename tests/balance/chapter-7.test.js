import { ch7BossSuite } from './ch7-suite.js';

// KNOWN MISS (spec §3: a target the tuner cannot reach is written down with its real number and left for the play-test).
// The skilled profile (spec §5.1: the deterministic skilled policy with combos, skills at 3, owned party) is all-or-nothing:
// every seed plays the same fight, so it wins 100% (60 runs, seed 1) against a 60-75% target. No attack multiplier fixes it:
// raising attack enough to bring skilled to ~73% drops `average` to 0%. The pin holds on both sides (above 75% and at least
// 95%), so a retune that does bring it into 60-75% must delete this exemption and restore the band.
ch7BossSuite('bog-crocodile', { knownMisses: { skilledAboveRange: true }, levelLow: 31, levelHigh: 70 });
