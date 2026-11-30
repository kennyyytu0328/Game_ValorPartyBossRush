export const ROLES = ['tank', 'fighter', 'assassin', 'mage', 'marksman', 'support'];
export const ROLE_LABEL = { tank: '坦克', fighter: '戰士', assassin: '刺客', mage: '法師', marksman: '射手', support: '輔助' };
export const ROLE_ROW = { tank: 'front', fighter: 'front', assassin: 'front', mage: 'back', marksman: 'back', support: 'back' };
export const ROLE_TARGET_PRIORITY = { tank: 0, fighter: 1, assassin: 2, mage: 3, marksman: 3, support: 3 };

export const DAMAGE_TYPES = ['physical', 'magic'];
export const RESPONSE_CLASSES = ['mitigate', 'heal', 'interrupt', 'aoe', 'burst', 'cleanse'];
export const RESPONSE_LABEL = {
  mitigate: '減傷', heal: '治療', interrupt: '打斷', aoe: '範圍清怪', burst: '爆發', cleanse: '解除狀態',
};

export const EFFECT_TYPES = ['damage', 'heal', 'shield', 'status', 'cleanse', 'interrupt', 'summon', 'bossShield'];
export const STATUS_KINDS = [
  'dot', 'regen', 'mitigate', 'slow', 'freeze', 'vulnerable', 'haste', 'atkUp', 'reflect', 'immune', 'stagger',
];
export const PASSIVE_TYPES = [
  'none', 'lifesteal', 'bonusVsMinions', 'stackingHaste', 'crit', 'healOnAttack', 'lowHpMitigation', 'bonusVsControlled',
];
export const SKILL_TARGETS = ['focus', 'self', 'allEnemies', 'allAllies', 'lowestAlly'];
export const ABILITY_TARGETS = ['currentTarget', 'allHeroes', 'lowestHpBack', 'self', 'allEnemies'];

export const GENDERS = ['f', 'm'];
export const SKILL_COUNT = 2;
export const UPGRADE_COUNT = 2;
export const SMALL_SKILL_COOLDOWN = { min: 7, max: 12 };
export const ULTIMATE_COOLDOWN = { min: 20, max: 26 };
export const SKILL_DESC_MAX_LENGTH = 20;
export const CAST_TIME_RANGE = { min: 2.5, max: 3 };
export const STAR3_TYPES = ['allAbilityUsesCountered', 'minHeroHpRatioAtLeast'];
export const STAR3_OUTCOMES = ['mitigated', 'interrupted'];
