import {
  ROLES, GENDERS, DAMAGE_TYPES, RESPONSE_CLASSES, EFFECT_TYPES, STATUS_KINDS, PASSIVE_TYPES, SKILL_TARGETS,
  SKILL_COUNT, UPGRADE_COUNT, SMALL_SKILL_COOLDOWN, ULTIMATE_COOLDOWN, SKILL_DESC_MAX_LENGTH,
  ABILITY_TARGETS, CAST_TIME_RANGE, FINAL_NUKE_CAST_RANGE, STAR3_TYPES, STAR3_OUTCOMES, GUARD_MAX_SHARE, FEATURE_IDS, PLAGUE_KIND,
} from './vocab.js';
import { FORMATION_BY_ID, DEFAULT_FORMATION_ID } from './formations.js';
import { BOSSES, BOSS_BY_ID } from './bosses.js';
import { HARD_BOSSES, HARD_MIN_ATTACK_INTERVAL } from './hard.js';
import { buildHardDef } from '../game/difficulty.js';
import { COMBO_BY_ID, DEFENSE_EFFECT_TYPES, DEFENSE_STATUS_KINDS } from './combos.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isPositive = (v) => isNum(v) && v > 0;
const isNonEmptyString = (v) => typeof v === 'string' && v.length > 0;
const isRatio = (v) => isNum(v) && v >= 0 && v <= 1;
const isPositiveInt = (v) => Number.isInteger(v) && v > 0;
const isDamageType = (v) => DAMAGE_TYPES.includes(v);

function need(errors, ok, message) {
  if (!ok) errors.push(message);
}

function validateOptional(errors, effect, field, check) {
  if (effect[field] !== undefined) need(errors, check(effect[field]), `${effect.type} 的 ${field} 不合法`);
}

function validateBossShield(effect) {
  const errors = [];
  need(errors, isPositive(effect.percentMaxHp), 'bossShield 缺少 percentMaxHp');
  need(errors, isPositive(effect.duration), 'bossShield 缺少 duration');
  if (!Array.isArray(effect.onExpire)) {
    errors.push('bossShield 缺少 onExpire 陣列');
    return errors;
  }
  effect.onExpire.forEach((inner, i) => {
    for (const msg of validateEffect(inner)) errors.push(`onExpire[${i}]: ${msg}`);
  });
  return errors;
}

const isStatusBonus = (b) => b !== null && typeof b === 'object' && STATUS_KINDS.includes(b.kind) && isNum(b.mult) && b.mult > 1;

// 瘟疫沒有時限,改用 spread;其他狀態都要 duration,也不能帶 spread
function validatePlague(effect, errors) {
  const spread = effect.spread;
  need(errors, spread !== null && typeof spread === 'object', 'plague 缺少 spread');
  need(errors, isPositive(spread?.every), 'plague spread.every 必須大於 0');
  need(errors, isNum(spread?.growth) && spread.growth >= 1, 'plague spread.growth 必須 ≥ 1');
  need(errors, effect.cleansable === true, 'plague 必須可解除 (cleansable: true)');
  need(errors, effect.duration === undefined, 'plague 不能有 duration');
}

function validateStatusTiming(effect, errors) {
  if (effect.kind === PLAGUE_KIND) {
    validatePlague(effect, errors);
    return;
  }
  need(errors, isPositive(effect.duration), 'status 缺少 duration');
  need(errors, effect.spread === undefined, `${effect.kind} 不能有 spread`);
}

