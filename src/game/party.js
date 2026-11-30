import { HERO_BY_ID } from '../data/heroes.js';
import { BOSS_BY_ID } from '../data/bosses.js';
import { ROLES } from '../data/vocab.js';
import { GROWTH_PER_LEVEL, INSPIRE_PER_STACK } from '../data/progression.js';

export const PARTY_SIZE = 5;

export function validateParty(save, partyIds) {
  if (!Array.isArray(partyIds) || partyIds.length !== PARTY_SIZE) return { ok: false, reason: 'size' };
  if (partyIds.some((id) => !HERO_BY_ID[id])) return { ok: false, reason: 'unknown' };
  if (partyIds.some((id) => !save.heroes[id]?.unlocked)) return { ok: false, reason: 'locked' };
  if (new Set(partyIds).size !== partyIds.length) return { ok: false, reason: 'duplicate' };
  return { ok: true };
}

export function roleDistribution(partyIds) {
  const counts = Object.fromEntries(ROLES.map((role) => [role, 0]));
  for (const id of partyIds) {
    const role = HERO_BY_ID[id]?.role;
    if (role in counts) counts[role] += 1;
  }
  return counts;
}

export function partyCoverage(partyIds, bossDef) {
  const covered = new Set();
  for (const id of partyIds) {
    for (const skill of HERO_BY_ID[id]?.skills ?? []) skill.responds.forEach((r) => covered.add(r));
  }
  return { missingRequired: bossDef.info.required.filter((r) => !covered.has(r)) };
}

export function heroStatsAtLevel(heroDef, level) {
  const factor = 1 + GROWTH_PER_LEVEL * (level - 1);
  return { maxHp: Math.round(heroDef.base.hp * factor), atk: Math.round(heroDef.base.atk * factor) };
}

export function usableLastParty(save) {
  return validateParty(save, save.lastParty).ok ? [...save.lastParty] : null;
}

export function buildBattleConfig({ save, bossId, partyIds, inspireStacks, seed }) {
  const inspire = 1 + INSPIRE_PER_STACK * inspireStacks;
  const heroes = partyIds.map((id) => {
    const def = HERO_BY_ID[id];
    const stats = heroStatsAtLevel(def, save.teamLevel);
    return {
      def,
      maxHp: Math.round(stats.maxHp * inspire),
      atk: Math.round(stats.atk * inspire),
      skillLevels: [...save.heroes[id].skillLevels],
    };
  });
  return { seed, heroes, boss: BOSS_BY_ID[bossId] };
}
