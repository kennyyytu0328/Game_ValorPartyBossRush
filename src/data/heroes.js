import { SMALL_SKILL_COOLDOWN, ULTIMATE_COOLDOWN } from './vocab.js';
import { hydrateHeroText } from '../i18n/hero-text.js';

const POWER_SCALE_LV2 = 1.15;
const POWER_SCALE_LV3 = 1.3;
const COOLDOWN_STEP = -1;

function upgradesFor(cooldown, floor) {
  const second = { powerScale: POWER_SCALE_LV3 };
  if (cooldown + COOLDOWN_STEP >= floor) second.cooldownDelta = COOLDOWN_STEP;
  return [{ powerScale: POWER_SCALE_LV2 }, second];
}

function small(spec) {
  return { auto: false, responds: [], ...spec, upgrades: upgradesFor(spec.cooldown, SMALL_SKILL_COOLDOWN.min) };
}

function ultimate(spec) {
  return { responds: [], ...spec, auto: false, upgrades: upgradesFor(spec.cooldown, ULTIMATE_COOLDOWN.min) };
}

const IMMUNE_SECONDS = 3.5;

const status = (kind, value, duration, extra = {}) => ({ type: 'status', kind, value, duration, ...extra });

export const HEROES = [
  {
    id: 'shield-knight', name: '聖盾騎士', role: 'tank', gender: 'f', starter: true,
    base: { hp: 1400, atk: 40, mitigation: 0.3, attackInterval: 2.0, damageType: 'physical' },
    passive: { type: 'none', name: '守護焦點', desc: '魔王優先攻擊她' },
    skills: [
      small({ name: '聖盾', desc: '自己受到的傷害大減', cooldown: 10, target: 'self', responds: ['mitigate'],
        effects: [status('mitigate', 0.6, 4)] }),
      ultimate({ name: '守護結界', desc: '全隊獲得一層護盾', cooldown: 24, target: 'allAllies', responds: ['mitigate'],
        effects: [{ type: 'shield', percentMaxHp: 0.2, duration: 5 }] }),
    ],
  },
  {
    id: 'flame-swordsman', name: '烈焰劍士', role: 'fighter', gender: 'm', starter: true,
    base: { hp: 1100, atk: 60, mitigation: 0.15, attackInterval: 1.8, damageType: 'physical' },
    passive: { type: 'lifesteal', name: '嗜血之焰', desc: '攻擊時回復一點生命', ratio: 0.1 },
    skills: [
      small({ name: '破甲斬', desc: '重砍目標,讓它更容易受傷', cooldown: 9, target: 'focus', auto: true,
        effects: [{ type: 'damage', power: 1.8, damageType: 'physical' }, status('vulnerable', 0.2, 6, { damageType: 'physical' })] }),
      ultimate({ name: '烈焰旋風', desc: '攻擊所有敵人並吸血', cooldown: 22, target: 'allEnemies', responds: ['aoe'],
        effects: [{ type: 'damage', power: 2.2, damageType: 'physical', lifesteal: 0.5 }] }),
    ],
  },
  {
    id: 'star-mage', name: '星辰魔導師', role: 'mage', gender: 'm', starter: true,
    base: { hp: 700, atk: 80, mitigation: 0, attackInterval: 2.0, damageType: 'magic' },
    passive: { type: 'bonusVsMinions', name: '星光獵手', desc: '對小怪造成更多傷害', mult: 1.5 },
    skills: [
      small({ name: '星火彈', desc: '星火攻擊,讓目標更怕魔法', cooldown: 7, target: 'focus', auto: true,
        effects: [{ type: 'damage', power: 2.3, damageType: 'magic' }, status('vulnerable', 0.2, 6, { damageType: 'magic' })] }),
      ultimate({ name: '隕石雨', desc: '隕石砸向全場並減速', cooldown: 22, target: 'allEnemies', responds: ['aoe'],
        effects: [{ type: 'damage', power: 2.6, damageType: 'magic' }, status('slow', 0.3, 5)] }),
    ],
  },
  {
    id: 'gale-ranger', name: '疾風遊俠', role: 'marksman', gender: 'f', starter: true,
    base: { hp: 720, atk: 62, mitigation: 0, attackInterval: 1.5, damageType: 'physical' },
    passive: { type: 'stackingHaste', name: '越射越快', desc: '連續攻擊讓攻速越來越快', perStack: 0.04, maxStacks: 10 },
    skills: [
      small({ name: '連射', desc: '連續射出三支箭', cooldown: 7, target: 'focus', auto: true,
        effects: [{ type: 'damage', power: 0.9, damageType: 'physical', hits: 3 }] }),
      ultimate({ name: '疾風模式', desc: '自己攻擊速度大幅提升', cooldown: 24, target: 'self', responds: ['burst'],
        effects: [status('haste', 1.0, 6)] }),
    ],
  },
  {
    id: 'shadow-blade', name: '暗影刀客', role: 'assassin', gender: 'f', starter: true,
    base: { hp: 800, atk: 75, mitigation: 0.05, attackInterval: 1.5, damageType: 'physical' },
    passive: { type: 'crit', name: '致命一擊', desc: '有機會造成雙倍傷害', chance: 0.2, mult: 2 },
    skills: [
      small({ name: '瞬步斷法', desc: '衝上去打斷魔王的施法', cooldown: 12, target: 'focus', responds: ['interrupt'],
        effects: [{ type: 'damage', power: 1.5, damageType: 'physical' }, { type: 'interrupt' }] }),
      ultimate({ name: '背刺', desc: '施法中的目標受到更大傷害', cooldown: 20, target: 'focus', responds: ['burst'],
        effects: [{ type: 'damage', power: 3.5, damageType: 'physical', bonusIfCasting: 2 }] }),
    ],
  },
  {
    id: 'dawn-priest', name: '晨光祭司', role: 'support', gender: 'm', starter: true,
    base: { hp: 760, atk: 35, mitigation: 0, attackInterval: 2.0, damageType: 'magic' },
    passive: { type: 'healOnAttack', name: '晨光灑落', desc: '攻擊時順便治療隊友', percentMaxHp: 0.03 },
    skills: [
      small({ name: '治癒之光', desc: '治療血最少的隊友', cooldown: 7, target: 'lowestAlly', responds: ['heal'],
        effects: [{ type: 'heal', percentMaxHp: 0.3 }] }),
      ultimate({ name: '群體祝福', desc: '全隊回血並解除壞狀態', cooldown: 24, target: 'allAllies',
        responds: ['heal', 'cleanse'], effects: [{ type: 'heal', percentMaxHp: 0.25 }, { type: 'cleanse' }] }),
    ],
  },
  {
    id: 'forest-guardian', name: '森林守護者', role: 'tank', gender: 'm', starter: false,
    base: { hp: 1500, atk: 36, mitigation: 0.25, attackInterval: 2.0, damageType: 'physical' },
    passive: { type: 'lowHpMitigation', name: '背水一戰', desc: '血越少,受到的傷害越低', maxBonus: 0.3 },
    skills: [
      small({ name: '荊棘護甲', desc: '減傷並慢慢回血', cooldown: 11, target: 'self', responds: ['mitigate'],
        effects: [status('mitigate', 0.4, 5), status('regen', 0.04, 5)] }),
      ultimate({ name: '自然淨化', desc: '解除全隊壞狀態並回血', cooldown: 22, target: 'allAllies',
        responds: ['cleanse', 'heal'], effects: [{ type: 'cleanse' }, { type: 'heal', percentMaxHp: 0.12 }] }),
    ],
  },
  {
    id: 'frost-queen', name: '寒冰女皇', role: 'mage', gender: 'f', starter: false,
    base: { hp: 700, atk: 78, mitigation: 0, attackInterval: 2.0, damageType: 'magic' },
    passive: { type: 'bonusVsControlled', name: '冰封獵殺', desc: '對被控制的敵人傷害更高', mult: 1.3 },
    skills: [
      small({ name: '冰槍', desc: '射出冰槍攻擊並讓目標變慢', cooldown: 8, target: 'focus', auto: true,
        effects: [{ type: 'damage', power: 2.7, damageType: 'magic' }, status('slow', 0.2, 4)] }),
      ultimate({ name: '暴風雪', desc: '暴風雪傷害全場並冰凍', cooldown: 25, target: 'allEnemies', responds: ['aoe'],
        effects: [{ type: 'damage', power: 1.8, damageType: 'magic' }, status('freeze', 0, 3)] }),
    ],
  },
  {
    id: 'thunder-valkyrie', name: '雷霆女武神', role: 'fighter', gender: 'f', starter: false,
    base: { hp: 1120, atk: 58, mitigation: 0.18, attackInterval: 1.8, damageType: 'physical' },
    passive: { type: 'lowHpMitigation', name: '不屈雷鎧', desc: '血越少,受到的傷害越低', maxBonus: 0.25 },
    skills: [
      small({ name: '雷鳴重擊', desc: '重錘敲下並打斷魔王施法', cooldown: 11, target: 'focus', responds: ['interrupt'],
        effects: [{ type: 'damage', power: 1.7, damageType: 'physical' }, { type: 'interrupt' }] }),
      ultimate({ name: '天雷制裁', desc: '落雷重創目標並讓它破甲', cooldown: 22, target: 'focus', responds: ['burst'],
        effects: [{ type: 'damage', power: 3.4, damageType: 'physical' }, status('vulnerable', 0.25, 6, { damageType: 'physical' })] }),
    ],
  },
  {
    id: 'starlight-bard', name: '星輝詩人', role: 'support', gender: 'f', starter: false,
    base: { hp: 780, atk: 38, mitigation: 0, attackInterval: 1.9, damageType: 'magic' },
    passive: { type: 'healOnAttack', name: '治療旋律', desc: '攻擊時順便治療隊友', percentMaxHp: 0.03 },
    skills: [
      small({ name: '護盾小調', desc: '幫血最少的隊友上盾補血', cooldown: 8, target: 'lowestAlly', responds: ['mitigate', 'heal'],
        effects: [{ type: 'shield', percentMaxHp: 0.22, duration: 5 }, { type: 'heal', percentMaxHp: 0.14 }] }),
      ultimate({ name: '勇氣交響', desc: '全隊加攻加速並回復生命', cooldown: 24, target: 'allAllies', responds: ['burst', 'heal'],
        effects: [status('atkUp', 0.35, 7), status('haste', 0.35, 7), { type: 'heal', percentMaxHp: 0.18 }] }),
    ],
  },
  {
    id: 'storm-duelist', name: '疾雷雙刃', role: 'assassin', gender: 'm', starter: false,
    base: { hp: 820, atk: 78, mitigation: 0.05, attackInterval: 1.4, damageType: 'physical' },
    passive: { type: 'crit', name: '電光一閃', desc: '有機會造成雙倍傷害', chance: 0.22, mult: 2 },
    skills: [
      small({ name: '雷光連斬', desc: '快速斬擊目標兩次', cooldown: 7, target: 'focus', auto: true,
        effects: [{ type: 'damage', power: 1.15, damageType: 'physical', hits: 2 }] }),
      ultimate({ name: '破盾絕斬', desc: '極速重斬,對施法中更痛', cooldown: 20, target: 'focus', responds: ['burst'],
        effects: [{ type: 'damage', power: 4.0, damageType: 'physical', bonusIfCasting: 1.5 }] }),
    ],
  },
  {
    id: 'ember-gunner', name: '炎砲火槍手', role: 'marksman', gender: 'm', starter: false,
    base: { hp: 740, atk: 68, mitigation: 0, attackInterval: 1.6, damageType: 'physical' },
    passive: { type: 'bonusVsMinions', name: '火砲專家', desc: '對小怪造成更多傷害', mult: 1.5 },
    skills: [
      small({ name: '爆裂榴彈', desc: '發射榴彈炸傷所有敵人', cooldown: 8, target: 'allEnemies', auto: true, responds: ['aoe'],
        effects: [{ type: 'damage', power: 1.35, damageType: 'physical' }] }),
      ultimate({ name: '烈焰齊射', desc: '猛烈砲火轟炸全場並破甲', cooldown: 22, target: 'allEnemies', responds: ['aoe', 'burst'],
        effects: [{ type: 'damage', power: 2.4, damageType: 'physical' }, status('vulnerable', 0.2, 6, { damageType: 'physical' })] }),
    ],
  },
  {
    id: 'glacier-paladin', name: '冰川聖騎', role: 'tank', gender: 'f', starter: false,
    base: { hp: 1550, atk: 42, mitigation: 0.28, attackInterval: 2.0, damageType: 'physical' },
    passive: { type: 'lowHpMitigation', name: '永凍堅盾', desc: '血越少,受到的傷害越低', maxBonus: 0.28 },
    skills: [
      small({ name: '極冰壁壘', desc: '展開冰盾減傷並反彈傷害', cooldown: 10, target: 'self', responds: ['mitigate'],
        effects: [status('mitigate', 0.55, 4), status('reflect', 0.3, 4)] }),
      ultimate({ name: '冰霜守護', desc: '全隊獲得冰盾並解除壞狀態', cooldown: 24, target: 'allAllies', responds: ['mitigate', 'cleanse'],
        effects: [{ type: 'shield', percentMaxHp: 0.22, duration: 5 }, { type: 'cleanse' }] }),
    ],
  },
  {
    id: 'aurora-oracle', name: '極光神官', role: 'support', gender: 'm', starter: false,
    base: { hp: 800, atk: 40, mitigation: 0, attackInterval: 1.9, damageType: 'magic' },
    passive: { type: 'healOnAttack', name: '極光祝福', desc: '攻擊時順便治療隊友', percentMaxHp: 0.035 },
    skills: [
      small({ name: '極光驅散', desc: '解除全隊壞狀態並小幅回血', cooldown: 9, target: 'allAllies', responds: ['cleanse', 'heal'],
        effects: [{ type: 'cleanse' }, { type: 'heal', percentMaxHp: 0.14 }] }),
      ultimate({ name: '星穹聖光', desc: '全隊大幅回血、短暫減傷並持續再生', cooldown: 24, target: 'allAllies', responds: ['heal', 'mitigate'],
        effects: [{ type: 'heal', percentMaxHp: 0.28 }, status('mitigate', 0.3, 5), status('regen', 0.05, 6)] }),
    ],
  },
  {
    id: 'winter-berserker', name: '雪原狂戰', role: 'fighter', gender: 'm', starter: false,
    base: { hp: 1180, atk: 66, mitigation: 0.16, attackInterval: 1.7, damageType: 'physical' },
    passive: { type: 'lifesteal', name: '寒血沸騰', desc: '攻擊時回復生命', ratio: 0.12 },
    skills: [
      small({ name: '碎冰猛擊', desc: '重擊目標並打斷魔王施法', cooldown: 10, target: 'focus', responds: ['interrupt'],
        effects: [{ type: 'damage', power: 1.9, damageType: 'physical' }, { type: 'interrupt' }] }),
      ultimate({ name: '雪崩狂斬', desc: '猛烈橫掃全場並讓目標破甲', cooldown: 22, target: 'allEnemies', responds: ['aoe', 'burst'],
        effects: [{ type: 'damage', power: 2.7, damageType: 'physical', lifesteal: 0.35 }, status('vulnerable', 0.25, 6, { damageType: 'physical' })] }),
    ],
  },
  {
    id: 'moon-mystic', name: '月影祕術師', role: 'mage', gender: 'f', starter: false,
    base: { hp: 720, atk: 76, mitigation: 0, attackInterval: 2.0, damageType: 'magic' },
    passive: { type: 'bonusVsControlled', name: '月影壓制', desc: '對被控制的敵人傷害更高', mult: 1.25 },
    skills: [
      small({ name: '月光結界', desc: '全隊獲得一層薄護盾', cooldown: 12, target: 'allAllies', responds: ['mitigate'],
        effects: [{ type: 'shield', percentMaxHp: 0.08, duration: 4 }] }),
      ultimate({ name: '月蝕', desc: '月蝕打全場,讓敵人更怕魔法', cooldown: 23, target: 'allEnemies', responds: ['aoe'],
        effects: [{ type: 'damage', power: 2.5, damageType: 'magic' }, status('vulnerable', 0.25, 6, { damageType: 'magic' })] }),
    ],
  },
  {
    id: 'curse-breaker', name: '破魔弓手', role: 'marksman', gender: 'f', starter: false,
    base: { hp: 740, atk: 70, mitigation: 0, attackInterval: 1.5, damageType: 'physical' },
    passive: { type: 'crit', name: '破魔之眼', desc: '攻擊有機會造成雙倍傷害', chance: 0.18, mult: 2 },
    skills: [
      small({ name: '破咒箭', desc: '射出破咒箭,解除全隊壞狀態', cooldown: 11, target: 'allAllies', responds: ['cleanse'],
        effects: [{ type: 'cleanse' }] }),
      ultimate({ name: '貫日一箭', desc: '一箭重擊,目標施法中更痛', cooldown: 21, target: 'focus', responds: ['burst'],
        effects: [{ type: 'damage', power: 4.2, damageType: 'physical', bonusIfCasting: 1.6 }] }),
    ],
  },
  {
    id: 'void-walker', name: '虛空行者', role: 'assassin', gender: 'm', starter: false,
    base: { hp: 810, atk: 80, mitigation: 0.05, attackInterval: 1.45, damageType: 'magic' },
    passive: { type: 'crit', name: '虛空洞察', desc: '攻擊有機會造成雙倍傷害', chance: 0.2, mult: 2 },
    skills: [
      small({ name: '虛空斬', desc: '斬擊目標,讓目標更怕魔法', cooldown: 8, target: 'focus', auto: true,
        effects: [{ type: 'damage', power: 2.0, damageType: 'magic' }, status('vulnerable', 0.2, 6, { damageType: 'magic' })] }),
      ultimate({ name: '次元裂斬', desc: '撕裂空間重擊,施法中更痛', cooldown: 21, target: 'focus', responds: ['burst'],
        effects: [{ type: 'damage', power: 4.1, damageType: 'magic', bonusIfCasting: 1.6 }] }),
    ],
  },
  {
    id: 'seraph-healer', name: '聖翼天使', role: 'support', gender: 'f', starter: false,
    base: { hp: 790, atk: 38, mitigation: 0, attackInterval: 1.9, damageType: 'magic' },
    passive: { type: 'healOnAttack', name: '聖翼庇佑', desc: '攻擊時順便治療隊友', percentMaxHp: 0.035 },
    skills: [
      small({ name: '聖光治癒', desc: '大幅治療血最少的隊友', cooldown: 8, target: 'lowestAlly', responds: ['heal'],
        effects: [{ type: 'heal', percentMaxHp: 0.4 }] }),
      ultimate({ name: '天使之翼', desc: '全隊短暫無敵,不受任何傷害', cooldown: 24, target: 'allAllies', responds: ['mitigate'],
        effects: [status('immune', 0, IMMUNE_SECONDS)] }),
    ],
  },
  {
    id: 'tide-warden', name: '潮汐守衛', role: 'tank', gender: 'm', starter: false,
    base: { hp: 1450, atk: 38, mitigation: 0.28, attackInterval: 2.1, damageType: 'physical' },
    passive: { type: 'lifesteal', name: '潮汐回流', desc: '攻擊時回復一點生命', ratio: 0.08 },
    skills: [
      small({ name: '潮汐盾', desc: '用水盾保護自己', cooldown: 9, target: 'self', responds: ['mitigate'],
        effects: [{ type: 'shield', percentMaxHp: 0.25, duration: 5 }] }),
      ultimate({ name: '海潮守護', desc: '幫全隊分擔傷害,自己也減傷', cooldown: 23, target: 'allAllies', responds: ['mitigate'],
        effects: [status('guard', 0.3, 5), status('mitigate', 0.35, 5, { target: 'self' })] }),
    ],
  },
];

HEROES.forEach(hydrateHeroText);

export const HERO_BY_ID = Object.fromEntries(HEROES.map((hero) => [hero.id, hero]));