const EFFECT_CHECKS = {
  damage(effect, errors) {
    need(errors, isPositive(effect.power), 'damage 缺少 power');
    validateOptional(errors, effect, 'damageType', isDamageType);
    validateOptional(errors, effect, 'hits', isPositiveInt);
    validateOptional(errors, effect, 'lifesteal', isRatio);
    validateOptional(errors, effect, 'bonusIfCasting', isPositive);
    validateOptional(errors, effect, 'bonusIfStatus', isStatusBonus);
  },
  heal(effect, errors) {
    need(errors, isPositive(effect.percentMaxHp), 'heal 缺少 percentMaxHp');
  },
  shield(effect, errors) {
    need(errors, isPositive(effect.percentMaxHp), 'shield 缺少 percentMaxHp');
    need(errors, isPositive(effect.duration), 'shield 缺少 duration');
  },
  status(effect, errors) {
    need(errors, STATUS_KINDS.includes(effect.kind), `status 的 kind 不認得: ${effect.kind}`);
    need(errors, isNum(effect.value) && effect.value >= 0, 'status 缺少 value');
    validateStatusTiming(effect, errors);
    validateOptional(errors, effect, 'damageType', isDamageType);
  },
  cleanse() {},
  interrupt() {},
  summon(effect, errors) {
    need(errors, isNonEmptyString(effect.unitId), 'summon 缺少 unitId');
    need(errors, isPositiveInt(effect.count), 'summon 缺少 count');
  },
};

export function validateEffect(effect) {
  if (!effect || typeof effect !== 'object') return ['效果必須是物件'];
  if (!EFFECT_TYPES.includes(effect.type)) return [`效果 type 不認得: ${effect.type}`];
  if (effect.type === 'bossShield') return validateBossShield(effect);
  const errors = [];
  EFFECT_CHECKS[effect.type](effect, errors);
  if (effect.target !== undefined) need(errors, effect.target === 'self', `效果的 target 只能是 self: ${effect.target}`);
  return errors;
}

function cooldownsAfterUpgrades(skill) {
  let total = skill.cooldown;
  return skill.upgrades.map((up) => {
    total += isNum(up?.cooldownDelta) ? up.cooldownDelta : 0;
    return total;
  });
}

function validateUpgrades(skill, label, range) {
  if (!Array.isArray(skill.upgrades) || skill.upgrades.length !== UPGRADE_COUNT) {
    return [`${label} upgrades 必須有 ${UPGRADE_COUNT} 項`];
  }
  const errors = [];
  skill.upgrades.forEach((up, i) => {
    if (up?.powerScale !== undefined) need(errors, isPositive(up.powerScale), `${label} 升級 ${i + 1} 的 powerScale 不合法`);
  });
  for (const cd of cooldownsAfterUpgrades(skill)) {
    need(errors, cd >= range.min && cd <= range.max, `${label} 升級後冷卻 ${cd} 超出 ${range.min}–${range.max}`);
  }
  return errors;
}

function validateSkillBasics(skill, label, range) {
  const errors = [];
  need(errors, isNonEmptyString(skill.name), `${label} 缺少 name`);
  need(errors, isNonEmptyString(skill.desc) && skill.desc.length <= SKILL_DESC_MAX_LENGTH,
    `${label} desc 必須在 ${SKILL_DESC_MAX_LENGTH} 字以內`);
  need(errors, isNum(skill.cooldown) && skill.cooldown >= range.min && skill.cooldown <= range.max,
    `${label} 冷卻必須在 ${range.min}–${range.max}`);
  need(errors, SKILL_TARGETS.includes(skill.target), `${label} target 不認得: ${skill.target}`);
  need(errors, typeof skill.auto === 'boolean', `${label} auto 必須是布林`);
  need(errors, Array.isArray(skill.responds) && skill.responds.every((r) => RESPONSE_CLASSES.includes(r)),
    `${label} responds 含不認得的類別`);
  return errors;
}

export function validateSkill(skill, index) {
  const label = index === 0 ? '小招' : '大招';
  const range = index === 0 ? SMALL_SKILL_COOLDOWN : ULTIMATE_COOLDOWN;
  if (!skill || typeof skill !== 'object') return [`${label} 必須是物件`];
  const errors = validateSkillBasics(skill, label, range);
  if (index === 1) need(errors, skill.auto === false, '大招不可 auto');
  if (!Array.isArray(skill.effects) || skill.effects.length === 0) {
    errors.push(`${label} 至少要有一個效果`);
  } else {
    skill.effects.forEach((ef, i) => errors.push(...validateEffect(ef).map((m) => `${label} effects[${i}]: ${m}`)));
  }
  if (isNum(skill.cooldown)) errors.push(...validateUpgrades(skill, label, range));
  errors.push(...guardErrors(skill, label));
  return errors;
}

