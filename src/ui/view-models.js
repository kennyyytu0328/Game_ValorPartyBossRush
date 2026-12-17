// Pure view-models for the map, party, and hero screens. No DOM, no mutation.
import { t } from '../i18n/index.js';
import { BOSSES } from '../data/bosses.js';
import { COMBO_BY_ID, activeCombosForParty, combosForHero, isComboUnlocked } from '../data/combos.js';
import { FORMATION_BY_ID } from '../data/formations.js';
import { HEROES, HERO_BY_ID } from '../data/heroes.js';
import { RESPONSE_LABEL, ROLE_LABEL } from '../data/vocab.js';
import { DIFFICULTY_HARD } from '../data/hard.js';
import { normalizeDifficulty } from '../game/difficulty.js';
import { SKILL_MAX_LEVEL, SKILL_UPGRADE_COST } from '../data/progression.js';
import { PARTY_SIZE, partyCoverage, roleDistribution, usesVariant, validateParty } from '../game/party.js';
import { assistsOffered, inspireStacksFor, isBossUnlocked, isHardUnlocked, levelCap } from '../game/progression.js';
import { resolveSkill } from '../engine/skills.js';
import { acceptedOutcomes, star3Uses } from '../game/stars.js';

const FEATURE_SKILL_UPGRADE = 'skillUpgrade';
const STAR_SLOTS = [0, 1, 2];
const PERCENT = 100;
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
  return t(liftable ? 'vm.capLift' : 'vm.capMax');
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
      hardUnlocked: isHardUnlocked(save, boss.id),
      hardStars: STAR_SLOTS.map((i) => Boolean(record?.hard?.stars[i])),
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
    variant: usesVariant(save, hero.id),
  }));
  const missing = PARTY_SIZE - selectedIds.length;
  return {
    roster,
    distribution: roleDistribution(selectedIds),
    missingRequired: partyCoverage(selectedIds, bossDef, save).missingRequired,
    canStart: validateParty(save, selectedIds).ok,
    startBlockedText: missing > 0 ? t('vm.startBlocked', { n: missing }) : '',
  };
}

export function assistOptions(save, bossId, difficulty) {
  if (normalizeDifficulty(difficulty) === DIFFICULTY_HARD) return { offered: false, inspireStacks: 0 };
  const lossStreak = save.bosses[bossId]?.lossStreak ?? 0;
  return { offered: assistsOffered(lossStreak), inspireStacks: inspireStacksFor(lossStreak) };
}

function blockedFor(save, record, level, cost) {
  if (!record?.unlocked) return t('vm.notJoined');
  if (!save.features[FEATURE_SKILL_UPGRADE]) return t('vm.unlockAfter', { boss: bossNameUnlocking('unlockFeature', FEATURE_SKILL_UPGRADE) });
  if (level >= SKILL_MAX_LEVEL) return t('vm.maxLevel');
  if (save.skillPoints < cost) return t('vm.noPoints');
  return '';
}

const signed = (n) => (n < 0 ? `${MINUS}${-n}` : `+${n}`);

