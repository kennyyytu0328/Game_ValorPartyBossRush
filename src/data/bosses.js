const status = (kind, value, duration, extra = {}) => ({ type: 'status', kind, value, duration, ...extra });

export const BOSSES = [
  {
    id: 'stone-golem', name: '森林石巨人', stage: '1-1', chapter: 1, chapterBoss: false, recommendedLevel: 1,
    base: { hp: 26000, atk: 150, attackInterval: 2.5, mitigation: { physical: 0.1, magic: 0.1 }, damageType: 'physical' },
    info: {
      traits: ['石巨人又大又硬,打起來很久。', '它會舉起拳頭,重重砸向前排。'],
      recommendedRoles: ['tank', 'support'],
      required: ['mitigate'],
      tips: ['看到它舉拳,就讓坦克開護盾。', '擋住重擊,就能拿到第三顆星。'],
    },
    abilities: [
      {
        id: 'earth-smash', name: '大地重擊', hint: '重擊前排!讓坦克開護盾',
        trigger: { type: 'interval', every: 15, first: 12 },
        castTime: 3, interruptible: false, target: 'currentTarget',
        responds: ['mitigate'], effects: [{ type: 'damage', power: 6 }],
      },
    ],
    minions: {},
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'earth-smash', outcome: 'mitigated',
      label: '每次大地重擊都用護盾或減傷擋住',
    },
    rewards: { xp: 120, skillPoints: 2, unlockHero: 'forest-guardian', unlockFeature: 'skillUpgrade' },
  },
  {
    id: 'spore-king', name: '毒孢蘑菇王', stage: '1-2', chapter: 1, chapterBoss: false, recommendedLevel: 2,
    base: { hp: 32000, atk: 78, attackInterval: 2.5, mitigation: { physical: 0.1, magic: 0 }, damageType: 'physical' },
    info: {
      traits: ['蘑菇王會噴出毒孢子,全隊都會中毒。', '中毒的英雄會一直慢慢掉血。'],
      recommendedRoles: ['support', 'tank'],
      required: ['heal'],
      tips: ['毒孢子噴出前,先準備好補血。', '有解毒技能的話,用它清掉中毒。'],
    },
    abilities: [
      {
        id: 'spore-burst', name: '毒孢噴發', hint: '全隊中毒!準備補血或解毒',
        trigger: { type: 'interval', every: 14, first: 8 },
        castTime: 2.5, interruptible: false, target: 'allHeroes',
        responds: ['heal', 'cleanse'],
        effects: [
          { type: 'damage', power: 1.2, damageType: 'magic' },
          status('dot', 0.35, 8, { cleansable: true, damageType: 'magic' }),
        ],
      },
    ],
    minions: {},
    star3: { type: 'minHeroHpRatioAtLeast', threshold: 0.3, label: '沒有英雄的血量低於 30%' },
    rewards: { xp: 160, skillPoints: 2, unlockHero: 'frost-queen' },
  },
  {
    id: 'goblin-chief', name: '哥布林大酋長', stage: '1-3', chapter: 1, chapterBoss: true, recommendedLevel: 4,
    base: { hp: 34000, atk: 175, attackInterval: 2.2, mitigation: { physical: 0.05, magic: 0.05 }, damageType: 'physical' },
    info: {
      traits: ['大酋長血少時會吹號角,叫小哥布林來幫忙。', '它的戰吼會讓全場敵人變得更兇。'],
      recommendedRoles: ['assassin', 'mage'],
      required: ['interrupt', 'aoe'],
      tips: ['小哥布林來了,點牠們集火,再用範圍技能。', '看到它要戰吼,趕快用打斷技能。', '戰吼被打斷,戰鬥就輕鬆很多。'],
    },
    abilities: [
      {
        id: 'call-goblins', name: '召喚號角', hint: '小哥布林來了!點牠們集火,再放範圍技能',
        trigger: { type: 'hpBelow', thresholds: [0.7, 0.35] },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['aoe'], effects: [{ type: 'summon', unitId: 'goblin', count: 3 }],
      },
      {
        id: 'war-cry', name: '狂暴戰吼', hint: '大酋長要戰吼了!用打斷技能阻止',
        trigger: { type: 'interval', every: 16, first: 10 },
        castTime: 3, interruptible: true, target: 'allEnemies',
        responds: ['interrupt'], effects: [status('atkUp', 1.0, 10)],
      },
    ],
    minions: {
      goblin: { name: '小哥布林', hp: 1500, atk: 50, attackInterval: 2.0, damageType: 'physical' },
    },
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'war-cry', outcome: 'interrupted',
      label: '每一次狂暴戰吼都打斷',
    },
    rewards: { xp: 220, skillPoints: 2, liftsLevelCap: true },
  },
];

export const BOSS_BY_ID = Object.fromEntries(BOSSES.map((boss) => [boss.id, boss]));