// 守護只能是全隊技能,分擔比例不超過上限
function guardErrors(skill, label) {
  const guards = (skill.effects ?? []).filter((e) => e?.type === 'status' && e.kind === 'guard');
  if (guards.length === 0) return [];
  const errors = [];
  need(errors, skill.target === 'allAllies', `${label} 的守護必須是全隊技能`);
  need(errors, guards.every((g) => isNum(g.value) && g.value > 0 && g.value <= GUARD_MAX_SHARE), `${label} 的守護比例必須在 0–${GUARD_MAX_SHARE}`);
  return errors;
}

function validateBase(base) {
  if (!base || typeof base !== 'object') return ['缺少 base'];
  const errors = [];
  need(errors, isPositive(base.hp), 'base.hp 必須大於 0');
  need(errors, isPositive(base.atk), 'base.atk 必須大於 0');
  need(errors, isRatio(base.mitigation), 'base.mitigation 必須在 0..1');
  need(errors, isPositive(base.attackInterval), 'base.attackInterval 必須大於 0');
  need(errors, isDamageType(base.damageType), `base.damageType 不認得: ${base.damageType}`);
  return errors;
}

export function validateHero(def) {
  if (!def || typeof def !== 'object') return ['英雄必須是物件'];
  const errors = [];
  need(errors, isNonEmptyString(def.id), '缺少 id');
  need(errors, isNonEmptyString(def.name), '缺少 name');
  need(errors, ROLES.includes(def.role), `role 不認得: ${def.role}`);
  need(errors, GENDERS.includes(def.gender), `gender 不認得: ${def.gender}`);
  need(errors, typeof def.starter === 'boolean', 'starter 必須是布林');
  errors.push(...validateBase(def.base));
  need(errors, PASSIVE_TYPES.includes(def.passive?.type), `passive type 不認得: ${def.passive?.type}`);
  if (!Array.isArray(def.skills) || def.skills.length !== SKILL_COUNT) {
    errors.push(`skills 必須有 ${SKILL_COUNT} 招`);
    return errors;
  }
  def.skills.forEach((skill, i) => errors.push(...validateSkill(skill, i)));
  if (def.variant !== undefined) errors.push(...validateVariant(def.variant));
  return errors;
}

// A variant is a second quick skill: same rules as skills[0], plus an id.
function validateVariant(variant) {
  const errors = validateSkill(variant, 0).map((m) => `變體 ${m}`);
  need(errors, isNonEmptyString(variant?.id), '變體缺少 id');
  return errors;
}

function validateAbilityTrigger(trigger) {
  if (!trigger || typeof trigger !== 'object') return ['trigger 必須是物件'];
  if (trigger.type === 'interval') {
    const errors = [];
    need(errors, isPositive(trigger.every), 'interval 的 every 必須大於 0');
    need(errors, isNum(trigger.first) && trigger.first >= 0, 'interval 的 first 不合法');
    return errors;
  }
  if (trigger.type === 'hpBelow') {
    const ok = Array.isArray(trigger.thresholds) && trigger.thresholds.length > 0
      && trigger.thresholds.every((t) => isNum(t) && t > 0 && t < 1);
    return ok ? [] : ['hpBelow 的 thresholds 必須是 0..1 之間的數字陣列'];
  }
  return [`trigger type 不認得: ${trigger.type}`];
}

// 血量觸發的一次性全隊必殺(最終巨浪)可以讀得比較久,讓全隊有時間準備
const isFinalNuke = (ability) => ability.nuke === true && ability.trigger?.type === 'hpBelow';

function validateCastTime(ability) {
  const { castTime } = ability;
  const range = isFinalNuke(ability) ? FINAL_NUKE_CAST_RANGE : CAST_TIME_RANGE;
  const instant = castTime === 0;
  const inRange = isNum(castTime) && castTime >= range.min && castTime <= range.max;
  const errors = [];
  need(errors, instant || inRange, `castTime 必須是 0 或 ${range.min}–${range.max}`);
  if (inRange) need(errors, isNonEmptyString(ability.hint), '有讀條的招式必須有 hint');
  return errors;
}

