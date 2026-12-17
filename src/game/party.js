import { HEROES, HERO_BY_ID, heroDefFor } from '../data/heroes.js';
import { BOSS_BY_ID } from '../data/bosses.js';
import { ROLES, ROLE_ROW, ROLE_TARGET_PRIORITY } from '../data/vocab.js';
import { GROWTH_PER_LEVEL, INSPIRE_PER_STACK } from '../data/progression.js';
import { DIFFICULTY_HARD, DIFFICULTY_NORMAL } from '../data/hard.js';
import { resolveBossDef } from './difficulty.js';
import { battleDifficulty } from './progression.js';
import { DEFAULT_FORMATION_ID, FORMATION_BY_ID } from '../data/formations.js';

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

export const variantsUnlocked = (save) => save?.features?.skillVariants === true;

export function usesVariant(save, heroId) {
  const record = save?.heroes?.[heroId];
  return variantsUnlocked(save) && record?.unlocked === true && record.useVariant === true && !!HERO_BY_ID[heroId]?.variant;
}

// The def a battle uses for this hero: the chosen variant only while the feature is unlocked.
export const battleHeroDef = (save, heroId) => heroDefFor(heroId, usesVariant(save, heroId));

// Stores the choice (it has no effect until the feature is unlocked). Returns a new save.
export function chooseVariant(save, heroId, useVariant) {
  if (!HERO_BY_ID[heroId]) return { ok: false, reason: 'unknown' };
  if (!HERO_BY_ID[heroId].variant) return { ok: false, reason: 'noVariant' };
  if (!save.heroes[heroId]?.unlocked) return { ok: false, reason: 'locked' };
  const heroes = { ...save.heroes, [heroId]: { ...save.heroes[heroId], useVariant: useVariant === true } };
  return { ok: true, save: { ...save, heroes } };
}

export function partyCoverage(partyIds, bossDef, save = null) {
  const covered = new Set();
  for (const id of partyIds) {
    const def = save ? battleHeroDef(save, id) : HERO_BY_ID[id];
    for (const skill of def?.skills ?? []) skill.responds.forEach((r) => covered.add(r));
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

const ROW_ORDER = { front: 0, back: 1 };

function orderKey(id) {
  const def = HERO_BY_ID[id];
  return [ROW_ORDER[ROLE_ROW[def.role]], ROLE_TARGET_PRIORITY[def.role], HEROES.indexOf(def)];
}

// 前排在前、再依被魔王鎖定的優先順序、再依名冊順序;未知 id 保持原順序排在最後
export function orderParty(partyIds) {
  const known = partyIds.filter((id) => HERO_BY_ID[id]);
  const unknown = partyIds.filter((id) => !HERO_BY_ID[id]);
  const sorted = [...known].sort((a, b) => {
    const ka = orderKey(a);
    const kb = orderKey(b);
    return ka[0] - kb[0] || ka[1] - kb[1] || ka[2] - kb[2];
  });
  return [...sorted, ...unknown];
}

// 只接受均衡,或這個存檔已解鎖且確實存在的陣形;其餘一律當均衡
export function resolveFormationId(save, formationId) {
  if (typeof formationId !== 'string' || !FORMATION_BY_ID[formationId]) return DEFAULT_FORMATION_ID;
  const owned = Array.isArray(save?.unlockedFormations) && save.unlockedFormations.includes(formationId);
  return formationId === DEFAULT_FORMATION_ID || owned ? formationId : DEFAULT_FORMATION_ID;
}

export function buildBattleConfig({
  save, bossId, partyIds, inspireStacks, seed, formationId = DEFAULT_FORMATION_ID,
  difficulty = DIFFICULTY_NORMAL, variantHeroIds,
}) {
  const actual = battleDifficulty(save, bossId, difficulty);
  const inspire = actual === DIFFICULTY_HARD ? 1 : 1 + INSPIRE_PER_STACK * inspireStacks;
  const heroes = orderParty(partyIds).map((id) => {
    // Co-op passes the room's list: it, not the save, says who fights with a variant
    const def = Array.isArray(variantHeroIds) ? heroDefFor(id, variantHeroIds.includes(id)) : battleHeroDef(save, id);
    const stats = heroStatsAtLevel(def, save.teamLevel);
    return {
      def,
      maxHp: Math.round(stats.maxHp * inspire),
      atk: Math.round(stats.atk * inspire),
      skillLevels: [...save.heroes[id].skillLevels],
    };
  });
  return {
    seed, heroes,
    boss: resolveBossDef(BOSS_BY_ID[bossId], { difficulty: actual, teamLevel: save.teamLevel }),
    formationId: resolveFormationId(save, formationId),
    unlockedCombos: [...(save.unlockedCombos ?? [])],
    valor: { enabled: actual === DIFFICULTY_HARD && save.features?.valorStrike === true, needsConfirm: false },
  };
}
