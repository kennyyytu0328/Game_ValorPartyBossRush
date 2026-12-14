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

// Per-boss Hard overrides, keyed by boss id. Tuned with tools/sim/hard.mjs against the veteran and arrival profiles.
export const HARD_BOSSES = {
  // sturdy and slow-hitting, so it takes more health and pressure to trouble a veteran
  'stone-golem': { hpMult: 2, atkMult: 1.8, cooldownMult: 1, attackIntervalMult: 1 },
  // its party-wide poison is the cliff: any attack boost beats a first-time party
  'spore-king': { hpMult: 1.3, atkMult: 1, cooldownMult: 0.7, attackIntervalMult: 0.8 },
  // pace and damage up together
  'lava-colossus': { hpMult: 1.3, atkMult: 1.5, cooldownMult: 0.85, attackIntervalMult: 0.8 },
  // long fight, summons and chants come faster
  'flame-shaman': { hpMult: 1.3, atkMult: 2.2, cooldownMult: 0.7, attackIntervalMult: 1 },
  // the slam turns lethal above 1.5x attack, so health carries the difficulty
  'frost-yeti': { hpMult: 2, atkMult: 1.25, cooldownMult: 1, attackIntervalMult: 0.7 },
  // attack and swing pace carry it; above 1.9x attack only the renewal formation can win
  'ice-lich': { hpMult: 1, atkMult: 1.9, cooldownMult: 1, attackIntervalMult: 0.7 },
  // attack above 1.25x one-shots a first-time party
  'abyss-gargoyle': { hpMult: 1.3, atkMult: 1.25, cooldownMult: 1, attackIntervalMult: 0.7 },
  // the ambush damage is already at the edge for a first-time party
  'abyss-assassin': { hpMult: 1, atkMult: 1.25, cooldownMult: 1, attackIntervalMult: 1 },
  // long fight with heavy hits and faster hymns
  'temple-warden': { hpMult: 1.6, atkMult: 1.9, cooldownMult: 0.7, attackIntervalMult: 1 },
  // higher attack makes the third star unreachable, so health and pace carry it
  'storm-hawk-knight': { hpMult: 1, atkMult: 1.25, cooldownMult: 0.7, attackIntervalMult: 0.8 },
  // attack carries the difficulty
  'coral-crab': { hpMult: 1.3, atkMult: 1.8, cooldownMult: 1, attackIntervalMult: 1 },
  // long fight with heavy hits and faster calls
  'abyss-siren': { hpMult: 1.6, atkMult: 1.8, cooldownMult: 0.85, attackIntervalMult: 1 },
};