function validateAbilityEffects(ability, minionIds) {
  if (!Array.isArray(ability.effects) || ability.effects.length === 0) return ['招式至少要有一個效果'];
  const errors = [];
  ability.effects.forEach((effect, i) => {
    errors.push(...validateEffect(effect).map((m) => `effects[${i}]: ${m}`));
    if (effect?.type === 'summon') {
      need(errors, minionIds.includes(effect.unitId), `summon 的小怪不存在: ${effect.unitId}`);
    }
  });
  return errors;
}

function validateAbility(ability, minionIds) {
  if (!ability || typeof ability !== 'object') return ['招式必須是物件'];
  const errors = [];
  need(errors, isNonEmptyString(ability.id), '招式缺少 id');
  need(errors, isNonEmptyString(ability.name), '招式缺少 name');
  need(errors, typeof ability.interruptible === 'boolean', 'interruptible 必須是布林');
  need(errors, ABILITY_TARGETS.includes(ability.target), `target 不認得: ${ability.target}`);
  need(errors, Array.isArray(ability.responds) && ability.responds.every((r) => RESPONSE_CLASSES.includes(r)),
    'responds 含不認得的類別');
  errors.push(...validateAbilityTrigger(ability.trigger), ...validateCastTime(ability),
    ...validateAbilityEffects(ability, minionIds), ...nukeErrors(ability));
  return errors.map((m) => `${ability.id}: ${m}`);
}

// 全隊必殺:不可打斷、有讀條、打全隊、有傷害、能用減傷應對
function nukeErrors(ability) {
  if (ability.nuke === undefined) return [];
  if (ability.nuke !== true) return ['nuke 只能是 true'];
  const errors = [];
  need(errors, ability.interruptible === false, '全隊必殺不可打斷');
  need(errors, isPositive(ability.castTime), '全隊必殺必須有讀條');
  need(errors, ability.target === 'allHeroes', '全隊必殺必須打全隊');
  need(errors, (ability.effects ?? []).some((e) => e?.type === 'damage'), '全隊必殺必須有傷害');
  need(errors, ability.responds?.includes('mitigate'), '全隊必殺必須能用減傷應對');
  return errors;
}

function validatePhases(def, abilities) {
  const { phases } = def;
  const errors = [];
  if (phases !== undefined) {
    const valid = Array.isArray(phases) && phases.length > 0
      && phases.every((p, i) => isNum(p) && p > 0 && p <= 1 && (i === 0 || p < phases[i - 1]));
    need(errors, valid, 'phases 必須是介於 0 與 1、由大到小遞減的數字陣列');
  }
  const count = Array.isArray(phases) ? phases.length : 1;
  for (const a of abilities) {
    if (a?.phase === undefined) continue;
    const list = Array.isArray(a.phase) ? a.phase : [a.phase];
    need(errors, list.length > 0 && list.every((p) => isPositiveInt(p) && p <= count), `${a.id}: phase 不可超過階段數 ${count}`);
  }
  return errors;
}

const isPhaseKey = (key, count) => /^\d+$/.test(key) && Number(key) >= 2 && Number(key) <= count;

function phaseKeyErrors(label, table, count) {
  if (table === undefined) return [];
  if (!table || typeof table !== 'object' || Array.isArray(table)) return [`${label} 必須是物件`];
  return Object.keys(table)
    .filter((key) => !isPhaseKey(key, count))
    .map((key) => `${label} 的階段 ${key} 必須介於 2 與階段數 ${count}`);
}

