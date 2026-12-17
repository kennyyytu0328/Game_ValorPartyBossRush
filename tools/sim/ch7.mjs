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
  // 5-1's hymn is interruptible; the skilled profile is all-or-nothing, so each party below was found by a random party search
  // (10 runs, then 60) as one that wins with the variant and loses without it. No other interrupt sits in this party.
  'void-walker': { bossId: 'temple-warden', partyIds: ['glacier-paladin', 'void-walker', 'starlight-bard', 'flame-swordsman', 'curse-breaker'] },
  // 7-1's ambush: no knight, paladin or bard here, so the warden's ward is the only mitigation
  'tide-warden': { bossId: 'bog-crocodile', partyIds: ['tide-warden', 'frost-queen', 'storm-duelist', 'gale-ranger', 'thunder-valkyrie'] },
  // 7-1's leeches need a sweep; the berserker's cleave is the only aoe quick skill (the mage's sweep is her ultimate), found by the same search
  'winter-berserker': { bossId: 'storm-hawk-knight', partyIds: ['winter-berserker', 'thunder-valkyrie', 'ember-gunner', 'starlight-bard', 'star-mage'] },
  // 6-3's wave needs a party guard; no knight, paladin or bard-guard here, so the grove's shelter is the only quick party guard
  'forest-guardian': { bossId: 'abyss-leviathan', partyIds: ['forest-guardian', 'curse-breaker', 'starlight-bard', 'shadow-blade', 'thunder-valkyrie'] },
  // 7-1 needs healing besides the priest and the bard; the knight guards, the mystic's tide is the only heal
  'moon-mystic': { bossId: 'bog-crocodile', partyIds: ['moon-mystic', 'shield-knight', 'thunder-valkyrie', 'star-mage', 'frost-queen'] },
  // 7-2 re-picked: the old party (with shadow-blade) won 100% without the piercer, because the blade's ultimate also answers the shell.
  // Here the priest cleanses, the paladin guards, and the gunner's piercer is the only burst the party has.
  'ember-gunner': { bossId: 'sticky-slime', partyIds: ['ember-gunner', 'gale-ranger', 'dawn-priest', 'glacier-paladin', 'frost-queen'] },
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
