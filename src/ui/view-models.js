// Pure view-models for the map, party, and hero screens. No DOM, no mutation.
import { BOSSES } from '../data/bosses.js';
import { COMBO_BY_ID, activeCombosForParty, combosForHero, isComboUnlocked } from '../data/combos.js';
import { FORMATION_BY_ID } from '../data/formations.js';
import { HEROES, HERO_BY_ID } from '../data/heroes.js';
import { RESPONSE_LABEL, ROLE_LABEL } from '../data/vocab.js';
import { SKILL_MAX_LEVEL, SKILL_UPGRADE_COST } from '../data/progression.js';
import { PARTY_SIZE, partyCoverage, roleDistribution, validateParty } from '../game/party.js';
import { assistsOffered, inspireStacksFor, isBossUnlocked, levelCap } from '../game/progression.js';
import { resolveSkill } from '../engine/skills.js';
import { acceptedOutcomes, star3Uses } from '../game/stars.js';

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
  const grants = (v) => (Array.isArray(v) ? v.includes(value) : v === value);
  const boss = BOSSES.find((b) => grants(b.rewards[key]));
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
      tags: skill.responds.map((r) => RESPONSE_LABEL[r]).filter(Boolean),
      level,
      cooldown: resolveSkill(skill, level).cooldown,
      canUpgrade: blockedText === '',
      cost,
      blockedText,
      nextText: nextLevelText(skill, level),
    };
  });
}

// Suggests which unlocked hero skills best counter the player's next un-cleared boss.
export function upgradeRecommendations(save) {
  const boss = BOSSES.find((b) => !save.bosses[b.id]?.cleared) ?? null;
  if (!boss) {
    return { targetBoss: null, needs: [], heroIds: new Set(), skillKeys: new Set(), picks: [] };
  }
  const required = new Set(boss.info.required);
  const needKinds = [...new Set([
    ...boss.info.required,
    ...boss.abilities.flatMap((a) => a.responds),
  ])];
  const needSet = new Set(needKinds);
  const inLastParty = new Set(save.lastParty ?? []);

  const scored = [];
  for (const hero of HEROES) {
    const rec = save.heroes[hero.id];
    if (!rec?.unlocked) continue;
    hero.skills.forEach((skill, skillIndex) => {
      const level = rec.skillLevels[skillIndex] ?? 1;
      if (level >= SKILL_MAX_LEVEL) return;
      const matched = skill.responds.filter((r) => needSet.has(r));
      if (matched.length === 0) return;
      const reqHits = matched.filter((r) => required.has(r)).length;
      const score = reqHits * 10 + matched.length * 3 + (inLastParty.has(hero.id) ? 2 : 0) - level;
      scored.push({
        heroId: hero.id,
        heroName: hero.name,
        skillIndex,
        skillName: skill.name,
        level,
        tags: matched.map((r) => RESPONSE_LABEL[r]).filter(Boolean),
        score,
      });
    });
  }
  scored.sort((a, b) => b.score - a.score);

  const heroIds = new Set(scored.map((x) => x.heroId));
  const skillKeys = new Set(scored.map((x) => `${x.heroId}:${x.skillIndex}`));
  return {
    targetBoss: { id: boss.id, stage: boss.stage, name: boss.name },
    needs: needKinds.map((kind) => ({ kind, label: RESPONSE_LABEL[kind] ?? kind })),
    heroIds,
    skillKeys,
    picks: scored.slice(0, 4),
  };
}

const VIA_TEXT = { shield: '護盾擋住', mitigate: '減傷擋住', immune: '無敵擋住', guard: '守護擋住', heal: '補血接住' };
const INTERRUPTED_TEXT = '打斷了';
const NOT_INTERRUPTED_TEXT = '沒有打斷';
const TEAM_TEXT = '全隊';

const heroName = (id) => HERO_BY_ID[id]?.name ?? id;

// 只算英雄目標(有些招式點名的是魔王或小怪)
function whoText(targetIds = []) {
  const heroIds = targetIds.filter((id) => HERO_BY_ID[id]);
  if (heroIds.length > 1) return TEAM_TEXT;
  return heroIds.length === 1 ? heroName(heroIds[0]) : '';
}

function missText(use, healCounts) {
  if (use.outcome === 'healed' || use.miss === 'healNotCounted') return '補血不算,要用護盾或減傷';
  if (use.miss === 'expired') return '護盾、減傷或無敵在打到前就消失了,要在讀條時再開';
  if (use.miss === 'otherTarget') {
    const names = (use.otherIds ?? []).map(heroName).join('、');
    return `${healCounts ? '護盾、減傷或補血' : '護盾或減傷'}給了${names},沒給到被盯上的人`;
  }
  return healCounts ? '讀條時沒有對被盯上的人用護盾、減傷或補血' : '打到時沒有護盾或減傷';
}

function useText(use, accepted) {
  const interruptStar = accepted.includes('interrupted');
  if (use.ok) return use.outcome === 'interrupted' ? INTERRUPTED_TEXT : VIA_TEXT[use.via] ?? '接住了';
  if (interruptStar) return NOT_INTERRUPTED_TEXT;
  return `被打中,${missText(use, accepted.includes('healed'))}`;
}

const SEAL_TEXT = {
  died: '被封印時倒下了',
  open: '戰鬥結束時還被封印',
};

function expiredText(record) {
  if (record.cleanseReady) return '封印自己結束了,解除技能轉好了卻沒按';
  if (record.hadCleanser) return '封印自己結束了,解除技能那時都在冷卻';
  return '封印自己結束了,沒有能解除的隊友(沒帶、被封印或倒下)';
}