function validatePhaseExtras(def) {
  const count = Array.isArray(def.phases) ? def.phases.length : 1;
  const errors = [...phaseKeyErrors('phaseStats', def.phaseStats, count), ...phaseKeyErrors('phaseHints', def.phaseHints, count)];
  for (const [key, stats] of Object.entries(def.phaseStats ?? {})) {
    need(errors, isNum(stats?.atkMult) && stats.atkMult > 0, `phaseStats[${key}].atkMult 必須大於 0`);
    need(errors, isNum(stats?.attackInterval) && stats.attackInterval > 0, `phaseStats[${key}].attackInterval 必須大於 0`);
    if (stats?.mitigation !== undefined) errors.push(...phaseMitigationErrors(key, stats.mitigation));
    if (stats?.abilities !== undefined) errors.push(...phaseAbilityErrors(key, stats.abilities, def.abilities));
    if (stats?.thorns !== undefined) {
      need(errors, isNum(stats.thorns) && stats.thorns >= 0 && stats.thorns <= PHASE_THORNS_MAX, `phaseStats[${key}].thorns 必須在 0–${PHASE_THORNS_MAX}`);
    }
  }
  for (const [key, hint] of Object.entries(def.phaseHints ?? {})) {
    need(errors, isNonEmptyString(hint), `phaseHints[${key}] 不可為空`);
  }
  return errors;
}

// phaseStats[n].abilities:{ 招式 id: { every?, first?, powerMult? } },數字都要是正數
function phaseAbilityErrors(key, table, abilities) {
  if (!table || typeof table !== 'object') return [`phaseStats[${key}].abilities 必須是物件`];
  const ids = (abilities ?? []).map((a) => a?.id);
  const errors = [];
  for (const [id, override] of Object.entries(table)) {
    const ability = (abilities ?? []).find((a) => a?.id === id);
    need(errors, ids.includes(id), `phaseStats[${key}].abilities 指向不存在的招式: ${id}`);
    if (ability) {
      const phases = Array.isArray(ability.phase) ? ability.phase : [ability.phase ?? 1];
      need(errors, phases.includes(Number(key)), `phaseStats[${key}].abilities.${id} 在階段 ${key} 不生效`);
      const timed = override?.every !== undefined || override?.first !== undefined;
      need(errors, !timed || ability.trigger?.type === 'interval', `phaseStats[${key}].abilities.${id} 只有定時招式能改 every / first`);
    }
    for (const field of ['every', 'first', 'powerMult']) {
      if (override?.[field] !== undefined) need(errors, isPositive(override[field]), `phaseStats[${key}].abilities.${id}.${field} 必須是正數`);
    }
  }
  return errors;
}

const PHASE_MITIGATION_MAX = 0.9;
const PHASE_THORNS_MAX = 0.5;

function phaseMitigationErrors(key, mitigation) {
  const inRange = (v) => isNum(v) && v >= 0 && v <= PHASE_MITIGATION_MAX;
  const ok = mitigation && DAMAGE_TYPES.every((t) => inRange(mitigation[t]));
  return ok ? [] : [`phaseStats[${key}].mitigation 每種傷害都要在 0–${PHASE_MITIGATION_MAX}`];
}

function validateMinions(minions) {
  if (!minions || typeof minions !== 'object') return ['缺少 minions'];
  const errors = [];
  for (const [id, m] of Object.entries(minions)) {
    const ok = isNonEmptyString(m?.name) && isPositive(m?.hp) && isPositive(m?.atk)
      && isPositive(m?.attackInterval) && isDamageType(m?.damageType);
    need(errors, ok, `小怪 ${id} 的資料不完整`);
  }
  return errors;
}

const HEALED_STAR3_OUTCOME = 'mitigatedOrHealed';

