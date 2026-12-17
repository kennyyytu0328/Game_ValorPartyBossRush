// Chapter 7 "realistic skilled" Normal profile (spec §5.1): the skilled policy with combos, skills at 3,
// the combos unlocked before the boss, level = recommendedLevel, and the best of the candidate parties.
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { POLICIES } from './policies.mjs';
import { simulateMany, combosUnlockedBefore } from './runner.mjs';
import { simulateHard, bestStatic, OWNED_PARTIES, combosOwnedAt } from './hard.mjs';

const SKILL_LEVEL = 3;
const DEFAULT_SEED = 1;

// Heroes every player owns by 7-1; each party holds a defense pair and a sweep for the leeches.
export const CH7_SKILLED_PARTIES = {
  'bog-crocodile': [
    ['shield-knight', 'dawn-priest', 'star-mage', 'frost-queen', 'thunder-valkyrie'],
    ['glacier-paladin', 'aurora-oracle', 'star-mage', 'frost-queen', 'thunder-valkyrie'],
  ],
  // interrupt from thunder-valkyrie and shadow-blade, cleanse from the priest or the paladin pair, burst from the assassins
  'sticky-slime': [
    ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'shadow-blade', 'star-mage'],
    ['glacier-paladin', 'aurora-oracle', 'thunder-valkyrie', 'storm-duelist', 'star-mage'],
  ],
};

// Spec §5.1: the skilled policy with combos, exactly as it is for chapters 1-6. The simulation settings stay fixed while tuning.
const SKILLED_POLICY = { ...POLICIES.skilled, useCombos: true };
export const CH7_SKILLED_PROFILE = { policy: SKILLED_POLICY, skillLevel: SKILL_LEVEL };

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

const AVERAGE_SKILL_LEVEL = 3;

// Hard 7-1 as one measurement, so one tuner pass can judge every target at once. Each number comes from the same call the
// balance tests make: the veteran bands from bestStatic (chapter-7.test.js), valorEarlyRate from the balanced-formation
// veteran and ownedWinRate from the owned floor (valor.test.js, chapter-7.test.js), averageFillRate from the best owned
// party with the average policy (valor.test.js).
export function simulateCh7Hard({ bossId, runs, seed = DEFAULT_SEED, bossDef, valorMax }) {
  const extra = { bossDef, valorMax };
  const veteran = bestStatic(bossId, runs, seed, extra);
  const balanced = simulateHard({ bossId, profile: 'veteran', runs, seed, ...extra });
  const owned = simulateHard({ bossId, profile: 'owned', runs, seed, ...extra });
  const fills = OWNED_PARTIES[bossId].map((partyIds) => simulateMany({
    runs, seed, bossId, partyIds, level: BOSS_BY_ID[bossId].recommendedLevel, policy: POLICIES.average,
    skillLevels: [AVERAGE_SKILL_LEVEL, AVERAGE_SKILL_LEVEL], unlockedCombos: combosOwnedAt(bossId),
    difficulty: 'hard', valorStrike: true, bossDef, valorMax,
  }).valorFillRate);
  return {
    winRate: veteran.winRate, maxThreeStarRate: veteran.maxThreeStarRate, medianWinDuration: veteran.medianWinDuration,
    valorEarlyRate: balanced.valorEarlyRate, ownedWinRate: owned.winRate, averageFillRate: Math.max(...fills),
  };
}
