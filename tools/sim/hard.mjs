import { BOSSES, BOSS_BY_ID } from '../../src/data/bosses.js';
import { COMBOS } from '../../src/data/combos.js';
import { FORMATIONS } from '../../src/data/formations.js';
import { DIFFICULTY_HARD } from '../../src/data/hard.js';
import { POLICIES } from './policies.mjs';
import { simulateMany, DEFAULT_PARTIES, combosUnlockedBefore } from './runner.mjs';

// Valor Strike is simulated from chapter 7 on; the Hard 1-6 balance tests run with it off.
export const VALOR_SIM_CHAPTER = 7;
export const valorDefault = (bossId) => BOSS_BY_ID[bossId].chapter >= VALOR_SIM_CHAPTER;
const VETERAN_SKILL_LEVEL = 3;
const ARRIVAL_SKILL_LEVEL = 1;
// A player who came back after upgrading: the arrival party, but with fully upgraded skills.
const RETURNING_SKILL_LEVEL = 3;
const DEFAULT_SEED = 1;
// Two people occasionally miss a response (95%) and react between ~0.2 and ~0.8 s (0.5 s +/- 0.3 s).
const VETERAN_RESPOND_CHANCE = 0.95;
const VETERAN_REACTION_JITTER = 0.6;

export const VETERAN = {
  skillLevels: [VETERAN_SKILL_LEVEL, VETERAN_SKILL_LEVEL],
  policy: { ...POLICIES.skilled, useCombos: true, respondChance: VETERAN_RESPOND_CHANCE, reactionJitter: VETERAN_REACTION_JITTER },
  unlockedCombos: COMBOS.filter((c) => c.requiresUnlock).map((c) => c.id),
};