function validateStar3(star3, abilities) {
  const abilityIds = abilities.map((a) => a?.id);
  if (!star3 || typeof star3 !== 'object') return ['缺少 star3'];
  const errors = [];
  need(errors, STAR3_TYPES.includes(star3.type), `star3 type 不認得: ${star3.type}`);
  need(errors, isNonEmptyString(star3.label), 'star3 缺少 label');
  if (star3.type === 'allAbilityUsesCountered') {
    need(errors, abilityIds.includes(star3.abilityId), `star3 指向不存在的招式: ${star3.abilityId}`);
    need(errors, STAR3_OUTCOMES.includes(star3.outcome), `star3 outcome 不認得: ${star3.outcome}`);
    if (star3.alsoAbilityIds !== undefined) {
      const also = star3.alsoAbilityIds;
      need(errors, Array.isArray(also) && also.length > 0 && also.every((id) => abilityIds.includes(id) && id !== star3.abilityId),
        `star3 alsoAbilityIds 必須是其他存在的招式: ${String(also)}`);
    }
    if (star3.outcome === HEALED_STAR3_OUTCOME) {
      const ability = abilities.find((a) => a?.id === star3.abilityId);
      need(errors, ability?.castTime > 0 && Array.isArray(ability.responds) && ability.responds.includes('heal'),
        `star3 ${star3.outcome} 的招式必須有讀條且接受補血應對: ${star3.abilityId}`);
    }
  } else if (star3.type === 'minHeroHpRatioAtLeast') {
    need(errors, isRatio(star3.threshold), 'star3 threshold 必須在 0..1');
  } else if (star3.type === 'noStatusExpired' || star3.type === 'noStatusSpread') {
    need(errors, STATUS_KINDS.includes(star3.kind), `star3 kind 不認得: ${star3.kind}`);
  }
  return errors;
}

function validateRewards(rewards, heroIds) {
  if (!rewards || typeof rewards !== 'object') return ['缺少 rewards'];
  const errors = [];
  need(errors, isPositive(rewards.xp), 'rewards.xp 必須大於 0');
  need(errors, isNum(rewards.skillPoints) && rewards.skillPoints >= 0, 'rewards.skillPoints 不合法');
  if (rewards.unlockHero !== undefined) {
    need(errors, heroIds.includes(rewards.unlockHero), `unlockHero 不存在: ${rewards.unlockHero}`);
  }
  if (rewards.unlockFeature !== undefined) {
    need(errors, FEATURE_IDS.includes(rewards.unlockFeature), `unlockFeature 不存在: ${rewards.unlockFeature}`);
  }
  if (rewards.unlockFormations !== undefined) errors.push(...validateUnlockFormations(rewards.unlockFormations));
  if (rewards.unlockCombos !== undefined) errors.push(...validateUnlockCombos(rewards.unlockCombos));
  return errors;
}

function validateUnlockCombos(ids) {
  if (!Array.isArray(ids)) return ['unlockCombos 必須是陣列'];
  const errors = [];
  for (const id of ids) {
    need(errors, typeof id === 'string' && Object.prototype.hasOwnProperty.call(COMBO_BY_ID, id) && COMBO_BY_ID[id].requiresUnlock === true,
      `unlockCombos 必須是需解鎖的連攜: ${String(id)}`);
  }
  need(errors, new Set(ids).size === ids.length, 'unlockCombos 有重複');
  return errors;
}

const isDefenseEffect = (e) => DEFENSE_EFFECT_TYPES.includes(e?.type)
  && (e.type !== 'status' || DEFENSE_STATUS_KINDS.includes(e.kind));

// 連攜:需解鎖的守護連攜只能有防守類效果
export function validateCombo(combo) {
  if (!combo || typeof combo !== 'object') return ['連攜必須是物件'];
  const errors = [];
  if (combo.requiresUnlock === undefined) return errors;
  need(errors, combo.requiresUnlock === true, `${combo.id}: requiresUnlock 只能是 true`);
  const effects = (combo.parts ?? []).flatMap((p) => p.effects ?? []);
  need(errors, effects.length > 0 && effects.every(isDefenseEffect), `${combo.id}: 守護連攜只能有防守類效果`);
  for (const part of combo.parts ?? []) errors.push(...guardErrors(part, `${combo.id} ${part.heroId}`));
  need(errors, typeof combo.desc === 'string' && combo.desc.length <= SKILL_DESC_MAX_LENGTH, `${combo.id}: desc 必須在 ${SKILL_DESC_MAX_LENGTH} 字以內`);
  return errors;
}

function validateUnlockFormations(ids) {
  if (!Array.isArray(ids)) return ['unlockFormations 必須是陣列'];
  const errors = [];
  for (const id of ids) {
    need(errors, typeof id === 'string' && id !== DEFAULT_FORMATION_ID && FORMATION_BY_ID[id] !== undefined,
      `unlockFormations 不合法: ${String(id)}`);
  }
  need(errors, new Set(ids).size === ids.length, 'unlockFormations 有重複');
  return errors;
}