// ok:解除了為 true、自己到期為 false;倒下或戰鬥結束時還在中招不影響第三顆星,為 null
function statusRecordLine(record, i) {
  const prefix = `第 ${i + 1} 次(${Math.round(record.time)} 秒)${heroName(record.heroId)}:`;
  if (record.outcome === 'cleansed') return { ok: true, text: `${prefix}${heroName(record.cleansedBy)}解除了` };
  if (record.outcome === 'expired') return { ok: false, text: `${prefix}${expiredText(record)}` };
  return { ok: null, text: `${prefix}${SEAL_TEXT[record.outcome === 'died' ? 'died' : 'open']}` };
}

// 第三顆星是「每次中某狀態都要解除」時,列出每一次中招的結果;沒有紀錄回傳 null
function statusBreakdown(result, bossDef) {
  const { kind } = bossDef.star3;
  const records = (result.log?.statusRecords ?? []).filter((r) => r.kind === kind);
  if (records.length === 0) return null;
  const ability = bossDef.abilities.find((a) => a.effects.some((e) => e.type === 'status' && e.kind === kind));
  return { title: `${ability?.name ?? ''}紀錄`, lines: records.map(statusRecordLine) };
}

// 第三顆星是「每次某招都接住」或「每次中某狀態都解除」時,列出每一次的結果與原因;
// 其他類型、或一次都沒發生,回傳 null
export function star3Breakdown(result, bossDef) {
  if (bossDef.star3.type === 'noStatusExpired') return statusBreakdown(result, bossDef);
  const uses = star3Uses(result, bossDef);
  if (!uses || uses.length === 0) return null;
  const ability = bossDef.abilities.find((a) => a.id === bossDef.star3.abilityId);
  const accepted = acceptedOutcomes(bossDef.star3);
  // 打斷類的星只看有沒有打斷,打到誰不重要,不寫目標
  const interruptStar = accepted.includes('interrupted');
  // 主招式以外(alsoAbilityIds)的那幾次寫出招式名
  const otherName = (use) => (use.abilityId === bossDef.star3.abilityId
    ? '' : `${bossDef.abilities.find((a) => a.id === use.abilityId)?.name ?? ''}・`);
  const lines = uses.map((use, i) => ({
    ok: use.ok,
    text: `第 ${i + 1} 次(${Math.round(use.time)} 秒)${otherName(use)}${interruptStar ? '' : whoText(use.targetIds)}:${useText(use, accepted)}`,
  }));
  return { title: `${ability?.name ?? ''}紀錄`, lines };
}

const FORMATION_FIRST_UNLOCK_HINT = '出戰前可以選擇陣形了!';

// 結算畫面的陣形解鎖文字(每項一行)
const COMBO_ACTIVE_TITLE = '✨ 連攜絕招已啟動！';
const COMBO_LOCKED_TITLE = '🔒 連攜絕招還沒開放';

function comboItem(combo, unlockedIds) {
  if (!isComboUnlocked(combo, unlockedIds)) {
    return { locked: true, text: `🔒 ${combo.name}:打贏${bossNameUnlocking('unlockCombos', combo.id)}後開放` };
  }
  const names = combo.heroes.map((id) => HERO_BY_ID[id]?.name ?? id).join(' ＋ ');
  return { locked: false, text: `【${combo.name}】(${names})：${combo.desc}` };
}

// 組隊畫面「已啟動的連攜」:湊齊但鎖住的守護連攜顯示在哪裡解鎖。沒有湊齊任何連攜時回傳 null
export function activeComboModel(partyIds, unlockedIds = []) {
  const items = activeCombosForParty(partyIds).map((c) => comboItem(c, unlockedIds));
  if (items.length === 0) return null;
  return { title: items.some((i) => !i.locked) ? COMBO_ACTIVE_TITLE : COMBO_LOCKED_TITLE, items };
}

// 名單上的連攜標籤:只算已解鎖的連攜;只有鎖住的連攜時顯示鎖頭
export function rosterComboTagModel(heroId, selected, unlockedIds = []) {
  const combos = combosForHero(heroId);
  if (combos.length === 0) return null;
  const open = combos.filter((c) => isComboUnlocked(c, unlockedIds));
  if (open.length === 0) return { text: '⚡連攜🔒', cls: 'roster-combo-tag is-locked' };
  const partnerPicked = open.some((c) => c.heroes.some((id) => id !== heroId && selected.includes(id)));
  if (partnerPicked && !selected.includes(heroId)) return { text: '⚡可連攜!', cls: 'roster-combo-tag is-pair-ready' };
  return { text: '⚡連攜', cls: 'roster-combo-tag' };
}

export function comboUnlockLines(summary) {
  const ids = summary?.unlocks?.combos ?? [];
  if (ids.length === 0) return [];
  const names = ids.map((id) => COMBO_BY_ID[id]?.name ?? id);
  return [`新的守護連攜:${names.join('、')}`];
}

export function formationUnlockLines(summary) {
  const ids = summary?.unlocks?.formations ?? [];
  if (ids.length === 0) return [];
  const names = ids.map((id) => FORMATION_BY_ID[id]?.name ?? id);
  const lines = [`新陣形:${names.join('、')}`];
  if (summary.firstFormationUnlock) lines.push(FORMATION_FIRST_UNLOCK_HINT);
  return lines;
}