// Defense-combo pairs: holy-bulwark = shield-knight + dawn-priest, aurora-veil = glacier-paladin + aurora-oracle,
// song-of-life = forest-guardian + starlight-bard, seraph-guard = seraph-healer + shield-knight.
// Every boss has at least one party holding a defense pair; the other party is an alternative (another pair or offensive combos).
export const HARD_PARTIES = {
  'stone-golem': [
    ['shield-knight', 'dawn-priest', 'flame-swordsman', 'star-mage', 'shadow-blade'],
    ['shield-knight', 'dawn-priest', 'flame-swordsman', 'star-mage', 'gale-ranger'],
  ],
  'spore-king': [
    ['shield-knight', 'dawn-priest', 'flame-swordsman', 'star-mage', 'shadow-blade'],
    ['shield-knight', 'seraph-healer', 'flame-swordsman', 'star-mage', 'gale-ranger'],
  ],
  'goblin-chief': [
    ['shield-knight', 'dawn-priest', 'shadow-blade', 'star-mage', 'flame-swordsman'],
    ['shield-knight', 'dawn-priest', 'shadow-blade', 'star-mage', 'frost-queen'],
  ],
  'lava-colossus': [
    ['shield-knight', 'dawn-priest', 'star-mage', 'shadow-blade', 'storm-duelist'],
    ['shield-knight', 'dawn-priest', 'flame-swordsman', 'star-mage', 'shadow-blade'],
  ],
  'flame-shaman': [
    ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'star-mage', 'flame-swordsman'],
    ['shield-knight', 'dawn-priest', 'shadow-blade', 'star-mage', 'flame-swordsman'],
  ],
  'magma-dragon': [
    ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'star-mage', 'flame-swordsman'],
    ['glacier-paladin', 'aurora-oracle', 'thunder-valkyrie', 'star-mage', 'flame-swordsman'],
  ],
  'frost-yeti': [
    ['shield-knight', 'dawn-priest', 'star-mage', 'frost-queen', 'gale-ranger'],
    ['shield-knight', 'dawn-priest', 'flame-swordsman', 'star-mage', 'frost-queen'],
  ],
  'ice-lich': [
    ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'star-mage', 'storm-duelist'],
    ['shield-knight', 'dawn-priest', 'winter-berserker', 'star-mage', 'storm-duelist'],
  ],
  'frost-wyrm': [
    ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'star-mage', 'frost-queen'],
    ['glacier-paladin', 'aurora-oracle', 'thunder-valkyrie', 'frost-queen', 'star-mage'],
  ],
  'abyss-gargoyle': [
    ['glacier-paladin', 'aurora-oracle', 'star-mage', 'frost-queen', 'storm-duelist'],
    ['shield-knight', 'dawn-priest', 'star-mage', 'frost-queen', 'gale-ranger'],
  ],
  'abyss-assassin': [
    ['shield-knight', 'dawn-priest', 'shadow-blade', 'storm-duelist', 'star-mage'],
    ['seraph-healer', 'shield-knight', 'shadow-blade', 'storm-duelist', 'star-mage'],
  ],
  'void-mage': [ // both answer the blast with a defense pair (aurora-oracle with glacier-paladin, seraph-healer with shield-knight)
    ['aurora-oracle', 'curse-breaker', 'glacier-paladin', 'storm-duelist', 'thunder-valkyrie'],
    ['seraph-healer', 'shield-knight', 'curse-breaker', 'thunder-valkyrie', 'storm-duelist'],
  ],
  'temple-warden': [
    ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'star-mage', 'storm-duelist'],
    ['glacier-paladin', 'aurora-oracle', 'thunder-valkyrie', 'shadow-blade', 'storm-duelist'],
  ],
  'storm-hawk-knight': [
    ['shield-knight', 'dawn-priest', 'star-mage', 'frost-queen', 'thunder-valkyrie'],
    ['glacier-paladin', 'aurora-oracle', 'star-mage', 'frost-queen', 'thunder-valkyrie'],
  ],
  'fallen-angel': [ // both answer the judgment with aurora-oracle and glacier-paladin as the line
    ['glacier-paladin', 'aurora-oracle', 'thunder-valkyrie', 'storm-duelist', 'star-mage'],
    ['glacier-paladin', 'aurora-oracle', 'thunder-valkyrie', 'shadow-blade', 'star-mage'],
  ],
  'coral-crab': [
    ['shield-knight', 'dawn-priest', 'star-mage', 'frost-queen', 'thunder-valkyrie'],
    ['seraph-healer', 'shield-knight', 'star-mage', 'frost-queen', 'thunder-valkyrie'],
  ],
  'abyss-siren': [
    ['forest-guardian', 'starlight-bard', 'star-mage', 'frost-queen', 'storm-duelist'],
    ['glacier-paladin', 'aurora-oracle', 'star-mage', 'frost-queen', 'storm-duelist'],
  ],
  'abyss-leviathan': [
    ['glacier-paladin', 'aurora-oracle', 'thunder-valkyrie', 'shadow-blade', 'star-mage'],
    ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'storm-duelist', 'shadow-blade'],
  ],
  'bog-crocodile': [
    ['shield-knight', 'dawn-priest', 'star-mage', 'frost-queen', 'thunder-valkyrie'],
    ['glacier-paladin', 'aurora-oracle', 'star-mage', 'frost-queen', 'thunder-valkyrie'],
  ],
  'sticky-slime': [
    ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'shadow-blade', 'star-mage'],
    ['curse-breaker', 'glacier-paladin', 'thunder-valkyrie', 'storm-duelist', 'winter-berserker'],
  ],
  'plague-matron': [
    ['shield-knight', 'dawn-priest', 'star-mage', 'frost-queen', 'thunder-valkyrie'],
    ['curse-breaker', 'glacier-paladin', 'star-mage', 'storm-duelist', 'thunder-valkyrie'],
  ],
};

