// Chapter 7 "realistic skilled" Normal profile (spec §5.1): the skilled policy with combos, skills at 3,
// the combos unlocked before the boss, level = recommendedLevel, and the best of the candidate parties.
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { POLICIES } from './policies.mjs';
import { simulateMany, combosUnlockedBefore } from './runner.mjs';

const SKILL_LEVEL = 3;
const DEFAULT_SEED = 1;

// Heroes every player owns by 7-1; each party holds a defense pair and a sweep for the leeches.
export const CH7_SKILLED_PARTIES = {
  'bog-crocodile': [
    ['shield-knight', 'dawn-priest', 'star-mage', 'frost-queen', 'thunder-valkyrie'],
    ['glacier-paladin', 'aurora-oracle', 'star-mage', 'frost-queen', 'thunder-valkyrie'],
  ],
};

// The deterministic skilled policy is all-or-nothing (every seed plays the same fight), so no boss number could land a win
// rate between 0 and 100%. The realistic skilled player makes the same occasional slip as the Hard veteran: about 5% missed
// responses and a reaction time that wobbles by +/- 0.3 s.
const MISSED_RESPONSE_CHANCE = 0.95;
const REACTION_JITTER = 0.6;
const SKILLED_POLICY = { ...POLICIES.skilled, useCombos: true, respondChance: MISSED_RESPONSE_CHANCE, reactionJitter: REACTION_JITTER };

// Win rate first, three-star rate breaks a tie; the earlier party keeps an exact tie.
const isBetter = (a, b) => !b || a.winRate > b.winRate || (a.winRate === b.winRate && a.threeStarRate > b.threeStarRate);

export function simulateCh7Skilled({ bossId, runs, seed = DEFAULT_SEED, level, formation, bossDef, partyIds }) {
  const parties = partyIds ? [partyIds] : CH7_SKILLED_PARTIES[bossId];
  if (!parties) throw new Error(`No ch7 skilled parties for ${bossId}`);
  const results = parties.map((ids) => ({
    ...simulateMany({
      runs, seed, bossId, bossDef, partyIds: ids, level: level ?? BOSS_BY_ID[bossId].recommendedLevel,
      policy: SKILLED_POLICY, skillLevels: [SKILL_LEVEL, SKILL_LEVEL], unlockedCombos: combosUnlockedBefore(bossId), formation,
    }),
    partyIds: ids,
  }));
  return results.reduce((best, r) => (isBetter(r, best) ? r : best), null);
}
