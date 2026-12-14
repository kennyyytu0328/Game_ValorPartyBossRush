import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { COMBOS } from '../../src/data/combos.js';
import { FORMATIONS } from '../../src/data/formations.js';
import { DIFFICULTY_HARD } from '../../src/data/hard.js';
import { POLICIES } from './policies.mjs';
import { simulateMany, DEFAULT_PARTIES, combosUnlockedBefore } from './runner.mjs';

const VETERAN_SKILL_LEVEL = 3;
const ARRIVAL_SKILL_LEVEL = 1;
const DEFAULT_SEED = 1;

export const VETERAN = {
  skillLevels: [VETERAN_SKILL_LEVEL, VETERAN_SKILL_LEVEL],
  policy: { ...POLICIES.skilled, useCombos: true },
  unlockedCombos: COMBOS.filter((c) => c.requiresUnlock).map((c) => c.id),
};

// Defense-combo pairs: holy-bulwark = shield-knight + dawn-priest, aurora-veil = glacier-paladin + aurora-oracle,
// song-of-life = forest-guardian + starlight-bard, seraph-guard = seraph-healer + shield-knight.
// The first party of each boss holds a defense pair; a second one tries the offensive combos.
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

function profileOptions(profile, bossId) {
  if (profile === 'arrival') {
    return {
      skillLevels: [ARRIVAL_SKILL_LEVEL, ARRIVAL_SKILL_LEVEL], policy: POLICIES.skilled,
      unlockedCombos: combosUnlockedBefore(bossId), parties: [DEFAULT_PARTIES[bossId]],
    };
  }
  const { skillLevels, policy, unlockedCombos } = VETERAN;
  return { skillLevels, policy, unlockedCombos, parties: HARD_PARTIES[bossId] };
}

export function simulateHard({ bossId, profile = 'veteran', runs, seed = DEFAULT_SEED, level, formation, partyIds }) {
  const { parties, ...rest } = profileOptions(profile, bossId);
  const teamLevel = level ?? BOSS_BY_ID[bossId].recommendedLevel;
  const candidates = partyIds ? [partyIds] : parties;
  let best = null;
  for (const ids of candidates) {
    const result = simulateMany({
      ...rest, runs, seed, bossId, level: teamLevel, formation, partyIds: ids, difficulty: DIFFICULTY_HARD,
    });
    if (!best || result.winRate > best.winRate) best = { ...result, partyIds: ids };
  }
  return best;
}

// Best veteran result over every start -> afterTransform pair (the boss's phase change sends the second formation).
export function bestSwitch(bossId, runs, seed = DEFAULT_SEED) {
  const partyIds = simulateHard({ bossId, profile: 'veteran', runs, seed }).partyIds;
  let best = null;
  for (const start of FORMATIONS) {
    for (const after of FORMATIONS) {
      if (start.id === after.id) continue;
      const formation = { start: start.id, afterTransform: after.id };
      const result = { ...simulateHard({ bossId, profile: 'veteran', runs, seed, partyIds, formation }), formation };
      if (!best || result.winRate > best.winRate) best = result;
    }
  }
  return best;
}

// Best veteran result with one formation held for the whole fight.
export function bestStatic(bossId, runs, seed = DEFAULT_SEED) {
  let best = null;
  for (const f of FORMATIONS) {
    const formation = { start: f.id };
    const result = { ...simulateHard({ bossId, profile: 'veteran', runs, seed, formation }), formation };
    if (!best || result.winRate > best.winRate) best = result;
  }
  return best;
}