// Parties a player can actually own after clearing the boss on Normal: the starters plus every first-clear hero reward up to
// and including that boss (Hard needs Normal cleared, so the boss's own reward is already in hand). One or two per boss, each
// covering what the boss requires; the better of the two counts. Ownership is derived from the data in the tests.
export const OWNED_PARTIES = {
  'stone-golem': [ // forest-guardian heals and mitigates beside the knight
    ['dawn-priest', 'forest-guardian', 'gale-ranger', 'shield-knight', 'star-mage'],
    ['dawn-priest', 'forest-guardian', 'shadow-blade', 'shield-knight', 'star-mage'],
  ],
  'spore-king': [ // priest and forest-guardian heal; flame-swordsman with gale-ranger, shadow-blade or the mages carry the damage
    ['dawn-priest', 'flame-swordsman', 'forest-guardian', 'gale-ranger', 'shadow-blade'],
    ['dawn-priest', 'flame-swordsman', 'forest-guardian', 'frost-queen', 'star-mage'],
  ],
  'goblin-chief': [ // shadow-blade interrupts, frost-queen and the knight hold the line
    ['dawn-priest', 'frost-queen', 'gale-ranger', 'shadow-blade', 'shield-knight'],
    ['dawn-priest', 'flame-swordsman', 'frost-queen', 'shadow-blade', 'star-mage'],
  ],
  'lava-colossus': [ // knight and bard mitigate, mages burst
    ['dawn-priest', 'frost-queen', 'shield-knight', 'star-mage', 'starlight-bard'],
    ['dawn-priest', 'frost-queen', 'gale-ranger', 'shield-knight', 'starlight-bard'],
  ],
  'flame-shaman': [ // shadow-blade interrupts, bard and priest heal
    ['dawn-priest', 'forest-guardian', 'frost-queen', 'shadow-blade', 'starlight-bard'],
    ['dawn-priest', 'frost-queen', 'shadow-blade', 'shield-knight', 'starlight-bard'],
  ],
  'magma-dragon': [ // thunder-valkyrie interrupts, three supports keep everyone up
    ['dawn-priest', 'forest-guardian', 'starlight-bard', 'storm-duelist', 'thunder-valkyrie'],
    ['dawn-priest', 'flame-swordsman', 'forest-guardian', 'gale-ranger', 'thunder-valkyrie'],
  ],
  'frost-yeti': [ // forest-guardian and priest heal, three damage dealers
    ['dawn-priest', 'flame-swordsman', 'forest-guardian', 'gale-ranger', 'star-mage'],
    ['dawn-priest', 'flame-swordsman', 'forest-guardian', 'star-mage', 'storm-duelist'],
  ],
  'ice-lich': [ // aurora-oracle or forest-guardian heals; interrupts from thunder-valkyrie or shadow-blade
    ['aurora-oracle', 'frost-queen', 'glacier-paladin', 'storm-duelist', 'thunder-valkyrie'],
    ['flame-swordsman', 'forest-guardian', 'shadow-blade', 'starlight-bard', 'storm-duelist'],
  ],
  'frost-wyrm': [ // aurora-oracle cleanses and heals, thunder-valkyrie interrupts
    ['aurora-oracle', 'dawn-priest', 'gale-ranger', 'storm-duelist', 'thunder-valkyrie'],
    ['aurora-oracle', 'flame-swordsman', 'shadow-blade', 'starlight-bard', 'storm-duelist'],
  ],
  'abyss-gargoyle': [ // aurora-oracle and glacier-paladin hold the line
    ['aurora-oracle', 'glacier-paladin', 'shadow-blade', 'shield-knight', 'storm-duelist'],
    ['aurora-oracle', 'forest-guardian', 'glacier-paladin', 'star-mage', 'storm-duelist'],
  ],
  'abyss-assassin': [ // aurora-oracle heals and cleanses, starlight-bard mitigates; storm-duelist, thunder-valkyrie and winter-berserker burst
    ['aurora-oracle', 'ember-gunner', 'shield-knight', 'starlight-bard', 'storm-duelist'],
    ['aurora-oracle', 'forest-guardian', 'starlight-bard', 'thunder-valkyrie', 'winter-berserker'],
  ],
  'void-mage': [ // interrupt from thunder-valkyrie, cleanse from the priest or curse-breaker
    ['dawn-priest', 'shield-knight', 'star-mage', 'storm-duelist', 'thunder-valkyrie'],
    ['aurora-oracle', 'curse-breaker', 'glacier-paladin', 'storm-duelist', 'thunder-valkyrie'],
  ],
  'temple-warden': [ // aurora-oracle and glacier-paladin hold the line; interrupt from shadow-blade or thunder-valkyrie
    ['aurora-oracle', 'forest-guardian', 'starlight-bard', 'thunder-valkyrie', 'void-walker'],
    ['aurora-oracle', 'frost-queen', 'glacier-paladin', 'thunder-valkyrie', 'void-walker'],
  ],
  'storm-hawk-knight': [ // aurora-oracle and glacier-paladin hold the line, frost-queen and flame-swordsman sweep
    ['aurora-oracle', 'frost-queen', 'glacier-paladin', 'thunder-valkyrie', 'void-walker'],
    ['aurora-oracle', 'flame-swordsman', 'gale-ranger', 'glacier-paladin', 'thunder-valkyrie'],
  ],
  'fallen-angel': [ // interrupt from thunder-valkyrie, aurora-oracle and glacier-paladin as the line
    ['aurora-oracle', 'glacier-paladin', 'storm-duelist', 'thunder-valkyrie', 'star-mage'],
    ['dawn-priest', 'shadow-blade', 'shield-knight', 'storm-duelist', 'thunder-valkyrie'],
  ],
  'coral-crab': [ // aurora-oracle with glacier-paladin (aurora-veil is unlocked by this clear)
    ['aurora-oracle', 'forest-guardian', 'frost-queen', 'glacier-paladin', 'star-mage'],
    ['aurora-oracle', 'moon-mystic', 'shield-knight', 'starlight-bard', 'void-walker'],
  ],
  'abyss-siren': [ // cleanse from forest-guardian, the priest or glacier-paladin; aoe from frost-queen and star-mage
    ['dawn-priest', 'forest-guardian', 'frost-queen', 'seraph-healer', 'void-walker'],
    ['frost-queen', 'glacier-paladin', 'seraph-healer', 'star-mage', 'starlight-bard'],
  ],
  'abyss-leviathan': [ // glacier-paladin and aurora-oracle as the line, interrupt from thunder-valkyrie
    ['aurora-oracle', 'glacier-paladin', 'shadow-blade', 'storm-duelist', 'thunder-valkyrie'],
    ['dawn-priest', 'shadow-blade', 'shield-knight', 'storm-duelist', 'thunder-valkyrie'],
  ],
  'bog-crocodile': [ // every hero is owned by now; aurora-oracle with glacier-paladin, or the priest with the knight; frost-queen and star-mage sweep the leeches
    ['aurora-oracle', 'frost-queen', 'glacier-paladin', 'star-mage', 'thunder-valkyrie'],
    ['dawn-priest', 'frost-queen', 'shield-knight', 'star-mage', 'storm-duelist'],
  ],
  'sticky-slime': [ // every hero is owned by now; interrupt from thunder-valkyrie and shadow-blade, cleanse from the priest or aurora-oracle with glacier-paladin
    ['dawn-priest', 'shadow-blade', 'shield-knight', 'storm-duelist', 'thunder-valkyrie'],
    ['aurora-oracle', 'glacier-paladin', 'shadow-blade', 'thunder-valkyrie', 'winter-berserker'],
  ],
  'plague-matron': [ // every hero but the jaguar is owned by now; cleanse and mitigation from the priest with the knight, or the oracle with the paladin; the mages sweep
    ['dawn-priest', 'shield-knight', 'star-mage', 'frost-queen', 'thunder-valkyrie'],
    ['aurora-oracle', 'glacier-paladin', 'star-mage', 'storm-duelist', 'thunder-valkyrie'],
  ],
};

