import { textMap } from '../i18n/data-text.js';

export const ROLES = ['tank', 'fighter', 'assassin', 'mage', 'marksman', 'support'];
export const ROLE_LABEL = textMap(ROLES, 'role', 'label');
export const ROLE_ROW = { tank: 'front', fighter: 'front', assassin: 'front', mage: 'back', marksman: 'back', support: 'back' };
export const ROLE_SHORT = textMap(ROLES, 'role', 'short');
export const ROLE_DESC = textMap(ROLES, 'role', 'desc');
export const ROLE_TARGET_PRIORITY = { tank: 0, fighter: 1, assassin: 2, mage: 3, marksman: 3, support: 3 };

export const DAMAGE_TYPES = ['physical', 'magic'];
export const RESPONSE_CLASSES = ['mitigate', 'heal', 'interrupt', 'aoe', 'burst', 'cleanse'];
export const RESPONSE_LABEL = textMap(RESPONSE_CLASSES, 'response', 'label');

export const EFFECT_TYPES = ['damage', 'heal', 'shield', 'status', 'cleanse', 'interrupt', 'summon', 'bossShield'];
export const STATUS_KINDS = [
  'dot', 'regen', 'mitigate', 'slow', 'freeze', 'vulnerable', 'haste', 'atkUp', 'reflect', 'immune', 'stagger', 'seal', 'guard', 'plague',
];
// 瘟疫:沒有時限、會在英雄之間傳染,只能靠解除或倒下結束
export const PLAGUE_KIND = 'plague';
export const PASSIVE_TYPES = [
  'none', 'lifesteal', 'bonusVsMinions', 'stackingHaste', 'crit', 'healOnAttack', 'lowHpMitigation', 'bonusVsControlled',
];
export const SKILL_TARGETS = ['focus', 'self', 'allEnemies', 'allAllies', 'lowestAlly'];
export const ABILITY_TARGETS = ['currentTarget', 'allHeroes', 'lowestHpBack', 'self', 'allEnemies', 'topAtkNonCleanser'];

// Chapter 4 boss casts that single out a hero other than the usual tank (ambush on a back-row hero, cage on a non-cleanser).
export const BACK_ROW_TARGET = 'lowestHpBack';
export const SEAL_TARGET = 'topAtkNonCleanser';
export const PICKED_TARGET_KINDS = Object.freeze([BACK_ROW_TARGET, SEAL_TARGET]);

// Features a boss clear can unlock (rewards.unlockFeature)
export const FEATURE_IDS = ['skillUpgrade', 'valorStrike', 'skillVariants'];

export const GENDERS = ['f', 'm'];
export const SKILL_COUNT = 2;
export const UPGRADE_COUNT = 2;
export const SMALL_SKILL_COOLDOWN = { min: 7, max: 12 };
export const ULTIMATE_COOLDOWN = { min: 20, max: 26 };
export const SKILL_DESC_MAX_LENGTH = 20;
export const CAST_TIME_RANGE = { min: 2.5, max: 3 };
export const FINAL_NUKE_CAST_RANGE = { min: 4.5, max: 5.5 };
// 全隊防守最短持續 3.5 秒:巨浪讀條剩這麼多秒以內才提示或代打防守,較長的讀條(最終巨浪)效果才不會在打到前消失
export const NUKE_ANSWER_WINDOW = 3;
export const STAR3_TYPES = ['allAbilityUsesCountered', 'minHeroHpRatioAtLeast', 'noStatusExpired', 'noStatusSpread'];
export const STAR3_OUTCOMES = ['mitigated', 'interrupted', 'mitigatedOrHealed'];
// 守護(guard)的分擔比例上限:守護不能變成免費無敵
export const GUARD_MAX_SHARE = 0.5;
