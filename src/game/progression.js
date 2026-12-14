import { HERO_BY_ID } from '../data/heroes.js';
import { BOSSES } from '../data/bosses.js';
import {
  CHAPTER_LEVEL_CAPS, XP_BASE, XP_PER_LEVEL, LOSS_XP_RATIO, STAR_SKILL_POINTS,
  SKILL_MAX_LEVEL, SKILL_UPGRADE_COST, ASSIST_LOSS_STREAK, INSPIRE_MAX_STACKS,
} from '../data/progression.js';
import { SKILL_COUNT } from '../data/vocab.js';
import { DIFFICULTY_HARD, DIFFICULTY_NORMAL } from '../data/hard.js';
import { normalizeDifficulty } from './difficulty.js';

export function xpToNext(level) {
  return XP_BASE + XP_PER_LEVEL * (level - 1);
}

export function levelCap(save) {
  const cleared = BOSSES.filter((boss) => boss.chapterBoss && save.bosses[boss.id]?.cleared).length;
  return CHAPTER_LEVEL_CAPS[Math.min(cleared, CHAPTER_LEVEL_CAPS.length - 1)];
}

export function isBossUnlocked(save, bossId) {
  const index = BOSSES.findIndex((boss) => boss.id === bossId);
  if (index < 0) return false;
  return index === 0 || Boolean(save.bosses[BOSSES[index - 1].id]?.cleared);
}

export function inspireStacksFor(lossStreak) {
  return Math.min(Math.max(lossStreak - ASSIST_LOSS_STREAK + 1, 0), INSPIRE_MAX_STACKS);
}

export function assistsOffered(lossStreak) {
  return lossStreak >= ASSIST_LOSS_STREAK;
}

function addXp(save, gained) {
  const cap = levelCap(save);
  let { teamLevel: level, xp } = save;
  xp += gained;
  while (level < cap && xp >= xpToNext(level)) {
    xp -= xpToNext(level);
    level += 1;
  }
  if (level >= cap) xp = Math.min(xp, xpToNext(level) - 1);
  return { teamLevel: level, xp, levelsGained: level - save.teamLevel };
}

function recordBoss(prev, won, stars) {
  return {
    cleared: prev.cleared || won,
    stars: prev.stars.map((had, i) => had || (won && Boolean(stars[i]))),
    lossStreak: won ? 0 : prev.lossStreak + 1,
    attempts: prev.attempts + 1,
    hard: prev.hard,
  };
}

function firstClearUnlocks(save, bossDef) {
  const { unlockHero, unlockFeature, unlockFormations = [], unlockCombos = [] } = bossDef.rewards;
  const owned = save.unlockedFormations ?? [];
  const ownedCombos = save.unlockedCombos ?? [];
  return {
    formations: unlockFormations.filter((id) => !owned.includes(id)),
    combos: unlockCombos.filter((id) => !ownedCombos.includes(id)),
    heroes: unlockHero && !save.heroes[unlockHero]?.unlocked ? [unlockHero] : [],
    features: unlockFeature && !save.features[unlockFeature] ? [unlockFeature] : [],
  };
}

// 陣形選單是否已開放(至少解鎖過一個陣形)
export function formationsUnlocked(save) {
  return (save?.unlockedFormations?.length ?? 0) > 0;
}

export function isHardUnlocked(save, bossId) {
  return Boolean(BOSSES.some((boss) => boss.id === bossId) && save.bosses[bossId]?.cleared === true);
}

// Hard only when it was asked for and the boss's Normal is already cleared.
export function battleDifficulty(save, bossId, requested) {
  return normalizeDifficulty(requested) === DIFFICULTY_HARD && isHardUnlocked(save, bossId)
    ? DIFFICULTY_HARD : DIFFICULTY_NORMAL;
}

function recordHard(prev, won, stars) {
  return {
    cleared: prev.cleared || won,
    stars: prev.stars.map((had, i) => had || (won && Boolean(stars[i]))),
    attempts: prev.attempts + 1,
  };
}

