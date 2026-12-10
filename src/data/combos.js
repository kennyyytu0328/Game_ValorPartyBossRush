// 英雄連攜絕招資料表:兩位特定英雄同隊且大招皆就緒時,可合併消耗雙方大招施放連攜絕招。
import { hydrateNamedText } from '../i18n/hero-text.js';

const status = (kind, value, duration, extra = {}) => ({ type: 'status', kind, value, duration, ...extra });

export const COMBO_PREP_SECONDS = 6;

export const COMBOS = [
  {
    id: 'flame-meteor',
    name: '烈焰星隕',
    desc: '火浪與隕石同時轟炸全場,讓所有敵人同時更怕物理和魔法!',
    heroes: ['flame-swordsman', 'star-mage'],
    responds: ['aoe', 'burst'],
    colors: ['#f97316', '#38bdf8'],
    fx: { visual: 'meteors', zone: 'enemies', sound: 'comboBoom', shake: 'heavy' },
    parts: [
      {
        heroId: 'flame-swordsman',
        target: 'allEnemies',
        effects: [
          { type: 'damage', power: 2.8, damageType: 'physical', lifesteal: 0.5 },
          status('vulnerable', 0.25, 7, { damageType: 'physical' }),
        ],
      },
      {
        heroId: 'star-mage',
        target: 'allEnemies',
        effects: [
          { type: 'damage', power: 3.3, damageType: 'magic' },
          status('vulnerable', 0.25, 7, { damageType: 'magic' }),
          status('slow', 0.3, 5),
        ],
      },
    ],
  },
  {
    id: 'frost-meteor',
    name: '極凍星隕',
    desc: '先冰凍全場再降下巨型星霜隕石,爆出超大範圍魔法傷害!',
    heroes: ['star-mage', 'frost-queen'],
    responds: ['aoe', 'burst'],
    colors: ['#38bdf8', '#a5f3fc'],
    fx: { visual: 'blizzard', zone: 'enemies', sound: 'comboBoom', shake: 'heavy' },
    parts: [
      {
        heroId: 'frost-queen',
        target: 'allEnemies',
        effects: [
          status('freeze', 0, 3.5),
          { type: 'damage', power: 2.4, damageType: 'magic' },
        ],
      },
      {
        heroId: 'star-mage',
        target: 'allEnemies',
        effects: [
          { type: 'damage', power: 3.3, damageType: 'magic' },
          status('vulnerable', 0.25, 6, { damageType: 'magic' }),
        ],
      },
    ],
  },
  {
    id: 'shadow-thunder-slash',
    name: '影雷三連斬',
    desc: '雙刺客聯手爆出三連致命重斬,魔王讀條時傷害更加倍!',
    heroes: ['shadow-blade', 'storm-duelist'],
    responds: ['burst'],
    colors: ['#c084fc', '#facc15'],
    fx: { visual: 'slash', zone: 'target', sound: 'comboSlash', shake: 'heavy' },
    parts: [
      {
        heroId: 'shadow-blade',
        target: 'focus',
        effects: [
          { type: 'damage', power: 2.25, damageType: 'physical', hits: 2, bonusIfCasting: 1.8 },
        ],
      },
      {
        heroId: 'storm-duelist',
        target: 'focus',
        effects: [
          { type: 'damage', power: 5.1, damageType: 'physical', bonusIfCasting: 1.8 },
        ],
      },
    ],
  },
  {
    id: 'arrow-barrage',
    name: '箭雨烈砲',
    desc: '三波箭雨配上烈焰火砲齊射全場並破甲,火力瞬間傾瀉!',
    heroes: ['gale-ranger', 'ember-gunner'],
    responds: ['aoe', 'burst'],
    colors: ['#4ade80', '#fb923c'],
    fx: { visual: 'fire-sweep', zone: 'enemies', sound: 'comboBoom', shake: 'heavy' },
    parts: [
      {
        heroId: 'gale-ranger',
        target: 'allEnemies',
        effects: [
          { type: 'damage', power: 1.15, damageType: 'physical', hits: 3 },
        ],
      },
      {
        heroId: 'gale-ranger',
        target: 'self',
        effects: [
          status('haste', 0.6, 5),
        ],
      },
      {
        heroId: 'ember-gunner',
        target: 'allEnemies',
        effects: [
          { type: 'damage', power: 3.0, damageType: 'physical' },
          status('vulnerable', 0.25, 7, { damageType: 'physical' }),
        ],
      },
    ],
  },
  {
    id: 'thunder-avalanche',
    name: '雷霆雪崩',
    desc: '天雷重劈目標、雪崩橫掃全場,造成重度破甲並吸取大量生命!',
    heroes: ['thunder-valkyrie', 'winter-berserker'],
    responds: ['aoe', 'burst'],
    colors: ['#facc15', '#60a5fa'],
    fx: { visual: 'blizzard', zone: 'enemies', sound: 'comboBoom', shake: 'heavy' },
    parts: [
      {
        heroId: 'thunder-valkyrie',
        target: 'focus',
        effects: [
          { type: 'damage', power: 4.2, damageType: 'physical' },
          status('vulnerable', 0.3, 7, { damageType: 'physical' }),
        ],
      },
      {
        heroId: 'winter-berserker',
        target: 'allEnemies',
        effects: [
          { type: 'damage', power: 3.4, damageType: 'physical', lifesteal: 0.4 },
          status('slow', 0.25, 5),
        ],
      },
    ],
  },
  {
    id: 'sun-moon',
    name: '日月同輝',
    desc: '晨光治癒全隊並解除壞狀態,月華同時重擊全場敵人讓他們更怕魔法!',
    heroes: ['moon-mystic', 'dawn-priest'],
    responds: ['heal', 'cleanse', 'aoe'],
    colors: ['#fde68a', '#a78bfa'],
    fx: { visual: 'meteors', zone: 'enemies', sound: 'comboBoom', shake: 'heavy' },
    parts: [
      {
        heroId: 'dawn-priest',
        target: 'allAllies',
        effects: [
          { type: 'heal', percentMaxHp: 0.25 },
          { type: 'cleanse' },
        ],
      },
      {
        heroId: 'moon-mystic',
        target: 'allEnemies',
        effects: [
          { type: 'damage', power: 3.4, damageType: 'magic' },
          status('vulnerable', 0.25, 7, { damageType: 'magic' }),
        ],
      },
    ],
  },
  {
    id: 'thorn-breaker',
    name: '破魔荊棘',
    desc: '荊棘護甲解除全隊壞狀態並減傷,破魔重箭射向目標並破甲,魔王讀條時更痛!',
    heroes: ['curse-breaker', 'forest-guardian'],
    responds: ['cleanse', 'mitigate', 'burst'],
    colors: ['#4ade80', '#f472b6'],
    fx: { visual: 'slash', zone: 'target', sound: 'comboSlash', shake: 'heavy' },
    parts: [
      {
        heroId: 'forest-guardian',
        target: 'allAllies',
        effects: [
          { type: 'cleanse' },
          status('mitigate', 0.3, 5),
        ],
      },
      {
        heroId: 'curse-breaker',
        target: 'focus',
        effects: [
          { type: 'damage', power: 5.2, damageType: 'physical', bonusIfCasting: 1.6 },
          status('vulnerable', 0.3, 7, { damageType: 'physical' }),
        ],
      },
    ],
  },
  {
    id: 'star-shadow',
    name: '星影絕殺',
    desc: '詩人的樂曲讓全隊攻擊與速度暴增,虛空一擊緊接而來,魔王讀條時傷害更大!',
    heroes: ['void-walker', 'starlight-bard'],
    responds: ['burst'],
    colors: ['#818cf8', '#fbbf24'],
    fx: { visual: 'slash', zone: 'target', sound: 'comboSlash', shake: 'heavy' },
    parts: [
      {
        heroId: 'starlight-bard',
        target: 'allAllies',
        effects: [
          status('atkUp', 0.35, 7),
          status('haste', 0.35, 7),
        ],
      },
      {
        heroId: 'void-walker',
        target: 'focus',
        effects: [
          { type: 'damage', power: 5.4, damageType: 'magic', bonusIfCasting: 1.8 },
        ],
      },
    ],
  },
  // 第六章守護連攜:只防守、不打人,要先通關第六章的王才能用(requiresUnlock)
  {
    id: 'holy-bulwark',
    name: '聖光壁壘',
    desc: '全隊上大護盾、補血,再慢慢回血!',
    heroes: ['shield-knight', 'dawn-priest'],
    responds: ['mitigate', 'heal'],
    colors: ['#facc15', '#fde68a'],
    fx: { visual: 'dome', zone: 'heroes', sound: 'ultShield', shake: 'none' },
    requiresUnlock: true,
    parts: [
      { heroId: 'shield-knight', target: 'allAllies', effects: [{ type: 'shield', percentMaxHp: 0.3, duration: 6 }] },
      { heroId: 'dawn-priest', target: 'allAllies', effects: [{ type: 'heal', percentMaxHp: 0.2 }, status('regen', 0.03, 6)] },
    ],
  },
  {
    id: 'aurora-veil',
    name: '極光冰幕',
    desc: '冰幕讓全隊大減傷,還會慢慢回血!',
    heroes: ['glacier-paladin', 'aurora-oracle'],
    responds: ['mitigate', 'heal'],
    colors: ['#7dd3fc', '#c4b5fd'],
    fx: { visual: 'dome', zone: 'heroes', sound: 'ultShield', shake: 'none' },
    requiresUnlock: true,
    parts: [
      { heroId: 'glacier-paladin', target: 'allAllies', effects: [status('mitigate', 0.45, 6)] },
      { heroId: 'aurora-oracle', target: 'allAllies', effects: [status('regen', 0.04, 7)] },
    ],
  },
  {
    id: 'song-of-life',
    name: '生命之歌',
    desc: '大補全隊、解除壞狀態,並回血減傷!',
    heroes: ['forest-guardian', 'starlight-bard'],
    responds: ['mitigate', 'heal', 'cleanse'],
    colors: ['#4ade80', '#f9a8d4'],
    fx: { visual: 'leaf-wave', zone: 'heroes', sound: 'ultNature', shake: 'none' },
    requiresUnlock: true,
    parts: [
      { heroId: 'forest-guardian', target: 'allAllies', effects: [{ type: 'heal', percentMaxHp: 0.3 }, { type: 'cleanse' }] },
      { heroId: 'starlight-bard', target: 'allAllies', effects: [status('regen', 0.04, 6), status('mitigate', 0.15, 5)] },
    ],
  },
  {
    id: 'seraph-guard',
    name: '聖翼守護',
    desc: '全隊短暫無敵,之後還有薄護盾!',
    heroes: ['seraph-healer', 'shield-knight'],
    responds: ['mitigate'],
    colors: ['#fef3c7', '#facc15'],
    fx: { visual: 'light-wave', zone: 'heroes', sound: 'ultBless', shake: 'none' },
    requiresUnlock: true,
    parts: [
      { heroId: 'seraph-healer', target: 'allAllies', effects: [status('immune', 0, 2.5)] },
      { heroId: 'shield-knight', target: 'allAllies', effects: [{ type: 'shield', percentMaxHp: 0.15, duration: 8 }] },
    ],
  },
];

COMBOS.forEach((c) => hydrateNamedText('combo', c));

export const COMBO_BY_ID = Object.fromEntries(COMBOS.map((c) => [c.id, c]));

export function activeCombosForParty(partyIds) {
  const set = new Set(partyIds);
  return COMBOS.filter((c) => c.heroes.every((id) => set.has(id)));
}

// 守護連攜(requiresUnlock):只能有防守類效果,要先通關指定的王才能用
export const DEFENSE_EFFECT_TYPES = ['heal', 'shield', 'status', 'cleanse'];
export const DEFENSE_STATUS_KINDS = ['mitigate', 'regen', 'immune', 'guard'];

export function isComboUnlocked(combo, unlockedIds = []) {
  return !combo.requiresUnlock || unlockedIds.includes(combo.id);
}

export function availableCombos(partyIds, unlockedIds = []) {
  return activeCombosForParty(partyIds).filter((c) => isComboUnlocked(c, unlockedIds));
}

export function combosForHero(heroId) {
  return COMBOS.filter((c) => c.heroes.includes(heroId));
}
