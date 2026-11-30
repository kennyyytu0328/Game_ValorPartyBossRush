import {
  ROLES, GENDERS, DAMAGE_TYPES, RESPONSE_CLASSES, EFFECT_TYPES, STATUS_KINDS, PASSIVE_TYPES, SKILL_TARGETS,
  SKILL_COUNT, UPGRADE_COUNT, SMALL_SKILL_COOLDOWN, ULTIMATE_COOLDOWN, SKILL_DESC_MAX_LENGTH,
} from './vocab.js';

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

const EFFECT_CHECKS = {
  damage(effect, errors) {
    need(errors, isPositive(effect.power), 'damage 缺少 power');
    validateOptional(errors, effect, 'damageType', isDamageType);
    validateOptional(errors, effect, 'hits', isPositiveInt);
    validateOptional(errors, effect, 'lifesteal', isRatio);
    validateOptional(errors, effect, 'bonusIfCasting', isPositive);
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
    need(errors, isPositive(effect.duration), 'status 缺少 duration');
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

function validateSkill(skill, index) {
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
  return errors;
}
