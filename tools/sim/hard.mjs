import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { COMBOS } from '../../src/data/combos.js';
import { FORMATIONS } from '../../src/data/formations.js';
import { DIFFICULTY_HARD } from '../../src/data/hard.js';
import { POLICIES } from './policies.mjs';
import { simulateMany, DEFAULT_PARTIES, combosUnlockedBefore } from './runner.mjs';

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
  'void-mage': [
    ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'storm-duelist', 'star-mage'],
    ['forest-guardian', 'starlight-bard', 'thunder-valkyrie', 'curse-breaker', 'storm-duelist'],
  ],
  'temple-warden': [
    ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'star-mage', 'storm-duelist'],
    ['glacier-paladin', 'aurora-oracle', 'thunder-valkyrie', 'shadow-blade', 'storm-duelist'],
  ],
  'storm-hawk-knight': [
    ['shield-knight', 'dawn-priest', 'star-mage', 'frost-queen', 'thunder-valkyrie'],
    ['glacier-paladin', 'aurora-oracle', 'star-mage', 'frost-queen', 'thunder-valkyrie'],
  ],
  'fallen-angel': [
    ['glacier-paladin', 'aurora-oracle', 'thunder-valkyrie', 'storm-duelist', 'star-mage'],
    ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'shadow-blade', 'storm-duelist'],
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
    ['glacier-paladin', 'aurora-oracle', 'thunder-valkyrie', 'storm-duelist', 'shadow-blade'],
    ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'storm-duelist', 'shadow-blade'],
  ],
};

const PROFILES = ['veteran', 'arrival', 'returning'];
const PROFILE_SKILL_LEVEL = { arrival: ARRIVAL_SKILL_LEVEL, returning: RETURNING_SKILL_LEVEL };

function profileOptions(profile, bossId) {
  if (!PROFILES.includes(profile)) throw new Error(`Unknown sim profile: ${profile}`);
  if (profile !== 'veteran') {
    const level = PROFILE_SKILL_LEVEL[profile];
    return {
      skillLevels: [level, level], policy: POLICIES.skilled,
      unlockedCombos: combosUnlockedBefore(bossId), parties: [DEFAULT_PARTIES[bossId]],
    };
  }
  const { skillLevels, policy, unlockedCombos } = VETERAN;
  return { skillLevels, policy, unlockedCombos, parties: HARD_PARTIES[bossId] };
}

// Win rate first, three-star rate breaks a tie; the earlier candidate keeps an exact tie.
const isBetter = (a, b) => !b || a.winRate > b.winRate || (a.winRate === b.winRate && a.threeStarRate > b.threeStarRate);

// One result per candidate party (all of them, in order).
function partyResults({ bossId, profile, runs, seed, level, formation, partyIds }) {
  const { parties, ...rest } = profileOptions(profile, bossId);
  const teamLevel = level ?? BOSS_BY_ID[bossId].recommendedLevel;
  return (partyIds ? [partyIds] : parties).map((ids) => ({
    ...simulateMany({ ...rest, runs, seed, bossId, level: teamLevel, formation, partyIds: ids, difficulty: DIFFICULTY_HARD }),
    partyIds: ids,
  }));
}

const pickBest = (results) => results.reduce((best, r) => (isBetter(r, best) ? r : best), null);

export function simulateHard({ bossId, profile = 'veteran', runs, seed = DEFAULT_SEED, level, formation, partyIds }) {
  return pickBest(partyResults({ bossId, profile, runs, seed, level, formation, partyIds }));
}

// Ranking stays win rate then three-star rate; maxThreeStarRate is the best three-star rate over every
// formation and party tried, so "a third star is reachable" does not depend on which candidate won the ranking.
function bestOver(bossId, runs, seed, formations) {
  let best = null;
  let maxThreeStarRate = 0;
  for (const formation of formations) {
    const results = partyResults({ bossId, profile: 'veteran', runs, seed, formation });
    maxThreeStarRate = Math.max(maxThreeStarRate, ...results.map((r) => r.threeStarRate));
    const result = { ...pickBest(results), formation };
    if (isBetter(result, best)) best = result;
  }
  return { ...best, maxThreeStarRate };
}

// Best veteran result over every start -> afterTransform pair (the phase change sends the second formation).
// Each pair tries every HARD_PARTIES party, like bestStatic.
export function bestSwitch(bossId, runs, seed = DEFAULT_SEED) {
  const pairs = FORMATIONS.flatMap((start) => FORMATIONS
    .filter((after) => after.id !== start.id).map((after) => ({ start: start.id, afterTransform: after.id })));
  return bestOver(bossId, runs, seed, pairs);
}

// Best veteran result with one formation held for the whole fight.
export function bestStatic(bossId, runs, seed = DEFAULT_SEED) {
  return bestOver(bossId, runs, seed, FORMATIONS.map((f) => ({ start: f.id })));
}
