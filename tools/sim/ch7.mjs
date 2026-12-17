// Chapter 7 "realistic skilled" Normal profile (spec §5.1): the skilled policy with combos, skills at 3,
// the combos unlocked before the boss, level = recommendedLevel, and the best of the candidate parties.
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { POLICIES } from './policies.mjs';
import { simulateMany, combosUnlockedBefore, DEFAULT_PARTIES } from './runner.mjs';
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

export function simulateCh7Skilled({
  bossId, runs, seed = DEFAULT_SEED, level, formation, bossDef, partyIds, skillVariants = [], variantDefs,
}) {
  const parties = partyIds ? [partyIds] : CH7_SKILLED_PARTIES[bossId];
  if (!parties) throw new Error(`No ch7 skilled parties for ${bossId}`);
  const results = parties.map((ids) => ({
    ...simulateMany({
      runs, seed, bossId, bossDef, partyIds: ids, level: level ?? BOSS_BY_ID[bossId].recommendedLevel,
      policy: SKILLED_POLICY, skillLevels: [SKILL_LEVEL, SKILL_LEVEL], unlockedCombos: combosUnlockedBefore(bossId), formation, skillVariants, variantDefs,
    }),
    partyIds: ids,
  }));
  return results.reduce((best, r) => (isBetter(r, best) ? r : best), null);
}

// One showcase per cold variant hero (spec §7.4): a boss whose need the variant fills, and a party that holds the hero and
// has no other quick-skill answer to that need. Every hero is owned at that boss (checked by the smoke test).
export const VARIANT_SHOWCASES = {
  // the hymn on 5-1 is interruptible; this party has no interrupter besides the walker's snap
  'void-walker': { bossId: 'temple-warden', partyIds: ['shield-knight', 'void-walker', 'dawn-priest', 'star-mage', 'storm-duelist'] },
  // 7-1's ambush; no knight, paladin or bard here, so the warden's ward is the only mitigation
  'tide-warden': { bossId: 'bog-crocodile', partyIds: ['tide-warden', 'dawn-priest', 'star-mage', 'frost-queen', 'thunder-valkyrie'] },
  // the leeches on 7-1 need a sweep; no mage and no other aoe quick skill here
  'winter-berserker': { bossId: 'bog-crocodile', partyIds: ['winter-berserker', 'glacier-paladin', 'dawn-priest', 'thunder-valkyrie', 'storm-duelist'] },
  // 6-3's wave needs a party guard; no knight, paladin or bard, so the grove's shelter is the only party guard
  'forest-guardian': { bossId: 'abyss-leviathan', partyIds: ['forest-guardian', 'thunder-valkyrie', 'shadow-blade', 'star-mage', 'dawn-priest'] },
  // 7-1 needs healing besides the priest and the bard; the knight guards, the mystic's tide is the only heal
  'moon-mystic': { bossId: 'bog-crocodile', partyIds: ['moon-mystic', 'shield-knight', 'thunder-valkyrie', 'star-mage', 'frost-queen'] },
  // 7-2's jelly shell needs burst; the blade interrupts the gulp, the priest cleanses, and the gunner's piercer is the only
  // burst quick skill (the blade's burst is its ultimate). 7-2 is tuned now (Normal skilled wins every run), so this party still wins with or without it.
  'ember-gunner': { bossId: 'sticky-slime', partyIds: ['ember-gunner', 'shield-knight', 'dawn-priest', 'shadow-blade', 'star-mage'] },
};

// The §5.1 skilled profile on one boss; every run shares the seed so the three party/variant settings are compared fairly.
export function simulateVariantShowcase({ heroId, runs, seed = DEFAULT_SEED, variantDefs, bossDef }) {
  const showcase = VARIANT_SHOWCASES[heroId];
  if (!showcase) throw new Error(`No variant showcase for ${heroId}`);
  const { bossId, partyIds } = showcase;
  const run = (ids, skillVariants) => simulateMany({
    runs, seed, bossId, bossDef, partyIds: ids, level: BOSS_BY_ID[bossId].recommendedLevel, policy: SKILLED_POLICY,
    skillLevels: [SKILL_LEVEL, SKILL_LEVEL], unlockedCombos: combosUnlockedBefore(bossId), skillVariants, variantDefs,
  }).winRate;
  const variantWinRate = run(partyIds, [heroId]);
  const baseWinRate = run(partyIds, []);
  const defaultWinRate = run(DEFAULT_PARTIES[bossId], []);
  return {
    variantWinRate, baseWinRate, defaultWinRate,
    variantVsDefault: variantWinRate - defaultWinRate, variantGain: variantWinRate - baseWinRate,
  };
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