// What the next level gives, read straight from the upgrade entry (empty at max level).
export function nextLevelText(skill, level) {
  const upgrade = level >= SKILL_MAX_LEVEL ? null : skill.upgrades[level - 1];
  if (!upgrade) return '';
  const parts = [];
  if (upgrade.powerScale !== undefined) parts.push(t('vm.next.power', { n: Math.round((upgrade.powerScale - 1) * PERCENT) }));
  if (upgrade.cooldownDelta) parts.push(t('vm.next.cooldown', { delta: signed(upgrade.cooldownDelta) }));
  if (upgrade.durationDelta) parts.push(t('vm.next.duration', { delta: signed(upgrade.durationDelta) }));
  return parts.join(t('list.sep'));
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

const VIA_KEYS = ['shield', 'mitigate', 'immune', 'guard', 'heal'];

const heroName = (id) => HERO_BY_ID[id]?.name ?? id;
const viaText = (via) => t(VIA_KEYS.includes(via) ? `vm.via.${via}` : 'vm.via.other');

// 只算英雄目標(有些招式點名的是魔王或小怪)
function whoText(targetIds = []) {
  const heroIds = targetIds.filter((id) => HERO_BY_ID[id]);
  if (heroIds.length > 1) return t('vm.team');
  return heroIds.length === 1 ? heroName(heroIds[0]) : '';
}

function missText(use, healCounts) {
  if (use.outcome === 'healed' || use.miss === 'healNotCounted') return t('vm.miss.healNotCounted');
  if (use.miss === 'expired') return t('vm.miss.expired');
  const kind = healCounts ? 'heal' : 'noheal';
  if (use.miss === 'otherTarget') {
    const names = (use.otherIds ?? []).map(heroName).join(t('list.sep'));
    return t(`vm.miss.other.${kind}`, { names });
  }
  return t(`vm.miss.none.${kind}`);
}

function useText(use, accepted) {
  const interruptStar = accepted.includes('interrupted');
  if (use.ok) return use.outcome === 'interrupted' ? t('vm.interrupted') : viaText(use.via);
  if (interruptStar) return t('vm.notInterrupted');
  return t('vm.hit', { why: missText(use, accepted.includes('healed')) });
}

function expiredText(record) {
  if (record.cleanseReady) return t('vm.seal.expired.ready');
  if (record.hadCleanser) return t('vm.seal.expired.cooldown');
  return t('vm.seal.expired.none');
}

const useLine = (i, time, who, text) => t(who ? 'vm.line.withWho' : 'vm.line.noWho', {
  n: i + 1, sec: Math.round(time), who, text,
});

// ok:解除了為 true、自己到期為 false;倒下或戰鬥結束時還在中招不影響第三顆星,為 null
function statusRecordLine(record, i) {
  const line = (text) => useLine(i, record.time, heroName(record.heroId), text);
  if (record.outcome === 'cleansed') return { ok: true, text: line(t('vm.seal.cleansed', { name: heroName(record.cleansedBy) })) };
  if (record.outcome === 'expired') return { ok: false, text: line(expiredText(record)) };
  return { ok: null, text: line(t(record.outcome === 'died' ? 'vm.seal.died' : 'vm.seal.open')) };
}

// 第三顆星是「每次中某狀態都要解除」時,列出每一次中招的結果;沒有紀錄回傳 null
function statusBreakdown(result, bossDef) {
  const { kind } = bossDef.star3;
  const records = (result.log?.statusRecords ?? []).filter((r) => r.kind === kind);
  if (records.length === 0) return null;
  const ability = bossDef.abilities.find((a) => a.effects.some((e) => e.type === 'status' && e.kind === kind));
  return { title: t('vm.recordTitle', { name: ability?.name ?? '' }), lines: records.map(statusRecordLine) };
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
    ? '' : bossDef.abilities.find((a) => a.id === use.abilityId)?.name ?? '');
  const lines = uses.map((use, i) => {
    const who = [otherName(use), interruptStar ? '' : whoText(use.targetIds)].filter(Boolean).join(t('vm.subjectSep'));
    return { ok: use.ok, text: useLine(i, use.time, who, useText(use, accepted)) };
  });
  return { title: t('vm.recordTitle', { name: ability?.name ?? '' }), lines };
}


function comboItem(combo, unlockedIds) {
  if (!isComboUnlocked(combo, unlockedIds)) {
    return { locked: true, text: t('vm.combo.locked', { name: combo.name, boss: bossNameUnlocking('unlockCombos', combo.id) }) };
  }
  const names = combo.heroes.map((id) => HERO_BY_ID[id]?.name ?? id).join(t('vm.combo.join'));
  return { locked: false, text: t('vm.combo.open', { name: combo.name, names, desc: combo.desc }) };
}

// 組隊畫面「已啟動的連攜」:湊齊但鎖住的守護連攜顯示在哪裡解鎖。沒有湊齊任何連攜時回傳 null
export function activeComboModel(partyIds, unlockedIds = []) {
  const items = activeCombosForParty(partyIds).map((c) => comboItem(c, unlockedIds));
  if (items.length === 0) return null;
  return { title: t(items.some((i) => !i.locked) ? 'vm.comboActive' : 'vm.comboLocked'), items };
}

// 名單上的連攜標籤:只算已解鎖的連攜;只有鎖住的連攜時顯示鎖頭
export function rosterComboTagModel(heroId, selected, unlockedIds = []) {
  const combos = combosForHero(heroId);
  if (combos.length === 0) return null;
  const open = combos.filter((c) => isComboUnlocked(c, unlockedIds));
  if (open.length === 0) return { text: t('vm.tag.locked'), cls: 'roster-combo-tag is-locked' };
  const partnerPicked = open.some((c) => c.heroes.some((id) => id !== heroId && selected.includes(id)));
  if (partnerPicked && !selected.includes(heroId)) return { text: t('vm.tag.ready'), cls: 'roster-combo-tag is-pair-ready' };
  return { text: t('vm.tag.combo'), cls: 'roster-combo-tag' };
}

export function comboUnlockLines(summary) {
  const ids = summary?.unlocks?.combos ?? [];
  if (ids.length === 0) return [];
  const names = ids.map((id) => COMBO_BY_ID[id]?.name ?? id);
  return [t('vm.newCombos', { names: names.join(t('list.sep')) })];
}

export function formationUnlockLines(summary) {
  const ids = summary?.unlocks?.formations ?? [];
  if (ids.length === 0) return [];
  const names = ids.map((id) => FORMATION_BY_ID[id]?.name ?? id);
  const lines = [t('vm.newFormations', { names: names.join(t('list.sep')) })];
  if (summary.firstFormationUnlock) lines.push(t('vm.formationFirst'));
  return lines;
}
