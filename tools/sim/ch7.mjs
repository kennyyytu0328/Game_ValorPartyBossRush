// Chapter 7 "realistic skilled" Normal profile (spec §5.1): the skilled policy with combos, skills at 3,
// the combos unlocked before the boss, level = recommendedLevel, and the best of the candidate parties.
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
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
  // cleanse from the priest or the oracle, mitigation from the knight or the paladin; the mage and the queen sweep, the assassin bursts
  'plague-matron': [
    ['shield-knight', 'dawn-priest', 'star-mage', 'frost-queen', 'storm-duelist'],
    ['glacier-paladin', 'aurora-oracle', 'star-mage', 'frost-queen', 'storm-duelist'],
  ],
};

// Spec 5.2 plague checks. variantCleanse: no native quick cleanse (no oracle, no curse-breaker); the cleanse is the knight's variant,
// and the seraph is a healer that does not cleanse. noCleanse: nothing cleanses at all (no quick, ultimate, combo or variant cleanse). withCleanse is
// noCleanse with one hero (the duelist) swapped for the oracle, so the 20-point gap is measured on near-identical parties.
export const CH7_PLAGUE_PARTIES = {
  variantCleanse: {
    partyIds: ['shield-knight', 'seraph-healer', 'star-mage', 'frost-queen', 'storm-duelist'],
    skillVariants: ['shield-knight'],
  },
  noCleanse: { partyIds: ['tide-warden', 'seraph-healer', 'star-mage', 'frost-queen', 'storm-duelist'] },
  withCleanse: { partyIds: ['tide-warden', 'seraph-healer', 'star-mage', 'frost-queen', 'aurora-oracle'] },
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

// Spec 5.2 plague checks as one measurement: the §5.1 skilled profile on the three CH7_PLAGUE_PARTIES, one shared seed.
export function simulateCh7Plague({ runs, seed = DEFAULT_SEED, bossDef }) {
  const bossId = 'plague-matron';
  const run = ({ partyIds, skillVariants = [] }) => simulateMany({
    runs, seed, bossId, bossDef, partyIds, level: BOSS_BY_ID[bossId].recommendedLevel, policy: SKILLED_POLICY,
    skillLevels: [SKILL_LEVEL, SKILL_LEVEL], unlockedCombos: combosUnlockedBefore(bossId), skillVariants,
  }).winRate;
  const variantCleanseWinRate = run(CH7_PLAGUE_PARTIES.variantCleanse);
  const noCleanseWinRate = run(CH7_PLAGUE_PARTIES.noCleanse);
  const withCleanseWinRate = run(CH7_PLAGUE_PARTIES.withCleanse);
  return { variantCleanseWinRate, noCleanseWinRate, withCleanseWinRate, cleanseGap: withCleanseWinRate - noCleanseWinRate };
}

// One showcase per cold variant hero (spec §7.4): a boss and a party where the variant wins and the original loses. Every hero is
// owned at that boss (checked by the smoke test). Each party was found by a random party search (10 runs, then 60) under the
// all-or-nothing skilled profile; it proves the variant can answer a need, not that players would field the party. The comments
// say what each party really holds, including what it lacks.
export const VARIANT_SHOWCASES = {
  // 5-1 (mitigate, interrupt): the hymn is interruptible. The only interrupt in this party is the void-snap variant (the walker's
  // original quick skill is damage with no interrupt). Paladin and bard cover mitigation and healing; no second interrupter.
  'void-walker': { bossId: 'temple-warden', partyIds: ['glacier-paladin', 'void-walker', 'starlight-bard', 'flame-swordsman', 'curse-breaker'] },
  // 7-1 (mitigate, heal, aoe), the ambush boss: the warden is the party's only tank and its only quick mitigation (no knight, paladin
  // or bard); there is no healer at all. The variant moves the shield from the warden himself to the lowest-HP ally. The mage's
  // sweep is her ultimate; the valkyrie interrupts.
  'tide-warden': { bossId: 'bog-crocodile', partyIds: ['tide-warden', 'frost-queen', 'storm-duelist', 'gale-ranger', 'thunder-valkyrie'] },
  // 5-2 (storm-hawk-knight; mitigate, heal, aoe): the berserker trades his interrupt for an aoe cleave that slows. The party keeps a
  // second interrupter (the valkyrie), and the gunner and mage already sweep (the gunner's quick skill is aoe), so the cleave is
  // an extra sweep, not the only one. No tank and no dedicated healer: the bard's shield-and-heal is all the sustain.
  'winter-berserker': { bossId: 'storm-hawk-knight', partyIds: ['winter-berserker', 'thunder-valkyrie', 'ember-gunner', 'starlight-bard', 'star-mage'] },
  // 6-3 (interrupt, mitigate): the guardian's original quick skill guards only himself; the variant gives the whole party mitigation.
  // The bard's team shield is the only other party-wide quick answer; there is no knight or paladin, and two interrupters
  // (the blade and the valkyrie).
  'forest-guardian': { bossId: 'abyss-leviathan', partyIds: ['forest-guardian', 'curse-breaker', 'starlight-bard', 'shadow-blade', 'thunder-valkyrie'] },
  // 7-1 (mitigate, heal, aoe): the mystic's original quick skill is a small team shield; the variant is the only heal in the
  // party (no priest or bard); the knight guards. Three mages in all; the valkyrie interrupts.
  'moon-mystic': { bossId: 'bog-crocodile', partyIds: ['moon-mystic', 'shield-knight', 'thunder-valkyrie', 'star-mage', 'frost-queen'] },
  // 7-2 (interrupt, cleanse, burst), re-picked: the old party (with shadow-blade) won 100% without the piercer, because the blade's
  // ultimate also answers the shell. Here no quick skill cleanses (the priest heals); the priest's and the paladin's ultimates do, and the paladin guards;
  // the ranger plays her original Triple Shot (only the gunner's variant is on), which does not cleanse.
  // Nothing else but the gunner's piercer is a burst quick skill. The original aoe quick skill is lost, and no hero here has an
  // interrupt skill (the frost-queen only freezes).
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
    valorEarlyRate: balanced.valorEarlyRate, valorFillRate: veteran.valorFillRate, ownedWinRate: owned.winRate, averageFillRate: Math.max(...fills),
  };
}

// Anti-goal check (spec §2): is the variant a real trade? Measured with the average policy, because the skilled profile saturates
// (it wins nearly every boss with either skill, so a variant could never look worse). Skills 3/3, the recommended level, the
// combos unlocked before the boss, the default party with the hero taking the first damage dealer's place.
const TRADEOFF_ROLES = ['fighter', 'assassin', 'mage', 'marksman'];

export function variantTradeoffParty(bossId, heroId) {
  const party = DEFAULT_PARTIES[bossId];
  if (party.includes(heroId)) return party;
  const at = party.findIndex((id) => TRADEOFF_ROLES.includes(HERO_BY_ID[id].role));
  return party.map((id, i) => (i === at ? heroId : id));
}

export function simulateVariantTradeoff({ heroId, bossId, runs, seed = DEFAULT_SEED, variantDefs }) {
  const partyIds = variantTradeoffParty(bossId, heroId);
  const run = (skillVariants) => simulateMany({
    runs, seed, bossId, partyIds, level: BOSS_BY_ID[bossId].recommendedLevel, policy: POLICIES.average,
    skillLevels: [AVERAGE_SKILL_LEVEL, AVERAGE_SKILL_LEVEL], unlockedCombos: combosUnlockedBefore(bossId), skillVariants, variantDefs,
  }).winRate;
  return { bossId, on: run([heroId]), off: run([]) };
}
