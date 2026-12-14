const status = (kind, value, duration, extra = {}) => ({ type: 'status', kind, value, duration, ...extra });

export const DIFFICULTY_NORMAL = 'normal';
export const DIFFICULTY_HARD = 'hard';

export const HARD_DEFAULTS = Object.freeze({
  hpMult: 1.3,
  atkMult: 1.25,
  cooldownMult: 0.85,
  attackIntervalMult: 1,
});

// Hard never lets a boss swing faster than this (seconds).
export const HARD_MIN_ATTACK_INTERVAL = 1.5;

// Per-boss Hard overrides, keyed by boss id. Tuned with tools/sim/hard.mjs against the veteran profile and the returning-player floor.
export const HARD_BOSSES = {
  // transforms at 40% health: berserk, faster swings, and an ambush on the weakest back-line hero (the goblin call stays active)
  'goblin-chief': {
    hpMult: 1.75, atkMult: 1.2, cooldownMult: 0.8, attackIntervalMult: 1,
    phases: [1, 0.4],
    phaseStats: { 2: { atkMult: 1.75, attackInterval: 1.8 } },
    phaseHints: { 2: '' },
    abilities: [{
      // extra ability timers are scaled by cooldownMult: really every 11.2 s, first 4.8 s
      id: 'berserk-ambush', phase: 2,
      trigger: { type: 'interval', every: 14, first: 6 },
      castTime: 3, interruptible: false, target: 'lowestHpBack',
      responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 2.0 }],
    }],
  },
  // transforms at half health: molten scales that hurt whoever hits it, swinging a little faster than in phase 1 (2.16 s)
  'magma-dragon': {
    hpMult: 1.3, atkMult: 1.25, cooldownMult: 0.85, attackIntervalMult: 0.9,
    phases: [1, 0.5],
    phaseStats: { 2: { atkMult: 1, attackInterval: 2.1, thorns: 0.2 } },
    phaseHints: { 2: '' },
  },
  // transforms at half health: frost seals the strongest attacker that cannot cleanse. Phase 2 hits as hard as phase 1:
  // any more and nobody keeps every hero above 30% health, so the third star would vanish (it needs only the seal as the new threat)
  'frost-wyrm': {
    hpMult: 1.6, atkMult: 1, cooldownMult: 0.85, attackIntervalMult: 1,
    phases: [1, 0.5],
    phaseStats: { 2: { atkMult: 1, attackInterval: 2.35 } },
    phaseHints: { 2: '' },
    abilities: [{
      // extra ability timers are scaled by cooldownMult: really every 15.3 s, first 5.1 s
      id: 'ice-prison', phase: 2,
      trigger: { type: 'interval', every: 18, first: 6 },
      castTime: 2.5, interruptible: false, target: 'topAtkNonCleanser',
      responds: ['cleanse'], effects: [status('seal', 0, 8, { cleansable: true })],
    }],
  },
  // sturdy and slow-hitting, so it takes more health and pressure to trouble a veteran
  'stone-golem': { hpMult: 2, atkMult: 1.8, cooldownMult: 1, attackIntervalMult: 1 },
  // its party-wide poison is the cliff: attack above ~1.25x beats even an upgraded returning party
  'spore-king': { hpMult: 1.3, atkMult: 1.25, cooldownMult: 1, attackIntervalMult: 0.7 },
  // pace and damage up together
  'lava-colossus': { hpMult: 1.3, atkMult: 1.5, cooldownMult: 0.85, attackIntervalMult: 0.8 },
  // long fight, summons and chants come faster
  'flame-shaman': { hpMult: 1.3, atkMult: 2.2, cooldownMult: 0.7, attackIntervalMult: 0.7 },
  // the slam turns lethal above ~1.7x attack, so health and pace carry the difficulty
  'frost-yeti': { hpMult: 1.3, atkMult: 1.6, cooldownMult: 1, attackIntervalMult: 0.7 },
  // attack and swing pace carry it; assault cannot win it, only iron-wall and renewal can
  'ice-lich': { hpMult: 1.3, atkMult: 2.05, cooldownMult: 1, attackIntervalMult: 0.7 },
  // attack above 1.25x collapses even an upgraded returning party
  'abyss-gargoyle': { hpMult: 1.3, atkMult: 1.25, cooldownMult: 0.7, attackIntervalMult: 0.7 },
  // the returning floor collapses above this attack; the 0.7 interval is floored to 1.5 s (about 0.71x)
  'abyss-assassin': { hpMult: 1.3, atkMult: 1.25, cooldownMult: 1, attackIntervalMult: 0.7 },
  // long fight with heavy hits and faster hymns
  'temple-warden': { hpMult: 1.6, atkMult: 1.9, cooldownMult: 0.7, attackIntervalMult: 1 },
  // limits: attack 1.6x or hp 2.5x leaves no third star, hp 2x pushes the median win to 236 s; the 0.7 interval is floored to 1.5 s (about 0.83x)
  'storm-hawk-knight': { hpMult: 1, atkMult: 1.25, cooldownMult: 0.7, attackIntervalMult: 0.7 },
  // attack carries the difficulty
  'coral-crab': { hpMult: 1.6, atkMult: 1.8, cooldownMult: 0.7, attackIntervalMult: 0.7 },
  // long fight with heavy hits and faster calls (its 1.5 s swing is already at the floor)
  'abyss-siren': { hpMult: 1.6, atkMult: 2.25, cooldownMult: 0.7, attackIntervalMult: 1 },
};
