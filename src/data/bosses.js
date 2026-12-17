import { hydrateBossText } from '../i18n/boss-text.js';
import { CHAPTER_7_BOSS_DEFS } from './bosses-ch7.js';

const status = (kind, value, duration, extra = {}) => ({ type: 'status', kind, value, duration, ...extra });

const BOSS_DEFS = [
  {
    id: 'stone-golem', stage: '1-1', chapter: 1, chapterBoss: false, recommendedLevel: 1,
    base: { hp: 26000, atk: 150, attackInterval: 2.5, mitigation: { physical: 0.22, magic: 0 }, damageType: 'physical' },
    info: {
      recommendedRoles: ['tank', 'support', 'mage'],
      required: ['mitigate'],
    },
    abilities: [
      {
        id: 'earth-smash',
        trigger: { type: 'interval', every: 15, first: 12 },
        castTime: 3, interruptible: false, target: 'currentTarget',
        responds: ['mitigate'], effects: [{ type: 'damage', power: 6 }],
      },
    ],
    minions: {},
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'earth-smash', outcome: 'mitigated',
    },
    rewards: { xp: 120, skillPoints: 2, unlockHero: 'forest-guardian', unlockFeature: 'skillUpgrade' },
  },
  {
    id: 'spore-king', stage: '1-2', chapter: 1, chapterBoss: false, recommendedLevel: 2,
    base: { hp: 32000, atk: 78, attackInterval: 2.5, mitigation: { physical: 0.2, magic: 0 }, damageType: 'physical' },
    info: {
      recommendedRoles: ['support', 'tank', 'mage'],
      required: ['heal'],
    },
    abilities: [
      {
        id: 'spore-burst',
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
    star3: { type: 'minHeroHpRatioAtLeast', threshold: 0.3 },
    rewards: { xp: 160, skillPoints: 2, unlockHero: 'frost-queen' },
  },
  {
    id: 'goblin-chief', stage: '1-3', chapter: 1, chapterBoss: true, recommendedLevel: 4,
    base: { hp: 35000, atk: 175, attackInterval: 2.2, mitigation: { physical: 0, magic: 0.22 }, damageType: 'physical' },
    info: {
      recommendedRoles: ['assassin', 'mage', 'tank'],
      required: ['interrupt', 'aoe'],
    },
    abilities: [
      {
        id: 'call-goblins',
        trigger: { type: 'hpBelow', thresholds: [0.7, 0.35] },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['aoe'], effects: [{ type: 'summon', unitId: 'goblin', count: 3 }],
      },
      {
        id: 'war-cry',
        trigger: { type: 'interval', every: 16, first: 10 },
        castTime: 3, interruptible: true, target: 'allEnemies',
        responds: ['interrupt'], effects: [status('atkUp', 1.0, 10)],
      },
    ],
    minions: {
      goblin: { hp: 550, atk: 55, attackInterval: 2.0, damageType: 'physical' },
    },
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'war-cry', outcome: 'interrupted',
    },
    rewards: { xp: 220, skillPoints: 2, unlockHero: 'thunder-valkyrie', liftsLevelCap: true },
  },
  {
    id: 'lava-colossus', stage: '2-1', chapter: 2, chapterBoss: false, recommendedLevel: 6,
    base: { hp: 33000, atk: 200, attackInterval: 2.4, mitigation: { physical: 0.26, magic: 0 }, damageType: 'physical' },
    info: {
      recommendedRoles: ['tank', 'mage', 'assassin'],
      required: ['mitigate', 'burst'],
    },
    abilities: [
      {
        id: 'magma-shell',
        trigger: { type: 'interval', every: 18, first: 10 },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['burst'],
        effects: [{
          type: 'bossShield', percentMaxHp: 0.04, duration: 7,
          onExpire: [{ type: 'damage', power: 1.5, damageType: 'magic' }],
        }],
      },
      {
        id: 'molten-slam',
        trigger: { type: 'interval', every: 15, first: 14 },
        castTime: 3, interruptible: false, target: 'currentTarget',
        responds: ['mitigate'], effects: [{ type: 'damage', power: 5.5 }],
      },
    ],
    minions: {},
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'molten-slam', outcome: 'mitigated',
    },
    rewards: { xp: 280, skillPoints: 2, unlockHero: 'starlight-bard' },
  },
  {
    id: 'flame-shaman', stage: '2-2', chapter: 2, chapterBoss: false, recommendedLevel: 7,
    base: { hp: 36500, atk: 178, attackInterval: 2.3, mitigation: { physical: 0, magic: 0.28 }, damageType: 'magic' },
    info: {
      recommendedRoles: ['assassin', 'fighter', 'marksman'],
      required: ['interrupt', 'aoe'],
    },
    abilities: [
      {
        id: 'summon-imps',
        trigger: { type: 'hpBelow', thresholds: [0.7, 0.35] },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['aoe'], effects: [{ type: 'summon', unitId: 'ember-imp', count: 2 }],
      },
      {
        id: 'inferno-chant',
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
      'ember-imp': { hp: 700, atk: 65, attackInterval: 2.0, damageType: 'magic' },
    },
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'inferno-chant', outcome: 'interrupted',
    },
    rewards: { xp: 340, skillPoints: 2, unlockHero: 'storm-duelist' },
  },
  {
    id: 'magma-dragon', stage: '2-3', chapter: 2, chapterBoss: true, recommendedLevel: 9,
    base: { hp: 46000, atk: 160, attackInterval: 2.4, mitigation: { physical: 0.1, magic: 0.1 }, damageType: 'physical' },
    info: {
      recommendedRoles: ['tank', 'support', 'assassin'],
      required: ['mitigate', 'heal', 'interrupt'],
    },
    abilities: [
      {
        id: 'dragon-breath',
        trigger: { type: 'interval', every: 16, first: 11 },
        castTime: 3, interruptible: false, target: 'allHeroes',
        responds: ['mitigate', 'heal'],
        effects: [
          { type: 'damage', power: 1.35, damageType: 'magic' },
          status('dot', 0.2, 6, { cleansable: true, damageType: 'magic' }),
        ],
      },
      {
        id: 'dragon-roar',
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
    star3: { type: 'minHeroHpRatioAtLeast', threshold: 0.3 },
    rewards: { xp: 450, skillPoints: 3, unlockHero: 'ember-gunner', liftsLevelCap: true },
  },
  {
    id: 'frost-yeti', stage: '3-1', chapter: 3, chapterBoss: false, recommendedLevel: 11,
    base: { hp: 43000, atk: 212, attackInterval: 2.4, mitigation: { physical: 0.28, magic: 0 }, damageType: 'physical' },
    info: {
      recommendedRoles: ['tank', 'support', 'mage'],
      required: ['mitigate', 'heal'],
    },
    abilities: [
      {
        id: 'avalanche-slam',
        trigger: { type: 'interval', every: 15, first: 12 },
        castTime: 3, interruptible: false, target: 'currentTarget',
        responds: ['mitigate'], effects: [{ type: 'damage', power: 5.8 }],
      },
      {
        id: 'frost-bite',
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
    },
    rewards: { xp: 520, skillPoints: 2, unlockHero: 'glacier-paladin' },
  },
  {
    id: 'ice-lich', stage: '3-2', chapter: 3, chapterBoss: false, recommendedLevel: 12,
    base: { hp: 44000, atk: 238, attackInterval: 2.3, mitigation: { physical: 0, magic: 0.3 }, damageType: 'magic' },
    info: {
      recommendedRoles: ['assassin', 'fighter', 'marksman'],
      required: ['interrupt', 'aoe', 'burst'],
    },
    abilities: [
      {
        id: 'summon-wisp',
        trigger: { type: 'hpBelow', thresholds: [0.7, 0.35] },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['aoe'], effects: [{ type: 'summon', unitId: 'frost-wisp', count: 2 }],
      },
      {
        id: 'glacial-curse',
        trigger: { type: 'interval', every: 16, first: 10 },
        castTime: 3, interruptible: true, target: 'allHeroes',
        responds: ['interrupt'],
        effects: [
          { type: 'damage', power: 1.9, damageType: 'magic' },
          status('dot', 0.25, 6, { cleansable: true, damageType: 'magic' }),
        ],
      },
      {
        id: 'frost-barrier',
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
      'frost-wisp': { hp: 950, atk: 80, attackInterval: 2.0, damageType: 'magic' },
    },
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'glacial-curse', outcome: 'interrupted',
    },
    rewards: { xp: 600, skillPoints: 2, unlockHero: 'aurora-oracle' },
  },
  {
    id: 'frost-wyrm', stage: '3-3', chapter: 3, chapterBoss: true, recommendedLevel: 14,
    base: { hp: 50000, atk: 255, attackInterval: 2.35, mitigation: { physical: 0.12, magic: 0.12 }, damageType: 'physical' },
    info: {
      recommendedRoles: ['tank', 'support', 'assassin'],
      required: ['mitigate', 'heal', 'interrupt'],
    },
    abilities: [
      {
        id: 'blizzard-breath',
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
        id: 'absolute-zero',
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
    star3: { type: 'minHeroHpRatioAtLeast', threshold: 0.3 },
    rewards: { xp: 750, skillPoints: 3, unlockHero: 'winter-berserker', liftsLevelCap: true },
  },
  {
    id: 'abyss-gargoyle', stage: '4-1', chapter: 4, chapterBoss: false, recommendedLevel: 16,
    base: { hp: 52000, atk: 262, attackInterval: 2.4, mitigation: { physical: 0.3, magic: 0 }, damageType: 'physical' },
    info: {
      recommendedRoles: ['tank', 'support', 'mage'],
      required: ['mitigate', 'heal'],
    },
    abilities: [
      {
        id: 'stone-dive',
        trigger: { type: 'interval', every: 15, first: 12 },
        castTime: 3, interruptible: false, target: 'currentTarget',
        responds: ['mitigate'], effects: [{ type: 'damage', power: 6 }],
      },
      {
        id: 'abyss-howl',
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
    },
    rewards: { xp: 860, skillPoints: 2, unlockHero: 'moon-mystic' },
  },
  {
    id: 'abyss-assassin', stage: '4-2', chapter: 4, chapterBoss: false, recommendedLevel: 17,
    base: { hp: 54000, atk: 270, attackInterval: 2.1, mitigation: { physical: 0.05, magic: 0.28 }, damageType: 'physical' },
    info: {
      recommendedRoles: ['tank', 'support', 'assassin'],
      required: ['mitigate', 'heal', 'burst'],
    },
    abilities: [
      {
        id: 'shadow-ambush',
        trigger: { type: 'interval', every: 16, first: 10 },
        castTime: 3, interruptible: false, target: 'lowestHpBack',
        responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 2.5 }],
      },
      {
        id: 'shadow-veil',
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
    },
    rewards: { xp: 960, skillPoints: 2, unlockHero: 'curse-breaker' },
  },
  {
    id: 'void-mage', stage: '4-3', chapter: 4, chapterBoss: true, recommendedLevel: 19,
    base: { hp: 76000, atk: 350, attackInterval: 2.35, mitigation: { physical: 0, magic: 0.3 }, damageType: 'magic' },
    info: {
      recommendedRoles: ['support', 'assassin', 'fighter'],
      required: ['interrupt', 'cleanse'],
    },
    abilities: [
      {
        id: 'void-chant',
        trigger: { type: 'interval', every: 20, first: 10 },
        castTime: 3, interruptible: true, target: 'allHeroes',
        responds: ['interrupt'],
        effects: [
          { type: 'damage', power: 2.5, damageType: 'magic' },
          status('dot', 0.25, 6, { cleansable: true, damageType: 'magic' }),
        ],
      },
      {
        id: 'void-cage',
        trigger: { type: 'interval', every: 20, first: 13 },
        castTime: 2.5, interruptible: false, target: 'topAtkNonCleanser',
        responds: ['cleanse'],
        effects: [status('seal', 0, 8, { cleansable: true })],
      },
    ],
    minions: {},
    star3: { type: 'noStatusExpired', kind: 'seal' },
    rewards: { xp: 1200, skillPoints: 3, unlockHero: 'void-walker', liftsLevelCap: true },
  },
  {
    id: 'temple-warden', stage: '5-1', chapter: 5, chapterBoss: false, recommendedLevel: 21,
    base: { hp: 63000, atk: 345, attackInterval: 2.4, mitigation: { physical: 0.3, magic: 0.05 }, damageType: 'physical' },
    info: {
      recommendedRoles: ['tank', 'support', 'assassin'],
      required: ['mitigate', 'interrupt'],
    },
    abilities: [
      {
        id: 'warden-slash',
        trigger: { type: 'interval', every: 15, first: 12 },
        castTime: 3, interruptible: false, target: 'currentTarget',
        responds: ['mitigate'], effects: [{ type: 'damage', power: 6.4 }],
      },
      {
        id: 'temple-hymn',
        trigger: { type: 'interval', every: 18, first: 9 },
        castTime: 3, interruptible: true, target: 'allHeroes',
        responds: ['interrupt'],
        effects: [{ type: 'damage', power: 1.9, damageType: 'magic' }],
      },
    ],
    minions: {},
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'temple-hymn', outcome: 'interrupted',
    },
    rewards: { xp: 1300, skillPoints: 2, unlockFormations: ['iron-wall', 'assault'] },
  },
  {
    id: 'storm-hawk-knight', stage: '5-2', chapter: 5, chapterBoss: false, recommendedLevel: 22,
    base: { hp: 60000, atk: 480, attackInterval: 1.8, mitigation: { physical: 0.05, magic: 0.15 }, damageType: 'physical' },
    info: {
      recommendedRoles: ['tank', 'support', 'mage'],
      required: ['mitigate', 'heal', 'aoe'],
    },
    abilities: [
      {
        id: 'gale-ambush',
        trigger: { type: 'interval', every: 16, first: 10 },
        castTime: 3, interruptible: false, target: 'lowestHpBack',
        responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 1.7 }],
      },
      {
        id: 'call-hawks',
        trigger: { type: 'hpBelow', thresholds: [0.7, 0.35] },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['aoe'], effects: [{ type: 'summon', unitId: 'storm-hawk', count: 3 }],
      },
    ],
    minions: {
      'storm-hawk': { hp: 900, atk: 120, attackInterval: 1.9, damageType: 'physical' },
    },
    star3: { type: 'minHeroHpRatioAtLeast', threshold: 0.3 },
    rewards: { xp: 1450, skillPoints: 2, unlockFormations: ['renewal'] },
  },
  {
    id: 'fallen-angel', stage: '5-3', chapter: 5, chapterBoss: true, recommendedLevel: 24,
    phases: [1, 0.5],
    base: { hp: 58000, atk: 300, attackInterval: 2.3, mitigation: { physical: 0.1, magic: 0.2 }, damageType: 'magic' },
    phaseStats: { 2: { atkMult: 1, attackInterval: 1.9, thorns: 0.25 } },
    phaseHints: { 2: '' }, // text comes from the catalog (boss.<id>.phaseHint.<phase>)
    info: {
      recommendedRoles: ['tank', 'support', 'assassin'],
      required: ['interrupt', 'mitigate', 'heal'],
    },
    abilities: [
      {
        id: 'holy-chant',
        trigger: { type: 'interval', every: 18, first: 10 },
        castTime: 3, interruptible: true, target: 'allHeroes',
        responds: ['interrupt'],
        effects: [
          { type: 'damage', power: 2.4, damageType: 'magic' },
          status('dot', 0.22, 6, { cleansable: true, damageType: 'magic' }),
        ],
      },
      {
        id: 'radiant-ward',
        trigger: { type: 'interval', every: 22, first: 14 },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['burst'],
        effects: [{
          type: 'bossShield', percentMaxHp: 0.09, duration: 7,
          onExpire: [{ type: 'damage', power: 1.5, damageType: 'magic' }],
        }],
      },
      {
        id: 'dark-ambush',
        phase: 2,
        trigger: { type: 'interval', every: 14, first: 8 },
        castTime: 3, interruptible: false, target: 'lowestHpBack',
        responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 2.2 }],
      },
    ],
    minions: {},
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'dark-ambush', outcome: 'mitigatedOrHealed',
    },
    rewards: { xp: 1800, skillPoints: 3, unlockHero: 'seraph-healer', liftsLevelCap: true },
  },
  {
    id: 'coral-crab', stage: '6-1', chapter: 6, chapterBoss: false, recommendedLevel: 26,
    base: { hp: 64000, atk: 365, attackInterval: 2.4, mitigation: { physical: 0.35, magic: 0.05 }, damageType: 'physical' },
    info: {
      recommendedRoles: ['tank', 'support', 'mage'],
      required: ['mitigate', 'heal'],
    },
    abilities: [
      {
        id: 'claw-crush',
        trigger: { type: 'interval', every: 15, first: 12 },
        castTime: 3, interruptible: false, target: 'currentTarget',
        responds: ['mitigate'], effects: [{ type: 'damage', power: 6.6 }],
      },
      {
        id: 'coral-ambush',
        trigger: { type: 'interval', every: 16, first: 8 },
        castTime: 3, interruptible: false, target: 'lowestHpBack',
        responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 1.9 }],
      },
    ],
    minions: {},
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'claw-crush', outcome: 'mitigated',
    },
    rewards: { xp: 2000, skillPoints: 2, unlockCombos: ['holy-bulwark', 'aurora-veil'] },
  },
  {
    id: 'abyss-siren', stage: '6-2', chapter: 6, chapterBoss: false, recommendedLevel: 27,
    base: { hp: 70000, atk: 500, attackInterval: 1.5, mitigation: { physical: 0.1, magic: 0.25 }, damageType: 'magic' },
    info: {
      recommendedRoles: ['support', 'mage', 'fighter'],
      required: ['cleanse', 'aoe'],
    },
    abilities: [
      {
        id: 'bubble-cage',
        trigger: { type: 'interval', every: 17, first: 11 },
        castTime: 2.5, interruptible: false, target: 'topAtkNonCleanser',
        responds: ['cleanse'],
        effects: [status('seal', 0, 8, { cleansable: true })],
      },
      {
        id: 'call-piranhas',
        trigger: { type: 'hpBelow', thresholds: [0.7, 0.35] },
        castTime: 0, interruptible: false, target: 'self',
        responds: ['aoe'], effects: [{ type: 'summon', unitId: 'piranha-swarm', count: 3 }],
      },
    ],
    minions: {
      'piranha-swarm': { hp: 950, atk: 125, attackInterval: 1.8, damageType: 'physical' },
    },
    star3: { type: 'noStatusExpired', kind: 'seal' },
    rewards: { xp: 2150, skillPoints: 2, unlockCombos: ['song-of-life', 'seraph-guard'] },
  },
  {
    id: 'abyss-leviathan', stage: '6-3', chapter: 6, chapterBoss: true, recommendedLevel: 29,
    phases: [1, 0.4, 0.15],
    base: { hp: 80000, atk: 330, attackInterval: 2.4, mitigation: { physical: 0.15, magic: 0.15 }, damageType: 'physical' },
    // 階段 3 只有最終巨浪(與低吟):最終巨浪之後不再有一般巨浪
    phaseStats: { 2: { atkMult: 1, attackInterval: 2.4, abilities: { 'tidal-wave': { every: 22 } } } },
    phaseHints: { 2: '' }, // text comes from the catalog (boss.<id>.phaseHint.<phase>)
    info: {
      recommendedRoles: ['tank', 'support', 'assassin'],
      required: ['interrupt', 'mitigate'],
    },
    abilities: [
      {
        id: 'final-wave', nuke: true,
        phase: 3,
        trigger: { type: 'hpBelow', thresholds: [0.15] },
        castTime: 5, interruptible: false, target: 'allHeroes',
        responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 3.3 }],
      },
      {
        id: 'abyss-chant',
        phase: [1, 2, 3],
        trigger: { type: 'interval', every: 18, first: 8 },
        castTime: 3, interruptible: true, target: 'allHeroes',
        responds: ['interrupt'],
        effects: [{ type: 'damage', power: 2.2, damageType: 'magic' }],
      },
      {
        id: 'tidal-wave', nuke: true,
        phase: [1, 2],
        trigger: { type: 'interval', every: 24, first: 15 },
        castTime: 3, interruptible: false, target: 'allHeroes',
        responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 3.0 }],
      },
    ],
    minions: {},
    star3: {
      type: 'allAbilityUsesCountered', abilityId: 'tidal-wave', alsoAbilityIds: ['final-wave'], outcome: 'mitigated',
    },
    rewards: { xp: 2600, skillPoints: 3, unlockHero: 'tide-warden', liftsLevelCap: true },
  },
  ...CHAPTER_7_BOSS_DEFS,
];

export const BOSSES = BOSS_DEFS.map(hydrateBossText);

export const BOSS_BY_ID = Object.fromEntries(BOSSES.map((boss) => [boss.id, boss]));
