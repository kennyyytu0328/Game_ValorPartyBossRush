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
    base: { hp: 35000, atk: 175, attackInterval: 2.2, mitigation: { physical: 0.05, magic: 0.05 }, damageType: 'physical' },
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
      goblin: { name: '小哥布林', hp: 550, atk: 55, attackInterval: 2.0, damageType: 'physical' },
    },
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'war-cry', outcome: 'interrupted',
      label: '每一次狂暴戰吼都打斷',
    },
    rewards: { xp: 220, skillPoints: 2, unlockHero: 'thunder-valkyrie', liftsLevelCap: true },
  },
  {
    id: 'lava-colossus', name: '熔岩巨像', stage: '2-1', chapter: 2, chapterBoss: false, recommendedLevel: 6,
    base: { hp: 33000, atk: 188, attackInterval: 2.4, mitigation: { physical: 0.1, magic: 0.1 }, damageType: 'physical' },
    info: {
      traits: ['熔岩巨像會張開滾燙護盾,沒打破就會爆炸。', '它的熔岩重錘會重擊前排坦克。'],
      recommendedRoles: ['tank', 'assassin', 'marksman'],
      required: ['mitigate', 'burst'],
      tips: ['巨像開盾時,集中爆發技能打破護盾。', '看到熔岩重錘讀條,立刻讓坦克開減傷。'],
    },
    abilities: [
      {
        id: 'magma-shell', name: '熔岩護盾', hint: '巨像開盾了!快用爆發打破護盾',
        trigger: { type: 'interval', every: 18, first: 10 },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['burst'],
        effects: [{
          type: 'bossShield', percentMaxHp: 0.04, duration: 7,
          onExpire: [{ type: 'damage', power: 1.5, damageType: 'magic' }],
        }],
      },
      {
        id: 'molten-slam', name: '熔岩重錘', hint: '重錘砸向前排!讓坦克開護盾',
        trigger: { type: 'interval', every: 15, first: 14 },
        castTime: 3, interruptible: false, target: 'currentTarget',
        responds: ['mitigate'], effects: [{ type: 'damage', power: 5.5 }],
      },
    ],
    minions: {},
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'molten-slam', outcome: 'mitigated',
      label: '每次熔岩重錘都用護盾或減傷擋住',
    },
    rewards: { xp: 280, skillPoints: 2, unlockHero: 'starlight-bard' },
  },
  {
    id: 'flame-shaman', name: '烈焰祭司', stage: '2-2', chapter: 2, chapterBoss: false, recommendedLevel: 7,
    base: { hp: 36500, atk: 168, attackInterval: 2.3, mitigation: { physical: 0.05, magic: 0.1 }, damageType: 'magic' },
    info: {
      traits: ['烈焰祭司會召喚火焰小鬼干擾隊伍。', '它的烈焰咒語會燒傷全隊,必須打斷。'],
      recommendedRoles: ['assassin', 'mage', 'support'],
      required: ['interrupt', 'aoe'],
      tips: ['火焰小鬼出現時,用範圍技能快速清掉。', '看到烈焰咒語讀條,馬上用打斷阻止。'],
    },
    abilities: [
      {
        id: 'summon-imps', name: '召喚火鬼', hint: '火焰小鬼來了!集火並用範圍技能清場',
        trigger: { type: 'hpBelow', thresholds: [0.7, 0.35] },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['aoe'], effects: [{ type: 'summon', unitId: 'ember-imp', count: 2 }],
      },
      {
        id: 'inferno-chant', name: '烈焰咒語', hint: '祭司正在吟唱!快用打斷技能阻止',
        trigger: { type: 'interval', every: 16, first: 10 },
        castTime: 3, interruptible: true, target: 'allHeroes',
        responds: ['interrupt'],
        effects: [
          { type: 'damage', power: 1.8, damageType: 'magic' },
          status('dot', 0.25, 6, { cleansable: true, damageType: 'magic' }),
        ],
      },
    ],
    minions: {
      'ember-imp': { name: '火焰小鬼', hp: 700, atk: 65, attackInterval: 2.0, damageType: 'magic' },
    },
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'inferno-chant', outcome: 'interrupted',
      label: '每一次烈焰咒語都打斷',
    },
    rewards: { xp: 340, skillPoints: 2, unlockHero: 'storm-duelist' },
  },
  {
    id: 'magma-dragon', name: '熔岩魔龍', stage: '2-3', chapter: 2, chapterBoss: true, recommendedLevel: 9,
    base: { hp: 46000, atk: 160, attackInterval: 2.4, mitigation: { physical: 0.1, magic: 0.1 }, damageType: 'physical' },
    info: {
      traits: ['熔岩地穴的終極魔王,會噴出灼熱龍炎燒傷全隊。', '它的滅世龍吼會強化自己並展開護盾。'],
      recommendedRoles: ['tank', 'support', 'assassin'],
      required: ['mitigate', 'heal', 'interrupt'],
      tips: ['龍炎吐息來襲時,開全隊護盾並準備補血。', '看到滅世龍吼讀條,務必用打斷技能阻止。'],
    },
    abilities: [
      {
        id: 'dragon-breath', name: '龍炎吐息', hint: '全隊龍炎來襲!開護盾並準備補血',
        trigger: { type: 'interval', every: 16, first: 11 },
        castTime: 3, interruptible: false, target: 'allHeroes',
        responds: ['mitigate', 'heal'],
        effects: [
          { type: 'damage', power: 1.35, damageType: 'magic' },
          status('dot', 0.2, 6, { cleansable: true, damageType: 'magic' }),
        ],
      },
      {
        id: 'dragon-roar', name: '滅世龍吼', hint: '魔龍要狂吼強化了!快用打斷阻止',
        trigger: { type: 'interval', every: 20, first: 16 },
        castTime: 3, interruptible: true, target: 'allEnemies',
        responds: ['interrupt'],
        effects: [
          status('atkUp', 0.8, 10),
          {
            type: 'bossShield', percentMaxHp: 0.045, duration: 7,
            onExpire: [{ type: 'damage', power: 1.6, damageType: 'magic' }],
          },
        ],
      },
    ],
    minions: {},
    star3: { type: 'minHeroHpRatioAtLeast', threshold: 0.3, label: '沒有英雄的血量低於 30%' },
    rewards: { xp: 450, skillPoints: 3, unlockHero: 'ember-gunner', liftsLevelCap: true },
  },
];

export const BOSS_BY_ID = Object.fromEntries(BOSSES.map((boss) => [boss.id, boss]));