function validateBossInfo(info) {
  if (!info || typeof info !== 'object') return ['缺少 info'];
  const errors = [];
  need(errors, Array.isArray(info.traits) && info.traits.length > 0, 'info.traits 不可為空');
  need(errors, Array.isArray(info.tips) && info.tips.length > 0, 'info.tips 不可為空');
  need(errors, Array.isArray(info.recommendedRoles) && info.recommendedRoles.every((r) => ROLES.includes(r)),
    'info.recommendedRoles 含不認得的職業');
  need(errors, Array.isArray(info.required) && info.required.every((r) => RESPONSE_CLASSES.includes(r)),
    'info.required 含不認得的類別');
  return errors;
}

function validateBossBase(base) {
  const errors = validateBase({ ...base, mitigation: 0 });
  need(errors, isRatio(base?.mitigation?.physical) && isRatio(base?.mitigation?.magic),
    'base.mitigation 的 physical、magic 必須在 0..1');
  return errors;
}

export function validateBoss(def, heroIds) {
  if (!def || typeof def !== 'object') return ['魔王必須是物件'];
  const errors = [];
  need(errors, isNonEmptyString(def.id), '缺少 id');
  need(errors, isNonEmptyString(def.name), '缺少 name');
  need(errors, isNonEmptyString(def.stage), '缺少 stage');
  need(errors, isPositiveInt(def.chapter), 'chapter 必須是正整數');
  need(errors, typeof def.chapterBoss === 'boolean', 'chapterBoss 必須是布林');
  need(errors, isPositiveInt(def.recommendedLevel), 'recommendedLevel 必須是正整數');
  errors.push(...validateBossBase(def.base), ...validateBossInfo(def.info));
  const abilities = Array.isArray(def.abilities) ? def.abilities : [];
  need(errors, abilities.length > 0, '魔王至少要有一個招式');
  const minionIds = Object.keys(def.minions ?? {});
  abilities.forEach((a) => errors.push(...validateAbility(a, minionIds)));
  errors.push(...validatePhases(def, abilities), ...validatePhaseExtras(def), ...validateMinions(def.minions), ...validateStar3(def.star3, abilities),
    ...validateRewards(def.rewards, heroIds));
  return errors;
}

const HARD_CHECK_LEVELS = [30, 70];

function hardIntervalErrors(id, hard) {
  const errors = [];
  need(errors, hard.base.attackInterval >= HARD_MIN_ATTACK_INTERVAL, `${id}: Hard base.attackInterval 低於 ${HARD_MIN_ATTACK_INTERVAL}`);
  for (const [key, stats] of Object.entries(hard.phaseStats ?? {})) {
    need(errors, stats.attackInterval >= HARD_MIN_ATTACK_INTERVAL, `${id}: Hard phaseStats[${key}].attackInterval 低於 ${HARD_MIN_ATTACK_INTERVAL}`);
  }
  return errors;
}

// Rows must point at real bosses and must not give phases to a boss that already has them.
export function validateHardRows(table = HARD_BOSSES) {
  const errors = [];
  for (const [id, row] of Object.entries(table)) {
    const boss = BOSS_BY_ID[id];
    need(errors, boss !== undefined, `HARD_BOSSES 指向不存在的魔王: ${id}`);
    if (boss && boss.phases && row?.phases !== undefined) errors.push(`${id}: 本來就有 phases 的魔王,Hard 不可再設定 phases`);
  }
  return errors;
}

export function validateHardBosses(heroIds, table = HARD_BOSSES) {
  const errors = validateHardRows(table);
  for (const boss of BOSSES) {
    for (const level of [boss.recommendedLevel, ...HARD_CHECK_LEVELS]) {
      const hard = buildHardDef(boss, table[boss.id] ?? {}, level);
      errors.push(...validateBoss(hard, heroIds).map((msg) => `${boss.id}@${level}: ${msg}`), ...hardIntervalErrors(boss.id, hard));
    }
  }
  return errors;
}
