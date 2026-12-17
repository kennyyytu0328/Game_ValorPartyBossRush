// Chapter 7 boss definitions. Text comes from the i18n catalogs (bosses-3.js) through hydrateBossText.
// Starting numbers come from 6-1 and the 6-2 minion; the balance tuner moves them later.
export const CHAPTER_7_BOSS_DEFS = [
  {
    id: 'bog-crocodile', stage: '7-1', chapter: 7, chapterBoss: false, recommendedLevel: 31,
    base: { hp: 76800, atk: 365, attackInterval: 2.4, mitigation: { physical: 0.35, magic: 0.05 }, damageType: 'physical' },
    info: {
      recommendedRoles: ['tank', 'support', 'mage'],
      required: ['mitigate', 'heal', 'aoe'],
    },
    abilities: [
      {
        id: 'jaw-crush',
        trigger: { type: 'interval', every: 15, first: 12 },
        castTime: 3, interruptible: false, target: 'currentTarget',
        responds: ['mitigate'], effects: [{ type: 'damage', power: 6.6 }],
      },
      {
        id: 'mud-ambush',
        trigger: { type: 'interval', every: 16, first: 8 },
        castTime: 3, interruptible: false, target: 'lowestHpBack',
        responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 1.9 }],
      },
      {
        id: 'call-leeches',
        trigger: { type: 'interval', every: 26, first: 18 },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['aoe'], effects: [{ type: 'summon', unitId: 'leech-swarm', count: 3 }],
      },
    ],
    minions: {
      'leech-swarm': { hp: 950, atk: 313, attackInterval: 1.8, damageType: 'physical' },
    },
    star3: { type: 'minHeroHpRatioAtLeast', threshold: 0.1 },
    rewards: { xp: 2800, skillPoints: 2, unlockFeature: 'valorStrike' },
  },
];