// Combos a player holds once the boss is cleared on Normal: every unlock up to and including the boss's own reward.
export function combosOwnedAt(bossId) {
  const index = BOSSES.findIndex((b) => b.id === bossId);
  return BOSSES.slice(0, index + 1).flatMap((b) => b.rewards.unlockCombos ?? []);
}

// A veteran owns every hero, so the owned parties are candidates too (a party another veteran would simply pick).
const veteranParties = (bossId) => [...HARD_PARTIES[bossId], ...OWNED_PARTIES[bossId]];

const PROFILES = ['veteran', 'owned', 'arrival', 'returning'];
const PROFILE_SKILL_LEVEL = { arrival: ARRIVAL_SKILL_LEVEL, returning: RETURNING_SKILL_LEVEL };

function profileOptions(profile, bossId) {
  if (!PROFILES.includes(profile)) throw new Error(`Unknown sim profile: ${profile}`);
  // The floor: the veteran's skills and policy with only what a player owns at that boss, in the balanced formation.
  if (profile === 'owned') {
    const { skillLevels, policy } = VETERAN;
    return { skillLevels, policy, unlockedCombos: combosOwnedAt(bossId), parties: OWNED_PARTIES[bossId], forceDefaultFormation: true };
  }
  if (profile !== 'veteran') {
    const level = PROFILE_SKILL_LEVEL[profile];
    return {
      skillLevels: [level, level], policy: POLICIES.skilled,
      unlockedCombos: combosUnlockedBefore(bossId), parties: [DEFAULT_PARTIES[bossId]],
    };
  }
  const { skillLevels, policy, unlockedCombos } = VETERAN;
  return { skillLevels, policy, unlockedCombos, parties: veteranParties(bossId) };
}

