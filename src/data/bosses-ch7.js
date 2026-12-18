// Chapter 7 boss definitions. Text comes from the i18n catalogs (bosses-3.js) through hydrateBossText.
// Starting numbers came from 6-1 and the 6-2 minion. 7-2 was tuned with the balance tuner (hp and attack x0.95 for the average band).
// The plague both the 7-3 touch and the Hard rot-bloom apply (one source: same-slot statuses replace, so they must not differ).
export const PLAGUE_TOUCH_EFFECT = Object.freeze({
  type: 'status', kind: 'plague', value: 0.25, cleansable: true, spread: Object.freeze({ every: 6, growth: 1.25 }),
});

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
  {
    id: 'sticky-slime', stage: '7-2', chapter: 7, chapterBoss: false, recommendedLevel: 33,
    base: { hp: 68400, atk: 409, attackInterval: 1.8, mitigation: { physical: 0.2, magic: 0.2 }, damageType: 'magic' },
    info: {
      recommendedRoles: ['assassin', 'support', 'marksman'],
      required: ['interrupt', 'cleanse', 'burst'],
    },
    abilities: [
      {
        id: 'gulp',
        trigger: { type: 'interval', every: 18, first: 10 },
        castTime: 3, interruptible: true, target: 'allHeroes',
        responds: ['interrupt'], effects: [{ type: 'damage', power: 2.5, damageType: 'magic' }],
      },
      {
        id: 'sticky-goo',
        trigger: { type: 'interval', every: 18, first: 13 },
        castTime: 2.5, interruptible: false, target: 'topAtkNonCleanser',
        responds: ['cleanse'],
        effects: [{ type: 'status', kind: 'seal', value: 0, duration: 8, cleansable: true }],
      },
      {
        id: 'jelly-shell',
        trigger: { type: 'interval', every: 22, first: 16 },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['burst'],
        effects: [{
          type: 'bossShield', percentMaxHp: 0.06, duration: 7,
          onExpire: [{ type: 'damage', power: 1.5, damageType: 'magic' }],
        }],
      },
    ],
    minions: {},
    star3: { type: 'allAbilityUsesCountered', abilityId: 'gulp', outcome: 'interrupted' },
    rewards: { xp: 2950, skillPoints: 2, unlockFeature: 'skillVariants' },
  },
  {
    id: 'plague-matron', stage: '7-3', chapter: 7, chapterBoss: true, recommendedLevel: 35,
    base: { hp: 98400, atk: 400, attackInterval: 2.2, mitigation: { physical: 0.2, magic: 0.2 }, damageType: 'magic' },
    info: {
      recommendedRoles: ['support', 'tank', 'mage'],
      required: ['cleanse', 'mitigate'],
    },
    abilities: [
      {
        id: 'plague-touch',
        trigger: { type: 'interval', every: 20, first: 6 },
        castTime: 2.5, interruptible: false, target: 'lowestHpBack',
        responds: ['cleanse'],
        effects: [PLAGUE_TOUCH_EFFECT],
      },
      {
        id: 'miasma-surge', nuke: true,
        trigger: { type: 'interval', every: 24, first: 15 },
        castTime: 3, interruptible: false, target: 'allHeroes',
        responds: ['mitigate', 'heal'],
        effects: [{ type: 'damage', power: 2.4, damageType: 'magic', bonusIfStatus: { kind: 'plague', mult: 1.5 } }],
      },
    ],
    minions: {},
    star3: { type: 'noStatusSpread', kind: 'plague' },
    rewards: { xp: 3200, skillPoints: 3, unlockHero: 'swamp-jaguar', liftsLevelCap: true },
  },
];
