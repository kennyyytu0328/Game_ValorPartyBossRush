// Pure view-models for the map, party, and hero screens. No DOM, no mutation.
import { BOSSES } from '../data/bosses.js';
import { HEROES } from '../data/heroes.js';
import { ROLE_LABEL } from '../data/vocab.js';
import { SKILL_MAX_LEVEL, SKILL_UPGRADE_COST } from '../data/progression.js';
import { PARTY_SIZE, partyCoverage, roleDistribution, validateParty } from '../game/party.js';
import { assistsOffered, inspireStacksFor, isBossUnlocked, levelCap } from '../game/progression.js';
import { resolveSkill } from '../engine/skills.js';

const FEATURE_SKILL_UPGRADE = 'skillUpgrade';
const STAR_SLOTS = [0, 1, 2];
const NOT_JOINED_TEXT = '還沒加入';
const POINTS_TEXT = '技能點不夠';
const MAX_TEXT = '已滿級';
const PERCENT = 100;
const CAP_LIFT_TEXT = '打贏本章魔王可以繼續升級';
const CAP_MAX_TEXT = '已經是目前的最高等級';
const MINUS = '−';

// Name of the boss whose first clear grants `value` under rewards[key] (e.g. 'unlockHero').
export function bossNameUnlocking(key, value) {
  const boss = BOSSES.find((b) => b.rewards[key] === value);
  return boss ? boss.name : '';
}

// null when the team is below its level cap; otherwise says whether a boss can still lift the cap.
export function levelCapMessage(save) {
  if (save.teamLevel < levelCap(save)) return null;
  const liftable = BOSSES.some((b) => b.chapterBoss && b.rewards.liftsLevelCap && !save.bosses[b.id]?.cleared);
  return liftable ? CAP_LIFT_TEXT : CAP_MAX_TEXT;
}

export function mapNodes(save) {
  return BOSSES.map((boss) => {
    const record = save.bosses[boss.id];
    let status = 'locked';
    if (record?.cleared) status = 'cleared';
    else if (isBossUnlocked(save, boss.id)) status = 'open';
    return {
      bossId: boss.id,
      chapter: boss.chapter,
      stage: boss.stage,
      name: boss.name,
      status,
      stars: STAR_SLOTS.map((i) => Boolean(record?.stars[i])),
      recommendedLevel: boss.recommendedLevel,
    };
  });
}

export function partyScreenModel(save, bossDef, selectedIds) {
  const selected = new Set(selectedIds);
  const roster = HEROES.map((hero) => ({
    heroId: hero.id,
    name: hero.name,
    role: hero.role,
    roleLabel: ROLE_LABEL[hero.role],
    unlocked: Boolean(save.heroes[hero.id]?.unlocked),
    selected: selected.has(hero.id),
  }));
  const missing = PARTY_SIZE - selectedIds.length;
  return {
    roster,
    distribution: roleDistribution(selectedIds),
    missingRequired: partyCoverage(selectedIds, bossDef).missingRequired,
    canStart: validateParty(save, selectedIds).ok,
    startBlockedText: missing > 0 ? `還要再選 ${missing} 隻英雄` : '',
  };
}

export function assistOptions(save, bossId) {
  const lossStreak = save.bosses[bossId]?.lossStreak ?? 0;
  return { offered: assistsOffered(lossStreak), inspireStacks: inspireStacksFor(lossStreak) };
}

function blockedFor(save, record, level, cost) {
  if (!record?.unlocked) return NOT_JOINED_TEXT;
  if (!save.features[FEATURE_SKILL_UPGRADE]) return `打贏${bossNameUnlocking('unlockFeature', FEATURE_SKILL_UPGRADE)}後開放`;
  if (level >= SKILL_MAX_LEVEL) return MAX_TEXT;
  if (save.skillPoints < cost) return POINTS_TEXT;
  return '';
}

const signed = (n) => (n < 0 ? `${MINUS}${-n}` : `+${n}`);

// What the next level gives, read straight from the upgrade entry (empty at max level).
export function nextLevelText(skill, level) {
  const upgrade = level >= SKILL_MAX_LEVEL ? null : skill.upgrades[level - 1];
  if (!upgrade) return '';
  const parts = [];
  if (upgrade.powerScale !== undefined) parts.push(`效果 +${Math.round((upgrade.powerScale - 1) * PERCENT)}%`);
  if (upgrade.cooldownDelta) parts.push(`冷卻 ${signed(upgrade.cooldownDelta)} 秒`);
  if (upgrade.durationDelta) parts.push(`持續 ${signed(upgrade.durationDelta)} 秒`);
  return parts.join('、');
}

export function skillRows(save, heroDef) {
  const record = save.heroes[heroDef.id];
  return heroDef.skills.map((skill, skillIndex) => {
    const level = record?.skillLevels[skillIndex] ?? 1;
    const cost = level >= SKILL_MAX_LEVEL ? null : SKILL_UPGRADE_COST[level + 1];
    const blockedText = blockedFor(save, record, level, cost);
    return {
      skillIndex,
      name: skill.name,
      desc: skill.desc,
      level,
      cooldown: resolveSkill(skill, level).cooldown,
      canUpgrade: blockedText === '',
      cost,
      blockedText,
      nextText: nextLevelText(skill, level),
    };
  });
}
