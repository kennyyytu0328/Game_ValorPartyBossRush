export const ROLES = ['tank', 'fighter', 'assassin', 'mage', 'marksman', 'support'];
export const ROLE_LABEL = { tank: '坦克', fighter: '戰士', assassin: '刺客', mage: '法師', marksman: '射手', support: '輔助' };
export const ROLE_ROW = { tank: 'front', fighter: 'front', assassin: 'front', mage: 'back', marksman: 'back', support: 'back' };
export const ROLE_SHORT = {
  tank: '前排・擋重擊',
  fighter: '前排・能打能扛',
  assassin: '前排・單體爆發',
  mage: '後排・範圍清怪',
  marksman: '後排・高速輸出',
  support: '後排・補血護盾',
};
export const ROLE_DESC = {
  tank: '站在最前面幫隊友擋下魔王的重擊，看到危險讀條就開護盾減傷！',
  fighter: '能打又能扛的前排主力，擅長破甲、吸血或打斷魔王施法。',
  assassin: '對單體魔王傷害最高！魔王讀條時抓準時機出招可打出重創，也能負責打斷。',
  mage: '強力的範圍魔法輸出，小怪成群出現時用大招一口氣清場！',
  marksman: '站在後排穩定高速射擊，持續對魔王造成大量物理傷害。',
  support: '全隊的生命線！負責幫隊友補血、上護盾、解除中毒與強化隊伍。',
};
export const ROLE_TARGET_PRIORITY = { tank: 0, fighter: 1, assassin: 2, mage: 3, marksman: 3, support: 3 };

export const DAMAGE_TYPES = ['physical', 'magic'];
export const RESPONSE_CLASSES = ['mitigate', 'heal', 'interrupt', 'aoe', 'burst', 'cleanse'];
export const RESPONSE_LABEL = {
  mitigate: '減傷', heal: '治療', interrupt: '打斷', aoe: '範圍清怪', burst: '爆發', cleanse: '解除狀態',
};

export const EFFECT_TYPES = ['damage', 'heal', 'shield', 'status', 'cleanse', 'interrupt', 'summon', 'bossShield'];
export const STATUS_KINDS = [
  'dot', 'regen', 'mitigate', 'slow', 'freeze', 'vulnerable', 'haste', 'atkUp', 'reflect', 'immune', 'stagger', 'seal', 'guard',
];
export const PASSIVE_TYPES = [
  'none', 'lifesteal', 'bonusVsMinions', 'stackingHaste', 'crit', 'healOnAttack', 'lowHpMitigation', 'bonusVsControlled',
];
export const SKILL_TARGETS = ['focus', 'self', 'allEnemies', 'allAllies', 'lowestAlly'];
export const ABILITY_TARGETS = ['currentTarget', 'allHeroes', 'lowestHpBack', 'self', 'allEnemies', 'topAtkNonCleanser'];

// Chapter 4 boss casts that single out a hero other than the usual tank (ambush on a back-row hero, cage on a non-cleanser).
export const BACK_ROW_TARGET = 'lowestHpBack';
export const SEAL_TARGET = 'topAtkNonCleanser';
export const PICKED_TARGET_KINDS = Object.freeze([BACK_ROW_TARGET, SEAL_TARGET]);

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
export const STAR3_TYPES = ['allAbilityUsesCountered', 'minHeroHpRatioAtLeast', 'noStatusExpired'];
export const STAR3_OUTCOMES = ['mitigated', 'interrupted', 'mitigatedOrHealed'];
// 守護(guard)的分擔比例上限:守護不能變成免費無敵
export const GUARD_MAX_SHARE = 0.5;