// Hard pays xp and one skill point per new Hard star; it never touches the Normal record, unlocks or level cap.
function applyHardResult(save, bossDef, result, stars, now) {
  const won = result.outcome === 'win';
  const prevBoss = save.bosses[bossDef.id];
  const prev = prevBoss.hard;
  const hard = recordHard(prev, won, stars);
  const newStarCount = hard.stars.filter((s, i) => s && !prev.stars[i]).length;
  const xpGained = won ? bossDef.rewards.xp : Math.floor(bossDef.rewards.xp * LOSS_XP_RATIO);
  const skillPointsGained = newStarCount * STAR_SKILL_POINTS;
  const withBoss = { ...save, bosses: { ...save.bosses, [bossDef.id]: { ...prevBoss, hard } } };
  const grown = addXp(withBoss, xpGained);
  return {
    save: {
      ...withBoss, teamLevel: grown.teamLevel, xp: grown.xp,
      skillPoints: save.skillPoints + skillPointsGained,
      lastParty: [...result.partyIds], updatedAt: now, dirtySinceExport: true,
    },
    summary: {
      difficulty: DIFFICULTY_HARD, xpGained, levelsGained: grown.levelsGained, newStarCount, skillPointsGained,
      firstClear: false, unlockedHeroes: [], unlockedFeatures: [],
      unlocks: { formations: [], combos: [] }, firstFormationUnlock: false, levelCapLifted: false,
    },
  };
}

export function applyBattleResult(save, bossDef, result, stars, now, difficulty = DIFFICULTY_NORMAL) {
  if (battleDifficulty(save, bossDef.id, difficulty) === DIFFICULTY_HARD) {
    return applyHardResult(save, bossDef, result, stars, now);
  }
  const won = result.outcome === 'win';
  const prev = save.bosses[bossDef.id];
  const firstClear = won && !prev.cleared;
  const boss = recordBoss(prev, won, stars);
  const newStarCount = boss.stars.filter((s, i) => s && !prev.stars[i]).length;
  const xpGained = won ? bossDef.rewards.xp : Math.floor(bossDef.rewards.xp * LOSS_XP_RATIO);
  const skillPointsGained = newStarCount * STAR_SKILL_POINTS + (firstClear ? bossDef.rewards.skillPoints : 0);
  const unlocks = firstClear ? firstClearUnlocks(save, bossDef) : { heroes: [], features: [], formations: [], combos: [] };

  const withBoss = { ...save, bosses: { ...save.bosses, [bossDef.id]: boss } };
  const grown = addXp(withBoss, xpGained);
  const heroes = { ...save.heroes };
  for (const id of unlocks.heroes) heroes[id] = { ...heroes[id], unlocked: true };
  const features = { ...save.features };
  for (const name of unlocks.features) features[name] = true;
  const unlockedFormations = [...(save.unlockedFormations ?? []), ...unlocks.formations];
  const unlockedCombos = [...(save.unlockedCombos ?? []), ...unlocks.combos];

  return {
    save: {
      ...withBoss, heroes, features, unlockedFormations, unlockedCombos,
      teamLevel: grown.teamLevel, xp: grown.xp,
      skillPoints: save.skillPoints + skillPointsGained,
      lastParty: [...result.partyIds], updatedAt: now, dirtySinceExport: true,
    },
    summary: {
      difficulty: DIFFICULTY_NORMAL, xpGained, levelsGained: grown.levelsGained, newStarCount, skillPointsGained, firstClear,
      unlockedHeroes: unlocks.heroes, unlockedFeatures: unlocks.features,
      unlocks: { formations: unlocks.formations, combos: unlocks.combos },
      firstFormationUnlock: unlocks.formations.length > 0 && !formationsUnlocked(save),
      levelCapLifted: firstClear && bossDef.rewards.liftsLevelCap === true,
    },
  };
}

export function upgradeSkill(save, heroId, skillIndex) {
  const record = save.heroes[heroId];
  const validIndex = Number.isInteger(skillIndex) && skillIndex >= 0 && skillIndex < SKILL_COUNT;
  if (!HERO_BY_ID[heroId] || !record || !validIndex) return { ok: false, reason: 'unknown' };
  if (!save.features.skillUpgrade || !record.unlocked) return { ok: false, reason: 'locked' };
  const current = record.skillLevels[skillIndex];
  if (current >= SKILL_MAX_LEVEL) return { ok: false, reason: 'maxLevel' };
  const cost = SKILL_UPGRADE_COST[current + 1];
  if (save.skillPoints < cost) return { ok: false, reason: 'points' };
  const skillLevels = record.skillLevels.map((lv, i) => (i === skillIndex ? lv + 1 : lv));
  return {
    ok: true,
    save: {
      ...save, skillPoints: save.skillPoints - cost, dirtySinceExport: true,
      heroes: { ...save.heroes, [heroId]: { ...record, skillLevels } },
    },
  };
}