// Win rate first, three-star rate breaks a tie; the earlier candidate keeps an exact tie.
const isBetter = (a, b) => !b || a.winRate > b.winRate || (a.winRate === b.winRate && a.threeStarRate > b.threeStarRate);

// One result per candidate party (all of them, in order).
function partyResults({ bossId, profile, runs, seed, level, formation, partyIds, bossDef, valorStrike = valorDefault(bossId), valorMax }) {
  const { parties, forceDefaultFormation, ...rest } = profileOptions(profile, bossId);
  const teamLevel = level ?? BOSS_BY_ID[bossId].recommendedLevel;
  const heldFormation = forceDefaultFormation ? undefined : formation;
  return (partyIds ? [partyIds] : parties).map((ids) => ({
    ...simulateMany({
      ...rest, runs, seed, bossId, level: teamLevel, formation: heldFormation, partyIds: ids, difficulty: DIFFICULTY_HARD, bossDef, valorStrike, valorMax,
    }),
    partyIds: ids,
  }));
}

const pickBest = (results) => results.reduce((best, r) => (isBetter(r, best) ? r : best), null);

export function simulateHard({
  bossId, profile = 'veteran', runs, seed = DEFAULT_SEED, level, formation, partyIds, bossDef, valorMax,
  valorStrike,
}) {
  return pickBest(partyResults({ bossId, profile, runs, seed, level, formation, partyIds, bossDef, valorStrike, valorMax }));
}

// Ranking stays win rate then three-star rate; maxThreeStarRate is the best three-star rate over every
// formation and party tried, so "a third star is reachable" does not depend on which candidate won the ranking.
function bestOver(bossId, runs, seed, formations, extra = {}) {
  let best = null;
  let maxThreeStarRate = 0;
  for (const formation of formations) {
    const results = partyResults({ bossId, profile: 'veteran', runs, seed, formation, ...extra });
    maxThreeStarRate = Math.max(maxThreeStarRate, ...results.map((r) => r.threeStarRate));
    const result = { ...pickBest(results), formation };
    if (isBetter(result, best)) best = result;
  }
  return { ...best, maxThreeStarRate };
}

// Best veteran result over every start -> afterTransform pair (the phase change sends the second formation).
// Each pair tries every HARD_PARTIES party, like bestStatic.
export function bestSwitch(bossId, runs, seed = DEFAULT_SEED, extra = {}) {
  const pairs = FORMATIONS.flatMap((start) => FORMATIONS
    .filter((after) => after.id !== start.id).map((after) => ({ start: start.id, afterTransform: after.id })));
  return bestOver(bossId, runs, seed, pairs, extra);
}

// Best veteran result with one formation held for the whole fight.
// `extra` may carry bossDef, valorStrike and valorMax (the tuner's candidate boss).
export function bestStatic(bossId, runs, seed = DEFAULT_SEED, extra = {}) {
  return bestOver(bossId, runs, seed, FORMATIONS.map((f) => ({ start: f.id })), extra);
}
