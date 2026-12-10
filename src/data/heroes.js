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
    id: 'shield-knight', role: 'tank', gender: 'f', starter: true,
    base: { hp: 1400, atk: 40, mitigation: 0.3, attackInterval: 2.0, damageType: 'physical' },
    passive: { type: 'none' },
    skills: [
      small({ cooldown: 10, target: 'self', responds: ['mitigate'],
        effects: [status('mitigate', 0.6, 4)] }),
      ultimate({ cooldown: 24, target: 'allAllies', responds: ['mitigate'],
        effects: [{ type: 'shield', percentMaxHp: 0.2, duration: 5 }] }),
    ],
  },
  {
    id: 'flame-swordsman', role: 'fighter', gender: 'm', starter: true,
    base: { hp: 1100, atk: 60, mitigation: 0.15, attackInterval: 1.8, damageType: 'physical' },
    passive: { type: 'lifesteal', ratio: 0.1 },
    skills: [
      small({ cooldown: 9, target: 'focus', auto: true,
        effects: [{ type: 'damage', power: 1.8, damageType: 'physical' }, status('vulnerable', 0.2, 6, { damageType: 'physical' })] }),
      ultimate({ cooldown: 22, target: 'allEnemies', responds: ['aoe'],
        effects: [{ type: 'damage', power: 2.2, damageType: 'physical', lifesteal: 0.5 }] }),
    ],
  },
  {
    id: 'star-mage', role: 'mage', gender: 'm', starter: true,
    base: { hp: 700, atk: 80, mitigation: 0, attackInterval: 2.0, damageType: 'magic' },
    passive: { type: 'bonusVsMinions', mult: 1.5 },
    skills: [
      small({ cooldown: 7, target: 'focus', auto: true,
        effects: [{ type: 'damage', power: 2.3, damageType: 'magic' }, status('vulnerable', 0.2, 6, { damageType: 'magic' })] }),
      ultimate({ cooldown: 22, target: 'allEnemies', responds: ['aoe'],
        effects: [{ type: 'damage', power: 2.6, damageType: 'magic' }, status('slow', 0.3, 5)] }),
    ],
  },
  {
    id: 'gale-ranger', role: 'marksman', gender: 'f', starter: true,
    base: { hp: 720, atk: 62, mitigation: 0, attackInterval: 1.5, damageType: 'physical' },
    passive: { type: 'stackingHaste', perStack: 0.04, maxStacks: 10 },
    skills: [
      small({ cooldown: 7, target: 'focus', auto: true,
        effects: [{ type: 'damage', power: 0.9, damageType: 'physical', hits: 3 }] }),
      ultimate({ cooldown: 24, target: 'self', responds: ['burst'],
        effects: [status('haste', 1.0, 6)] }),
    ],
  },
  {
    id: 'shadow-blade', role: 'assassin', gender: 'f', starter: true,
    base: { hp: 800, atk: 75, mitigation: 0.05, attackInterval: 1.5, damageType: 'physical' },
    passive: { type: 'crit', chance: 0.2, mult: 2 },
    skills: [
      small({ cooldown: 12, target: 'focus', responds: ['interrupt'],
        effects: [{ type: 'damage', power: 1.5, damageType: 'physical' }, { type: 'interrupt' }] }),
      ultimate({ cooldown: 20, target: 'focus', responds: ['burst'],
        effects: [{ type: 'damage', power: 3.5, damageType: 'physical', bonusIfCasting: 2 }] }),
    ],
  },
  {
    id: 'dawn-priest', role: 'support', gender: 'm', starter: true,
    base: { hp: 760, atk: 35, mitigation: 0, attackInterval: 2.0, damageType: 'magic' },
    passive: { type: 'healOnAttack', percentMaxHp: 0.03 },
    skills: [
      small({ cooldown: 7, target: 'lowestAlly', responds: ['heal'],
        effects: [{ type: 'heal', percentMaxHp: 0.3 }] }),
      ultimate({ cooldown: 24, target: 'allAllies',
        responds: ['heal', 'cleanse'], effects: [{ type: 'heal', percentMaxHp: 0.25 }, { type: 'cleanse' }] }),
    ],
  },
  {
    id: 'forest-guardian', role: 'tank', gender: 'm', starter: false,
    base: { hp: 1500, atk: 36, mitigation: 0.25, attackInterval: 2.0, damageType: 'physical' },
    passive: { type: 'lowHpMitigation', maxBonus: 0.3 },
    skills: [
      small({ cooldown: 11, target: 'self', responds: ['mitigate'],
        effects: [status('mitigate', 0.4, 5), status('regen', 0.04, 5)] }),
      ultimate({ cooldown: 22, target: 'allAllies',
        responds: ['cleanse', 'heal'], effects: [{ type: 'cleanse' }, { type: 'heal', percentMaxHp: 0.12 }] }),
    ],
  },
  {
    id: 'frost-queen', role: 'mage', gender: 'f', starter: false,
    base: { hp: 700, atk: 78, mitigation: 0, attackInterval: 2.0, damageType: 'magic' },
    passive: { type: 'bonusVsControlled', mult: 1.3 },
    skills: [
      small({ cooldown: 8, target: 'focus', auto: true,
        effects: [{ type: 'damage', power: 2.7, damageType: 'magic' }, status('slow', 0.2, 4)] }),
      ultimate({ cooldown: 25, target: 'allEnemies', responds: ['aoe'],
        effects: [{ type: 'damage', power: 1.8, damageType: 'magic' }, status('freeze', 0, 3)] }),
    ],
  },
  {
    id: 'thunder-valkyrie', role: 'fighter', gender: 'f', starter: false,
    base: { hp: 1120, atk: 58, mitigation: 0.18, attackInterval: 1.8, damageType: 'physical' },
    passive: { type: 'lowHpMitigation', maxBonus: 0.25 },
    skills: [
      small({ cooldown: 11, target: 'focus', responds: ['interrupt'],
        effects: [{ type: 'damage', power: 1.7, damageType: 'physical' }, { type: 'interrupt' }] }),
      ultimate({ cooldown: 22, target: 'focus', responds: ['burst'],
        effects: [{ type: 'damage', power: 3.4, damageType: 'physical' }, status('vulnerable', 0.25, 6, { damageType: 'physical' })] }),
    ],
  },
  {
    id: 'starlight-bard', role: 'support', gender: 'f', starter: false,
    base: { hp: 780, atk: 38, mitigation: 0, attackInterval: 1.9, damageType: 'magic' },
    passive: { type: 'healOnAttack', percentMaxHp: 0.03 },
    skills: [
      small({ cooldown: 8, target: 'lowestAlly', responds: ['mitigate', 'heal'],
        effects: [{ type: 'shield', percentMaxHp: 0.22, duration: 5 }, { type: 'heal', percentMaxHp: 0.14 }] }),
      ultimate({ cooldown: 24, target: 'allAllies', responds: ['burst', 'heal'],
        effects: [status('atkUp', 0.35, 7), status('haste', 0.35, 7), { type: 'heal', percentMaxHp: 0.18 }] }),
    ],
  },
  {
    id: 'storm-duelist', role: 'assassin', gender: 'm', starter: false,
    base: { hp: 820, atk: 78, mitigation: 0.05, attackInterval: 1.4, damageType: 'physical' },
    passive: { type: 'crit', chance: 0.22, mult: 2 },
    skills: [
      small({ cooldown: 7, target: 'focus', auto: true,
        effects: [{ type: 'damage', power: 1.15, damageType: 'physical', hits: 2 }] }),
      ultimate({ cooldown: 20, target: 'focus', responds: ['burst'],
        effects: [{ type: 'damage', power: 4.0, damageType: 'physical', bonusIfCasting: 1.5 }] }),
    ],
  },
  {
    id: 'ember-gunner', role: 'marksman', gender: 'm', starter: false,
    base: { hp: 740, atk: 68, mitigation: 0, attackInterval: 1.6, damageType: 'physical' },
    passive: { type: 'bonusVsMinions', mult: 1.5 },
    skills: [
      small({ cooldown: 8, target: 'allEnemies', auto: true, responds: ['aoe'],
        effects: [{ type: 'damage', power: 1.35, damageType: 'physical' }] }),
      ultimate({ cooldown: 22, target: 'allEnemies', responds: ['aoe', 'burst'],
        effects: [{ type: 'damage', power: 2.4, damageType: 'physical' }, status('vulnerable', 0.2, 6, { damageType: 'physical' })] }),
    ],
  },
  {
    id: 'glacier-paladin', role: 'tank', gender: 'f', starter: false,
    base: { hp: 1550, atk: 42, mitigation: 0.28, attackInterval: 2.0, damageType: 'physical' },
    passive: { type: 'lowHpMitigation', maxBonus: 0.28 },
    skills: [
      small({ cooldown: 10, target: 'self', responds: ['mitigate'],
        effects: [status('mitigate', 0.55, 4), status('reflect', 0.3, 4)] }),
      ultimate({ cooldown: 24, target: 'allAllies', responds: ['mitigate', 'cleanse'],
        effects: [{ type: 'shield', percentMaxHp: 0.22, duration: 5 }, { type: 'cleanse' }] }),
    ],
  },
  {
    id: 'aurora-oracle', role: 'support', gender: 'm', starter: false,
    base: { hp: 800, atk: 40, mitigation: 0, attackInterval: 1.9, damageType: 'magic' },
    passive: { type: 'healOnAttack', percentMaxHp: 0.035 },
    skills: [
      small({ cooldown: 9, target: 'allAllies', responds: ['cleanse', 'heal'],
        effects: [{ type: 'cleanse' }, { type: 'heal', percentMaxHp: 0.14 }] }),
      ultimate({ cooldown: 24, target: 'allAllies', responds: ['heal', 'mitigate'],
        effects: [{ type: 'heal', percentMaxHp: 0.28 }, status('mitigate', 0.3, 5), status('regen', 0.05, 6)] }),
    ],
  },
  {
    id: 'winter-berserker', role: 'fighter', gender: 'm', starter: false,
    base: { hp: 1180, atk: 66, mitigation: 0.16, attackInterval: 1.7, damageType: 'physical' },
    passive: { type: 'lifesteal', ratio: 0.12 },
    skills: [
      small({ cooldown: 10, target: 'focus', responds: ['interrupt'],
        effects: [{ type: 'damage', power: 1.9, damageType: 'physical' }, { type: 'interrupt' }] }),
      ultimate({ cooldown: 22, target: 'allEnemies', responds: ['aoe', 'burst'],
        effects: [{ type: 'damage', power: 2.7, damageType: 'physical', lifesteal: 0.35 }, status('vulnerable', 0.25, 6, { damageType: 'physical' })] }),
    ],
  },
  {
    id: 'moon-mystic', role: 'mage', gender: 'f', starter: false,
    base: { hp: 720, atk: 76, mitigation: 0, attackInterval: 2.0, damageType: 'magic' },
    passive: { type: 'bonusVsControlled', mult: 1.25 },
    skills: [
      small({ cooldown: 12, target: 'allAllies', responds: ['mitigate'],
        effects: [{ type: 'shield', percentMaxHp: 0.08, duration: 4 }] }),
      ultimate({ cooldown: 23, target: 'allEnemies', responds: ['aoe'],
        effects: [{ type: 'damage', power: 2.5, damageType: 'magic' }, status('vulnerable', 0.25, 6, { damageType: 'magic' })] }),
    ],
  },
  {
    id: 'curse-breaker', role: 'marksman', gender: 'f', starter: false,
    base: { hp: 740, atk: 70, mitigation: 0, attackInterval: 1.5, damageType: 'physical' },
    passive: { type: 'crit', chance: 0.18, mult: 2 },
    skills: [
      small({ cooldown: 11, target: 'allAllies', responds: ['cleanse'],
        effects: [{ type: 'cleanse' }] }),
      ultimate({ cooldown: 21, target: 'focus', responds: ['burst'],
        effects: [{ type: 'damage', power: 4.2, damageType: 'physical', bonusIfCasting: 1.6 }] }),
    ],
  },
  {
    id: 'void-walker', role: 'assassin', gender: 'm', starter: false,
    base: { hp: 810, atk: 80, mitigation: 0.05, attackInterval: 1.45, damageType: 'magic' },
    passive: { type: 'crit', chance: 0.2, mult: 2 },
    skills: [
      small({ cooldown: 8, target: 'focus', auto: true,
        effects: [{ type: 'damage', power: 2.0, damageType: 'magic' }, status('vulnerable', 0.2, 6, { damageType: 'magic' })] }),
      ultimate({ cooldown: 21, target: 'focus', responds: ['burst'],
        effects: [{ type: 'damage', power: 4.1, damageType: 'magic', bonusIfCasting: 1.6 }] }),
    ],
  },
  {
    id: 'seraph-healer', role: 'support', gender: 'f', starter: false,
    base: { hp: 790, atk: 38, mitigation: 0, attackInterval: 1.9, damageType: 'magic' },
    passive: { type: 'healOnAttack', percentMaxHp: 0.035 },
    skills: [
      small({ cooldown: 8, target: 'lowestAlly', responds: ['heal'],
        effects: [{ type: 'heal', percentMaxHp: 0.4 }] }),
      ultimate({ cooldown: 24, target: 'allAllies', responds: ['mitigate'],
        effects: [status('immune', 0, IMMUNE_SECONDS)] }),
    ],
  },
  {
    id: 'tide-warden', role: 'tank', gender: 'm', starter: false,
    base: { hp: 1450, atk: 38, mitigation: 0.28, attackInterval: 2.1, damageType: 'physical' },
    passive: { type: 'lifesteal', ratio: 0.08 },
    skills: [
      small({ cooldown: 9, target: 'self', responds: ['mitigate'],
        effects: [{ type: 'shield', percentMaxHp: 0.25, duration: 5 }] }),
      ultimate({ cooldown: 23, target: 'allAllies', responds: ['mitigate'],
        effects: [status('guard', 0.3, 5), status('mitigate', 0.35, 5, { target: 'self' })] }),
    ],
  },
];

HEROES.forEach(hydrateHeroText);

export const HERO_BY_ID = Object.fromEntries(HEROES.map((hero) => [hero.id, hero]));
