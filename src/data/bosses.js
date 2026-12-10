const status = (kind, value, duration, extra = {}) => ({ type: 'status', kind, value, duration, ...extra });

export const BOSSES = [
  {
    id: 'stone-golem', name: '森林石巨人', stage: '1-1', chapter: 1, chapterBoss: false, recommendedLevel: 1,
    base: { hp: 26000, atk: 150, attackInterval: 2.5, mitigation: { physical: 0.22, magic: 0 }, damageType: 'physical' },
    info: {
      traits: ['石巨人又大又硬,打起來很久。', '它會舉起拳頭,重重砸向前排。'],
      recommendedRoles: ['tank', 'support', 'mage'],
      required: ['mitigate'],
      tips: [
        '看到「大地重擊」(不可打斷)讀條,就讓坦克開護盾扛住。',
        '石巨人怕魔法攻擊,帶星辰魔導師打得更快;刺客趁讀條用「背刺」也能重創它!',
        '每次重擊都用護盾或減傷擋住,就能拿到第三顆星。',
      ],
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
    base: { hp: 32000, atk: 78, attackInterval: 2.5, mitigation: { physical: 0.2, magic: 0 }, damageType: 'physical' },
    info: {
      traits: ['蘑菇王會噴出毒孢子,全隊都會中毒。', '中毒的英雄會一直慢慢掉血。'],
      recommendedRoles: ['support', 'tank', 'mage'],
      required: ['heal'],
      tips: [
        '毒孢子噴出前,先準備好補血。',
        '剛加入的森林守護者(坦克)與晨光祭司的大招都能幫全隊解毒!',
        '蘑菇王怕魔法攻擊,帶法師打得更快。',
      ],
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
    base: { hp: 35000, atk: 175, attackInterval: 2.2, mitigation: { physical: 0, magic: 0.22 }, damageType: 'physical' },
    info: {
      traits: ['大酋長血少時會吹號角,叫小哥布林來幫忙。', '它的戰吼會讓全場敵人變得更兇。'],
      recommendedRoles: ['assassin', 'mage', 'tank'],
      required: ['interrupt', 'aoe'],
      tips: [
        '小哥布林來了,點牠們集火,再用法師(星辰魔導師/寒冰女皇)的範圍技能清場。',
        '看到「狂暴戰吼」(可打斷)讀條,趕快用暗影刀客的「瞬步斷法」阻止!',
        '每次戰吼都成功打斷,就能拿到第三顆星。',
      ],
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
    base: { hp: 33000, atk: 200, attackInterval: 2.4, mitigation: { physical: 0.26, magic: 0 }, damageType: 'physical' },
    info: {
      traits: ['熔岩巨像會張開滾燙護盾,沒打破就會爆炸。', '它的熔岩重錘會重擊前排坦克。'],
      recommendedRoles: ['tank', 'mage', 'assassin'],
      required: ['mitigate', 'burst'],
      tips: [
        '巨像展開「熔岩護盾」時,集中法師與刺客的爆發技能打破護盾,避免爆炸!',
        '看到「熔岩重錘」(不可打斷)讀條,立刻讓坦克開護盾或減傷扛住。',
        '熔岩巨像很怕魔法,帶星辰魔導師搭配寒冰女皇打起來特別痛!',
      ],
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
    base: { hp: 36500, atk: 178, attackInterval: 2.3, mitigation: { physical: 0, magic: 0.28 }, damageType: 'magic' },
    info: {
      traits: ['烈焰祭司會召喚火焰小鬼干擾隊伍。', '它的烈焰咒語會燒傷全隊,必須打斷。'],
      recommendedRoles: ['assassin', 'fighter', 'marksman'],
      required: ['interrupt', 'aoe'],
      tips: [
        '火焰小鬼出現時,用烈焰劍士或法師的範圍大招快速清掉。',
        '看到「烈焰咒語」(可打斷)讀條,馬上用暗影刀客(刺客)或雷霆女武神(戰士)打斷!',
        '祭司本體怕物理攻擊,剛加入的星輝詩人(輔助)能幫全隊加攻加速。',
      ],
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
      tips: [
        '「龍炎吐息」(不可打斷)來襲時,讓坦克開全隊護盾、輔助準備補血或解毒。',
        '看到「滅世龍吼」(可打斷)讀條,務必用暗影刀客或雷霆女武神打斷,阻止牠加攻開盾!',
        '剛加入的疾雷雙刃(刺客)單體輸出最高,趁魔龍讀條放大招最痛。',
      ],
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
  {
    id: 'frost-yeti', name: '寒霜雪怪', stage: '3-1', chapter: 3, chapterBoss: false, recommendedLevel: 11,
    base: { hp: 43000, atk: 212, attackInterval: 2.4, mitigation: { physical: 0.28, magic: 0 }, damageType: 'physical' },
    info: {
      traits: ['寒霜雪怪力大無窮,會高舉雙拳引發雪崩重擊前排。', '牠吹出的刺骨寒風會讓全隊凍傷並緩速。'],
      recommendedRoles: ['tank', 'support', 'mage'],
      required: ['mitigate', 'heal'],
      tips: [
        '看到「雪崩重錘」(不可打斷)讀條,立刻讓坦克開護盾或減傷扛住。',
        '「刺骨寒風」會讓全隊凍傷緩速,準備好群體補血與驅散!',
        '寒霜雪怪怕魔法攻擊,讓星辰魔導師配寒冰女皇聯手輸出最有效!',
      ],
    },
    abilities: [
      {
        id: 'avalanche-slam', name: '雪崩重錘', hint: '重擊前排!讓坦克開護盾',
        trigger: { type: 'interval', every: 15, first: 12 },
        castTime: 3, interruptible: false, target: 'currentTarget',
        responds: ['mitigate'], effects: [{ type: 'damage', power: 5.8 }],
      },
      {
        id: 'frost-bite', name: '刺骨寒風', hint: '全隊凍傷緩速!準備補血或驅散',
        trigger: { type: 'interval', every: 18, first: 9 },
        castTime: 2.5, interruptible: false, target: 'allHeroes',
        responds: ['heal', 'cleanse'],
        effects: [
          { type: 'damage', power: 1.25, damageType: 'magic' },
          status('dot', 0.22, 6, { cleansable: true, damageType: 'magic' }),
          status('slow', 0.25, 5, { cleansable: true }),
        ],
      },
    ],
    minions: {},
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'avalanche-slam', outcome: 'mitigated',
      label: '每次雪崩重錘都用護盾或減傷擋住',
    },
    rewards: { xp: 520, skillPoints: 2, unlockHero: 'glacier-paladin' },
  },
  {
    id: 'ice-lich', name: '冰霜巫妖', stage: '3-2', chapter: 3, chapterBoss: false, recommendedLevel: 12,
    base: { hp: 44000, atk: 238, attackInterval: 2.3, mitigation: { physical: 0, magic: 0.3 }, damageType: 'magic' },
    info: {
      traits: ['冰霜巫妖會召喚寒霜冰靈並張開寒冰結界。', '牠的極凍詛咒會重創全隊,必須及時打斷。'],
      recommendedRoles: ['assassin', 'fighter', 'marksman'],
      required: ['interrupt', 'aoe', 'burst'],
      tips: [
        '寒霜冰靈出現時,用範圍大招迅速清場。',
        '看到「極凍詛咒」(可打斷)讀條,立刻用暗影刀客或雷霆女武神打斷!',
        '剛加入的冰川聖騎(坦克)大招可為全隊上盾並驅散凍傷。',
      ],
    },
    abilities: [
      {
        id: 'summon-wisp', name: '召喚冰靈', hint: '寒霜冰靈來了!集火並用範圍技能清場',
        trigger: { type: 'hpBelow', thresholds: [0.7, 0.35] },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['aoe'], effects: [{ type: 'summon', unitId: 'frost-wisp', count: 2 }],
      },
      {
        id: 'glacial-curse', name: '極凍詛咒', hint: '巫妖正在吟唱!快用打斷技能阻止',
        trigger: { type: 'interval', every: 16, first: 10 },
        castTime: 3, interruptible: true, target: 'allHeroes',
        responds: ['interrupt'],
        effects: [
          { type: 'damage', power: 1.9, damageType: 'magic' },
          status('dot', 0.25, 6, { cleansable: true, damageType: 'magic' }),
        ],
      },
      {
        id: 'frost-barrier', name: '寒冰結界', hint: '巫妖開盾了!快用爆發打破護盾',
        trigger: { type: 'interval', every: 20, first: 15 },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['burst'],
        effects: [{
          type: 'bossShield', percentMaxHp: 0.04, duration: 7,
          onExpire: [{ type: 'damage', power: 1.5, damageType: 'magic' }],
        }],
      },
    ],
    minions: {
      'frost-wisp': { name: '寒霜冰靈', hp: 950, atk: 80, attackInterval: 2.0, damageType: 'magic' },
    },
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'glacial-curse', outcome: 'interrupted',
      label: '每一次極凍詛咒都打斷',
    },
    rewards: { xp: 600, skillPoints: 2, unlockHero: 'aurora-oracle' },
  },
  {
    id: 'frost-wyrm', name: '永凍冰龍', stage: '3-3', chapter: 3, chapterBoss: true, recommendedLevel: 14,
    base: { hp: 50000, atk: 255, attackInterval: 2.35, mitigation: { physical: 0.12, magic: 0.12 }, damageType: 'physical' },
    info: {
      traits: ['寒霜雪原的終極魔王,極寒吐息會凍傷並緩速全隊。', '牠的絕對零度會強化自己並展開厚重冰盾。'],
      recommendedRoles: ['tank', 'support', 'assassin'],
      required: ['mitigate', 'heal', 'interrupt'],
      tips: [
        '「極寒吐息」(不可打斷)來襲時,讓坦克開全隊護盾,並用極光神官驅散凍傷與緩速!',
        '看到「絕對零度」(可打斷)讀條,務必立刻打斷,阻止冰龍加攻開盾。',
        '冰龍血量厚實,善用破甲與暴擊輸出拉高 DPS!',
      ],
    },
    abilities: [
      {
        id: 'blizzard-breath', name: '極寒吐息', hint: '全隊極寒吐息!開護盾並準備補血驅散',
        trigger: { type: 'interval', every: 16, first: 10 },
        castTime: 3, interruptible: false, target: 'allHeroes',
        responds: ['mitigate', 'heal', 'cleanse'],
        effects: [
          { type: 'damage', power: 1.45, damageType: 'magic' },
          status('dot', 0.2, 6, { cleansable: true, damageType: 'magic' }),
          status('slow', 0.25, 5, { cleansable: true }),
        ],
      },
      {
        id: 'absolute-zero', name: '絕對零度', hint: '冰龍要釋放絕對零度!快用打斷阻止',
        trigger: { type: 'interval', every: 20, first: 16 },
        castTime: 3, interruptible: true, target: 'allEnemies',
        responds: ['interrupt'],
        effects: [
          status('atkUp', 0.85, 10),
          {
            type: 'bossShield', percentMaxHp: 0.045, duration: 7,
            onExpire: [{ type: 'damage', power: 1.6, damageType: 'magic' }],
          },
        ],
      },
    ],
    minions: {},
    star3: { type: 'minHeroHpRatioAtLeast', threshold: 0.3, label: '沒有英雄的血量低於 30%' },
    rewards: { xp: 750, skillPoints: 3, unlockHero: 'winter-berserker', liftsLevelCap: true },
  },
  {
    id: 'abyss-gargoyle', name: '深淵石像鬼', stage: '4-1', chapter: 4, chapterBoss: false, recommendedLevel: 16,
    base: { hp: 52000, atk: 262, attackInterval: 2.4, mitigation: { physical: 0.3, magic: 0 }, damageType: 'physical' },
    info: {
      traits: ['深淵石像鬼會張開石翼俯衝,重擊前排。', '牠的深淵尖嘯會震傷全隊,還會留下燒灼。'],
      recommendedRoles: ['tank', 'support', 'mage'],
      required: ['mitigate', 'heal'],
      tips: [
        '看到「石翼重擊」(不可打斷)讀條,立刻讓坦克開護盾或減傷扛住。',
        '「深淵尖嘯」會讓全隊持續掉血,準備好群體補血與驅散!',
        '石像鬼的石皮很硬,魔法攻擊打起來更有效!',
      ],
    },
    abilities: [
      {
        id: 'stone-dive', name: '石翼重擊', hint: '俯衝重擊前排!讓坦克開護盾',
        trigger: { type: 'interval', every: 15, first: 12 },
        castTime: 3, interruptible: false, target: 'currentTarget',
        responds: ['mitigate'], effects: [{ type: 'damage', power: 6 }],
      },
      {
        id: 'abyss-howl', name: '深淵尖嘯', hint: '全隊被尖嘯震傷!準備補血或驅散',
        trigger: { type: 'interval', every: 18, first: 9 },
        castTime: 2.5, interruptible: false, target: 'allHeroes',
        responds: ['heal', 'cleanse'],
        effects: [
          { type: 'damage', power: 1.15, damageType: 'magic' },
          status('dot', 0.2, 6, { cleansable: true, damageType: 'magic' }),
        ],
      },
    ],
    minions: {},
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'stone-dive', outcome: 'mitigated',
      label: '每次石翼重擊都用護盾或減傷擋住',
    },
    rewards: { xp: 860, skillPoints: 2, unlockHero: 'moon-mystic' },
  },
  {
    id: 'abyss-assassin', name: '深淵暗殺者', stage: '4-2', chapter: 4, chapterBoss: false, recommendedLevel: 17,
    base: { hp: 54000, atk: 270, attackInterval: 2.1, mitigation: { physical: 0.05, magic: 0.28 }, damageType: 'physical' },
    info: {
      traits: ['深淵暗殺者會躲進陰影,突襲血量最低的後排英雄。', '牠還會展開暗影帷幕,沒打破就會爆炸。'],
      recommendedRoles: ['tank', 'support', 'assassin'],
      required: ['mitigate', 'heal', 'burst'],
      tips: [
        '看到「暗影突襲」(不可打斷)讀條,幫被盯上的後排英雄開護盾或補血!',
        '暗殺者開「暗影帷幕」時,集中爆發技能打破護盾,避免爆炸!',
        '剛加入的月影祕術師,她的月光結界能為全隊上盾,突襲來臨前先開!',
      ],
    },
    abilities: [
      {
        id: 'shadow-ambush', name: '暗影突襲', hint: '突襲最脆弱的後排!開護盾或補血',
        trigger: { type: 'interval', every: 16, first: 10 },
        castTime: 3, interruptible: false, target: 'lowestHpBack',
        responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 2.5 }],
      },
      {
        id: 'shadow-veil', name: '暗影帷幕', hint: '暗殺者開盾了!快用爆發打破護盾',
        trigger: { type: 'interval', every: 20, first: 15 },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['burst'],
        effects: [{
          type: 'bossShield', percentMaxHp: 0.04, duration: 7,
          onExpire: [{ type: 'damage', power: 1.5, damageType: 'magic' }],
        }],
      },
    ],
    minions: {},
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'shadow-ambush', outcome: 'mitigatedOrHealed',
      label: '每次暗影突襲都用護盾、減傷或補血接住',
    },
    rewards: { xp: 960, skillPoints: 2, unlockHero: 'curse-breaker' },
  },
  {
    id: 'void-mage', name: '虛空法師', stage: '4-3', chapter: 4, chapterBoss: true, recommendedLevel: 19,
    base: { hp: 76000, atk: 350, attackInterval: 2.35, mitigation: { physical: 0, magic: 0.3 }, damageType: 'magic' },
    info: {
      traits: ['虛空深淵的終極魔王,虛空吟唱會重創並灼燒全隊。', '牠的虛空牢籠會封印不會解除狀態的英雄裡攻擊最強的,讓他無法出手。'],
      recommendedRoles: ['support', 'assassin', 'fighter'],
      required: ['interrupt', 'cleanse'],
      tips: [
        '看到「虛空吟唱」(可打斷)讀條,務必立刻打斷,不然全隊會重傷!',
        '被「虛空牢籠」封印的英雄無法行動,要用解除狀態救他;會解除壞狀態的英雄不會被關。',
        '剛加入的破魔弓手,她的破咒箭能救出被關住的隊友!',
      ],
    },
    abilities: [
      {
        id: 'void-chant', name: '虛空吟唱', hint: '虛空法師正在吟唱!快用打斷技能阻止',
        trigger: { type: 'interval', every: 20, first: 10 },
        castTime: 3, interruptible: true, target: 'allHeroes',
        responds: ['interrupt'],
        effects: [
          { type: 'damage', power: 2.5, damageType: 'magic' },
          status('dot', 0.25, 6, { cleansable: true, damageType: 'magic' }),
        ],
      },
      {
        id: 'void-cage', name: '虛空牢籠', hint: '牢籠要關人了!準備用解除狀態救他',
        trigger: { type: 'interval', every: 20, first: 13 },
        castTime: 2.5, interruptible: false, target: 'topAtkNonCleanser',
        responds: ['cleanse'],
        effects: [status('seal', 0, 8, { cleansable: true })],
      },
    ],
    minions: {},
    star3: { type: 'noStatusExpired', kind: 'seal', label: '每次虛空牢籠都用解除狀態救出隊友' },
    rewards: { xp: 1200, skillPoints: 3, unlockHero: 'void-walker', liftsLevelCap: true },
  },
  {
    id: 'temple-warden', name: '神殿守衛石像', stage: '5-1', chapter: 5, chapterBoss: false, recommendedLevel: 21,
    base: { hp: 63000, atk: 345, attackInterval: 2.4, mitigation: { physical: 0.3, magic: 0.05 }, damageType: 'physical' },
    info: {
      traits: ['神殿守衛石像會揮動巨劍,重擊站在最前面的英雄。', '牠還會低聲吟唱古老的咒文,震傷全隊。'],
      recommendedRoles: ['tank', 'support', 'assassin'],
      required: ['mitigate', 'interrupt'],
      tips: [
        '看到「石劍重斬」(不可打斷)讀條,立刻讓坦克開護盾或減傷扛住。',
        '「神殿聖歌」(可打斷)讀條完成會震傷全隊,別讓牠唱完!',
        '石像的外殼很硬,耐心輸出,別急著硬拼。',
      ],
    },
    abilities: [
      {
        id: 'warden-slash', name: '石劍重斬', hint: '巨劍砸向前排!讓坦克開護盾',
        trigger: { type: 'interval', every: 15, first: 12 },
        castTime: 3, interruptible: false, target: 'currentTarget',
        responds: ['mitigate'], effects: [{ type: 'damage', power: 6.4 }],
      },
      {
        id: 'temple-hymn', name: '神殿聖歌', hint: '石像正在吟唱!快用打斷技能阻止',
        trigger: { type: 'interval', every: 18, first: 9 },
        castTime: 3, interruptible: true, target: 'allHeroes',
        responds: ['interrupt'],
        effects: [{ type: 'damage', power: 1.9, damageType: 'magic' }],
      },
    ],
    minions: {},
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'temple-hymn', outcome: 'interrupted',
      label: '每一次神殿聖歌都打斷',
    },
    rewards: { xp: 1300, skillPoints: 2, unlockFormations: ['iron-wall', 'assault'] },
  },
  {
    id: 'storm-hawk-knight', name: '風暴鷹騎士', stage: '5-2', chapter: 5, chapterBoss: false, recommendedLevel: 22,
    base: { hp: 60000, atk: 480, attackInterval: 1.8, mitigation: { physical: 0.05, magic: 0.15 }, damageType: 'physical' },
    info: {
      traits: ['風暴鷹騎士會乘著風俯衝,突襲血量最低的後排英雄。', '血量變少時,牠會召喚風暴小鷹助陣。'],
      recommendedRoles: ['tank', 'support', 'mage'],
      required: ['mitigate', 'heal', 'aoe'],
      tips: [
        '看到「疾風突襲」(不可打斷)讀條,幫被盯上的後排英雄開護盾或補血!',
        '風暴小鷹成群飛來時,用範圍技能一口氣清掉。',
        '別讓任何英雄的血量掉得太低,不然很難撐到最後。',
      ],
    },
    abilities: [
      {
        id: 'gale-ambush', name: '疾風突襲', hint: '突襲最脆弱的後排!開護盾或補血',
        trigger: { type: 'interval', every: 16, first: 10 },
        castTime: 3, interruptible: false, target: 'lowestHpBack',
        responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 1.7 }],
      },
      {
        id: 'call-hawks', name: '召喚風暴鷹', hint: '風暴小鷹來了!用範圍技能清場',
        trigger: { type: 'hpBelow', thresholds: [0.7, 0.35] },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['aoe'], effects: [{ type: 'summon', unitId: 'storm-hawk', count: 3 }],
      },
    ],
    minions: {
      'storm-hawk': { name: '風暴小鷹', hp: 900, atk: 120, attackInterval: 1.9, damageType: 'physical' },
    },
    star3: { type: 'minHeroHpRatioAtLeast', threshold: 0.3, label: '沒有英雄的血量低於 30%' },
    rewards: { xp: 1450, skillPoints: 2, unlockFormations: ['renewal'] },
  },
  {
    id: 'fallen-angel', name: '墮落天使', stage: '5-3', chapter: 5, chapterBoss: true, recommendedLevel: 24,
    phases: [1, 0.5],
    base: { hp: 58000, atk: 300, attackInterval: 2.3, mitigation: { physical: 0.1, magic: 0.2 }, damageType: 'magic' },
    phaseStats: { 2: { atkMult: 1, attackInterval: 1.9, thorns: 0.25 } },
    phaseHints: { 2: '墮落天使變身了!她長出黑暗荊棘,打她的英雄都會被刺傷!' },
    info: {
      traits: ['天空神殿的終極魔王,會吟唱聖歌重創全隊,還會張開聖光結界。', '血量剩一半時,她會墮落變身,長出會刺傷人的黑暗荊棘。'],
      recommendedRoles: ['tank', 'support', 'assassin'],
      required: ['interrupt', 'mitigate', 'heal'],
      tips: [
        '看到「聖光詠唱」(可打斷)讀條,務必立刻打斷,不然全隊會重傷!',
        '她變身之後,打法會完全不同,先看清楚發生了什麼再應對。',
        '別在前半場把資源全部用光。',
      ],
    },
    abilities: [
      {
        id: 'holy-chant', name: '聖光詠唱', hint: '墮落天使正在詠唱!快用打斷技能阻止',
        trigger: { type: 'interval', every: 18, first: 10 },
        castTime: 3, interruptible: true, target: 'allHeroes',
        responds: ['interrupt'],
        effects: [
          { type: 'damage', power: 2.4, damageType: 'magic' },
          status('dot', 0.22, 6, { cleansable: true, damageType: 'magic' }),
        ],
      },
      {
        id: 'radiant-ward', name: '聖光結界', hint: '墮落天使開盾了!快用爆發打破護盾',
        trigger: { type: 'interval', every: 22, first: 14 },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['burst'],
        effects: [{
          type: 'bossShield', percentMaxHp: 0.09, duration: 7,
          onExpire: [{ type: 'damage', power: 1.5, damageType: 'magic' }],
        }],
      },
      {
        id: 'dark-ambush', name: '暗黑突襲', hint: '暗黑之翼撲向後排!開護盾或補血',
        phase: 2,
        trigger: { type: 'interval', every: 14, first: 8 },
        castTime: 3, interruptible: false, target: 'lowestHpBack',
        responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 2.2 }],
      },
    ],
    minions: {},
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'dark-ambush', outcome: 'mitigatedOrHealed',
      label: '每次暗黑突襲都用護盾、減傷或補血接住',
    },
    rewards: { xp: 1800, skillPoints: 3, unlockHero: 'seraph-healer', liftsLevelCap: true },
  },
  {
    id: 'coral-crab', name: '珊瑚巨蟹', stage: '6-1', chapter: 6, chapterBoss: false, recommendedLevel: 26,
    base: { hp: 64000, atk: 365, attackInterval: 2.4, mitigation: { physical: 0.35, magic: 0.05 }, damageType: 'physical' },
    info: {
      traits: ['珊瑚巨蟹會用巨鉗重壓站在最前面的英雄。', '牠還會從珊瑚叢裡突刺血量最低的後排英雄。'],
      recommendedRoles: ['tank', 'support', 'mage'],
      required: ['mitigate', 'heal'],
      tips: [
        '看到「巨鉗重壓」(不可打斷)讀條,讓坦克準備扛住!',
        '「珊瑚突刺」會找最虛弱的後排英雄,記得照顧他。',
        '巨蟹的殼很硬,魔法比較打得動。',
      ],
    },
    abilities: [
      {
        id: 'claw-crush', name: '巨鉗重壓', hint: '巨鉗夾向前排!讓坦克準備扛住',
        trigger: { type: 'interval', every: 15, first: 12 },
        castTime: 3, interruptible: false, target: 'currentTarget',
        responds: ['mitigate'], effects: [{ type: 'damage', power: 6.6 }],
      },
      {
        id: 'coral-ambush', name: '珊瑚突刺', hint: '珊瑚刺向最脆弱的後排!',
        trigger: { type: 'interval', every: 16, first: 8 },
        castTime: 3, interruptible: false, target: 'lowestHpBack',
        responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 1.9 }],
      },
    ],
    minions: {},
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'claw-crush', outcome: 'mitigated',
      label: '每一次巨鉗重壓都用護盾或減傷擋住',
    },
    rewards: { xp: 2000, skillPoints: 2, unlockCombos: ['holy-bulwark', 'aurora-veil'] },
  },
  {
    id: 'abyss-siren', name: '深海女妖', stage: '6-2', chapter: 6, chapterBoss: false, recommendedLevel: 27,
    base: { hp: 70000, atk: 500, attackInterval: 1.5, mitigation: { physical: 0.1, magic: 0.25 }, damageType: 'magic' },
    info: {
      traits: ['深海女妖會用泡泡牢籠關住攻擊最強、又不會解除狀態的英雄。', '血量變少時,她會召來成群的小魚。'],
      recommendedRoles: ['support', 'mage', 'fighter'],
      required: ['cleanse', 'aoe'],
      tips: [
        '被「泡泡牢籠」關住的英雄不能行動,要想辦法救他出來。',
        '小魚群一出現就要快點清掉,不然會越咬越痛。',
        '會解除壞狀態的英雄不會被關進泡泡。',
      ],
    },
    abilities: [
      {
        id: 'bubble-cage', name: '泡泡牢籠', hint: '泡泡要關人了!準備用解除狀態救他',
        trigger: { type: 'interval', every: 17, first: 11 },
        castTime: 2.5, interruptible: false, target: 'topAtkNonCleanser',
        responds: ['cleanse'],
        effects: [status('seal', 0, 8, { cleansable: true })],
      },
      {
        id: 'call-piranhas', name: '召喚小魚群', hint: '小魚群游過來了!用範圍技能清場',
        trigger: { type: 'hpBelow', thresholds: [0.7, 0.35] },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['aoe'], effects: [{ type: 'summon', unitId: 'piranha-swarm', count: 3 }],
      },
    ],
    minions: {
      'piranha-swarm': { name: '小魚群', hp: 950, atk: 125, attackInterval: 1.8, damageType: 'physical' },
    },
    star3: { type: 'noStatusExpired', kind: 'seal', label: '每次泡泡牢籠都用解除狀態救出隊友' },
    rewards: { xp: 2150, skillPoints: 2, unlockCombos: ['song-of-life', 'seraph-guard'] },
  },
  {
    id: 'abyss-leviathan', name: '深海巨獸', stage: '6-3', chapter: 6, chapterBoss: true, recommendedLevel: 29,
    phases: [1, 0.4, 0.15],
    base: { hp: 80000, atk: 330, attackInterval: 2.4, mitigation: { physical: 0.15, magic: 0.15 }, damageType: 'physical' },
    // 階段 3 只有最終巨浪(與低吟):最終巨浪之後不再有一般巨浪
    phaseStats: { 2: { atkMult: 1, attackInterval: 2.4, abilities: { 'tidal-wave': { every: 22 } } } },
    phaseHints: { 2: '深海巨獸暴怒了!巨浪會來得更快!' },
    info: {
      traits: [
        '深海遺跡的終極魔王,會低聲吟唱深淵咒文震傷全隊。', '牠會掀起擋不住的巨浪,打中全隊。',
        '血量變少時牠會暴怒,最後還會掀起一道最終巨浪。',
      ],
      recommendedRoles: ['tank', 'support', 'assassin'],
      required: ['interrupt', 'mitigate'],
      tips: [
        '看到「深淵低吟」(可打斷)讀條,記得打斷牠!',
        '巨浪來之前,先想想全隊要怎麼一起撐過去。',
        '把最重要的大招留給最危險的時刻。',
      ],
    },
    abilities: [
      {
        id: 'final-wave', name: '最終巨浪', hint: '最終巨浪要來了!全隊一定要撐住!', nuke: true,
        phase: 3,
        trigger: { type: 'hpBelow', thresholds: [0.15] },
        castTime: 5, interruptible: false, target: 'allHeroes',
        responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 3.3 }],
      },
      {
        id: 'abyss-chant', name: '深淵低吟', hint: '深海巨獸正在低吟!快用打斷技能阻止',
        phase: [1, 2, 3],
        trigger: { type: 'interval', every: 18, first: 8 },
        castTime: 3, interruptible: true, target: 'allHeroes',
        responds: ['interrupt'],
        effects: [{ type: 'damage', power: 2.2, damageType: 'magic' }],
      },
      {
        id: 'tidal-wave', name: '巨浪', hint: '巨浪要來了!全隊準備!', nuke: true,
        phase: [1, 2],
        trigger: { type: 'interval', every: 24, first: 15 },
        castTime: 3, interruptible: false, target: 'allHeroes',
        responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 3.0 }],
      },
    ],
    minions: {},
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'tidal-wave', alsoAbilityIds: ['final-wave'], outcome: 'mitigated',
      label: '每一波巨浪(包括最終巨浪)都讓全隊防守住',
    },
    rewards: { xp: 2600, skillPoints: 3, unlockHero: 'tide-warden', liftsLevelCap: true },
  },
];

export const BOSS_BY_ID = Object.fromEntries(BOSSES.map((boss) => [boss.id, boss]));
